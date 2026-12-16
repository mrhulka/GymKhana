// One app, three profiles (owner, trainer, member) and a gym screen. Data lives in localStorage, seeded with sample data.
// ponytail: no backend or auth yet; the profile picker stands in for sign-in. Add both before a real gym uses it.

// ---- White-label: the only thing that changes per gym ----
export const GYM = {
  id: 'forge',
  name: 'Forge Fitness',
  currency: 'INR',
  locale: 'en-IN',
  accent: null, // e.g. 'oklch(70% 0.2 45)'; null keeps the theme's ember
  plans: [
    { id: 'month', name: 'Monthly', months: 1, price: 2000 },
    { id: 'quarter', name: 'Quarterly', months: 3, price: 5400 },
    { id: 'year', name: 'Annual', months: 12, price: 18000 },
  ],
};

// ---- Pure helpers (tested in check.mjs) ----
const DAY = 864e5;
export const iso = (d) => new Date(d).toLocaleDateString('en-CA');
export const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => { const d = new Date(s + 'T00:00'); d.setMonth(d.getMonth() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / DAY);
export const age = (dob, today) => { const [y, m, d] = dob.split('-').map(Number); const [ty, tm, td] = today.split('-').map(Number); return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0); };

export function expiring(members, today, within = 14) {
  return members
    .map((m) => ({ ...m, left: daysBetween(today, m.expiry) }))
    .filter((m) => m.left <= within && m.left >= -30)
    .sort((a, b) => a.left - b.left);
}

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Master'];

// Consecutive days with a workout, counting back from today (or yesterday, so a streak survives until tonight).
export function streak(workouts, memberId, today) {
  const days = new Set(workouts.filter((w) => w.memberId === memberId).map((w) => w.date));
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function badges(db, memberId, today) {
  const runs = db.workouts.filter((w) => w.memberId === memberId && w.type === 'run');
  const month = totals(db.workouts, memberId, addDays(today, -29), today);
  const all = totals(db.workouts, memberId, '0000-00-00', today);
  const early = db.checkins.filter((c) => c.memberId === memberId && c.hour < 8).length;
  return [
    ['First 5K', 'One run of 5 km or more', runs.some((w) => w.km >= 5)],
    ['100 km club', '100 km run in total', all.km >= 100],
    ['Regular', '12 workouts in 30 days', month.workouts >= 12],
    ['Early bird', '10 check-ins before 8 am', early >= 10],
    ['On fire', 'Train 5 days in a row', streak(db.workouts, memberId, today) >= 5],
    ['Furnace', '10,000 kcal in 30 days', month.kcal >= 10000],
  ].map(([name, how, won]) => ({ name, how, won }));
}

export const METRICS = {
  km: { label: 'Distance run', unit: 'km', of: (w) => (w.type === 'run' ? w.km : 0), digits: 1 },
  kcal: { label: 'Calories burned', unit: 'kcal', of: (w) => w.kcal, digits: 0 },
  workouts: { label: 'Workouts', unit: '', of: () => 1, digits: 0 },
  minutes: { label: 'Minutes trained', unit: 'min', of: (w) => w.min, digits: 0 },
};

export function board(db, metric, days, today) {
  const from = addDays(today, -days + 1);
  const tot = {};
  for (const w of db.workouts) if (w.date >= from && w.date <= today) tot[w.memberId] = (tot[w.memberId] || 0) + METRICS[metric].of(w);
  return Object.entries(tot)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([memberId, value]) => ({ memberId, value }));
}

export function revenueByMonth(payments, today, months = 12) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = addMonths(today.slice(0, 8) + '01', -i).slice(0, 7);
    out.push({ key, total: payments.filter((p) => p.date.startsWith(key)).reduce((s, p) => s + p.amount, 0) });
  }
  return out;
}

export function totals(workouts, memberId, from, to) {
  const t = { km: 0, kcal: 0, workouts: 0, min: 0 };
  for (const w of workouts) if (w.memberId === memberId && w.date >= from && w.date <= to) { t.km += w.type === 'run' ? w.km : 0; t.kcal += w.kcal; t.min += w.min; t.workouts++; }
  return t;
}

