package in.ga.learner;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.Attributes;
import org.xml.sax.InputSource;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

/** Public news feeds to plain-text revision notes. Only call fetch() on a worker thread. */
public final class Feeds {
    private Feeds() {}

    public static final class Item {
        public String id, title, source, url, category, date, summary;
        public List<String> points = new ArrayList<>();
        private long published;
    }

    static final class Feed implements Callable<List<Item>> {
        final String source, url, section;
        final int limit;

        Feed(String source, String url, String section, int limit) {
            this.source = source;
            this.url = url;
            this.section = section;
            this.limit = limit;
        }

        @Override public List<Item> call() throws Exception {
            String text = download(url);
            return "PIB".equals(source) ? parsePib(this, text) : parse(this, text);
        }

        private static String download(String url) throws IOException {
            HttpsURLConnection connection = (HttpsURLConnection) new URL(url).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(6000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept", "application/rss+xml, application/xml, text/xml, text/html, */*");
            connection.setRequestProperty("User-Agent", "GeneralAwareness/1.0 (Android; RSS reader)");
            try {
                if (connection.getResponseCode() != 200) throw new IOException("Source unavailable");
                try (InputStream in = connection.getInputStream()) {
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    byte[] block = new byte[8192];
                    int n;
                    while ((n = in.read(block)) != -1) {
                        if (Thread.currentThread().isInterrupted() || bytes.size() + n > 1500000)
                            throw new IOException("Feed interrupted or too large");
                        bytes.write(block, 0, n);
                    }
                    return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
                }
            } finally {
                connection.disconnect();
            }
        }
    }

    private static final Feed[] SOURCES = {
        new Feed("RBI", "https://www.rbi.org.in/notifications_rss.xml", "Finance", 4),
        new Feed("The Hindu", "https://www.thehindu.com/business/Economy/feeder/default.rss", "Economy", 7),
        new Feed("PIB", "https://www.pib.gov.in/Allrel.aspx?reg=3&lang=1", "Current Affairs", 4),
        new Feed("SEBI", "https://www.sebi.gov.in/sebirss.xml", "Finance", 4),
        new Feed("The Hindu", "https://www.thehindu.com/news/national/feeder/default.rss", "Current Affairs", 6),
        new Feed("RBI", "https://www.rbi.org.in/pressreleases_rss.xml", "Finance", 4),
        new Feed("BusinessLine", "https://www.thehindubusinessline.com/economy/policy/feeder/default.rss", "Economy", 4),
        new Feed("The Hindu", "https://www.thehindu.com/sci-tech/science/feeder/default.rss", "Science", 4),
        new Feed("The Hindu", "https://www.thehindu.com/sci-tech/energy-and-environment/feeder/default.rss", "Environment", 4),
        new Feed("Economic Times", "https://economictimes.indiatimes.com/news/economy/agriculture/rssfeeds/1202099874.cms", "Economy", 4)
    };

    private static final Comparator<Item> NEWEST = new Comparator<Item>() {
        @Override public int compare(Item a, Item b) {
            return Long.compare(b.published, a.published);
        }
    };

    /** A slow or unavailable publisher cannot discard the rest of the day's notes. */
    public static List<Item> fetch() throws Exception {
        ExecutorService workers = Executors.newFixedThreadPool(4);
        try {
            List<Callable<List<Item>>> tasks = new ArrayList<>();
            Collections.addAll(tasks, SOURCES);
            List<Future<List<Item>>> results = workers.invokeAll(tasks, 14, TimeUnit.SECONDS);
            List<Item> notes = new ArrayList<>();
            Set<String> ids = new HashSet<>(), titles = new HashSet<>();
            Exception failure = null;
            for (Future<List<Item>> result : results) {
                if (result.isCancelled()) continue;
                try {
                    for (Item item : result.get()) {
                        String key = item.title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "");
                        if (ids.add(item.id) && titles.add(key)) notes.add(item);
                    }
                } catch (ExecutionException e) {
                    failure = e;
                }
            }
            if (notes.isEmpty()) throw new IOException("No recent notes available", failure);
            addPibDetails(notes, workers);
            Collections.sort(notes, NEWEST);
            return notes;
        } finally {
            workers.shutdownNow();
        }
    }

    // Decode UTF-8 ourselves so the XML declaration cannot bypass the DTD check.
    static List<Item> parse(final Feed feed, String xml) throws Exception {
        if (xml.startsWith("\uFEFF")) xml = xml.substring(1);
        if (xml.indexOf('\0') >= 0 || xml.contains("<!DOCTYPE") || xml.contains("<!ENTITY"))
            throw new IOException("Unsafe XML");
        final List<Item> notes = new ArrayList<>();
        final String host = new URL(feed.url).getHost();
        DefaultHandler handler = new DefaultHandler() {
            private int depth, itemDepth, count;
            private final StringBuilder value = new StringBuilder();
            private String title, link, date, description;

            @Override public InputSource resolveEntity(String publicId, String systemId) throws SAXException {
                throw new SAXException("External references disabled");
            }

            @Override public void startElement(String ns, String local, String name, Attributes attrs)
                    throws SAXException {
                if (++depth > 32 || Thread.currentThread().isInterrupted()) throw new SAXException("Invalid feed");
                if ("item".equals(name) && itemDepth == 0) {
                    itemDepth = depth;
                    title = link = date = description = "";
                }
                if (depth == itemDepth + 1) value.setLength(0);
            }

            @Override public void characters(char[] ch, int start, int length) {
                if (itemDepth > 0 && depth == itemDepth + 1 && value.length() < 50000)
                    value.append(ch, start, Math.min(length, 50000 - value.length()));
            }

            @Override public void endElement(String ns, String local, String name) {
                if (itemDepth > 0 && depth == itemDepth + 1) {
                    if ("title".equals(name)) title = value.toString().trim();
                    else if ("link".equals(name)) link = value.toString().trim();
                    else if ("pubDate".equals(name)) date = value.toString().trim();
                    else if ("description".equals(name)) description = value.toString().trim();
                } else if (depth == itemDepth && "item".equals(name)) {
                    if (++count <= 120) {
                        Item note = makeNote(feed, host, title, link, date, description);
                        if (note != null) notes.add(note);
                    }
                    itemDepth = 0;
                }
                depth--;
            }
        };
        SAXParserFactory.newInstance().newSAXParser().parse(new InputSource(new StringReader(xml)), handler);
        return select(notes, feed.limit);
    }

    private static List<Item> select(List<Item> notes, int limit) {
        Collections.sort(notes, NEWEST);
        // Keep a place for scheme coverage even when many market stories arrive at once.
        List<Item> selected = new ArrayList<>();
        for (Item i : notes) {
            if ("Schemes".equals(i.category)) selected.add(i);
            if (selected.size() == 2) break;
        }
        for (Item i : notes) {
            if (!selected.contains(i)) selected.add(i);
            if (selected.size() == limit) break;
        }
        return selected;
    }

    private static final TimeZone IST = TimeZone.getTimeZone("Asia/Kolkata");
    private static final long DAY = 86400000L;

    // PIB's English release index groups announcements by issuing ministry. Its
    // standalone RSS endpoint omits dates, so read the selected date on the index.
    private static final Pattern PIB_ENTRY = Pattern.compile(
        "(?is)<h3 class='font104'>([^<]{1,160})</h3>|href='/PressReleaseDetail\\.aspx\\?PRID=([0-9]{5,10})'[^>]{0,200}>([^<]{1,800})</a>");
    private static final Pattern PIB_NEWS = Pattern.compile(
        "(?i)\\b(announces?|launch\\w*|approv\\w*|crore|reforms?|standard|successful|trial|first|digital|portal|mission|agreement|MoU|summit|conferen\\w*|award|India|report|export\\w*|investment|production|infrastructure|policy|welfare|rural|agricultur\\w*|NABARD|MSME|WTO)\\b");

    private static String selectedDatePart(String html, String id) throws IOException {
        int start = html.indexOf("id=\"ContentPlaceHolder1_ddl" + id + "\"");
        int end = start < 0 ? -1 : html.indexOf("</select>", start);
        if (start < 0 || end < 0 || end - start > 12000) throw new IOException("No PIB date");
        Matcher m = Pattern.compile("selected=\"selected\" value=\"([0-9]{1,4})\"").matcher(html.substring(start, end));
        if (!m.find()) throw new IOException("Unknown PIB date");
        return m.group(1);
    }

    static List<Item> parsePib(Feed feed, String html) throws Exception {
        String date = selectedDatePart(html, "Year") + "-" + selectedDatePart(html, "Month") + "-"
            + selectedDatePart(html, "day");
        List<Item> result = new ArrayList<>();
        String ministry = "";
        Matcher m = PIB_ENTRY.matcher(html);
        while (m.find()) {
            if (m.group(1) != null) {
                ministry = clean(m.group(1));
                continue;
            }
            String title = clean(m.group(3));
            if (ministry.isEmpty() || !(PIB_NEWS.matcher(title).find() || FINANCE.matcher(title).find()
                    || SCHEME.matcher(title).find() || SCIENCE.matcher(title).find())) continue;
            String link = "https://www.pib.gov.in/PressReleaseDetail.aspx?PRID=" + m.group(2) + "&reg=3&lang=1";
            Item item = makeNote(feed, "www.pib.gov.in", title, link, date, ministry);
            if (item != null) {
                // The index does not give times. Within the selected day, favour
                // regulatory and economic releases over ceremonial announcements.
                if ("Finance".equals(item.category) || "Economy".equals(item.category)
                        || "Science".equals(item.category) || "Environment".equals(item.category))
                    result.add(0, item);
                else result.add(item);
            }
        }
        return select(result, feed.limit);
    }

    // These URLs are built from numeric PRIDs from the official release list.
    // Keep the ministry and headline if the article takes too long to arrive.
    private static void addPibDetails(List<Item> notes, ExecutorService workers) throws InterruptedException {
        List<Item> releases = new ArrayList<>();
        List<Callable<String>> tasks = new ArrayList<>();
        for (final Item item : notes) {
            if (!"PIB".equals(item.source)) continue;
            releases.add(item);
            tasks.add(new Callable<String>() {
                @Override public String call() throws IOException {
                    return Feed.download(item.url.replace("PressReleaseDetail", "PressReleaseIframePage"));
                }
            });
        }
        List<Future<String>> pages = workers.invokeAll(tasks, 4, TimeUnit.SECONDS);
        for (int i = 0; i < pages.size(); i++) {
            if (pages.get(i).isCancelled()) continue;
            try {
                Item note = releases.get(i);
                String html = pages.get(i).get();
                Matcher m = PARAGRAPH.matcher(html);
                int checked = 0;
                articleParagraphs: while (checked++ < 6 && m.find()) {
                    if (!m.group(0).contains("justify") || m.group(1).length() > 10000) continue;
                    String para = clean(m.group(1));
                    for (String s : para.split("(?<!Dr\\.)(?<!Mr\\.)(?<!Ms\\.)(?<=\\.)\\s+(?=[A-Z])", 5)) {
                        if (s.length() < 65 || s.length() > 300 || !s.endsWith(".") ||
                                s.startsWith("In line with Prime Minister") || s.indexOf('<') >= 0 || s.indexOf('>') >= 0)
                            continue;
                        note.points.add(0, note.summary);
                        note.summary = s;
                        break articleParagraphs;
                    }
                }
            } catch (ExecutionException ignored) {
                // The index entry still contains the publisher and announcement.
            }
        }
    }

    private static Date published(String date) {
        if (date.length() > 60) return null;
        for (String pattern : new String[]{"EEE, d MMM yyyy HH:mm:ss Z", "EEE, d MMM yyyy HH:mm:ss", "d MMM, yyyy Z", "yyyy-M-d"}) {
            SimpleDateFormat parser = new SimpleDateFormat(pattern, Locale.US);
            parser.setLenient(false);
            parser.setTimeZone(IST);
            ParsePosition pos = new ParsePosition(0);
            Date parsed = parser.parse(date, pos);
            if (parsed != null && pos.getIndex() == date.length()) return parsed;
        }
        return null;
    }

    private static final Pattern SCHEME = Pattern.compile(
        "(?i)\\b(schemes?|yojana|subsid(y|ies)|pm[- ](kisan|surya|viksit|vidya|awas|dhan)|pmjay|pmay|pmgsy|pradhan mantri (?!rashtriya bal puraskar)|ayushman bharat|mgnrega|mudra|pmmsy|jan dhan|jal jeevan|government programme|cghs|PMFBY|PMJDY|PMJJBY|PMSBY|PMKSY|DAY-NRLM)\\b");
    private static final Pattern FINANCE = Pattern.compile(
        "(?i)\\b(sebi|rbi|nabard|irdai|pfrda|sidbi|banks?|banking|nbfcs?|repo rate|monetary policy|payments?|insurance|mutual funds?|capital markets?|securities|upi|fintech|bonds?|deposits?|pensions?)\\b");
    private static final Pattern NATIONAL = Pattern.compile(
        "(?i)\\b(India|Indian|national|international|first|new law|supreme court|lok sabha|rajya sabha|parliament|cabinet|commission|constitution|centre|union|ministry|appoints?|elected|agreement|MoU|award|report|unveils?|approves?|launches?|summit|bill|inaugurates?|ISRO|DRDO|UNESCO|treaty)\\b");
    private static final Pattern EXCLUDE = Pattern.compile(
        "(?i)\\b(killed|murder|arrested|rape|accident|obituary|humour|opinion|quiz|horoscope|watch live|in pictures|poll rally|protests?|booking|daily crossword|money market operations|auction results?|weekly statistical supplement|result of .*auction|scheme for writing books|greetings|pays tribute|calendar celebrates|must answer|slams|flays|alleges|condoles)\\b");
    private static final Pattern SCIENCE = Pattern.compile(
        "(?i)\\b(discover\\w*|research\\w*|study|scientists?|identified|space\\w*|moon|ISRO|NASA|Gaganyaan|DRDO|mission|launch\\w*|satellites?|tech\\w*|AI|first|species|vaccine|quantum)\\b");
    private static final Pattern ENVIRONMENT = Pattern.compile(
        "(?i)\\b(climate|emissions?|pollution|renewable|solar|conservation|ecosystems?|biodiversity|species|energy|marine|corals?|forests?|wildlife|COP\\d+|carbon|endangered|El Niño|global warming|sanctuary|reserves?)\\b");

    private static Item makeNote(Feed feed, String host, String rawTitle, String link, String date, String desc) {
        if (rawTitle.length() > 800 || link.length() > 1500) return null;
        URI uri;
        try {
            uri = URI.create(link);
        } catch (IllegalArgumentException badUrl) {
            return null;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || !host.equalsIgnoreCase(uri.getHost())
                || uri.getUserInfo() != null || uri.getPort() != -1 || uri.getPath().length() < 2) return null;
        if (feed.source.equals("SEBI") && !link.contains("/legal/") && !link.contains("/media/")) return null;
        String title = clean(rawTitle);
        if (title.length() < 12 || title.length() > 240 || title.endsWith("(") || EXCLUDE.matcher(title).find()) return null;
        Date release = published(date);
        if (release == null) return null;
        long age = System.currentTimeMillis() - release.getTime();
        if (age < -3600000L || age > 31 * DAY) return null;
        Item note = new Item();
        note.category = feed.section;
        // Regulatory circulars can mention payment schemes without being welfare schemes.
        if (!feed.section.equals("Finance")) {
            if (SCHEME.matcher(title).find()) note.category = "Schemes";
            else if (FINANCE.matcher(title).find()) note.category = "Finance";
            else if (feed.source.equals("PIB")) {
                if (ENVIRONMENT.matcher(title).find()) note.category = "Environment";
                else if (title.matches("(?i).*\\b(DRDO|ISRO|spacecraft|satellite|AI)\\b.*")) note.category = "Science";
                else if (desc.matches("(?i).*(Agriculture|Commerce|Finance|Rural Development|Industry).*")) note.category = "Economy";
            } else if (feed.section.equals("Current Affairs") && !NATIONAL.matcher(title).find()) return null;
            else if (feed.section.equals("Science") && !SCIENCE.matcher(title).find()) return null;
            else if (feed.section.equals("Environment") && !ENVIRONMENT.matcher(title).find()) return null;
        }
        if (age > 14 * DAY && !"Schemes".equals(note.category)) return null;
        note.title = title;
        note.source = feed.source;
        note.url = link;
        note.id = "news-" + UUID.nameUUIDFromBytes(link.getBytes(StandardCharsets.UTF_8));
        note.published = release.getTime();
        SimpleDateFormat local = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        local.setTimeZone(IST);
        note.date = local.format(release);
        if (feed.source.equals("RBI")) {
            addRbiText(note, desc);
        } else if (feed.source.equals("PIB")) {
            note.summary = "Issued by " + desc + ".";
        } else if (feed.source.equals("SEBI")) {
            if (link.contains("/circulars/")) note.summary = "SEBI published a circular on this subject.";
            else if (link.contains("/regulations/")) note.summary = "SEBI published a regulatory update.";
            else note.summary = "SEBI published this update for the securities market.";
        } else {
            addSentences(note, clean(desc));
        }
        if (note.summary == null) return null;
        addRevisionPoints(note);
        return note;
    }

    private static final Pattern TAG = Pattern.compile("<[^<>]{1,1024}>");
    private static final Pattern ENTITY = Pattern.compile("&#(x[0-9a-fA-F]{1,6}|[0-9]{1,7});");

    private static String clean(String html) {
        String text = TAG.matcher(html).replaceAll(" ").replace("&amp;", "&")
            .replace("&nbsp;", " ").replace("&rsquo;", "’").replace("&lsquo;", "‘")
            .replace("&quot;", "\"").replace("&apos;", "'").replace("&ndash;", "–")
            .replace("&mdash;", "—").replace("&ldquo;", "“").replace("&rdquo;", "”");
        Matcher entities = ENTITY.matcher(text);
        StringBuffer out = new StringBuffer();
        while (entities.find()) {
            String digits = entities.group(1);
            int c = digits.startsWith("x") ? Integer.parseInt(digits.substring(1), 16) : Integer.parseInt(digits);
            boolean safe = Character.isValidCodePoint(c) && (c < 0xd800 || c > 0xdfff) && c != '<' && c != '>';
            entities.appendReplacement(out, safe ? Matcher.quoteReplacement(new String(Character.toChars(c))) : " ");
        }
        entities.appendTail(out);
        return out.toString().replaceAll("[\\s\\p{Z}\\p{Cc}\\p{Cf}]+", " ").replace(" .", ".").replace(" ,", ",").trim();
    }

    // RBI feeds contain tables, notes and full notifications. Read complete prose paragraphs
    // and headings only, without treating a flattened row of unlabeled figures as a fact.
    private static final Pattern PARAGRAPH = Pattern.compile("(?is)<p(?:\\s[^>]*+)?>(.*?)</p>");
    private static final Pattern HEADING = Pattern.compile("(?is)<a\\s[^>]*href=[\"']#[^\"']+[\"'][^>]*>(.*?)</a>");
    private static final Pattern START = Pattern.compile("(?i)^(today, |the reserve bank |reserve bank of india |the following state |in line with |it (has|is) |these directions shall (come|apply|take)|the directions shall (come|apply|take)|the revised|the bank |the government |the bulletin |the instructions |with effect |the central |the mpc |on the basis |the monetary policy |the provisions )");
    private static void addRbiText(Item note, String desc) {
        Matcher m = PARAGRAPH.matcher(desc);
        while (m.find() && note.points.size() < 2) {
            String p = clean(m.group(1)).replaceFirst("^\\(?[0-9]{1,2}\\)?[. ]+\\s*", "");
            if (p.length() < 40 || !START.matcher(p).find() || p.contains("had issued") || p.endsWith(":")) continue;
            addSentences(note, p);
        }
        Matcher heads = HEADING.matcher(desc);
        while (heads.find() && note.points.size() < 2) {
            String h = clean(heads.group(1));
            if (!h.matches("[4-9]\\. .{15,140}")) continue;
            String topic = h.substring(3);
            if (note.summary == null) note.summary = "This RBI notification covers " + topic + ".";
            else note.points.add("Also covered: " + topic);
        }
    }

    private static void addSentences(Item item, String text) {
        for (String sentence : text.split("(?<=[.!?])\\s+(?=[A-Z])", 5)) {
            if (sentence.length() < 25 || sentence.length() > 330 || sentence.equalsIgnoreCase(item.title)
                || sentence.endsWith("...") || sentence.endsWith("…") || sentence.endsWith("Rs.")
                || sentence.contains("<") || sentence.contains(">")) continue;
            if (item.summary == null) item.summary = sentence;
            else if (item.points.isEmpty() && !item.summary.equals(sentence)) item.points.add(sentence);
            if (!item.points.isEmpty()) break;
        }
    }

    private static final String[][] TERMS = {
        {"CPI", "Consumer Price Index"}, {"WPI", "Wholesale Price Index"}, {"GDP", "Gross Domestic Product"},
        {"GST", "Goods and Services Tax"}, {"FDI", "Foreign Direct Investment"}, {"MSP", "Minimum Support Price"},
        {"UPI", "Unified Payments Interface"}, {"MPC", "Monetary Policy Committee"},
        {"NBFC", "Non-Banking Financial Company"}, {"NPCI", "National Payments Corporation of India"},
        {"NABARD", "National Bank for Agriculture and Rural Development"}, {"SEBI", "Securities and Exchange Board of India"},
        {"BIS", "Bureau of Indian Standards"}, {"WTO", "World Trade Organization"}, {"CGHS", "Central Government Health Scheme"},
        {"RBI", "Reserve Bank of India"}, {"ISRO", "Indian Space Research Organisation"},
        {"DRDO", "Defence Research and Development Organisation"}, {"ZSI", "Zoological Survey of India"}
    };

    private static void addRevisionPoints(Item item) {
        String text = item.source + " " + item.title + " " + item.summary;
        for (String[] entry : TERMS) {
            if (Pattern.compile("\\b" + entry[0] + "s?\\b").matcher(text).find()
                    && !text.contains(entry[1]) && item.points.size() < 2) {
                item.points.add(entry[0] + " stands for " + entry[1] + ".");
                break;
            }
        }
        String question;
        switch (item.category) {
            case "Schemes": question = "Who benefits from this scheme and what support does it offer?"; break;
            case "Finance": question = "Which institution is involved and who is affected by the update?"; break;
            case "Economy": question = "What changed and which part of the economy does it affect?"; break;
            case "Environment": question = "Which species, habitat or environmental issue is in focus?"; break;
            case "Science": question = "What is the main scientific development and why does it matter?"; break;
            default: question = "Who was involved and what was announced?";
        }
        item.points.add("Recall: " + question);
    }
}
