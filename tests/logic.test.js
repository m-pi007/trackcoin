'use strict';
const assert = require('node:assert');
const L = require('../js/logic.js');

const rates = { CHF: 1, EUR: 0.94, USD: 0.8 };

assert.strictEqual(L.toCHF(100, 'CHF', rates), 100);
assert.strictEqual(L.toCHF(100, 'EUR', rates), 94);
assert.strictEqual(L.toCHF(50, 'USD', rates), 40);
assert.strictEqual(L.toCHF(10, 'XXX', rates), 10);

let p = L.periodOf('month', '2025-06-14');
assert.strictEqual(p.start, '2025-06-01');
assert.strictEqual(p.end, '2025-06-30');
assert.strictEqual(p.label, 'Juni 2025');

p = L.periodOf('day', '2025-06-14');
assert.strictEqual(p.start, '2025-06-14');
assert.strictEqual(p.end, '2025-06-14');
assert.ok(p.label.includes('14. Juni 2025'), p.label);

p = L.periodOf('week', '2025-06-14');
assert.strictEqual(p.start, '2025-06-09');
assert.strictEqual(p.end, '2025-06-15');
assert.ok(p.label.startsWith('KW 24'), p.label);

p = L.periodOf('week', '2025-06-15');
assert.strictEqual(p.start, '2025-06-09');

p = L.periodOf('quarter3', '2025-06-10');
assert.strictEqual(p.start, '2025-04-01');
assert.strictEqual(p.end, '2025-06-30');
assert.strictEqual(p.label, 'April – Juni 2025');

p = L.periodOf('quarter3', '2025-01-10');
assert.strictEqual(p.start, '2024-11-01');
assert.strictEqual(p.end, '2025-01-31');

p = L.periodOf('year', '2025-06-14');
assert.strictEqual(p.start, '2025-01-01');
assert.strictEqual(p.end, '2025-12-31');
assert.strictEqual(p.label, '2025');

const m = L.periodOf('month', '2025-01-31');
const shifted = L.shiftPeriod(m, 1);
assert.strictEqual(shifted.start, '2025-02-01');
assert.strictEqual(shifted.end, '2025-02-28');

const dec = L.periodOf('month', '2025-12-10');
assert.strictEqual(L.shiftPeriod(dec, 1).label, 'Januar 2026');
assert.strictEqual(L.shiftPeriod(L.periodOf('year', '2025-05-05'), 1).label, '2026');
assert.strictEqual(L.shiftPeriod(L.periodOf('quarter3', '2025-06-01'), 1).label, 'Juli – September 2025');
assert.strictEqual(L.shiftPeriod(L.periodOf('week', '2025-06-11'), -1).start, '2025-06-02');
assert.strictEqual(L.shiftPeriod(L.periodOf('day', '2025-03-01'), -1).start, '2025-02-28');

assert.strictEqual(L.periodDays(L.periodOf('month', '2025-02-01')), 28);
assert.strictEqual(L.periodDays(L.periodOf('year', '2024-01-01')), 366);
assert.strictEqual(L.periodDays(L.periodOf('week', '2025-06-11')), 7);

assert.strictEqual(L.budgetForPeriod(3000, L.periodOf('month', '2025-02-01')), 3000);
const yearBudget = L.budgetForPeriod(3000, L.periodOf('year', '2025-01-01'));
assert.ok(Math.abs(yearBudget - 36000) < 100, String(yearBudget));

const expenses = [
  { id: '1', date: '2025-06-01', time: '10:00', amount: 100, currency: 'CHF', categoryId: 'a', paymentId: 'bar', createdAt: 1 },
  { id: '2', date: '2025-06-14', time: '09:00', amount: 100, currency: 'EUR', categoryId: 'a', paymentId: 'karte', createdAt: 2 },
  { id: '3', date: '2025-06-14', time: '20:00', amount: 50, currency: 'CHF', categoryId: 'b', paymentId: 'bar', createdAt: 3 },
  { id: '4', date: '2025-05-31', time: null, amount: 999, currency: 'CHF', categoryId: 'a', paymentId: 'bar', createdAt: 4 },
];
const sum = L.summarize(expenses, L.periodOf('month', '2025-06-15'), rates);
assert.strictEqual(sum.count, 3);
assert.ok(Math.abs(sum.total - (100 + 94 + 50)) < 1e-9, String(sum.total));
assert.strictEqual(sum.byCategory[0].id, 'a');
assert.ok(Math.abs(sum.byCategory[0].total - 194) < 1e-9);
assert.strictEqual(sum.byPayment.length, 2);
assert.strictEqual(L.expensesInPeriod(expenses, L.periodOf('day', '2025-06-14')).length, 2);

const sorted = L.sortExpenses(expenses, 'desc');
assert.deepStrictEqual(sorted.map(e => e.id), ['3', '2', '1', '4']);
const asc = L.sortExpenses(expenses, 'asc');
assert.deepStrictEqual(asc.map(e => e.id), ['4', '1', '2', '3']);

const cmp = L.compareSummaries(
  L.summarize(expenses, L.periodOf('month', '2025-06-15'), rates),
  L.summarize(expenses, L.periodOf('month', '2025-05-15'), rates)
);
assert.ok(Math.abs(cmp.totalA - 244) < 1e-9);
assert.strictEqual(cmp.totalB, 999);
assert.ok(Math.abs(cmp.delta - 755) < 1e-9);
assert.strictEqual(cmp.categories.find(r => r.id === 'a').b, 999);

