# GymKhana

A white-label app that digitises and gamifies a gym. Three profiles, each seeing only its own views:

- **Owner:** members, revenue and usage, renewals, team (attendance, clients, revenue, leave, trainer level), leaderboards and the gym TV screen.
- **Trainer:** attendance and leave, bookings, earnings, and their profile (experience, hourly and monthly rates).
- **Member:** activity with streak and badges, tap or manual logging, membership, the trainers showcase, people (profiles, stats, dated workout-together requests to accept or decline) and leaderboards.

No build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
node check.mjs                # logic self-check
```

**New gym:** edit `GYM` at the top of `app.js` (name, currency, locale, plans, accent colour).

**Treadmill / scale tap:** write an NFC tag with one text record of JSON, e.g. `{"type":"run","km":5.2,"min":30,"kcal":310}` or `{"type":"scale","kg":71.4}`. Reading works in Chrome on Android (Web NFC).

**Not built yet:** backend, real sign-in (a profile picker stands in), payments, Strava / Google Health sync. Data lives in the browser's localStorage and starts as sample data.
