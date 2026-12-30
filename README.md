# ClimbingHub

An offline training app for climbers: a 12-week plan, a workout player with timers, a climbing log, stretching routines and progress charts. It runs in the browser and installs on a phone's Home Screen. There is no account and no server. All data stays on the device.

## Install on iPhone

1. Open the published page in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open the app from the Home Screen once while online. After that it works offline.

Safari and the installed app keep separate data, so install before logging. Export a backup in **More > Settings and backup** every few weeks.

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

Sources and evidence levels are shown in the app under **More > Research**. Summaries are based on abstracts and published summaries, not a full reading of every paper. The 12-week plan as a whole has not been tested in a study. This is a training log, not medical advice.

Fonts: Barlow and Barlow Condensed, SIL Open Font License 1.1.
