// ---------- prescription composer ----------
function renderChips() {
  $('tplChips').innerHTML = '<p class="note">No verified medicine catalogue is connected. Enter medicine details from a clinician-verified source; no drug or dose suggestions are provided.</p>';
  $('dxChips').innerHTML = DX.map(d => `<button type="button">${esc(d)}</button>`).join('');
  $('dxChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('dx').value = $('dx').value ? $('dx').value + ', ' + b.textContent : b.textContent; renderPaper() });
  const adviceOptions = $('rxLanguage').value === 'mr' ? ADV.map(translateStandardAdvice) : ADV;
  $('advChips').innerHTML = adviceOptions.map(d => `<button type="button">${esc(d)}</button>`).join('');
  $('advChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('advice').value += ($('advice').value ? '\n' : '') + b.textContent; renderPaper() });
}
const RX_TEXT = {
  en: {
    prescription: 'Prescription', patient: 'Patient', date: 'Date', years: 'yrs',
    allergies: 'Allergies', noKnownAllergies: 'No known allergies', notRecorded: 'Not recorded',
    diagnosis: 'Diagnosis', medicines: 'Medicines', generic: 'Generic', strength: 'Strength',
    dosage: 'Dosage', route: 'Route', frequency: 'Frequency', duration: 'Duration',
    quantity: 'Qty', instructions: 'Special instructions', advice: 'Advice',
    nextVisit: 'Next visit', footer: 'Get well soon'
  },
  mr: {
    prescription: 'औषधपत्र', patient: 'रुग्ण', date: 'दिनांक', years: 'वर्षे',
    allergies: 'ॲलर्जी', noKnownAllergies: 'माहितीनुसार कोणतीही ॲलर्जी नाही',
    diagnosis: 'निदान', medicines: 'औषधे', generic: 'औषधाचे जेनेरिक नाव', strength: 'सक्रिय घटकाचे प्रमाण',
    dosage: 'मात्रा', route: 'औषध देण्याचा मार्ग', frequency: 'औषध देण्याची वारंवारता', duration: 'कालावधी',
    quantity: 'एकूण प्रमाण', instructions: 'विशेष सूचना', advice: 'रुग्णांसाठी सूचना',
    nextVisit: 'पुढील भेट', footer: 'लवकर बरे व्हा'
  }
};
const RX_ADVICE_MR = {
  'Avoid hot food/drink for 2 hours': '२ तास गरम अन्न किंवा पेय घेणे टाळा.',
  'Warm saline rinses 3–4 times a day': 'दिवसातून ३–४ वेळा कोमट मिठाच्या पाण्याने चूळ भरा.',
  'No spitting or rinsing for 24 hrs after extraction': 'दात काढल्यानंतर २४ तास थुंकणे किंवा चूळ भरणे टाळा.',
  'Soft diet for 2 days': '२ दिवस मऊ आहार घ्या.',
  'Brush gently with soft brush': 'मऊ टूथब्रशने हलक्या हाताने दात घासा.',
  'Return immediately if swelling or fever': 'सूज किंवा ताप आल्यास त्वरित दवाखान्यात या.'
};
function translateStandardAdvice(text) {
  return RX_ADVICE_MR[text] || text;
}
function prescriptionAdvice(text, language) {
  if (language !== 'mr') return String(text || '');
  return String(text || '').split('\n').map(line => translateStandardAdvice(line)).join('\n');
}
function rxText(language) {
  return RX_TEXT[language === 'mr' ? 'mr' : 'en'];
}
const RX_ROUTE_MR = {
  Oral: 'तोंडावाटे',
  Topical: 'स्थानिक वापरासाठी',
  Buccal: 'गालाच्या आतील बाजूस',
  Sublingual: 'जिभेखाली',
  Inhalation: 'श्वासावाटे',
  Other: 'इतर'
};
function medicineRouteLabel(route, language) {
  return language === 'mr' ? (RX_ROUTE_MR[route] || route) : route;
}
function patientGenderLabel(gender, language) {
  if (language !== 'mr') return gender || '';
  return ({ Male: 'पुरुष', Female: 'स्त्री', Other: 'इतर' })[gender] || gender || '';
}
function allergyLabel(patient, language) {
  const value = String(patient && patient.allergies || '').trim();
  if (!value) return '';
  return value === 'No known allergies' ? rxText(language).noKnownAllergies : value;
}
function setPrescriptionLanguage(language) {
  const selected = language === 'mr' ? 'mr' : 'en';
  $('rxLanguage').value = selected;
  $('langEn').setAttribute('aria-pressed', String(selected === 'en'));
  $('langMr').setAttribute('aria-pressed', String(selected === 'mr'));
  renderChips();
  renderPaper();
}
$('langEn').addEventListener('click', () => setPrescriptionLanguage('en'));
$('langMr').addEventListener('click', () => setPrescriptionLanguage('mr'));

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
  $('pAll').required = false;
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
  language: $('rxLanguage').value === 'mr' ? 'mr' : 'en',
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
  const s = db.settings, p = r.patient, L = rxText(r.language);
  const allergies = allergyLabel(p, r.language);
  const advice = prescriptionAdvice(r.advice, r.language);
  return `
   <div class="hd"><div class="cn">${esc(s.clinic)}</div>
    <div class="dn"><b>${esc(s.doc)}</b>${s.qual ? `, ${esc(s.qual)}` : ''}${s.reg ? ` · Reg. No. ${esc(s.reg)}` : ''}</div>
    <small>${esc(s.addr)}${s.phone ? ' · ' + esc(s.phone) : ''}</small><div class="gold"></div></div>
   <div class="meta"><span><b>${L.patient}:</b> ${esc(p.name) || '—'}${p.age ? `, ${esc(p.age)} ${L.years}` : ''}${p.gender ? `, ${esc(patientGenderLabel(p.gender, r.language))}` : ''}</span><span><b>${L.date}:</b> ${esc(r.date)}</span></div>
   ${allergies ? `<div class="meta"><span><b>${L.allergies}:</b> ${esc(allergies)}</span></div>` : ''}
   ${r.dx ? `<div class="meta"><span><b>${L.diagnosis}:</b> ${esc(r.dx)}</span></div>` : ''}
   <div class="rx">℞</div>
   <div class="rx-section-title">${L.medicines}</div>
   <ol>${r.meds.map(m => {
     const details = [
       m.generic ? `${L.generic}: ${m.generic}` : '',
       m.strength ? `${L.strength}: ${m.strength}` : '',
       m.dose ? `${L.dosage}: ${m.dose}` : '',
       m.route ? `${L.route}: ${medicineRouteLabel(m.route, r.language)}` : '',
       medicineValue(m, 'frequency') ? `${L.frequency}: ${medicineValue(m, 'frequency')}` : '',
       medicineValue(m, 'duration') ? `${L.duration}: ${medicineValue(m, 'duration')}` : '',
       m.quantity ? `${L.quantity}: ${m.quantity}` : '',
     ].filter(Boolean).join(' · ');
     const instructions = medicineValue(m, 'instructions');
     return `<li><b>${esc(m.n)}</b><br><span>${esc(details)}</span>${instructions ? `<br><small>${L.instructions}: ${esc(instructions)}</small>` : ''}</li>`;
   }).join('') || '<li style="color:#aaa;list-style:none;margin-left:-22px">Add medicines…</li>'}</ol>
   ${advice ? `<div class="adv"><b>${L.advice}</b><br>${esc(advice).replace(/\n/g, '<br>')}</div>` : ''}
   ${r.follow ? `<p><b>${L.nextVisit}:</b> ${fmtDate(r.follow)}</p>` : ''}
   <div class="sig"><b>${esc(s.doc)}</b><br><small>${esc(s.qual)}</small></div>
   <div class="ft">${L.footer} · ${esc(s.clinic)}</div>`;
}
function renderPaper() {
  const r = curRx();
  const issues = medicineIssues(r.meds);
  const html = issues.length ? `<div class="warn" role="alert"><b>Medicine details need attention</b><ul>${issues.map(issue => `<li>${esc(issue)}</li>`).join('')}</ul><span>No drug-interaction checking is enabled.</span></div>` : '';
  if ($('warns').innerHTML !== html) $('warns').innerHTML = html;
  $('paper').setAttribute('lang', r.language === 'mr' ? 'mr' : 'en');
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
