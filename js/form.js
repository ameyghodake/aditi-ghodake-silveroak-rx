// ---------- prescription composer ----------
function renderChips() {
  $('tplChips').innerHTML = '<p class="note">No verified medicine catalogue is connected. Enter medicine details from a clinician-verified source; no drug or dose suggestions are provided.</p>';
  $('dxChips').innerHTML = DX.map(d => `<button type="button">${esc(d)}</button>`).join('');
  $('dxChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('dx').value = $('dx').value ? $('dx').value + ', ' + b.textContent : b.textContent; renderPaper() });
  $('advChips').innerHTML = ADV.map(d => `<button type="button">${esc(d)}</button>`).join('');
  $('advChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('advice').value += ($('advice').value ? '\n' : '') + b.textContent; renderPaper() });
}
function emptyMedicine() {
  return { n: '', generic: '', strength: '', dose: '', route: '', frequency: '', duration: '', quantity: '', instructions: '' };
}
function addMed(m = emptyMedicine()) {
  meds.push({ ...emptyMedicine(), ...m });
  lastAdded = meds.length - 1;
  renderMeds(lastAdded);
  renderPaper();
}
function medicineValue(m, key) {
  if (!m || typeof m !== 'object') return '';
  const legacy = { frequency: 'f', duration: 'd', instructions: 'i' };
  const value = m[key] || (legacy[key] ? m[legacy[key]] : '');
  return value == null ? '' : String(value);
}
function renderMeds(newIdx = -1) {
  const routes = ['', 'Oral', 'Topical', 'Buccal', 'Sublingual', 'Inhalation', 'Other'];
  const fields = [
    ['n', 'Medicine name', 'text', true],
    ['generic', 'Generic name', 'text', false],
    ['strength', 'Strength', 'text', true],
    ['dose', 'Dosage', 'text', true],
    ['route', 'Route', 'select', true],
    ['frequency', 'Frequency', 'text', true],
    ['duration', 'Duration', 'text', true],
    ['quantity', 'Quantity', 'text', true],
    ['instructions', 'Special instructions', 'text', false],
  ];
  $('meds').innerHTML = meds.map((m, i) => `
    <fieldset class="med${i === newIdx ? ' in' : ''}" data-med-index="${i}">
      <legend>Medicine ${i + 1}</legend>
      <div class="med-fields">
        ${fields.map(([key, label, type, required]) => `
          <div class="med-field ${key === 'n' || key === 'instructions' ? 'med-field-wide' : ''}">
            <label for="med-${i}-${key}">${label}${required ? ' *' : ''}</label>
            ${type === 'select'
              ? `<select id="med-${i}-${key}" data-k="${key}" data-i="${i}" ${required ? 'required' : ''}>${routes.map(route => `<option value="${route}" ${medicineValue(m, key) === route ? 'selected' : ''}>${route || 'Select route'}</option>`).join('')}</select>`
              : `<input id="med-${i}-${key}" type="text" data-k="${key}" data-i="${i}" value="${esc(medicineValue(m, key))}" maxlength="160" ${required ? 'required' : ''}>`}
          </div>`).join('')}
      </div>
      <button type="button" class="btn x med-remove" data-del="${i}" aria-label="Remove medicine ${i + 1}">Remove</button>
    </fieldset>`).join('');
  $('meds').querySelectorAll('[data-k]').forEach(el => {
    const update = () => {
      meds[Number(el.dataset.i)][el.dataset.k] = el.value;
      lastAdded = -1;
      renderPaper();
    };
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  $('meds').querySelectorAll('[data-del]').forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.del);
    meds.splice(index, 1);
    lastAdded = -1;
    renderMeds();
    renderPaper();
  }));
}
$('addMed').onclick = () => addMed();

