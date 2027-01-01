function initClinicProfileSelectors() {
  const profile = window.SILVER_OAK_PROFILE;
  if (!profile) return;
  const doctorSelect = $('rxDoctor'), branchSelect = $('rxBranch');
  doctorSelect.innerHTML = profile.doctors.map(d => '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>').join('');
  branchSelect.innerHTML = profile.branches.map(b => '<option value="' + esc(b.id) + '">' + esc(b.name) + '</option>').join('');
  doctorSelect.value = 'aditi-ghodake';
  branchSelect.value = 'islampur';
  const refresh = () => {
    const doctor = profile.doctors.find(d => d.id === doctorSelect.value);
    $('rxDoctorQualification').textContent = doctor ? doctor.qualification : '';
    renderPaper();
  };
  doctorSelect.addEventListener('change', refresh);
  branchSelect.addEventListener('change', refresh);
  const treatmentHost = $('rxTreatments');
  treatmentHost.innerHTML = (profile.treatments || []).map((name, index) => '<label class="rx-treatment-option"><input type="checkbox" data-treatment-index="' + index + '"><span>' + esc(name) + '</span></label>').join('');
  treatmentHost.querySelectorAll('[data-treatment-index]').forEach(input => {
    input.addEventListener('change', () => {
      const name = profile.treatments[Number(input.dataset.treatmentIndex)];
      const entries = $('dx').value.split(',').map(value => value.trim()).filter(Boolean);
      const exists = entries.includes(name);
      if (input.checked && !exists) entries.push(name);
      if (!input.checked && exists) entries.splice(entries.indexOf(name), 1);
      $('dx').value = entries.join(', ');
      renderPaper();
    });
  });
  refresh();
}

