import { T, SLOTS, CAUSES, FOOD_CAUSES } from './i18n.js';
import * as store from './store.js';
import { drawHbaChart } from './chart.js';
import { pagesToPdf, ensureLibs, PAGE_W, PAGE_H } from './pdf.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

const state = {
  lang: localStorage.getItem('glycemie_lang') || 'fr',
  settings: { childName: '', low: 70, high: 180, birthDate: '' },
  user: null,
  view: 'entry',
  date: todayISO(),
  hFrom: null, hTo: null, pFrom: null, pTo: null,
  hbaAll: false, growthAll: false,
  unwatch: null
};

/* ================= Utilitaires ================= */
function t(k, vars) {
  let s = T[state.lang][k] ?? T.fr[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b);
  return s;
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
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
function ageAt(birth, date) {
  if (!birth || !date || date < birth) return null;
  const b = parse(birth), d = parse(date);
  let m = (d.getFullYear() - b.getFullYear()) * 12 + d.getMonth() - b.getMonth();
  if (d.getDate() < b.getDate()) m--;
  return { y: Math.floor(m / 12), m: m % 12 };
}
function fmtAge(date, short = false) {
  const a = ageAt(state.settings.birthDate, date);
  return a ? t(short ? 'ageShort' : 'ageFmt', { y: a.y, m: a.m }) : '—';
}
const r1 = x => x == null ? null : Math.round(x * 10) / 10;
const r2 = x => x == null ? null : Math.round(x * 100) / 100;
const isOut = v => { const l = level(v); return l === 'low' || l === 'high'; };
const arrow = () => state.lang === 'ar' ? '←' : '→';
function dateRange(from, to) {
  const out = []; let d = from;
  while (d <= to && out.length < 3700) { out.push(d); d = addDays(d, 1); }
  return out;
}
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2800);
}
function applyLang() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appTitle');
}
function setLang(l) { state.lang = l; localStorage.setItem('glycemie_lang', l); applyLang(); render(); refreshUpdateBanner(); }

/* ---------- Données d'une mesure ----------
   { v: mesure, c: après correction, u: unités de correction,
     causeKey: clé de cause, cause: texte libre (si « autre »), food: plat (si cause repas) } */
const LEGACY_CAUSES = ['meal', 'sport', 'sick', 'insulin', 'stress', 'skipped'];   // ancien ordre (v1)
function normSlot(s) {
  if (!s) return {};
  const out = { v: s.v ?? null, d: s.d ?? null, c: s.c ?? null, u: s.u ?? null, causeKey: s.causeKey || '', cause: s.cause || '', food: s.food || '' };
  if (!out.causeKey && out.cause) {                       // données saisies avec la v1 (texte libre)
    for (const lang of ['fr', 'ar']) {
      const i = T[lang].causes.indexOf(out.cause);
      if (i >= 0) { out.causeKey = LEGACY_CAUSES[i]; out.cause = ''; break; }
    }
    if (!out.causeKey) out.causeKey = 'other';
  }
  return out;
}
function insCell(day) {
  const ins = dayInsulin(day);
  return ins ? `<b>${r1(ins.total)}</b>${ins.basal ? `<div class="utag">${esc(t('basalShort'))} ${r1(ins.basal)}</div>` : ''}` : '<span class="empty">—</span>';
}
function causeText(s) {
  const base = s.causeKey === 'other' ? s.cause : s.causeKey ? t('cause_' + s.causeKey) : '';
  return { base, food: FOOD_CAUSES.includes(s.causeKey) ? s.food : '' };
}
const hasFix = s => s.c != null || s.u != null || !!s.causeKey;