function syncAllergyInput(render = true) {
  const status = $('pAllStatus').value;
  const known = status === 'known';
  $('pAll').disabled = !known;
  $('pAll').required = known;
  $('pAll').placeholder = known ? 'Enter documented allergy details' : 'Select Known allergies to enter details';
  if (render) renderPaper();
}
$('pAllStatus').addEventListener('change', () => syncAllergyInput());
const curPatient = () => ({
  name: $('pName').value.trim(),
  phone: $('pPhone').value.trim(),
  age: $('pAge').value,
  gender: $('pGen').value,
  allergies: $('pAllStatus').value === 'none' ? 'No known allergies' : $('pAllStatus').value === 'known' ? $('pAll').value.trim() : ''
});
const curRx = () => ({
  date: today(),
  patient: curPatient(),
  dx: $('dx').value.trim(),
  meds: meds.map(m => ({
    ...m,
    frequency: medicineValue(m, 'frequency'),
    duration: medicineValue(m, 'duration'),
    instructions: medicineValue(m, 'instructions'),
  })),
  advice: $('advice').value.trim(),
  follow: $('follow').value
});
function medicineIssues(list) {
  const issues = [];
  const required = ['n', 'strength', 'dose', 'route', 'frequency', 'duration', 'quantity'];
  list.forEach((medicine, index) => {
    const missing = required.filter(key => !medicineValue(medicine, key).trim());
    if (missing.length) issues.push(`Medicine ${index + 1}: missing ${missing.map(key => ({ n: 'name', dose: 'dosage', frequency: 'frequency', duration: 'duration', quantity: 'quantity', strength: 'strength', route: 'route' }[key] || key)).join(', ')}`);
  });
  const seen = new Set();
  list.forEach((medicine, index) => {
    const name = medicineValue(medicine, 'n').trim();
    const strength = medicineValue(medicine, 'strength').trim();
    const key = `${name.toLowerCase()}|${strength.toLowerCase()}`;
    if (name && seen.has(key)) issues.push(`Possible duplicate medicine at entry ${index + 1}: ${name}`);
    if (name) seen.add(key);
  });
  return issues;
}
function paperHTML(r) {
  const s = db.settings, p = r.patient;
  return `
   <div class="hd"><div class="cn">${esc(s.clinic)}</div>
    <div class="dn"><b>${esc(s.doc)}</b>${s.qual ? `, ${esc(s.qual)}` : ''}${s.reg ? ` · Reg. No. ${esc(s.reg)}` : ''}</div>
    <small>${esc(s.addr)}${s.phone ? ' · ' + esc(s.phone) : ''}</small><div class="gold"></div></div>
   <div class="meta"><span><b>${esc(p.name) || 'Patient name'}</b>${p.age ? `, ${esc(p.age)} yrs` : ''}${p.gender ? `, ${esc(p.gender)}` : ''}</span><span>${esc(r.date)}</span></div>
   <div class="meta allergy-status"><span><b>Allergy status:</b> ${p.allergies === 'No known allergies' ? 'No known allergies recorded — clinician confirmation required' : p.allergies ? esc(p.allergies) + ' · clinician review required' : 'Not recorded — verify before signing or sharing'}</span></div>
   ${r.dx ? `<div class="meta"><span><b>Diagnosis:</b> ${esc(r.dx)}</span></div>` : ''}
   <div class="rx">℞</div>
   <ol>${r.meds.map(m => {
     const details = [
       m.generic ? `Generic: ${m.generic}` : '',
       m.strength ? `Strength: ${m.strength}` : '',
       m.dose ? `Dosage: ${m.dose}` : '',
       m.route ? `Route: ${m.route}` : '',
       medicineValue(m, 'frequency') ? `Frequency: ${medicineValue(m, 'frequency')}` : '',
       medicineValue(m, 'duration') ? `Duration: ${medicineValue(m, 'duration')}` : '',
       m.quantity ? `Qty: ${m.quantity}` : '',
     ].filter(Boolean).join(' · ');
     const instructions = medicineValue(m, 'instructions');
     return `<li><b>${esc(m.n)}</b><br><span>${esc(details)}</span>${instructions ? `<br><small>${esc(instructions)}</small>` : ''}</li>`;
   }).join('') || '<li style="color:#aaa;list-style:none;margin-left:-22px">Add medicines…</li>'}</ol>
   ${r.advice ? `<div class="adv"><b>Advice</b><br>${esc(r.advice).replace(/\n/g, '<br>')}</div>` : ''}
   ${r.follow ? `<p><b>Next visit:</b> ${fmtDate(r.follow)}</p>` : ''}
   <div class="sig"><b>${esc(s.doc)}</b><br><small>${esc(s.qual)}</small></div>
   <div class="ft">Get well soon · ${esc(s.clinic)}</div>`;
}
function renderPaper() {
  const r = curRx();
  const issues = [...allergyWarnings(), ...medicineIssues(r.meds)];
  const html = issues.length ? `<div class="warn" role="alert"><b>Clinical review required</b><ul>${issues.map(issue => `<li>${esc(issue)}</li>`).join('')}</ul><span>No drug-interaction checking is enabled.</span></div>` : '';
  if ($('warns').innerHTML !== html) $('warns').innerHTML = html;
  $('paper').innerHTML = paperHTML(r);
  if (lastAdded >= 0) { const li = $('paper').querySelectorAll('ol li')[lastAdded]; if (li) li.classList.add('new'); lastAdded = -1 }
}
['pName', 'pPhone', 'pAge', 'pGen', 'pAll', 'dx', 'advice', 'follow'].forEach(id => $(id).addEventListener('input', renderPaper));