// ---------- form ----------
function renderChips() {
  $('tplChips').innerHTML = TEMPLATES.map((t, i) => `<button data-i="${i}">+ ${esc(t.n)}</button>`).join('');
  $('tplChips').querySelectorAll('button').forEach(b => b.onclick = () => addMed({ ...TEMPLATES[b.dataset.i] }));
  $('dxChips').innerHTML = DX.map(d => `<button>${esc(d)}</button>`).join('');
  $('dxChips').querySelectorAll('button').forEach(b => b.onclick = () => appendText('dx', b.textContent, ', '));
  $('advChips').innerHTML = ADV.map(d => `<button>${esc(d)}</button>`).join('');
  $('advChips').querySelectorAll('button').forEach(b => b.onclick = () => appendText('advice', b.textContent, '\n'));
}
// chips must respect the same limit as typing: an over-long record is rejected by the database and stalls sync
function appendText(id, text, sep) {
  const el = $(id), next = el.value ? el.value + sep + text : text;
  if (el.maxLength > 0 && next.length > el.maxLength) { toast('This field is full'); return }
  el.value = next; renderPaper();
}
function addMed(m) { meds.push(m); lastAdded = meds.length - 1; renderMeds(lastAdded); renderPaper() }
function renderMeds(newIdx = -1) {
  $('meds').innerHTML = meds.map((m, i) => `<div class="med${i === newIdx ? ' in' : ''}"><div class="row">
   <div><label>Medicine</label><input data-k="n" data-i="${i}" aria-label="Medicine ${i + 1} name" value="${esc(m.n)}"></div>
   <div><label>Dose</label><select data-k="f" data-i="${i}" aria-label="Medicine ${i + 1} dose">${FREQ.map(f => `<option ${f === m.f ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
   <div><label>Duration</label><input data-k="d" data-i="${i}" aria-label="Medicine ${i + 1} duration" value="${esc(m.d)}"></div>
   <div><label>Instruction</label><input data-k="i" data-i="${i}" aria-label="Medicine ${i + 1} instruction" value="${esc(m.i)}"></div>
   <button class="btn x" data-del="${i}" title="Remove" aria-label="Remove medicine ${i + 1}">✕</button></div></div>`).join('');
  $('meds').querySelectorAll('[data-k]').forEach(el => el.oninput = () => { meds[el.dataset.i][el.dataset.k] = el.value; lastAdded = -1; renderPaper() });
  $('meds').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    // remove by object, not position: rows shift if another removal finishes during the animation
    const med = meds[+b.dataset.del]; b.disabled = true; b.closest('.med').classList.add('out');
    setTimeout(() => { const i = meds.indexOf(med); if (i < 0) return; meds.splice(i, 1); lastAdded = -1; renderMeds(); renderPaper() }, 230);
  });
}
$('addMed').onclick = () => addMed({ n: '', f: '1-0-1', d: '5 days', i: 'After food' });

const curPatient = () => ({ name: $('pName').value.trim(), address: $('pAddress').value.trim(), phone: $('pPhone').value.trim(), age: $('pAge').value, gender: $('pGen').value, allergies: $('pAll').value.trim() });
const selectedDoctor = () => (window.SILVER_OAK_PROFILE?.doctors || []).find(d => d.id === $('rxDoctor')?.value);
const selectedBranch = () => (window.SILVER_OAK_PROFILE?.branches || []).find(b => b.id === $('rxBranch')?.value);
const curRx = () => ({ date: today(), patient: curPatient(), doctor: selectedDoctor() || null, branch: selectedBranch() || null, dx: $('dx').value.trim(), meds: meds.filter(m => m.n.trim()), advice: $('advice').value.trim(), follow: $('follow').value });

function paperHTML(r) {
  const s = db.settings, p = r.patient;
  const doctor = r.doctor || { name: s.doc, qualification: s.qual };
  const branch = r.branch || { address: s.addr, phone: s.phone };
  return `
   <div class="hd"><img src="tooth.svg" alt="" width="30" height="30"><div class="cn">${esc(window.SILVER_OAK_PROFILE?.identity?.name || s.clinic)}</div><div class="dn">${esc(window.SILVER_OAK_PROFILE?.identity?.alternateName || "Dr Kavathekar Dental")}</div><small>${esc(window.SILVER_OAK_PROFILE?.identity?.subtitle || "")}</small>
    <div class="dn"><b>${esc(doctor.name || s.doc)}</b>${doctor.qualification ? `, ${esc(doctor.qualification)}` : ''}${!r.doctor && s.reg ? ` · ${rxText('Reg. No.')} ${esc(s.reg)}` : ''}</div>
    <small>${esc(branch.address || s.addr)}${branch.phone ? ' · ' + esc(branch.phone) : ''}</small><div class="gold"></div></div>
   <div class="meta"><span><b>${esc(p.name) || rxText('Patient name')}</b>${p.age ? `, ${esc(p.age)} ${esc(rxText('yrs'))}` : ''}${p.gender ? `, ${esc(rxText(p.gender))}` : ''}</span><span>${esc(r.date)}</span></div>
   ${p.address ? `<div class="meta"><span><b>Address:</b> ${esc(p.address)}</span></div>` : ''}
   ${p.allergies ? `<div class="meta"><span><b>${rxText('Allergies:')}</b> ${esc(p.allergies)}</span></div>` : ''}
   ${r.dx ? `<div class="meta"><span><b>${rxText('Diagnosis:')}</b> ${esc(r.dx)}</span></div>` : ''}
   <div class="rx">℞</div>
   <ol>${r.meds.map(m => `<li><b>${esc(m.n)}</b> — ${esc(m.f)} × ${esc(m.d)}<br><small>${esc(rxText(m.i))}</small></li>`).join('') || '<li style="color:#aaa;list-style:none;margin-left:-22px">' + esc(rxText('Add medicines…')) + '</li>'}</ol>
   ${r.advice ? `<div class="adv"><b>${rxText('Advice')}</b><br>${esc(rxAdviceText(r.advice)).replace(/\n/g, '<br>')}</div>` : ''}
   ${r.follow ? `<p><b>${rxText('Next visit:')}</b> ${fmtDate(r.follow)}</p>` : ''}
   <div class="sig"><b>${esc(doctor.name || s.doc)}</b><br><small>${esc(doctor.qualification || s.qual)}</small></div>
   <div class="ft">Get well soon · ${esc(window.SILVER_OAK_PROFILE?.identity?.name || s.clinic)} · Patients by appointment only</div>`;
}
function renderPaper() {
  const r = curRx(), w = allergyWarnings();
  const html = w.length ? `<div class="warn">⚠ Possible allergy conflict: <b>${w.map(esc).join(', ')}</b> — patient reports allergy to “${esc(r.patient.allergies)}”. Please review.</div>` : '';
  if ($('warns').innerHTML !== html) $('warns').innerHTML = html;
  $('paper').innerHTML = paperHTML(r);
  if (lastAdded >= 0) { const li = $('paper').querySelectorAll('ol li')[lastAdded]; if (li) li.classList.add('new'); lastAdded = -1 }
}
['pName', 'pAddress', 'pPhone', 'pAge', 'pGen', 'pAll', 'dx', 'advice', 'follow'].forEach(id => $(id).addEventListener('input', renderPaper));

function renderPatientSelect() {
  $('pDl').innerHTML = db.patients.map(p => `<option value="${esc(p.name)} (${esc(p.phone)})"></option>`).join('');
}
const pickSaved = () => {
  const v = $('pSel').value.trim().toLowerCase(); if (!v) return;
  const p = db.patients.find(x => `${x.name} (${x.phone})`.toLowerCase() === v);
  if (p) { fillPatient(p); $('pSel').blur() }
};
$('pSel').addEventListener('input', pickSaved); $('pSel').addEventListener('change', pickSaved);
function fillPatient(p) { $('pName').value = p.name; $('pAddress').value = p.address || ''; $('pPhone').value = p.phone; $('pAge').value = p.age || ''; $('pGen').value = p.gender || 'Male'; $('pAll').value = p.allergies || ''; renderPaper() }
const findPatient = p => db.patients.findIndex(x => normPhone(x.phone) === normPhone(p.phone) && x.name.toLowerCase() === p.name.toLowerCase());
// A returning patient typed by hand must not lose the allergy already on file.
function restoreAllergy() {
  const p = curPatient(); if (!p.name || p.allergies) return false;
  const saved = db.patients[findPatient(p)];
  if (!saved || !saved.allergies) return false;
  $('pAll').value = saved.allergies; renderPaper();
  toast('Recorded allergy restored. If it no longer applies, type “None”.');
  return true;
}
['pName', 'pPhone'].forEach(id => $(id).addEventListener('change', restoreAllergy));
function upsertPatient(p) {
  const i = findPatient(p);
  let obj;
  // blank incoming fields never erase recorded details
  if (i >= 0) obj = db.patients[i] = { ...db.patients[i], ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v != null)) };
  else { obj = { ...p, uid: uuid() }; db.patients.push(obj) }
  return mark(obj);
}

initClinicProfileSelectors();
