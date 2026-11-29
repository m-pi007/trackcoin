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
      ratesNote: 'Werden automatisch aktualisiert (EZB-Referenzkurse); manuelle Anpassung jederzeit möglich.',
      ratesUpdatedAt: null,
      ratesSource: null,
      recurring: [
        { id: 'r-demo', trackerId: 't-demo', amount: 1450, currency: 'CHF', categoryId: 'c-wohnen', place: 'Vermieterin', paymentId: 'p-ueberweisung', note: 'Miete', dayOfMonth: 1, active: true, lastApplied: null, createdAt: Date.now() },
      ],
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

  function openReceiptsDB() {
    return new Promise((resolve, reject) => {
      if (typeof root.indexedDB === 'undefined') return reject(new Error('IndexedDB nicht verfügbar'));
      const req = root.indexedDB.open('tripcoin', 1);
      req.onupgradeneeded = () => { req.result.createObjectStore('receipts', { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const fr = new root.FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  function dataURLToBlob(dataUrl) {
    const [head, data] = dataUrl.split(',');
    const mime = /data:(.*?);/.exec(head)[1] || 'application/octet-stream';
    const bin = root.atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  const receipts = {
    async save(id, blob) {
      const db = await openReceiptsDB();
      const tx = db.transaction('receipts', 'readwrite');
      tx.objectStore('receipts').put({ id, blob });
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async get(id) {
      const db = await openReceiptsDB();
      const rec = await reqToPromise(db.transaction('receipts', 'readonly').objectStore('receipts').get(id));
      return rec ? rec.blob : null;
    },
    async delete(id) {
      const db = await openReceiptsDB();
      const tx = db.transaction('receipts', 'readwrite');
      tx.objectStore('receipts').delete(id);
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async exportAll() {
      const db = await openReceiptsDB();
      const all = await reqToPromise(db.transaction('receipts', 'readonly').objectStore('receipts').getAll());
      const out = [];
      for (const rec of all || []) {
        out.push({ id: rec.id, dataUrl: await blobToDataURL(rec.blob) });
      }
      return out;
    },
    dataURLToBlob,
  };

  function load() {
    try {
      const raw = root.localStorage ? root.localStorage.getItem(KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValid(parsed)) {
          if (!parsed.trackers.some(t => t.id === parsed.activeTrackerId)) parsed.activeTrackerId = parsed.trackers[0] && parsed.trackers[0].id;
          if (!Array.isArray(parsed.recurring)) parsed.recurring = [];
          if (parsed.ratesUpdatedAt === undefined) parsed.ratesUpdatedAt = null;
          if (!parsed.ratesSource) parsed.ratesSource = null;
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

  const api = { KEY, uid, seed, load, save, reset, isValid, receipts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TCStore = api;
})(typeof self !== 'undefined' ? self : globalThis);
