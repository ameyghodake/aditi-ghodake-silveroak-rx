// ---------- reports / dashboard ----------
const REP = { range: '30', from: '', to: '', dx: '', tbl: false };
const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const sod = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x };
const rxTime = r => r.id || Date.parse(r.date) || 0;
const pkey = r => (r.patient.name || '').trim().toLowerCase() + '|' + normPhone(r.patient.phone);
const dxTokens = r => (r.dx || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean);
const fmtN = n => n >= 10000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0) + 'K' : n.toLocaleString();
const dShort = t => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()] };
const DEMO_MEDICINES = Array.from({ length: 10 }, (_, i) => ({
  n: `Sample medicine ${i + 1}`,
  generic: '',
  strength: 'Sample strength',
  dose: 'Sample dosage',
  route: 'Oral',
  frequency: 'Sample frequency',
  duration: 'Sample duration',
  quantity: 'Sample quantity',
  instructions: 'Demonstration data only — not for clinical use'
}));
let TIPS = [];
const addTip = (title, rows) => TIPS.push({ title, rows }) - 1;

function repBounds() {
  const now = new Date(), t0 = sod(now).getTime(), end = t0 + DAY - 1;
  if (['7', '30', '90'].includes(REP.range)) return { start: t0 - (+REP.range - 1) * DAY, end };
  if (REP.range === 'month') return { start: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), end };
  if (REP.range === 'year') return { start: new Date(now.getFullYear(), 0, 1).getTime(), end };
  if (REP.range === 'custom') {
    const f = REP.from ? new Date(REP.from + 'T00:00').getTime() : t0 - 29 * DAY;
    const t = REP.to ? new Date(REP.to + 'T00:00').getTime() + DAY - 1 : end;
    return { start: f, end: Math.max(t, f + DAY - 1) };
  }
  const mn = Math.min(t0, ...db.rx.map(rxTime).filter(Boolean));
  return { start: sod(mn).getTime(), end };
}
function repData() {
  const { start, end } = repBounds(), dxf = REP.dx.toLowerCase(), len = end - start + 1;
  const inR = (r, s, e) => { const t = rxTime(r); return t >= s && t <= e };
  const mDx = r => !dxf || dxTokens(r).some(x => x.toLowerCase() === dxf);
  return { start, end, len, cur: db.rx.filter(r => inR(r, start, end) && mDx(r)), prev: db.rx.filter(r => inR(r, start - len, start - 1) && mDx(r)) };
}
function countBy(list, keyFn) {
  const m = new Map();
  list.forEach(x => { const ks = keyFn(x); (Array.isArray(ks) ? ks : [ks]).forEach(k => { if (!k) return; const l = k.toLowerCase(), e = m.get(l); if (e) e.v++; else m.set(l, { label: k, v: 1 }) }) });
  return [...m.values()].sort((a, b) => b.v - a.v || a.label.localeCompare(b.label));
}
function niceScale(max) {
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, .0001)))), n = raw / mag;
  const step = Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag);
  return { step, top: Math.ceil(max / step) * step };
}
function buckets(start, end) {
  const days = Math.ceil((end - start + 1) / DAY), mode = days <= 62 ? 'day' : days <= 270 ? 'week' : 'month', out = [];
  let t = new Date(start);
  if (mode === 'week') t = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7));
  if (mode === 'month') t = new Date(t.getFullYear(), t.getMonth(), 1);
  while (t.getTime() <= end) {
    const s = t.getTime();
    const nx = mode === 'day' ? new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) : mode === 'week' ? new Date(t.getFullYear(), t.getMonth(), t.getDate() + 7) : new Date(t.getFullYear(), t.getMonth() + 1, 1);
    out.push({ s, e: nx.getTime() - 1, v: 0 }); t = nx;
  }
  return { mode, out };
}
const tbl = (heads, rows) => `<table><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${heads.length}" class="note">No data</td></tr>`}</table>`;
const rcard = (title, sub, viz, table, cls = '') => `<div class="card ${cls}"><h3>${title}</h3>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}<div class="viz">${viz}</div><div class="tv">${table}</div></div>`;

// SVG column chart, painted after layout so it uses the real width
const CHARTS = {};
function colChart(host, items, { h = 240 } = {}) {
  const W = Math.max(300, host.clientWidth || 600), m = { l: 40, r: 8, t: 18, b: 28 }, iw = W - m.l - m.r, ih = h - m.t - m.b;
  const maxV = Math.max(1, ...items.map(i => i.v)), { step, top } = niceScale(maxV);
  const slot = iw / items.length, bw = Math.min(24, Math.max(2, slot * .6)), every = Math.ceil(items.length / Math.max(2, Math.floor(iw / 70)));
  let g = '';
  for (let v = 0; v <= top; v += step) { const y = m.t + ih - ih * v / top; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="${v ? '#e7e7e7' : '#c2c2c2'}"/><text x="${m.l - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#666">${fmtN(v)}</text>` }
  const mx = items.reduce((a, b, i) => b.v > items[a].v ? i : a, 0);
  items.forEach((it, i) => {
    const x = m.l + i * slot, bx = x + (slot - bw) / 2, bh = ih * it.v / top, y = m.t + ih - bh, r = Math.min(4, bw / 2, bh), y0 = m.t + ih;
    const ti = addTip(it.title, [{ k: it.unit, v: String(it.v), c: '#0c232f' }]);
    g += `<g class="col" data-ti="${ti}" tabindex="0" aria-label="${esc(it.title)}: ${it.v}">`;
    if (it.v > 0) g += `<path class="bar" fill="#0c232f" d="M${bx},${y0}V${y + r}Q${bx},${y} ${bx + r},${y}H${bx + bw - r}Q${bx + bw},${y} ${bx + bw},${y + r}V${y0}Z"/>`;
    g += `<rect x="${x}" y="${m.t}" width="${slot}" height="${ih}" fill="transparent"/></g>`;
    if (i === mx && it.v > 0) g += `<text x="${bx + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="12" font-weight="600" fill="#10222c">${it.v}</text>`;
    if (i % every === 0) g += `<text x="${x + slot / 2}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#666">${esc(it.label)}</text>`;
  });
  host.innerHTML = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Column chart">${g}</svg>`;
}
function hbars(rows, total, unit) {
  if (!rows.length) return '<p class="note">No data in this range.</p>';
  const max = rows[0].v;
  return rows.map(r => {
    const ti = addTip(r.label, [{ k: unit, v: String(r.v), c: '#0c232f' }, { k: 'share', v: Math.round(r.v / total * 100) + '%' }]);
    return `<div class="hb" data-ti="${ti}" tabindex="0"><span class="hl" title="${esc(r.label)}">${esc(r.label)}</span><span class="hr"><span class="hf" style="width:${(r.v / max * 100).toFixed(1)}%"></span><span class="hv">${r.v}</span></span></div>`;
  }).join('');
}

