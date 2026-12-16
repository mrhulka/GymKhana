// node check.mjs — asserts the logic the screens depend on.
import assert from 'node:assert/strict';
import { age, expiring, board, revenueByMonth, seed, totals, streak, badges, canPair, parseTag, nextSet, dutyHours, slots } from './app.js';

const t = '2026-12-16';
assert.equal(age('2000-12-17', t), 25);
assert.equal(age('2000-12-16', t), 26);

const ms = [{ id: 'a', expiry: '2026-12-20' }, { id: 'b', expiry: '2027-02-01' }, { id: 'c', expiry: '2026-12-10' }, { id: 'd', expiry: '2026-10-01' }];
assert.deepEqual(expiring(ms, t).map((m) => [m.id, m.left]), [['c', -6], ['a', 4]]);

const db = { checkins: [], workouts: [
  { memberId: 'a', date: '2026-12-16', type: 'run', km: 5, kcal: 300, min: 30 },
  { memberId: 'b', date: '2026-12-15', type: 'run', km: 8, kcal: 500, min: 45 },
  { memberId: 'b', date: '2026-11-01', type: 'run', km: 50, kcal: 9, min: 9 },
  { memberId: 'c', date: '2026-12-16', type: 'strength', km: 0, kcal: 900, min: 60 },
], sets: [{ memberId: 'c', date: t, machine: 'smith' }, { memberId: 'c', date: t, machine: 'smith' }, { memberId: 'a', date: t, machine: 'smith' }] };
assert.deepEqual(board(db, 'km', 7, t), [{ memberId: 'b', value: 8 }, { memberId: 'a', value: 5 }]);
assert.equal(board(db, 'kcal', 7, t)[0].memberId, 'c');
assert.deepEqual(board(db, 'sets', 7, t), [{ memberId: 'c', value: 2 }, { memberId: 'a', value: 1 }]);
assert.equal(totals(db, 'b', '2026-12-10', t).km, 8);
assert.equal(totals(db, 'c', t, t).sets, 2);

const rev = revenueByMonth([{ date: '2026-12-01', amount: 100 }, { date: '2026-11-30', amount: 50 }], t);
assert.deepEqual(rev.slice(-2).map((r) => r.total), [50, 100]);

const ws = ['2026-12-16', '2026-12-15', '2026-12-14', '2026-12-12'].map((date) => ({ memberId: 'a', date, type: 'run', km: 6, kcal: 400, min: 30 }));
assert.equal(streak(ws, 'a', t), 3);
assert.equal(streak(ws.slice(1), 'a', t), 2); // nothing yet today: the streak still counts
assert.equal(streak(ws, 'a', '2026-12-18'), 0);
assert.deepEqual(badges({ workouts: ws, checkins: [], sets: [] }, 'a', t).filter((b) => b.won).map((b) => b.name), ['First 5K']);

// Same-gender preference binds both ways.
const F = { id: 'f', gender: 'F', trainWith: 'anyone' }, Fs = { id: 'fs', gender: 'F', trainWith: 'same' };
const M = { id: 'm', gender: 'M', trainWith: 'anyone' }, Ms = { id: 'ms', gender: 'M', trainWith: 'same' };
assert.ok(canPair(F, M) && canPair(F, Fs) && canPair(Ms, M));
assert.ok(!canPair(Fs, M) && !canPair(M, Fs) && !canPair(F, Ms) && !canPair(F, F));

// Tags: IoT treadmill and scale send JSON, machine tags hold an id. One machine tap = one set.
assert.deepEqual(parseTag('leg-press'), { kind: 'set', machine: 'leg-press' });
assert.deepEqual(parseTag('{"type":"machine","id":"smith"}'), { kind: 'set', machine: 'smith' });
assert.deepEqual(parseTag('{"type":"scale","kg":71.4}'), { kind: 'weight', kg: 71.4 });
assert.deepEqual(parseTag('{"type":"run","km":5.2,"min":30,"kcal":310}'), { kind: 'workout', type: 'run', km: 5.2, min: 30, kcal: 310 });
for (const bad of ['', 'toaster', '{"type":"scale","kg":-1}', '{"type":"run","min":0}', '{"type":"machine","id":"nope"}', '{oops']) assert.equal(parseTag(bad), null, bad);
assert.deepEqual(nextSet([], 'a', 'smith'), { kg: 20, reps: 10 });
assert.deepEqual(nextSet([{ memberId: 'a', machine: 'smith', kg: 40, reps: 8, ts: 2 }, { memberId: 'a', machine: 'smith', kg: 30, reps: 12, ts: 1 }], 'a', 'smith'), { kg: 40, reps: 8 });

// shifts: 2026-12-14 is a Monday (1). Night shift Mon 22 to 6 spills into Tuesday morning.
const night = { id: 'n', leaves: [], roster: [null, [22, 6], null, null, null, null, [9, 12]] };
assert.deepEqual(dutyHours(night, '2026-12-14'), [22, 23]);
assert.deepEqual(dutyHours(night, '2026-12-15'), [0, 1, 2, 3, 4, 5]);
assert.deepEqual(dutyHours(night, '2026-12-16'), []);
assert.deepEqual(dutyHours({ ...night, leaves: [{ status: 'approved', from: '2026-12-14', to: '2026-12-14' }] }, '2026-12-15'), []);
assert.deepEqual(dutyHours({ ...night, leaves: [{ status: 'pending', from: '2026-12-14', to: '2026-12-14' }] }, '2026-12-14'), [22, 23]);
const sl = slots([{ trainerId: 'n', date: '2026-12-19', time: '10:00', memberId: 'm1' }, { trainerId: 'n', date: '2026-12-19', time: '11:00', kind: 'block' }], night, '2026-12-19', new Date('2026-12-19T09:30'));
assert.deepEqual(sl.map((x) => x.state), ['past', 'booked', 'blocked']);

const s = seed(t);
for (const b of s.bookings) assert.ok(dutyHours(s.trainers.find((x) => x.id === b.trainerId), b.date).includes(+b.time.slice(0, 2)), 'seed booking inside shift');
assert.equal(new Set(s.bookings.map((b) => b.trainerId + b.date + b.time)).size, s.bookings.length, 'no double booking');
assert.ok(s.bookings.filter((b) => b.date >= t).length > 50);
assert.equal(s.members.length, 100);
assert.equal(s.trainers.length, 10);
assert.equal(s.members.filter((m) => m.gender === 'F').length, 50);
assert.equal(new Set(s.members.map((m) => m.name)).size, 100);
assert.ok(s.sets.length > 0 && s.posts.length > 100);
assert.ok(JSON.stringify(s).length < 3e6, 'seed must fit in localStorage');
console.log('ok', (JSON.stringify(s).length / 1e6).toFixed(2) + ' MB');
