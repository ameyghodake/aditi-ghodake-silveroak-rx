// ---------- screen lock (device-local PIN, 5-minute idle) ----------
const PIN_KEY = 'dentrx.pin', IDLE_MS = 5 * 60 * 1000;
const hashPin = async (pin, salt) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') };
const getPin = () => { try { return JSON.parse(localStorage.getItem(PIN_KEY) || 'null') } catch { return null } };
let idleT;
function pinUI() { $('pinState').textContent = getPin() ? 'Screen lock is ON.' : 'Screen lock is OFF — set a PIN to turn it on.' }
function lockNow() { if (!getPin()) return; $('lockPin').value = ''; $('lockMsg').classList.add('hide'); $('lock').classList.remove('hide'); setTimeout(() => $('lockPin').focus(), 50) }
function bumpIdle() { clearTimeout(idleT); if (getPin() && $('lock').classList.contains('hide')) idleT = setTimeout(lockNow, IDLE_MS) }
['click', 'keydown', 'touchstart', 'mousemove'].forEach(ev => document.addEventListener(ev, bumpIdle, { passive: true }));
$('pinSet').onclick = async () => {
  const v = $('pinNew').value.trim();
  if (!/^\d{4,6}$/.test(v)) { toast('PIN must be 4 to 6 digits'); return }
  if (!crypto.subtle) { toast('Screen lock needs a secure (https) page'); return }
  const salt = uuid(); localStorage.setItem(PIN_KEY, JSON.stringify({ salt, h: await hashPin(v, salt) }));
  $('pinNew').value = ''; pinUI(); bumpIdle(); showDone('PIN set');
};
$('pinOff').onclick = () => { if (!getPin()) return; if (!confirm('Turn off the screen lock?')) return; localStorage.removeItem(PIN_KEY); clearTimeout(idleT); pinUI(); toast('Screen lock off') };
$('lockForm').onsubmit = async e => {
  e.preventDefault(); const p = getPin(); if (!p) { $('lock').classList.add('hide'); return }
  if (await hashPin($('lockPin').value, p.salt) === p.h) { $('lock').classList.add('hide'); bumpIdle() }
  else { $('lockMsg').classList.remove('hide'); $('lockPin').value = ''; $('lockPin').focus() }
};
pinUI(); lockNow(); bumpIdle();
$('exp').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  a.download = 'silveroak-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
};
$('imp').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => {
    try {
      const d = JSON.parse(t); if (!d.settings || !Array.isArray(d.patients) || !Array.isArray(d.rx)) throw 0;
      // one malformed record would break every list after import, so reject the whole file before replacing anything
      if (!d.patients.every(p => p && typeof p.name === 'string') || !d.rx.every(r => r && r.patient && typeof r.patient.name === 'string' && Array.isArray(r.meds))) throw 0;
      if (CLOUD_ON) {
        const n = d.rx.filter(r => !r.demo).length;
        if (!confirm(`Add ${n} prescription(s) from this backup to the clinic database?`)) return;
        importDb(d);
      } else {
        if (!confirm('This replaces all data on this device with the backup. Continue?')) return;
        db = { ...d, settings: { ...DEFAULTS, ...d.settings } }; save(); loadSettings(); renderPatientSelect(); renderPaper(); toast('Backup imported');
      }
    } catch { toast('Invalid backup file') } e.target.value = ''
  });
};