assert.strictEqual(L.isoWeek(new Date(2025, 0, 1)).week, 1);
const w = L.isoWeek(new Date(2024, 11, 30));
assert.strictEqual(w.year, 2025);
assert.strictEqual(w.week, 1);
assert.strictEqual(L.weekInputValue('2025-06-09'), '2025-W24');
assert.strictEqual(L.fromWeekInput('2025-W24'), '2025-06-09');
assert.strictEqual(L.fromWeekInput('2024-W52'), L.toISO(L.fromISOWeek(2024, 52)));
assert.strictEqual(L.monthInputValue('2025-06-14'), '2025-06');
assert.strictEqual(L.fromMonthInput('2025-06'), '2025-06-15');

const chfStr = L.fmtCHF(1234.5);
assert.ok(/^CHF\s1[’']234\.50$/.test(chfStr), chfStr);
assert.strictEqual(L.fmtDate('2025-06-14'), '14.06.2025');
assert.strictEqual(L.fmtWeekday('2025-06-14'), 'Sa');

const csv = L.toCSV([['14.06.2025', '10:00', '6.80', 'CHF', '6.80', 'Essen "auswärts"', 'Bäckerei; Steiner', 'Twint', 'Kaffee', 'Demo']]);
const lines = csv.split('\n');
assert.strictEqual(lines[0], 'Datum;Zeit;Betrag;Waehrung;Betrag CHF;Kategorie;Ort;Zahlungsart;Notiz;Tracker');
assert.ok(lines[1].includes('"Essen ""auswärts"""'), lines[1]);
assert.ok(lines[1].includes('"Bäckerei; Steiner"'), lines[1]);

assert.strictEqual(L.daysInMonth(2025, 1), 28);
assert.strictEqual(L.daysInMonth(2024, 1), 29);
assert.strictEqual(L.daysInMonth(2025, 3), 30);

const rec = { id: 'r1', trackerId: 't1', amount: 100, currency: 'CHF', categoryId: 'c-wohnen', paymentId: 'p-bar', dayOfMonth: 31, active: true, lastApplied: null };
assert.strictEqual(L.recurringDueISO(rec, 2025, 1), '2025-02-28');
assert.strictEqual(L.recurringDueISO(rec, 2025, 3), '2025-04-30');
assert.strictEqual(L.recurringDueISO(rec, 2025, 5), '2025-06-30');
assert.strictEqual(L.recurringDueISO({ ...rec, dayOfMonth: 15 }, 2025, 5), '2025-06-15');
assert.strictEqual(L.recurringDueISO({ ...rec, active: false }, 2025, 5), null);

let n = 0;
const makeId = () => 'x' + (++n);
const st = { recurring: [{ ...rec, dayOfMonth: 20 }], expenses: [] };
const created = L.applyRecurring(st, '2025-06-26', makeId);
assert.strictEqual(created.length, 1);
assert.strictEqual(created[0].date, '2025-06-20');
assert.strictEqual(created[0].recurringId, 'r1');
assert.strictEqual(st.recurring[0].lastApplied, '2025-06');
assert.strictEqual(L.applyRecurring(st, '2025-06-26', makeId).length, 0);

const st31 = { recurring: [{ ...rec, dayOfMonth: 31 }], expenses: [] };
assert.strictEqual(L.applyRecurring(st31, '2025-06-26', makeId).length, 0);
const jun = L.applyRecurring(st31, '2025-06-30', makeId);
assert.strictEqual(jun.length, 1);
assert.strictEqual(jun[0].date, '2025-06-30');

const st2 = { recurring: [{ ...rec, dayOfMonth: 31 }], expenses: [] };
assert.strictEqual(L.applyRecurring(st2, '2025-02-20', makeId).length, 0);
const feb = L.applyRecurring(st2, '2025-02-28', makeId);
assert.strictEqual(feb.length, 1);
assert.strictEqual(feb[0].date, '2025-02-28');

const st3 = { recurring: [{ ...rec, dayOfMonth: 10 }], expenses: [] };
const b1 = L.bookRecurringNow(st3, st3.recurring[0], '2025-06-26', makeId);
assert.strictEqual(b1.date, '2025-06-10');
st3.expenses.push(b1);
assert.strictEqual(L.bookRecurringNow(st3, st3.recurring[0], '2025-06-26', makeId), null);
const st4 = { recurring: [{ ...rec, dayOfMonth: 28 }], expenses: [] };
const b2 = L.bookRecurringNow(st4, st4.recurring[0], '2025-06-26', makeId);
assert.strictEqual(b2.date, '2025-06-26');

const inv = L.invertRates({ EUR: 1.0638, USD: 0.8802, JPY: 187.5, CHF: 1 });
assert.ok(Math.abs(inv.EUR - 1 / 1.0638) < 1e-12);
assert.ok(Math.abs(inv.USD - 1 / 0.8802) < 1e-12);
assert.ok(Math.abs(inv.JPY - 1 / 187.5) < 1e-12);
assert.ok(Math.abs(inv.CHF - 1) < 1e-12);
assert.deepStrictEqual(L.invertRates({ X: 0, Y: 'egal', Z: -3 }), {});

console.log('Alle Logik-Tests bestanden ✔');