function renderPatientSelect() {
  $('pDl').innerHTML = db.patients.map(p => `<option value="${esc(p.name)} (${esc(p.phone)})"></option>`).join('');
}
const pickSaved = () => {
  const v = $('pSel').value.trim().toLowerCase(); if (!v) return;
  const p = db.patients.find(x => `${x.name} (${x.phone})`.toLowerCase() === v);
  if (p) { fillPatient(p); $('pSel').blur() }
};
$('pSel').addEventListener('input', pickSaved); $('pSel').addEventListener('change', pickSaved);
function fillPatient(p) {
  $('pName').value = p.name;
  $('pPhone').value = p.phone;
  $('pAge').value = p.age || '';
  $('pGen').value = p.gender || 'Male';
  $('pAllStatus').value = p.allergies === 'No known allergies' ? 'none' : p.allergies ? 'known' : 'unknown';
  $('pAll').value = p.allergies === 'No known allergies' ? '' : p.allergies || '';
  syncAllergyInput(false);
  renderPaper();
}
function reconcilePatientAllergies(patient) {
  const existing = db.patients.find(candidate =>
    normPhone(candidate.phone) === normPhone(patient.phone) &&
    String(candidate.name || '').trim().toLowerCase() === String(patient.name || '').trim().toLowerCase()
  );
  const recorded = String(existing?.allergies || '').trim();
  const current = String(patient.allergies || '').trim();
  if (!recorded) return false;

  if (!current) {
    fillPatient(existing);
    toast('Previously recorded allergy information has been loaded. Review it before continuing.');
    return true;
  }

  if (current === 'No known allergies' && recorded !== 'No known allergies') {
    return !confirm(`The existing patient record lists: ${recorded}. Confirm with the patient and prescribing clinician before replacing this with “No known allergies”. Continue with this explicit override?`);
  }

  return false;
}

function upsertPatient(p) {
  const key = normPhone(p.phone);
  const i = db.patients.findIndex(x => normPhone(x.phone) === key && String(x.name || '').trim().toLowerCase() === String(p.name || '').trim().toLowerCase());
  let obj;
  if (i >= 0) {
    const existing = db.patients[i];
    obj = {
      ...existing,
      ...p,
      // "Not recorded" on this encounter must not erase previously documented allergy data.
      allergies: String(p.allergies || '').trim() ? p.allergies : existing.allergies || ''
    };
    db.patients[i] = obj;
  } else { obj = { ...p, uid: uuid() }; db.patients.push(obj) }
  return mark(obj);
}
