// Couche de données : Firebase (synchronisée) si configuré, sinon stockage local.
import { firebaseConfig } from '../firebase-config.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const isCloud = !!(firebaseConfig && firebaseConfig.apiKey);

const DEFAULT_SETTINGS = { childName: '', low: 70, high: 180 };
let auth, authMod, db, fs, user = null;

/* ---------- Mode local ---------- */
const LKEY = 'glycemie_local_v1';
function lload() {
  try { return JSON.parse(localStorage.getItem(LKEY)) || { settings: {}, days: {}, hba: [] }; }
  catch { return { settings: {}, days: {}, hba: [] }; }
}
function lsave(d) { localStorage.setItem(LKEY, JSON.stringify(d)); }

/* ---------- Initialisation / compte ---------- */
export async function init(onUser) {
  if (!isCloud) { onUser({ local: true }); return; }
  const { initializeApp } = await import(FB + 'firebase-app.js');
  authMod = await import(FB + 'firebase-auth.js');
  fs = await import(FB + 'firebase-firestore.js');
  const app = initializeApp(firebaseConfig);
  auth = authMod.getAuth(app);
  // Cache persistant : l'app fonctionne hors ligne et synchronise au retour du réseau.
  db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() })
  });
  authMod.onAuthStateChanged(auth, u => { user = u; onUser(u ? { email: u.email } : null); });
}
export const login  = (e, p) => authMod.signInWithEmailAndPassword(auth, e, p);
export const signup = (e, p) => authMod.createUserWithEmailAndPassword(auth, e, p);
export const logout = () => isCloud ? authMod.signOut(auth) : null;

const uref = (...p) => fs.doc(db, 'users', user.uid, ...p);
const ucol = (...p) => fs.collection(db, 'users', user.uid, ...p);
const swallow = err => console.error(err);

/* ---------- Réglages ---------- */
export async function getSettings() {
  if (!isCloud) return { ...DEFAULT_SETTINGS, ...lload().settings };
  try {
    const s = await fs.getDoc(uref('meta', 'settings'));
    return { ...DEFAULT_SETTINGS, ...(s.exists() ? s.data() : {}) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) {
  if (!isCloud) { const d = lload(); d.settings = s; lsave(d); return; }
  fs.setDoc(uref('meta', 'settings'), s).catch(swallow);
}

/* ---------- Journées de mesures ---------- */
// Format d'un jour : { date: 'AAAA-MM-JJ', slots: { jeun: { v, c, cause }, ... } }
export function watchDay(date, cb) {
  if (!isCloud) { cb(lload().days[date] || null); return () => {}; }
  return fs.onSnapshot(uref('days', date), s => cb(s.exists() ? s.data() : null), swallow);
}
export function saveDay(date, data) {
  if (!isCloud) {
    const d = lload();
    if (data) d.days[date] = data; else delete d.days[date];
    lsave(d); return;
  }
  // Pas d'await : hors ligne, la promesse ne se résout qu'au retour du réseau.
  (data ? fs.setDoc(uref('days', date), data) : fs.deleteDoc(uref('days', date))).catch(swallow);
}
export async function getDays(from, to) {
  if (!isCloud) {
    return Object.values(lload().days).filter(d => d.date >= from && d.date <= to);
  }
  const q = fs.query(ucol('days'), fs.where('date', '>=', from), fs.where('date', '<=', to));
  const snap = await fs.getDocs(q);
  return snap.docs.map(d => d.data());
}

/* ---------- HbA1c ---------- */
export async function listHba() {
  let list;
  if (!isCloud) list = lload().hba;
  else list = (await fs.getDocs(ucol('hba1c'))).docs.map(d => ({ id: d.id, ...d.data() }));
  return list.sort((a, b) => b.date.localeCompare(a.date));
}
export async function addHba(entry) {
  if (!isCloud) {
    const d = lload(); d.hba.push({ id: String(Date.now()), ...entry }); lsave(d); return;
  }
  fs.addDoc(ucol('hba1c'), entry).catch(swallow);
}
export async function delHba(id) {
  if (!isCloud) { const d = lload(); d.hba = d.hba.filter(h => h.id !== id); lsave(d); return; }
  fs.deleteDoc(uref('hba1c', id)).catch(swallow);
}

/* ---------- Sauvegarde JSON ---------- */
export async function exportAll() {
  return {
    app: 'carnet-glycemie', version: 1, exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    days: await getDays('0000-01-01', '9999-12-31'),
    hba1c: (await listHba()).map(({ id, ...rest }) => rest)
  };
}
export async function importAll(obj) {
  if (!obj || obj.app !== 'carnet-glycemie' || !Array.isArray(obj.days)) throw new Error('bad');
  if (!isCloud) {
    const d = lload();
    if (obj.settings) d.settings = obj.settings;
    obj.days.forEach(x => { d.days[x.date] = x; });
    const known = new Set(d.hba.map(h => h.date + '|' + h.value));
    (obj.hba1c || []).forEach((h, i) => {
      if (!known.has(h.date + '|' + h.value)) d.hba.push({ id: Date.now() + '_' + i, ...h });
    });
    lsave(d); return;
  }
  if (obj.settings) saveSettings(obj.settings);
  const existing = new Set((await listHba()).map(h => h.date + '|' + h.value));
  const ops = [
    ...obj.days.map(x => b => b.set(uref('days', x.date), x)),
    ...(obj.hba1c || []).filter(h => !existing.has(h.date + '|' + h.value))
      .map(h => b => b.set(fs.doc(ucol('hba1c')), h))
  ];
  for (let i = 0; i < ops.length; i += 400) {          // lots de 400 écritures max
    const batch = fs.writeBatch(db);
    ops.slice(i, i + 400).forEach(op => op(batch));
    batch.commit().catch(swallow);
  }
}
