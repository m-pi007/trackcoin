(function (root) {
  'use strict';
  const L = root.TCLogic || (typeof module !== 'undefined' ? require('./logic.js') : null);

  const KEY = 'tripcoin.v1';

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function seed() {
    const today = L.todayISO();
    const yesterday = L.toISO(L.addDays(L.fromISO(today), -1));
    const d3 = L.toISO(L.addDays(L.fromISO(today), -3));
    const d6 = L.toISO(L.addDays(L.fromISO(today), -6));
    return {
      version: 1,
      activeTrackerId: 't-demo',
      trackers: [
        { id: 't-demo', name: 'Allgemeine Ausgaben', budgetCHF: 3000, color: '#6366f1', createdAt: Date.now() },
      ],
      categories: [
        { id: 'c-lebensmittel', name: 'Lebensmittel', emoji: '🛒', color: '#22c55e', custom: false },
        { id: 'c-essen', name: 'Essen & Trinken', emoji: '🍽️', color: '#14b8a6', custom: false },
        { id: 'c-wohnen', name: 'Wohnen', emoji: '🏠', color: '#3b82f6', custom: false },
        { id: 'c-transport', name: 'Transport', emoji: '🚆', color: '#f59e0b', custom: false },
        { id: 'c-freizeit', name: 'Freizeit', emoji: '🎬', color: '#a855f7', custom: false },
        { id: 'c-gesundheit', name: 'Gesundheit', emoji: '💊', color: '#ef4444', custom: false },
        { id: 'c-kleidung', name: 'Kleidung', emoji: '👕', color: '#ec4899', custom: false },
        { id: 'c-technik', name: 'Technik', emoji: '💻', color: '#64748b', custom: false },
        { id: 'c-sonstiges', name: 'Sonstiges', emoji: '📦', color: '#94a3b8', custom: false },
      ],
      paymentMethods: [
        { id: 'p-bar', name: 'Bar', emoji: '💵', color: '#eab308', custom: false },
        { id: 'p-debit', name: 'Debitkarte', emoji: '🏧', color: '#0ea5e9', custom: false },
        { id: 'p-kredit', name: 'Kreditkarte', emoji: '💳', color: '#8b5cf6', custom: false },
        { id: 'p-twint', name: 'Twint', emoji: '📱', color: '#000000', custom: false },
        { id: 'p-ueberweisung', name: 'Überweisung', emoji: '🏦', color: '#10b981', custom: false },
        { id: 'p-andere', name: 'Andere', emoji: '❔', color: '#9ca3af', custom: false },
      ],
      rates: {
        CHF: 1,
        EUR: 0.94,
        USD: 0.80,
        GBP: 1.07,
        JPY: 0.0054,
      },
      ratesNote: 'Schätzwerte – bitte regelmässig in der Verwaltung aktualisieren.',
      expenses: [
        { id: uid(), trackerId: 't-demo', date: today, time: '08:15', amount: 6.8, currency: 'CHF', categoryId: 'c-essen', place: 'Bäckerei Steiner', paymentId: 'p-twint', note: 'Kaffee & Gipfeli', createdAt: Date.now() - 4000 },
        { id: uid(), trackerId: 't-demo', date: yesterday, time: '18:40', amount: 54.9, currency: 'CHF', categoryId: 'c-lebensmittel', place: 'Coop', paymentId: 'p-debit', note: 'Wocheneinkauf', createdAt: Date.now() - 3000 },
        { id: uid(), trackerId: 't-demo', date: d3, time: '12:10', amount: 45.0, currency: 'EUR', categoryId: 'c-technik', place: 'Amazon.de', paymentId: 'p-kredit', note: 'USB-Hub', createdAt: Date.now() - 2000 },
        { id: uid(), trackerId: 't-demo', date: d6, time: '07:55', amount: 8.6, currency: 'CHF', categoryId: 'c-transport', place: 'SBB', paymentId: 'p-debit', note: 'Zugfahrt', createdAt: Date.now() - 1000 },
      ],
    };
  }

  function isValid(s) {
    return s && Array.isArray(s.trackers) && Array.isArray(s.expenses) &&
      Array.isArray(s.categories) && Array.isArray(s.paymentMethods) && s.rates && typeof s.rates === 'object';
  }

  function load() {
    try {
      const raw = root.localStorage ? root.localStorage.getItem(KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValid(parsed)) {
          if (!parsed.trackers.some(t => t.id === parsed.activeTrackerId)) parsed.activeTrackerId = parsed.trackers[0] && parsed.trackers[0].id;
          return parsed;
        }
      }
    } catch (err) { /* fallback to seed */ }
    const s = seed();
    save(s);
    return s;
  }

  function save(state) {
    try {
      if (root.localStorage) root.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) { /* storage unavailable */ }
  }

  function reset() {
    try { if (root.localStorage) root.localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    return load();
  }

  const api = { KEY, uid, seed, load, save, reset, isValid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TCStore = api;
})(typeof self !== 'undefined' ? self : globalThis);
