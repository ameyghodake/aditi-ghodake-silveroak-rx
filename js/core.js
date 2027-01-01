const APP_VERSION = '2.0.0';
const $ = id => document.getElementById(id);
// ---- error boundary: nothing fails silently; the last 20 problems are kept for Settings → System status ----
const ERR_KEY = 'dentrx.errors';
function logError(where, e) {
  try {
    const l = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    l.push({ t: new Date().toISOString(), w: where, m: String((e && e.message) || e).slice(0, 300) });
    localStorage.setItem(ERR_KEY, JSON.stringify(l.slice(-20)));
  } catch (_) { }
  console.error('[' + where + ']', e);
}
addEventListener('error', ev => { logError('error', ev.error || ev.message); try { toast('Something went wrong. Your data is safe; try again or reload the page.') } catch (_) { } });
addEventListener('unhandledrejection', ev => { logError('promise', ev.reason); try { toast('Something went wrong. Your data is safe; try again or reload the page.') } catch (_) { } });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = 'dentrx.v1';
const DEFAULTS = { clinic: 'Silver Oak — Dentistry Beyond Artistry', doc: 'Dr. Aditi Ghodake', qual: 'BDS · RCT & Dental Microsurgery', reg: '', addr: 'Behind ST Stand, above Ajinkya Bazar, near Dr. Ravi Yadav Hospital, Islampur', phone: '77983 63387', cc: '91' };
// Cloud mode = Supabase keys present in config.js. Otherwise local mode (browser only).
const CLOUD_ON = !!(window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url && window.SUPABASE_CONFIG.anon);
const CLOUD = { sb: null, clinic: null, user: null, ready: false, busy: false };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) });
const mark = o => { if (CLOUD_ON) o._dirty = (o._dirty || 0) + 1; return o };   // flags a record as "not yet saved to the database"
let db, storageBlocked = false;
try { db = CLOUD_ON ? null : JSON.parse(localStorage.getItem(LS) || 'null') } catch (e) {
  db = null;
  // Keep the unreadable data for recovery before anything can overwrite it; if that fails, do not write at all.
  try { localStorage.setItem(LS + '.corrupt-' + Date.now(), localStorage.getItem(LS)) } catch (_) { storageBlocked = true }
  setTimeout(() => toast('Saved data on this device could not be read. It has not been deleted. Restore a backup or contact support.'), 0);
}
db = db || { settings: {}, patients: [], rx: [] };
db.settings = { ...DEFAULTS, ...Object.fromEntries(Object.entries(db.settings || {}).filter(([, v]) => v)) };
const cacheKey = () => CLOUD.user ? 'dentrx.cache.' + CLOUD.user.id : null;
function writeCache() {
  const k = CLOUD_ON ? cacheKey() : LS; if (!k) return;
  try {
    if (storageBlocked) throw new Error('Local storage is blocked to protect unreadable data');
    localStorage.setItem(k, JSON.stringify(db));
  } catch (e) {
    logError('storage', e);
    // deferred so this warning is not immediately replaced by a "saved" message
    setTimeout(() => toast('NOT saved on this device. Export a backup from Settings now and do not close this page.'), 0);
  }
}
const save = () => { writeCache(); if (CLOUD_ON && CLOUD.ready) scheduleSync() };
let meds = [], lastAdded = -1;

function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4200) }
function showDone(m) { $('doneMsg').textContent = m; const d = $('done'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); clearTimeout(showDone.t); showDone.t = setTimeout(() => d.classList.remove('on'), 1900) }

// button ripple
document.addEventListener('click', e => {
  const b = e.target.closest('.btn'); if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'rip';
  s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px'; b.appendChild(s); setTimeout(() => s.remove(), 650);
});

