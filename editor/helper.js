/* The editor without a server, for people who draw for someone else. Opened straight from the folder: airports come from data/*.js, the work is kept in this browser,
   and "Save file to send" writes one small file. */
const AIRPORTS = {}, base = {};
const store = (mode, f) => new Promise((ok, no) => {
  const o = indexedDB.open('helvetia-airport-editor', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('work'); o.onerror = () => no(new Error('This browser does not keep your work. Use Chrome or Edge, not a private window.'));
  o.onsuccess = () => { const t = o.result.transaction('work', mode), r = f(t.objectStore('work')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = () => no(t.error); };
});
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + window.V; s.onload = ok; s.onerror = () => no(new Error('A file is missing: ' + src + '. Check your internet, then reload this page.')); document.head.append(s); });
const today = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };

window.HELPER = async (url, body) => {
  const u = new URL(url, 'http://x'), code = u.searchParams.get('code') || (body && body.code);
  if (u.pathname === '/api/airports') return AIRPORT_LIST;
  if (u.pathname === '/api/catalogue') { await script('data/catalogue.js'); return CATALOGUE; }
  if (u.pathname === '/api/airport') {
    if (!AIRPORTS[code]) await script('data/' + code + '.js');
    if (typeof REAL_BUILDINGS === 'undefined') await script('data/real_buildings.js').catch(() => {});      // not in older folders
    const real = typeof REAL_BUILDINGS === 'undefined' ? [] : REAL_BUILDINGS[code] || [], a = AIRPORTS[code], d = { ...a, real, layers: [...a.layers.filter(l => l !== 'real'), 'real'], items: [...a.items, ...real.filter(b => b.gone).map(realItem)] }; base[code] = d.items; S.hidden[d.blank && d.blank.length ? 'add' : 'delete']('g:' + TAXI);
    const w = await store('readonly', s => s.get(code)), m = w ? withChanges(d.items, w) : { items: d.items, lost: 0 };
    return { ...d, items: m.items, note: m.lost ? m.lost + ' of your deleted things are different in this newer version of the airport. Please look over your work.' : '' };
  }
  if (u.pathname === '/api/draft') { const w = changesOf(base[code], S.items); if (S.hidden.has('g:' + TAXI) && w.added.some(i => i.layer === 'taxi')) { S.hidden.delete('g:' + TAXI); refresh(); } await store('readwrite', s => s.put(w, code)); return { ok: true }; }
  throw new Error('This works only in the main editor.');
};

window.HELPER_START = () => { TYPES.net.sub = true;      // automatic taxi routes are made in the main editor only
  const name = $('airport').selectedOptions, ask = (title, words, button, then) => {
    const f = el('input', { type: 'text', value: localStorage.helper || '', maxLength: 30 });
    const go = () => { if (!f.value.trim()) return f.focus(); localStorage.helper = f.value.trim(); $('dialog').close(); then && then(); };
    dialog(title, [...words.map(para), row('Your name', f)], [close('Cancel'), btn(button, go, { className: 'primary' })]); f.focus();
  };
  $('versions').onclick = () => dialog('Start this airport again?', [para('Everything you drew at this airport is deleted. Save the file first if you want to keep it.')], [close('Cancel'), btn('Delete my work', async () => {
    try { clearTimeout(S.saveTimer); S.saveTimer = 0; await store('readwrite', s => s.delete(S.code)); $('dialog').close(); await open(S.code); } catch (e) { failed(e); }
  }, { className: 'danger' })]);
  $('install').onclick = async () => {
    if (S.draft) finish(); await save();
    const w = changesOf(base[S.code], S.items), all = [...w.added, ...w.gone], r = realNews(), k = all.filter(i => i.layer === 'real').length, n = w.added.filter(i => i.layer !== 'real').length, g = w.gone.filter(i => i.layer !== 'real').length;
    if (!n && !g && !k) return dialog('Nothing to send yet', [para('You have not changed anything at this airport.')], [close('Close')]);
    const team = $('install').textContent === 'Save file to PC';      // with the team link the file is only a backup
    ask($('install').textContent, [`${name[0].textContent}: ${n} new or changed, ${g} deleted or replaced.${k ? ' ' + realWords(r) : ''}`, team ? 'One file is saved in your Downloads folder, as a backup. "Open file" brings it back. For the map, press "Upload airport".' : 'One file is saved in your Downloads folder. Send it back to the person who gave you this editor. You can go on drawing and send a newer file later.'], 'Save file', () => {
      const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ helvetiaAirport: 1, code: S.code, by: localStorage.helper, time: today(), ...w, blank: AIRPORTS[S.code].blank })], { type: 'application/json' })), download: `${S.code}_${localStorage.helper.replace(/[^\p{L}\p{N}]+/gu, '-')}_${today()}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    });
  };
  if (!localStorage.helper) ask('Welcome', ['Choose your airport at the top left. Draw on the photo: lines and signs are on the left, buildings in the second tab.', 'Your work is kept in this browser by itself. When you are done, press "Save file to send" at the top right and send that file back.', 'Did you draw with the zip version before? There press "Save file to send", here press "Open file" and choose that file.', 'Always use the same browser on the same PC. You need internet for the photos.'], 'Start');
};
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});      // asks the browser not to clean up the drawings