/* ================= Rendu ================= */
const TABS = [
  ['entry', 'nav_entry', '✎'], ['history', 'nav_history', '☰'], ['hba', 'nav_hba', '%'],
  ['pdf', 'nav_pdf', '⤓'], ['settings', 'nav_settings', '⚙']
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
        <label class="dose-in">${esc(t('doseLbl'))}
          <input class="dose" data-f="d" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr"><span class="unit">U</span>
        </label>
      </div>
      <button class="link more" data-act="toggle" type="button"></button>
      <button class="summary" data-act="toggle" type="button" hidden></button>
      <div class="extra" hidden>
        <div class="grid2">
          <label>${esc(t('afterCorr'))}
            <div class="inrow"><input class="val small" data-f="c" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr"><span class="unit">mg/dL</span></div>
          </label>
          <label>${esc(t('units'))}
            <input class="units" data-f="u" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr">
          </label>
        </div>
        <label>${esc(t('cause'))}
          <select data-f="causeKey">
            <option value="">${esc(t('causeNone'))}</option>
            ${CAUSES.map(c => `<option value="${c}">${esc(t('cause_' + c))}</option>`).join('')}
          </select>
        </label>
        <label class="f-other" hidden>${esc(t('cause_other').replace('…', ''))}
          <input data-f="cause" type="text" placeholder="${esc(t('otherPh'))}">
        </label>
        <label class="f-food" hidden>${esc(t('food'))}
          <input data-f="food" type="text" placeholder="${esc(t('foodPh'))}">
        </label>
        <button class="btn ok-btn" data-act="close" type="button">${esc(t('done'))}</button>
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
    <div class="card basal-card">
      <label>${esc(t('basal'))}
        <input class="dose" data-day="basal" type="text" inputmode="decimal" placeholder="—" autocomplete="off" dir="ltr">
      </label>
      <div class="day-total" id="dayTotal"></div>
    </div>
    <div id="saveState" class="savestate"></div>
    <p class="muted small center swipe-hint">⇆ ${esc(t('swipeHint'))}</p>`;
  if (swipeDir) { $('#view').classList.remove('slide-l', 'slide-r'); void $('#view').offsetWidth; $('#view').classList.add(swipeDir); swipeDir = null; }
  SLOTS.forEach(k => updateSlotUI($(`.slot[data-slot="${k}"]`)));

  state.unwatch = store.watchDay(state.date, data => {
    if (saveTimer) return;               // ne pas écraser une saisie en cours
    fillEntry(data);
  });
}

function readSlot(card) {
  const g = f => $(`[data-f="${f}"]`, card).value;
  const causeKey = g('causeKey');
  return {
    v: num(g('v')), c: num(g('c')), u: num(g('u')), d: num(g('d')), causeKey,
    cause: causeKey === 'other' ? g('cause').trim() : '',
    food: FOOD_CAUSES.includes(causeKey) ? g('food').trim() : ''
  };
}

function fillEntry(data) {
  for (const k of SLOTS) {
    const card = $(`.slot[data-slot="${k}"]`); if (!card) continue;
    const s = normSlot(data?.slots?.[k]);
    for (const f of ['v', 'd', 'c', 'u', 'causeKey', 'cause', 'food']) {
      const inp = $(`[data-f="${f}"]`, card);
      if (document.activeElement !== inp) inp.value = s[f] ?? '';
    }
    updateSlotUI(card);
  }
  const b = $('[data-day=basal]');
  if (b && document.activeElement !== b) b.value = data?.basal ?? '';
  updateDayTotal();
}

// Total d'insuline du jour = doses de repas + corrections + lente
function dayInsulin(day) {
  if (!day) return null;
  let rapid = 0, corr = 0, any = false;
  for (const k of SLOTS) {
    const s = day.slots?.[k]; if (!s) continue;
    if (s.d != null) { rapid += s.d; any = true; }
    if (s.u != null) { corr += s.u; any = true; }
  }
  const basal = day.basal ?? null;
  if (basal != null) any = true;
  return any ? { rapid, corr, basal: basal ?? 0, total: rapid + corr + (basal ?? 0) } : null;
}
function updateDayTotal() {
  const el = $('#dayTotal'); if (!el) return;
  const ins = dayInsulin(collectDay());
  el.innerHTML = ins ? `${esc(t('dayTotal'))} : <b>${r1(ins.total)} U</b>
    <small>(${esc(t('rapidAvg'))} ${r1(ins.rapid)} · ${esc(t('corrAvg'))} ${r1(ins.corr)} · ${esc(t('basalAvg'))} ${r1(ins.basal)})</small>` : '';
}

function showExtra(card, on) { $('.extra', card).hidden = !on; updateSlotUI(card); }

// Met à jour couleurs, badge, champs conditionnels et résumé compact d'une carte.
function updateSlotUI(card) {
  const s = readSlot(card);
  const lv = level(s.v), out = lv === 'low' || lv === 'high';
  const open = !$('.extra', card).hidden;

  card.classList.toggle('out', out);
  $('[data-f=v]', card).className = 'val ' + lv;
  $('[data-f=c]', card).className = 'val small ' + level(s.c);
  const badge = $('.badge', card);
  badge.textContent = lv === 'low' ? t('hypo') : lv === 'high' ? t('hyper') : '';
  badge.className = 'badge ' + lv;

  $('.f-other', card).hidden = s.causeKey !== 'other';
  $('.f-food', card).hidden = !FOOD_CAUSES.includes(s.causeKey);

  // Résumé (panneau fermé + correction déjà saisie)
  const sum = $('.summary', card), more = $('.more', card);
  if (!open && hasFix(s)) {
    const parts = [];
    if (s.c != null) parts.push(`<span dir="ltr">${arrow()} <b class="${level(s.c)}">${s.c}</b></span>`);
    if (s.u != null) parts.push(`<span><b>${s.u}</b> ${esc(t('unitsShort'))}</span>`);
    const ct = causeText(s);
    if (ct.base) parts.push(`<span>${esc(ct.base)}${ct.food ? ` : <b>${esc(ct.food)}</b>` : ''}</span>`);
    sum.innerHTML = parts.join('<i>·</i>') + `<em>${esc(t('edit'))}</em>`;
    sum.hidden = false; more.hidden = true;
  } else {
    sum.hidden = true; more.hidden = false;
    more.textContent = open ? t('hideCorr') : out ? t('addFix') : t('addCorr');
    more.classList.toggle('alert', !open && out);
  }
}

function collectDay() {
  const slots = {}; let any = false;
  for (const k of SLOTS) {
    const s = readSlot($(`.slot[data-slot="${k}"]`));
    if (s.v != null || s.d != null || hasFix(s)) {
      const o = { v: s.v, d: s.d, c: s.c, u: s.u, causeKey: s.causeKey };
      if (s.cause) o.cause = s.cause;
      if (s.food) o.food = s.food;
      slots[k] = o; any = true;
    }
  }
  const basal = num($('[data-day=basal]')?.value);
  if (basal != null) any = true;
  return any ? { date: state.date, slots, basal, updatedAt: new Date().toISOString() } : null;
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
function goDate(d, anim = null) { flushSave(); state.date = d; swipeDir = anim; renderEntry(); }

// Glissement horizontal sur la page de saisie : jour suivant / précédent
let swipeDir = null, touch0 = null;
app.addEventListener('touchstart', e => {
  if (state.view !== 'entry' || e.touches.length !== 1) { touch0 = null; return; }
  touch0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
}, { passive: true });
app.addEventListener('touchend', e => {
  if (!touch0 || state.view !== 'entry') return;
  const dx = e.changedTouches[0].clientX - touch0.x, dy = e.changedTouches[0].clientY - touch0.y;
  const fast = Date.now() - touch0.t < 700; touch0 = null;
  if (!fast || Math.abs(dx) < 70 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
  const rtl = state.lang === 'ar';
  // LTR : glisser vers la gauche = jour suivant ; en arabe c'est l'inverse
  const next = rtl ? dx > 0 : dx < 0;
  document.activeElement?.blur?.();
  goDate(addDays(state.date, next ? 1 : -1), dx < 0 ? 'slide-l' : 'slide-r');
}, { passive: true });

/* ---------- Historique ---------- */
function computeStats(days) {
  let n = 0, sum = 0, low = 0, high = 0, ok = 0, units = 0;
  const per = Object.fromEntries(SLOTS.map(k => [k, { n: 0, sum: 0 }]));
  for (const d of days) for (const k of SLOTS) {
    const s = d.slots?.[k]; if (!s) continue;
    if (s.u != null) units += s.u;
    const v = s.v; if (v == null) continue;
    n++; sum += v; per[k].n++; per[k].sum += v;
    const lv = level(v); if (lv === 'low') low++; else if (lv === 'high') high++; else ok++;
  }
  const ins = days.map(dayInsulin).filter(Boolean);
  const avg = f => ins.length ? ins.reduce((s, x) => s + x[f], 0) / ins.length : null;
  return {
    insDays: ins.length, insTotal: avg('total'), insRapid: avg('rapid'), insCorr: avg('corr'), insBasal: avg('basal'),
    n, low, high, ok, units,
    mean: n ? Math.round(sum / n) : null,
    pctOk: n ? Math.round(ok * 100 / n) : null,
    perSlot: Object.fromEntries(SLOTS.map(k => [k, per[k].n ? Math.round(per[k].sum / per[k].n) : null]))
  };
}
function statsHTML(s) {
  return `<div class="stats">
    <div><b>${s.n}</b><span>${esc(t('st_n'))}</span></div>
    <div><b>${s.mean ?? '—'}</b><span>${esc(t('st_mean'))} (mg/dL)</span></div>
    <div><b>${s.pctOk == null ? '—' : s.pctOk + '%'}</b><span>${esc(t('st_ok'))}</span></div>
    <div class="r"><b>${s.low}</b><span>${esc(t('st_low', { low: state.settings.low }))}</span></div>
    <div class="r"><b>${s.high}</b><span>${esc(t('st_high', { high: state.settings.high }))}</span></div>
  </div>`;
}
function cellHTML(raw) {
  const s = normSlot(raw);
  if (s.v == null && s.d == null && !hasFix(s)) return '<span class="empty">—</span>';
  let h = s.v != null ? `<span class="v ${level(s.v)}">${s.v}</span>` : '<span class="empty">—</span>';
  if (s.c != null) h += ` <span class="arr">${arrow()}</span> <span class="v ${level(s.c)}">${s.c}</span>`;
  const doses = [];
  if (s.d != null) doses.push(`${esc(t('doseLbl'))} ${s.d} U`);
  if (s.u != null) doses.push(`${esc(t('corrShort'))} ${s.u} U`);
  if (doses.length) h += `<div class="utag">${doses.join(' · ')}</div>`;
  const ct = causeText(s);
  if (ct.base) h += `<div class="cause">${esc(ct.base)}${ct.food ? ` : <b class="food">${esc(ct.food)}</b>` : ''}</div>`;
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
      <thead><tr><th>${esc(t('date'))}</th>${SLOTS.map(k => `<th>${esc(t('short_' + k))}</th>`).join('')}<th>${esc(t('insulinCol'))}</th></tr></thead>
      <tbody>${list.map(d => `<tr data-date="${d}">
        <td class="d"><b>${ddmm(d)}</b><small>${esc(weekday(d, 'short'))}</small></td>
        ${SLOTS.map(k => `<td>${cellHTML(map[d]?.slots?.[k])}</td>`).join('')}<td>${insCell(map[d])}</td></tr>`).join('')}
      </tbody></table></div>`;
}

