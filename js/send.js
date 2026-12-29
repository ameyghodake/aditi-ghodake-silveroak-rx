// ---------- WhatsApp ----------
function buildMessage(r) {
  const s = db.settings, p = r.patient;
  let t = `🦷 *${s.clinic}*\n${s.doc}${s.qual ? ', ' + s.qual : ''}\n${s.phone ? '📞 ' + s.phone + '\n' : ''}`;
  t += `\n*Prescription* — ${r.date}\n*Patient:* ${p.name}${p.age ? ', ' + p.age + ' yrs' : ''}\n`;
  const allergyStatus = p.allergies === 'No known allergies'
    ? 'No known allergies recorded — clinician confirmation required'
    : p.allergies
      ? `Known allergies: ${p.allergies} — clinician review required`
      : 'Not recorded — verify before prescribing';
  t += `*Allergy status:* ${allergyStatus}\n`;
  if (r.dx) t += `*Diagnosis:* ${r.dx}\n`;
  t += `\n*Medicines*\n`;
  r.meds.forEach((m, i) => {
    const details = [m.generic ? 'Generic: ' + m.generic : '', m.strength ? 'Strength: ' + m.strength : '', m.dose ? 'Dosage: ' + m.dose : '', m.route ? 'Route: ' + m.route : '', (m.frequency || m.f) ? 'Frequency: ' + (m.frequency || m.f) : '', (m.duration || m.d) ? 'Duration: ' + (m.duration || m.d) : '', m.quantity ? 'Qty: ' + m.quantity : ''].filter(Boolean).join(' · ');
    const instructions = m.instructions || m.i || '';
    t += `${i + 1}. *${m.n}* — ${details}${instructions ? '\n    _' + instructions + '_' : ''}\n`;
  });
  if (r.advice) t += `\n*Advice*\n${r.advice}\n`;
  if (r.follow) t += `\n📅 *Next visit:* ${fmtDate(r.follow)}\n`;
  return t + `\nGet well soon! 😊`;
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
function confirmAllergyReview(patient) {
  const value = String(patient.allergies || '').trim();
  const message = value === 'No known allergies'
    ? 'No known allergies has been recorded. Confirm this status with the patient before proceeding.'
    : value
      ? 'Known allergy information is recorded. Confirm it has been reviewed by the prescribing clinician.'
      : 'Allergy status is not recorded. Confirm this limitation has been reviewed before proceeding.';
  return confirm(message);
}
function validate(needPhone) {
  if (!clinicReady()) return null;
  let r = curRx();
  if (!r.patient.name) { toast('Enter the patient name'); return null }
  if (reconcilePatientAllergies(r.patient)) return null;
  r = curRx();
  if (!r.meds.length) { toast('Add at least one medicine'); return null }
  const issues = medicineIssues(r.meds);
  if (issues.length) { toast('Complete all required medicine fields and resolve duplicates before continuing'); $('warns').focus(); return null }
  if ($('pAllStatus').value === 'known' && !$('pAll').value.trim()) { toast('Enter the recorded allergy details'); $('pAll').focus(); return null }
  if (!confirmAllergyReview(r.patient)) return null;
  if (needPhone && normPhone(r.patient.phone).length < 10) { toast('Enter a valid WhatsApp number'); return null }
  return r;
}
function persist(r) {
  const pt = upsertPatient(r.patient);
  r.patientUid = pt.uid; r.uid = uuid(); r.id = Date.now(); r.sent = false; mark(r);
  db.rx.unshift(r); save(); renderPatientSelect(); return r;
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
  // validate() or the history guard has already required an explicit allergy review.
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
  ['pName', 'pPhone', 'pAge', 'pAll', 'dx', 'advice', 'follow'].forEach(i => $(i).value = '');
  $('pAllStatus').value = 'unknown';
  syncAllergyInput(false);
  $('pSel').value = ''; meds = []; renderMeds(); renderPaper();
};

