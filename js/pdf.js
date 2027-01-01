// ---------- PDF (drawn on a canvas, wrapped as a one-page PDF) ----------
function drawRx(ctx, W, H, r, paint) {
  const s = db.settings, p = r.patient, identity = window.SILVER_OAK_PROFILE?.identity || {}, doctor = r.doctor || { name: s.doc, qualification: s.qual }, branch = r.branch || { address: s.addr, phone: s.phone }, M = 96, CW = W - 2 * M, SANS = '"Segoe UI",Arial,"Noto Sans Devanagari",sans-serif', SERIF = 'Georgia,"Times New Roman",serif';
  let y = 0;
  const wrap = (t, font, maxW) => { ctx.font = font; const out = []; String(t).split('\n').forEach(par => { let line = ''; par.split(/\s+/).filter(Boolean).forEach(w => { const tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > maxW && line) { out.push(line); line = w } else line = tst }); out.push(line) }); return out };
  const ln = (t, x, font, color, align, step) => { if (paint) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, y) } y += step };
  const rect = (x, yy, w, h, c) => { if (paint) { ctx.fillStyle = c; ctx.fillRect(x, yy, w, h) } };
  rect(0, 0, W, H, '#fff'); rect(0, 0, W, 20, '#0c232f');
  y = 130;
  ln(identity.name || s.clinic, W / 2, `bold 58px ${SERIF}`, '#0c232f', 'center', 50);\n  if (identity.alternateName) ln(identity.alternateName, W / 2, `26px ${SANS}`, '#4d6370', 'center', 32);\n  if (identity.subtitle) ln(identity.subtitle, W / 2, `22px ${SANS}`, '#6b7f8a', 'center', 28);
  ln(`${doctor.name || s.doc}${doctor.qualification ? ', ' + doctor.qualification : ''}${!r.doctor && s.reg ? '   ·   ' + rxText('Reg. No.') + ' ' + s.reg : ''}`, W / 2, `bold 30px ${SANS}`, '#10222c', 'center', 40);
  ln(`${branch.address || s.addr}${branch.phone ? '   ·   ' + branch.phone : ''}`, W / 2, `26px ${SANS}`, '#6b7f8a', 'center', 32);
  rect(W / 2 - 60, y, 120, 4, '#5f8799'); y += 44;
  rect(M, y, CW, 2, '#dfe5e8'); y += 58;
  if (paint) {
    ctx.font = `bold 32px ${SANS}`; ctx.fillStyle = '#10222c'; ctx.textAlign = 'left'; ctx.fillText(`${p.name}${p.age ? ', ' + p.age + ' ' + rxText('yrs') : ''}${rxText(p.gender) ? ', ' + rxText(p.gender) : ''}`, M, y);
    ctx.font = `30px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(r.date, W - M, y)
  }
  y += 46;
  if (p.address) wrap('Address: ' + p.address, `26px ${SANS}`, CW).forEach(l => ln(l, M, `26px ${SANS}`, '#425b4d', 'left', 36));
  if (p.allergies) wrap(rxText('Allergies:') + ' ' + p.allergies, `28px ${SANS}`, CW).forEach(l => ln(l, M, `28px ${SANS}`, '#b4432f', 'left', 38));
  if (r.dx) wrap(rxText('Diagnosis:') + ' ' + r.dx, `28px ${SANS}`, CW).forEach(l => ln(l, M, `28px ${SANS}`, '#10222c', 'left', 38));
  y += 76;
  ln('Rx', M, `italic bold 104px ${SERIF}`, '#0c232f', 'left', 50);
  r.meds.forEach((m, i) => {
    const nf = `bold 33px ${SANS}`, nl = wrap(m.n, nf, CW - 70);
    if (paint) { ctx.font = nf; ctx.fillStyle = '#0c232f'; ctx.textAlign = 'left'; ctx.fillText((i + 1) + '.', M, y) }
    nl.forEach(l => ln(l, M + 60, nf, '#10222c', 'left', 42));
    ln(`${m.f}   ×   ${m.d}`, M + 60, `28px ${SANS}`, '#4d6370', 'left', 38);
    if (m.i) wrap(rxText(m.i), `italic 26px ${SANS}`, CW - 70).forEach(l => ln(l, M + 60, `italic 26px ${SANS}`, '#6b7f8a', 'left', 34));
    y += 24;
  });
  if (r.advice) {
    const al = wrap(rxAdviceText(r.advice), `27px ${SANS}`, CW - 60), bh = al.length * 38 + 76;
    rect(M, y, CW, bh, '#f5f3ec'); rect(M, y, 7, bh, '#5f8799');
    const y0 = y; y = y0 + 46; ln(rxText('Advice'), M + 30, `bold 27px ${SANS}`, '#0c232f', 'left', 40);
    al.forEach(l => ln(l, M + 30, `27px ${SANS}`, '#10222c', 'left', 38));
    y = y0 + bh + 34;
  }
  if (r.follow) ln(rxText('Next visit:') + '  ' + fmtDate(r.follow), M, `bold 30px ${SANS}`, '#0c232f', 'left', 40);
  const end = y;
  // signature block pinned to bottom
  y = H - 235; ln(doctor.name || s.doc, W - M, `bold 34px ${SERIF}`, '#10222c', 'right', 36);
  ln(doctor.qualification || s.qual || '', W - M, `26px ${SANS}`, '#6b7f8a', 'right', 0);
  if (paint) { ctx.fillStyle = '#dfe5e8'; for (let x = M; x < W - M; x += 18)ctx.fillRect(x, H - 135, 9, 2) }
  y = H - 85; ln(`${identity.trustBadge || 'Get well soon'}  ·  ${identity.name || s.clinic}`, W / 2, `24px ${SANS}`, '#6b7f8a', 'center', 0);
  return end;
}
function rxCanvas(r) {
  const W = 1240, probe = document.createElement('canvas').getContext('2d');
  const end = drawRx(probe, W, 6000, r, false);
  const H = Math.max(1754, Math.ceil(end + 330));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  drawRx(c.getContext('2d'), W, H, r, true);
  return c;
}
async function makePDF(r) {
  const c = rxCanvas(r);
  const jpg = new Uint8Array(await new Promise(res => c.toBlob(b => b.arrayBuffer().then(res), 'image/jpeg', .93)));
  const k = 0.4798, w = (c.width * k).toFixed(2), h = (c.height * k).toFixed(2), enc = new TextEncoder(), parts = [], offs = []; let off = 0;
  const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); off += u.length };
  const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n');
  offs[1] = off; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offs[2] = off; push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offs[3] = off; push(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>\nendobj\n`);
  offs[4] = off; push(`4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  offs[5] = off; push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream\nendobj\n');
  const xr = off; push('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++)push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
const fileName = r => {
  const d = new Date(r.id || Date.now()), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}_${(r.patient.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'patient')}.pdf`;
};

