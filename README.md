# ClimbingHub

An offline training app for climbers: structured plans or casual weekly goals, a workout player with timers, a log for whole sessions and single climbs, stretching routines, a video library and progress charts. It runs in the browser and installs on a phone's Home Screen. There is no account and no server. All data stays on the device.

## Install on iPhone

1. Open the published page in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open the app from the Home Screen once while online. After that it works offline.

Safari and the installed app keep separate data, so install before logging. Export a backup in **More > Settings and backup** every few weeks.

## Climbing methods and drills

Limit bouldering, 4×4s, boulder intervals, problems on the minute, short hard links, 90/90 intervals, up-down-ups, pyramids and 11 technique drills. Each has steps, mistakes, easier and harder versions, a drawing and its sources. The player times rounds and rests. Interval bouldering has one small controlled trial behind it; most of the rest is coaching practice and is labelled that way.

## Timer sound with a locked phone

iOS suspends Web Audio when the phone locks. With **More > Settings > Keep going when the phone locks**, all beeps of an exercise are rendered into one audio track that plays like a song. Whether iOS keeps it running in a Home Screen app depends on the version, so the setting has a test button. It pauses other music and is off by default. Sets are only logged automatically up to the point where the track really played.

## Grippy screenshots

No export of hangboard workouts from Grippy could be found, so the app reads screenshots:

1. `src/lib/ocr.ts` enlarges the pictures and recognises the text on the device with Tesseract. The files (about 7 MB) are served from the app's own site, load on first use and are then cached for offline use. Pictures are never uploaded or stored.
2. `src/lib/grippy.ts` looks for a name, date, duration, sets, hangs, hang time, weight and completion, next to, above or below their labels. It leaves fields empty instead of guessing.
3. Several screenshots are sorted into workouts by date and name.
4. You check and correct everything before it is saved.

The label patterns are general and have not been tuned on real Grippy result screens yet. To add a case, put its recognised text into `tests/features.test.ts`.

## Develop

```bash
npm ci
npm run dev
npm test
npm run build
```

`npm run e2e` checks the main flows in a phone-sized browser. It needs Playwright with Chromium, and `npm run preview` running after a build.

A push to `main` runs the tests and publishes the app with GitHub Pages. The Pages source must be set to **GitHub Actions**.

## Where things are

- `src/data`: exercises, workouts, studies, grades and stick-figure poses
- `src/lib`: plan logic, load suggestions, timers, storage and sound
- `src/ui`: screens
- `src/sw.js`: offline cache, filled in at build time

## Training content

Sources and evidence levels are shown in the app under **More > Research**. Summaries are based on abstracts and published summaries, not a full reading of every paper. The plans as a whole have not been tested in a study. Videos link to YouTube and belong to their makers; thumbnails and playback load from YouTube and need the internet. This is a training log, not medical advice.

Fonts: Barlow and Barlow Condensed, SIL Open Font License 1.1. Text recognition: Tesseract.js, Apache License 2.0.