/* ---------- HbA1c ---------- */
function hbaDelta(a, b) { return a && b ? Math.round((a.value - b.value) * 10) / 10 : null; }
function fmtDelta(d) { return d == null ? '—' : (d > 0 ? '+' : '') + d; }

async function renderHba() {
  const v = $('#view');
  v.innerHTML = `<div class="muted center">${esc(t('loading'))}</div>`;
  const list = await store.listHba();          // du plus récent au plus ancien
  if (state.view !== 'hba') return;
  const [last, prev] = list;
  const diff = hbaDelta(last, prev);
  const shown = state.hbaAll ? list : list.slice(0, 3);
  v.innerHTML = `
    <h2 class="title">${esc(t('hbaTitle'))}</h2>
    ${last ? `<div class="hba-compare card">
      <div><span>${esc(t('hbaLast'))}</span><b>${last.value}%</b><small>${ddmmyyyy(last.date)}</small></div>
      <div><span>${esc(t('hbaPrev'))}</span><b>${prev ? prev.value + '%' : '—'}</b><small>${prev ? ddmmyyyy(prev.date) : ''}</small></div>
      <div><span>${esc(t('hbaDiff'))}</span><b class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}" dir="ltr">${fmtDelta(diff)}</b><small>${diff == null ? '' : 'pts'}</small></div>
    </div>` : ''}
    ${list.length ? `<div class="card">
      <h3>${esc(t('hbaChart'))}</h3>
      <div class="chart-wrap" dir="ltr"><canvas id="hbaCanvas"></canvas><div class="chart-tip" hidden></div></div>
    </div>` : ''}
    <form class="card" id="hbaForm">
      <h3>${esc(t('hbaAdd'))}</h3>
      <div class="grid2">
        <label>${esc(t('date'))}<input type="date" id="hbaDate" value="${todayISO()}" required></label>
        <label>${esc(t('hbaValue'))}<input type="text" inputmode="decimal" id="hbaVal" placeholder="7.2" required dir="ltr"></label>
      </div>
      <button class="btn primary" type="submit">${esc(t('add'))}</button>
    </form>
    <div class="card" id="growthCard"></div>
    <div class="card">
      <h3>${esc(t('hbaHistory'))}</h3>
      ${list.length ? `<ul class="hba-list">${shown.map((h, i) => {
        const d = hbaDelta(h, list[i + 1]);
        return `<li><span class="d">${ddmmyyyy(h.date)}</span><b>${h.value}%</b>
          <span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}" dir="ltr">${d == null ? '' : (d > 0 ? '▲ +' : d < 0 ? '▼ ' : '= ') + d}</span>
          <button class="link danger" data-del="${esc(h.id)}">${esc(t('del'))}</button></li>`;
      }).join('')}</ul>
      ${list.length > 3 ? `<button class="link" data-act="hbaToggle">${esc(state.hbaAll ? t('seeLess') : t('seeAll', { n: list.length }))}</button>` : ''}`
      : `<p class="muted center">${esc(t('hbaNone'))}</p>`}
    </div>`;

  // Courbe + info-bulle (clic / toucher / survol souris)
  const cv = $('#hbaCanvas');
  if (cv) {
    const wrap = cv.parentElement;
    const pts = drawHbaChart(cv, list, { width: wrap.clientWidth, height: 210, labels: false });
    const tip = $('.chart-tip', wrap);
    const nearest = e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 24;
      for (const q of pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
      return best;
    };
    const showTip = e => {
      const q = nearest(e);
      cv.style.cursor = q ? 'pointer' : 'default';
      if (!q) { tip.hidden = true; return; }
      tip.innerHTML = `<b>${q.p.value}%</b> · ${ddmmyyyy(q.p.date)}`;
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(q.x, 60), wrap.clientWidth - 60) + 'px';
      tip.style.top = q.y + 'px';
    };
    cv.addEventListener('click', showTip);
    cv.addEventListener('mousemove', showTip);
    cv.addEventListener('mouseleave', () => { tip.hidden = true; cv.style.cursor = 'default'; });
  }

  renderGrowth();

  $('#hbaForm').addEventListener('submit', async e => {
    e.preventDefault();
    const val = num($('#hbaVal').value);
    if (val == null || val < 3 || val > 20) return toast(t('badHba'));
    await store.addHba({ date: $('#hbaDate').value, value: Math.round(val * 10) / 10 });
    setTimeout(renderHba, 150);
  });
}

