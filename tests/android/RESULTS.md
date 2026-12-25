# General Awareness Android test

**Passed on 25 December 2026** using the signed [General-Awareness.apk](../../General-Awareness.apk) in an isolated Android 12L emulator, API 32, 780 × 1688, x86_64, Android System WebView 95.0.4638.74.

The installed base APK and the delivered file had the same SHA-256 hash.

```
2B46556C7A2A361B1CF9BE8C0D5266960E99D42E76F11FCE978F01532FFF2984
```

| Check | Observed result |
|---|---|
| Signature, alignment and installation | APK signature schemes v2 and v3 passed. Installation succeeded and the [first launch](launch.png) opened the daily brief. |
| Live update | The [December archive](archive.png) showed 38 stories after the initial fetch. The APK included 20 dated stories. Counts depend on publisher availability. |
| Background update | Android registered job 1407 with a one-day interval and a network requirement. Android recorded successful execution, including an early test run with the app in the background. |
| Offline restart | After a force stop and cold launch in airplane mode, [downloaded stories and reading progress](offline.png) remained available. Manual refresh showed a retry message. |
| Saved content | A [bookmark and a personal annotation](saved.png) survived the offline restart. |
| Search | [Offline search](search.png) found the downloaded RBI Bulletin for December 2026, which was absent from the bundled edition. |
| Quiz | The [finance quiz](answer.png) accepted answers and displayed explanations. The [results](quizfinal.png) reviewed all five selections. The automated test selected incorrect answers, so the displayed score of zero was expected. |
| Network recovery | The app [returned to the connected view](reconnected.png) after networking was restored and the update retried. |
| Stability | No crash entries appeared in the emulator's Android crash log during this test. |

A separate browser test exposed a month selector mismatch when a refresh completed while searching from an older archive day. The fix was included in this APK. The regression test passed against the files extracted from the signed build.

This run did not test a physical handset, other Android versions, or a full 24-hour interval. The emulator and its virtual phone data were removed after testing.
