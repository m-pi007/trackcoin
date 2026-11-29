(function () {
  'use strict';
  const L = window.TCLogic;
  const S = window.TCStore;

  let state = S.load();
  const ui = {
    view: 'overview',
    periodType: 'month',
    ref: L.todayISO(),
    filters: { category: 'all', payment: 'all', q: '' },
    sort: 'desc',
    formOpen: true,
    editing: null,
    cmp: {
      a: { type: 'month', ref: L.todayISO() },
      b: { type: 'month', ref: L.toISO(L.addDays(L.fromISO(L.todayISO()), -31)) },
    },
    ratesMsg: '',
  };

  async function refreshRates(silent) {
    if (silent && state.ratesUpdatedAt === L.todayISO()) return { ok: true, skipped: true };
    if (typeof fetch !== 'function') {
      ui.ratesMsg = 'Offline – gespeicherte Kurse werden verwendet.';
      return { ok: false };
    }
    const symbols = Object.keys(state.rates).filter(c => c !== 'CHF').join(',');
    const urls = [
      'https://api.frankfurter.dev/v1/latest?base=CHF&symbols=' + encodeURIComponent(symbols),
      'https://open.er-api.com/v6/latest/CHF',
    ];
    for (const url of urls) {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
        const res = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
        if (timer) clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        const fetched = L.invertRates(data.rates || {});
        if (!Object.keys(fetched).length) continue;
        let changed = 0;
        for (const cur of Object.keys(fetched)) {
          if (state.rates[cur] === undefined) continue;
          if (Math.abs((state.rates[cur] || 0) - fetched[cur]) > 1e-12) changed++;
          state.rates[cur] = fetched[cur];
        }
        state.ratesUpdatedAt = data.date || L.todayISO();
        state.ratesSource = 'EZB-Referenzkurse via api.frankfurter.dev';
        save();
        ui.ratesMsg = 'Kurse aktualisiert (Stand ' + state.ratesUpdatedAt + ') – ' + changed + ' Kurs(e) neu, alle Beträge werden in CHF neu umgerechnet.';
        return { ok: true, changed };
      } catch (e) { /* nächste Quelle versuchen */ }
    }
    ui.ratesMsg = 'Kurs-Abruf fehlgeschlagen (offline?) – gespeicherte Kurse bleiben aktiv.';
    return { ok: false };
  }

  let formReceipts = [];
  let removedReceipts = [];

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.startsWith('on') && typeof attrs[k] === 'function') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
      }
    }
    for (const c of [].concat(children || [])) {
      if (c == null) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  function save() { S.save(state); }
  function activeTracker() {
    return state.trackers.find(t => t.id === state.activeTrackerId) || state.trackers[0];
  }
  function trackerExpenses(tid) { return state.expenses.filter(e => e.trackerId === tid); }
  function categoryById(id) {
    return state.categories.find(c => c.id === id) || { id, name: 'Unbekannt', emoji: '❔', color: '#9ca3af' };
  }
  function paymentById(id) {
    return state.paymentMethods.find(p => p.id === id) || { id, name: 'Unbekannt', emoji: '❔', color: '#9ca3af' };
  }
  function currentPeriod() { return L.periodOf(ui.periodType, ui.ref); }
  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function chip(item, fallbackColor) {
    return el('span', { class: 'chip' }, [
      el('span', { class: 'dot', style: 'background:' + (item.color || fallbackColor || '#9ca3af') }),
      (item.emoji ? item.emoji + ' ' : '') + item.name,
    ]);
  }

  function renderAll() {
    renderTrackerSelect();
    renderSidebar();
    renderMain();
  }

  function renderTrackerSelect() {
    const sel = $('#tracker-select');
    sel.innerHTML = '';
    for (const t of state.trackers) {
      sel.appendChild(el('option', { value: t.id, selected: t.id === state.activeTrackerId ? 'selected' : null }, t.name));
    }
  }

  function renderSidebar() {
    const sb = $('#sidebar');
    sb.innerHTML = '';
    const nav = [
      { view: 'overview', icon: '📊', label: 'Übersicht' },
      { view: 'compare', icon: '⚖️', label: 'Vergleich' },
      { view: 'manage', icon: '⚙️', label: 'Verwaltung' },
    ];
    for (const n of nav) {
      sb.appendChild(el('button', {
        class: 'nav-btn' + (ui.view === n.view ? ' active' : ''),
        type: 'button',
        onclick: () => { ui.view = n.view; renderAll(); },
      }, [el('span', { text: n.icon }), el('span', { text: n.label })]));
    }
    sb.appendChild(el('div', { class: 'nav-section', text: 'Tracker' }));
    const monthP = L.periodOf('month', L.todayISO());
    for (const t of state.trackers) {
      const spent = L.summarize(trackerExpenses(t.id), monthP, state.rates).total;
      const remaining = (t.budgetCHF || 0) - spent;
      const item = el('button', {
        class: 'tracker-item' + (t.id === state.activeTrackerId ? ' active' : ''),
        type: 'button',
        onclick: () => { state.activeTrackerId = t.id; save(); renderAll(); },
      }, [
        el('div', { class: 't-name' }, [
          el('span', { class: 'dot', style: 'background:' + (t.color || '#6366f1') }),
          t.name,
        ]),
        el('div', { class: 't-stats' }, [
          L.fmtCHF(spent) + ' / ' + L.fmtCHF(t.budgetCHF || 0) + ' diesen Monat · ',
          el('span', { class: remaining < 0 ? 'neg' : 'pos', text: (remaining < 0 ? '' : 'noch ') + L.fmtCHF(remaining) }),
        ]),
      ]);
      sb.appendChild(item);
    }
    sb.appendChild(el('button', {
      class: 'btn btn-ghost btn-sm', type: 'button',
      onclick: () => { ui.view = 'manage'; renderAll(); const i = $('#new-tracker-name'); if (i) i.focus(); },
    }, '＋ Tracker hinzufügen'));
  }

  function renderMain() {
    const main = $('#main');
    main.innerHTML = '';
    if (ui.view === 'overview') renderOverview(main);
    else if (ui.view === 'compare') renderCompare(main);
    else renderManage(main);
  }

  function renderOverview(main) {
    const t = activeTracker();
    main.appendChild(renderExpenseForm(t));
    main.appendChild(renderPeriodPanel(t));
  }

  function renderReceiptPreviews(box) {
    box.innerHTML = '';
    for (const r of formReceipts) {
      const img = el('img', { src: r.url, alt: 'Beleg', style: 'width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line);' });
      const rm = el('button', {
        class: 'btn btn-danger btn-sm', type: 'button', text: '✕', style: 'margin-left:2px;',
        onclick: () => {
          formReceipts = formReceipts.filter(x => x.id !== r.id);
          if (r.existing) removedReceipts.push(r.id);
          if (r.url && r.url.startsWith('blob:')) URL.revokeObjectURL(r.url);
          renderReceiptPreviews(box);
        },
      });
      box.appendChild(el('span', { style: 'display:inline-flex;align-items:center;' }, [img, rm]));
    }
  }

  function renderExpenseForm(t) {
    const editing = ui.editing ? state.expenses.find(e => e.id === ui.editing) : null;
    formReceipts = [];
    removedReceipts = [];
    const panel = el('section', { class: 'panel' });
    const head = el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;' }, [
      el('h2', { text: editing ? '✏️ Ausgabe bearbeiten' : '➕ Ausgabe erfassen' }),
      el('button', {
        class: 'btn btn-ghost btn-sm', type: 'button',
        onclick: () => { ui.formOpen = !ui.formOpen; if (!ui.formOpen) ui.editing = null; renderAll(); },
        text: ui.formOpen ? 'Zuklappen' : 'Aufklappen',
      }),
    ]);
    panel.appendChild(head);
    if (!ui.formOpen) return panel;

    const form = el('form', { id: 'expense-form' });
    const grid = el('div', { class: 'form-grid' });

    const amount = el('input', { type: 'number', step: '0.01', min: '0.01', required: 'required', value: editing ? String(editing.amount) : '', placeholder: '0.00' });
    const currency = el('select', {});
    for (const code of Object.keys(state.rates)) {
      currency.appendChild(el('option', { value: code, selected: editing && editing.currency === code ? 'selected' : (code === 'CHF' && !editing ? 'selected' : null) }, code));
    }
    currency.value = editing ? editing.currency : 'CHF';
    const date = el('input', { type: 'date', required: 'required', value: editing ? editing.date : L.todayISO() });
    const time = el('input', { type: 'time', value: editing && editing.time ? editing.time : '' });
    const cat = el('select', { required: 'required' });
    for (const c of state.categories) {
      cat.appendChild(el('option', { value: c.id, selected: editing && editing.categoryId === c.id ? 'selected' : null }, (c.emoji ? c.emoji + ' ' : '') + c.name));
    }
    cat.value = editing ? editing.categoryId : (state.categories[0] && state.categories[0].id);
    const place = el('input', { type: 'text', placeholder: 'z. B. Coop, SBB, Amazon', value: editing ? editing.place : '' });
    const pay = el('select', { required: 'required' });
    for (const p of state.paymentMethods) {
      pay.appendChild(el('option', { value: p.id, selected: editing && editing.paymentId === p.id ? 'selected' : null }, (p.emoji ? p.emoji + ' ' : '') + p.name));
    }
    pay.value = editing ? editing.paymentId : (state.paymentMethods[0] && state.paymentMethods[0].id);
    const note = el('input', { type: 'text', placeholder: 'optional', value: editing ? editing.note : '' });
    const fileInput = el('input', { type: 'file', accept: 'image/*', multiple: 'multiple', capture: 'environment' });
    const previewBox = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;' });
    fileInput.addEventListener('change', () => {
      for (const f of fileInput.files || []) {
        formReceipts.push({ id: S.uid(), blob: f, existing: false, url: URL.createObjectURL(f) });
      }
      fileInput.value = '';
      renderReceiptPreviews(previewBox);
    });

    grid.appendChild(el('label', {}, ['Betrag', amount]));
    grid.appendChild(el('label', {}, ['Währung', currency]));
    grid.appendChild(el('label', {}, ['Datum', date]));
    grid.appendChild(el('label', {}, ['Zeit (optional)', time]));
    grid.appendChild(el('label', {}, ['Kategorie', cat]));
    grid.appendChild(el('label', {}, ['Ort / Geschäft', place]));
    grid.appendChild(el('label', {}, ['Zahlungsart', pay]));
    grid.appendChild(el('label', { class: 'wide' }, ['Notiz', note]));
    grid.appendChild(el('label', { class: 'wide' }, ['Belege / Fotos (werden lokal im Browser gespeichert)', fileInput, previewBox]));
    form.appendChild(grid);

    const actions = el('div', { class: 'form-actions' });
    actions.appendChild(el('button', { class: 'btn btn-primary', type: 'submit', text: editing ? 'Änderungen speichern' : 'Ausgabe speichern' }));
    if (editing) {
      actions.appendChild(el('button', {
        class: 'btn btn-danger', type: 'button', text: 'Löschen',
        onclick: () => {
          if (!window.confirm('Diese Ausgabe wirklich löschen?')) return;
          state.expenses = state.expenses.filter(e => e.id !== editing.id);
          ui.editing = null; save(); renderAll();
        },
      }));
      actions.appendChild(el('button', {
        class: 'btn', type: 'button', text: 'Abbrechen',
        onclick: () => { ui.editing = null; renderAll(); },
      }));
    }
    form.appendChild(actions);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const amt = parseFloat(amount.value);
      if (!isFinite(amt) || amt <= 0) { amount.focus(); return; }
      const data = {
        date: date.value,
        time: time.value || null,
        amount: amt,
        currency: currency.value,
        categoryId: cat.value,
        place: place.value.trim(),
        paymentId: pay.value,
        note: note.value.trim(),
        receiptIds: [],
      };
      try {
        for (const r of formReceipts) {
          if (!r.existing) await S.receipts.save(r.id, r.blob);
        }
        data.receiptIds = formReceipts.map(r => r.id);
        for (const rid of removedReceipts) {
          try { await S.receipts.delete(rid); } catch (e) { /* ignorieren */ }
        }
      } catch (err) { /* Fotos konnten nicht gespeichert werden */ }
      if (editing) {
        Object.assign(editing, data);
      } else {
        state.expenses.push(Object.assign({ id: S.uid(), trackerId: t.id, createdAt: Date.now() }, data));
      }
      ui.editing = null;
      save();
      renderAll();
    });

    if (editing && editing.receiptIds && editing.receiptIds.length) {
      (async () => {
        for (const rid of editing.receiptIds) {
          try {
            const blob = await S.receipts.get(rid);
            if (blob) formReceipts.push({ id: rid, blob, existing: true, url: URL.createObjectURL(blob) });
          } catch (err) { /* IDB nicht verfügbar */ }
        }
        renderReceiptPreviews(previewBox);
      })();
    }

    panel.appendChild(form);
    return panel;
  }

  function renderPeriodPanel(t) {
    const p = currentPeriod();
    const all = trackerExpenses(t.id);
    const sum = L.summarize(all, p, state.rates);
    const budget = L.budgetForPeriod(t.budgetCHF || 0, p);
    const remaining = budget - sum.total;

    const panel = el('section', { class: 'panel' });

    const tabs = el('div', { class: 'period-tabs' });
    for (const type of L.PERIOD_TYPES) {
      tabs.appendChild(el('button', {
        type: 'button', class: ui.periodType === type ? 'active' : '',
        text: L.PERIOD_LABELS[type],
        onclick: () => { ui.periodType = type; renderAll(); },
      }));
    }
    const nav = el('div', { class: 'period-nav' }, [
      el('button', { class: 'btn btn-sm', type: 'button', text: '‹', title: 'Zurück', onclick: () => { const n = L.shiftPeriod(p, -1); ui.ref = n.ref; renderAll(); } }),
      el('span', { class: 'period-label', text: p.label }),
      el('button', { class: 'btn btn-sm', type: 'button', text: '›', title: 'Weiter', onclick: () => { const n = L.shiftPeriod(p, 1); ui.ref = n.ref; renderAll(); } }),
      el('button', { class: 'btn btn-sm btn-ghost', type: 'button', text: 'Heute', onclick: () => { ui.ref = L.todayISO(); renderAll(); } }),
    ]);
    panel.appendChild(el('div', { class: 'period-bar', style: 'justify-content:space-between;' }, [tabs, nav]));

    const cards = el('div', { class: 'cards', style: 'margin-top:14px;' }, [
      card('Gesamt ausgegeben', L.fmtCHF(sum.total), sum.count + ' Ausgaben'),
      card('Ø pro Tag', L.fmtCHF(sum.avgPerDay), p.days + ' Tage im Zeitraum'),
      card('Budget Zeitraum', L.fmtCHF(budget), t.budgetCHF ? 'monatlich: ' + L.fmtCHF(t.budgetCHF) : 'kein Budget gesetzt'),
      card('Verbleibend', L.fmtCHF(remaining), remaining < 0 ? 'Budget überschritten' : 'noch verfügbar', remaining < 0 ? 'neg' : 'pos'),
    ]);
    panel.appendChild(cards);

    if (sum.byCategory.length) {
      panel.appendChild(el('h3', { text: 'Nach Kategorie' }));
      const max = sum.byCategory[0].total || 1;
      for (const c of sum.byCategory) {
        const cat = categoryById(c.id);
        panel.appendChild(el('div', { class: 'bar-row' }, [
          el('div', { class: 'bar-name' }, [el('span', { class: 'dot', style: 'background:' + cat.color }), cat.emoji + ' ' + cat.name]),
          el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: 'width:' + Math.max(2, (c.total / max) * 100) + '%;background:' + cat.color })),
          el('div', { class: 'bar-amount', text: L.fmtCHF(c.total) + ' · ' + Math.round((c.total / sum.total) * 100) + '%' }),
        ]));
      }
    }
    if (sum.byPayment.length) {
      panel.appendChild(el('h3', { text: 'Nach Zahlungsart' }));
      const wrap = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' });
      for (const pm of sum.byPayment) {
        const pDef = paymentById(pm.id);
        const c = chip(pDef);
        c.appendChild(document.createTextNode(' ' + L.fmtCHF(pm.total)));
        wrap.appendChild(c);
      }
      panel.appendChild(wrap);
    }

    panel.appendChild(renderExpenseList(all, p));
    return panel;
  }

  function card(label, value, sub, cls) {
    return el('div', { class: 'card' }, [
      el('div', { class: 'c-label', text: label }),
      el('div', { class: 'c-value' + (cls ? ' ' + cls : ''), text: value }),
      el('div', { class: 'c-sub', text: sub || '' }),
    ]);
  }

  function renderExpenseList(all, p) {
    const wrap = el('div', {});
    wrap.appendChild(el('h3', { text: 'Ausgaben im Zeitraum' }));

    const f = ui.filters;
    const filters = el('div', { class: 'filters', style: 'margin-bottom:10px;' });
    const catSel = el('select', { onchange: (e) => { f.category = e.target.value; renderListOnly(); } });
    catSel.appendChild(el('option', { value: 'all' }, 'Alle Kategorien'));
    for (const c of state.categories) catSel.appendChild(el('option', { value: c.id, selected: f.category === c.id ? 'selected' : null }, c.name));
    const paySel = el('select', { onchange: (e) => { f.payment = e.target.value; renderListOnly(); } });
    paySel.appendChild(el('option', { value: 'all' }, 'Alle Zahlungsarten'));
    for (const pm of state.paymentMethods) paySel.appendChild(el('option', { value: pm.id, selected: f.payment === pm.id ? 'selected' : null }, pm.name));
    const q = el('input', {
      type: 'search', placeholder: 'Suche nach Ort / Notiz …', value: f.q,
      oninput: (e) => { f.q = e.target.value; renderListOnly(); },
    });
    const sortSel = el('select', { onchange: (e) => { ui.sort = e.target.value; renderListOnly(); } }, [
      el('option', { value: 'desc', selected: ui.sort === 'desc' ? 'selected' : null }, 'Neueste zuerst'),
      el('option', { value: 'asc', selected: ui.sort === 'asc' ? 'selected' : null }, 'Älteste zuerst'),
    ]);
    filters.appendChild(catSel); filters.appendChild(paySel); filters.appendChild(q); filters.appendChild(sortSel);
    wrap.appendChild(filters);

    const listBox = el('div', { id: 'expense-list-box' });
    wrap.appendChild(listBox);

    function renderListOnly() {
      const inP = L.expensesInPeriod(all, p).filter(e => {
        if (f.category !== 'all' && e.categoryId !== f.category) return false;
        if (f.payment !== 'all' && e.paymentId !== f.payment) return false;
        if (f.q) {
          const hay = (e.place + ' ' + e.note + ' ' + categoryById(e.categoryId).name).toLowerCase();
          if (!hay.includes(f.q.toLowerCase())) return false;
        }
        return true;
      });
      const sorted = L.sortExpenses(inP, ui.sort);
      listBox.innerHTML = '';
      if (!sorted.length) {
        listBox.appendChild(el('div', { class: 'empty', text: 'Keine Ausgaben in diesem Zeitraum.' }));
        return;
      }
      const ul = el('ul', { class: 'expense-list' });
      for (const e of sorted) {
        const cat = categoryById(e.categoryId);
        const pm = paymentById(e.paymentId);
        const chf = L.toCHF(e.amount, e.currency, state.rates);
        const row = el('li', {
          class: 'expense-row',
          onclick: () => { ui.editing = e.id; ui.formOpen = true; renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
        }, [
          el('div', { class: 'e-date' }, [
            el('b', { text: L.fmtDate(e.date) }),
            document.createTextNode(' ' + L.fmtWeekday(e.date) + (e.time ? ' · ' + e.time : '')),
          ]),
          el('div', { class: 'e-main' }, [
            el('div', { class: 'e-place', text: e.place || '—' }),
            el('div', { class: 'e-meta' }, [
              chip(cat), chip(pm),
              e.recurringId ? el('span', { text: '🔁 wiederkehrend' }) : null,
              (e.receiptIds && e.receiptIds.length) ? el('span', { text: '📎 ' + e.receiptIds.length }) : null,
              e.note ? el('span', { text: '📝 ' + e.note }) : null,
            ]),
          ]),
          el('div', { class: 'e-amount' }, [
            el('b', { text: L.fmtCHF(chf) }),
            e.currency !== 'CHF' ? el('span', { class: 'orig', text: L.fmtNum(e.amount) + ' ' + e.currency }) : null,
          ]),
        ]);
        ul.appendChild(row);
      }
      listBox.appendChild(ul);
    }
    renderListOnly();
    return wrap;
  }

  function refInputFor(side) {
    const cfg = ui.cmp[side];
    const wrap = el('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;' });
    const typeSel = el('select', { onchange: (e) => { cfg.type = e.target.value; renderAll(); } });
    for (const type of L.PERIOD_TYPES) {
      typeSel.appendChild(el('option', { value: type, selected: cfg.type === type ? 'selected' : null }, L.PERIOD_LABELS[type]));
    }
    wrap.appendChild(typeSel);
    let input;
    if (cfg.type === 'day') {
      input = el('input', { type: 'date', value: cfg.ref });
      input.addEventListener('change', () => { if (input.value) { cfg.ref = input.value; renderAll(); } });
    } else if (cfg.type === 'week') {
      input = el('input', { type: 'week', value: L.weekInputValue(cfg.ref) });
      input.addEventListener('change', () => { const v = L.fromWeekInput(input.value); if (v) { cfg.ref = v; renderAll(); } });
    } else {
      input = el('input', { type: 'month', value: L.monthInputValue(cfg.ref) });
      input.addEventListener('change', () => { const v = L.fromMonthInput(input.value); if (v) { cfg.ref = v; renderAll(); } });
    }
    wrap.appendChild(input);
    return wrap;
  }

  function compareSide(title, side, sum, p) {
    const box = el('div', { class: 'compare-side' });
    box.appendChild(el('div', { class: 'cmp-head' }, [
      el('b', { text: title }),
      refInputFor(side),
      el('div', { text: p.label, style: 'font-size:13px;color:var(--ink-soft);' }),
    ]));
    box.appendChild(el('div', { class: 'compare-total', text: L.fmtCHF(sum.total) }));
    box.appendChild(el('div', { class: 'c-sub', text: sum.count + ' Ausgaben · Ø ' + L.fmtCHF(sum.avgPerDay) + '/Tag' }));
    if (sum.byCategory.length) {
      const max = Math.max(1, ...sum.byCategory.map(c => c.total));
      for (const c of sum.byCategory.slice(0, 8)) {
        const cat = categoryById(c.id);
        box.appendChild(el('div', { class: 'bar-row' }, [
          el('div', { class: 'bar-name' }, [el('span', { class: 'dot', style: 'background:' + cat.color }), cat.name]),
          el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: 'width:' + Math.max(2, (c.total / max) * 100) + '%;background:' + cat.color })),
          el('div', { class: 'bar-amount', text: L.fmtCHF(c.total) }),
        ]));
      }
    }
    return box;
  }

  function renderCompare(main) {
    const t = activeTracker();
    const all = trackerExpenses(t.id);
    const pA = L.periodOf(ui.cmp.a.type, ui.cmp.a.ref);
    const pB = L.periodOf(ui.cmp.b.type, ui.cmp.b.ref);
    const sumA = L.summarize(all, pA, state.rates);
    const sumB = L.summarize(all, pB, state.rates);
    const cmp = L.compareSummaries(sumA, sumB);

    const panel = el('section', { class: 'panel' });
    panel.appendChild(el('h2', { text: '⚖️ Zeiträume vergleichen – ' + t.name }));
    const grid = el('div', { class: 'compare-grid' }, [
      compareSide('Zeitraum A', 'a', sumA, pA),
      compareSide('Zeitraum B', 'b', sumB, pB),
    ]);
    panel.appendChild(grid);

    panel.appendChild(el('h3', { text: 'Differenz (B − A)' }));
    panel.appendChild(el('div', {
      class: 'delta-line ' + (cmp.delta > 0 ? 'neg' : 'pos'),
      text: (cmp.delta >= 0 ? '+' : '−') + L.fmtCHF(Math.abs(cmp.delta)).replace('CHF', 'CHF ').trim() + '  (' + cmp.countB + ' vs. ' + cmp.countA + ' Ausgaben)',
    }));

    if (cmp.categories.length) {
      const max = Math.max(1, ...cmp.categories.map(r => Math.max(r.a, r.b)));
      for (const r of cmp.categories) {
        const cat = categoryById(r.id);
        const dCls = r.delta > 0 ? 'neg' : (r.delta < 0 ? 'pos' : '');
        panel.appendChild(el('div', { class: 'bar-row' }, [
          el('div', { class: 'bar-name' }, [el('span', { class: 'dot', style: 'background:' + cat.color }), cat.name]),
          el('div', {}, [
            el('div', { class: 'bar-track', style: 'margin-bottom:3px;' }, el('div', { class: 'bar-fill', style: 'width:' + Math.max(2, (r.a / max) * 100) + '%;background:#94a3b8;' })),
            el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: 'width:' + Math.max(2, (r.b / max) * 100) + '%;background:' + cat.color })),
          ]),
          el('div', { class: 'bar-amount ' + dCls, text: L.fmtCHF(r.a) + ' → ' + L.fmtCHF(r.b) }),
        ]));
      }
      panel.appendChild(el('div', { class: 'note', text: 'Grau = Zeitraum A, farbig = Zeitraum B' }));
    }
    main.appendChild(panel);
  }

  function manageItem(def, count, onDelete) {
    const item = el('div', { class: 'manage-item' }, [
      el('span', { class: 'dot', style: 'background:' + def.color }),
      el('span', { text: (def.emoji ? def.emoji + ' ' : '') }),
      el('span', { class: 'm-name', text: def.name, title: def.name }),
      el('span', { class: 'm-count', text: count + '×' }),
    ]);
    if (onDelete) {
      const btn = el('button', {
        class: 'btn btn-danger btn-sm', type: 'button', text: '🗑', title: count ? 'Wird noch verwendet' : 'Löschen',
        disabled: count ? 'disabled' : null,
        onclick: () => onDelete(def),
      });
      item.appendChild(btn);
    }
    return item;
  }

  function renderManage(main) {
    const panel = el('section', { class: 'panel' });
    panel.appendChild(el('h2', { text: '⚙️ Verwaltung' }));

    panel.appendChild(el('h3', { text: 'Tracker' }));
    for (const t of state.trackers) {
      const name = el('input', { type: 'text', value: t.name });
      name.addEventListener('change', () => { t.name = name.value.trim() || t.name; save(); renderAll(); });
      const budget = el('input', { type: 'number', step: '0.01', min: '0', value: String(t.budgetCHF || 0), title: 'Monatsbudget in CHF' });
      budget.addEventListener('change', () => { t.budgetCHF = parseFloat(budget.value) || 0; save(); renderAll(); });
      const color = el('input', { type: 'color', value: t.color || '#6366f1', title: 'Farbe' });
      color.addEventListener('change', () => { t.color = color.value; save(); renderAll(); });
      const del = el('button', {
        class: 'btn btn-danger btn-sm', type: 'button', text: '🗑', title: 'Tracker und alle zugehörigen Ausgaben löschen',
        onclick: () => {
          if (!window.confirm('Tracker «' + t.name + '» inkl. aller Ausgaben löschen?')) return;
          state.trackers = state.trackers.filter(x => x.id !== t.id);
          state.expenses = state.expenses.filter(e => e.trackerId !== t.id);
          if (state.activeTrackerId === t.id) state.activeTrackerId = state.trackers[0] ? state.trackers[0].id : null;
          save(); renderAll();
        },
      });
      panel.appendChild(el('div', { class: 'tracker-edit-row' }, [name, budget, color, del]));
    }
    const newName = el('input', { type: 'text', id: 'new-tracker-name', placeholder: 'Name des neuen Trackers' });
    panel.appendChild(el('div', { class: 'add-row' }, [
      newName,
      el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: '＋ Tracker erstellen',
        onclick: () => {
          const name = newName.value.trim();
          if (!name) { newName.focus(); return; }
          const t = { id: S.uid(), name, budgetCHF: 0, color: '#6366f1', createdAt: Date.now() };
          state.trackers.push(t);
          state.activeTrackerId = t.id;
          save(); renderAll();
        },
      }),
    ]));

    panel.appendChild(el('h3', { text: 'Kategorien' }));
    const catGrid = el('div', { class: 'manage-grid' });
    for (const c of state.categories) {
      const count = state.expenses.filter(e => e.categoryId === c.id).length;
      catGrid.appendChild(manageItem(c, count, c.custom ? (def) => {
        if (!window.confirm('Kategorie «' + def.name + '» löschen?')) return;
        state.categories = state.categories.filter(x => x.id !== def.id);
        save(); renderAll();
      } : null));
    }
    panel.appendChild(catGrid);
    const catName = el('input', { type: 'text', placeholder: 'Name' });
    const catEmoji = el('input', { type: 'text', placeholder: 'Emoji', maxlength: '4', style: 'width:70px;' });
    const catColor = el('input', { type: 'color', value: '#0ea5e9' });
    panel.appendChild(el('div', { class: 'add-row' }, [
      catName, catEmoji, catColor,
      el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: '＋ Kategorie hinzufügen',
        onclick: () => {
          const name = catName.value.trim();
          if (!name) { catName.focus(); return; }
          state.categories.push({ id: S.uid(), name, emoji: catEmoji.value.trim(), color: catColor.value, custom: true });
          save(); renderAll();
        },
      }),
    ]));

    panel.appendChild(el('h3', { text: 'Zahlungsarten' }));
    const payGrid = el('div', { class: 'manage-grid' });
    for (const p of state.paymentMethods) {
      const count = state.expenses.filter(e => e.paymentId === p.id).length;
      payGrid.appendChild(manageItem(p, count, p.custom ? (def) => {
        if (!window.confirm('Zahlungsart «' + def.name + '» löschen?')) return;
        state.paymentMethods = state.paymentMethods.filter(x => x.id !== def.id);
        save(); renderAll();
      } : null));
    }
    panel.appendChild(payGrid);
    const payName = el('input', { type: 'text', placeholder: 'Name' });
    const payEmoji = el('input', { type: 'text', placeholder: 'Emoji', maxlength: '4', style: 'width:70px;' });
    const payColor = el('input', { type: 'color', value: '#10b981' });
    panel.appendChild(el('div', { class: 'add-row' }, [
      payName, payEmoji, payColor,
      el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: '＋ Zahlungsart hinzufügen',
        onclick: () => {
          const name = payName.value.trim();
          if (!name) { payName.focus(); return; }
          state.paymentMethods.push({ id: S.uid(), name, emoji: payEmoji.value.trim(), color: payColor.value, custom: true });
          save(); renderAll();
        },
      }),
    ]));

    panel.appendChild(el('h3', { text: 'Wiederkehrende Ausgaben (aktiver Tracker: ' + activeTracker().name + ')' }));
    const recList = el('div', { style: 'display:flex;flex-direction:column;gap:6px;' });
    for (const rec of state.recurring.filter(r => r.trackerId === activeTracker().id)) {
      const now = new Date();
      const due = L.recurringDueISO(rec, now.getFullYear(), now.getMonth());
      const booked = rec.lastApplied === L.monthKeyOf(L.todayISO());
      const cat = categoryById(rec.categoryId);
      const activeBox = el('input', { type: 'checkbox', title: 'Aktiv' });
      activeBox.checked = !!rec.active;
      activeBox.addEventListener('change', () => { rec.active = activeBox.checked; save(); renderAll(); });
      recList.appendChild(el('div', { class: 'manage-item', style: 'justify-content:space-between;' }, [
        el('span', { style: 'display:flex;align-items:center;gap:8px;' }, [
          activeBox,
          el('span', { class: 'm-name', text: (rec.note || cat.name) + ' · ' + L.fmtCHF(L.toCHF(rec.amount, rec.currency, state.rates)) + ' · Tag ' + rec.dayOfMonth + '/Monat' + (due ? ' · fällig ' + L.fmtDate(due) : '') + (booked ? ' · ✔ gebucht' : '') }),
        ]),
        el('span', { style: 'display:flex;gap:6px;' }, [
          el('button', {
            class: 'btn btn-sm', type: 'button', text: 'Jetzt buchen',
            onclick: () => {
              const e = L.bookRecurringNow(state, rec, L.todayISO(), S.uid);
              if (e) { state.expenses.push(e); save(); }
              renderAll();
            },
          }),
          el('button', {
            class: 'btn btn-danger btn-sm', type: 'button', text: '🗑',
            onclick: () => {
              if (!window.confirm('Wiederkehrende Ausgabe löschen?')) return;
              state.recurring = state.recurring.filter(x => x.id !== rec.id);
              save(); renderAll();
            },
          }),
        ]),
      ]));
    }
    panel.appendChild(recList);
    const rAmount = el('input', { type: 'number', step: '0.01', min: '0.01', placeholder: 'Betrag', style: 'width:110px;' });
    const rCur = el('select', {});
    for (const code of Object.keys(state.rates)) rCur.appendChild(el('option', { value: code }, code));
    rCur.value = 'CHF';
    const rDay = el('input', { type: 'number', min: '1', max: '31', value: '1', title: 'Tag im Monat (1–31)', style: 'width:80px;' });
    const rCat = el('select', {});
    for (const c of state.categories) rCat.appendChild(el('option', { value: c.id }, c.name));
    const rPlace = el('input', { type: 'text', placeholder: 'Ort', style: 'width:130px;' });
    const rPay = el('select', {});
    for (const p of state.paymentMethods) rPay.appendChild(el('option', { value: p.id }, p.name));
    const rNote = el('input', { type: 'text', placeholder: 'Notiz (z. B. Miete)', style: 'width:160px;' });
    panel.appendChild(el('div', { class: 'add-row' }, [
      rAmount, rCur, rDay, rCat, rPlace, rPay, rNote,
      el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: '＋ Wiederkehrend hinzufügen',
        onclick: () => {
          const amt = parseFloat(rAmount.value);
          if (!isFinite(amt) || amt <= 0) { rAmount.focus(); return; }
          state.recurring.push({
            id: S.uid(), trackerId: activeTracker().id, amount: amt, currency: rCur.value,
            categoryId: rCat.value, place: rPlace.value.trim(), paymentId: rPay.value,
            note: rNote.value.trim(), dayOfMonth: Math.min(31, Math.max(1, parseInt(rDay.value, 10) || 1)),
            active: true, lastApplied: null, createdAt: Date.now(),
          });
          save(); renderAll();
        },
      }),
    ]));
    panel.appendChild(el('div', { class: 'note', text: 'Wird automatisch gebucht, sobald der Tag im Monat erreicht ist (z. B. Tag 31 → letzter Tag des Monats).' }));

    panel.appendChild(el('h3', { text: 'Wechselkurse (alles wird in CHF umgerechnet)' }));
    const ratesHead = el('div', { class: 'add-row', style: 'margin-bottom:8px;' }, [
      el('button', {
        class: 'btn btn-sm', type: 'button', text: '🔄 Aktuelle Kurse laden & anwenden',
        onclick: async (ev) => {
          ev.target.disabled = true;
          await refreshRates(false);
          renderAll();
        },
      }),
      el('span', {
        class: 'note',
        text: state.ratesUpdatedAt
          ? 'Angewendeter Stand: ' + state.ratesUpdatedAt + ' · Quelle: ' + (state.ratesSource || 'manuell') + (ui.ratesMsg ? ' · ' + ui.ratesMsg : '')
          : 'Noch kein Abruf – gespeicherte Schätzwerte aktiv.' + (ui.ratesMsg ? ' ' + ui.ratesMsg : ''),
      }),
    ]);
    panel.appendChild(ratesHead);
    const table = el('table', { class: 'rates' });
    table.appendChild(el('tr', {}, [
      el('th', { text: 'Währung' }), el('th', { text: '1 Einheit = (CHF)' }), el('th', {}),
    ]));
    for (const code of Object.keys(state.rates)) {
      const rate = el('input', { type: 'number', step: 'any', min: '0', value: String(state.rates[code]) });
      rate.addEventListener('change', () => {
        const v = parseFloat(rate.value);
        if (isFinite(v) && v > 0) { state.rates[code] = v; save(); renderAll(); }
        else rate.value = String(state.rates[code]);
      });
      const delBtn = code === 'CHF' ? el('span', { text: 'Basis' }) : el('button', {
        class: 'btn btn-danger btn-sm', type: 'button', text: '🗑',
        onclick: () => {
          const used = state.expenses.some(e => e.currency === code);
          if (used && !window.confirm(code + ' wird in Ausgaben verwendet – trotzdem entfernen? Beträge werden dann als CHF interpretiert.')) return;
          delete state.rates[code];
          save(); renderAll();
        },
      });
      table.appendChild(el('tr', {}, [el('td', { text: code }), el('td', {}, [rate]), el('td', {}, [delBtn])]));
    }
    panel.appendChild(table);
    const curCode = el('input', { type: 'text', placeholder: 'z. B. SEK', maxlength: '5', style: 'width:90px;text-transform:uppercase;' });
    const curRate = el('input', { type: 'number', step: '0.0001', min: '0', placeholder: 'Kurs in CHF', style: 'width:110px;' });
    panel.appendChild(el('div', { class: 'add-row' }, [
      curCode, curRate,
      el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: '＋ Währung hinzufügen',
        onclick: () => {
          const code = curCode.value.trim().toUpperCase();
          const v = parseFloat(curRate.value);
          if (!code || !isFinite(v) || v <= 0) return;
          state.rates[code] = v;
          save(); renderAll();
        },
      }),
    ]));
    panel.appendChild(el('div', { class: 'note', text: state.ratesNote || '' }));

    panel.appendChild(el('h3', { text: 'Daten' }));
    panel.appendChild(el('div', { class: 'add-row' }, [
      el('button', {
        class: 'btn', type: 'button', text: '📥 JSON exportieren (inkl. Fotos)',
        onclick: async () => {
          let rc = [];
          try { rc = await S.receipts.exportAll(); } catch (e) { /* keine Fotos */ }
          download('tripcoin-export-' + L.todayISO() + '.json', JSON.stringify(Object.assign({}, state, { receipts: rc }), null, 2), 'application/json');
        },
      }),
      (() => {
        const inp = el('input', { type: 'file', accept: 'application/json,.json', style: 'display:none;' });
        const btn = el('button', { class: 'btn', type: 'button', text: '📤 JSON importieren' });
        btn.addEventListener('click', () => inp.click());
        inp.addEventListener('change', () => {
          const file = inp.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              const parsed = JSON.parse(String(reader.result));
              if (!S.isValid(parsed)) { window.alert('Ungültige Datei.'); return; }
              if (!window.confirm('Alle aktuellen Daten mit dem Import ersetzen?')) return;
              if (Array.isArray(parsed.receipts)) {
                for (const r of parsed.receipts) {
                  try { await S.receipts.save(r.id, S.receipts.dataURLToBlob(r.dataUrl)); } catch (e) { /* Foto überspringen */ }
                }
              }
              const clean = Object.assign({}, parsed);
              delete clean.receipts;
              state = clean;
              if (!state.trackers.some(x => x.id === state.activeTrackerId)) state.activeTrackerId = state.trackers[0] && state.trackers[0].id;
              if (!Array.isArray(state.recurring)) state.recurring = [];
              save(); renderAll();
            } catch (err) { window.alert('Datei konnte nicht gelesen werden.'); }
          };
          reader.readAsText(file);
        });
        panel.appendChild(btn);
        panel.appendChild(inp);
        return btn;
      })(),
      el('button', {
        class: 'btn', type: 'button', text: '📄 CSV exportieren (aktiver Tracker)',
        onclick: () => {
          const t = activeTracker();
          const rows = L.sortExpenses(trackerExpenses(t.id), 'asc').map(e => [
            e.date, e.time || '', L.fmtNum(e.amount), e.currency, L.fmtNum(L.toCHF(e.amount, e.currency, state.rates)),
            categoryById(e.categoryId).name, e.place, paymentById(e.paymentId).name, e.note, t.name,
          ]);
          download('tripcoin-' + t.name.replace(/\s+/g, '-') + '.csv', '﻿' + L.toCSV(rows), 'text/csv;charset=utf-8');
        },
      }),
    ]));

    const danger = el('div', { class: 'danger-zone', style: 'margin-top:22px;' }, [
      el('b', { text: 'Alle Daten löschen' }),
      el('div', { class: 'note', text: 'Setzt die App auf den Auslieferungszustand zurück.' }),
    ]);
    danger.appendChild(el('button', {
      class: 'btn btn-danger', type: 'button', text: 'Zurücksetzen',
      onclick: () => {
        if (!window.confirm('Wirklich ALLE Daten löschen?')) return;
        state = S.reset();
        ui.editing = null; ui.ref = L.todayISO();
        renderAll();
      },
    }));
    panel.appendChild(danger);

    main.appendChild(panel);
  }

  function init() {
    $('#tracker-select').addEventListener('change', (e) => {
      state.activeTrackerId = e.target.value;
      save(); renderAll();
    });
    $('#btn-new-tracker').addEventListener('click', () => {
      ui.view = 'manage'; renderAll();
      const i = $('#new-tracker-name'); if (i) i.focus();
    });
    if (!state.trackers.length) {
      state.trackers.push({ id: S.uid(), name: 'Mein erster Tracker', budgetCHF: 0, color: '#6366f1', createdAt: Date.now() });
      state.activeTrackerId = state.trackers[0].id;
      save();
    }
    const created = L.applyRecurring(state, L.todayISO(), S.uid);
    if (created.length) {
      state.expenses.push(...created);
      save();
    }
    renderAll();
    refreshRates(true).finally(() => { if (ui.ratesMsg) renderAll(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
