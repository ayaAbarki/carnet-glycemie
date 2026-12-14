import { T, SLOTS } from './i18n.js';
import * as store from './store.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');

const state = {
  lang: localStorage.getItem('glycemie_lang') || 'fr',
  settings: { childName: '', low: 70, high: 180 },
  user: null,
  view: 'entry',
  date: todayISO(),
  hFrom: null, hTo: null,
  unwatch: null
};

/* ================= Utilitaires ================= */
function t(k, vars) {
  let s = T[state.lang][k] ?? T.fr[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function pad(n) { return String(n).padStart(2, '0'); }
function iso(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function todayISO() { return iso(new Date()); }
function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
function addMonths(s, n) { const d = parse(s); d.setMonth(d.getMonth() + n); return iso(d); }
function ddmm(s) { const [, m, d] = s.split('-'); return `${d}/${m}`; }
function ddmmyyyy(s) { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; }
function locale() { return state.lang === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR'; }
function weekday(s, style = 'long') { return new Intl.DateTimeFormat(locale(), { weekday: style }).format(parse(s)); }
function num(x) {
  if (x == null || String(x).trim() === '') return null;
  const n = parseFloat(String(x).replace(',', '.'));
  return isNaN(n) ? null : n;
}
function level(v) {
  if (v == null) return '';
  if (v < state.settings.low) return 'low';
  if (v > state.settings.high) return 'high';
  return 'ok';
}
const arrow = () => state.lang === 'ar' ? '←' : '→';
function dateRange(from, to) {            // liste de dates, du plus ancien au plus récent
  const out = []; let d = from;
  while (d <= to && out.length < 3700) { out.push(d); d = addDays(d, 1); }
  return out;
}
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}
function applyLang() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appTitle');
}
function setLang(l) {
  state.lang = l; localStorage.setItem('glycemie_lang', l); applyLang(); render();
}

/* ================= Rendu ================= */
const TABS = [
  ['entry', 'nav_entry', '✎'], ['history', 'nav_history', '☰'], ['hba', 'nav_hba', '%'],
  ['pdf', 'nav_pdf', '⎙'], ['settings', 'nav_settings', '⚙']
];

function render() {
  if (state.unwatch) { state.unwatch(); state.unwatch = null; }
  if (!state.user) return renderLogin();
  app.innerHTML = `
    <header class="top">
      <div class="brand"><span class="drop"></span>${esc(t('appTitle'))}${state.settings.childName ? ` <small>· ${esc(state.settings.childName)}</small>` : ''}</div>
      <div class="top-right">
        <span id="net" class="net" hidden>${esc(t('offline'))}</span>
        <button class="lang-btn" data-act="lang">${state.lang === 'fr' ? 'العربية' : 'Français'}</button>
      </div>
    </header>
    <main id="view"></main>
    <nav class="tabs">${TABS.map(([k, label, ic]) =>
      `<button data-tab="${k}" class="${state.view === k ? 'active' : ''}"><span class="ic">${ic}</span>${esc(t(label))}</button>`).join('')}
    </nav>`;
  updateNet();
  ({ entry: renderEntry, history: renderHistory, hba: renderHba, pdf: renderPdf, settings: renderSettings })[state.view]();
}

function updateNet() { const n = $('#net'); if (n) n.hidden = navigator.onLine; }

/* ---------- Connexion ---------- */
function renderLogin() {
  app.innerHTML = `
    <div class="login">
      <div class="login-top"><button class="lang-btn" data-act="lang">${state.lang === 'fr' ? 'العربية' : 'Français'}</button></div>
      <div class="logo"><span class="drop big"></span></div>
      <h1>${esc(t('appTitle'))}</h1>
      <form class="card" id="loginForm">
        <h2>${esc(t('loginTitle'))}</h2>
        <p class="muted">${esc(t('loginHelp'))}</p>
        <label>${esc(t('email'))}<input type="email" id="em" autocomplete="username" required dir="ltr"></label>
        <label>${esc(t('password'))}<input type="password" id="pw" autocomplete="current-password" required minlength="6" dir="ltr"></label>
        <p class="error" id="loginErr"></p>
        <button class="btn primary" type="submit">${esc(t('signIn'))}</button>
        <button class="btn" type="button" data-act="signup">${esc(t('signUp'))}</button>
      </form>
    </div>`;
  const form = $('#loginForm');
  const go = async fn => {
    const err = $('#loginErr'); err.textContent = '';
    if (!form.reportValidity()) return;
    try { await fn($('#em').value.trim(), $('#pw').value); }
    catch (e) {
      const c = e.code || '';
      err.textContent = c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') ? t('errLogin')
        : c.includes('weak-password') ? t('errWeak')
        : c.includes('email-already-in-use') ? t('errExists')
        : c.includes('network') ? t('errNetwork')
        : t('errGeneric') + (e.message || c);
    }
  };
  form.addEventListener('submit', e => { e.preventDefault(); go(store.login); });
  $('[data-act=signup]', form).addEventListener('click', () => go(store.signup));
}

/* ---------- Saisie du jour ---------- */
let saveTimer = null;

function slotCard(k) {
  return `
    <div class="slot" data-slot="${k}">
      <div class="slot-head">
        <span class="slot-name">${esc(t('slot_' + k))}</span>
        <span class="badge"></span>
      </div>
      <div class="inrow">
        <input class="val" data-f="v" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr">
        <span class="unit">mg/dL</span>
        <button class="link more" data-act="toggle" type="button">${esc(t('addCorr'))}</button>
      </div>
      <div class="extra" hidden>
        <label>${esc(t('afterCorr'))}
          <div class="inrow"><input class="val small" data-f="c" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr"><span class="unit">mg/dL</span></div>
        </label>
        <label>${esc(t('cause'))}
          <input data-f="cause" type="text" list="causes" placeholder="${esc(t('causePh'))}">
        </label>
      </div>
    </div>`;
}

function renderEntry() {
  const isToday = state.date === todayISO();
  $('#view').innerHTML = `
    <div class="datebar">
      <button class="icon" data-act="prev" aria-label="-1">‹</button>
      <div class="datebox">
        <div class="dayname">${esc(weekday(state.date))} <b>${ddmm(state.date)}</b></div>
        <input type="date" id="datePick" value="${state.date}">
      </div>
      <button class="icon" data-act="next" aria-label="+1">›</button>
    </div>
    <div class="center">${isToday ? `<span class="pill">${esc(t('today'))}</span>`
      : `<button class="link" data-act="today">${esc(t('goToday'))}</button>`}</div>
    <div class="slots">${SLOTS.map(slotCard).join('')}</div>
    <div id="saveState" class="savestate"></div>
    <datalist id="causes">${t('causes').map(c => `<option value="${esc(c)}">`).join('')}</datalist>`;

  state.unwatch = store.watchDay(state.date, data => {
    if (saveTimer) return;               // ne pas écraser une saisie en cours
    fillEntry(data);
  });
}

function fillEntry(data) {
  for (const k of SLOTS) {
    const card = $(`.slot[data-slot="${k}"]`); if (!card) continue;
    const s = data?.slots?.[k] || {};
    for (const f of ['v', 'c', 'cause']) {
      const inp = $(`[data-f="${f}"]`, card);
      if (document.activeElement !== inp) inp.value = s[f] ?? '';
    }
    if (s.c != null || s.cause) showExtra(card, true);
    styleSlot(card);
  }
}

function showExtra(card, on) {
  $('.extra', card).hidden = !on;
  $('.more', card).textContent = on ? t('hideCorr') : t('addCorr');
}

function styleSlot(card) {
  const v = num($('[data-f=v]', card).value);
  const c = num($('[data-f=c]', card).value);
  const lv = level(v);
  card.classList.toggle('out', lv === 'low' || lv === 'high');
  $('[data-f=v]', card).className = 'val ' + lv;
  $('[data-f=c]', card).className = 'val small ' + level(c);
  $('.badge', card).textContent = lv === 'low' ? t('hypo') : lv === 'high' ? t('hyper') : '';
  $('.badge', card).className = 'badge ' + lv;
  if (lv === 'low' || lv === 'high') showExtra(card, true);
}

function collectDay() {
  const slots = {}; let any = false;
  for (const k of SLOTS) {
    const card = $(`.slot[data-slot="${k}"]`);
    const v = num($('[data-f=v]', card).value);
    const c = num($('[data-f=c]', card).value);
    const cause = $('[data-f=cause]', card).value.trim();
    if (v != null || c != null || cause) { slots[k] = { v, c, cause }; any = true; }
  }
  return any ? { date: state.date, slots, updatedAt: new Date().toISOString() } : null;
}

function setSaveState(kind) {
  const el = $('#saveState'); if (!el) return;
  el.textContent = kind === 'pending' ? t('saving') : kind === 'saved'
    ? (navigator.onLine || !store.isCloud ? t('saved') : t('savedOffline')) : '';
  el.className = 'savestate ' + kind;
}
function scheduleSave() {
  setSaveState('pending');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 700);
}
function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer); saveTimer = null;
  if (!$('.slots')) return;
  store.saveDay(state.date, collectDay());
  setSaveState('saved');
}
function goDate(d) {
  flushSave();                           // enregistre le jour affiché avant de changer
  state.date = d; renderEntry();
}

