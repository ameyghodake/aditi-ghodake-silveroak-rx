// ---------- system status / diagnostics ----------
function dirtyCount() { return CLOUD_ON ? db.patients.filter(p => p._dirty).length + db.rx.filter(r => r._dirty).length + (db.settings._dirty ? 1 : 0) + ((db._del || []).length) : 0 }
function statusRows() {
  const ago = t => t ? Math.max(0, Math.round((Date.now() - t) / 1000)) + ' s ago' : '—';
  const rows = [['App version', APP_VERSION], ['Mode', CLOUD_ON ? 'Cloud database (login)' : 'Local (this browser only)'], ['Network', navigator.onLine ? 'Online' : 'Offline']];
  if (CLOUD_ON) rows.push(['Signed in', CLOUD.user ? CLOUD.user.email : 'No'], ['Database sync', CLOUD.ready ? (CLOUD.fails ? `Retrying (attempt ${CLOUD.fails})` : 'Healthy') : 'Not connected'], ['Unsynced changes', String(dirtyCount())], ['Last successful sync', ago(CLOUD.lastSync)]);
  rows.push(['Prescriptions / patients', db.rx.length + ' / ' + db.patients.length], ['Installed as app', matchMedia('(display-mode: standalone)').matches ? 'Yes' : 'No'], ['Offline support', ('serviceWorker' in navigator && navigator.serviceWorker.controller) ? 'Active' : 'Not active yet']);
  return rows;
}
function renderStatus() {
  $('statBox').innerHTML = statusRows().map(([k, v]) => `<dt style="color:#5e7065 !important">${esc(k)}</dt><dd style="color:#5e7065 !important">${esc(v)}</dd>`).join('');
  let l = []; try { l = JSON.parse(localStorage.getItem(ERR_KEY) || '[]') } catch (_) { }
  $('errBox').classList.toggle('hide', !l.length);
  $('errBox').textContent = l.map(x => `${x.t}  [${x.w}]  ${x.m}`).join('\n');
}
$('statRefresh').onclick = renderStatus;
$('statClear').onclick = () => { localStorage.removeItem(ERR_KEY); renderStatus(); toast('Error log cleared') };
$('statCopy').onclick = async () => {
  const t = statusRows().map(([k, v]) => k + ': ' + v).join('\n') + '\n\nRecent errors:\n' + ($('errBox').textContent || 'none');
  try { await navigator.clipboard.writeText(t); toast('Diagnostics copied') } catch (e) { toast('Could not copy; select the text manually') }
};
addEventListener('online', () => { toast('Back online'); if (CLOUD_ON && CLOUD.ready) syncNow() });
addEventListener('offline', () => toast('You are offline. Changes are kept on this device' + (CLOUD_ON ? ' and will sync when you reconnect.' : '.')));

// ---------- offline app shell ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline mode unavailable in this browser:', e.message)));
}
// ---------- init ----------
renderChips(); renderMeds(); renderPatientSelect(); loadSettings(); renderPaper(); refreshFolderLabel();
if (CLOUD_ON) bootCloud(); else $('localMode').classList.remove('hide');
requestAnimationFrame(moveInd); if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveInd);
