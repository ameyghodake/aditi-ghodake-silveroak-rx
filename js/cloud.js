// ---------- cloud: Supabase login + database sync ----------
const anyDirty = () => db.patients.some(p => p._dirty) || db.rx.some(r => r._dirty) || !!db.settings._dirty || !!(db._del && db._del.length);
function setPill(state, msg) {
  const p = $('syncPill'); if (!p) return;
  const m = { ok: ['● Synced', 'pill ok'], pending: ['● Saving…', 'pill warn'], syncing: ['● Saving…', 'pill warn'], error: ['● Offline — will retry', 'pill err'] }[state];
  p.textContent = m[0]; p.className = m[1]; p.title = msg || '';
}
let syncTimer = null;
function scheduleSync() { clearTimeout(syncTimer); setPill('pending'); syncTimer = setTimeout(syncNow, 700) }
async function syncNow() {
  if (!CLOUD.sb || !CLOUD.clinic || CLOUD.busy) return;
  CLOUD.busy = true; setPill('syncing'); let ok = false;
  try {
    const sb = CLOUD.sb, cid = CLOUD.clinic;
    // parents first (patients), then prescriptions. A record's flag is cleared only if it wasn't edited meanwhile.
    const dp = db.patients.filter(p => p._dirty), vp = dp.map(p => p._dirty);
    if (dp.length) {
      const { error } = await sb.from('patients').upsert(dp.map(p => ({ id: p.uid, clinic_id: cid, name: p.name, phone: p.phone || '', age: String(p.age || ''), gender: p.gender || '', allergies: p.allergies || '' })));
      if (error) throw error; dp.forEach((p, i) => { if (p._dirty === vp[i]) delete p._dirty });
    }
    const dr = db.rx.filter(r => r._dirty), vr = dr.map(r => r._dirty);
    if (dr.length) {
      const { error } = await sb.from('prescriptions').upsert(dr.map(r => ({ id: r.uid, clinic_id: cid, patient_id: r.patientUid || null, rx_time: new Date(r.id).toISOString(), patient: { ...r.patient, _prescriptionLanguage: r.language === 'mr' ? 'mr' : 'en' }, diagnosis: r.dx || '', meds: r.meds, advice: r.advice || '', follow_up: r.follow || null, sent: !!r.sent })));
      if (error) throw error; dr.forEach((r, i) => { if (r._dirty === vr[i]) delete r._dirty });
    }
    if (db.settings._dirty) {
      const v = db.settings._dirty, { _dirty, ...s } = db.settings;
      const { error } = await sb.from('clinic_settings').upsert({ clinic_id: cid, settings: s });
      if (error) throw error; if (db.settings._dirty === v) delete db.settings._dirty;
    }
    const dels = (db._del || []).slice();
    for (const t of ['prescriptions', 'patients']) {
      const ids = dels.filter(d => d.t === t).map(d => d.id);
      if (ids.length) { const { error } = await sb.from(t).update({ deleted_at: new Date().toISOString() }).in('id', ids); if (error) throw error }
    }
    db._del = (db._del || []).filter(d => !dels.includes(d));
    ok = true; CLOUD.fails = 0; CLOUD.lastSync = Date.now(); clearTimeout(CLOUD.retry); setPill('ok');
  } catch (e) {
    setPill('error', e && e.message || String(e)); logError('sync', e);
    // bounded exponential backoff with jitter: 5s, 10s, 20s ... capped at 5 minutes; stops being "fresh" but never gives up
    CLOUD.fails = (CLOUD.fails || 0) + 1;
    const wait = Math.min(300000, 5000 * 2 ** Math.min(CLOUD.fails - 1, 6)) * (0.8 + Math.random() * 0.4);
    clearTimeout(CLOUD.retry); CLOUD.retry = setTimeout(syncNow, wait); CLOUD.nextRetry = Date.now() + wait;
  }
  CLOUD.busy = false; writeCache();
  if (ok && anyDirty()) scheduleSync();
}
async function fetchAll(make) {
  const out = [];
  for (let from = 0; ; from += 1000) { const { data, error } = await make().range(from, from + 999); if (error) throw error; out.push(...data); if (data.length < 1000) break }
  return out;
}
async function loadAll() {
  const sb = CLOUD.sb;
  const r1 = await sb.rpc('bootstrap_clinic', { p_name: DEFAULTS.clinic }); if (r1.error) throw r1.error;
  const cid = CLOUD.clinic = r1.data;
  const r2 = await sb.from('clinic_settings').select('settings').eq('clinic_id', cid).maybeSingle(); if (r2.error) throw r2.error;
  const pts = await fetchAll(() => sb.from('patients').select('*').eq('clinic_id', cid).is('deleted_at', null).order('created_at').order('id'));
  const rxs = await fetchAll(() => sb.from('prescriptions').select('*').eq('clinic_id', cid).is('deleted_at', null).order('rx_time', { ascending: false }).order('id'));
  const loadedPatients = pts.map(p => ({
    uid: p.id, name: p.name, phone: p.phone, age: p.age, gender: p.gender,
    allergies: p.allergies || '',
    allergyStatus: p.allergies === 'No known allergies' ? 'none' : p.allergies ? 'known' : 'unknown',
    diabetesStatus: 'unknown', hypertensionStatus: 'unknown',
    bpSystolic: '', bpDiastolic: '', glucoseType: '', glucoseValue: '', hba1c: '', vitalsRecordedAt: ''
  }));
  const loadedRx = rxs.map(x => {
    const patient = { ...(x.patient || {}) };
    const language = patient._prescriptionLanguage === 'mr' ? 'mr' : 'en';
    delete patient._prescriptionLanguage;
    return {
      uid: x.id, id: Date.parse(x.rx_time),
      date: new Date(x.rx_time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      patientUid: x.patient_id, patient, language, dx: x.diagnosis || '',
      meds: x.meds || [], advice: x.advice || '', follow: x.follow_up || '', sent: !!x.sent
    };
  });
  // Patient table columns are intentionally unchanged. Rebuild the latest known
  // medical-history snapshot from prescription.patient JSON, newest encounter first.
  const patientById = new Map(loadedPatients.map(patient => [patient.uid, patient]));
  for (const record of loadedRx) {
    const profile = patientById.get(record.patientUid);
    if (!profile) continue;
    const snapshot = record.patient || {};
    if (profile.allergyStatus === 'unknown' && snapshot.allergyStatus && snapshot.allergyStatus !== 'unknown') profile.allergyStatus = snapshot.allergyStatus;
    if (!profile.allergies && snapshot.allergies) profile.allergies = snapshot.allergies;
    if (profile.diabetesStatus === 'unknown' && snapshot.diabetesStatus && snapshot.diabetesStatus !== 'unknown') profile.diabetesStatus = snapshot.diabetesStatus;
    if (profile.hypertensionStatus === 'unknown' && snapshot.hypertensionStatus && snapshot.hypertensionStatus !== 'unknown') profile.hypertensionStatus = snapshot.hypertensionStatus;
    if (!profile.bpSystolic && snapshot.bpSystolic && snapshot.bpDiastolic) {
      profile.bpSystolic = snapshot.bpSystolic;
      profile.bpDiastolic = snapshot.bpDiastolic;
    }
    if (!profile.glucoseValue && snapshot.glucoseValue && snapshot.glucoseType) {
      profile.glucoseType = snapshot.glucoseType;
      profile.glucoseValue = snapshot.glucoseValue;
    }
    if (!profile.hba1c && snapshot.hba1c) profile.hba1c = snapshot.hba1c;
    if (!profile.vitalsRecordedAt && snapshot.vitalsRecordedAt) profile.vitalsRecordedAt = snapshot.vitalsRecordedAt;
  }
  const nd = {
    settings: { ...DEFAULTS, ...Object.fromEntries(Object.entries((r2.data && r2.data.settings) || {}).filter(([, v]) => v)) },
    patients: loadedPatients,
    rx: loadedRx,
    _del: []
  };
  // re-apply work that was saved locally but never reached the server (closed tab while offline)
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
    if (c) {
      const up = (list, o) => { const i = list.findIndex(x => x.uid === o.uid); if (i >= 0) list[i] = o; else list.push(o) };
      (c.patients || []).filter(p => p._dirty).forEach(p => up(nd.patients, p));
      (c.rx || []).filter(r => r._dirty).forEach(r => up(nd.rx, r));
      if (c.settings && c.settings._dirty) nd.settings = { ...nd.settings, ...c.settings };
      (c._del || []).forEach(d => { nd._del.push(d); const L = d.t === 'patients' ? nd.patients : nd.rx, i = L.findIndex(x => x.uid === d.id); if (i >= 0) L.splice(i, 1) });
      nd.rx.sort((a, b) => b.id - a.id);
    }
  } catch (e) { }
  db = nd;
}
// merge a backup file / old local data into the current database
function importDb(d) {
  const real = (d.rx || []).filter(r => !r.demo);
  (d.patients || []).filter(p => !p.demo).forEach(p => upsertPatient({
    name: p.name, phone: p.phone || '', age: p.age || '', gender: p.gender || '', allergies: p.allergies || '',
    allergyStatus: p.allergyStatus || (p.allergies === 'No known allergies' ? 'none' : p.allergies ? 'known' : 'unknown'),
    diabetesStatus: p.diabetesStatus || 'unknown', hypertensionStatus: p.hypertensionStatus || 'unknown',
    bpSystolic: p.bpSystolic || '', bpDiastolic: p.bpDiastolic || '',
    glucoseType: p.glucoseType || '', glucoseValue: p.glucoseValue || '', hba1c: p.hba1c || '',
    vitalsRecordedAt: p.vitalsRecordedAt || ''
  }));
  let added = 0;
  real.forEach(r => {
    if (!r.patient || !r.patient.name || !Array.isArray(r.meds)) return;
    if (db.rx.some(x => x.id === r.id && x.patient.name === r.patient.name)) return;
    const pt = upsertPatient({ ...r.patient });
    db.rx.push(mark({ uid: uuid(), id: r.id || Date.now(), date: r.date, language: r.language === 'mr' ? 'mr' : 'en', patientUid: pt.uid, patient: r.patient, dx: r.dx || '', meds: r.meds, advice: r.advice || '', follow: r.follow || '', sent: !!r.sent })); added++;
  });
  db.rx.sort((a, b) => b.id - a.id); save(); renderPatientSelect(); renderPatients(); renderHistory(); renderReports();
  toast(`Imported ${added} prescription(s)`);
}
function offerMigration() {
  try {
    const raw = localStorage.getItem(LS); if (!raw || localStorage.getItem(LS + '.migrated')) return;
    const d = JSON.parse(raw), n = (d.rx || []).filter(r => !r.demo).length; if (!n) return;
    if (confirm(`Found ${n} prescription(s) saved earlier in this browser. Upload them to the clinic database?`)) { importDb(d); localStorage.setItem(LS + '.migrated', '1') }
  } catch (e) { }
}
function refreshAll() {
  ['pName', 'pPhone', 'pAge', 'pAll', 'dx', 'advice', 'follow', 'pSel', 'pBpSystolic', 'pBpDiastolic', 'pGlucose', 'pHbA1c'].forEach(i => $(i).value = '');
  $('pAllStatus').value = 'unknown';
  $('pDiabetes').value = 'unknown'; $('pHypertension').value = 'unknown'; $('pGlucoseType').value = '';
  $('pMedicalStatus').textContent = 'Blood pressure and glucose readings are saved with this visit. The app does not interpret or classify results.';
  syncAllergyInput(false);
  meds = [];
  renderMeds(); renderPatientSelect(); loadSettings(); renderPaper(); refreshFolderLabel(); showTab('new');
}

