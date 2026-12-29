// ---------- WhatsApp ----------
function buildMessage(r) {
  const s = db.settings, p = r.patient, L = rxText(r.language), advice = prescriptionAdvice(r.advice, r.language);
  let t = `🦷 *${s.clinic}*\n${s.doc}${s.qual ? ', ' + s.qual : ''}\n${s.phone ? '📞 ' + s.phone + '\n' : ''}`;
  t += `\n*${L.prescription}* — *${L.date}:* ${r.date}\n*${L.patient}:* ${p.name}${p.age ? ', ' + p.age + ' ' + L.years : ''}\n`;
  const allergyStatus = allergyLabel(p, r.language);
  if (allergyStatus) t += `*${L.allergies}:* ${allergyStatus}\n`;
  if (r.dx) t += `*${L.diagnosis}:* ${r.dx}\n`;
  t += `\n*${L.medicines}*\n`;
  r.meds.forEach((m, i) => {
    const details = [
      m.generic ? L.generic + ': ' + m.generic : '',
      m.strength ? L.strength + ': ' + m.strength : '',
      m.dose ? L.dosage + ': ' + m.dose : '',
      m.route ? L.route + ': ' + medicineRouteLabel(m.route, r.language) : '',
      (m.frequency || m.f) ? L.frequency + ': ' + (m.frequency || m.f) : '',
      (m.duration || m.d) ? L.duration + ': ' + (m.duration || m.d) : '',
      m.quantity ? L.quantity + ': ' + m.quantity : ''
    ].filter(Boolean).join(' · ');
    const instructions = m.instructions || m.i || '';
    t += `${i + 1}. *${m.n}* — ${details}${instructions ? '\n    _' + L.instructions + ': ' + instructions + '_' : ''}\n`;
  });
  if (advice) t += `\n*${L.advice}*\n${advice}\n`;
  if (r.follow) t += `\n📅 *${L.nextVisit}:* ${fmtDate(r.follow)}\n`;
  return t + `\n${L.footer}! 😊`;
}
const shortMsg = r => `Hello ${r.patient.name}, please find your prescription from ${db.settings.clinic} attached.\n— ${db.settings.doc}`;
const openWA = (r, text) => window.open('https://wa.me/' + normPhone(r.patient.phone) + '?text=' + encodeURIComponent(text), '_blank');

// A prescription must carry the doctor's registration number and the clinic phone.
function clinicReady() {
  const s = db.settings;
  if ((s.reg || '').trim() && (s.phone || '').trim()) return true;
  toast('Add the registration number and clinic phone in Settings first'); showTab('settings'); $((s.reg || '').trim() ? 'sPhone' : 'sReg').focus();
  return false;
}
function validate(needPhone) {
  if (!clinicReady()) return null;
  const r = curRx();
  if (!r.patient.name) { toast('Enter the patient name'); return null }
  if (!r.meds.length) { toast('Add at least one medicine'); return null }
  const issues = medicineIssues(r.meds);
  if (issues.length) { toast('Complete all required medicine fields and resolve duplicates before continuing'); $('warns').focus(); return null }
  const recordIssues = patientRecordIssues(r.patient);
  if (recordIssues.length) {
    toast(recordIssues[0]);
    $('pMedicalStatus').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return null;
  }
  if (needPhone && normPhone(r.patient.phone).length < 10) { toast('Enter a valid WhatsApp number'); return null }
  return r;
}
function persist(r) {
  r.id = Date.now();
  if (hasClinicalMeasurements(r.patient)) r.patient.vitalsRecordedAt = new Date(r.id).toISOString();
  const pt = upsertPatient(r.patient);
  r.patientUid = pt.uid; r.uid = uuid(); r.sent = false; mark(r);
  db.rx.unshift(r); save(); renderPatientSelect(); renderPatients(); return r;
}
const markSent = r => { r.sent = true; mark(r); save() };

let lastPDF = null;
// Opens the patient's WhatsApp chat (their number) first, then prepares the PDF to attach.
async function deliverPDF(r) {
  const ok = openWA(r, shortMsg(r));
  if (!ok) toast('Pop-up blocked — allow pop-ups for this page, then try again');
  const blob = await makePDF(r), name = fileName(r);
  const where = await storeFile(blob, name, true);
  lastPDF = { blob, name };
  showAttach(r, name, where);
  return !!ok;
}
function showAttach(r, name, where) {
  $('atTo').textContent = '+' + normPhone(r.patient.phone);
  $('atFile').textContent = name;
  $('atWhere').textContent = where === 'folder' ? 'in your prescriptions folder' : 'in your Downloads folder';
  $('atShare').classList.toggle('hide', !(navigator.canShare && navigator.canShare({ files: [new File([lastPDF.blob], name, { type: 'application/pdf' })] })));
  $('attach').classList.add('on');
}
$('atClose').onclick = () => $('attach').classList.remove('on');
$('atShare').onclick = async () => {
  if (!lastPDF) return;
  try { await navigator.share({ files: [new File([lastPDF.blob], lastPDF.name, { type: 'application/pdf' })], title: 'Prescription' }) } catch (e) { }
};
$('atAgain').onclick = () => { if (!lastPDF) return; const a = document.createElement('a'); a.href = URL.createObjectURL(lastPDF.blob); a.download = lastPDF.name; a.click() };
async function sendPDF(r) {
  if (await deliverPDF(r)) markSent(r);
}
let busy = false;
const guard = fn => async () => { if (busy) return; busy = true; try { await fn() } finally { busy = false } };
const needConsent = () => { if ($('consent').checked) return false; toast('Tick the box to confirm the patient agrees to receive it on WhatsApp'); $('consent').focus(); return true };
$('sendPDF').onclick = guard(async () => { const r = validate(true); if (!r || needConsent()) return; persist(r); $('consent').checked = false; await sendPDF(r) });
$('sendTxt').onclick = guard(async () => {
  const r = validate(true); if (!r || needConsent()) return;
  await getFolder(true); persist(r);
  if (openWA(r, buildMessage(r))) { markSent(r); showDone('Chat opened') } else toast('Pop-up blocked — allow pop-ups for this page');
  $('consent').checked = false;
  storeFile(await makePDF(r), fileName(r), false);
});
$('saveOnly').onclick = guard(async () => {
  const r = validate(false); if (!r) return;
  await getFolder(true); persist(r);
  const where = await storeFile(await makePDF(r), fileName(r), true);
  showDone(where === 'folder' ? 'Saved to folder' : 'PDF downloaded');
});
$('print').onclick = () => { if (validate(false)) window.print() };
$('clear').onclick = () => {
  ['pName', 'pPhone', 'pAge', 'pAll', 'dx', 'advice', 'follow', 'pBpSystolic', 'pBpDiastolic', 'pGlucose', 'pHbA1c'].forEach(i => $(i).value = '');
  $('pAllStatus').value = 'unknown';
  $('pDiabetes').value = 'unknown';
  $('pHypertension').value = 'unknown';
  $('pGlucoseType').value = '';
  $('pMedicalStatus').textContent = 'Blood pressure and glucose readings are saved with this visit. The app does not interpret or classify results.';
  syncAllergyInput(false);
  selectedDiagnosisIds.clear();
  activeDiagnosisCategory = 'all'; activeMedicineCategory = 'all';
  $('dxSearch').value = ''; $('medCatalogSearch').value = '';
  $('pSel').value = ''; meds = []; renderMeds(); renderDiagnosisCatalog(); renderMedicineCatalog(); renderPaper();
};

