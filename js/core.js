const APP_VERSION = '2.1.0';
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
const DEFAULTS = { clinic: 'Silver Oak Dental Clinic', doc: 'Dr. Aditi Ghodake', qual: 'BDS', reg: '', addr: 'Ishwarpur', phone: '', cc: '91' };
// Cloud mode = Supabase keys present in config.js. Otherwise local mode (browser only).
const CLOUD_ON = !!(window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url && window.SUPABASE_CONFIG.anon);
const CLOUD = { sb: null, clinic: null, user: null, ready: false, busy: false };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) });
const mark = o => { if (CLOUD_ON) o._dirty = (o._dirty || 0) + 1; return o };   // flags a record as "not yet saved to the database"
let db;
try { db = CLOUD_ON ? null : JSON.parse(localStorage.getItem(LS) || 'null') } catch (e) { db = null }
db = db || { settings: {}, patients: [], rx: [] };
db.settings = { ...DEFAULTS, ...Object.fromEntries(Object.entries(db.settings || {}).filter(([, v]) => v)) };
const cacheKey = () => CLOUD.user ? 'dentrx.cache.' + CLOUD.user.id : null;
function writeCache() { const k = CLOUD_ON ? cacheKey() : LS; if (k) try { localStorage.setItem(k, JSON.stringify(db)) } catch (e) { } }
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

// No medication catalog is connected. Do not ship hard-coded drug or dose suggestions.
const TEMPLATES = [];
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

function allergyWarnings() {
  // No validated drug-allergy knowledge base is integrated. Never infer a match.
  const status = $('pAllStatus')?.value || ($('pAll').value.trim() ? 'known' : 'unknown');
  if (status === 'none') return ['No known allergies recorded — clinician confirmation required'];
  if (status === 'known') return ['Recorded allergy information requires clinician review'];
  return ['Allergy status not recorded — verify before signing or sharing'];
}