const TEMPLATES = [
  { n: 'Amoxicillin 500 mg', f: '1-1-1', d: '5 days', i: 'After food' },
  { n: 'Amoxicillin + Clavulanate 625 mg', f: '1-0-1', d: '5 days', i: 'After food' },
  { n: 'Metronidazole 400 mg', f: '1-1-1', d: '5 days', i: 'After food' },
  { n: 'Azithromycin 500 mg', f: '1-0-0', d: '3 days', i: '1 hr before food' },
  { n: 'Ibuprofen 400 mg', f: '1-1-1', d: '3 days', i: 'After food' },
  { n: 'Aceclofenac 100 + Paracetamol 325 mg', f: '1-0-1', d: '3 days', i: 'After food' },
  { n: 'Paracetamol 500 mg', f: 'SOS', d: '3 days', i: 'Max 3 tabs/day if pain' },
  { n: 'Pantoprazole 40 mg', f: '1-0-0', d: '5 days', i: 'Before breakfast' },
  { n: 'Chlorhexidine 0.2% mouthwash', f: '1-0-1', d: '7 days', i: 'Rinse 1 min, do not swallow' },
  { n: 'Benzydamine mouthwash', f: '1-1-1', d: '5 days', i: 'Gargle, do not swallow' }
];
const DX = ['Dental caries', 'Acute pulpitis', 'Pericoronitis', 'Periapical abscess', 'Post-extraction', 'Post-RCT', 'Gingivitis', 'Dry socket'];
const ADV = ['Avoid hot food/drink for 2 hours', 'Warm saline rinses 3–4 times a day', 'No spitting or rinsing for 24 hrs after extraction', 'Soft diet for 2 days', 'Brush gently with soft brush', 'Return immediately if swelling or fever'];
const FREQ = ['1-0-1', '1-1-1', '1-0-0', '0-0-1', '0-1-0', 'SOS', 'Once a day', 'Twice a day'];

// ---------- tabs ----------
const TABS = ['new', 'patients', 'history', 'reports', 'settings'];
function moveInd() {
  const b = document.querySelector('nav button.on'), i = $('ind');
  if (b) { i.style.left = b.offsetLeft + 'px'; i.style.width = b.offsetWidth + 'px' }
}
function showTab(t) {
  const viewTitles = { new: 'New prescription', patients: 'Patient directory', history: 'Prescription history', reports: 'Practice insights', settings: 'Clinic settings' };
  const viewTitle = $('viewTitle'); if (viewTitle) viewTitle.textContent = viewTitles[t] || 'Clinic workspace';
  document.querySelectorAll('nav button').forEach(x => { const on = x.dataset.t === t; x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current') });
  TABS.forEach(k => $('t-' + k).classList.toggle('hide', k !== t));
  moveInd();
  if (t === 'patients') renderPatients();
  if (t === 'history') renderHistory();
  if (t === 'reports') renderReports();
  if (t === 'settings') { refreshFolderLabel(); renderStatus() }
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => showTab(b.dataset.t));
addEventListener('resize', moveInd);
const todayLabel = $('todayLabel'); if (todayLabel) todayLabel.textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());

// ---------- helpers ----------
function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10) d = (db.settings.cc || '91') + d;
  return d;
}
const today = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDate = iso => iso ? new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

const ALLERGY_MAP = {
  penicillin: ['amoxicillin', 'ampicillin', 'clavulan', 'augmentin', 'penicillin'],
  sulfa: ['sulfa', 'cotrimoxazole', 'sulfamethoxazole'],
  nsaid: ['ibuprofen', 'aceclofenac', 'diclofenac', 'aspirin', 'naproxen'],
  aspirin: ['aspirin', 'ibuprofen', 'aceclofenac', 'diclofenac'],
  macrolide: ['azithromycin', 'erythromycin', 'clarithromycin']
};
ALLERGY_MAP.sulpha = ALLERGY_MAP.sulfa;
const ALLERGY_DRUGS = [...new Set(Object.values(ALLERGY_MAP).flat())];
function allergyWarnings() {
  const a = $('pAll').value.toLowerCase();
  if (!a.trim()) return [];
  const out = [];
  meds.forEach(m => {
    const n = m.n.toLowerCase(); if (!n) return;
    let hit = false;
    a.split(/[,;/\n]+/).map(s => s.trim()).filter(Boolean).forEach(tok => {
      if (n.includes(tok)) hit = true;
      // free text such as "allergic to amoxicillin" still names the drug
      if (ALLERGY_DRUGS.some(x => tok.includes(x) && n.includes(x))) hit = true;
      Object.keys(ALLERGY_MAP).forEach(k => { if (tok.includes(k) && ALLERGY_MAP[k].some(x => n.includes(x))) hit = true });
    });
    if (hit) out.push(m.n);
  });
  return out;
}

