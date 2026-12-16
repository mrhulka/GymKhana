# GymKhana

A white-label gym app: Owner dashboard, Trainer view, Member app and a leaderboard screen for the gym TVs. No build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
node check.mjs                # logic self-check
```

**New gym:** edit `GYM` at the top of `app.js` (name, currency, locale, plans, accent colour).

**Treadmill / scale tap:** write an NFC tag with one text record of JSON, e.g. `{"type":"run","km":5.2,"min":30,"kcal":310}` or `{"type":"scale","kg":71.4}`. Reading works in Chrome on Android (Web NFC).

**Not built yet:** backend, sign-in, payments, Strava / Google Health sync. Data lives in the browser's localStorage and starts as sample data.