/* ---------- Historique ---------- */
function statsHTML(s) {
  return `<div class="stats">
    <div><b>${s.n}</b><span>${esc(t('st_n'))}</span></div>
    <div><b>${s.mean ?? '—'}</b><span>${esc(t('st_mean'))} (mg/dL)</span></div>
    <div><b>${s.pctOk == null ? '—' : s.pctOk + '%'}</b><span>${esc(t('st_ok'))}</span></div>
    <div class="r"><b>${s.low}</b><span>${esc(t('st_low', { low: state.settings.low }))}</span></div>
    <div class="r"><b>${s.high}</b><span>${esc(t('st_high', { high: state.settings.high }))}</span></div>
  </div>`;
}
function computeStats(days) {
  let n = 0, sum = 0, low = 0, high = 0, ok = 0;
  const per = Object.fromEntries(SLOTS.map(k => [k, { n: 0, sum: 0 }]));
  for (const d of days) for (const k of SLOTS) {
    const v = d.slots?.[k]?.v; if (v == null) continue;
    n++; sum += v; per[k].n++; per[k].sum += v;
    const lv = level(v); if (lv === 'low') low++; else if (lv === 'high') high++; else ok++;
  }
  return {
    n, low, high, ok,
    mean: n ? Math.round(sum / n) : null,
    pctOk: n ? Math.round(ok * 100 / n) : null,
    perSlot: Object.fromEntries(SLOTS.map(k => [k, per[k].n ? Math.round(per[k].sum / per[k].n) : null]))
  };
}
function cellHTML(s) {
  if (!s || (s.v == null && s.c == null && !s.cause)) return '<span class="empty">—</span>';
  let h = s.v != null ? `<span class="v ${level(s.v)}">${s.v}</span>` : '<span class="empty">—</span>';
  if (s.c != null) h += ` <span class="arr">${arrow()}</span> <span class="v ${level(s.c)}">${s.c}</span>`;
  if (s.cause) h += `<div class="cause">${esc(s.cause)}</div>`;
  return h;
}