// ---- Sample data, deterministic ----
export function seed(today) {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const F = ['Asha Rao', 'Priya Nair', 'Meera Iyer', 'Kavya Menon', 'Sara Thomas', 'Nisha Pillai', 'Ananya Das', 'Riya Kapoor', 'Divya Shetty', 'Tara Bose', 'Leela Joseph', 'Fatima Khan', 'Isha Gupta', 'Neha Varma', 'Zoya Ali', 'Pooja Reddy', 'Aditi Sen', 'Maya Kurian'];
  const M = ['Arjun Mehta', 'Rohan Shah', 'Vikram Singh', 'Kabir Malhotra', 'Aditya Rao', 'Nikhil Jain', 'Sameer Qureshi', 'Rahul Krishnan', 'Dev Patel', 'Imran Sheikh', 'Karan Bedi', 'Varun Hegde', 'Siddharth Roy', 'Aman Chawla', 'Joel Mathew', 'Farhan Ahmed', 'Manav Desai', 'Yash Kulkarni', 'Tejas Naik', 'Gautam Iyer', 'Neil DSouza', 'Omar Siddiqui'];
  const members = [...F.map((n) => [n, 'F']), ...M.map((n) => [n, 'M'])].map(([name, gender], i) => {
    const plan = pick(GYM.plans);
    const joined = addDays(today, -int(20, 900));
    const expiry = addDays(today, int(-20, 80));
    return { id: 'm' + (i + 1), name, gender, dob: `${int(1975, 2006)}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`, joined, plan: plan.id, expiry, photo: null, shareStats: r() > 0.15, openToTrain: r() > 0.6 };
  });
  members[0].openToTrain = true;
  const trainers = [
    { id: 't1', name: 'Kiran Joshi', gender: 'M', focus: 'Strength and powerlifting', level: 'Master', years: 12, rateHour: 800, rateMonth: 9000 },
    { id: 't2', name: 'Anjali Verma', gender: 'F', focus: 'Running and endurance', level: 'Advanced', years: 7, rateHour: 700, rateMonth: 8000 },
    { id: 't3', name: 'Rafael Costa', gender: 'M', focus: 'Mobility and rehab', level: 'Advanced', years: 9, rateHour: 900, rateMonth: 10000 },
    { id: 't4', name: 'Sneha Patil', gender: 'F', focus: 'HIIT and fat loss', level: 'Intermediate', years: 3, rateHour: 650, rateMonth: 7500 },
    { id: 't5', name: 'Arif Hussain', gender: 'M', focus: 'Beginners and form', level: 'Beginner', years: 1, rateHour: 450, rateMonth: 5000 },
  ].map((t) => ({ ...t, attendance: Array.from({ length: 45 }, (_, i) => addDays(today, -i - 1)).filter(() => r() > 0.12), leaves: [] }));
  trainers[1].leaves.push({ id: 'l1', from: addDays(today, 5), to: addDays(today, 7), reason: 'Family wedding', status: 'pending' });
  trainers[2].leaves.push({ id: 'l2', from: addDays(today, -12), to: addDays(today, -11), reason: 'Unwell', status: 'approved' });

  const workouts = [], weights = [], checkins = [], payments = [], bookings = [];
  for (const m of members) {
    const keen = r();
    let kg = m.gender === 'F' ? int(52, 78) : int(64, 96);
    for (let d = 89; d >= 0; d--) {
      const date = addDays(today, -d);
      if (r() < 0.25 + keen * 0.5) {
        const type = pick(['run', 'run', 'strength', 'cycle']);
        const min = int(25, 75);
        const km = type === 'run' ? Math.round(min * (0.12 + r() * 0.08) * 10) / 10 : 0;
        workouts.push({ id: `w${workouts.length}`, memberId: m.id, date, type, min, km, kcal: Math.round(min * (type === 'strength' ? 6 : 10) * (0.8 + r() * 0.4)), source: type === 'run' ? pick(['treadmill', 'treadmill', 'strava']) : 'manual' });
        const hour = r() < 0.55 ? int(6, 9) : r() < 0.7 ? int(17, 21) : int(10, 16);
        if (d < 30) checkins.push({ memberId: m.id, date, hour });
      }
      if (d % 7 === 0) { kg -= r() * 0.6 - 0.2; weights.push({ memberId: m.id, date, kg: Math.round(kg * 10) / 10 }); }
    }
    // a payment every plan cycle back from expiry
    const plan = GYM.plans.find((p) => p.id === m.plan);
    for (let start = addMonths(m.expiry, -plan.months); start >= m.joined && start >= addDays(today, -400); start = addMonths(start, -plan.months)) payments.push({ date: start, amount: plan.price, kind: 'plan', memberId: m.id });
  }
  for (let i = 0; i < 70; i++) {
    const t = pick(trainers), m = pick(members), kind = r() < 0.8 ? 'session' : 'month';
    const date = addDays(today, int(-120, 14));
    const b = { id: 'b' + i, memberId: m.id, trainerId: t.id, date, time: `${String(pick([6, 7, 8, 17, 18, 19])).padStart(2, '0')}:00`, kind, amount: kind === 'session' ? t.rateHour : t.rateMonth };
    bookings.push(b);
    payments.push({ date, amount: b.amount, kind: 'pt', trainerId: t.id, memberId: m.id });
  }
  return {
    members, trainers, workouts, weights, checkins, payments, bookings,
    requests: [
      { id: 'r1', from: 'm23', to: 'm1', date: addDays(today, 1), time: '07:00', status: 'pending' },
      { id: 'r2', from: 'm1', to: 'm5', date: addDays(today, 2), time: '18:00', status: 'accepted' },
      { id: 'r3', from: 'm1', to: 'm30', date: addDays(today, 3), time: '06:30', status: 'pending' },
    ],
    boards: [
      { id: 'b-km', metric: 'km', days: 7, title: 'Highest runner this week' },
      { id: 'b-kcal', metric: 'kcal', days: 30, title: 'Calorie burners this month' },
      { id: 'b-wo', metric: 'workouts', days: 30, title: 'Most consistent this month' },
    ],
    sources: { strava: false, google: false },
  };
}