/* ---------- Poids et taille ---------- */
async function renderGrowth() {
  const box = $('#growthCard'); if (!box) return;
  const list = await store.listGrowth();
  if (state.view !== 'hba' || !$('#growthCard')) return;
  const shown = state.growthAll ? list : list.slice(0, 3);
  box.innerHTML = `
    <h3>${esc(t('growthTitle'))}</h3>
    <form id="growthForm">
      <div class="grid3">
        <label>${esc(t('date'))}<input type="date" id="gDate" value="${todayISO()}" required></label>
        <label>${esc(t('weight'))}<input type="text" inputmode="decimal" id="gW" placeholder="27.5" dir="ltr"></label>
        <label>${esc(t('height'))}<input type="text" inputmode="decimal" id="gH" placeholder="128" dir="ltr"></label>
      </div>
      <button class="btn primary" type="submit">${esc(t('addGrowth'))}</button>
    </form>
    ${list.length ? `<ul class="hba-list growth-list">${shown.map(g => `<li>
        <span class="d">${ddmmyyyy(g.date)}<small>${esc(fmtAge(g.date))}</small></span>
        <span><b dir="ltr">${g.weight ?? '—'}</b> kg · <b dir="ltr">${g.height ?? '—'}</b> cm</span>
        <button class="link danger" data-gdel="${esc(g.id)}">${esc(t('del'))}</button></li>`).join('')}</ul>
      ${list.length > 3 ? `<button class="link" data-act="growthToggle">${esc(state.growthAll ? t('seeLess') : t('seeAll', { n: list.length }))}</button>` : ''}`
      : `<p class="muted center">${esc(t('growthNone'))}</p>`}`;
  $('#growthForm').addEventListener('submit', async e => {
    e.preventDefault();
    const w = num($('#gW').value), h = num($('#gH').value);
    if ((w == null && h == null) || (w != null && (w < 5 || w > 150)) || (h != null && (h < 50 || h > 220))) return toast(t('badGrowth'));
    await store.addGrowth({ date: $('#gDate').value, weight: r1(w), height: r1(h) });
    setTimeout(renderGrowth, 150);
  });
}

