// ---------- patients / history ----------
const ICON = n => `<svg class="ic" aria-hidden="true"><use href="icons.svg#${n}"/></svg>`;
const PAGE = 15;
const LIST = { pPage: 1, hPage: 1 };
const skeleton = (n = 5) => '<div aria-busy="true" aria-label="Loading">' + Array.from({ length: n }, () => '<div class="skel skelrow"></div>').join('') + '</div>';
const loading = () => CLOUD_ON && !CLOUD.ready;
const pager = (shown, total, key, fn) => total > shown ? `<div class="pager"><span>Showing ${shown} of ${total}</span><button class="btn sec" data-more="${key}">Show more</button></div>` : (total > PAGE ? `<div class="pager"><span>Showing all ${total}</span></div>` : '');
function bindMore(host, key, fn) { host.querySelectorAll(`[data-more="${key}"]`).forEach(b => b.onclick = () => { LIST[key]++; fn() }) }

function renderPatients() {
  const host = $('pList'); if (loading()) { host.innerHTML = skeleton(); return }
  const q = $('pSearch').value.trim().toLowerCase();
  const all = db.patients.map((p, i) => ({ p, i })).filter(({ p }) => (p.name + ' ' + p.phone).toLowerCase().includes(q));
  const list = all.slice(0, LIST.pPage * PAGE);
  host.innerHTML = all.length ? `<div class="tablewrap"><table><tr><th>Name</th><th>Phone</th><th>Medical history &amp; latest readings</th><th></th></tr>` + list.map(({ p, i }, n) =>
    `<tr class="fi" style="animation-delay:${Math.min(n, 12) * 40}ms"><td><b>${esc(p.name)}</b></td><td>${esc(p.phone)}</td><td class="patient-medical-summary">${esc(patientMedicalSummary(p))}</td><td style="white-space:nowrap"><button class="btn sec" data-use="${i}">New Rx</button> <button class="btn x" data-delpt="${i}" title="Delete patient" aria-label="Delete patient ${esc(p.name)}" style="padding:8px 10px">${ICON('trash-2')}</button></td></tr>`).join('') + '</table></div>' + pager(list.length, all.length, 'pPage') :
    `<p class="note">${q ? 'No patients match your search.' : 'No patients yet. They are added automatically when you save a prescription.'}</p>`;
  host.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { fillPatient(db.patients[b.dataset.use]); showTab('new') });
  host.querySelectorAll('[data-delpt]').forEach(b => b.onclick = () => delPatient(+b.dataset.delpt));
  bindMore(host, 'pPage', renderPatients);
}
$('pSearch').oninput = () => { LIST.pPage = 1; renderPatients() };
// deletes are "soft": the database keeps the row (deleted_at) and the audit trail
function queueDelete(table, o) { if (CLOUD_ON && o.uid) { (db._del = db._del || []).push({ t: table, id: o.uid }) } }
function delRx(i) {
  const r = db.rx[i]; if (!r || !confirm(`Delete the prescription for ${r.patient.name} (${r.date})?`)) return;
  db.rx.splice(i, 1); queueDelete('prescriptions', r); save(); renderHistory(); toast('Prescription deleted');
}
function delPatient(i) {
  const p = db.patients[i]; if (!p || !confirm(`Delete patient ${p.name}? Their past prescriptions are kept.`)) return;
  db.patients.splice(i, 1); queueDelete('patients', p); save(); renderPatientSelect(); renderPatients(); toast('Patient deleted');
}
const HF = { q: '', status: 'all', sort: 'new' };
function historyRows() {
  const q = HF.q.trim().toLowerCase();
  let rows = db.rx.map((r, i) => ({ r, i })).filter(({ r }) => {
    if (HF.status === 'opened' && !r.sent) return false;
    if (HF.status === 'saved' && r.sent) return false;
    return !q || (r.patient.name + ' ' + r.patient.phone + ' ' + (r.dx || '') + ' ' + r.meds.map(m => m.n).join(' ') + ' ' + patientMedicalSummary(r.patient || {})).toLowerCase().includes(q);
  });
  rows.sort((a, b) => HF.sort === 'new' ? b.r.id - a.r.id : a.r.id - b.r.id);
  return rows;
}
function renderHistory() {
  const host = $('hList'); if (loading()) { host.innerHTML = skeleton(); return }
  const all = historyRows(), list = all.slice(0, LIST.hPage * PAGE);
  host.innerHTML = all.length ? `<div class="tablewrap"><table><tr><th>Date</th><th>Patient</th><th>Diagnosis</th><th>Medicines</th><th>Medical record</th><th></th></tr>` + list.map(({ r, i }, n) =>
    `<tr class="fi" style="animation-delay:${Math.min(n, 12) * 40}ms"><td>${esc(r.date)}${r.demo ? ' <span class="pill">sample</span>' : ''}<br>${r.sent ? '<span class="pill ok">opened in WhatsApp</span>' : '<span class="pill">saved</span>'}</td><td><b>${esc(r.patient.name)}</b></td><td>${esc(r.dx) || '—'}</td><td>${r.meds.map(m => esc(m.n)).join(', ')}</td><td class="patient-medical-summary">${esc(patientMedicalSummary(r.patient || {}))}</td>
    <td style="white-space:nowrap"><button class="btn wa" data-pdf="${i}" style="padding:8px 14px;animation:none">Send PDF</button> <button class="btn sec" data-txt="${i}" style="padding:8px 12px">Text</button> <button class="btn x" data-delrx="${i}" title="Delete" aria-label="Delete prescription for ${esc(r.patient.name)}" style="padding:8px 10px">${ICON('trash-2')}</button></td></tr>`).join('') + '</table></div>' + pager(list.length, all.length, 'hPage') :
    `<p class="note">${db.rx.length ? 'No prescriptions match your filters.' : 'No prescriptions yet. Write one on the New Prescription tab.'}</p>`;
  const guardSend = r => {
    if (!clinicReady()) return false;
    const issues = medicineIssues(r.meds || []);
    if (issues.length) {
      toast('This older prescription is incomplete for safe sharing. Review it in a new prescription before sending.');
      return false;
    }
    return confirm(`Confirm that ${r.patient.name} agrees to receive this prescription on WhatsApp.`);
  };
  host.querySelectorAll('[data-pdf]').forEach(b => b.onclick = guard(async () => { const r = db.rx[b.dataset.pdf]; if (!r || !guardSend(r)) return; if (await deliverPDF(r)) markSent(r); renderHistory() }));
  host.querySelectorAll('[data-delrx]').forEach(b => b.onclick = () => delRx(+b.dataset.delrx));
  host.querySelectorAll('[data-txt]').forEach(b => b.onclick = () => { const r = db.rx[b.dataset.txt]; if (!r || !guardSend(r)) return; openWA(r, buildMessage(r)); markSent(r); renderHistory() });
  bindMore(host, 'hPage', renderHistory);
}
$('hSearch').oninput = e => { HF.q = e.target.value; LIST.hPage = 1; renderHistory() };
$('hStatus').onchange = e => { HF.status = e.target.value; LIST.hPage = 1; renderHistory() };
$('hSort').onchange = e => { HF.sort = e.target.value; LIST.hPage = 1; renderHistory() };

// ---------- settings ----------
const SF = { clinic: 'sClinic', doc: 'sDoc', qual: 'sQual', reg: 'sReg', addr: 'sAddr', phone: 'sPhone', cc: 'sCC' };
const loadSettings = () => Object.entries(SF).forEach(([k, id]) => $(id).value = db.settings[k] || '');
$('sSave').onclick = () => {
  const v = Object.fromEntries(Object.entries(SF).map(([k, id]) => [k, $(id).value.trim()]));
  if (!v.clinic || !v.doc) { toast('Clinic name and doctor name are required'); return }
  if (v.cc && !/^\d{1,3}$/.test(v.cc)) { toast('Country code must be digits only, e.g. 91'); return }
  if (v.phone && v.phone.replace(/\D/g, '').length < 7) { toast('Enter a valid clinic phone number'); return }
  Object.assign(db.settings, v); mark(db.settings); save(); renderPaper(); showDone('Settings saved');
};