// ---- Browser app ----
if (typeof document !== 'undefined') {
  const KEY = 'gymkhana:' + GYM.id + ':v2', SKEY = KEY + ':me';
  const today = () => iso(new Date());
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(today()); } catch { db = seed(today()); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Could not save on this device. Storage is full or blocked.'); } };
  save();
  let session = null; // { role, id }
  try { session = JSON.parse(localStorage.getItem(SKEY)); } catch {}

  const $app = document.getElementById('app'), $tabs = document.getElementById('tabs');
  document.title = GYM.name;
  document.getElementById('wordmark').textContent = GYM.name;
  if (GYM.accent) { document.documentElement.style.setProperty('--color-accent', GYM.accent); document.documentElement.style.setProperty('--color-focus', GYM.accent); }

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const money = (n) => new Intl.NumberFormat(GYM.locale, { style: 'currency', currency: GYM.currency, maximumFractionDigits: 0 }).format(n);
  const num = (n, d = 0) => new Intl.NumberFormat(GYM.locale, { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
  const date = (s) => new Date(s + 'T00:00').toLocaleDateString(GYM.locale, { day: 'numeric', month: 'short' });
  const month = (k) => new Date(k + '-01T00:00').toLocaleDateString(GYM.locale, { month: 'short' });
  const member = (id) => db.members.find((m) => m.id === id);
  const trainer = (id) => db.trainers.find((t) => t.id === id);
  const plan = (id) => GYM.plans.find((p) => p.id === id);
  const initials = (n) => n.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const avatar = (p) => `<span class="avatar">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span>`;
  const who = (p, extra = '') => `<span class="who">${avatar(p)}<span>${esc(p.name)}${extra}</span></span>`;
  const stat = (label, value) => `<div class="well stat"><span class="label">${label}</span><span class="figure">${value}</span></div>`;
  const empty = (text) => `<p class="empty">${text}</p>`;
  const note = '<p class="note">Sample data for this demo. Reset it any time from Owner, Leaderboards.</p>';
  const currentClients = (trId) => new Set(db.bookings.filter((b) => b.trainerId === trId && b.date >= addDays(today(), -29)).map((b) => b.memberId)).size;
  const when = (r) => `${new Date(r.date + 'T00:00').toLocaleDateString(GYM.locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${r.time}`;
  const pips = (level) => { const n = LEVELS.indexOf(level) + 1; return `<span class="pips" role="img" aria-label="${esc(level)}, level ${n} of ${LEVELS.length}">${LEVELS.map((_, i) => `<span style="background:${i < n ? `var(--heat-${3 + i})` : 'var(--color-paper-3)'}"></span>`).join('')}</span>`; };
  const badgeList = (id) => `<ul class="badges">${badges(db, id, today()).map((b) => `<li class="badge ${b.won ? 'won' : ''}"><strong>${b.name}</strong><span>${b.how}</span><span class="tag">${b.won ? 'Earned' : 'Locked'}</span></li>`).join('')}</ul>`;
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const heat = (p) => `var(--heat-${Math.min(6, 2 + Math.round(p * 4))})`; // 0..1 → ember ramp step

  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }

  function bars(series, fmt) {
    const max = Math.max(1, ...series.map((s) => s.total));
    return `<div class="bars" role="img" aria-label="${esc(series.map((s) => `${s.label} ${fmt(s.total)}`).join(', '))}">${series.map((s) => `<div class="bars__col" title="${esc(fmt(s.total))}"><span class="bars__bar" style="height:${(s.total / max) * 100}%"></span><span class="bars__x">${esc(s.label)}</span></div>`).join('')}</div>`;
  }
  function spark(points) {
    if (points.length < 2) return empty('Not enough weigh-ins yet.');
    const ys = points.map((p) => p.kg), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
    const xy = points.map((p, i) => [(i / (points.length - 1)) * 100, 36 - ((p.kg - lo) / span) * 32]);
    const [lx, ly] = xy.at(-1);
    return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Weight from ${points[0].kg} to ${points.at(-1).kg} kg"><polyline points="${xy.map((p) => p.join(',')).join(' ')}"/><circle cx="${lx}" cy="${ly}" r="1.6"/></svg>`;
  }
  function renderBoard(b, meId) {
    const m = METRICS[b.metric], rows = board(db, b.metric, b.days, today());
    if (!rows.length) return `<div class="board">${empty('No workouts logged in this window yet.')}</div>`;
    const top = rows[0].value;
    return `<div class="board"><ol>${rows.map((r, i) => {
      const p = member(r.memberId), share = r.value / top, step = rows.length > 1 ? 1 - i / (rows.length - 1) : 1;
      return `<li class="${r.memberId === meId ? 'me' : ''}"><span class="rank">${i + 1}</span><span class="name">${who(p)}</span><span class="val">${num(r.value, m.digits)}<small>${m.unit}</small></span><span class="meter"><span style="--p:${share};--h:${heat(step)}"></span></span></li>`;
    }).join('')}</ol></div>`;
  }

  // ---- Owner ----
  const owner = {
    overview() {
      const t = today(), mk = t.slice(0, 7), prev = addMonths(t.slice(0, 8) + '01', -1).slice(0, 7);
      const sum = (k, kind) => db.payments.filter((p) => p.date.startsWith(k) && (!kind || p.kind === kind)).reduce((s, p) => s + p.amount, 0);
      const active = db.members.filter((m) => m.expiry >= t).length;
      const from30 = addDays(t, -29);
      const visits30 = db.checkins.filter((c) => c.date >= from30).length;
      const joined30 = db.members.filter((m) => m.joined >= from30).length;
      const lapsed30 = db.members.filter((m) => m.expiry < t && m.expiry >= from30).length;
      const hours = Array.from({ length: 18 }, (_, i) => i + 5);
      const perHour = hours.map((h) => db.checkins.filter((c) => c.hour === h && c.date >= from30).length);
      const maxH = Math.max(1, ...perHour);
      const rev = revenueByMonth(db.payments, t).map((r) => ({ label: month(r.key), total: r.total }));
      return `<div class="head"><h1>Overview</h1><span class="sub">${esc(new Date().toLocaleDateString(GYM.locale, { dateStyle: 'full' }))}</span></div>
      <div class="grid">
        ${stat('Revenue this month', money(sum(mk)))}
        ${stat('Last month', money(sum(prev)))}
        ${stat('Personal training this month', money(sum(mk, 'pt')))}
        ${stat('Active members', `${active}<small class="sub"> of ${db.members.length}</small>`)}
        ${stat('Visits a day, last 30 days', num(visits30 / 30, 1))}
        ${stat('Joined, last 30 days', joined30)}
        ${stat('Lapsed, last 30 days', lapsed30)}
        ${stat('Expiring in 14 days', expiring(db.members, t).filter((m) => m.left >= 0).length)}
      </div>
      <div class="grid grid--2" style="margin-top:var(--space-2xl)">
        <section><h2>Revenue, last 12 months</h2>${bars(rev, money)}</section>
        <section style="margin-top:0"><h2>Busy hours, last 30 days</h2>
          <div class="heatstrip" style="--n:${hours.length}" role="img" aria-label="Check-ins by hour">${perHour.map((v, i) => `<span title="${hours[i]}:00, ${v} check-ins" style="background:${v ? heat(v / maxH) : 'var(--heat-0)'}"></span>`).join('')}
          ${hours.map((h) => `<small>${h % 3 === 0 ? h : ''}</small>`).join('')}</div>
          <p class="sub" style="margin-top:var(--space-sm)">Peak at ${hours[perHour.indexOf(maxH)]}:00 with ${maxH} check-ins.</p>
        </section>
      </div>${note}`;
    },
    members(q) {
      const t = today(), term = (q.get('q') || '').toLowerCase(), pf = q.get('plan') || '';
      const rows = db.members.filter((m) => m.name.toLowerCase().includes(term) && (!pf || m.plan === pf)).sort((a, b) => b.joined.localeCompare(a.joined));
      return `<div class="head"><h1>Members</h1><span class="sub">${rows.length} shown</span></div>
      <form class="inline" data-form="filter" role="search" style="margin-bottom:var(--space-lg)">
        <label class="field">Search<input name="q" type="search" value="${esc(term)}" placeholder="Name"></label>
        <label class="field">Plan<select name="plan"><option value="">All plans</option>${GYM.plans.map((p) => `<option value="${p.id}" ${pf === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
        <button class="btn btn--ghost">Filter</button>
      </form>
      <div class="table-wrap">${rows.length ? `<table><thead><tr><th>Member</th><th class="num">Age</th><th>Gender</th><th>Joined</th><th>Plan</th><th>Renews</th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${who(m)}</td><td class="num">${age(m.dob, t)}</td><td>${m.gender === 'F' ? 'Female' : 'Male'}</td><td>${date(m.joined)}</td><td>${plan(m.plan).name}</td><td>${m.expiry < t ? `<span class="tag tag--warn">Lapsed ${date(m.expiry)}</span>` : date(m.expiry)}</td></tr>`).join('')}
      </tbody></table>` : empty('No member matches. Clear the search or add one below.')}</div>
      <section><h2>Add a member</h2>
      <form class="inline well" data-form="add-member">
        <label class="field">Full name<input name="name" required autocomplete="off"></label>
        <label class="field">Date of birth<input name="dob" type="date" required max="${t}"></label>
        <label class="field">Gender<select name="gender"><option value="F">Female</option><option value="M">Male</option><option value="X">Other</option></select></label>
        <label class="field">Plan<select name="plan">${GYM.plans.map((p) => `<option value="${p.id}">${p.name}, ${money(p.price)}</option>`).join('')}</select></label>
        <label class="field">Photo<input name="photo" type="file" accept="image/*" capture="user"></label>
        <button class="btn btn--primary">Add member</button>
      </form></section>`;
    },
    expiring() {
      const rows = expiring(db.members, today(), 14);
      return `<div class="head"><h1>Renewals</h1><span class="sub">Expiring in the next 14 days, or lapsed in the last 30</span></div>
      ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Member</th><th>Plan</th><th>Ends</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${who(m)}</td><td>${plan(m.plan).name}</td><td>${date(m.expiry)}</td><td>${m.left < 0 ? `<span class="tag tag--warn">Lapsed ${-m.left} days ago</span>` : m.left === 0 ? '<span class="tag">Ends today</span>' : `<span class="tag">${m.left} days left</span>`}</td>
      <td class="num"><a class="btn btn--ghost btn--sm" href="https://wa.me/?text=${encodeURIComponent(`Hi ${m.name.split(' ')[0]}, your ${plan(m.plan).name} plan at ${GYM.name} ends on ${date(m.expiry)}. Renew at the desk or in the app.`)}" target="_blank" rel="noopener">Remind on WhatsApp</a></td></tr>`).join('')}
      </tbody></table></div>` : empty('Nobody is due for renewal in the next two weeks.')}`;
    },
    team() {
      const t = today(), mk = t.slice(0, 7);
      const pending = db.trainers.flatMap((tr) => tr.leaves.filter((l) => l.status === 'pending').map((l) => ({ ...l, tr })));
      return `<div class="head"><h1>Team</h1></div>
      <div class="table-wrap"><table><thead><tr><th>Trainer</th><th>Level</th><th class="num">Years</th><th class="num">Days in, this month</th><th class="num">Personal clients</th><th class="num">PT revenue, this month</th><th>Leave</th></tr></thead><tbody>
      ${db.trainers.map((tr) => {
        const clients = currentClients(tr.id);
        const revenue = db.payments.filter((p) => p.trainerId === tr.id && p.date.startsWith(mk)).reduce((s, p) => s + p.amount, 0);
        const taken = tr.leaves.filter((l) => l.status === 'approved').reduce((s, l) => s + daysBetween(l.from, l.to) + 1, 0);
        return `<tr><td>${who(tr, `<br><span class="sub">${esc(tr.focus)}</span>`)}</td><td><select aria-label="Level for ${esc(tr.name)}" data-act="level" data-t="${tr.id}">${LEVELS.map((l) => `<option ${l === tr.level ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td class="num">${tr.years}</td><td class="num">${tr.attendance.filter((d) => d.startsWith(mk)).length}</td><td class="num">${clients}</td><td class="num">${money(revenue)}</td><td>${taken} days taken</td></tr>`;
      }).join('')}</tbody></table></div>
      <section><h2>Leave requests</h2>${pending.length ? `<div class="table-wrap"><table><tbody>${pending.map((l) => `<tr><td>${who(l.tr)}</td><td>${date(l.from)} to ${date(l.to)}</td><td>${esc(l.reason)}</td><td class="num"><span class="actions" style="justify-content:end"><button class="btn btn--primary btn--sm" data-act="leave" data-t="${l.tr.id}" data-id="${l.id}" data-v="approved">Approve</button><button class="btn btn--ghost btn--sm" data-act="leave" data-t="${l.tr.id}" data-id="${l.id}" data-v="declined">Decline</button></span></td></tr>`).join('')}</tbody></table></div>` : empty('No leave waiting for you.')}</section>`;
    },
    boards() {
      return `<div class="head"><h1>Leaderboards</h1><span class="sub">Show any board on the gym screens</span></div>
      <div class="grid grid--2">${db.boards.map((b) => `<section class="well" style="margin-top:0"><div class="head" style="margin-bottom:var(--space-sm)"><h2>${esc(b.title)}</h2><span class="actions"><a class="btn btn--primary btn--sm" href="#/tv/${b.id}">Show on screen</a><button class="btn btn--ghost btn--sm" data-act="del-board" data-id="${b.id}" aria-label="Delete ${esc(b.title)}">Delete</button></span></div>${renderBoard(b)}</section>`).join('') || empty('No boards yet. Create one below.')}</div>
      <section><h2>New leaderboard</h2>
      <form class="inline well" data-form="add-board">
        <label class="field">Title<input name="title" required placeholder="Iron runner of December"></label>
        <label class="field">Ranks by<select name="metric">${Object.entries(METRICS).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('')}</select></label>
        <label class="field">Over<select name="days"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select></label>
        <button class="btn btn--primary">Create board</button>
      </form></section>
      <section><h2>Demo data</h2><button class="btn btn--ghost" data-act="reset">Reset sample data</button></section>`;
    },
  };

  // ---- Trainer ----
  const trainerViews = {
    attendance() {
      const tr = trainer(session.id), t = today(), mk = t.slice(0, 7);
      const inToday = tr.attendance.includes(t);
      const last30 = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29));
      return `<div class="head"><h1>${esc(tr.name.split(' ')[0])}, ${inToday ? 'you are in' : 'clock in when you arrive'}</h1>
        <button class="btn btn--primary btn--big" data-act="clock" ${inToday ? 'disabled' : ''}>${inToday ? 'Clocked in today' : 'Clock in'}</button></div>
      <div class="grid">${stat('Days in, this month', tr.attendance.filter((d) => d.startsWith(mk)).length)}${stat('Leave taken this year', tr.leaves.filter((l) => l.status === 'approved' && l.from.startsWith(t.slice(0, 4))).reduce((s, l) => s + daysBetween(l.from, l.to) + 1, 0) + ' days')}</div>
      <section><h2>Last 30 days</h2><div class="days" role="img" aria-label="${last30.filter((d) => tr.attendance.includes(d)).length} of 30 days present">${last30.map((d) => `<span class="${tr.attendance.includes(d) ? 'on' : ''}" title="${date(d)}"></span>`).join('')}</div></section>
      <section><h2>Apply for leave</h2>
      <form class="inline well" data-form="leave">
        <label class="field">From<input name="from" type="date" required min="${t}"></label>
        <label class="field">To<input name="to" type="date" required min="${t}"></label>
        <label class="field" style="flex:1">Reason<input name="reason" required></label>
        <button class="btn btn--primary">Send to owner</button>
      </form>
      ${tr.leaves.length ? `<div class="table-wrap" style="margin-top:var(--space-lg)"><table><thead><tr><th>Dates</th><th>Reason</th><th>Status</th></tr></thead><tbody>${tr.leaves.map((l) => `<tr><td>${date(l.from)} to ${date(l.to)}</td><td>${esc(l.reason)}</td><td><span class="tag">${l.status}</span></td></tr>`).join('')}</tbody></table></div>` : ''}</section>`;
    },
    calendar() {
      const tr = trainer(session.id), t = today();
      const upcoming = db.bookings.filter((b) => b.trainerId === tr.id && b.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const days = [...new Set(upcoming.map((b) => b.date))];
      return `<div class="head"><h1>Bookings</h1><span class="sub">${upcoming.length} coming up</span></div>
      ${days.length ? days.map((d) => `<section><h2>${new Date(d + 'T00:00').toLocaleDateString(GYM.locale, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><div class="table-wrap"><table><tbody>${upcoming.filter((b) => b.date === d).map((b) => `<tr><td class="figure" style="width:6ch">${b.time}</td><td>${who(member(b.memberId))}</td><td>${b.kind === 'month' ? 'Monthly plan starts' : 'One hour'}</td><td class="num">${money(b.amount)}</td></tr>`).join('')}</tbody></table></div></section>`).join('') : empty('No bookings yet. Members book you from their Trainers tab.')}`;
    },
    earnings() {
      const tr = trainer(session.id), t = today(), mk = t.slice(0, 7);
      const mine = db.payments.filter((p) => p.trainerId === tr.id);
      const byClient = {};
      for (const p of mine.filter((p) => p.date >= addDays(t, -89))) byClient[p.memberId] = (byClient[p.memberId] || 0) + p.amount;
      const series = revenueByMonth(mine, t, 6).map((r) => ({ label: month(r.key), total: r.total }));
      return `<div class="head"><h1>Earnings</h1></div>
      <div class="grid">${stat('This month', money(mine.filter((p) => p.date.startsWith(mk)).reduce((s, p) => s + p.amount, 0)))}${stat('Last 6 months', money(series.reduce((s, x) => s + x.total, 0)))}${stat('Clients, last 90 days', Object.keys(byClient).length)}</div>
      <div class="grid grid--2" style="margin-top:var(--space-2xl)">
        <section><h2>By month</h2>${bars(series, money)}</section>
        <section style="margin-top:0"><h2>Your profile</h2>
          <form class="inline well" data-form="rates">
            <label class="field">Years training people<input name="years" type="number" min="0" max="60" required value="${tr.years}"></label>
            <label class="field">Per hour<input name="rateHour" type="number" min="0" step="50" required value="${tr.rateHour}"></label>
            <label class="field">One month<input name="rateMonth" type="number" min="0" step="100" required value="${tr.rateMonth}"></label>
            <button class="btn btn--primary">Save rates</button>
          </form><p class="sub" style="margin-top:var(--space-sm)">Members see these on the trainers page. Your level (${esc(tr.level)}) is set by the owner.</p></section>
      </div>
      <section><h2>By client, last 90 days</h2>${Object.keys(byClient).length ? `<div class="table-wrap"><table><tbody>${Object.entries(byClient).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<tr><td>${who(member(id))}</td><td class="num">${money(v)}</td></tr>`).join('')}</tbody></table></div>` : empty('No paid sessions in the last 90 days.')}</section>`;
    },
  };

  // ---- Member ----
  const memberViews = {
    activity() {
      const me = member(session.id), t = today();
      const wk = totals(db.workouts, me.id, addDays(t, -6), t);
      const w = db.weights.filter((x) => x.memberId === me.id).sort((a, b) => a.date.localeCompare(b.date));
      const recent = db.workouts.filter((x) => x.memberId === me.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
      return `<div class="head"><h1>Hi ${esc(me.name.split(' ')[0])}</h1><a class="btn btn--primary" href="#/member/log">Log a workout</a></div>
      <div class="grid">${stat('Run this week', num(wk.km, 1) + ' km')}${stat('Burned this week', num(wk.kcal) + ' kcal')}${stat('Workouts this week', wk.workouts)}${stat('Streak', days(streak(db.workouts, me.id, t)))}${stat('Weight', w.length ? num(w.at(-1).kg, 1) + ' kg' : 'Not yet')}</div>
      <section><h2>Badges</h2>${badgeList(me.id)}</section>
      <div class="grid grid--2" style="margin-top:var(--space-2xl)">
        <section><h2>Weight, last 90 days</h2>${spark(w)}</section>
        <section style="margin-top:0"><h2>Sync</h2>
          <div class="actions">${['strava', 'google'].map((k) => `<button class="btn btn--ghost" data-act="source" data-k="${k}">${db.sources[k] ? 'Disconnect' : 'Connect'} ${k === 'strava' ? 'Strava' : 'Google Health'}</button>`).join('')}</div>
          <p class="sub" style="margin-top:var(--space-sm)">Automatic sync turns on once your gym's server is connected. Until then, runs come from the treadmill tap or a manual log.</p></section>
      </div>
      <section><h2>Recent</h2>${recent.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Workout</th><th class="num">Minutes</th><th class="num">Distance</th><th class="num">kcal</th><th>From</th></tr></thead><tbody>${recent.map((x) => `<tr><td>${date(x.date)}</td><td>${x.type[0].toUpperCase() + x.type.slice(1)}</td><td class="num">${x.min}</td><td class="num">${x.km ? num(x.km, 1) + ' km' : ''}</td><td class="num">${num(x.kcal)}</td><td>${x.source}</td></tr>`).join('')}</tbody></table></div>` : empty('Nothing logged yet. Tap a treadmill to start.')}</section>`;
    },
    log() {
      const nfc = 'NDEFReader' in window;
      return `<div class="head"><h1>Log a workout</h1></div>
      <section class="well" style="margin-top:0"><h2>Tap the machine</h2>
        <p style="margin-bottom:var(--space-md)">Start scanning, then hold your phone to the tag on the treadmill or the scale.</p>
        <button class="btn btn--primary btn--big" data-act="nfc" ${nfc ? '' : 'disabled'}>Start scanning</button>
        ${nfc ? '' : '<p class="error" style="margin-top:var(--space-sm)">This browser cannot read tags. Use Chrome on Android, or log by hand below.</p>'}
        <p class="sub" id="nfc-status" style="margin-top:var(--space-sm)"></p>
      </section>
      <div class="grid grid--2" style="margin-top:var(--space-xl)">
        <section style="margin-top:0"><h2>Workout by hand</h2><form class="inline" data-form="workout">
          <label class="field">Type<select name="type"><option value="run">Run</option><option value="cycle">Cycle</option><option value="strength">Strength</option></select></label>
          <label class="field">Minutes<input name="min" type="number" min="1" max="600" required></label>
          <label class="field">Km<input name="km" type="number" min="0" max="200" step="0.1" value="0"></label>
          <label class="field">kcal<input name="kcal" type="number" min="0" max="5000" required></label>
          <button class="btn btn--primary">Save</button></form></section>
        <section style="margin-top:0"><h2>Weight by hand</h2><form class="inline" data-form="weight">
          <label class="field">Kg<input name="kg" type="number" min="20" max="300" step="0.1" required></label>
          <button class="btn btn--primary">Save</button></form></section>
      </div>`;
    },
    plan() {
      const me = member(session.id), t = today(), left = daysBetween(t, me.expiry);
      const mine = db.bookings.filter((b) => b.memberId === me.id && b.date >= t).sort((a, b) => a.date.localeCompare(b.date));
      return `<div class="head"><h1>Membership</h1></div>
      <div class="grid">${stat('Plan', plan(me.plan).name)}${stat(left < 0 ? 'Lapsed on' : 'Renews', date(me.expiry))}${stat('Days left', Math.max(0, left))}${stat('Member since', date(me.joined))}</div>
      <section><h2>Renew</h2><div class="actions">${GYM.plans.map((p) => `<button class="btn ${p.id === me.plan ? 'btn--primary' : 'btn--ghost'}" data-act="renew" data-p="${p.id}">${p.name}, ${money(p.price)}</button>`).join('')}</div>
      <p class="sub" style="margin-top:var(--space-sm)">Renewal adds time to the end of your current plan. Payment is taken at the desk until online payment is set up.</p></section>
      <section><h2>Trainer bookings</h2>${mine.length ? `<div class="table-wrap"><table><tbody>${mine.map((b) => `<tr><td>${date(b.date)}, ${b.time}</td><td>${who(trainer(b.trainerId))}</td><td>${b.kind === 'month' ? 'One month' : 'One hour'}</td><td class="num">${money(b.amount)}</td></tr>`).join('')}</tbody></table></div>` : empty('No upcoming sessions. Book a trainer from the Trainers tab.')}</section>`;
    },
    trainers() {
      const t = today();
      return `<div class="head"><h1>Our trainers</h1><span class="sub">Book an hour or a month</span></div>
      <div class="coaches">${db.trainers.map((tr) => `<article class="coach">
        <div class="coach__photo" data-slot>${tr.photo ? `<img src="${esc(tr.photo)}" alt="">` : `<span class="coach__init">${esc(initials(tr.name))}</span>`}</div>
        <div class="coach__body">
          <div class="coach__top"><h2>${esc(tr.name)}</h2><span class="coach__level">${pips(tr.level)}${esc(tr.level)}</span></div>
          <p class="sub">${esc(tr.focus)}</p>
          <dl class="facts">
            <div><dt>Experience</dt><dd class="figure">${tr.years}<small> ${tr.years === 1 ? 'year' : 'years'}</small></dd></div>
            <div><dt>Clients now</dt><dd class="figure">${currentClients(tr.id)}</dd></div>
            <div><dt>Per hour</dt><dd class="figure">${money(tr.rateHour)}</dd></div>
            <div><dt>Per month</dt><dd class="figure">${money(tr.rateMonth)}</dd></div>
          </dl>
          <form class="inline" data-form="book" data-t="${tr.id}">
            <label class="field">Date<input name="date" type="date" required min="${t}" value="${addDays(t, 1)}"></label>
            <label class="field">Time<input name="time" type="time" required value="07:00" step="900"></label>
            <label class="field">For<select name="kind"><option value="session">One hour</option><option value="month">One month</option></select></label>
            <button class="btn btn--primary">Book ${esc(tr.name.split(' ')[0])}</button>
          </form>
        </div></article>`).join('')}</div>`;
    },
    people(q, arg) {
      if (arg) return memberViews.profile(arg);
      const me = member(session.id), t = today(), from = addDays(t, -6);
      const mine = db.requests.filter((r) => r.from === me.id || r.to === me.id);
      const incoming = mine.filter((r) => r.to === me.id && r.status === 'pending');
      const upcoming = mine.filter((r) => r.status === 'accepted' && r.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const sent = mine.filter((r) => r.from === me.id && r.date >= t && r.status !== 'accepted');
      const other = (r) => member(r.from === me.id ? r.to : r.from);
      const term = (q.get('q') || '').toLowerCase();
      const list = db.members.filter((m) => m.id !== me.id && m.name.toLowerCase().includes(term))
        .map((m) => ({ m, w: totals(db.workouts, m.id, from, t), s: streak(db.workouts, m.id, t) }))
        .sort((a, b) => b.m.openToTrain - a.m.openToTrain || b.w.workouts - a.w.workouts);
      const reqTable = (rows, act) => `<div class="table-wrap"><table><tbody>${rows.map((r) => `<tr><td><a href="#/member/people/${other(r).id}">${who(other(r))}</a></td><td>${when(r)}</td><td class="num">${act(r)}</td></tr>`).join('')}</tbody></table></div>`;
      return `<div class="head"><h1>People</h1>
        <span class="actions"><label class="check"><input type="checkbox" data-act="open" ${me.openToTrain ? 'checked' : ''}> Open to train together</label><label class="check"><input type="checkbox" data-act="share" ${me.shareStats ? 'checked' : ''}> Share my stats</label></span></div>
      ${incoming.length ? `<section style="margin-top:0"><h2>Asked to train with you</h2>${reqTable(incoming, (r) => `<span class="actions" style="justify-content:end"><button class="btn btn--primary btn--sm" data-act="req" data-id="${r.id}" data-v="accepted">Accept</button><button class="btn btn--ghost btn--sm" data-act="req" data-id="${r.id}" data-v="declined">Decline</button></span>`)}</section>` : ''}
      ${upcoming.length ? `<section${incoming.length ? '' : ' style="margin-top:0"'}><h2>Training together</h2>${reqTable(upcoming, () => '<span class="tag">Confirmed</span>')}</section>` : ''}
      ${sent.length ? `<section${incoming.length || upcoming.length ? '' : ' style="margin-top:0"'}><h2>You asked</h2>${reqTable(sent, (r) => `<span class="tag">${r.status === 'pending' ? 'Waiting' : 'Declined'}</span>`)}</section>` : ''}
      <section${incoming.length || upcoming.length || sent.length ? '' : ' style="margin-top:0"'}><h2>Everyone at ${esc(GYM.name)}</h2>
      <form class="inline" data-form="people" role="search" style="margin-bottom:var(--space-md)"><label class="field">Search<input name="q" type="search" value="${esc(term)}" placeholder="Name"></label><button class="btn btn--ghost">Search</button></form>
      ${list.length ? `<div class="table-wrap"><table><thead><tr><th>Member</th><th></th><th class="num">Workouts this week</th><th class="num">Streak</th><th></th></tr></thead><tbody>${list.map(({ m, w, s }) => `<tr><td><a href="#/member/people/${m.id}">${who(m)}</a></td><td>${m.openToTrain ? '<span class="tag">Open to train</span>' : ''}</td>${m.shareStats ? `<td class="num">${w.workouts}</td><td class="num">${days(s)}</td>` : '<td class="num sub" colspan="2">Keeps stats private</td>'}<td class="num"><a class="btn btn--ghost btn--sm" href="#/member/people/${m.id}">View profile</a></td></tr>`).join('')}</tbody></table></div>` : empty('Nobody by that name. Clear the search to see everyone.')}</section>`;
    },
    profile(id) {
      const p = member(id), me = member(session.id), t = today();
      if (!p) return empty('That member is no longer at the gym. <a href="#/member/people">Back to people</a>');
      const self = p.id === me.id, open = self || p.shareStats;
      const wk = totals(db.workouts, p.id, addDays(t, -6), t), mo = totals(db.workouts, p.id, addDays(t, -29), t);
      const best = Math.max(0, ...db.workouts.filter((w) => w.memberId === p.id && w.type === 'run').map((w) => w.km));
      const pending = db.requests.find((r) => r.status !== 'declined' && r.date >= t && ((r.from === me.id && r.to === p.id) || (r.from === p.id && r.to === me.id)));
      return `<p style="margin-bottom:var(--space-md)"><a href="#/member/people">Back to people</a></p>
      <div class="profile">
        <div class="profile__who"><span class="avatar avatar--xl">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span>
          <div><h1>${esc(p.name)}</h1><p class="sub">Member since ${new Date(p.joined + 'T00:00').toLocaleDateString(GYM.locale, { month: 'long', year: 'numeric' })}${p.openToTrain ? ', open to train together' : ''}</p></div></div>
        ${self ? '' : pending ? `<p class="well">${pending.status === 'accepted' ? 'Training together' : pending.from === me.id ? 'You asked to train' : 'They asked to train'} on ${when(pending)}. ${pending.status === 'pending' && pending.to === me.id ? '<a href="#/member/people">Answer in People</a>' : ''}</p>` : `
        <form class="inline well" data-form="ask" data-id="${p.id}"><label class="field">Day<input name="date" type="date" required min="${t}" value="${addDays(t, 1)}"></label><label class="field">Time<input name="time" type="time" required value="07:00" step="900"></label><button class="btn btn--primary">Ask ${esc(p.name.split(' ')[0])} to train</button></form>`}
      </div>
      ${open ? `<div class="grid" style="margin-top:var(--space-xl)">${stat('Workouts this week', wk.workouts)}${stat('Run this month', num(mo.km, 1) + ' km')}${stat('Burned this month', num(mo.kcal) + ' kcal')}${stat('Streak', days(streak(db.workouts, p.id, t)))}${stat('Longest run', num(best, 1) + ' km')}</div>
      <section><h2>Badges</h2>${badgeList(p.id)}</section>` : empty(`${esc(p.name.split(' ')[0])} keeps their stats private.`)}`;
    },
    boards() {
      return `<div class="head"><h1>Leaderboards</h1></div><div class="grid grid--2">${db.boards.map((b) => `<section class="well" style="margin-top:0"><h2>${esc(b.title)}</h2>${renderBoard(b, session.id)}</section>`).join('') || empty('Your gym has not set up any boards yet.')}</div>`;
    },
  };

  // ---- Profile picker (stands in for sign-in) ----
  function signin() {
    return `<div class="head"><h1>Who is training today?</h1><span class="sub">Pick your profile</span></div>
    <div class="grid grid--3">
      <section class="well" style="margin-top:0"><h2>Owner</h2><p class="sub" style="margin-block:var(--space-sm) var(--space-md)">Members, money, team and the gym screens.</p><button class="btn btn--primary" data-act="signin" data-role="owner" data-id="owner">Continue as owner</button></section>
      <section class="well" style="margin-top:0"><h2>Trainer</h2><ul class="pick">${db.trainers.map((t) => `<li><button class="pick__btn" data-act="signin" data-role="trainer" data-id="${t.id}">${who(t)}</button></li>`).join('')}</ul></section>
      <section class="well" style="margin-top:0"><h2>Member</h2><form class="inline" data-form="signin-member" style="margin-top:var(--space-sm)"><label class="field" style="flex:1">Your name<select name="id">${[...db.members].sort((a, b) => a.name.localeCompare(b.name)).map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label><button class="btn btn--primary">Continue</button></form></section>
    </div>`;
  }
  function signinAs(role, id) {
    session = { role, id };
    try { localStorage.setItem(SKEY, JSON.stringify(session)); } catch {}
    location.hash = `#/${role}/`;
    route();
  }

  // ---- Gym screen ----
  let rotate;
  function tv(id) {
    const list = db.boards;
    if (!list.length) return empty('No leaderboards yet. Create one under Owner, Leaderboards.');
    let i = Math.max(0, list.findIndex((b) => b.id === id));
    const paint = () => {
      const b = list[i % list.length];
      $app.innerHTML = `<div class="tv__head"><h1>${esc(b.title)}</h1><span class="tv__gym">${esc(GYM.name)}</span></div>${renderBoard(b)}
      <div class="tv__foot"><span>${METRICS[b.metric].label}, last ${b.days} days</span><span class="actions"><button class="btn btn--ghost btn--sm" data-act="fullscreen">Full screen</button><a class="btn btn--ghost btn--sm" href="#/owner/boards">Exit</a></span></div>`;
    };
    rotate = setInterval(() => { i++; paint(); }, 15000);
    paint();
    return null;
  }

  // ---- Router ----
  const TABS = {
    owner: [['overview', 'Overview'], ['members', 'Members'], ['expiring', 'Renewals'], ['team', 'Team'], ['boards', 'Leaderboards'], ['tv', 'Gym screen']],
    trainer: [['attendance', 'Attendance and leave'], ['calendar', 'Bookings'], ['earnings', 'Earnings and profile']],
    member: [['activity', 'Activity'], ['log', 'Log'], ['plan', 'Membership'], ['trainers', 'Trainers'], ['people', 'People'], ['boards', 'Leaderboards']],
  };
  const VIEWS = { owner, trainer: trainerViews, member: memberViews };
  const $me = document.getElementById('me');

  function route() {
    clearInterval(rotate);
    const [path, qs] = location.hash.slice(2).split('?');
    let [role, page, arg] = path.split('/');
    const valid = session && (session.role === 'owner' || (session.role === 'trainer' ? trainer(session.id) : member(session.id)));
    if (!valid) {
      session = null;
      document.body.classList.remove('tv');
      $tabs.innerHTML = $me.innerHTML = '';
      $app.innerHTML = signin();
      return;
    }
    // Each profile sees only its own views; the gym screen is the owner's.
    if (role === 'tv' && session.role === 'owner') { document.body.classList.add('tv'); $tabs.innerHTML = ''; const html = tv(page); if (html) $app.innerHTML = html; return; }
    document.body.classList.remove('tv');
    if (role !== session.role) { role = session.role; page = ''; history.replaceState(null, '', `#/${role}/`); }
    if (!VIEWS[role][page] || page === 'profile') page = TABS[role][0][0];
    const name = role === 'owner' ? 'Owner' : (role === 'trainer' ? trainer(session.id) : member(session.id)).name;
    $me.innerHTML = `${who({ name, photo: null })}<button class="btn btn--ghost btn--sm" data-act="signout">Switch profile</button>`;
    $tabs.innerHTML = TABS[role].map(([k, l]) => `<a href="#/${k === 'tv' ? 'tv' : `${role}/${k}`}" ${k === page ? 'aria-current="page"' : ''}>${l}</a>`).join('');
    $app.innerHTML = VIEWS[role][page](new URLSearchParams(qs), arg);
    if (arg) scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
  const done = (msg) => { save(); route(); toast(msg); };

  // ---- Actions ----
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.type === 'checkbox') return;
    const d = el.dataset, me = member(session?.id);
    switch (d.act) {
      case 'leave': { const l = trainer(d.t).leaves.find((x) => x.id === d.id); l.status = d.v; return done(`Leave ${d.v}.`); }
      case 'del-board': if (confirm('Delete this leaderboard?')) { db.boards = db.boards.filter((b) => b.id !== d.id); done('Board deleted.'); } return;
      case 'reset': if (confirm('Replace everything with fresh sample data?')) { db = seed(today()); done('Sample data reset.'); } return;
      case 'clock': { const tr = trainer(session.id); if (!tr.attendance.includes(today())) tr.attendance.push(today()); return done('Clocked in.'); }
      case 'renew': { const p = plan(d.p), from = me.expiry > today() ? me.expiry : today(); me.plan = p.id; me.expiry = addMonths(from, p.months); db.payments.push({ date: today(), amount: p.price, kind: 'plan', memberId: me.id }); return done(`Renewed to ${date(me.expiry)}.`); }
      case 'signin': return signinAs(d.role, d.id);
      case 'signout': session = null; try { localStorage.removeItem(SKEY); } catch {} location.hash = '#/'; return route();
      case 'req': { const r = db.requests.find((x) => x.id === d.id); r.status = d.v; return done(d.v === 'accepted' ? `Training with ${member(r.from).name.split(' ')[0]} on ${when(r)}.` : 'Request declined.'); }
      case 'source': db.sources[d.k] = !db.sources[d.k]; return done(db.sources[d.k] ? 'Marked connected. Sync starts once the gym server is live.' : 'Disconnected.');
      case 'fullscreen': document.documentElement.requestFullscreen?.(); return;
      case 'nfc': {
        const status = document.getElementById('nfc-status');
        try {
          const reader = new NDEFReader();
          await reader.scan();
          status.textContent = 'Scanning. Hold your phone to the tag.';
          reader.onreadingerror = () => { status.textContent = 'Could not read that tag. Try again, a little slower.'; };
          reader.onreading = ({ message }) => {
            // Tag carries one text record of JSON: {"type":"run","km":5.2,"min":30,"kcal":310} or {"type":"scale","kg":71.4}
            try {
              const rec = message.records.find((x) => x.recordType === 'text');
              const v = JSON.parse(new TextDecoder(rec.encoding || 'utf-8').decode(rec.data));
              if (v.type === 'scale' && v.kg > 0) { db.weights.push({ memberId: me.id, date: today(), kg: +v.kg }); done(`Weight logged, ${v.kg} kg.`); }
              else if (v.min > 0) { db.workouts.push({ id: 'w' + Date.now(), memberId: me.id, date: today(), type: v.type || 'run', min: +v.min, km: +v.km || 0, kcal: +v.kcal || 0, source: 'treadmill' }); done(`Run logged, ${v.km || 0} km.`); }
              else status.textContent = 'That tag is not a gym machine.';
            } catch { status.textContent = 'That tag is not a gym machine.'; }
          };
        } catch (err) { status.textContent = `Scanning did not start: ${err.message}`; }
        return;
      }
    }
  });
  document.addEventListener('change', (e) => {
    const d = e.target.dataset;
    if (d.act === 'level') { trainer(d.t).level = e.target.value; return done(`${trainer(d.t).name.split(' ')[0]} is now ${e.target.value}.`); }
    if (d.act === 'share') { member(session.id).shareStats = e.target.checked; return done(e.target.checked ? 'Your stats are visible to members.' : 'Your stats are private.'); }
    if (e.target.dataset.act === 'open') { member(session.id).openToTrain = e.target.checked; done(e.target.checked ? 'Others can now ask you to train.' : 'You are hidden from the list.'); }
  });

  document.addEventListener('submit', async (e) => {
    const f = e.target, kind = f.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const me = member(session?.id), tr = trainer(session?.id), t = today();
    switch (kind) {
      case 'filter': location.hash = `#/owner/members?${new URLSearchParams(v)}`; return;
      case 'people': location.hash = `#/member/people?${new URLSearchParams(v)}`; return;
      case 'signin-member': return signinAs('member', v.id);
      case 'ask': {
        if (new Date(`${v.date}T${v.time}`) < new Date()) return toast('Pick a time that has not passed yet.');
        db.requests.push({ id: 'r' + Date.now(), from: me.id, to: f.dataset.id, date: v.date, time: v.time, status: 'pending' });
        return done(`Asked ${member(f.dataset.id).name.split(' ')[0]} to train on ${when(v)}.`);
      }
      case 'add-member': {
        let photo = null;
        if (v.photo?.size) {
          if (v.photo.size > 4e6) return toast('That photo is over 4 MB. Pick a smaller one.');
          photo = await shrink(v.photo);
        }
        const p = plan(v.plan);
        db.members.push({ id: 'm' + Date.now(), name: v.name.trim(), gender: v.gender, dob: v.dob, joined: t, plan: p.id, expiry: addMonths(t, p.months), photo, shareStats: false, openToTrain: false });
        db.payments.push({ date: t, amount: p.price, kind: 'plan' });
        return done(`${v.name.trim()} added.`);
      }
      case 'add-board': db.boards.push({ id: 'b' + Date.now(), title: v.title.trim(), metric: v.metric, days: +v.days }); return done('Board created.');
      case 'leave': if (v.to < v.from) return toast('The end date is before the start date.'); tr.leaves.push({ id: 'l' + Date.now(), from: v.from, to: v.to, reason: v.reason.trim(), status: 'pending' }); return done('Leave sent to the owner.');
      case 'rates': tr.years = +v.years; tr.rateHour = +v.rateHour; tr.rateMonth = +v.rateMonth; return done('Rates saved.');
      case 'workout': db.workouts.push({ id: 'w' + Date.now(), memberId: me.id, date: t, type: v.type, min: +v.min, km: v.type === 'run' ? +v.km : 0, kcal: +v.kcal, source: 'manual' }); return done('Workout saved.');
      case 'weight': db.weights.push({ memberId: me.id, date: t, kg: +v.kg }); return done('Weight saved.');
      case 'book': {
        if (new Date(`${v.date}T${v.time}`) < new Date()) return toast('Pick a time that has not passed yet.');
        const trn = trainer(f.dataset.t), amount = v.kind === 'month' ? trn.rateMonth : trn.rateHour;
        db.bookings.push({ id: 'b' + Date.now(), memberId: me.id, trainerId: trn.id, date: v.date, time: v.time, kind: v.kind, amount });
        db.payments.push({ date: t, amount, kind: 'pt', trainerId: trn.id, memberId: me.id });
        return done(`Booked ${trn.name.split(' ')[0]} on ${date(v.date)} at ${v.time}.`);
      }
    }
  });

  // Photos are shrunk to 256px so localStorage holds hundreds of members.
  function shrink(file) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'), k = 256 / Math.max(img.width, img.height); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.8)); };
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(file);
    });
  }
}