/* ---------- Rapport PDF (téléchargement direct) ---------- */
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
      <button class="btn primary" data-act="pdf">${esc(t('generate'))}</button>
    </div>`;
  ensureLibs().catch(() => {});        // précharge les bibliothèques PDF
}

function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }

async function buildPdf() {
  const from = $('#pFrom').value, to = $('#pTo').value;
  if (!from || !to || from > to) return;
  state.pFrom = from; state.pTo = to;
  const withHba = $('#pHba').checked, withEmpty = $('#pEmpty').checked;
  const busy = $('#busy'); busy.textContent = t('pdfMaking'); busy.hidden = false;
  const stage = $('#pdf-stage');
  try {
    const days = await store.getDays(from, to);
    const map = Object.fromEntries(days.map(d => [d.date, d]));
    const st = computeStats(days);
    const hbaAllList = withHba ? (await store.listHba()).filter(h => h.date <= to) : [];
    const [last, prev] = hbaAllList;
    const diff = hbaDelta(last, prev);
    const rows = dateRange(from, to).filter(d => withEmpty || map[d]);

    // Croissance + insuline par visite (doses moyennes des 30 jours avant chaque mesure)
    const growth = (await store.listGrowth()).filter(g => g.date <= to);          // récent → ancien
    const visits = growth.slice(0, 6);
    let visitRows = [];
    if (visits.length) {
      const oldest = addDays(visits[visits.length - 1].date, -30);
      const allDays = await store.getDays(oldest < from ? oldest : from, to);
      visitRows = visits.map(g => {
        const win = allDays.filter(d => d.date > addDays(g.date, -30) && d.date <= g.date);
        const ins = win.map(dayInsulin).filter(Boolean);
        const tdd = ins.length ? ins.reduce((s, x) => s + x.total, 0) / ins.length : null;
        const bmi = g.weight && g.height ? g.weight / ((g.height / 100) ** 2) : null;
        return { g, tdd, perKg: tdd != null && g.weight ? tdd / g.weight : null, bmi };
      });
    }
    const lastG = growth.find(g => g.weight != null);
    const lastH = growth.find(g => g.height != null);
    const child = state.settings.childName;

    stage.innerHTML = ''; stage.dir = state.lang === 'ar' ? 'rtl' : 'ltr'; stage.lang = state.lang;
    stage.hidden = false;
    window.scrollTo(0, 0);
    const pages = [];

    const newPage = first => {
      const p = el(`<div class="pdf-page">
        ${first ? `<div class="pp-head">
            <div>
              <h1>${esc(t('pdfTitle'))}</h1>
              ${child ? `<div><b>${esc(t('patient'))} :</b> ${esc(child)}</div>` : ''}
              <div><b>${esc(t('period'))} :</b> <span dir="ltr">${ddmmyyyy(from)} – ${ddmmyyyy(to)}</span></div>
              <div><b>${esc(t('targets'))} :</b> <span dir="ltr">${state.settings.low} – ${state.settings.high} mg/dL</span></div>
            </div>
            <div class="pp-gen">${esc(t('generatedOn'))} ${ddmmyyyy(todayISO())}</div>
          </div>`
        : `<div class="pp-head small"><b>${esc(t('pdfTitle'))}</b>${child ? ` · ${esc(child)}` : ''} · <span dir="ltr">${ddmmyyyy(from)} – ${ddmmyyyy(to)}</span></div>`}
        <div class="pp-body"></div>
        <div class="pp-foot"></div>
      </div>`);
      stage.appendChild(p); pages.push(p);
      return p.querySelector('.pp-body');
    };
    // Marge de sécurité de 30 px : le rendu du PDF peut être un peu plus haut que la mesure
    // (polices, zoom de l'écran…) ; sans elle, la dernière ligne risque d'être coupée.
    const SAFE = 30;
    const overflows = body => {
      const last = body.lastElementChild; if (!last) return false;
      const bottom = last.getBoundingClientRect().bottom - body.getBoundingClientRect().top;
      return bottom > body.clientHeight - SAFE;
    };

    // Page 1 : résumé (HbA1c, statistiques, courbe)
    let body = newPage(true);
    const boxes = el(`<div class="pp-boxes"></div>`);
    if (withHba) boxes.appendChild(el(`<div class="pp-box">
      <h3>${esc(t('hbaTitle'))}</h3>
      <table><tr><td>${esc(t('hbaLast'))}</td><td><b>${last ? last.value + '%' : '—'}</b> ${last ? `<small>(${ddmmyyyy(last.date)})</small>` : ''}</td></tr>
      <tr><td>${esc(t('hbaPrev'))}</td><td><b>${prev ? prev.value + '%' : '—'}</b> ${prev ? `<small>(${ddmmyyyy(prev.date)})</small>` : ''}</td></tr>
      <tr><td>${esc(t('hbaDiff'))}</td><td><b dir="ltr">${fmtDelta(diff)}</b></td></tr></table>
    </div>`));
    boxes.appendChild(el(`<div class="pp-box">
      <h3>${esc(t('st_mean'))} / ${esc(t('st_n'))}</h3>
      <table>
        <tr><td>${esc(t('st_n'))}</td><td><b>${st.n}</b></td></tr>
        <tr><td>${esc(t('st_mean'))}</td><td><b>${st.mean ?? '—'}</b> mg/dL</td></tr>
        <tr><td>${esc(t('st_ok'))}</td><td><b>${st.pctOk == null ? '—' : st.pctOk + '%'}</b></td></tr>
        <tr><td>${esc(t('st_low', { low: state.settings.low }))}</td><td><b class="red">${st.low}</b></td></tr>
        <tr><td>${esc(t('st_high', { high: state.settings.high }))}</td><td><b class="red">${st.high}</b></td></tr>
      </table>
    </div>`));
    const perKgPeriod = st.insTotal != null && lastG ? st.insTotal / lastG.weight : null;
    boxes.appendChild(el(`<div class="pp-box">
      <h3>${esc(t('insulinBox'))}</h3>
      <table>
        ${state.settings.birthDate ? `<tr><td>${esc(t('age'))}</td><td><b>${esc(fmtAge(to))}</b></td></tr>` : ''}
        <tr><td>${esc(t('weight'))}</td><td><b>${lastG ? lastG.weight : '—'}</b> ${lastG ? `<small>(${ddmmyyyy(lastG.date)})</small>` : ''}</td></tr>
        <tr><td>${esc(t('height'))}</td><td><b>${lastH ? lastH.height : '—'}</b> ${lastH ? `<small>(${ddmmyyyy(lastH.date)})</small>` : ''}</td></tr>
        <tr><td>${esc(t('avgDaily'))}</td><td><b>${st.insTotal == null ? '—' : r1(st.insTotal) + ' ' + esc(t('perDay'))}</b></td></tr>
        ${st.insTotal == null ? '' : `<tr><td></td><td><small>${esc(t('rapidAvg'))} ${r1(st.insRapid)} · ${esc(t('corrAvg'))} ${r1(st.insCorr)} · ${esc(t('basalAvg'))} ${r1(st.insBasal)}</small></td></tr>`}
        <tr><td>${esc(t('perKg'))}</td><td><b>${perKgPeriod == null ? '—' : r2(perKgPeriod)}</b></td></tr>
      </table>
    </div>`));
    body.appendChild(boxes);

    const row2 = el(`<div class="pp-boxes"></div>`);
    if (withHba && hbaAllList.length) {
      const cv = document.createElement('canvas');
      drawHbaChart(cv, hbaAllList, { width: 440, height: 160, dpr: 2 });
      row2.appendChild(el(`<div class="pp-box"><h3>${esc(t('hbaChart'))}</h3><img src="${cv.toDataURL('image/png')}" width="440" height="160" dir="ltr"></div>`));
    }
    if (visitRows.length) {
      row2.appendChild(el(`<div class="pp-box pp-chart">
        <h3>${esc(t('visitsTitle'))}</h3>
        <table class="pp-visits">
          <tr><th>${esc(t('date'))}</th><th>${esc(t('age'))}</th><th>${esc(t('weight'))}</th><th>${esc(t('height'))}</th><th>${esc(t('bmi'))}</th><th>${esc(t('perDay'))}</th><th>${esc(t('perKg'))}</th></tr>
          ${visitRows.map(r => `<tr><td>${ddmmyyyy(r.g.date)}</td><td>${esc(fmtAge(r.g.date, true))}</td><td>${r.g.weight ?? '—'}</td><td>${r.g.height ?? '—'}</td>
            <td>${r.bmi == null ? '—' : r1(r.bmi)}</td><td>${r.tdd == null ? '—' : r1(r.tdd)}</td><td><b>${r.perKg == null ? '—' : r2(r.perKg)}</b></td></tr>`).join('')}
        </table>
        <p class="pp-note">${esc(t('insulinNote'))}</p>
      </div>`));
    }
    if (row2.children.length) body.appendChild(row2);

    // Tableau des mesures, réparti sur autant de pages que nécessaire
    const thead = `<thead><tr><th>${esc(t('date'))}</th>${SLOTS.map(k => `<th>${esc(t('slot_' + k))}</th>`).join('')}<th class="ins">${esc(t('insulinCol'))}</th></tr></thead>`;
    const newTable = b => { const tb = el(`<table class="pp-table">${thead}<tbody></tbody></table>`); b.appendChild(tb); return tb; };
    let table = newTable(body);
    for (const d of rows) {
      const tr = el(`<table><tbody><tr><td class="d"><b>${ddmm(d)}</b> <small>${esc(weekday(d, 'short'))}</small></td>
        ${SLOTS.map(k => `<td>${cellHTML(map[d]?.slots?.[k])}</td>`).join('')}<td>${insCell(map[d])}</td></tr></tbody></table>`).querySelector('tr');
      table.tBodies[0].appendChild(tr);
      if (overflows(body)) {
        tr.remove();
        if (!table.tBodies[0].rows.length) table.remove();
        body = newPage(false); table = newTable(body);
        table.tBodies[0].appendChild(tr);
      }
    }
    const tail = () => el(`<div class="pp-tail">
      <table class="pp-table"><tfoot><tr><td>${esc(t('avgRow'))}</td>${SLOTS.map(k => `<td>${st.perSlot[k] ?? '—'}</td>`).join('')}<td class="ins">${st.insTotal == null ? '—' : r1(st.insTotal)}</td></tr></tfoot></table>
      <p class="pp-legend">${esc(t('legend'))}</p></div>`);
    let tl = tail(); body.appendChild(tl);
    if (overflows(body)) { tl.remove(); body = newPage(false); body.appendChild(tail()); }

    pages.forEach((p, i) => { p.querySelector('.pp-foot').textContent = `${t('page')} ${i + 1} / ${pages.length}`; });

    const name = (child || 'glycemie').replace(/[^\p{L}\p{N}_-]+/gu, '_');
    await pagesToPdf(pages, `Glycemie_${name}_${from}_${to}.pdf`);
    toast(t('pdfDone'));
  } catch (e) {
    console.error(e);
    toast(t('pdfErr') + (e.message || e));
  } finally {
    stage.innerHTML = ''; stage.hidden = true; busy.hidden = true;
  }
}

/* ---------- Réglages ---------- */
function renderSettings() {
  const s = state.settings;
  $('#view').innerHTML = `
    <form class="card" id="setForm">
      <h3>${esc(t('nav_settings'))}</h3>
      <div class="grid2">
        <label>${esc(t('childName'))}<input type="text" id="sName" value="${esc(s.childName)}"></label>
        <label>${esc(t('birthDate'))}<input type="date" id="sBirth" value="${esc(s.birthDate || '')}"></label>
      </div>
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
    </div>
    <p class="muted small center" id="appVersion"></p>`;

  getSwVersion().then(v => { const e = $('#appVersion'); if (e && v) e.textContent = `${t('version')} ${v}`; });

  $('#setForm').addEventListener('submit', e => {
    e.preventDefault();
    const low = Number($('#sLow').value), high = Number($('#sHigh').value);
    if (!(low < high)) return toast(t('badThresholds'));
    state.settings = { childName: $('#sName').value.trim(), birthDate: $('#sBirth').value || '', low, high };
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

/* ================= Mises à jour de l'application ================= */
let swReg = null;
function getSwVersion() {
  const ctl = navigator.serviceWorker?.controller;
  if (!ctl) return Promise.resolve(null);
  return new Promise(res => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => res(e.data);
    ctl.postMessage('version', [ch.port2]);
    setTimeout(() => res(null), 1500);
  });
}
function refreshUpdateBanner() {
  const b = $('#update-banner');
  const waiting = swReg?.waiting && navigator.serviceWorker.controller;
  b.hidden = !waiting;
  if (waiting) b.innerHTML = `<span>${esc(t('updateAvail'))}</span><button data-act="doUpdate">${esc(t('updateNow'))}</button>`;
}
async function setupSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try { swReg = await navigator.serviceWorker.register('sw.js'); } catch { return; }
  refreshUpdateBanner();
  swReg.addEventListener('updatefound', () => {
    const w = swReg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed') refreshUpdateBanner(); });
  });
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;   // pas de rechargement à la toute première installation
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !hadController) return; reloading = true; location.reload();
  });
  // Vérifie s'il existe une nouvelle version à chaque retour sur l'app
  document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) swReg.update().catch(() => {}); });
}
$('#update-banner').addEventListener('click', e => {
  if (e.target.closest('[data-act=doUpdate]') && swReg?.waiting) { flushSave(); swReg.waiting.postMessage('skipWaiting'); }
});

/* ================= Événements (délégation) ================= */
app.addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { flushSave(); state.view = tab.dataset.tab; return render(); }

  const row = e.target.closest('tr[data-date]');
  if (row) { state.date = row.dataset.date; state.view = 'entry'; return render(); }

  const lang = e.target.closest('[data-setlang]');
  if (lang) { flushSave(); return setLang(lang.dataset.setlang); }

  const gdel = e.target.closest('[data-gdel]');
  if (gdel) { if (confirm(t('confirmDel'))) { await store.delGrowth(gdel.dataset.gdel); setTimeout(renderGrowth, 150); } return; }

  const del = e.target.closest('[data-del]');
  if (del) { if (confirm(t('confirmDel'))) { await store.delHba(del.dataset.del); setTimeout(renderHba, 150); } return; }

  const act = e.target.closest('[data-act]')?.dataset.act;
  const card = e.target.closest('.slot');
  switch (act) {
    case 'lang': flushSave(); return setLang(state.lang === 'fr' ? 'ar' : 'fr');
    case 'prev': return goDate(addDays(state.date, -1), state.lang === 'ar' ? 'slide-l' : 'slide-r');
    case 'next': return goDate(addDays(state.date, 1), state.lang === 'ar' ? 'slide-r' : 'slide-l');
    case 'today': return goDate(todayISO());
    case 'toggle': return showExtra(card, $('.extra', card).hidden);
    case 'close': flushSave(); return showExtra(card, false);
    case 'hbaToggle': state.hbaAll = !state.hbaAll; return renderHba();
    case 'growthToggle': state.growthAll = !state.growthAll; return renderGrowth();
    case 'p3m': $('#pTo').value = todayISO(); $('#pFrom').value = addDays(addMonths(todayISO(), -3), 1); return;
    case 'p1m': $('#pTo').value = todayISO(); $('#pFrom').value = addDays(addMonths(todayISO(), -1), 1); return;
    case 'pdf': return buildPdf();
    case 'export': return downloadBackup();
    case 'logout': flushSave(); return store.logout();
  }
});

app.addEventListener('input', e => {
  if (e.target.dataset.f) { updateSlotUI(e.target.closest('.slot')); updateDayTotal(); scheduleSave(); }
  else if (e.target.dataset.day) { updateDayTotal(); scheduleSave(); }
});

app.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'datePick' && e.target.value) return goDate(e.target.value);
  if (id === 'hFrom' || id === 'hTo') {
    const f = $('#hFrom').value, to = $('#hTo').value;
    if (f && to && f <= to) { state.hFrom = f; state.hTo = to; renderHistory(); }
  }
});

app.addEventListener('focusout', e => { if (e.target.dataset?.f || e.target.dataset?.day) flushSave(); });
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
window.addEventListener('online', updateNet);
window.addEventListener('offline', updateNet);

/* ================= Démarrage ================= */
applyLang();
setupSW();

store.init(async u => {
  state.user = u;
  if (u) {
    const cached = localStorage.getItem('glycemie_settings');
    if (cached) try { state.settings = { ...state.settings, ...JSON.parse(cached) }; } catch {}
    render();
    const s = await store.getSettings();
    if (s && (navigator.onLine || !store.isCloud)) {
      state.settings = s; localStorage.setItem('glycemie_settings', JSON.stringify(s));
      if (!saveTimer) render();
    }
  } else {
    render();
  }
}).catch(err => {
  console.error(err);
  app.innerHTML = `<div class="login"><div class="card"><p class="error">${esc(t('loadErr'))}</p></div></div>`;
});
