package in.ga.learner;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/** Publication dates are ISO calendar days in India. Refreshes only upsert, never clear the archive. */
final class NewsStore extends SQLiteOpenHelper {
    private static NewsStore instance;
    static final AtomicBoolean running = new AtomicBoolean();

    static synchronized NewsStore get(Context context) {
        if (instance == null) instance = new NewsStore(context.getApplicationContext());
        return instance;
    }

    private NewsStore(Context context) {
        super(context, "brief.db", null, 1);
        setWriteAheadLoggingEnabled(true);
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE news(id TEXT PRIMARY KEY, day TEXT NOT NULL, body TEXT NOT NULL, keywords TEXT NOT NULL)");
        db.execSQL("CREATE INDEX by_day ON news(day DESC)");
        db.execSQL("CREATE TABLE status(lastSuccess INTEGER NOT NULL)");
        db.execSQL("INSERT INTO status VALUES(0)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}

    long lastSuccess() {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT lastSuccess FROM status", null)) {
            return c.moveToFirst() ? c.getLong(0) : 0;
        }
    }

    // Never hold SQLiteOpenHelper's monitor during network I/O. Readers can keep using
    // the previous snapshot while either the activity or the daily job updates it.
    int refresh() throws Exception {
        if (!running.compareAndSet(false, true)) return -2;
        try {
            List<Feeds.Item> stories = Feeds.fetch();
            if (stories.isEmpty()) throw new java.io.IOException("No usable items");
            SQLiteDatabase db = getWritableDatabase();
            int added = 0;
            db.beginTransaction();
            try {
                for (Feeds.Item item : stories) {
                    JSONObject obj = new JSONObject();
                    obj.put("id", item.id).put("title", item.title).put("category", item.category)
                       .put("summary", item.summary).put("source", item.source).put("date", item.date)
                       .put("url", item.url).put("points", new JSONArray(item.points));
                    ContentValues row = new ContentValues();
                    row.put("id", item.id);
                    row.put("day", item.date);
                    row.put("body", obj.toString());
                    row.put("keywords", (item.title + " " + item.category + " " + item.source +
                            " " + item.summary + " " + item.points).toLowerCase(Locale.ROOT));
                    if (db.update("news", row, "id=?", new String[]{item.id}) == 0) {
                        db.insertOrThrow("news", null, row);
                        added++;
                    }
                }
                db.execSQL("UPDATE status SET lastSuccess=?", new Object[]{System.currentTimeMillis()});
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            return added;
        } finally {
            running.set(false);
        }
    }

    String calendar() throws JSONException {
        JSONObject result = new JSONObject();
        JSONArray days = new JSONArray();
        try (Cursor c = getReadableDatabase().rawQuery("SELECT DISTINCT day FROM news ORDER BY day DESC", null)) {
            while (c.moveToNext()) days.put(c.getString(0));
        }
        return result.put("days", days).put("updated", lastSuccess()).put("running", running.get()).toString();
    }

    // Bound each bridge response to one day or a page of month/search results.
    String page(String period, String search, int offset) throws JSONException {
        if (!period.matches("(?:[0-9]{4}-[0-9]{2}(?:-[0-9]{2})?)?") || offset < 0) return "[]";
        String sql = "SELECT body FROM news WHERE day>=? AND day<? AND instr(keywords,?)>0 " +
            "ORDER BY day DESC, rowid ASC LIMIT 100 OFFSET ?";
        String[] args = { period, period + "~", search.toLowerCase(Locale.ROOT), Integer.toString(offset) };
        JSONArray rows = new JSONArray();
        try (Cursor c = getReadableDatabase().rawQuery(sql, args)) {
            while (c.moveToNext()) rows.put(new JSONObject(c.getString(0)));
        }
        return rows.toString();
    }

    String byIds(String keys) throws JSONException {
        JSONArray ids = new JSONArray(keys);
        JSONArray rows = new JSONArray();
        SQLiteDatabase db = getReadableDatabase();
        for (int i = 0; i < Math.min(100, ids.length()); i++) {
            try (Cursor c = db.rawQuery("SELECT body FROM news WHERE id=?", new String[]{ids.getString(i)})) {
                if (c.moveToFirst()) rows.put(new JSONObject(c.getString(0)));
            }
        }
        return rows.toString();
    }
}
