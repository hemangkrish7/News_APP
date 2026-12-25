# General Awareness

General Awareness is an English Android study app for RBI, SEBI, NABARD and other Indian regulatory exams. It runs on Android 7.0 (API 24) and newer with a working Android System WebView. The signed APK targets Android 16 (API 36) and contains no CPU-specific native libraries.

## Install

1. Copy **General-Awareness.apk** to your Android phone.
2. Open the file from Downloads or Files and tap **Install**. If Android requests permission, allow the file manager to install this APK. You can turn that permission off afterwards.
3. Launch **General Awareness**. The bundled edition opens immediately. Connect to the internet and tap the refresh icon to check for new stories.

## Study

- **Brief** opens the newest available publication day, with a rotating static GK lesson. Tap the date to choose another day. The progress bar records which notes you have opened.
- **Library** contains 42 lessons and their sources. Swipe the topic row to see all categories.
- **Archive** groups news by publication date in India. Choose a month and a day, then filter by subject. The archive starts with 20 stories from 23 to 25 December 2026. It grows as the phone downloads news. It does not reconstruct every historical article.
- **Saved** holds bookmarks and your own notes. Choose **Add my note** while reading or tap **+** in Saved to write a separate note. Tap Save to keep your changes.
- **Quiz** draws five questions from 42 offline practice questions, with explanations and an answer review. The questions cover exam fundamentals.
- The magnifying glass searches downloaded news, lessons and your notes. A source link opens the original publication in your browser.

## News and privacy

The app requests published stories from RBI, SEBI, the Press Information Bureau, The Hindu, BusinessLine and The Economic Times. The phone selects relevant entries, extracts short passages, classifies them by topic and adds revision prompts. Some official entries may provide only a headline or short notice. Check the linked publication before relying on any date, figure or rule.

Android schedules a daily background check with a network connection. Power saving, force stopping the app and unavailable feeds can postpone updates. When the app is open, it checks periodically and on resume if the last check is at least 30 minutes old. Refresh checks immediately. These are scheduled and on-demand checks, without push alerts.

The phone keeps news in a private SQLite database. Bookmarks, read status, the last quiz result and personal notes use app-local WebView storage. No account, API key, analytics or cloud sync is required. The app contacts news publishers directly and does not send your notes or searches to them. Clearing app data or uninstalling removes your local history and personal notes.

## Rebuild on Windows

Use PowerShell 7, a JDK 17 or newer and Android build tools 36. With the current workspace run `./build.ps1`. On a fresh checkout, `./build.ps1 -DownloadSdk` fetches the pinned tools and platform from Google and checks their hashes. Use the Android SDK subject to its licence.

Keep the entire **.signing** directory private and back it up securely. It holds the local release certificate, private key and its password file. Sharing the APK alone is sufficient. To ship an in-place upgrade, retain this signing identity and application ID and increment the manifest version code.

## Checks

The build script runs APK signature, ZIP alignment and manifest checks. The tests below exercise the parser, archival SQL and browser interface separately. They do not run the Android OS scheduler.

```powershell
javac --release 8 -encoding UTF-8 -d .build/check src/in/ga/learner/Feeds.java tests/FeedCheck.java
java -cp .build/check in.ga.learner.FeedCheck
java -cp .build/check in.ga.learner.FeedCheck --live --tsv .build/live.tsv
node tests/archive.cjs
$env:GA_FEED_DUMP = "$PWD/.build/live.tsv"
node tests/ui.cjs
```

Use Node 24 with the Playwright package available to Node and Google Chrome installed. The live check needs internet access. The browser test simulates the Android bridge and supports `GA_ASSETS` pointing to the extracted APK assets directory. Test fixtures and screen captures stay outside the APK.

## Credits

The bundled Plus Jakarta Sans font comes from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/plusjakartasans) under the [SIL Open Font License](assets/OFL.txt). The book icon and Parliament illustration are original vector artwork. Each study item includes its own publisher link.
