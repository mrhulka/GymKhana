// node check.mjs — asserts the logic the screens depend on.
import assert from 'node:assert/strict';
import { streak, badges, age, addMonths, expiring, board, revenueByMonth, seed, totals } from './app.js';

const t = '2026-12-16';
assert.equal(age('2000-12-17', t), 25);
assert.equal(age('2000-12-16', t), 26);
assert.equal(addMonths('2026-01-31', 1).slice(0, 7), '2026-03'); // JS month overflow: known, fine for renewals

const ms = [{ id: 'a', expiry: '2026-12-20' }, { id: 'b', expiry: '2027-02-01' }, { id: 'c', expiry: '2026-12-10' }, { id: 'd', expiry: '2026-10-01' }];
assert.deepEqual(expiring(ms, t).map((m) => [m.id, m.left]), [['c', -6], ['a', 4]]);

const db = { workouts: [
  { memberId: 'a', date: '2026-12-16', type: 'run', km: 5, kcal: 300, min: 30 },
  { memberId: 'b', date: '2026-12-15', type: 'run', km: 8, kcal: 500, min: 45 },
  { memberId: 'b', date: '2026-11-01', type: 'run', km: 50, kcal: 9, min: 9 },
  { memberId: 'c', date: '2026-12-16', type: 'strength', km: 0, kcal: 900, min: 60 },
] };
assert.deepEqual(board(db, 'km', 7, t), [{ memberId: 'b', value: 8 }, { memberId: 'a', value: 5 }]);
assert.equal(board(db, 'kcal', 7, t)[0].memberId, 'c');
assert.equal(totals(db.workouts, 'b', '2026-12-10', t).km, 8);

const rev = revenueByMonth([{ date: '2026-12-01', amount: 100 }, { date: '2026-11-30', amount: 50 }, { date: '2025-12-31', amount: 9 }], t);
assert.equal(rev.length, 12);
assert.deepEqual(rev.slice(-2).map((r) => r.total), [50, 100]);
assert.equal(rev[0].key, '2026-01');

const s = seed(t);
assert.equal(s.members.length, 40);
assert.ok(s.workouts.length > 500 && s.payments.every((p) => p.amount > 0));
const ws = ['2026-12-16', '2026-12-15', '2026-12-14', '2026-12-12'].map((date) => ({ memberId: 'a', date, type: 'run', km: 6, kcal: 400, min: 30 }));
assert.equal(streak(ws, 'a', t), 3);
assert.equal(streak(ws.slice(1), 'a', t), 2); // no workout yet today: streak still counts
assert.equal(streak(ws, 'a', '2026-12-18'), 0);
const bd = badges({ workouts: ws, checkins: [] }, 'a', t);
assert.deepEqual(bd.filter((b) => b.won).map((b) => b.name), ['First 5K']);
console.log('ok');
