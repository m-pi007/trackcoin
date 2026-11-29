'use strict';
const assert = require('node:assert');

const storage = new Map();
global.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

function makeEl(tag) {
  const node = {
    tag, children: [], attrs: {}, listeners: {}, style: {},
    className: '', _text: '', value: '', files: [], _html: '',
    set textContent(v) { this._text = String(v); this.children = []; },
    get textContent() { return this._text; },
    set innerHTML(v) { this._html = String(v); this.children = []; },
    get innerHTML() { return this._html; },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    remove() {},
    click() { (this.listeners.click || []).forEach(f => f.call(this, { target: this })); },
    focus() {},
    querySelector() { return makeEl('div'); },
    querySelectorAll() { return []; },
  };
  return node;
}

const byId = {
  '#tracker-select': makeEl('select'),
  '#btn-new-tracker': makeEl('button'),
  '#sidebar': makeEl('aside'),
  '#main': makeEl('main'),
};

global.document = {
  readyState: 'complete',
  createElement: (t) => makeEl(t),
  createTextNode: (t) => ({ text: String(t) }),
  querySelector: (s) => byId[s] || null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  body: makeEl('body'),
};
global.window = global;
global.self = global;
global.scrollTo = () => {};
global.confirm = () => true;

global.fetch = async () => { throw new Error('offline im Test'); };

global.TCLogic = require('../js/logic.js');
global.TCStore = require('../js/store.js');
require('../js/app.js');

async function main() {

function textOf(node) {
  if (!node) return '';
  let s = node._text || node.text || '';
  for (const c of node.children || []) s += textOf(c);
  return s;
}
function findAll(node, pred, out) {
  out = out || [];
  if (!node) return out;
  if (pred(node)) out.push(node);
  for (const c of node.children || []) findAll(c, pred, out);
  return out;
}
function clickByText(root, text) {
  const btns = findAll(root, n => n.listeners && (n.listeners.click || []).length && textOf(n).includes(text));
  assert.ok(btns.length > 0, 'kein klickbares Element mit Text: ' + text);
  btns[0].click();
}

const main = byId['#main'];
const sidebar = byId['#sidebar'];
const trackerSelect = byId['#tracker-select'];

assert.ok(main.children.length > 0, 'Übersicht wurde gerendert');
assert.ok(sidebar.children.length > 0, 'Sidebar wurde gerendert');
assert.strictEqual(trackerSelect.children.length, 1, 'ein Tracker im Select');
assert.ok(textOf(main).includes('Ausgabe erfassen'));
assert.ok(textOf(main).includes('Juni 2025') || /\d{4}/.test(textOf(main)), 'Monatslabel sichtbar');
assert.ok(textOf(main).includes('Bäckerei Steiner'), 'Demo-Ausgabe in Liste');
assert.ok(textOf(main).includes('CHF'), 'CHF-Beträge sichtbar');

clickByText(sidebar, 'Vergleich');
assert.ok(textOf(main).includes('Differenz'), 'Vergleich rendert Differenz');

clickByText(sidebar, 'Verwaltung');
const manageText = textOf(main);
assert.ok(manageText.includes('Wechselkurse'), 'Kurse sichtbar');
assert.ok(manageText.includes('Kategorien'), 'Kategorien sichtbar');
assert.ok(manageText.includes('Zahlungsarten'), 'Zahlungsarten sichtbar');
assert.ok(manageText.includes('JSON exportieren'), 'Export sichtbar');

clickByText(sidebar, 'Übersicht');
clickByText(main, 'Woche');
assert.ok(textOf(main).includes('KW'), 'Wochenansicht aktiv');
clickByText(main, 'Jahr');
const curYear = String(new Date().getFullYear());
assert.ok(textOf(main).includes(curYear), 'Jahresansicht aktiv (' + curYear + ')');
clickByText(main, 'Monat');

const seeded = JSON.parse(storage.get('tripcoin.v1'));
assert.ok(seeded.recurring.length === 1, 'Seed mit wiederkehrender Ausgabe');
assert.ok(seeded.expenses.some(e => e.recurringId === 'r-demo'), 'Wiederkehrende Miete wurde beim Start automatisch gebucht');

const before = seeded.expenses.length;
const form = findAll(main, n => n.tag === 'form')[0];
assert.ok(form, 'Formular vorhanden');
const inputs = findAll(form, n => n.tag === 'input' || n.tag === 'select');
const amount = inputs.find(n => n.attrs.type === 'number');
const date = inputs.find(n => n.attrs.type === 'date');
amount.value = '12.50';
date.value = '2025-06-10';
await Promise.all((form.listeners.submit || []).map(f => f.call(form, { preventDefault() {} })));
const after = JSON.parse(storage.get('tripcoin.v1')).expenses.length;
assert.strictEqual(after, before + 1, 'Ausgabe wurde gespeichert');
const saved = JSON.parse(storage.get('tripcoin.v1')).expenses.find(e => e.amount === 12.5);
assert.strictEqual(saved.currency, 'CHF');
assert.strictEqual(saved.date, '2025-06-10');
assert.ok(Array.isArray(saved.receiptIds), 'receiptIds gesetzt');

const rows = findAll(byId['#main'], n => n.className === 'expense-row');
assert.ok(rows.length > 0, 'Ausgabenliste gerendert');
rows[0].click();
assert.ok(textOf(byId['#main']).includes('bearbeiten'), 'Bearbeiten-Modus nach Klick');

await new Promise(r => setImmediate(r));
const afterOffline = JSON.parse(storage.get('tripcoin.v1'));
assert.strictEqual(afterOffline.rates.CHF, 1, 'Offline: CHF bleibt 1');
assert.ok(afterOffline.rates.EUR > 0, 'Offline: gespeicherte Kurse bleiben aktiv');

console.log('UI-Smoke-Test bestanden ✔ (Übersicht, Vergleich, Verwaltung, Erfassen, Bearbeiten, Recurring, Offline-Kurse)');
}

main().catch(err => { console.error(err); process.exit(1); });
