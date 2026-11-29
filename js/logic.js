(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TCLogic = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAY_MS = 86400000;
  const AVG_MONTH_DAYS = 365.25 / 12;
  const PERIOD_TYPES = ['day', 'week', 'month', 'quarter3', 'year'];
  const PERIOD_LABELS = { day: 'Tag', week: 'Woche', month: 'Monat', quarter3: '3 Monate', year: 'Jahr' };

  function pad2(n) { return String(n).padStart(2, '0'); }
  function toISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function fromISO(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function todayISO() { return toISO(new Date()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function addMonthsDay1(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
  function daysBetween(a, b) {
    return (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS;
  }
  function lastDayOfMonth(y, m) { return new Date(y, m + 1, 0); }

  function fmtMonth(d) { return new Intl.DateTimeFormat('de-CH', { month: 'long' }).format(d); }
  function fmtMonthShort(d) { return new Intl.DateTimeFormat('de-CH', { month: 'short' }).format(d); }

  function isoWeek(d) {
    const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dow = (date.getDay() + 6) % 7;
    const thursday = addDays(date, 3 - dow);
    const year = thursday.getFullYear();
    const jan4 = new Date(year, 0, 4);
    const jan4dow = (jan4.getDay() + 6) % 7;
    const week1monday = addDays(jan4, -jan4dow);
    return { year, week: Math.round(daysBetween(week1monday, thursday) / 7) + 1 };
  }

  function fromISOWeek(year, week) {
    const jan4 = new Date(year, 0, 4);
    const dow = (jan4.getDay() + 6) % 7;
    return addDays(jan4, -dow + (week - 1) * 7);
  }

  function weekInputValue(iso) {
    const w = isoWeek(fromISO(iso));
    return w.year + '-W' + pad2(w.week);
  }

  function fromWeekInput(v) {
    const m = /^(\d{4})-W(\d{1,2})$/.exec(v || '');
    if (!m) return null;
    return toISO(fromISOWeek(Number(m[1]), Number(m[2])));
  }

  function monthInputValue(iso) { return iso.slice(0, 7); }
  function fromMonthInput(v) {
    const m = /^(\d{4})-(\d{2})$/.exec(v || '');
    if (!m) return null;
    return m[1] + '-' + m[2] + '-15';
  }

  function periodLabel(p) {
    const s = fromISO(p.start), e = fromISO(p.end);
    if (p.type === 'day') {
      return new Intl.DateTimeFormat('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(s);
    }
    if (p.type === 'week') {
      const w = isoWeek(s);
      const range = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()
        ? s.getDate() + '.–' + e.getDate() + '. ' + fmtMonth(s) + ' ' + s.getFullYear()
        : s.getDate() + '. ' + fmtMonthShort(s) + ' – ' + e.getDate() + '. ' + fmtMonthShort(e) + ' ' + e.getFullYear();
      return 'KW ' + w.week + ' · ' + range;
    }
    if (p.type === 'month') return fmtMonth(s) + ' ' + s.getFullYear();
    if (p.type === 'quarter3') {
      return s.getFullYear() === e.getFullYear()
        ? fmtMonth(s) + ' – ' + fmtMonth(e) + ' ' + s.getFullYear()
        : fmtMonthShort(s) + ' ' + s.getFullYear() + ' – ' + fmtMonthShort(e) + ' ' + e.getFullYear();
    }
    return String(s.getFullYear());
  }

  function periodOf(type, refISO) {
    const ref = fromISO(refISO);
    let start, end;
    if (type === 'day') {
      start = end = ref;
    } else if (type === 'week') {
      const dow = (ref.getDay() + 6) % 7;
      start = addDays(ref, -dow);
      end = addDays(start, 6);
    } else if (type === 'month') {
      start = new Date(ref.getFullYear(), ref.getMonth(), 1);
      end = lastDayOfMonth(ref.getFullYear(), ref.getMonth());
    } else if (type === 'quarter3') {
      const endMonth = new Date(ref.getFullYear(), ref.getMonth(), 1);
      const startMonth = new Date(ref.getFullYear(), ref.getMonth() - 2, 1);
      start = startMonth;
      end = lastDayOfMonth(endMonth.getFullYear(), endMonth.getMonth());
    } else {
      start = new Date(ref.getFullYear(), 0, 1);
      end = new Date(ref.getFullYear(), 11, 31);
    }
    const p = { type, ref: toISO(ref), start: toISO(start), end: toISO(end) };
    p.label = periodLabel(p);
    return p;
  }

  function shiftPeriod(p, dir) {
    const ref = fromISO(p.ref);
    let next;
    if (p.type === 'day') next = addDays(ref, dir);
    else if (p.type === 'week') next = addDays(ref, 7 * dir);
    else if (p.type === 'month') next = addMonthsDay1(ref, dir);
    else if (p.type === 'quarter3') next = addMonthsDay1(ref, 3 * dir);
    else next = new Date(ref.getFullYear() + dir, ref.getMonth(), 1);
    return periodOf(p.type, toISO(next));
  }

  function periodDays(p) { return daysBetween(fromISO(p.start), fromISO(p.end)) + 1; }

  function budgetForPeriod(monthlyBudget, p) {
    if (!monthlyBudget) return 0;
    if (p.type === 'month') return monthlyBudget;
    return monthlyBudget * periodDays(p) / AVG_MONTH_DAYS;
  }

  function toCHF(amount, currency, rates) {
    const r = rates && rates[currency];
    if (!r) return Number(amount) || 0;
    return (Number(amount) || 0) * r;
  }

  function expensesInPeriod(expenses, p) {
    return expenses.filter(e => e.date >= p.start && e.date <= p.end);
  }

  function sortExpenses(list, order) {
    const copy = list.slice();
    copy.sort((a, b) => {
      if (a.date !== b.date) return order === 'asc' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
      const ta = a.time || '', tb = b.time || '';
      if (ta !== tb) return order === 'asc' ? ta.localeCompare(tb) : tb.localeCompare(ta);
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    return copy;
  }

  function summarize(expenses, p, rates) {
    const list = expensesInPeriod(expenses, p);
    let total = 0;
    const byCategory = new Map();
    const byPayment = new Map();
    for (const e of list) {
      const chf = toCHF(e.amount, e.currency, rates);
      total += chf;
      const c = byCategory.get(e.categoryId) || { id: e.categoryId, total: 0, count: 0 };
      c.total += chf; c.count += 1; byCategory.set(e.categoryId, c);
      const pay = byPayment.get(e.paymentId) || { id: e.paymentId, total: 0, count: 0 };
      pay.total += chf; pay.count += 1; byPayment.set(e.paymentId, pay);
    }
    const days = periodDays(p);
    return {
      total, count: list.length, days,
      avgPerDay: days ? total / days : 0,
      byCategory: Array.from(byCategory.values()).sort((a, b) => b.total - a.total),
      byPayment: Array.from(byPayment.values()).sort((a, b) => b.total - a.total),
    };
  }

  function compareSummaries(a, b) {
    const cats = new Map();
    for (const c of a.byCategory) cats.set(c.id, { id: c.id, a: c.total, b: 0, countA: c.count, countB: 0 });
    for (const c of b.byCategory) {
      const row = cats.get(c.id) || { id: c.id, a: 0, b: 0, countA: 0, countB: 0 };
      row.b = c.total; row.countB = c.count; cats.set(c.id, row);
    }
    const rows = Array.from(cats.values()).map(r => ({ ...r, delta: r.b - r.a }));
    rows.sort((x, y) => (Math.abs(y.a) + Math.abs(y.b)) - (Math.abs(x.a) + Math.abs(x.b)));
    return { totalA: a.total, totalB: b.total, delta: b.total - a.total, countA: a.count, countB: b.count, categories: rows };
  }

  function invertRates(quotes) {
    const out = {};
    for (const k of Object.keys(quotes || {})) {
      const v = Number(quotes[k]);
      if (isFinite(v) && v > 0) out[k] = 1 / v;
    }
    return out;
  }

  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function monthKeyOf(iso) { return iso.slice(0, 7); }

  function recurringDueISO(rec, year, monthIndex) {
    if (!rec.active) return null;
    const day = Math.min(rec.dayOfMonth || 1, daysInMonth(year, monthIndex));
    return year + '-' + pad2(monthIndex + 1) + '-' + pad2(day);
  }

  function applyRecurring(state, today, makeId) {
    const now = fromISO(today);
    const key = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
    const created = [];
    for (const rec of state.recurring || []) {
      if (!rec.active) continue;
      if (rec.lastApplied === key) continue;
      const due = recurringDueISO(rec, now.getFullYear(), now.getMonth());
      if (!due || due > today) continue;
      created.push({
        id: makeId(), trackerId: rec.trackerId, date: due, time: rec.time || null,
        amount: rec.amount, currency: rec.currency, categoryId: rec.categoryId,
        place: rec.place || '', paymentId: rec.paymentId, note: rec.note || '',
        recurringId: rec.id, receiptIds: [], createdAt: Date.now(),
      });
      rec.lastApplied = key;
    }
    return created;
  }

  function bookRecurringNow(state, rec, today, makeId) {
    const key = monthKeyOf(today);
    const exists = (state.expenses || []).some(e => e.recurringId === rec.id && monthKeyOf(e.date) === key);
    if (exists) return null;
    const now = fromISO(today);
    const due = recurringDueISO(rec, now.getFullYear(), now.getMonth()) || today;
    const date = due > today ? today : due;
    const e = {
      id: makeId(), trackerId: rec.trackerId, date, time: rec.time || null,
      amount: rec.amount, currency: rec.currency, categoryId: rec.categoryId,
      place: rec.place || '', paymentId: rec.paymentId, note: rec.note || '',
      recurringId: rec.id, receiptIds: [], createdAt: Date.now(),
    };
    rec.lastApplied = key;
    return e;
  }

  const chfFmt = new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF' });
  const numFmt = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 });
  function fmtCHF(n) { return chfFmt.format(n || 0); }
  function fmtNum(n) { return numFmt.format(n || 0); }
  function fmtDate(iso) {
    const d = fromISO(iso);
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
  }
  function fmtWeekday(iso) {
    return new Intl.DateTimeFormat('de-CH', { weekday: 'short' }).format(fromISO(iso));
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(rows) {
    const header = ['Datum', 'Zeit', 'Betrag', 'Waehrung', 'Betrag CHF', 'Kategorie', 'Ort', 'Zahlungsart', 'Notiz', 'Tracker'];
    const lines = [header.map(csvCell).join(';')];
    for (const r of rows) lines.push(r.map(csvCell).join(';'));
    return lines.join('\n');
  }

  return {
    DAY_MS, PERIOD_TYPES, PERIOD_LABELS,
    pad2, toISO, fromISO, todayISO, addDays, daysBetween,
    isoWeek, fromISOWeek, weekInputValue, fromWeekInput, monthInputValue, fromMonthInput,
    periodOf, shiftPeriod, periodDays, periodLabel, budgetForPeriod,
    toCHF, expensesInPeriod, sortExpenses, summarize, compareSummaries,
    daysInMonth, monthKeyOf, recurringDueISO, applyRecurring, bookRecurringNow, invertRates,
    fmtCHF, fmtNum, fmtDate, fmtWeekday, toCSV, csvCell,
  };
});
