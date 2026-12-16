# GymKhana

A white-label app that digitises and gamifies a gym. Live demo (dummy gym, 10 trainers, 100 members): https://gymkhana.sajeshsoman6.workers.dev

- **Owner (web and phone):** members, revenue and usage, renewals, team (attendance, clients, revenue, leave, level), roster (every trainer's weekly rotation and an hour-by-hour coverage grid that flags hours with no trainer), leaderboards and the gym TV screen.
- **Trainer (phone):** clock-in, attendance and leave, a calendar of one-hour slots (block time, book clients in, cancel), weekly work hours (shifts may run past midnight for 24-hour gyms), earnings, profile and rates.
- **Member (phone):** weekly rings, streak, badges, activity feed with kudos, NFC tap logging, Instagram-style profiles with posts, workout-together requests (with a same-gender-only option), trainer calendars with their work hours and free slots to book, leaderboards.
- **Switch profile** from the top bar on any screen; recent profiles are remembered.

```bash
python3 -m http.server 8000   # run locally, open http://localhost:8000
node check.mjs                # logic self-check
node build.mjs && npx wrangler deploy   # publish to Cloudflare Workers
```

**New gym:** edit `GYM` at the top of `app.js` (name, currency, plans, weekly goals, machines, photos).

**NFC (Chrome on Android, Web NFC):**
- Treadmill and scale (the gym's IoT units) send one text record of JSON: `{"type":"run","km":5.2,"min":30,"kcal":310}` or `{"type":"scale","kg":71.4}`.
- Every other machine has a tag holding its id, e.g. `leg-press` (or `{"type":"machine","id":"leg-press"}`). Each tap logs one set, copying your last weight and reps on that machine; edit them in the app.

**Not built yet:** backend and real sign-in (each browser keeps its own copy of the data; a profile picker stands in for sign-in), payments, Strava / Google Health sync.

Portraits: randomuser.me. Photographs: Wikimedia Commons, credited on the sign-in screen.