function renderReports() {
  if (!$('t-reports') || $('t-reports').classList.contains('hide') && arguments[0] !== 'force') return;
  TIPS = []; tip.classList.remove('on');
  $('t-reports').classList.toggle('tbl', REP.tbl); $('fTable').textContent = REP.tbl ? 'Chart view' : 'Table view';
  $('fDemo').textContent = db.rx.some(r => r.demo) ? 'Remove sample data' : 'Load sample data';
  $('fDemo').classList.toggle('hide', CLOUD_ON);   // sample data never goes into the real database
  $('fCustom').classList.toggle('hide', REP.range !== 'custom');
  // diagnosis filter options (from all data)
  const dxAll = countBy(db.rx, dxTokens).slice(0, 20);
  $('fDx').innerHTML = '<option value="">All diagnoses</option>' + dxAll.map(d => `<option ${d.label.toLowerCase() === REP.dx.toLowerCase() ? 'selected' : ''}>${esc(d.label)}</option>`).join('');
  const body = $('repBody');
  if (!db.rx.length) {
    body.innerHTML = `<div class="card empty"><div class="big"><svg class="ic" aria-hidden="true"><use href="icons.svg#chart-column"/></svg></div><h3 style="justify-content:center">No prescriptions yet</h3><p class="note">Your dashboard fills up as you save and send prescriptions.${CLOUD_ON ? '' : ' Want to see how it looks first?'}</p>${CLOUD_ON ? '' : '<button class="btn" id="emptyDemo">Load sample data</button>'}</div>`;
    if ($('emptyDemo')) $('emptyDemo').onclick = toggleDemo; return;
  }
  const D = repData(), { cur, prev } = D, n = cur.length;
  const first = new Map(); db.rx.forEach(r => { const k = pkey(r), t = rxTime(r); if (!first.has(k) || t < first.get(k)) first.set(k, t) });
  const pts = new Set(cur.map(pkey)), newP = [...pts].filter(k => first.get(k) >= D.start && first.get(k) <= D.end).length;
  const avgM = n ? (cur.reduce((a, r) => a + r.meds.length, 0) / n) : 0, sentP = n ? Math.round(cur.filter(r => r.sent).length / n * 100) : 0;
  let delta = '';
  if (REP.range !== 'all') {
    if (prev.length) { const p = Math.round((n - prev.length) / prev.length * 100); delta = `<div class="d ${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}% vs previous period (${prev.length})</div>` }
    else delta = `<div class="d">No earlier period to compare</div>`;
  }
  const kpi = (l, v, extra = '', cls = '') => `<div class="card kt ${cls}"><div class="l">${l}</div><div class="v">${v}</div>${extra}</div>`;
  const kpis = `<div class="kpis">${kpi('Prescriptions', n.toLocaleString(), delta, 'hero')}${kpi('Patients seen', pts.size)}${kpi('New patients', newP, '<div class="d">first visit in range</div>')}${kpi('Medicines per Rx', avgM.toFixed(1))}${kpi('Opened in WhatsApp', sentP + '%', `<div class="meter"><i style="width:${sentP}%"></i></div>`)}</div>`;

  // time series
  const { mode, out: bk } = buckets(D.start, D.end);
  cur.forEach(r => { const t = rxTime(r); const b = bk.find(x => t >= x.s && t <= x.e); if (b) b.v++ });
  const tItems = bk.map(b => { const d = new Date(b.s); return { v: b.v, unit: 'prescriptions', label: mode === 'month' ? MON[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2) : dShort(b.s), title: mode === 'week' ? 'Week of ' + dShort(b.s) : mode === 'month' ? MON[d.getMonth()] + ' ' + d.getFullYear() : dShort(b.s) + ' ' + d.getFullYear() } });
  CHARTS.time = h => colChart(h, tItems);
  // diagnoses & medicines
  const dxC = countBy(cur, dxTokens), mdC = countBy(cur, r => r.meds.map(m => m.n.trim()));
  const dxTot = dxC.reduce((a, b) => a + b.v, 0) || 1, mdTot = mdC.reduce((a, b) => a + b.v, 0) || 1;
  // patients: age & gender (latest visit in range)
  const latest = new Map(); cur.forEach(r => { const k = pkey(r), o = latest.get(k); if (!o || rxTime(r) > rxTime(o)) latest.set(k, r) });
  const ages = [['0–12', 0, 12], ['13–19', 13, 19], ['20–34', 20, 34], ['35–49', 35, 49], ['50–64', 50, 64], ['65+', 65, 200]].map(([l, a, b]) => ({ label: l, v: 0, a, b }));
  let noAge = 0; const gen = {};
  latest.forEach(r => { const a = parseInt(r.patient.age, 10); if (isNaN(a)) noAge++; else { const g = ages.find(x => a >= x.a && a <= x.b); if (g) g.v++ } const gg = r.patient.gender || 'Unknown'; gen[gg] = (gen[gg] || 0) + 1 });
  const aItems = ages.map(a => ({ v: a.v, unit: 'patients', label: a.label, title: 'Age ' + a.label }));
  CHARTS.age = h => colChart(h, aItems, { h: 200 });
  const gOrder = ['Male', 'Female', 'Other', 'Unknown'].filter(k => gen[k]), gCol = { Male: '#7fa0b2', Female: '#0c232f', Other: '#d9a441', Unknown: '#8a8f8e' }, gTot = pts.size || 1;
  const gSeg = gOrder.length ? `<div class="seg" role="img" aria-label="Patients by gender">${gOrder.map(k => { const p = Math.round(gen[k] / gTot * 100), ti = addTip(k, [{ k: 'patients', v: String(gen[k]), c: gCol[k] }, { k: 'share', v: p + '%' }]); return `<div data-ti="${ti}" tabindex="0" style="flex:${gen[k]};background:${gCol[k]}">${p >= 12 ? p + '%' : ''}</div>` }).join('')}</div><div class="leg">${gOrder.map(k => `<span><i style="background:${gCol[k]}"></i>${k}</span>`).join('')}</div>` : '<p class="note">No data in this range.</p>';
  // busy-times heatmap
  const H0 = 7, H1 = 21, cells = Array.from({ length: 7 }, () => Array(H1 - H0 + 1).fill(0)); let hmax = 0;
  cur.forEach(r => { const d = new Date(rxTime(r)), hr = Math.min(H1, Math.max(H0, d.getHours())), row = (d.getDay() + 6) % 7, c = ++cells[row][hr - H0]; if (c > hmax) hmax = c });
  const ramp = ['#e1eaef', '#c3d4de', '#a6bdc9', '#7fa0b2', '#4f7a91', '#0c232f'], hl = h => h === 12 ? '12p' : h < 12 ? h + 'a' : (h - 12) + 'p';
  let heat = '<div class="heat"><span></span>' + Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span style="text-align:center">${i % 2 === 0 ? hl(H0 + i) : ''}</span>`).join('');
  cells.forEach((row, ri) => { heat += `<span>${DOW[ri]}</span>` + row.map((v, ci) => { const ti = addTip(DOW[ri] + ', ' + hl(H0 + ci) + '–' + hl(H0 + ci + 1), [{ k: 'prescriptions', v: String(v), c: '#0c232f' }]); const col = v ? ramp[Math.min(5, Math.floor((v - 1) / Math.max(1, hmax) * 6))] : '#e9eff2'; return `<div class="c" data-ti="${ti}" tabindex="0" style="background:${col}"></div>` }).join('') });
  heat += '</div><div class="heatleg">fewer<i></i>more</div>';
  const heatTbl = tbl(['Day', ...Array.from({ length: H1 - H0 + 1 }, (_, i) => hl(H0 + i))], cells.map((r, i) => [DOW[i], ...r]));
  // follow-ups (operational, not range-filtered)
  const t0 = sod(new Date()).getTime(), lastBy = new Map();
  db.rx.forEach(r => { if (!r.follow) return; const k = pkey(r), o = lastBy.get(k); if (!o || rxTime(r) > rxTime(o)) lastBy.set(k, r) });
  const fu = [...lastBy.values()].filter(r => { const t = new Date(r.follow + 'T00:00').getTime(); return t >= t0 && t <= t0 + 14 * DAY }).sort((a, b) => a.follow.localeCompare(b.follow));
  FU = fu;
  const fuHtml = fu.length ? `<table><tr><th>Visit date</th><th>Patient</th><th>Diagnosis</th><th></th></tr>${fu.map((r, i) => `<tr><td>${fmtDate(r.follow)}</td><td><b>${esc(r.patient.name)}</b></td><td>${esc(r.dx) || '—'}</td><td><button class="btn wa" data-fu="${i}" style="padding:7px 12px;animation:none">Remind</button></td></tr>`).join('')}</table>` : '<p class="note">No follow-up visits booked in the next 14 days.</p>';

  const sub = `${dShort(D.start)} – ${dShort(D.end)} ${new Date(D.end).getFullYear()}${REP.dx ? ' · ' + REP.dx : ''}`;
  body.innerHTML = kpis + `<div class="rgrid">
    ${rcard('Prescriptions over time', sub + ' · by ' + mode, '<div class="chart" data-c="time"></div>', tbl([mode === 'day' ? 'Day' : mode === 'week' ? 'Week of' : 'Month', 'Prescriptions'], tItems.map(i => [i.title, i.v])), 'span2')}
    ${rcard('Top diagnoses', 'Share of prescriptions that mention each', hbars(dxC.slice(0, 8), n || 1, 'prescriptions'), tbl(['Diagnosis', 'Prescriptions'], dxC.map(d => [d.label, d.v])))}
    ${rcard('Most prescribed medicines', 'Times each medicine appeared', hbars(mdC.slice(0, 8), n || 1, 'prescriptions'), tbl(['Medicine', 'Times prescribed'], mdC.map(d => [d.label, d.v])))}
    ${rcard('Patients by age', 'Unique patients' + (noAge ? ` · ${noAge} without age` : ''), '<div class="chart" data-c="age"></div>', tbl(['Age group', 'Patients'], aItems.map(a => [a.label, a.v])))}
    ${rcard('Patients by gender', 'Unique patients', gSeg, tbl(['Gender', 'Patients'], gOrder.map(k => [k, gen[k]])))}
    ${rcard('Busiest times', 'When prescriptions are written (clinic clock)', heat, heatTbl, 'span2')}
    ${rcard('Upcoming follow-ups', 'Next 14 days · tap Remind to open WhatsApp', fuHtml, fuHtml, 'span2')}
  </div>`;
  body.querySelectorAll('[data-c]').forEach(h => CHARTS[h.dataset.c](h));
  body.querySelectorAll('[data-fu]').forEach(b => b.onclick = () => {
    const r = FU[b.dataset.fu];
    openWA(r, `Hello ${r.patient.name}, this is a reminder from ${db.settings.clinic} for your visit on ${fmtDate(r.follow)}. Please reply to confirm. — ${db.settings.doc}`);
  });
}
let FU = [];

// tooltip (values lead, labels follow; textContent only)
const tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip);
function tipShow(ti, x, y) {
  const t = TIPS[ti]; if (!t) return; tip.textContent = '';
  const h = document.createElement('div'); h.className = 'tt'; h.textContent = t.title; tip.appendChild(h);
  t.rows.forEach(r => { const d = document.createElement('div'); d.className = 'tr'; if (r.c) { const k = document.createElement('i'); k.style.background = r.c; d.appendChild(k) } const v = document.createElement('b'); v.textContent = r.v; const l = document.createElement('span'); l.textContent = r.k; d.append(v, l); tip.appendChild(d) });
  tip.classList.add('on');
  const w = tip.offsetWidth, hh = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + 'px';
  tip.style.top = Math.max(8, Math.min(y + 14, innerHeight - hh - 8)) + 'px';
}
const rb = $('repBody');
rb.addEventListener('pointermove', e => { const t = e.target.closest('[data-ti]'); t ? tipShow(t.dataset.ti, e.clientX, e.clientY) : tip.classList.remove('on') });
rb.addEventListener('pointerleave', () => tip.classList.remove('on'));
rb.addEventListener('focusin', e => { const t = e.target.closest('[data-ti]'); if (t) { const r = t.getBoundingClientRect(); tipShow(t.dataset.ti, r.left + r.width / 2, r.top) } });
rb.addEventListener('focusout', () => tip.classList.remove('on'));
addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });
let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => renderReports(), 150) });

// filters
function repRefresh() { const b = $('repBody'); b.classList.add('rep-load'); setTimeout(() => { renderReports(); b.classList.remove('rep-load') }, 120) }
$('fRange').onchange = e => { REP.range = e.target.value; repRefresh() };
$('fFrom').onchange = e => { REP.from = e.target.value; repRefresh() };
$('fTo').onchange = e => { REP.to = e.target.value; repRefresh() };
$('fDx').onchange = e => { REP.dx = e.target.value; repRefresh() };
$('fTable').onclick = () => { REP.tbl = !REP.tbl; renderReports() };

// CSV export of the current slice
$('fCsv').onclick = () => {
  const { cur } = repData(); if (!cur.length) { toast('Nothing to export for this range'); return }
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Date', 'Time', 'Patient', 'Phone', 'Age', 'Gender', 'Allergies', 'Diagnosis', 'Medicines', 'Advice', 'Next visit', 'Opened in WhatsApp']];
  cur.slice().sort((a, b) => rxTime(a) - rxTime(b)).forEach(r => {
    const d = new Date(rxTime(r));
    rows.push([d.toISOString().slice(0, 10), d.toTimeString().slice(0, 5), r.patient.name, r.patient.phone, r.patient.age, r.patient.gender, r.patient.allergies, r.dx, r.meds.map(m => `${m.n} ${m.strength || ''} ${m.dose || ''} ${m.route || ''} ${m.frequency || m.f || ''} ${m.duration || m.d || ''}`).join('; '), r.advice, r.follow, r.sent ? 'Yes' : 'No'])
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = 'prescriptions-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); toast('Exported ' + cur.length + ' prescriptions');
};

// sample data (clearly flagged, removable)
function toggleDemo() {
  if (db.rx.some(r => r.demo)) {
    if (!confirm('Remove all sample prescriptions and patients? Your real data is kept.')) return;
    db.rx = db.rx.filter(r => !r.demo); db.patients = db.patients.filter(p => !p.demo); save(); renderPatientSelect(); renderReports(); toast('Sample data removed'); return;
  }
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)];
  const names = ['Ramesh Patil', 'Sunita Kulkarni', 'Amit Deshmukh', 'Priya Joshi', 'Rahul Pawar', 'Neha Shinde', 'Vikas More', 'Anita Jadhav', 'Sanjay Gaikwad', 'Kavita Chavan', 'Mahesh Kale', 'Pooja Bhosale', 'Ganesh Sawant', 'Shweta Kamble', 'Nitin Waghmare', 'Rekha Thorat', 'Suresh Mane', 'Manisha Pawar', 'Ajay Salunke', 'Swati Kadam', 'Omkar Patil', 'Meena Shelke', 'Dinesh Jagtap', 'Archana Nikam', 'Prashant Gore', 'Vaishali Bhoir', 'Tushar Lokhande', 'Sneha Mhatre', 'Kiran Yadav', 'Rutuja Desai'];
  const pts = names.map((n, i) => ({ name: n, phone: String(9000000000 + i * 137), age: String(pick([6, 9, 14, 17, 22, 26, 31, 38, 44, 52, 58, 63, 71])), gender: i % 7 === 0 ? 'Other' : i % 2 ? 'Female' : 'Male', allergies: i % 9 === 0 ? 'penicillin' : '', demo: true }));
  db.patients.push(...pts);
  const medsFor = { 'Dental caries': [6], 'Acute pulpitis': [0, 4, 6], 'Pericoronitis': [1, 2, 8], 'Periapical abscess': [1, 2, 5, 7], 'Post-extraction': [0, 5, 8], 'Post-RCT': [4, 6], 'Gingivitis': [8, 9], 'Dry socket': [2, 5, 9] };
  const dxPool = ['Dental caries', 'Dental caries', 'Dental caries', 'Acute pulpitis', 'Acute pulpitis', 'Post-extraction', 'Post-extraction', 'Post-RCT', 'Gingivitis', 'Pericoronitis', 'Periapical abscess', 'Dry socket'];
  const now = Date.now(), t0 = sod(now).getTime(), list = [];
  for (let i = 0; i < 170; i++) {
    let ago = Math.floor(Math.pow(Math.random(), .85) * 120), dt = new Date(t0 - ago * DAY);
    if (dt.getDay() === 0 && Math.random() < .85) { dt = new Date(dt.getTime() - DAY) }
    const hr = Math.random() < .55 ? pick([10, 11, 11, 12, 13]) : pick([17, 18, 18, 19, 20]);
    dt.setHours(hr, rnd(0, 59), rnd(0, 59)); let t = dt.getTime(); if (t > now) t = now - i * 60000;
    const p = pts[Math.floor(Math.pow(Math.random(), 1.5) * pts.length)], dx = pick(dxPool);
    const idx = medsFor[dx], ms = [...new Set([pick(idx), pick(idx)])].map(k => ({ ...DEMO_MEDICINES[k] }));
    const fu = Math.random() < .6 ? new Date(t + rnd(3, 10) * DAY) : null;
    list.push({ id: t + i, date: new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), patient: { name: p.name, phone: p.phone, age: p.age, gender: p.gender, allergies: p.allergies }, dx, meds: ms, advice: '', follow: fu ? fu.toISOString().slice(0, 10) : '', sent: Math.random() < .88, demo: true });
  }
  db.rx.push(...list); db.rx.sort((a, b) => rxTime(b) - rxTime(a)); save(); renderPatientSelect(); renderReports(); toast('Sample data loaded — remove it any time');
}
$('fDemo').onclick = toggleDemo;

