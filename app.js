// One app, three profiles: owner (web + phone), trainer and member (phone-first web app), plus the gym TV screen.
// ponytail: no backend or auth yet. Data lives in this browser's localStorage, seeded with a dummy gym, and the
// profile picker stands in for sign-in. A shared database and real sign-in come before a real gym uses it.

// ---- White-label: what changes per gym ----
let photoN = 0; // pictures live in img/<n>.jpg, in the order listed
const lib = (file, author, licence) => ({ src: `img/${photoN++}.jpg`, href: `https://commons.wikimedia.org/wiki/File:${decodeURIComponent(file.split('/').pop())}`, credit: `${author} (${licence})` });
export const GYM = {
  id: 'forge',
  name: 'Forge Fitness',
  currency: 'INR',
  locale: 'en-IN',
  plans: [
    { id: 'month', name: 'Monthly', months: 1, price: 2000 },
    { id: 'quarter', name: 'Quarterly', months: 3, price: 5400 },
    { id: 'year', name: 'Annual', months: 12, price: 18000 },
  ],
  goals: { kcal: 2500, km: 15, sets: 60 }, // weekly rings
  // Each machine carries an NFC tag holding its id (or {"type":"machine","id":...}). One tap = one set.
  machines: [
    ['leg-press', 'Leg press'], ['chest-press', 'Chest press'], ['lat-pulldown', 'Lat pulldown'], ['seated-row', 'Seated row'], ['shoulder-press', 'Shoulder press'],
    ['leg-curl', 'Leg curl'], ['leg-extension', 'Leg extension'], ['cable-cross', 'Cable crossover'], ['smith', 'Smith machine'], ['pec-deck', 'Pec deck'],
  ].map(([id, name]) => ({ id, name })),
  // Dummy pictures for profiles and posts, from Wikimedia Commons.
  photos: [
    lib('1/19/Colorful_pile_of_dumbbells_at_the_gym.jpg', 'Ser Amantio di Nicolao', 'CC BY-SA 4.0'),
    lib('a/ad/Close-up_Hand_holding_dumbbell_in_gym.jpg', 'Nenad Stojkovic', 'CC BY 2.0'),
    lib('9/95/Exercise_Treadmill_Convey_Motion.jpg', 'Larry D. Moore', 'CC BY 4.0'),
    lib('9/99/Human_running_gait_-_terminal_swing_to_heel_strike_%28runner_with_Asics_Metaspeed_Edge_Paris_-_2024_Ljubljana_Marathon%29.jpg', 'Petar Milošević', 'CC BY-SA 4.0'),
    lib('f/f8/Naam_Yoga_LA_Class.jpg', 'Drmirshak', 'CC BY-SA 3.0'),
    lib('6/65/Yogi_unrolling_yoga_mat_on_the_floor._%2850214718967%29.jpg', 'Nenad Stojkovic', 'CC BY 2.0'),
    lib('f/fe/Paddleboard_yoga.jpg', 'kallerna', 'CC BY-SA 4.0'),
    lib('0/04/Cycling_Amsterdam_03.jpg', 'Alfredo Borba', 'CC BY-SA 4.0'),
    lib('8/8c/Swimming_Pool_lanes_and_starting_blocks_at_AIS.jpg', 'KeepActive Australia', 'CC BY-SA 4.0'),
  ],
};

// ---- Pure helpers (tested in check.mjs) ----
const DAY = 864e5;
export const iso = (d) => new Date(d).toLocaleDateString('en-CA');
export const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => { const d = new Date(s + 'T00:00'); d.setMonth(d.getMonth() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / DAY);
export const age = (dob, today) => { const [y, m, d] = dob.split('-').map(Number); const [ty, tm, td] = today.split('-').map(Number); return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0); };
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Master'];

export function expiring(members, today, within = 14) {
  return members.map((m) => ({ ...m, left: daysBetween(today, m.expiry) })).filter((m) => m.left <= within && m.left >= -30).sort((a, b) => a.left - b.left);
}

export const METRICS = {
  km: { label: 'Distance run', unit: 'km', of: (w) => (w.type === 'run' ? w.km : 0), digits: 1 },
  kcal: { label: 'Calories burned', unit: 'kcal', of: (w) => w.kcal, digits: 0 },
  workouts: { label: 'Workouts', unit: '', of: () => 1, digits: 0 },
  minutes: { label: 'Minutes trained', unit: 'min', of: (w) => w.min, digits: 0 },
  sets: { label: 'Sets on machines', unit: 'sets', of: () => 1, digits: 0, from: 'sets' },
};

// Full ranking, highest first; screens slice what they show.
export function board(db, metric, days, today) {
  const M = METRICS[metric], from = addDays(today, -days + 1), tot = {};
  for (const w of db[M.from || 'workouts']) if (w.date >= from && w.date <= today) tot[w.memberId] = (tot[w.memberId] || 0) + M.of(w);
  return Object.entries(tot).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([memberId, value]) => ({ memberId, value }));
}

export function revenueByMonth(payments, today, months = 12) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = addMonths(today.slice(0, 8) + '01', -i).slice(0, 7);
    out.push({ key, total: payments.filter((p) => p.date.startsWith(key)).reduce((s, p) => s + p.amount, 0) });
  }
  return out;
}

export function totals(db, memberId, from, to) {
  const t = { km: 0, kcal: 0, workouts: 0, min: 0, sets: 0 };
  for (const w of db.workouts) if (w.memberId === memberId && w.date >= from && w.date <= to) { t.km += w.type === 'run' ? w.km : 0; t.kcal += w.kcal; t.min += w.min; t.workouts++; }
  for (const x of db.sets) if (x.memberId === memberId && x.date >= from && x.date <= to) t.sets++;
  return t;
}

