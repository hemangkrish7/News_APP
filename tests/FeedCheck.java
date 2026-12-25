package in.ga.learner;

import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/** Plain JVM check. Pass --live to additionally contact public sources. */
public final class FeedCheck {
    private static void check(boolean pass, String message) {
        if (!pass) throw new AssertionError(message);
    }

    private static List<Feeds.Item> parse(String xml) throws Exception {
        return Feeds.parse(new Feeds.Feed("The Hindu", "https://www.thehindu.com/", "Economy", 3), xml);
    }

    private static String datePart(String name, String value) {
        return "<select id=\"ContentPlaceHolder1_ddl" + name + "\">"
            + "<option selected=\"selected\" value=\"" + value + "\">" + value + "</option></select>";
    }

    public static void main(String[] args) throws Exception {
        SimpleDateFormat fmt = new SimpleDateFormat("EEE, d MMM yyyy HH:mm:ss Z", Locale.US);
        fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
        String xml = "<rss><channel><item><title>Example scheme for rural banking</title>"
            + "<link>https://www.thehindu.com/news/sample</link><pubDate>" + fmt.format(new Date())
            + "</pubDate><description><![CDATA[<p>A sample government scheme allocates &#8377;13.5 crore.</p>"
            + "The example will cover two districts.</p>]]></description></item></channel></rss>";
        Feeds.Item first = parse(xml).get(0);
        check(first.summary.equals("A sample government scheme allocates ₹13.5 crore."), first.summary);
        check(first.category.equals("Schemes"), first.category);
        check(first.points.get(0).equals("The example will cover two districts."), first.points.toString());
        check(first.id.equals(parse(xml.replace("rural banking", "farmers")).get(0).id), "Changed article ID");
        check(parse(xml.replace("https:", "http:")).isEmpty(), "Accepted cleartext link");
        check(parse(xml.replace(".com/", ".com.invalid/")).isEmpty(), "Accepted third-party host");
        check(parse(xml.replace("<pubDate>", "<pubDate>bad")).isEmpty(), "Accepted malformed date");
        try {
            parse("<!DOCTYPE rss>" + xml);
            throw new AssertionError("Allowed DTD");
        } catch (IOException expected) {
            check(expected.getMessage().contains("Unsafe"), "Unexpected DTD error");
        }
        SimpleDateFormat ist = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        ist.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        String day = ist.format(new Date());
        String pib = datePart("Year", day.substring(0, 4)) + datePart("Month", day.substring(5, 7))
            + datePart("day", day.substring(8, 10)) + "<h3 class='font104'>Ministry of Agriculture</h3>"
            + "<a href='/PressReleaseDetail.aspx?PRID=1234567'>NABARD launches rural banking initiative</a>";
        Feeds.Item press = Feeds.parsePib(new Feeds.Feed("PIB", "https://www.pib.gov.in/", "Current Affairs", 4), pib).get(0);
        check(day.equals(press.date) && press.summary.contains("Ministry of Agriculture"), "PIB date or ministry");
        check("Finance".equals(press.category) && press.url.contains("PRID=1234567&reg=3&lang=1"), "PIB topic or permalink");
        System.out.println("Offline checks passed.");
        if (args.length == 0 || !args[0].equals("--live")) return;
        Set<String> ids = new HashSet<>(), sources = new HashSet<>(), categories = new HashSet<>();
        List<Feeds.Item> items = Feeds.fetch();
        if (args.length == 3 && args[1].equals("--tsv")) {
            try (java.io.PrintWriter out = new java.io.PrintWriter(args[2], "UTF-8")) {
                for (Feeds.Item i : items) {
                    out.println(String.join("\t", i.id, i.title, i.url, i.source, i.category, i.date,
                            i.summary, String.join(" • ", i.points)));
                }
            }
        }
        String last = "9999-99-99";
        for (Feeds.Item item : items) {
            check(ids.add(item.id), "Duplicate");
            check(item.date.compareTo(last) <= 0, "Date order");
            check(!item.summary.trim().isEmpty() && !item.points.isEmpty(), "Empty note");
            last = item.date;
            categories.add(item.category);
            sources.add(item.source);
            System.out.println(item.date + " " + item.category + " / " + item.source + " / " + item.title);
            if (args.length > 1 && args[1].equals("verbose")) System.out.println("  " + item.summary + " " + item.points);
        }
        System.out.println(items.size() + " notes. Sources " + sources + ". Categories " + categories);
    }
}
