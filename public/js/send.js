// ---------- WhatsApp ----------
function buildMessage(r) {
  const s = db.settings, p = r.patient;
  let t = `🦷 *${s.clinic}*\n${s.doc}${s.qual ? ', ' + s.qual : ''}\n${s.phone ? '📞 ' + s.phone + '\n' : ''}`;
  t += `\n*${rxText('Prescription')}* — ${r.date}\n*${rxText('Patient:')}* ${p.name}${p.age ? ', ' + p.age + ' ' + rxText('yrs') : ''}\n`;
  if (r.dx) t += `*${rxText('Diagnosis:')}* ${r.dx}\n`;
  t += `\n*${rxText('Medicines')}*\n`;
  r.meds.forEach((m, i) => { t += `${i + 1}. *${m.n}* — ${m.f} × ${m.d}${m.i ? '\n    _' + rxText(m.i) + '_' : ''}\n` });
  if (r.advice) t += `\n*${rxText('Advice')}*\n${rxAdviceText(r.advice)}\n`;
  if (r.follow) t += `\n📅 *${rxText('Next visit:')}* ${fmtDate(r.follow)}\n`;
  return t + `\nGet well soon! 😊`;
}
const shortMsg = r => `Hello ${r.patient.name}, ${rxText('Please find your prescription from our clinic attached.')} ${db.settings.clinic}.\n— ${db.settings.doc}`;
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
  if (restoreAllergy()) return null;   // let the doctor review before anything is saved or sent
  const r = curRx();
  if (!r.patient.name) { toast('Enter the patient name'); return null }
  if (!r.meds.length) { toast('Add at least one medicine'); return null }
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
const allergyOk = action => { const w = allergyWarnings(); return !w.length || confirm('Allergy warning for: ' + w.join(', ') + '\n' + action + ' anyway?') };
async function sendPDF(r) { if (await deliverPDF(r)) markSent(r) }
let busy = false;
const guard = fn => async () => { if (busy) return; busy = true; try { await fn() } finally { busy = false } };
const needConsent = () => { if ($('consent').checked) return false; toast('Tick the box to confirm the patient agrees to receive it on WhatsApp'); $('consent').focus(); return true };
$('sendPDF').onclick = guard(async () => { const r = validate(true); if (!r || needConsent() || !allergyOk('Send')) return; persist(r); $('consent').checked = false; await sendPDF(r) });
$('sendTxt').onclick = guard(async () => {
  const r = validate(true); if (!r || needConsent()) return;
  if (!allergyOk('Send')) return;
  await getFolder(true); persist(r);
  if (openWA(r, buildMessage(r))) { markSent(r); showDone('Chat opened') } else toast('Pop-up blocked — allow pop-ups for this page');
  $('consent').checked = false;
  storeFile(await makePDF(r), fileName(r), false);
});
$('saveOnly').onclick = guard(async () => {
  const r = validate(false); if (!r || !allergyOk('Save')) return;
  await getFolder(true); persist(r);
  const where = await storeFile(await makePDF(r), fileName(r), true);
  showDone(where === 'folder' ? 'Saved to folder' : 'PDF downloaded');
});
$('print').onclick = () => { if (validate(false) && allergyOk('Print')) window.print() };
$('clear').onclick = () => {
  ['pName', 'pPhone', 'pAge', 'pAll', 'dx', 'advice', 'follow'].forEach(i => $(i).value = '');
  $('pSel').value = ''; meds = []; renderMeds(); renderPaper();
};