// folder handle persisted in IndexedDB
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('dentrx', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) });
async function kv(mode, key, val) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('kv', mode === 'get' ? 'readonly' : 'readwrite').objectStore('kv'); const q = mode === 'get' ? t.get(key) : t.put(val, key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) }) }
async function getFolder(ask) {
  try {
    const h = await kv('get', 'folder'); if (!h) return null;
    let p = await h.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && ask) p = await h.requestPermission({ mode: 'readwrite' });
    return p === 'granted' ? h : null;
  } catch (e) { return null }
}
async function refreshFolderLabel() {
  let t = '';
  try { const h = await kv('get', 'folder'); if (h) t = '📁 ' + h.name } catch (e) { }
  $('folderName').textContent = t || 'No folder chosen';
  $('saveNote').textContent = t ? 'A PDF copy is also stored in ' + t.slice(2) + '.' : 'Tip: choose a folder in Settings to keep a PDF copy of every prescription.';
}
$('pickFolder').onclick = async () => {
  if (!window.showDirectoryPicker) { toast('This browser can’t pick folders — use Chrome or Edge.'); return }
  try { const h = await window.showDirectoryPicker({ mode: 'readwrite' }); await kv('put', 'folder', h); refreshFolderLabel(); toast('Folder set: ' + h.name) } catch (e) { }
};
async function storeFile(blob, name, forceDownload) {
  const h = await getFolder(false);
  if (h) { try { const f = await h.getFileHandle(name, { create: true }); const w = await f.createWritable(); await w.write(blob); await w.close(); return 'folder' } catch (e) { } }
  if (forceDownload) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return 'download' }
  return null;
}

