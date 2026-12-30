// ---------- form ----------
function renderChips() {
  $('tplChips').innerHTML = TEMPLATES.map((t, i) => `<button data-i="${i}">+ ${esc(t.n)}</button>`).join('');
  $('tplChips').querySelectorAll('button').forEach(b => b.onclick = () => addMed({ ...TEMPLATES[b.dataset.i] }));
  $('dxChips').innerHTML = DX.map(d => `<button>${esc(d)}</button>`).join('');
  $('dxChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('dx').value = $('dx').value ? $('dx').value + ', ' + b.textContent : b.textContent; renderPaper() });
  $('advChips').innerHTML = ADV.map(d => `<button>${esc(d)}</button>`).join('');
  $('advChips').querySelectorAll('button').forEach(b => b.onclick = () => { $('advice').value += ($('advice').value ? '\n' : '') + b.textContent; renderPaper() });
}
function addMed(m) { meds.push(m); lastAdded = meds.length - 1; renderMeds(lastAdded); renderPaper() }
function renderMeds(newIdx = -1) {
  $('meds').innerHTML = meds.map((m, i) => `<div class="med${i === newIdx ? ' in' : ''}"><div class="row">
   <div><label>Medicine</label><input data-k="n" data-i="${i}" value="${esc(m.n)}"></div>
   <div><label>Dose</label><select data-k="f" data-i="${i}">${FREQ.map(f => `<option ${f === m.f ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
   <div><label>Duration</label><input data-k="d" data-i="${i}" value="${esc(m.d)}"></div>
   <div><label>Instruction</label><input data-k="i" data-i="${i}" value="${esc(m.i)}"></div>
   <button class="btn x" data-del="${i}" title="Remove">✕</button></div></div>`).join('');
  $('meds').querySelectorAll('[data-k]').forEach(el => el.oninput = () => { meds[el.dataset.i][el.dataset.k] = el.value; lastAdded = -1; renderPaper() });
  $('meds').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const i = +b.dataset.del; b.closest('.med').classList.add('out');
    setTimeout(() => { meds.splice(i, 1); lastAdded = -1; renderMeds(); renderPaper() }, 230);
  });
}
$('addMed').onclick = () => addMed({ n: '', f: '1-0-1', d: '5 days', i: 'After food' });

const curPatient = () => ({ name: $('pName').value.trim(), phone: $('pPhone').value.trim(), age: $('pAge').value, gender: $('pGen').value, allergies: $('pAll').value.trim() });
const curRx = () => ({ date: today(), patient: curPatient(), dx: $('dx').value.trim(), meds: meds.filter(m => m.n.trim()), advice: $('advice').value.trim(), follow: $('follow').value });

function paperHTML(r) {
  const s = db.settings, p = r.patient;
  return `
   <div class="hd"><div class="cn">${esc(s.clinic)}</div>
    <div class="dn"><b>${esc(s.doc)}</b>${s.qual ? `, ${esc(s.qual)}` : ''}${s.reg ? ` · ${rxText('Reg. No.')} ${esc(s.reg)}` : ''}</div>
    <small>${esc(s.addr)}${s.phone ? ' · ' + esc(s.phone) : ''}</small><div class="gold"></div></div>
   <div class="meta"><span><b>${esc(p.name) || rxText('Patient name')}</b>${p.age ? `, ${esc(p.age)} ${esc(rxText('yrs'))}` : ''}${p.gender ? `, ${esc(rxText(p.gender))}` : ''}</span><span>${esc(r.date)}</span></div>
   ${p.allergies ? `<div class="meta"><span><b>${rxText('Allergies:')}</b> ${esc(p.allergies)}</span></div>` : ''}
   ${r.dx ? `<div class="meta"><span><b>${rxText('Diagnosis:')}</b> ${esc(r.dx)}</span></div>` : ''}
   <div class="rx">℞</div>
   <ol>${r.meds.map(m => `<li><b>${esc(m.n)}</b> — ${esc(m.f)} × ${esc(m.d)}<br><small>${esc(rxText(m.i))}</small></li>`).join('') || '<li style="color:#aaa;list-style:none;margin-left:-22px">' + esc(rxText('Add medicines…')) + '</li>'}</ol>
   ${r.advice ? `<div class="adv"><b>${rxText('Advice')}</b><br>${esc(rxAdviceText(r.advice)).replace(/\n/g, '<br>')}</div>` : ''}
   ${r.follow ? `<p><b>${rxText('Next visit:')}</b> ${fmtDate(r.follow)}</p>` : ''}
   <div class="sig"><b>${esc(s.doc)}</b><br><small>${esc(s.qual)}</small></div>
   <div class="ft">Get well soon · ${esc(s.clinic)}</div>`;
}
function renderPaper() {
  const r = curRx(), w = allergyWarnings();
  const html = w.length ? `<div class="warn">⚠ Possible allergy conflict: <b>${w.map(esc).join(', ')}</b> — patient reports allergy to “${esc(r.patient.allergies)}”. Please review.</div>` : '';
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
function fillPatient(p) { $('pName').value = p.name; $('pPhone').value = p.phone; $('pAge').value = p.age || ''; $('pGen').value = p.gender || 'Male'; $('pAll').value = p.allergies || ''; renderPaper() }
function upsertPatient(p) {
  const key = normPhone(p.phone);
  const i = db.patients.findIndex(x => normPhone(x.phone) === key && x.name.toLowerCase() === p.name.toLowerCase());
  let obj;
  if (i >= 0) obj = db.patients[i] = { ...db.patients[i], ...p };
  else { obj = { ...p, uid: uuid() }; db.patients.push(obj) }
  return mark(obj);
}