// Consecutive days with a workout, counting back from today (or yesterday, so a streak survives until tonight).
export function streak(workouts, memberId, today) {
  const days = new Set(workouts.filter((w) => w.memberId === memberId).map((w) => w.date));
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function badges(db, memberId, today) {
  const runs = db.workouts.filter((w) => w.memberId === memberId && w.type === 'run');
  const month = totals(db, memberId, addDays(today, -29), today);
  const all = totals(db, memberId, '0000-00-00', today);
  const early = db.checkins.filter((c) => c.memberId === memberId && c.hour < 8).length;
  return [
    ['5K', 'First 5K', 'One run of 5 km or more', runs.some((w) => w.km >= 5)],
    ['100', '100 km club', '100 km run in total', all.km >= 100],
    ['12', 'Regular', '12 workouts in 30 days', month.workouts >= 12],
    ['6AM', 'Early bird', '10 check-ins before 8 am', early >= 10],
    ['5D', 'On fire', 'Train 5 days in a row', streak(db.workouts, memberId, today) >= 5],
    ['10K', 'Furnace', '10,000 kcal in 30 days', month.kcal >= 10000],
    ['IRON', 'Iron', '100 machine sets in 30 days', month.sets >= 100],
  ].map(([mark, name, how, won]) => ({ mark, name, how, won }));
}

// Both people must be fine with the pairing: someone who trains with their own gender only is never paired across.
export const canPair = (a, b) => a.id !== b.id && (a.gender === b.gender || (a.trainWith !== 'same' && b.trainWith !== 'same'));

// What a tap read. Treadmill and scale (the gym's IoT units) send JSON; machine tags hold the machine id.
export function parseTag(text, machines = GYM.machines) {
  const t = String(text || '').trim();
  if (machines.some((m) => m.id === t)) return { kind: 'set', machine: t };
  let v; try { v = JSON.parse(t); } catch { return null; }
  if (v?.type === 'scale' && +v.kg > 0 && +v.kg < 400) return { kind: 'weight', kg: +v.kg };
  if (['run', 'treadmill', 'cycle'].includes(v?.type) && +v.min > 0) return { kind: 'workout', type: v.type === 'cycle' ? 'cycle' : 'run', km: +v.km || 0, min: +v.min, kcal: +v.kcal || 0 };
  if (v?.type === 'machine' && machines.some((m) => m.id === v.id)) return { kind: 'set', machine: v.id };
  return null;
}

// A tapped set starts as a copy of your last set on that machine.
export function nextSet(sets, memberId, machine) {
  const last = sets.filter((x) => x.memberId === memberId && x.machine === machine).sort((a, b) => a.ts - b.ts).at(-1);
  return last ? { kg: last.kg, reps: last.reps } : { kg: 20, reps: 10 };
}

// ---- Trainer calendars ----
// A trainer's roster is 7 entries, Sunday first: [startHour, endHour] or null for a day off.
// end < start means the shift runs past midnight (22 to 6), which a 24-hour gym needs.
export const hh = (h) => `${String(h).padStart(2, '0')}:00`;
export const shiftLabel = (s) => (s ? `${hh(s[0])} to ${hh(s[1] % 24)}` : 'Off');
const weekday = (d) => new Date(d + 'T00:00').getDay();
export const onLeave = (tr, d) => tr.leaves.some((l) => l.status === 'approved' && d >= l.from && d <= l.to);
export function dutyHours(tr, date) { // hours of `date` the trainer works, counting last night's shift
  const out = new Set(), cur = tr.roster[weekday(date)], prev = addDays(date, -1), last = tr.roster[weekday(prev)];
  if (cur && !onLeave(tr, date)) for (let h = cur[0]; h < (cur[1] > cur[0] ? cur[1] : 24); h++) out.add(h);
  if (last && last[1] < last[0] && !onLeave(tr, prev)) for (let h = 0; h < last[1]; h++) out.add(h);
  return [...out].sort((a, b) => a - b);
}
// One-hour slots on a day: free, booked (a member), blocked (trainer's own time) or past.
export function slots(bookings, tr, date, now = new Date()) {
  return dutyHours(tr, date).map((h) => {
    const time = hh(h), b = bookings.find((x) => x.trainerId === tr.id && x.date === date && x.time === time), past = new Date(`${date}T${time}`) <= now;
    return { h, time, booking: b, past, state: b ? (b.kind === 'block' ? 'blocked' : 'booked') : past ? 'past' : 'free' };
  });
}

// ---- The dummy gym: 10 trainers, 100 members, deterministic ----
export function seed(today) {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const portrait = (g, n) => `https://randomuser.me/api/portraits/${g === 'F' ? 'women' : 'men'}/${n}.jpg`;
  const FN = {
    F: ['Asha', 'Priya', 'Meera', 'Kavya', 'Sara', 'Nisha', 'Ananya', 'Riya', 'Divya', 'Tara', 'Leela', 'Fatima', 'Isha', 'Neha', 'Zoya', 'Pooja', 'Aditi', 'Maya', 'Sneha', 'Anjali', 'Diya', 'Ira', 'Sana', 'Kriti', 'Nandini'],
    M: ['Arjun', 'Rohan', 'Vikram', 'Kabir', 'Aditya', 'Nikhil', 'Sameer', 'Rahul', 'Dev', 'Imran', 'Karan', 'Varun', 'Siddharth', 'Aman', 'Joel', 'Farhan', 'Manav', 'Yash', 'Tejas', 'Gautam', 'Neil', 'Omar', 'Ishaan', 'Aarav', 'Vihaan'],
  };
  const LN = ['Rao', 'Nair', 'Iyer', 'Menon', 'Thomas', 'Pillai', 'Das', 'Kapoor', 'Shetty', 'Bose', 'Joseph', 'Khan', 'Gupta', 'Varma', 'Ali', 'Reddy', 'Sen', 'Kurian', 'Mehta', 'Shah'];
  const BIOS = ['Chasing a sub-25 minute 5K.', 'Leg day is my favourite day.', 'Early riser. Coffee, then cardio.', 'Training for my first half marathon.', 'Getting stronger every week.', 'Back after a long break.', 'Powerlifting, slowly and safely.', 'Yoga on Sundays, weights the rest.', 'Part of the 7 am crew.', 'Cycling and core.', 'Down 8 kg and counting.', 'Happy to spot you, just ask.'];
  const CAPS = ['Morning session done', 'New personal best today', 'Leg day, survived', 'Rest day stretch', 'Sunday long run', 'Training with the crew', 'Felt strong today', 'Back at it'];

  const members = Array.from({ length: 100 }, (_, i) => {
    const gender = i < 50 ? 'F' : 'M', k = i % 50, plan = pick(GYM.plans);
    return {
      id: 'm' + (i + 1), gender, name: `${FN[gender][k % 25]} ${LN[(k * 7 + (gender === 'F' ? 3 : 11)) % 20]}`,
      dob: `${int(1975, 2006)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`,
      joined: addDays(today, -int(20, 900)), plan: plan.id, expiry: addDays(today, int(-20, 80)),
      photo: portrait(gender, k), cover: int(0, GYM.photos.length - 1), bio: pick(BIOS),
      shareStats: r() > 0.12, openToTrain: r() > 0.5, trainWith: r() > 0.7 ? 'same' : 'anyone',
    };
  });
  Object.assign(members[0], { openToTrain: true, shareStats: true, trainWith: 'anyone' });

  const trainers = [
    ['Kiran Joshi', 'M', 'Strength and powerlifting', 'Master', 12, 800, 9000], ['Anjali Verma', 'F', 'Running and endurance', 'Advanced', 7, 700, 8000],
    ['Rafael Costa', 'M', 'Mobility and rehab', 'Advanced', 9, 900, 10000], ['Sneha Patil', 'F', 'HIIT and fat loss', 'Intermediate', 3, 650, 7500],
    ['Arif Hussain', 'M', 'Beginners and form', 'Beginner', 1, 450, 5000], ['Meghna Rao', 'F', 'Yoga and mobility', 'Master', 14, 850, 9500],
    ['Jason Fernandes', 'M', 'Functional and CrossFit', 'Intermediate', 4, 600, 7000], ['Lakshmi Krishnan', 'F', 'Pilates and core', 'Advanced', 8, 750, 8500],
    ['Harpreet Gill', 'M', 'Boxing and conditioning', 'Master', 15, 1000, 11000], ['Tanya Mehra', 'F', 'Dance cardio', 'Beginner', 2, 400, 4500],
  ].map(([name, gender, focus, level, years, rateHour, rateMonth], i) => ({
    id: 't' + (i + 1), name, gender, focus, level, years, rateHour, rateMonth, photo: portrait(gender, 60 + i),
    // 24-hour rotation: morning 5 to 13, evening 13 to 21, night 21 to 5; one day off a week
    roster: Array.from({ length: 7 }, (_, d) => (d === i % 7 ? null : [[5, 13], [13, 21], [5, 13], [13, 21], [21, 5]][i % 5])),
    attendance: Array.from({ length: 45 }, (_, d) => addDays(today, -d - 1)).filter(() => r() > 0.12), leaves: [],
  }));
  trainers[1].leaves.push({ id: 'l1', from: addDays(today, 5), to: addDays(today, 7), reason: 'Family wedding', status: 'pending' });
  trainers[2].leaves.push({ id: 'l2', from: addDays(today, -12), to: addDays(today, -11), reason: 'Unwell', status: 'approved' });

  const workouts = [], sets = [], weights = [], checkins = [], payments = [], bookings = [], posts = [];
  for (const m of members) {
    const keen = r();
    let kg = m.gender === 'F' ? int(52, 78) : int(64, 96);
    for (let d = 89; d >= 0; d--) {
      const date = addDays(today, -d);
      if (r() < 0.25 + keen * 0.5) {
        const type = pick(['run', 'run', 'strength', 'cycle']), min = int(25, 75);
        const km = type === 'run' ? Math.round(min * (0.12 + r() * 0.08) * 10) / 10 : 0;
        workouts.push({ id: `w${workouts.length}`, memberId: m.id, date, type, min, km, kcal: Math.round(min * (type === 'strength' ? 6 : 10) * (0.8 + r() * 0.4)), source: type === 'run' ? pick(['treadmill', 'treadmill', 'strava']) : type === 'strength' ? 'machine taps' : 'manual', kudos: [] });
        if (type === 'strength' && d < 14) for (let k = int(3, 5); k--;) {
          const mc = pick(GYM.machines), base = (m.gender === 'F' ? 15 : 30) + int(0, 6) * 5;
          for (let n = 3; n--;) sets.push({ id: `s${sets.length}`, memberId: m.id, date, machine: mc.id, kg: base, reps: int(8, 12), ts: new Date(date + 'T07:00').getTime() + sets.length });
        }
        if (d < 30) checkins.push({ memberId: m.id, date, hour: r() < 0.55 ? int(6, 9) : r() < 0.7 ? int(17, 21) : int(10, 16) });
      }
      if (d % 7 === 0) { kg -= r() * 0.6 - 0.2; weights.push({ memberId: m.id, date, kg: Math.round(kg * 10) / 10 }); }
    }
    const plan = GYM.plans.find((p) => p.id === m.plan);
    for (let start = addMonths(m.expiry, -plan.months); start >= m.joined && start >= addDays(today, -400); start = addMonths(start, -plan.months)) payments.push({ date: start, amount: plan.price, kind: 'plan', memberId: m.id });
    for (let k = int(1, 9); k--;) posts.push({ id: `p${posts.length}`, memberId: m.id, img: int(0, GYM.photos.length - 1), caption: pick(CAPS), date: addDays(today, -int(0, 120)), likes: int(3, 60) });
  }
  for (const w of workouts) if (w.date >= addDays(today, -3)) w.kudos = Array.from({ length: int(0, 8) }, () => pick(members).id).filter((id, i, a) => id !== w.memberId && a.indexOf(id) === i);
  for (let i = 0; i < 260; i++) {
    const t = pick(trainers), m = pick(members), kind = r() < 0.85 ? 'session' : 'month', date = addDays(today, i < 120 ? int(0, 13) : int(-120, -1));
    const hours = dutyHours(t, date), time = hours.length ? hh(pick(hours)) : null;
    if (!time || bookings.some((b) => b.trainerId === t.id && b.date === date && b.time === time)) continue;
    const b = { id: 'b' + i, memberId: m.id, trainerId: t.id, date, time, kind, amount: kind === 'session' ? t.rateHour : t.rateMonth };
    bookings.push(b);
    payments.push({ date, amount: b.amount, kind: 'pt', trainerId: t.id, memberId: m.id });
  }
  return {
    members, trainers, workouts, sets, weights, checkins, payments, bookings, posts,
    requests: [
      { id: 'r1', from: 'm23', to: 'm1', date: addDays(today, 1), time: '07:00', status: 'pending' },
      { id: 'r2', from: 'm1', to: 'm5', date: addDays(today, 2), time: '18:00', status: 'accepted' },
      { id: 'r3', from: 'm1', to: 'm60', date: addDays(today, 3), time: '06:30', status: 'pending' },
    ],
    boards: [
      { id: 'b-km', metric: 'km', days: 7, title: 'Top runners this week' },
      { id: 'b-kcal', metric: 'kcal', days: 30, title: 'Calorie burners this month' },
      { id: 'b-sets', metric: 'sets', days: 7, title: 'Iron this week' },
      { id: 'b-wo', metric: 'workouts', days: 30, title: 'Most consistent this month' },
    ],
    sources: {},
  };
}

// ---- Browser app ----
if (typeof document !== 'undefined') {
  const KEY = 'gymkhana:' + GYM.id + ':v4', SKEY = KEY + ':me', RKEY = KEY + ':recent';
  const today = () => iso(new Date());
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(today()); } catch { db = seed(today()); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Could not save on this device. Storage is full or blocked.'); } };
  save();
  let session = null; // { role, id }
  try { session = JSON.parse(localStorage.getItem(SKEY)); } catch {}

  const $app = document.getElementById('app'), $tabs = document.getElementById('tabs'), $dock = document.getElementById('dock'), $me = document.getElementById('me'), $switch = document.getElementById('switcher');
  document.title = GYM.name;
  document.getElementById('wordmark').textContent = GYM.name;

  // ---- Small helpers ----
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const money = (n) => new Intl.NumberFormat(GYM.locale, { style: 'currency', currency: GYM.currency, maximumFractionDigits: 0 }).format(n);
  const num = (n, d = 0) => new Intl.NumberFormat(GYM.locale, { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
  const date = (s) => new Date(s + 'T00:00').toLocaleDateString(GYM.locale, { day: 'numeric', month: 'short' });
  const dayName = (s) => s === today() ? 'Today' : s === addDays(today(), 1) ? 'Tomorrow' : new Date(s + 'T00:00').toLocaleDateString(GYM.locale, { weekday: 'long', day: 'numeric', month: 'short' });
  const month = (k) => new Date(k + '-01T00:00').toLocaleDateString(GYM.locale, { month: 'short' });
  const when = (r) => `${dayName(r.date)}, ${r.time}`;
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const first = (p) => p.name.split(' ')[0];
  const member = (id) => db.members.find((m) => m.id === id);
  const trainer = (id) => db.trainers.find((t) => t.id === id);
  const plan = (id) => GYM.plans.find((p) => p.id === id);
  const machine = (id) => GYM.machines.find((m) => m.id === id);
  const icon = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const initials = (n) => n.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const avatar = (p, size = '') => `<span class="avatar ${size}">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : esc(initials(p.name))}</span>`;
  const who = (p, extra = '') => `<span class="who">${avatar(p)}<span>${esc(p.name)}${extra}</span></span>`;
  const stat = (label, value, tone = '') => `<div class="tile ${tone}"><span class="tile__label">${label}</span><span class="tile__value">${value}</span></div>`;
  const empty = (text) => `<p class="empty">${text}</p>`;
  const sameOnly = (p) => (p.gender === 'F' ? 'Trains with women only' : 'Trains with men only');
  const clientsOf = (trId) => new Set(db.bookings.filter((b) => b.trainerId === trId && b.memberId && b.date >= addDays(today(), -29)).map((b) => b.memberId)).size;
  const photo = (i) => GYM.photos[i] || GYM.photos[0];
  const shiftOn = (tr, d) => tr.roster[new Date(d + 'T00:00').getDay()];
  const onDutyNow = (tr) => dutyHours(tr, today()).includes(new Date().getHours());
  const dutyChip = (tr) => onDutyNow(tr) ? '<span class="chip chip--go">On the floor now</span>' : `<span class="chip">${shiftOn(tr, today()) ? `Today ${shiftLabel(shiftOn(tr, today()))}` : 'Off today'}</span>`;
  // Two weeks of days to pick from; `href` builds the link for a day.
  const dayStrip = (sel, href, n = 14) => `<nav class="daystrip" aria-label="Day">${Array.from({ length: n }, (_, i) => addDays(today(), i)).map((d) => { const x = new Date(d + 'T00:00'); return `<a href="${href(d)}" ${d === sel ? 'aria-current="date"' : ''}><small>${i0(d)}</small><strong>${x.getDate()}</strong></a>`; }).join('')}</nav>`;
  const i0 = (d) => d === today() ? 'Today' : new Date(d + 'T00:00').toLocaleDateString(GYM.locale, { weekday: 'short' });
  const pickDay = (q) => { const d = q.get('d'); return d && d >= today() ? d : today(); };
  const postSrc = (p) => p.src || photo(p.img).src;
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }

  // Three weekly rings: burn, distance, sets.
  function rings(t) {
    const g = GYM.goals, parts = [['burn', t.kcal / g.kcal, 52], ['dist', t.km / g.km, 39], ['go', t.sets / g.sets, 26]];
    return `<svg class="rings" viewBox="0 0 120 120" role="img" aria-label="This week: ${num(t.kcal)} of ${num(g.kcal)} kcal, ${num(t.km, 1)} of ${g.km} km, ${t.sets} of ${g.sets} sets">
      ${parts.map(([k, p, rad]) => `<circle class="rings__track" cx="60" cy="60" r="${rad}"/><circle class="rings__bar rings__bar--${k}" cx="60" cy="60" r="${rad}" pathLength="100" stroke-dasharray="${Math.min(100, p * 100).toFixed(1)} 100"/>`).join('')}</svg>`;
  }
  function bars(series, fmt) {
    const max = Math.max(1, ...series.map((s) => s.total));
    return `<div class="bars" role="img" aria-label="${esc(series.map((s) => `${s.label} ${fmt(s.total)}`).join(', '))}">${series.map((s) => `<div class="bars__col" title="${esc(fmt(s.total))}"><span class="bars__bar" style="--h:${s.total / max}"></span><span class="bars__x">${esc(s.label)}</span></div>`).join('')}</div>`;
  }
  function spark(points) {
    if (points.length < 2) return '';
    const ys = points.map((p) => p.kg), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
    const xy = points.map((p, i) => [(i / (points.length - 1)) * 100, 36 - ((p.kg - lo) / span) * 32]);
    return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="${xy.map((p) => p.join(',')).join(' ')}"/></svg>`;
  }
  // Podium for the top three, a list for the rest.
  function renderBoard(b, meId, limit = 10) {
    const M = METRICS[b.metric], all = board(db, b.metric, b.days, today());
    if (!all.length) return empty('No activity in this window yet. The first tap takes the top spot.');
    const row = (r, i) => ({ p: member(r.memberId), i, v: `${num(r.value, M.digits)}<small>${M.unit}</small>` });
    const top = all.slice(0, 3).map(row), rest = all.slice(3, limit).map((r, i) => row(r, i + 3));
    const mine = meId ? all.findIndex((r) => r.memberId === meId) : -1;
    return `<div class="board">
      <ol class="podium">${[top[1], top[0], top[2]].filter(Boolean).map(({ p, i, v }) => `<li class="podium__p podium__p--${i + 1} ${p.id === meId ? 'is-me' : ''}">${avatar(p, 'avatar--lg')}<span class="podium__name">${esc(first(p))}</span><span class="podium__val">${v}</span><span class="podium__step">${i + 1}</span></li>`).join('')}</ol>
      <ol class="ranks" start="4">${rest.map(({ p, i, v }) => `<li class="${p.id === meId ? 'is-me' : ''}"><span class="ranks__n">${i + 1}</span>${who(p)}<span class="ranks__v">${v}</span></li>`).join('')}</ol>
      ${mine >= limit ? `<p class="ranks__mine">You are number ${mine + 1} with ${num(all[mine].value, M.digits)} ${M.unit}</p>` : ''}
    </div>`;
  }

  // ---- Owner (web and phone) ----
  const owner = {
    overview() {
      const t = today(), mk = t.slice(0, 7), prev = addMonths(t.slice(0, 8) + '01', -1).slice(0, 7);
      const sum = (k, kind) => db.payments.filter((p) => p.date.startsWith(k) && (!kind || p.kind === kind)).reduce((s, p) => s + p.amount, 0);
      const from30 = addDays(t, -29), hours = Array.from({ length: 18 }, (_, i) => i + 5);
      const perHour = hours.map((h) => db.checkins.filter((c) => c.hour === h && c.date >= from30).length), maxH = Math.max(1, ...perHour);
      const rev = revenueByMonth(db.payments, t).map((r) => ({ label: month(r.key), total: r.total }));
      return `<div class="head"><h1>Overview</h1><span class="sub">${esc(new Date().toLocaleDateString(GYM.locale, { dateStyle: 'full' }))}</span></div>
      <div class="tiles">
        ${stat('Revenue this month', money(sum(mk)), 'tile--go')}${stat('Last month', money(sum(prev)))}${stat('Personal training this month', money(sum(mk, 'pt')))}
        ${stat('Active members', `${db.members.filter((m) => m.expiry >= t).length}<small>of ${db.members.length}</small>`)}
        ${stat('Visits a day, last 30 days', num(db.checkins.filter((c) => c.date >= from30).length / 30, 1))}
        ${stat('Joined, last 30 days', db.members.filter((m) => m.joined >= from30).length)}
        ${stat('Lapsed, last 30 days', db.members.filter((m) => m.expiry < t && m.expiry >= from30).length, 'tile--burn')}
        ${stat('Expiring in 14 days', expiring(db.members, t).filter((m) => m.left >= 0).length)}
      </div>
      <div class="split">
        <section class="card"><h2>Revenue, last 12 months</h2>${bars(rev, money)}</section>
        <section class="card"><h2>Busy hours, last 30 days</h2>
          <div class="heatstrip" style="--n:${hours.length}" role="img" aria-label="Check-ins by hour, peak at ${hours[perHour.indexOf(maxH)]}:00">${perHour.map((v, i) => `<span title="${hours[i]}:00, ${v} check-ins" style="--p:${Math.round((v / maxH) * 100)}%"></span>`).join('')}${hours.map((h) => `<small>${h % 3 === 0 ? h : ''}</small>`).join('')}</div>
          <p class="sub">Peak at ${hours[perHour.indexOf(maxH)]}:00 with ${maxH} check-ins.</p></section>
      </div>`;
    },
    members(q) {
      const t = today(), term = (q.get('q') || '').toLowerCase(), pf = q.get('plan') || '';
      const rows = db.members.filter((m) => m.name.toLowerCase().includes(term) && (!pf || m.plan === pf)).sort((a, b) => b.joined.localeCompare(a.joined));
      return `<div class="head"><h1>Members</h1><span class="sub">${rows.length} shown</span></div>
      <form class="filters" data-form="filter" role="search">
        <label class="field">Search<input name="q" type="search" value="${esc(term)}" placeholder="Name"></label>
        <label class="field">Plan<select name="plan"><option value="">All plans</option>${GYM.plans.map((p) => `<option value="${p.id}" ${pf === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
        <button class="btn btn--ghost">Filter</button>
      </form>
      <div class="table-wrap card card--flush">${rows.length ? `<table><thead><tr><th>Member</th><th class="num">Age</th><th>Gender</th><th>Joined</th><th>Plan</th><th>Renews</th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${who(m)}</td><td class="num">${age(m.dob, t)}</td><td>${m.gender === 'F' ? 'Female' : 'Male'}</td><td>${date(m.joined)}</td><td>${plan(m.plan).name}</td><td>${m.expiry < t ? `<span class="chip chip--burn">Lapsed ${date(m.expiry)}</span>` : date(m.expiry)}</td></tr>`).join('')}
      </tbody></table>` : empty('No member matches. Clear the search or add one below.')}</div>
      <section><h2>Add a member</h2>
      <form class="filters card" data-form="add-member">
        <label class="field">Full name<input name="name" required autocomplete="off"></label>
        <label class="field">Date of birth<input name="dob" type="date" required max="${t}"></label>
        <label class="field">Gender<select name="gender"><option value="F">Female</option><option value="M">Male</option></select></label>
        <label class="field">Plan<select name="plan">${GYM.plans.map((p) => `<option value="${p.id}">${p.name}, ${money(p.price)}</option>`).join('')}</select></label>
        <label class="field">Photo<input name="photo" type="file" accept="image/*" capture="user"></label>
        <button class="btn btn--primary">Add member</button>
      </form></section>`;
    },
    expiring() {
      const rows = expiring(db.members, today(), 14);
      return `<div class="head"><h1>Renewals</h1><span class="sub">Ending in the next 14 days, or lapsed in the last 30</span></div>
      ${rows.length ? `<div class="table-wrap card card--flush"><table><thead><tr><th>Member</th><th>Plan</th><th>Ends</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${who(m)}</td><td>${plan(m.plan).name}</td><td>${date(m.expiry)}</td><td>${m.left < 0 ? `<span class="chip chip--burn">Lapsed ${days(-m.left)} ago</span>` : m.left === 0 ? '<span class="chip">Ends today</span>' : `<span class="chip">${days(m.left)} left</span>`}</td>
      <td class="num"><a class="btn btn--ghost btn--sm" href="https://wa.me/?text=${encodeURIComponent(`Hi ${first(m)}, your ${plan(m.plan).name} plan at ${GYM.name} ends on ${date(m.expiry)}. Renew at the desk or in the app.`)}" target="_blank" rel="noopener">Remind on WhatsApp</a></td></tr>`).join('')}
      </tbody></table></div>` : empty('Nobody is due for renewal in the next two weeks.')}`;
    },
    team() {
      const mk = today().slice(0, 7);
      const pending = db.trainers.flatMap((tr) => tr.leaves.filter((l) => l.status === 'pending').map((l) => ({ ...l, tr })));
      return `<div class="head"><h1>Team</h1><span class="sub">${db.trainers.length} trainers</span></div>
      ${pending.length ? `<section class="card card--alert"><h2>Leave waiting for you</h2>${pending.map((l) => `<div class="line">${who(l.tr)}<span>${date(l.from)} to ${date(l.to)}, ${esc(l.reason)}</span><span class="actions"><button class="btn btn--primary btn--sm" data-act="leave" data-t="${l.tr.id}" data-id="${l.id}" data-v="approved">Approve</button><button class="btn btn--ghost btn--sm" data-act="leave" data-t="${l.tr.id}" data-id="${l.id}" data-v="declined">Decline</button></span></div>`).join('')}</section>` : ''}
      <div class="table-wrap card card--flush"><table><thead><tr><th>Trainer</th><th>Level</th><th class="num">Years</th><th class="num">Days in, this month</th><th class="num">Clients now</th><th class="num">PT revenue, this month</th><th class="num">Leave taken</th><th>Shift today</th></tr></thead><tbody>
      ${db.trainers.map((tr) => `<tr><td>${who(tr, `<br><span class="sub">${esc(tr.focus)}</span>`)}</td>
        <td><select aria-label="Level for ${esc(tr.name)}" data-act="level" data-t="${tr.id}">${LEVELS.map((l) => `<option ${l === tr.level ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
        <td class="num">${tr.years}</td><td class="num">${tr.attendance.filter((d) => d.startsWith(mk)).length}</td><td class="num">${clientsOf(tr.id)}</td>
        <td class="num">${money(db.payments.filter((p) => p.trainerId === tr.id && p.date.startsWith(mk)).reduce((s, p) => s + p.amount, 0))}</td>
        <td class="num">${days(tr.leaves.filter((l) => l.status === 'approved').reduce((s, l) => s + daysBetween(l.from, l.to) + 1, 0))}</td><td>${esc(shiftLabel(shiftOn(tr, today())))}</td></tr>`).join('')}
      </tbody></table></div>`;
    },
    roster(q) {
      const d = pickDay(q), H = Array.from({ length: 24 }, (_, h) => h), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const rows = db.trainers.map((tr) => ({ tr, duty: new Set(dutyHours(tr, d)), sl: Object.fromEntries(slots(db.bookings, tr, d).map((x) => [x.h, x.state])) }));
      const cover = H.map((h) => rows.filter((r) => r.duty.has(h)).length), gaps = H.filter((h) => !cover[h]);
      const cell = (r, h) => !r.duty.has(h) ? '' : r.sl[h] === 'booked' ? 'is-booked' : r.sl[h] === 'blocked' ? 'is-blocked' : 'is-on';
      return `<div class="head"><h1>Roster</h1><span class="sub">Trainers set their own hours. ${db.trainers.filter(onDutyNow).length} on the floor now.</span></div>
      <section class="card"><h2>This week's rotation</h2><div class="table-wrap"><table><thead><tr><th>Trainer</th>${[1, 2, 3, 4, 5, 6, 0].map((w) => `<th>${DAYS[w]}</th>`).join('')}<th>Today</th></tr></thead><tbody>
      ${db.trainers.map((tr) => `<tr><td>${who(tr)}</td>${[1, 2, 3, 4, 5, 6, 0].map((w) => `<td class="${tr.roster[w] ? '' : 'sub'}">${esc(shiftLabel(tr.roster[w]))}</td>`).join('')}
        <td>${onLeave(tr, today()) ? '<span class="chip chip--burn">On leave</span>' : tr.attendance.includes(today()) ? '<span class="chip chip--go">Clocked in</span>' : onDutyNow(tr) ? '<span class="chip chip--burn">Due, not in</span>' : dutyChip(tr)}</td></tr>`).join('')}
      </tbody></table></div></section>
      <section class="card"><div class="head head--card"><h2>${esc(dayName(d))}, hour by hour</h2><span class="sub">${gaps.length ? `No trainer from ${gaps.map(hh).join(', ')}` : 'Every hour has a trainer'}</span></div>
        ${dayStrip(d, (x) => `#/owner/roster?d=${x}`, 7)}
        <div class="table-wrap"><div class="hours" role="table" aria-label="Trainer hours">
          <div class="hours__row" role="row"><span role="columnheader"></span>${H.map((h) => `<small role="columnheader">${h % 3 ? '' : h}</small>`).join('')}</div>
          ${rows.map((r) => `<div class="hours__row" role="row"><span role="rowheader">${esc(first(r.tr))}</span>${H.map((h) => `<i role="cell" class="${cell(r, h)}" title="${esc(first(r.tr))} ${hh(h)}: ${cell(r, h).slice(3) || 'off'}"></i>`).join('')}</div>`).join('')}
          <div class="hours__row hours__cover" role="row"><span role="rowheader">On duty</span>${H.map((h) => `<b role="cell" class="${cover[h] ? '' : 'is-gap'}">${cover[h]}</b>`).join('')}</div>
        </div></div>
        <p class="legend"><span><i class="is-on"></i>Free</span><span><i class="is-booked"></i>Client booked</span><span><i class="is-blocked"></i>Blocked</span></p>
      </section>`;
    },
    boards() {
      return `<div class="head"><h1>Leaderboards</h1><span class="sub">Put any board on the gym screens</span></div>
      <div class="split">${db.boards.map((b) => `<section class="card"><div class="head head--card"><h2>${esc(b.title)}</h2><span class="actions"><a class="btn btn--primary btn--sm" href="#/tv/${b.id}">Show on screen</a><button class="btn btn--ghost btn--sm" data-act="del-board" data-id="${b.id}" aria-label="Delete ${esc(b.title)}">Delete</button></span></div>${renderBoard(b, null, 6)}</section>`).join('') || empty('No boards yet. Create one below.')}</div>
      <section><h2>New leaderboard</h2>
      <form class="filters card" data-form="add-board">
        <label class="field">Title<input name="title" required placeholder="Iron runner of December"></label>
        <label class="field">Ranks by<select name="metric">${Object.entries(METRICS).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('')}</select></label>
        <label class="field">Over<select name="days"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select></label>
        <button class="btn btn--primary">Create board</button>
      </form></section>
      <section><h2>Demo data</h2><button class="btn btn--ghost" data-act="reset">Reset the dummy gym</button></section>`;
    },
  };

  // ---- Trainer (phone) ----
  const trainerViews = {
    today() {
      const tr = trainer(session.id), t = today(), mk = t.slice(0, 7), inToday = tr.attendance.includes(t);
      const mine = db.bookings.filter((b) => b.trainerId === tr.id && b.memberId && b.date === t).sort((a, b) => a.time.localeCompare(b.time));
      const last30 = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29));
      return `<section class="hero-card">
        <p class="sub">${esc(dayName(t))} · Shift ${esc(shiftLabel(shiftOn(tr, t)))}</p><h1>${inToday ? `On the floor, ${esc(first(tr))}` : `Morning, ${esc(first(tr))}`}</h1>
        <button class="btn btn--primary btn--xl" data-act="clock" ${inToday ? 'disabled' : ''}>${icon('clock')}${inToday ? 'Clocked in' : 'Clock in'}</button>
        <div class="tiles tiles--3">${stat('Days in this month', tr.attendance.filter((d) => d.startsWith(mk)).length, 'tile--go')}${stat('Sessions today', mine.length)}${stat('Clients now', clientsOf(tr.id))}</div>
      </section>
      <section><h2>Today's sessions</h2>${mine.length ? mine.map((b) => `<div class="line card">${who(member(b.memberId))}<span class="chip">${b.time}</span></div>`).join('') : empty('No sessions booked today.')}</section>
      <section><h2>Last 30 days</h2><div class="days" role="img" aria-label="${last30.filter((d) => tr.attendance.includes(d)).length} of 30 days present">${last30.map((d) => `<span class="${tr.attendance.includes(d) ? 'on' : ''}" title="${date(d)}"></span>`).join('')}</div></section>
      <section><h2>Leave</h2>
        <details class="card"><summary>Apply for leave</summary>
          <form class="stack" data-form="leave">
            <div class="row"><label class="field">From<input name="from" type="date" required min="${t}"></label><label class="field">To<input name="to" type="date" required min="${t}"></label></div>
            <label class="field">Reason<input name="reason" required></label>
            <button class="btn btn--primary">Send to owner</button>
          </form></details>
        ${tr.leaves.map((l) => `<div class="line card"><span>${date(l.from)} to ${date(l.to)}<br><span class="sub">${esc(l.reason)}</span></span><span class="chip ${l.status === 'approved' ? 'chip--go' : l.status === 'declined' ? 'chip--burn' : ''}">${l.status}</span></div>`).join('')}
      </section>`;
    },
    schedule(q) {
      const tr = trainer(session.id), d = pickDay(q), list = slots(db.bookings, tr, d);
      const free = list.filter((x) => x.state === 'free'), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const hourOpts = (sel, off) => `${off ? `<option value="" ${sel == null ? 'selected' : ''}>Off</option>` : ''}${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${sel === h ? 'selected' : ''}>${hh(h)}</option>`).join('')}`;
      return `<div class="head"><h1>Calendar</h1><span class="sub">${list.filter((x) => x.state === 'booked').length} booked, ${free.length} free</span></div>
      ${dayStrip(d, (x) => `#/trainer/schedule?d=${x}`)}
      <p class="sub">${esc(dayName(d))}: ${onLeave(tr, d) ? 'on leave' : `shift ${esc(shiftLabel(shiftOn(tr, d)))}`}</p>
      <section class="stack">${list.map((x) => `<div class="slot card slot--${x.state}"><span class="slot__time">${x.time}</span>
        ${x.state === 'booked' ? who(member(x.booking.memberId), `<br><span class="sub">${x.booking.kind === 'month' ? 'Monthly plan' : 'One hour'}, ${money(x.booking.amount)}</span>`)
          : x.state === 'blocked' ? `<span>${esc(x.booking.note || 'Blocked')}</span>` : `<span class="sub">${x.state === 'past' ? 'Gone' : 'Free for members to book'}</span>`}
        ${x.state === 'free' ? `<button class="btn btn--ghost btn--sm" data-act="block" data-d="${d}" data-time="${x.time}">Block</button>`
          : x.state === 'blocked' ? `<button class="btn btn--ghost btn--sm" data-act="unbook" data-id="${x.booking.id}">Free it</button>`
          : x.state === 'booked' && !x.past ? `<button class="btn btn--ghost btn--sm" data-act="unbook" data-id="${x.booking.id}" aria-label="Cancel ${esc(member(x.booking.memberId).name)}">Cancel</button>` : '<span></span>'}</div>`).join('') || empty('No working hours on this day. Set your hours below.')}</section>
      ${free.length ? `<section><h2>Book a client in</h2><form class="stack card" data-form="tbook"><input type="hidden" name="date" value="${d}">
        <div class="row"><label class="field">Time<select name="time">${free.map((x) => `<option>${x.time}</option>`).join('')}</select></label>
        <label class="field">For<select name="kind"><option value="session">One hour, ${money(tr.rateHour)}</option><option value="month">One month, ${money(tr.rateMonth)}</option></select></label></div>
        <label class="field">Member<select name="member">${[...db.members].sort((a, b) => a.name.localeCompare(b.name)).map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
        <button class="btn btn--primary">Add to calendar</button></form></section>` : ''}
      <section><h2>Work hours</h2><form class="stack card" data-form="roster">
        <p class="sub">Your weekly rotation. Members see it on your card, and the owner sees it on the roster. A shift can run past midnight.</p>
        ${[1, 2, 3, 4, 5, 6, 0].map((w) => `<div class="roster-row"><strong>${DAYS[w]}</strong><label class="field"><span class="visually-hidden">${DAYS[w]} start</span><select name="s${w}">${hourOpts(tr.roster[w]?.[0], true)}</select></label><span class="sub">to</span><label class="field"><span class="visually-hidden">${DAYS[w]} end</span><select name="e${w}">${hourOpts(tr.roster[w]?.[1] ?? 0)}</select></label></div>`).join('')}
        <button class="btn btn--primary">Save hours</button></form></section>`;
    },
    earnings() {
      const tr = trainer(session.id), t = today(), mk = t.slice(0, 7), mine = db.payments.filter((p) => p.trainerId === tr.id);
      const byClient = {};
      for (const p of mine.filter((p) => p.date >= addDays(t, -89))) byClient[p.memberId] = (byClient[p.memberId] || 0) + p.amount;
      const series = revenueByMonth(mine, t, 6).map((r) => ({ label: month(r.key), total: r.total }));
      return `<section class="hero-card"><p class="sub">Earned this month</p><p class="mega">${money(mine.filter((p) => p.date.startsWith(mk)).reduce((s, p) => s + p.amount, 0))}</p>${bars(series, money)}</section>
      <div class="tiles tiles--2">${stat('Last 6 months', money(series.reduce((s, x) => s + x.total, 0)))}${stat('Clients, last 90 days', Object.keys(byClient).length)}</div>
      <section><h2>By client, last 90 days</h2>${Object.entries(byClient).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div class="line card">${who(member(id))}<strong>${money(v)}</strong></div>`).join('') || empty('No paid sessions in the last 90 days.')}</section>`;
    },
    profile() {
      const tr = trainer(session.id);
      return `<div class="profile">${cover(GYM.photos[0])}
        <div class="profile__id">${avatar(tr, 'avatar--xl')}<div><h1>${esc(tr.name)}</h1><p class="sub">${esc(tr.focus)}</p></div></div>
        <div class="profile__stats"><div><strong>${tr.years}</strong><span>years</span></div><div><strong>${clientsOf(tr.id)}</strong><span>clients</span></div><div><strong>${esc(tr.level)}</strong><span>level</span></div></div>
      </div>
      <section><h2>Your rates and profile</h2>
        <form class="stack card" data-form="rates">
          <div class="row"><label class="field">Per hour<input name="rateHour" type="number" min="0" step="50" required value="${tr.rateHour}"></label><label class="field">Per month<input name="rateMonth" type="number" min="0" step="100" required value="${tr.rateMonth}"></label></div>
          <label class="field">Years training people<input name="years" type="number" min="0" max="60" required value="${tr.years}"></label>
          <label class="field">Photo<input name="photo" type="file" accept="image/*"></label>
          <button class="btn btn--primary">Save</button>
          <p class="sub">Members see these on the Trainers tab. Your level is set by the owner.</p>
        </form></section>
      <section><button class="btn btn--ghost btn--block" popovertarget="switcher">${icon('swap')}Switch profile</button></section>`;
    },
  };

  // ---- Member (phone) ----
  const cover = (ph) => `<div class="cover" data-slot><img src="${esc(ph.src)}" alt="" loading="lazy"></div>`;
  const pairable = (me) => db.members.filter((m) => m.openToTrain && canPair(me, m));
  const memberViews = {
    home() {
      const me = member(session.id), t = today(), wk = totals(db, me.id, addDays(t, -6), t), st = streak(db.workouts, me.id, t);
      const w = db.weights.filter((x) => x.memberId === me.id).sort((a, b) => a.date.localeCompare(b.date));
      const feed = db.workouts.filter((x) => x.date >= addDays(t, -2) && x.memberId !== me.id && member(x.memberId)?.shareStats).sort((a, b) => b.date.localeCompare(a.date) || b.kcal - a.kcal).slice(0, 12);
      const open = pairable(me).slice(0, 14);
      return `<section class="hero-card hero-card--rings">
        <div><p class="sub">${esc(dayName(t))}</p><h1>Hey ${esc(first(me))}</h1>
          <span class="chip chip--burn">${icon('flame')}${days(st)} streak</span>
          <ul class="legend"><li class="legend--burn"><strong>${num(wk.kcal)}</strong> / ${num(GYM.goals.kcal)} kcal</li><li class="legend--dist"><strong>${num(wk.km, 1)}</strong> / ${GYM.goals.km} km</li><li class="legend--go"><strong>${wk.sets}</strong> / ${GYM.goals.sets} sets</li></ul></div>
        ${rings(wk)}
      </section>
      <div class="tiles tiles--2">${stat('Workouts this week', wk.workouts)}<div class="tile"><span class="tile__label">Weight</span><span class="tile__value">${w.length ? num(w.at(-1).kg, 1) + '<small>kg</small>' : 'Tap the scale'}</span>${spark(w.slice(-13))}</div></div>
      ${open.length ? `<section><div class="head head--row"><h2>Open to train</h2><a href="#/member/people?f=open">See all</a></div><div class="stories">${open.map((m) => `<a class="story" href="#/member/people/${m.id}">${avatar(m, 'avatar--lg')}<span>${esc(first(m))}</span></a>`).join('')}</div></section>` : ''}
      <section><h2>At the gym lately</h2>${feed.map((x) => { const p = member(x.memberId), mine = x.kudos.includes(me.id); return `<article class="feed card">
        <a href="#/member/people/${p.id}">${who(p, `<br><span class="sub">${esc(dayName(x.date))}, via ${esc(x.source)}</span>`)}</a>
        <div class="feed__stats"><div><span>${x.type === 'run' ? 'Run' : x.type === 'cycle' ? 'Ride' : 'Strength'}</span><strong>${x.km ? num(x.km, 1) + '<small>km</small>' : x.min + '<small>min</small>'}</strong></div><div><span>Burned</span><strong>${num(x.kcal)}<small>kcal</small></strong></div><div><span>Time</span><strong>${x.min}<small>min</small></strong></div></div>
        <button class="kudos ${mine ? 'is-on' : ''}" data-act="kudos" data-id="${x.id}" aria-pressed="${mine}">${icon('heart')}<span>${x.kudos.length} kudos</span></button>
      </article>`; }).join('') || empty('Quiet in here. Be the first to tap in today.')}</section>
      <section><h2>Badges</h2>${medals(me.id)}</section>
      <section><h2>Sync</h2><div class="actions">${[['strava', 'Strava'], ['google', 'Google Health']].map(([k, l]) => `<button class="btn btn--ghost" data-act="source" data-k="${k}">${db.sources[k] ? 'Disconnect' : 'Connect'} ${l}</button>`).join('')}</div>
        <p class="sub">Automatic sync turns on with the gym's server. Until then, runs come from the treadmill tap.</p></section>`;
    },
    tap() {
      const me = member(session.id), t = today(), nfc = 'NDEFReader' in window;
      const todays = db.sets.filter((x) => x.memberId === me.id && x.date === t).sort((a, b) => a.ts - b.ts);
      const groups = [...new Set(todays.map((x) => x.machine))];
      return `<section class="tap">
        <button class="tap__btn" data-act="nfc" ${nfc ? '' : 'disabled'}><span class="tap__pulse" aria-hidden="true"></span>${icon('tap')}<span>${nfc ? 'Tap to log' : 'Tap needs Android'}</span></button>
        <p class="sub" id="nfc-status">${nfc ? 'Hold your phone to the treadmill, the scale or any machine tag. Each machine tap is one set.' : 'Reading tags needs Chrome on Android. Use the demo taps below on this device.'}</p>
      </section>
      <section><h2>Today: ${todays.length} ${todays.length === 1 ? 'set' : 'sets'}</h2>
        ${groups.map((g) => `<div class="card sets"><h3>${esc(machine(g)?.name || g)}</h3>${todays.filter((x) => x.machine === g).map((x, i) => `<div class="sets__row"><span class="sets__n">${i + 1}</span>
          <label class="field field--inline"><input type="number" inputmode="decimal" min="0" max="500" step="2.5" value="${x.kg}" data-set="${x.id}" data-k="kg" aria-label="Kilograms, set ${i + 1}">kg</label>
          <label class="field field--inline"><input type="number" inputmode="numeric" min="1" max="100" value="${x.reps}" data-set="${x.id}" data-k="reps" aria-label="Reps, set ${i + 1}">reps</label>
          <button class="btn btn--ghost btn--sm" data-act="del-set" data-id="${x.id}" aria-label="Remove set ${i + 1}">Remove</button></div>`).join('')}</div>`).join('') || empty('No sets yet today. Tap a machine to start.')}
      </section>
      <section><h2>Demo taps</h2><p class="sub">What each tag sends, for trying the app without the hardware.</p>
        <div class="chips">
          <button class="chip chip--btn" data-act="demo" data-tag='{"type":"run","km":${(3 + Math.random() * 4).toFixed(1)},"min":${25 + Math.floor(Math.random() * 20)},"kcal":${250 + Math.floor(Math.random() * 200)}}'>${icon('run')}Treadmill</button>
          <button class="chip chip--btn" data-act="demo" data-tag='{"type":"scale","kg":${(db.weights.filter((x) => x.memberId === me.id).at(-1)?.kg || 70).toFixed(1)}}'>Scale</button>
          ${GYM.machines.map((m) => `<button class="chip chip--btn" data-act="demo" data-tag="${m.id}">${icon('dumbbell')}${esc(m.name)}</button>`).join('')}
        </div></section>
      <section><details class="card"><summary>Log by hand</summary>
        <form class="stack" data-form="workout">
          <div class="row"><label class="field">Type<select name="type"><option value="run">Run</option><option value="cycle">Ride</option><option value="strength">Strength</option></select></label><label class="field">Minutes<input name="min" type="number" min="1" max="600" required></label></div>
          <div class="row"><label class="field">Km<input name="km" type="number" min="0" max="200" step="0.1" value="0"></label><label class="field">kcal<input name="kcal" type="number" min="0" max="5000" required></label></div>
          <button class="btn btn--primary">Save workout</button>
        </form>
        <form class="row" data-form="weight"><label class="field">Weight, kg<input name="kg" type="number" min="20" max="300" step="0.1" required></label><button class="btn btn--ghost">Save weight</button></form>
      </details></section>`;
    },
    people(q, arg) {
      if (arg) return profileView(member(arg));
      const me = member(session.id), t = today(), term = (q.get('q') || '').toLowerCase(), filter = q.get('f') || 'all';
      const mine = db.requests.filter((r) => r.from === me.id || r.to === me.id);
      const other = (r) => member(r.from === me.id ? r.to : r.from);
      const incoming = mine.filter((r) => r.to === me.id && r.status === 'pending' && r.date >= t);
      const upcoming = mine.filter((r) => r.status === 'accepted' && r.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const sent = mine.filter((r) => r.from === me.id && r.date >= t && r.status !== 'accepted');
      const list = db.members.filter((m) => m.id !== me.id && m.name.toLowerCase().includes(term) && (filter !== 'open' || (m.openToTrain && canPair(me, m))));
      const req = (r, side) => `<div class="req card">${avatar(other(r), 'avatar--lg')}<div class="req__body"><a href="#/member/people/${other(r).id}"><strong>${esc(other(r).name)}</strong></a><span class="sub">${esc(when(r))}</span></div>${side}</div>`;
      return `${incoming.length ? `<section><h2>Asked to train with you</h2>${incoming.map((r) => req(r, `<span class="actions"><button class="btn btn--primary btn--sm" data-act="req" data-id="${r.id}" data-v="accepted">Accept</button><button class="btn btn--ghost btn--sm" data-act="req" data-id="${r.id}" data-v="declined">Decline</button></span>`)).join('')}</section>` : ''}
      ${upcoming.length ? `<section><h2>Training together</h2>${upcoming.map((r) => req(r, '<span class="chip chip--go">Confirmed</span>')).join('')}</section>` : ''}
      ${sent.length ? `<section><h2>You asked</h2>${sent.map((r) => req(r, `<span class="chip ${r.status === 'declined' ? 'chip--burn' : ''}">${r.status === 'pending' ? 'Waiting' : 'Declined'}</span>`)).join('')}</section>` : ''}
      <section><h2>${esc(GYM.name)} members</h2>
        <nav class="seg" aria-label="Show">${[['all', 'Everyone'], ['open', 'Open to train with you']].map(([k, l]) => `<a href="#/member/people?f=${k}&q=${encodeURIComponent(term)}" ${filter === k ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
        <form class="row" data-form="people" role="search"><input type="hidden" name="f" value="${filter}"><label class="field"><span class="visually-hidden">Search members</span><input name="q" type="search" value="${esc(term)}" placeholder="Search by name"></label><button class="btn btn--ghost">Search</button></form>
        <div class="people">${list.map((m) => `<a class="person card" href="#/member/people/${m.id}">${avatar(m, 'avatar--lg')}<strong>${esc(m.name)}</strong><span class="sub">${m.shareStats ? `${icon('flame')}${days(streak(db.workouts, m.id, t))}` : 'Stats private'}</span>${m.openToTrain && canPair(me, m) ? '<span class="chip chip--go">Open to train</span>' : m.trainWith === 'same' && m.gender !== me.gender ? `<span class="chip">${sameOnly(m)}</span>` : ''}</a>`).join('') || empty('Nobody by that name.')}</div>
      </section>`;
    },
    trainers(q, arg) {
      const tr = trainer(arg);
      if (tr) return trainerCal(tr, pickDay(q));
      return `<div class="head"><h1>Trainers</h1><span class="sub">Open a calendar and book a free hour</span></div>
      <div class="coaches">${db.trainers.map((tr) => `<article class="coach card">
        <div class="coach__top">${avatar(tr, 'avatar--xl')}<div><h2>${esc(tr.name)}</h2><p class="sub">${esc(tr.focus)}</p><span class="level level--${LEVELS.indexOf(tr.level)}">${esc(tr.level)}</span></div></div>
        <dl class="facts"><div><dt>Experience</dt><dd>${tr.years}<small>${tr.years === 1 ? 'yr' : 'yrs'}</small></dd></div><div><dt>Clients</dt><dd>${clientsOf(tr.id)}</dd></div><div><dt>Hour</dt><dd>${money(tr.rateHour)}</dd></div><div><dt>Month</dt><dd>${money(tr.rateMonth)}</dd></div></dl>
        <div class="chips">${dutyChip(tr)}</div>
        <a class="btn btn--primary btn--block" href="#/member/trainers/${tr.id}">${icon('calendar')}Calendar and booking</a>
      </article>`).join('')}</div>`;
    },
    ranks(q) {
      const id = q.get('b') || db.boards[0]?.id, b = db.boards.find((x) => x.id === id);
      return `<div class="head"><h1>Leaderboards</h1></div>
      <nav class="seg seg--scroll" aria-label="Boards">${db.boards.map((x) => `<a href="#/member/ranks?b=${x.id}" ${x.id === id ? 'aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}</nav>
      ${b ? `<p class="sub">${METRICS[b.metric].label}, last ${b.days} days</p>${renderBoard(b, session.id)}` : empty('Your gym has not set up any boards yet.')}`;
    },
    me() {
      const me = member(session.id), t = today(), left = daysBetween(t, me.expiry);
      const mine = db.bookings.filter((b) => b.memberId === me.id && b.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      return `${profileView(me)}
      <section><h2>Membership</h2><div class="card plan">
        <div class="plan__top"><strong>${plan(me.plan).name}</strong><span class="chip ${left < 7 ? 'chip--burn' : 'chip--go'}">${left < 0 ? `Lapsed ${date(me.expiry)}` : `${days(left)} left`}</span></div>
        <div class="meter"><span style="--p:${Math.max(0, Math.min(1, left / (plan(me.plan).months * 30)))}"></span></div>
        <div class="actions">${GYM.plans.map((p) => `<button class="btn ${p.id === me.plan ? 'btn--primary' : 'btn--ghost'} btn--sm" data-act="renew" data-p="${p.id}">Renew ${p.name}, ${money(p.price)}</button>`).join('')}</div>
        <p class="sub">Renewal adds time to the end of your plan. Pay at the desk until online payment is set up.</p></div></section>
      <section><h2>Trainer bookings</h2>${mine.map((b) => `<div class="slot card"><span class="slot__time">${date(b.date)}<br>${b.time}</span>${who(trainer(b.trainerId), `<br><span class="sub">${b.kind === 'month' ? 'One month' : 'One hour'}</span>`)}<button class="btn btn--ghost btn--sm" data-act="unbook" data-id="${b.id}">Cancel</button></div>`).join('') || empty('No sessions booked. Find a trainer in the Trainers tab.')}</section>
      <section id="settings"><h2>Settings</h2><form class="stack card" data-form="settings">
        <label class="field">Bio<textarea name="bio" maxlength="140">${esc(me.bio)}</textarea></label>
        <label class="field">Profile photo<input name="photo" type="file" accept="image/*" capture="user"></label>
        <label class="field">Train with<select name="trainWith"><option value="anyone" ${me.trainWith !== 'same' ? 'selected' : ''}>Anyone</option><option value="same" ${me.trainWith === 'same' ? 'selected' : ''}>${me.gender === 'F' ? 'Women only' : 'Men only'}</option></select></label>
        <label class="check"><input type="checkbox" name="openToTrain" ${me.openToTrain ? 'checked' : ''}> Open to training together</label>
        <label class="check"><input type="checkbox" name="shareStats" ${me.shareStats ? 'checked' : ''}> Show my stats to other members</label>
        <button class="btn btn--primary">Save settings</button>
      </form></section>
      <section><button class="btn btn--ghost btn--block" popovertarget="switcher">${icon('swap')}Switch profile</button></section>`;
    },
  };

  // A trainer's week and free hours, as members see them. Free hours are radio buttons in one booking form.
  function trainerCal(tr, d) {
    const list = slots(db.bookings, tr, d), free = list.filter((x) => x.state === 'free'), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return `<a class="back" href="#/member/trainers">${icon('back')}Trainers</a>
    <div class="coach__top">${avatar(tr, 'avatar--xl')}<div><h1>${esc(tr.name)}</h1><p class="sub">${esc(tr.focus)} · ${money(tr.rateHour)} an hour</p>${dutyChip(tr)}</div></div>
    <section><h2>Work hours</h2><ul class="week">${[1, 2, 3, 4, 5, 6, 0].map((w) => `<li class="${tr.roster[w] ? '' : 'is-off'}"><strong>${DAYS[w]}</strong><span>${esc(shiftLabel(tr.roster[w]))}</span></li>`).join('')}</ul></section>
    <section><h2>Book an hour</h2>${dayStrip(d, (x) => `#/member/trainers/${tr.id}?d=${x}`)}
    ${list.length ? `<form class="stack" data-form="book" data-t="${tr.id}"><input type="hidden" name="date" value="${d}">
      <div class="slotgrid">${list.map((x) => `<label class="pickslot ${x.state}"><input type="radio" name="time" value="${x.time}" required ${x.state === 'free' ? '' : 'disabled'}><span>${x.time}<small>${x.state === 'free' ? 'Free' : x.state === 'past' ? 'Gone' : x.booking?.memberId === session.id ? 'Yours' : 'Taken'}</small></span></label>`).join('')}</div>
      ${free.length ? `<label class="field">For<select name="kind"><option value="session">One hour, ${money(tr.rateHour)}</option><option value="month">One month, ${money(tr.rateMonth)}</option></select></label>
      <button class="btn btn--primary btn--block">Book ${esc(first(tr))}</button>` : '<p class="empty">Fully booked this day. Try another day.</p>'}</form>`
    : empty(onLeave(tr, d) ? `${esc(first(tr))} is on leave this day.` : `${esc(first(tr))} is off this day. Pick another day.`)}</section>`;
  }

  function medals(id) {
    return `<ul class="medals">${badges(db, id, today()).map((b) => `<li class="medal ${b.won ? 'is-won' : ''}" title="${esc(b.how)}"><span class="medal__disc">${b.mark}</span><span class="medal__name">${b.name}</span><span class="visually-hidden">${b.won ? 'earned' : 'locked'}: ${b.how}</span></li>`).join('')}</ul>`;
  }

  // Instagram-style profile: cover, avatar, stats strip, action, badges as highlights, post grid.
  function profileView(p) {
    const me = member(session.id), t = today();
    if (!p) return empty('That member is no longer at the gym. <a href="#/member/people">Back to people</a>');
    const self = p.id === me.id, open = self || p.shareStats;
    const all = totals(db, p.id, addDays(t, -89), t), mo = totals(db, p.id, addDays(t, -29), t);
    const posts = db.posts.filter((x) => x.memberId === p.id).sort((a, b) => b.date.localeCompare(a.date));
    const pending = db.requests.find((r) => r.status !== 'declined' && r.date >= t && ((r.from === me.id && r.to === p.id) || (r.from === p.id && r.to === me.id)));
    const action = self ? '<a class="btn btn--ghost btn--block" href="#/member/me" data-act="edit">Edit profile</a>'
      : pending ? `<p class="chip chip--wide ${pending.status === 'accepted' ? 'chip--go' : ''}">${pending.status === 'accepted' ? 'Training together' : pending.from === me.id ? 'You asked' : 'They asked'}: ${esc(when(pending))}</p>`
      : !canPair(me, p) ? `<p class="chip chip--wide">${esc(p.trainWith === 'same' ? sameOnly(p) : 'You train with your own gender only')}</p>`
      : !p.openToTrain ? '<p class="chip chip--wide">Not looking for a partner right now</p>'
      : `<details class="ask"><summary class="btn btn--primary btn--block">Ask ${esc(first(p))} to train</summary>
          <form class="stack" data-form="ask" data-id="${p.id}"><div class="row"><label class="field">Day<input name="date" type="date" required min="${t}" value="${addDays(t, 1)}"></label><label class="field">Time<input name="time" type="time" required value="07:00" step="900"></label></div><button class="btn btn--primary">Send request</button></form></details>`;
    return `${self ? '' : `<a class="back" href="#/member/people">${icon('back')}People</a>`}
    <div class="profile">${cover(photo(p.cover))}
      <div class="profile__id">${avatar(p, 'avatar--xl')}<div><h1>${esc(p.name)}</h1><p class="sub">Member since ${new Date(p.joined + 'T00:00').toLocaleDateString(GYM.locale, { month: 'short', year: 'numeric' })}</p></div></div>
      ${p.bio ? `<p class="profile__bio">${esc(p.bio)}</p>` : ''}
      <div class="chips">${p.openToTrain ? '<span class="chip chip--go">Open to train</span>' : ''}${p.trainWith === 'same' ? `<span class="chip">${sameOnly(p)}</span>` : ''}</div>
      <div class="profile__stats"><div><strong>${posts.length}</strong><span>posts</span></div>${open ? `<div><strong>${all.workouts}</strong><span>workouts</span></div><div><strong>${streak(db.workouts, p.id, t)}</strong><span>day streak</span></div><div><strong>${badges(db, p.id, t).filter((b) => b.won).length}</strong><span>badges</span></div>` : '<div><strong>Private</strong><span>stats</span></div>'}</div>
      <div class="profile__act">${action}</div>
    </div>
    ${open ? `<section><h2>Badges</h2>${medals(p.id)}</section>
    <section><h2>Last 30 days</h2><div class="tiles tiles--3">${stat('Run', `${num(mo.km, 1)}<small>km</small>`, 'tile--dist')}${stat('Burned', `${num(mo.kcal)}<small>kcal</small>`, 'tile--burn')}${stat('Sets', mo.sets, 'tile--go')}</div></section>` : ''}
    <section><div class="head head--row"><h2>Posts</h2>${self ? `<label class="btn btn--ghost btn--sm">${icon('camera')}New post<input class="visually-hidden" type="file" accept="image/*" data-act="post"></label>` : ''}</div>
      ${posts.length ? `<div class="grid3">${posts.map((x) => `<figure class="post"><img src="${esc(postSrc(x))}" alt="${esc(x.caption)}" loading="lazy"><figcaption><span>${esc(x.caption)}</span><span>${icon('heart')}${x.likes}</span></figcaption></figure>`).join('')}</div>` : empty(self ? 'Share your first gym photo.' : 'No posts yet.')}
    </section>`;
  }

  // ---- Profile picker (stands in for sign-in) ----
  const OWNER = { id: 'owner', name: 'Owner' };
  const profileOf = (role, id) => (role === 'owner' ? OWNER : role === 'trainer' ? trainer(id) : member(id));
  const pickBtn = (role, p) => `<button class="pick" data-act="signin" data-role="${role}" data-id="${p.id}" ${session?.id === p.id ? 'aria-current="true"' : ''}>${avatar(p, 'avatar--lg')}<span>${esc(first(p))}</span>${role === 'owner' ? '' : `<small>${role}</small>`}</button>`;
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(RKEY)) || []; } catch {}
  const recentPicks = () => recent.map((r) => [r.role, profileOf(r.role, r.id)]).filter(([, p]) => p).map(([role, p]) => pickBtn(role, p)).join('');
  const memberSelect = () => `<form class="row" data-form="signin-member"><label class="field"><span class="visually-hidden">Any member</span><select name="id">${[...db.members].sort((a, b) => a.name.localeCompare(b.name)).map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label><button class="btn btn--ghost">Go</button></form>`;
  // The switcher sheet opens from the header on every screen, so trying each profile is one tap.
  const switcher = () => `<div class="switcher__head"><h2>Switch profile</h2><button class="btn btn--ghost btn--sm" popovertarget="switcher" popovertargetaction="hide">Close</button></div>
    ${recent.length ? `<h3>Recent</h3><div class="picks">${recentPicks()}</div>` : ''}
    <h3>Owner and trainers</h3><div class="picks">${pickBtn('owner', OWNER)}${db.trainers.map((t) => pickBtn('trainer', t)).join('')}</div>
    <h3>Members</h3><div class="picks">${db.members.filter((_, i) => i % 9 === 0).map((m) => pickBtn('member', m)).join('')}</div>${memberSelect()}`;
  function signin() {
    return `<section class="welcome"><h1>${esc(GYM.name)}</h1><p class="lead">Choose a profile to try the app. Switch any time from the top bar.</p></section>
    ${recent.length ? `<section><h2>Recent</h2><div class="picks">${recentPicks()}</div></section>` : ''}
    <section class="card"><h2>Owner</h2><p class="sub">Web and phone. Members, money, team and gym screens.</p><button class="btn btn--primary" data-act="signin" data-role="owner" data-id="owner">${icon('chart')}Continue as owner</button></section>
    <section><h2>Trainers</h2><div class="picks">${db.trainers.map((t) => pickBtn('trainer', t)).join('')}</div></section>
    <section><h2>Members</h2><div class="picks">${db.members.filter((_, i) => i % 9 === 0).map((m) => pickBtn('member', m)).join('')}</div>
      ${memberSelect()}</section>
    <p class="credits">A dummy gym with ${db.trainers.length} trainers and ${db.members.length} members. Portraits from randomuser.me. Photographs from Wikimedia Commons: ${GYM.photos.map((p) => `<a href="${p.href}">${esc(p.credit)}</a>`).join(', ')}.</p>`;
  }
  function signinAs(role, id) {
    session = { role, id };
    recent = [{ role, id }, ...recent.filter((r) => r.id !== id)].slice(0, 6);
    try { localStorage.setItem(SKEY, JSON.stringify(session)); localStorage.setItem(RKEY, JSON.stringify(recent)); } catch {}
    $switch.hidePopover?.();
    toast(`You are now ${profileOf(role, id).name}.`);
    location.hash = `#/${role}/`;
    route();
  }

  // ---- Gym screen ----
  let rotate;
  function tv(id) {
    const list = db.boards;
    if (!list.length) return empty('No leaderboards yet. Create one under Leaderboards.');
    let i = Math.max(0, list.findIndex((b) => b.id === id));
    const paint = () => {
      const b = list[i % list.length];
      $app.innerHTML = `<div class="tv__head"><h1>${esc(b.title)}</h1><span class="tv__gym">${esc(GYM.name)}</span></div>${renderBoard(b, null, 8)}
      <div class="tv__foot"><span>${METRICS[b.metric].label}, last ${b.days} days</span><span class="actions"><button class="btn btn--ghost btn--sm" data-act="fullscreen">Full screen</button><a class="btn btn--ghost btn--sm" href="#/owner/boards">Exit</a></span></div>`;
    };
    rotate = setInterval(() => { i++; paint(); }, 15000);
    paint();
    return null;
  }

  // ---- Router ----
  const NAV = {
    owner: [['overview', 'Overview', 'chart'], ['members', 'Members', 'people'], ['expiring', 'Renewals', 'calendar'], ['team', 'Team', 'dumbbell'], ['roster', 'Roster', 'clock'], ['boards', 'Leaderboards', 'trophy'], ['tv', 'Gym screen', 'trophy']],
    trainer: [['today', 'Today', 'home'], ['schedule', 'Calendar', 'calendar'], ['earnings', 'Earnings', 'wallet'], ['profile', 'Profile', 'user']],
    member: [['home', 'Home', 'home'], ['people', 'People', 'people'], ['tap', 'Tap', 'tap'], ['trainers', 'Trainers', 'dumbbell'], ['ranks', 'Ranks', 'trophy']],
  };
  const VIEWS = { owner, trainer: trainerViews, member: memberViews };

  function route() {
    clearInterval(rotate);
    const [path, qs] = location.hash.slice(2).split('?');
    let [role, page, arg] = path.split('/');
    const valid = session && (session.role === 'owner' || (session.role === 'trainer' ? trainer(session.id) : member(session.id)));
    document.body.className = '';
    if (!valid) {
      session = null;
      document.body.classList.add('phone', 'signin');
      $tabs.innerHTML = $me.innerHTML = $dock.innerHTML = $switch.innerHTML = '';
      $app.innerHTML = signin();
      return;
    }
    if (role === 'tv' && session.role === 'owner') { document.body.classList.add('tv'); $tabs.innerHTML = $dock.innerHTML = ''; const html = tv(page); if (html) $app.innerHTML = html; return; }
    if (role !== session.role) { role = session.role; page = ''; history.replaceState(null, '', `#/${role}/`); }
    if (!VIEWS[role][page]) page = NAV[role][0][0];
    const phone = role !== 'owner';
    document.body.classList.add(phone ? 'phone' : 'web');
    const prof = role === 'owner' ? null : role === 'trainer' ? trainer(session.id) : member(session.id);
    $me.innerHTML = `<button class="btn btn--ghost btn--sm" popovertarget="switcher">${icon('swap')}Switch</button>${role === 'owner' ? '<span class="sub">Owner</span>'
      : `<a class="me__link" href="#/${role}/${role === 'member' ? 'me' : 'profile'}" aria-label="Your profile">${avatar(prof)}</a>`}`;
    $switch.innerHTML = switcher();
    const nav = NAV[role].map(([k, l, ic]) => `<a href="#/${k === 'tv' ? 'tv' : `${role}/${k}`}" ${k === page ? 'aria-current="page"' : ''} class="${k === 'tap' ? 'is-tap' : ''}">${icon(ic)}<span>${l}</span></a>`).join('');
    $tabs.innerHTML = phone ? '' : nav;
    $dock.innerHTML = phone ? nav : '';
    $app.innerHTML = VIEWS[role][page](new URLSearchParams(qs), arg);
    scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
  const done = (msg) => { save(); route(); toast(msg); };
  const quiet = (msg) => { save(); toast(msg); }; // save without re-render, so focus stays put

  // Apply one tap from any source: a real tag, the IoT units, or a demo button.
  function applyTag(text) {
    const me = member(session.id), t = today(), v = parseTag(text);
    if (!v) return toast('That tag is not one of the gym\'s machines.');
    if (v.kind === 'weight') { db.weights.push({ memberId: me.id, date: t, kg: v.kg }); return done(`Weight logged, ${v.kg} kg.`); }
    if (v.kind === 'workout') { db.workouts.push({ id: 'w' + Date.now(), memberId: me.id, date: t, type: v.type, min: v.min, km: v.km, kcal: v.kcal, source: 'treadmill', kudos: [] }); return done(`Run logged, ${v.km} km in ${v.min} min.`); }
    const n = nextSet(db.sets, me.id, v.machine);
    db.sets.push({ id: 's' + Date.now(), memberId: me.id, date: t, machine: v.machine, ...n, ts: Date.now() });
    let strength = db.workouts.find((w) => w.memberId === me.id && w.date === t && w.type === 'strength');
    if (!strength) db.workouts.push(strength = { id: 'w' + Date.now(), memberId: me.id, date: t, type: 'strength', min: 0, km: 0, kcal: 0, source: 'machine taps', kudos: [] });
    strength.min += 3; strength.kcal += 18; // ponytail: rough per-set estimate; use the machine's own reading if it ever sends one
    done(`${machine(v.machine).name}: set ${db.sets.filter((x) => x.memberId === me.id && x.date === t && x.machine === v.machine).length}, ${n.kg} kg x ${n.reps}.`);
  }

  // ---- Actions ----
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.matches('input, select')) return;
    const d = el.dataset, me = member(session?.id);
    switch (d.act) {
      case 'signin': return signinAs(d.role, d.id);
      case 'signout': session = null; try { localStorage.removeItem(SKEY); } catch {} location.hash = '#/'; return route();
      case 'edit': requestAnimationFrame(() => document.getElementById('settings')?.scrollIntoView()); return;
      case 'leave': { trainer(d.t).leaves.find((x) => x.id === d.id).status = d.v; return done(`Leave ${d.v}.`); }
      case 'del-board': if (confirm('Delete this leaderboard?')) { db.boards = db.boards.filter((b) => b.id !== d.id); done('Board deleted.'); } return;
      case 'reset': if (confirm('Replace everything with a fresh dummy gym?')) { db = seed(today()); done('Dummy gym reset.'); } return;
      case 'clock': { const tr = trainer(session.id); if (!tr.attendance.includes(today())) tr.attendance.push(today()); return done('Clocked in. Have a good session.'); }
      case 'renew': { const p = plan(d.p), from = me.expiry > today() ? me.expiry : today(); me.plan = p.id; me.expiry = addMonths(from, p.months); db.payments.push({ date: today(), amount: p.price, kind: 'plan', memberId: me.id }); return done(`Renewed to ${date(me.expiry)}.`); }
      case 'req': { const r = db.requests.find((x) => x.id === d.id); r.status = d.v; return done(d.v === 'accepted' ? `Training with ${first(member(r.from))}, ${when(r)}.` : 'Request declined.'); }
      case 'kudos': {
        const w = db.workouts.find((x) => x.id === d.id), i = w.kudos.indexOf(me.id);
        if (i < 0) w.kudos.push(me.id); else w.kudos.splice(i, 1);
        save(); el.classList.toggle('is-on', i < 0); el.setAttribute('aria-pressed', i < 0); el.lastElementChild.textContent = `${w.kudos.length} kudos`; return;
      }
      case 'source': db.sources[d.k] = !db.sources[d.k]; return done(db.sources[d.k] ? 'Marked connected. Sync starts once the gym server is live.' : 'Disconnected.');
      case 'block': db.bookings.push({ id: 'b' + Date.now(), memberId: null, trainerId: session.id, date: d.d, time: d.time, kind: 'block', amount: 0 }); return done(`${d.time} blocked.`);
      case 'unbook': {
        const b = db.bookings.find((x) => x.id === d.id);
        if (b.memberId && !confirm(`Cancel ${first(member(b.memberId))}'s session at ${b.time}?`)) return;
        db.bookings = db.bookings.filter((x) => x !== b);
        if (b.memberId) db.payments = db.payments.filter((p) => !(p.bookingId === b.id));
        return done(b.memberId ? 'Session cancelled.' : `${b.time} is free again.`);
      }
      case 'del-set': db.sets = db.sets.filter((x) => x.id !== d.id); return done('Set removed.');
      case 'demo': return applyTag(d.tag);
      case 'fullscreen': document.documentElement.requestFullscreen?.(); return;
      case 'nfc': {
        const status = document.getElementById('nfc-status');
        try {
          const reader = new NDEFReader();
          await reader.scan();
          el.classList.add('is-live');
          status.textContent = 'Ready. Hold your phone to the tag.';
          reader.onreadingerror = () => { status.textContent = 'Could not read that tag. Hold still a moment longer.'; };
          reader.onreading = ({ message }) => {
            const rec = message.records.find((x) => x.recordType === 'text') || message.records[0];
            applyTag(rec ? new TextDecoder(rec.encoding || 'utf-8').decode(rec.data) : '');
          };
        } catch (err) { status.textContent = `Scanning did not start: ${err.message}`; }
        return;
      }
    }
  });

  document.addEventListener('change', async (e) => {
    const el = e.target, d = el.dataset;
    if (d.act === 'level') { trainer(d.t).level = el.value; return done(`${first(trainer(d.t))} is now ${el.value}.`); }
    if (d.set) { // edit a set's kg or reps in place
      const x = db.sets.find((s) => s.id === d.set), v = +el.value;
      if (!(v >= 0) || el.value === '') return toast('Enter a number.');
      x[d.k] = v; return quiet('Set updated.');
    }
    if (d.act === 'post' && el.files[0]) {
      const src = await shrink(el.files[0], 720);
      if (!src) return toast('Could not read that photo.');
      db.posts.push({ id: 'p' + Date.now(), memberId: session.id, src, caption: 'New post', date: today(), likes: 0 });
      return done('Posted.');
    }
  });

  document.addEventListener('submit', async (e) => {
    const f = e.target, kind = f.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const fd = new FormData(f), v = Object.fromEntries(fd);
    const me = member(session?.id), tr = trainer(session?.id), t = today();
    const future = () => new Date(`${v.date}T${v.time}`) >= new Date();
    switch (kind) {
      case 'signin-member': return signinAs('member', v.id);
      case 'filter': location.hash = `#/owner/members?${new URLSearchParams(v)}`; return;
      case 'people': location.hash = `#/member/people?${new URLSearchParams(v)}`; return;
      case 'add-member': {
        const photo = v.photo?.size ? await shrink(v.photo) : null;
        if (v.photo?.size && !photo) return toast('Could not read that photo.');
        const p = plan(v.plan);
        db.members.push({ id: 'm' + Date.now(), name: v.name.trim(), gender: v.gender, dob: v.dob, joined: t, plan: p.id, expiry: addMonths(t, p.months), photo, cover: 0, bio: '', shareStats: true, openToTrain: false, trainWith: 'anyone' });
        db.payments.push({ date: t, amount: p.price, kind: 'plan', memberId: null });
        return done(`${v.name.trim()} added.`);
      }
      case 'add-board': db.boards.push({ id: 'b' + Date.now(), title: v.title.trim(), metric: v.metric, days: +v.days }); return done('Board created.');
      case 'leave': if (v.to < v.from) return toast('The end date is before the start date.'); tr.leaves.push({ id: 'l' + Date.now(), from: v.from, to: v.to, reason: v.reason.trim(), status: 'pending' }); return done('Leave sent to the owner.');
      case 'rates': {
        if (v.photo?.size) { const src = await shrink(v.photo); if (src) tr.photo = src; }
        Object.assign(tr, { years: +v.years, rateHour: +v.rateHour, rateMonth: +v.rateMonth }); return done('Profile saved.');
      }
      case 'settings': {
        if (v.photo?.size) { const src = await shrink(v.photo); if (src) me.photo = src; }
        Object.assign(me, { bio: v.bio.trim(), trainWith: v.trainWith, openToTrain: fd.has('openToTrain'), shareStats: fd.has('shareStats') }); return done('Settings saved.');
      }
      case 'workout': db.workouts.push({ id: 'w' + Date.now(), memberId: me.id, date: t, type: v.type, min: +v.min, km: v.type === 'run' ? +v.km : 0, kcal: +v.kcal, source: 'manual', kudos: [] }); return done('Workout saved.');
      case 'weight': db.weights.push({ memberId: me.id, date: t, kg: +v.kg }); return done('Weight saved.');
      case 'ask': {
        const p = member(f.dataset.id);
        if (!future()) return toast('Pick a time that has not passed yet.');
        if (!canPair(me, p)) return toast(`${first(p)} trains with their own gender only.`);
        db.requests.push({ id: 'r' + Date.now(), from: me.id, to: p.id, date: v.date, time: v.time, status: 'pending' });
        return done(`Asked ${first(p)} to train, ${when(v)}.`);
      }
      case 'book': case 'tbook': {
        const trn = kind === 'book' ? trainer(f.dataset.t) : tr, client = kind === 'book' ? me : member(v.member);
        const slot = slots(db.bookings, trn, v.date).find((x) => x.time === v.time);
        if (!slot || slot.state !== 'free') return toast('That hour was just taken. Pick another.');
        const amount = v.kind === 'month' ? trn.rateMonth : trn.rateHour, id = 'b' + Date.now();
        db.bookings.push({ id, memberId: client.id, trainerId: trn.id, date: v.date, time: v.time, kind: v.kind, amount });
        db.payments.push({ date: t, amount, kind: 'pt', trainerId: trn.id, memberId: client.id, bookingId: id });
        return done(kind === 'book' ? `Booked ${first(trn)}, ${when(v)}.` : `${first(client)} booked in, ${when(v)}.`);
      }
      case 'roster': {
        const roster = Array.from({ length: 7 }, (_, w) => (v['s' + w] === '' ? null : [+v['s' + w], +v['e' + w]]));
        if (roster.some((x) => x && x[0] === x[1])) return toast('A shift needs different start and end hours.');
        tr.roster = roster;
        return done('Work hours saved. Members see them now.');
      }
    }
  });

  // Photos are shrunk before saving so localStorage can hold them.
  function shrink(file, size = 320) {
    if (file.size > 10e6) return Promise.resolve(null);
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, size / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(file);
    });
  }
}