async function renderHistory() {
  state.hTo ||= todayISO();
  state.hFrom ||= addDays(state.hTo, -29);
  const v = $('#view');
  v.innerHTML = `
    <div class="card range">
      <label>${esc(t('from'))}<input type="date" id="hFrom" value="${state.hFrom}"></label>
      <label>${esc(t('to'))}<input type="date" id="hTo" value="${state.hTo}"></label>
    </div>
    <div id="hBody" class="muted center">${esc(t('loading'))}</div>`;
  let days;
  try { days = await store.getDays(state.hFrom, state.hTo); }
  catch (e) { $('#hBody').textContent = t('errGeneric') + e.message; return; }
  if (state.view !== 'history' || !$('#hBody')) return;
  const map = Object.fromEntries(days.map(d => [d.date, d]));
  const list = dateRange(state.hFrom, state.hTo).reverse();
  $('#hBody').className = '';
  $('#hBody').innerHTML = !days.length ? `<p class="muted center">${esc(t('noData'))}</p>` : `
    ${statsHTML(computeStats(days))}
    <p class="muted small center">${esc(t('tapToEdit'))}</p>
    <div class="table-wrap"><table class="hist">
      <thead><tr><th>${esc(t('date'))}</th>${SLOTS.map(k => `<th>${esc(t('short_' + k))}</th>`).join('')}</tr></thead>
      <tbody>${list.map(d => `<tr data-date="${d}">
        <td class="d"><b>${ddmm(d)}</b><small>${esc(weekday(d, 'short'))}</small></td>
        ${SLOTS.map(k => `<td>${cellHTML(map[d]?.slots?.[k])}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>`;
}

/* ---------- HbA1c ---------- */
async function renderHba() {
  const v = $('#view');
  v.innerHTML = `<div class="muted center">${esc(t('loading'))}</div>`;
  const list = await store.listHba();
  if (state.view !== 'hba') return;
  const [last, prev] = list;
  const diff = last && prev ? Math.round((last.value - prev.value) * 10) / 10 : null;
  v.innerHTML = `
    <h2 class="title">${esc(t('hbaTitle'))}</h2>
    ${last ? `<div class="hba-compare card">
      <div><span>${esc(t('hbaLast'))}</span><b>${last.value}%</b><small>${ddmmyyyy(last.date)}</small></div>
      <div><span>${esc(t('hbaPrev'))}</span><b>${prev ? prev.value + '%' : '—'}</b><small>${prev ? ddmmyyyy(prev.date) : ''}</small></div>
      <div><span>${esc(t('hbaDiff'))}</span><b class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}" dir="ltr">${diff == null ? '—' : (diff > 0 ? '+' : '') + diff}</b><small>${diff == null ? '' : 'pts'}</small></div>
    </div>` : ''}
    <form class="card" id="hbaForm">
      <h3>${esc(t('hbaAdd'))}</h3>
      <div class="grid2">
        <label>${esc(t('date'))}<input type="date" id="hbaDate" value="${todayISO()}" required></label>
        <label>${esc(t('hbaValue'))}<input type="text" inputmode="decimal" id="hbaVal" placeholder="7.2" required dir="ltr"></label>
      </div>
      <button class="btn primary" type="submit">${esc(t('add'))}</button>
    </form>
    <div class="card">
      ${list.length ? `<ul class="hba-list">${list.map((h, i) => {
        const p = list[i + 1]; const d = p ? Math.round((h.value - p.value) * 10) / 10 : null;
        return `<li><span class="d">${ddmmyyyy(h.date)}</span><b>${h.value}%</b>
          <span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}" dir="ltr">${d == null ? '' : (d > 0 ? '▲ +' : d < 0 ? '▼ ' : '= ') + d}</span>
          <button class="link danger" data-del="${esc(h.id)}">${esc(t('del'))}</button></li>`;
      }).join('')}</ul>` : `<p class="muted center">${esc(t('hbaNone'))}</p>`}
    </div>`;
  $('#hbaForm').addEventListener('submit', async e => {
    e.preventDefault();
    const val = num($('#hbaVal').value);
    if (val == null || val < 3 || val > 20) return toast(t('badHba'));
    await store.addHba({ date: $('#hbaDate').value, value: Math.round(val * 10) / 10 });
    setTimeout(renderHba, 150);
  });
}

/* ---------- Export PDF ---------- */
function renderPdf() {
  state.pTo ||= todayISO();
  state.pFrom ||= addDays(addMonths(state.pTo, -3), 1);
  $('#view').innerHTML = `
    <h2 class="title">${esc(t('pdfTitle'))}</h2>
    <div class="card">
      <div class="chips">
        <button class="chip" data-act="p3m">${esc(t('last3m'))}</button>
        <button class="chip" data-act="p1m">${esc(t('last1m'))}</button>
      </div>
      <div class="grid2">
        <label>${esc(t('from'))}<input type="date" id="pFrom" value="${state.pFrom}"></label>
        <label>${esc(t('to'))}<input type="date" id="pTo" value="${state.pTo}"></label>
      </div>
      <label class="check"><input type="checkbox" id="pHba" checked> ${esc(t('includeHba'))}</label>
      <label class="check"><input type="checkbox" id="pEmpty" checked> ${esc(t('includeEmpty'))}</label>
      <p class="muted small">${esc(t('pdfHelp'))}</p>
      <button class="btn primary" data-act="print">${esc(t('generate'))}</button>
    </div>`;
}

async function buildPrint() {
  const from = $('#pFrom').value, to = $('#pTo').value;
  if (!from || !to || from > to) return;
  state.pFrom = from; state.pTo = to;
  const withHba = $('#pHba').checked, withEmpty = $('#pEmpty').checked;
  const days = await store.getDays(from, to);
  const map = Object.fromEntries(days.map(d => [d.date, d]));
  const st = computeStats(days);
  const hba = withHba ? (await store.listHba()).filter(h => h.date <= to) : [];
  const [last, prev] = hba;
  const diff = last && prev ? Math.round((last.value - prev.value) * 10) / 10 : null;
  const rows = dateRange(from, to).filter(d => withEmpty || map[d]);

  $('#print-area').innerHTML = `
    <div class="p-head">
      <div>
        <h1>${esc(t('pdfTitle'))}</h1>
        ${state.settings.childName ? `<div><b>${esc(t('patient'))} :</b> ${esc(state.settings.childName)}</div>` : ''}
        <div><b>${esc(t('period'))} :</b> <span dir="ltr">${ddmmyyyy(from)} – ${ddmmyyyy(to)}</span></div>
        <div><b>${esc(t('targets'))} :</b> <span dir="ltr">${state.settings.low} – ${state.settings.high} mg/dL</span></div>
      </div>
      <div class="p-gen">${esc(t('generatedOn'))} ${ddmmyyyy(todayISO())}</div>
    </div>
    <div class="p-boxes">
      ${withHba ? `<div class="p-box">
        <h3>${esc(t('hbaTitle'))}</h3>
        <table><tr><td>${esc(t('hbaLast'))}</td><td><b>${last ? last.value + '%' : '—'}</b> ${last ? `<small>(${ddmmyyyy(last.date)})</small>` : ''}</td></tr>
        <tr><td>${esc(t('hbaPrev'))}</td><td><b>${prev ? prev.value + '%' : '—'}</b> ${prev ? `<small>(${ddmmyyyy(prev.date)})</small>` : ''}</td></tr>
        <tr><td>${esc(t('hbaDiff'))}</td><td><b dir="ltr">${diff == null ? '—' : (diff > 0 ? '+' : '') + diff}</b></td></tr></table>
      </div>` : ''}
      <div class="p-box">
        <h3>${esc(t('st_mean'))} / ${esc(t('st_n'))}</h3>
        <table>
          <tr><td>${esc(t('st_n'))}</td><td><b>${st.n}</b></td></tr>
          <tr><td>${esc(t('st_mean'))}</td><td><b>${st.mean ?? '—'}</b> mg/dL</td></tr>
          <tr><td>${esc(t('st_ok'))}</td><td><b>${st.pctOk == null ? '—' : st.pctOk + '%'}</b></td></tr>
          <tr><td>${esc(t('st_low', { low: state.settings.low }))}</td><td><b class="high">${st.low}</b></td></tr>
          <tr><td>${esc(t('st_high', { high: state.settings.high }))}</td><td><b class="high">${st.high}</b></td></tr>
        </table>
      </div>
    </div>
    <table class="p-table">
      <thead><tr><th>${esc(t('date'))}</th>${SLOTS.map(k => `<th>${esc(t('slot_' + k))}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(d => `<tr><td class="d"><b>${ddmm(d)}</b> <small>${esc(weekday(d, 'short'))}</small></td>
        ${SLOTS.map(k => `<td>${cellHTML(map[d]?.slots?.[k])}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>${esc(t('avgRow'))}</td>${SLOTS.map(k => `<td>${st.perSlot[k] ?? '—'}</td>`).join('')}</tr></tfoot>
    </table>
    <p class="p-legend">${esc(t('legend'))}</p>`;

  const oldTitle = document.title;
  const name = (state.settings.childName || 'glycemie').replace(/[^\p{L}\p{N}_-]+/gu, '_');
  document.title = `Glycemie_${name}_${from}_${to}`;     // nom proposé pour le fichier PDF
  window.addEventListener('afterprint', () => { document.title = oldTitle; }, { once: true });
  setTimeout(() => window.print(), 50);
}

/* ---------- Réglages ---------- */
function renderSettings() {
  const s = state.settings;
  $('#view').innerHTML = `
    <form class="card" id="setForm">
      <h3>${esc(t('nav_settings'))}</h3>
      <label>${esc(t('childName'))}<input type="text" id="sName" value="${esc(s.childName)}"></label>
      <div class="grid2">
        <label>${esc(t('lowT'))}<input type="number" id="sLow" value="${s.low}" min="30" max="150" required dir="ltr"></label>
        <label>${esc(t('highT'))}<input type="number" id="sHigh" value="${s.high}" min="100" max="400" required dir="ltr"></label>
      </div>
      <p class="muted small">${esc(t('thresholdsHelp'))}</p>
      <button class="btn primary" type="submit">${esc(t('save'))}</button>
    </form>
    <div class="card">
      <h3>${esc(t('language'))}</h3>
      <div class="chips">
        <button class="chip ${state.lang === 'fr' ? 'on' : ''}" data-setlang="fr">Français</button>
        <button class="chip ${state.lang === 'ar' ? 'on' : ''}" data-setlang="ar">العربية</button>
      </div>
    </div>
    <div class="card">
      <h3>${esc(t('backup'))}</h3>
      <button class="btn" data-act="export">${esc(t('exportJson'))}</button>
      <label class="btn file">${esc(t('importJson'))}<input type="file" id="importFile" accept=".json,application/json" hidden></label>
    </div>
    <div class="card">
      <h3>${esc(t('account'))}</h3>
      ${store.isCloud ? `<p dir="ltr" class="muted">${esc(state.user.email)}</p>
        <button class="btn danger" data-act="logout">${esc(t('logout'))}</button>`
        : `<p class="muted">${esc(t('localMode'))}</p>`}
    </div>`;

  $('#setForm').addEventListener('submit', e => {
    e.preventDefault();
    const low = Number($('#sLow').value), high = Number($('#sHigh').value);
    if (!(low < high)) return toast(t('badThresholds'));
    state.settings = { childName: $('#sName').value.trim(), low, high };
    store.saveSettings(state.settings);
    localStorage.setItem('glycemie_settings', JSON.stringify(state.settings));
    toast(t('settingsSaved')); render();
  });
  $('#importFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!confirm(t('confirmImport'))) return;
      await store.importAll(obj);
      if (obj.settings) { state.settings = { ...state.settings, ...obj.settings }; localStorage.setItem('glycemie_settings', JSON.stringify(state.settings)); }
      toast(t('imported')); render();
    } catch { toast(t('badFile')); }
    e.target.value = '';
  });
}

async function downloadBackup() {
  const data = await store.exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sauvegarde_glycemie_${todayISO()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ================= Événements (délégation) ================= */
app.addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { flushSave(); state.view = tab.dataset.tab; return render(); }

  const row = e.target.closest('tr[data-date]');
  if (row) { state.date = row.dataset.date; state.view = 'entry'; return render(); }

  const lang = e.target.closest('[data-setlang]');
  if (lang) { flushSave(); return setLang(lang.dataset.setlang); }

  const del = e.target.closest('[data-del]');
  if (del) { if (confirm(t('confirmDel'))) { await store.delHba(del.dataset.del); setTimeout(renderHba, 150); } return; }

  const act = e.target.closest('[data-act]')?.dataset.act;
  switch (act) {
    case 'lang': flushSave(); return setLang(state.lang === 'fr' ? 'ar' : 'fr');
    case 'prev': return goDate(addDays(state.date, -1));
    case 'next': return goDate(addDays(state.date, 1));
    case 'today': return goDate(todayISO());
    case 'toggle': { const card = e.target.closest('.slot'); return showExtra(card, $('.extra', card).hidden); }
    case 'p3m': $('#pTo').value = todayISO(); $('#pFrom').value = addDays(addMonths(todayISO(), -3), 1); return;
    case 'p1m': $('#pTo').value = todayISO(); $('#pFrom').value = addDays(addMonths(todayISO(), -1), 1); return;
    case 'print': return buildPrint();
    case 'export': return downloadBackup();
    case 'logout': flushSave(); return store.logout();
  }
});

app.addEventListener('input', e => {
  const f = e.target.dataset.f;
  if (f) { styleSlot(e.target.closest('.slot')); scheduleSave(); }
});

app.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'datePick' && e.target.value) return goDate(e.target.value);
  if (id === 'hFrom' || id === 'hTo') {
    const f = $('#hFrom').value, to = $('#hTo').value;
    if (f && to && f <= to) { state.hFrom = f; state.hTo = to; renderHistory(); }
  }
});

app.addEventListener('focusout', e => { if (e.target.dataset?.f) flushSave(); });
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });

/* ================= Démarrage ================= */
applyLang();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('online', updateNet);
window.addEventListener('offline', updateNet);

store.init(async u => {
  state.user = u;
  if (u) {
    const cached = localStorage.getItem('glycemie_settings');
    if (cached) try { state.settings = { ...state.settings, ...JSON.parse(cached) }; } catch {}
    render();
    const s = await store.getSettings();
    if (s) { state.settings = s; localStorage.setItem('glycemie_settings', JSON.stringify(s)); render(); }
  } else {
    render();
  }
}).catch(err => {
  console.error(err);
  app.innerHTML = `<div class="login"><div class="card"><p class="error">${esc(t('loadErr'))}</p></div></div>`;
});