// --- login screen ---
let authMode = 'in';
function setAuthMsg(t, kind) { const m = $('aMsg'); m.textContent = t || ''; m.className = 'amsg' + (kind === 'ok' ? ' ok' : '') + (t ? '' : ' hide') }
function showAuth(mode = 'in', msg = '') {
  authMode = mode; $('auth').classList.remove('hide');
  const T = { in: ['Sign in', 'Sign in to open prescriptions'], up: ['Create account', 'First-time setup — create the owner account'], reset: ['Send reset link', 'Enter your email and we’ll send a reset link'], recover: ['Set new password', 'Choose a new password (8+ characters)'] }[mode];
  $('aGo').textContent = T[0]; $('authSub').textContent = T[1];
  $('aEmailWrap').classList.toggle('hide', mode === 'recover'); $('aEmail').required = mode !== 'recover';
  $('aPwWrap').classList.toggle('hide', mode === 'reset'); $('aPw').required = mode !== 'reset';
  $('aPw').autocomplete = mode === 'in' ? 'current-password' : 'new-password';
  $('aForgot').textContent = mode === 'reset' ? 'Back to sign in' : 'Forgot password?';
  $('aToggle').textContent = mode === 'up' ? 'Back to sign in' : 'Create account';
  $('aSignupWrap').classList.toggle('hide', !(window.SUPABASE_CONFIG.allowSignup) || mode === 'reset' || mode === 'recover');
  $('aForgot').parentElement.classList.toggle('hide', mode === 'recover');
  setAuthMsg(msg);
}
$('aForgot').onclick = () => showAuth(authMode === 'reset' ? 'in' : 'reset');
$('aToggle').onclick = () => showAuth(authMode === 'up' ? 'in' : 'up');
$('authForm').onsubmit = async e => {
  e.preventDefault(); if (!CLOUD.sb) return;
  const em = $('aEmail').value.trim(), pw = $('aPw').value, a = CLOUD.sb.auth;
  setAuthMsg(''); $('aGo').disabled = true;
  try {
    if (authMode === 'in') { const { error } = await a.signInWithPassword({ email: em, password: pw }); if (error) throw error }
    else if (authMode === 'up') { const { data, error } = await a.signUp({ email: em, password: pw }); if (error) throw error; if (!data.session) setAuthMsg('Check your email to confirm the account, then sign in.', 'ok') }
    else if (authMode === 'reset') { const { error } = await a.resetPasswordForEmail(em, { redirectTo: location.href.split('#')[0].split('?')[0] }); if (error) throw error; setAuthMsg('Reset link sent — check your email.', 'ok') }
    else { const { error } = await a.updateUser({ password: pw }); if (error) throw error; const { data } = await a.getSession(); if (data.session) onSignedIn(data.session.user) }
  } catch (err) { setAuthMsg(err.message || String(err)) }
  $('aGo').disabled = false;
};
async function onSignedIn(user) {
  if (CLOUD.ready && CLOUD.user && CLOUD.user.id === user.id) return;
  CLOUD.user = user; CLOUD.ready = false;
  setAuthMsg('Loading your clinic data…', 'ok');
  try { await loadAll() } catch (e) { setAuthMsg('Could not load data: ' + (e.message || e)); CLOUD.user = null; return }
  CLOUD.ready = true;
  $('auth').classList.add('hide'); setAuthMsg(''); $('aPw').value = '';
  $('acct').classList.remove('hide'); $('acctMail').textContent = user.email || ''; setPill(anyDirty() ? 'pending' : 'ok');
  refreshAll(); offerMigration(); if (anyDirty()) scheduleSync();
}
function onSignedOut() {
  CLOUD.user = null; CLOUD.clinic = null; CLOUD.ready = false;
  db = { settings: { ...DEFAULTS }, patients: [], rx: [], _del: [] };
  $('acct').classList.add('hide'); refreshAll(); showAuth('in');
}
$('signOut').onclick = async () => {
  if (anyDirty()) await syncNow();
  if (anyDirty() && !confirm('Some changes have not been saved to the database yet and will be lost. Sign out anyway?')) return;
  const k = cacheKey(); await CLOUD.sb.auth.signOut(); if (k) localStorage.removeItem(k);
};
const loadScript = (src, integrity) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous' } s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s) });
async function bootCloud() {
  showAuth('in', 'Connecting…'); $('aGo').disabled = true;
  try {
    if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js', 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7');
    const c = window.SUPABASE_CONFIG;
    CLOUD.sb = window.supabase.createClient(c.url, c.anon, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  } catch (e) { setAuthMsg('Cannot reach the server. Check your internet connection and reload. (' + (e.message || e) + ')'); return }
  $('aGo').disabled = false; setAuthMsg('');
  CLOUD.sb.auth.onAuthStateChange((ev, s) => {
    // never await Supabase calls inside this callback – defer them
    if (ev === 'PASSWORD_RECOVERY') setTimeout(() => showAuth('recover'), 0);
    else if (ev === 'SIGNED_OUT' && CLOUD.user) setTimeout(onSignedOut, 0);
    else if (ev === 'SIGNED_IN' && s && s.user && authMode !== 'recover') setTimeout(() => onSignedIn(s.user), 0);
  });
  const { data } = await CLOUD.sb.auth.getSession();
  if (data.session && authMode !== 'recover') onSignedIn(data.session.user);
}
addEventListener('online', () => { if (CLOUD.ready) syncNow() });
addEventListener('beforeunload', e => { if (CLOUD_ON && anyDirty()) { e.preventDefault(); e.returnValue = '' } });

