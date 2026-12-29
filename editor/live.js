/* Drawing together. Only with the team link (#team=...): the drawing of each airport is kept in an online database (Firebase Realtime Database, plain REST and server events, no library).
   rooms/<team>/<airport>/items/<id> = one thing as text, "x" = a thing of the empty airport that was deleted. Things nobody touched are not stored.
   people/<page> = who has this airport open. saved/<airport>/<time> = older versions, made when someone opens an airport. */
(() => {
const DB = 'https://helvetia-editor-0o4y-default-rtdb.europe-west1.firebasedatabase.app';
const asked = /[#&]team=([a-z0-9]{12,60})/.exec(location.hash);
if (asked) localStorage.team = asked[1];
if (/[#&]alone\b/.test(location.hash)) delete localStorage.team;
const TEAM = localStorage.team;
/* "Request a sign", under the two tabs. The list and the pictures are kept in requests/list and requests/pics of the team. */
const askButton = go => { const b = btn('Request a sign or change', go, { id: 'ask', title: 'Ask for a sign, marking or object that is missing, or for a change' }); b.style.cssText = 'display:block;width:calc(100% - 16px);margin:8px 8px 0;padding:5px 8px;border:1px solid var(--accent);border-radius:3px;background:#fff;text-align:center'; $('tabs').after(b); return b; };
/* "Upload airport", at the top right: the finished drawing goes to sent/files and sent/list of the team, no file on anybody's PC. */
const upButton = go => { const b = btn('Upload airport', go, { id: 'upload', className: 'primary', title: 'Send this airport for the map, without a file' }); $('install').className = ''; $('install').before(b); return b; };
if (!DB || !TEAM) {
  const alone = window.HELPER_START; window.HELPER_START = () => { alone(); askButton(() => dialog('Request a sign', [para('This works with the team link only. Ask the person who gave you this editor for it, then open the editor with that link.')], [close('Close')])); upButton(() => dialog('Upload this airport', [para('This works with the team link only. Ask the person who gave you this editor for it, then open the editor with that link in this same browser. Your drawing is offered to you there.'), para('Or press "Save file to send" and send the file.')], [close('Close')])); };
  return;
}
const me = Math.random().toString(36).slice(2, 10), wait = ms => new Promise(r => setTimeout(r, ms)), solo = window.HELPER, start = window.HELPER_START;
const enc = s => s.replace(/[.$#[\]\/%]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')), dec = s => s.replace(/%([0-9a-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const at = path => `${DB}/rooms/${TEAM}/${path}.json`;
async function web(path, method, body, more) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(at(path) + (method === 'GET' ? more || '' : '?print=silent'), { method, signal: c.signal, body: body === undefined ? undefined : JSON.stringify(body) });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('This team link is not valid. Ask for the current link.'), { final: true });
    if (!r.ok) throw new Error('The online drawing does not answer (' + r.status + ').');
    return method === 'GET' ? r.json() : null;
  } finally { clearTimeout(t); }
}

let L = null;      // the open airport: { code, tree, known, first, ready, es }
const own = i => JSON.stringify(lean(i)), sameText = new WeakMap();
const textOf = i => { let t = sameText.get(i); if (!t) sameText.set(i, t = own(i)); return t; };
/* What the database has to hold for this drawing: only what differs from the empty airport. */
function stateOf(items) {
  const m = new Map(), left = new Set();
  for (const i of items) { left.add(i.id); const b = L.old.get(i.id); if (!b || i !== b && shapeOf(i) !== shapeOf(b)) m.set(i.id, textOf(i)); }
  for (const id of L.old.keys()) if (!left.has(id)) m.set(id, 'x');
  return m;
}
/* Text from the database to a thing on the map; anything damaged is skipped. */
function thing(id, text) {
  if (text === undefined) return L.old.get(id) || null;
  if (text === 'x') return null;
  const hit = L.made.get(id); if (hit && hit.text === text) return hit.i;
  try {
    const i = readWork(JSON.stringify({ helvetiaAirport: 1, code: L.code, added: [JSON.parse(text)], gone: [] })).added[0], b = L.old.get(id), it = { ...i, id, src: b ? b.src : null, dirty: true };
    sameText.set(it, text); L.made.set(id, { text, i: it }); return it;
  } catch (e) { return undefined; }
}
const merge = (items, news) => {      // news: Map id -> thing or null
  const out = [], seen = new Set();
  for (const i of items) { if (!news.has(i.id)) { out.push(i); continue; } seen.add(i.id); const n = news.get(i.id); if (n) out.push(n); }
  for (const [id, n] of news) if (n && !seen.has(id)) out.push(n);
  return out;
};
function put(tree, path, data) {
  const k = path.split('/').filter(Boolean); if (!k.length) return data || {};
  let o = tree; for (const p of k.slice(0, -1)) o = o[p] && typeof o[p] === 'object' ? o[p] : (o[p] = {});
  if (data === null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = data;
  return tree;
}
const remoteOf = l => new Map(Object.entries(l.tree.items || {}).filter(([, v]) => typeof v === 'string').map(([k, v]) => [dec(k), v]));

/* Changes of the others: into the drawing and into every undo step, so that Undo only takes back your own work. */
function take() {
  if (!L || !L.ready || S.code !== L.code || S.drag || !L.news) return;
  L.news = false;
  const now = remoteOf(L), mine = stateOf(S.items), news = new Map();
  for (const id of new Set([...now.keys(), ...L.known.keys()])) {
    const r = now.get(id), k = L.known.get(id); if (r === k) continue;
    if (mine.get(id) === k && mine.get(id) !== r) { const t = thing(id, r); if (t !== undefined) news.set(id, t); }      // not changed here meanwhile
  }
  L.known = now;
  if (news.size) {
    S.items = merge(S.items, news); S.undo = S.undo.map(u => merge(u, news)); S.redo = S.redo.map(u => merge(u, news));
    for (const id of S.sel) if (!byId(id)) S.sel.delete(id);
    const one = chosen(); if (one.length !== 1 || !one[0].pts || S.point >= one[0].pts.length) S.point = null;
    const f = document.activeElement; if (f && f.closest && f.closest('aside') && /^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName)) { draw(); f.addEventListener('blur', () => setTimeout(refresh), { once: true }); } else refresh();
    keep(L);
  }
  if (unsent().size) later(300);
}
function unsent() {
  const m = stateOf(S.items), out = new Map();
  for (const [id, t] of m) if (L.known.get(id) !== t) out.set(id, t);
  for (const id of L.known.keys()) if (!m.has(id)) out.set(id, null);
  return out;
}
/* A copy in this browser too: without internet you go on drawing, and it is sent later. */
const keep = l => store('readwrite', s => s.put({ known: [...l.known], now: [...stateOf(S.items)] }, 'team:' + TEAM.slice(0, 6) + ':' + l.code)).catch(() => {});
let sending = null, timer = 0, slow = 2000;
const later = ms => { clearTimeout(timer); timer = setTimeout(() => send().catch(() => {}), ms); };
async function send() {
  if (sending) { await sending; }
  const l = L; if (!l || !l.ready || S.code !== l.code) return;
  if (S.drag) return later(300);
  const out = unsent(); await keep(l); if (!out.size) { $('saved').textContent = l.lost ? 'No connection' : 'Saved online'; return; }
  sending = (async () => {
    try {
      const body = {}; for (const [id, t] of out) body[enc(id)] = t;
      await web(l.code + '/items', 'PATCH', body);
      for (const [id, t] of out) t === null ? l.known.delete(id) : l.known.set(id, t);
      if (!l.tree.items) l.tree.items = {}; for (const [id, t] of out) put(l.tree, 'items/' + enc(id), t);
      slow = 2000; l.lost = false; if (L === l) { await keep(l); $('saved').textContent = 'Saved online'; }
    } catch (e) { if (L === l) { l.lost = true; $('saved').textContent = 'Not online yet'; if (e.final) message(e.message); else { slow = Math.min(60000, slow * 1.7); later(slow); } } }
    finally { sending = null; bar(); }
  })();
  await sending;
}

function listen(l) {
  let first, bad; const got = new Promise((ok, no) => { first = ok; bad = no; }), es = l.es = new EventSource(at(l.code));
  const on = f => e => { if (L !== l && l.ready) return; const m = JSON.parse(e.data); if (m) { f(m); l.news = true; l.lost = false; first(); take(); people(); } };
  es.addEventListener('put', on(m => { l.tree = put(l.tree, m.path, m.data); }));
  es.addEventListener('patch', on(m => { for (const k in m.data) l.tree = put(l.tree, m.path + '/' + k, m.data[k]); }));
  es.addEventListener('cancel', () => { es.close(); bad(Object.assign(new Error('This team link is not valid. Ask for the current link.'), { final: true })); });
  es.onerror = async () => {
    l.lost = true; bar(); if (es.readyState !== 2) return;      // the browser tries again by itself
    try { await web(l.code + '/people', 'GET', undefined, '?shallow=true'); } catch (e) { if (e.final) { bad(e); if (L === l) message(e.message); return; } }
    await wait(5000); if (L === l && l.es === es) listen(l).catch(() => {});
  };
  return got;
}
function leave() { if (!L) return; L.es && L.es.close(); fetch(at(L.code + '/people/' + me), { method: 'DELETE', keepalive: true }).catch(() => {}); L = null; }

window.HELPER = async (url, body) => {
  const u = new URL(url, 'http://x');
  if (u.pathname === '/api/draft') { if (L && body.code === L.code) await send(); return { ok: true }; }
  if (u.pathname !== '/api/airport') return solo(url, body);
  const code = u.searchParams.get('code'); if (L && L.ready && L.code === S.code) await send().catch(() => {});
  leave();
  const d = await solo(url), old = base[code], l = L = { code, old: new Map(old.map(i => [i.id, i])), tree: {}, known: new Map(), made: new Map(), ready: false, lost: false, news: false };
  const here = await store('readonly', s => s.get('team:' + TEAM.slice(0, 6) + ':' + code)).catch(() => null);
  try { await Promise.race([listen(l), wait(9000).then(() => { throw new Error('slow'); })]); } catch (e) { if (e.final) throw e; l.lost = true; if (!here) throw new Error('No connection to the team drawing. Check your internet and reload this page.'); }
  const was = new Map(here ? here.known : []), mine = new Map(here ? here.now : []); l.known = l.lost ? was : remoteOf(l); l.news = false;
  const show = new Map(l.known);      // what I had not sent yet comes on top
  for (const id of new Set([...was.keys(), ...mine.keys()])) if (mine.get(id) !== was.get(id) && l.known.get(id) === was.get(id)) mine.has(id) ? show.set(id, mine.get(id)) : show.delete(id);
  const news = new Map(); for (const [id, t] of show) { const i = thing(id, t); if (i !== undefined) news.set(id, i); }
  return { ...d, items: merge(old, news), note: '' };
};

/* ---------- who is here ---------- */
const COLOURS = ['#e8590c', '#7048e8', '#2b8a3e', '#c2255c', '#1971c2', '#e67700', '#087f5b', '#862e9c'], colour = id => COLOURS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % COLOURS.length];
let marks, moved = false, told = 0;
function others() { const P = L && L.tree.people || {}, T = Math.max(0, ...Object.values(P).map(p => p && p.t || 0)); return Object.entries(P).filter(([id, p]) => id !== me && p && typeof p.n === 'string' && T - p.t < 70000); }
function people() {
  if (!marks) return; const O = L && L.ready ? others() : [];
  marks.replaceChildren(...O.filter(([, p]) => Number.isFinite(p.e) && Number.isFinite(p.o)).map(([id, p]) => { const q = toScreen([p.e, p.o]); return el('div', { className: 'mate', textContent: p.n.slice(0, 20), style: `left:${q[0]}px;top:${q[1]}px;--c:${colour(id)}` }); }));
  bar();
}
function bar() {
  const b = document.querySelector('#keep b'); if (!b || !L) return; const n = others().map(([, p]) => p.n.slice(0, 20));
  $('keep').classList.toggle('team', !L.lost);
  b.textContent = L.lost ? 'No connection. Go on drawing: it is kept in this browser and sent when the internet is back.' : 'Team drawing, saved online. ' + (n.length ? 'Also here now: ' + n.join(', ') : 'Nobody else is at this airport now.');
}
async function tell() {
  if (!L || !L.ready || !localStorage.helper) return; told = Date.now(); moved = false;
  const w = S.mouse ? toWorld(S.mouse) : null; await web(L.code + '/people/' + me, 'PUT', { n: localStorage.helper.slice(0, 20), t: { '.sv': 'timestamp' }, ...(w ? { e: Math.round(w[0] * 10) / 10, o: Math.round(w[1] * 10) / 10 } : {}) }).catch(() => {});
}

/* ---------- older versions ---------- */
const when = t => new Date(+t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function backup(force) {
  const l = L; if (!l || !l.ready || l.lost || !l.known.size) return false;
  const T = Object.keys(await web('saved/' + l.code, 'GET', undefined, '?shallow=true') || {}).sort((a, b) => a - b); if (!force && T.length && Date.now() - T[T.length - 1] < 3 * 3600e3) return false;
  await web(`saved/${l.code}/${Date.now()}`, 'PUT', JSON.stringify([...l.known])); for (const t of T.slice(0, Math.max(0, T.length - 40))) await web(`saved/${l.code}/${t}`, 'DELETE');
  return true;
}
async function older() {
  const l = L; if (!l) return;
  try {
    const T = Object.keys(await web('saved/' + l.code, 'GET', undefined, '?shallow=true') || {}).sort((a, b) => b - a);
    const back = async t => { try {
      const m = new Map(JSON.parse(await web(`saved/${l.code}/${t}`, 'GET'))); await send(); await backup(true); if (L !== l) return; const news = new Map();
      for (const id of new Set([...m.keys(), ...stateOf(S.items).keys()])) { const i = thing(id, m.get(id)); if (i !== undefined) news.set(id, i); }
      $('dialog').close(); commit(merge(S.items, news), []); } catch (e) { failed(e); } };
    dialog('Older versions of this airport', [para(T.length ? 'One is kept every few hours. Going back changes the drawing for the whole team. Undo takes it back.' : 'There are no older versions yet.'), ...T.slice(0, 15).map(t => el('p', {}, btn('Go back to ' + when(t), () => back(t))))], [close('Close')]);
  } catch (e) { failed(e); }
}

/* ---------- request a sign ---------- */
const PIC = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/, said = v => typeof v === 'string' ? v.slice(0, 600) : '';
/* A picture as a JPEG of at most 1600 pixels and about 600 KB. */
async function shrink(file) {
  let i; try { i = await createImageBitmap(file); } catch (e) { throw new Error('This file is not a picture the browser can open. Use a JPG or PNG, or paste a screenshot.'); }
  for (let side = 1600, q = .85; ; side *= .75, q = .75) {
    const k = Math.min(1, side / Math.max(i.width, i.height)), c = el('canvas', { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', q); if (d.length < 800000 || side < 500) return d;
  }
}
function askSign() {
  let pic = null, busy = false;
  const words = el('textarea', { rows: 4, maxLength: 600, placeholder: 'New sign: what is it, where does it stand, how big is it, what is written on it? Change: which one, and what should be different?' }), file = el('input', { type: 'file', accept: 'image/*' }), look = el('img', { hidden: true, alt: 'Your picture' }), bad = para('');
  words.style.cssText = 'width:100%;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:3px;resize:vertical'; look.style.cssText = 'display:block;max-width:100%;max-height:220px;margin-top:8px;border:1px solid var(--line)'; bad.style.color = '#a3161d'; words.setAttribute('aria-label', 'What you need');
  const use = async f => { if (!f) return; bad.textContent = ''; try { pic = await shrink(f); look.src = pic; look.hidden = false; } catch (e) { bad.textContent = e.message; } };
  file.onchange = () => use(file.files[0]);
  const pasted = e => { const f = [...(e.clipboardData || {}).files || []].find(f => /^image\//.test(f.type)); if (f) { e.preventDefault(); use(f); } }; addEventListener('paste', pasted); $('dialog').addEventListener('close', () => removeEventListener('paste', pasted), { once: true });
  const go = btn('Send', async () => {
    if (busy) return; if (!words.value.trim()) { bad.textContent = 'Please write what you need.'; return words.focus(); }
    busy = go.disabled = true; go.textContent = 'Sending…'; bad.textContent = '';
    try {
      const id = Date.now() + '-' + me, m = toWorld([canvas.clientWidth / 2, canvas.clientHeight / 2]), r = { n: (localStorage.helper || '').slice(0, 20), a: S.code, x: words.value.trim(), t: { '.sv': 'timestamp' }, e: Math.round(m[0]), o: Math.round(m[1]) };
      if (pic) await web('requests/pics/' + id, 'PUT', pic); await web('requests/list/' + id, 'PUT', r); await ring(`**New request** from ${r.n || 'a helper'} at ${r.a}:\n${r.x}`, pic).catch(() => {});
      dialog('Sent', [para('Your request is in the list now. You see there when it is in the editor.')], [btn('Show the list', askList), close('Close')]); count();
    } catch (e) { busy = go.disabled = false; go.textContent = 'Send'; bad.textContent = 'Not sent: ' + e.message; }
  }, { className: 'primary' });
  dialog('Request a sign or a change', [para('For something new, or a change to something that is already in the editor.'), words, para('Picture, not needed for a change. Choose one, or copy one and press Ctrl+V:'), file, look, bad], [btn('Show the list', askList), close('Cancel'), go]); words.focus();
}
/* Also into the Discord channel, when the team has a webhook (requests/hook). */
async function ring(text, pic) {
  const hook = await web('requests/hook', 'GET'); if (typeof hook !== 'string' || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(hook)) return;
  const f = new FormData(); f.append('payload_json', JSON.stringify({ content: text, allowed_mentions: { parse: [] } })); if (pic) f.append('files[0]', await (await fetch(pic)).blob(), 'sign.jpg'); await fetch(hook, { method: 'POST', body: f });
}
const requests = async () => Object.entries(await web('requests/list', 'GET') || {}).filter(([id, r]) => /^\d+-\w+$/.test(id) && r && typeof r === 'object').sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
async function count() { try { const n = (await requests()).filter(([, r]) => !r.done).length; $('ask').textContent = 'Request a sign or change' + (n ? ` (${n} open)` : ''); } catch (e) { /* only the number is missing */ } }
async function askList() {
  try {
    const R = await requests(), rows = R.slice(0, 60).map(([id, r]) => {
      const img = el('img', { alt: 'Picture of the request', hidden: true }), box = el('div'), state = btn(r.done ? 'Open it again' : 'Mark as done', async () => { state.disabled = true; try { await web(`requests/list/${id}/done`, 'PUT', r.done ? null : true); count(); await askList(); } catch (e) { failed(e); } });
      box.style.cssText = 'padding:10px 0;border-top:1px solid var(--line)' + (r.done ? ';opacity:.65' : ''); img.style.cssText = 'display:block;max-width:100%;max-height:260px;margin:6px 0;cursor:zoom-in';
      web('requests/pics/' + id, 'GET').then(p => { if (typeof p === 'string' && PIC.test(p)) { img.src = p; img.hidden = false; img.onclick = () => { img.style.maxHeight = img.style.maxHeight === 'none' ? '260px' : 'none'; }; } }).catch(() => {});
      const word = para(said(r.x)); word.style.whiteSpace = 'pre-line'; box.append(el('b', { textContent: `${r.done ? 'Done' : 'Open'}: ${said(r.n) || 'Somebody'}, ${said(r.a)}, ${when(parseInt(id))}` }), word, img, state); return box;
    }), all = el('div', {}, ...rows); all.style.cssText = 'max-height:60vh;overflow-y:auto';
    dialog('Requests', [R.length ? all : para('Nobody has requested anything yet.')], [btn('New request', askSign), close('Close')]);
  } catch (e) { failed(e); }
}

/* ---------- upload a finished airport ---------- */
const place = code => { const o = [...$('airport').options].find(o => o.value === code); return o ? o.textContent : code; };
async function upload() {
  if (S.draft) finish(); if (!L || !L.ready || S.code !== L.code) return message('This airport is still loading. Try again in a moment.');
  const code = S.code, w = changesOf(base[code], S.items), n = w.added.length, g = w.gone.length; let busy = false;
  if (!n && !g) return dialog('Nothing to upload yet', [para('Nothing is changed at this airport.')], [btn('Show uploaded airports', uploads), close('Close')]);
  const name = el('input', { type: 'text', value: localStorage.helper || '', maxLength: 20 }), words = el('textarea', { rows: 3, maxLength: 600, placeholder: 'Anything we should know? (not needed)' }), bad = para('');
  words.style.cssText = 'width:100%;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:3px;resize:vertical'; words.setAttribute('aria-label', 'Note'); bad.style.color = '#a3161d';
  const go = btn('Upload', async () => {
    if (busy) return; if (!name.value.trim()) return name.focus(); busy = go.disabled = true; go.textContent = 'Uploading…'; bad.textContent = ''; localStorage.helper = name.value.trim();
    try {
      const id = Date.now() + '-' + me, r = { n: localStorage.helper, a: code, x: words.value.trim(), t: { '.sv': 'timestamp' }, c: n, g };
      await web('sent/files/' + id, 'PUT', JSON.stringify({ helvetiaAirport: 1, code, by: r.n, time: today(), ...w, blank: AIRPORTS[code].blank })); await web('sent/list/' + id, 'PUT', r);
      await ring(`**Airport uploaded:** ${place(code)} from ${r.n}, ${n} new or changed, ${g} deleted.${r.x ? '\n' + r.x : ''}`).catch(() => {});
      dialog('Uploaded', [para(place(code) + ' is uploaded. Nothing else to do.'), para('You can go on drawing and upload it again later. The newest one counts.')], [btn('Show uploaded airports', uploads), close('Close')]);
    } catch (e) { busy = go.disabled = false; go.textContent = 'Upload'; bad.textContent = 'Not uploaded: ' + e.message; }
  }, { className: 'primary' });
  dialog('Upload ' + place(code), [para(`${n} new or changed, ${g} deleted or replaced. Upload it when the airport is ready for the map. No file is saved on your PC.`), row('Your name', name), words, bad], [btn('Show uploaded airports', uploads), close('Cancel'), go]);
}
async function uploads() {
  try {
    const R = Object.entries(await web('sent/list', 'GET') || {}).filter(([id, r]) => /^\d+-\w+$/.test(id) && r && typeof r === 'object').sort((a, b) => parseInt(b[0]) - parseInt(a[0])), rows = R.slice(0, 80).map(([id, r]) => {
      const code = said(r.a).replace(/[^A-Z0-9]/g, ''), who = said(r.n) || 'Somebody', box = el('div'), get = btn('Save as file', async () => { get.disabled = true; try {
        const a = el('a', { href: URL.createObjectURL(new Blob([await web('sent/files/' + id, 'GET')], { type: 'application/json' })), download: `${code}_${who.replace(/[^\p{L}\p{N}]+/gu, '-')}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } catch (e) { failed(e); } get.disabled = false; });
      const word = para(`${+r.c || 0} new or changed, ${+r.g || 0} deleted. ` + (r.got ? 'Taken over for the map.' : 'Waiting to be taken over.') + (said(r.x) ? '\n' + said(r.x) : '')); word.style.whiteSpace = 'pre-line'; box.style.cssText = 'padding:10px 0;border-top:1px solid var(--line)';
      box.append(el('b', { textContent: `${place(code)}: ${who}, ${when(parseInt(id))}` }), word, get); return box;
    }), all = el('div', {}, ...rows); all.style.cssText = 'max-height:60vh;overflow-y:auto';
    dialog('Uploaded airports', [R.length ? all : para('No airport is uploaded yet.')], [close('Close')]);
  } catch (e) { failed(e); }
}

/* ---------- start, called by the editor when everything is loaded ---------- */
window.HELPER_START = () => {
  const newcomer = !localStorage.helper; if (newcomer) localStorage.helper = '?'; start(); if (newcomer) delete localStorage.helper; askButton(askSign); count();
  marks = el('div', { id: 'mates' }); $('stage').append(marks);
  const paint0 = paint; paint = () => { paint0(); people(); };
  const open0 = open; let line = Promise.resolve(); open = code => line = line.then(() => one(code)).catch(failed);      // one airport after the other
  const one = async code => {
    await open0(code); const l = L; if (!l || S.code !== l.code || l.code !== code) return; l.ready = true; l.news = true; take(); bar(); tell(); $('saved').textContent = l.lost ? 'No connection' : 'Saved online';
    await offer(l); backup().catch(() => {});
  };
  $('versions').textContent = 'Older versions'; $('versions').onclick = older; $('install').textContent = 'Save file to PC'; $('install').title = 'A backup of this airport in your Downloads folder'; upButton(upload);
  const css = el('style'); css.textContent = '#keep.team{background:#cdeccf;color:#10331a}#mates{position:absolute;inset:0;overflow:hidden;pointer-events:none}.mate{position:absolute;margin:4px 0 0 4px;padding:1px 6px;border-radius:0 8px 8px 8px;background:var(--c);color:#fff;font-size:12px;white-space:nowrap}'; document.head.append(css);
  $('map').addEventListener('pointermove', () => { moved = true; });
  setInterval(() => { take(); if ($('saved').textContent === 'Draft saved') $('saved').textContent = L && L.lost ? 'No connection' : 'Saved online'; const age = Date.now() - told; if (age > 20000 || moved && age > 1500 && others().length) tell(); }, 400);
  addEventListener('pagehide', leave); addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); addEventListener('online', () => later(100));
  if (newcomer) {
    const f = el('input', { type: 'text', maxLength: 20 }), go = () => { if (!f.value.trim()) return f.focus(); localStorage.helper = f.value.trim(); $('dialog').close(); tell(); };
    dialog('Welcome to the team drawing', [para('Choose your airport at the top left. Everybody with this link draws in the same drawing and sees the changes of the others right away.'), para('Everything is saved online by itself. Undo only takes back your own work.'), row('Your name', f)], [btn('Start', go, { className: 'primary' })]); f.focus();
  }
};
/* Work from before, drawn alone in this browser: offered once for each airport. */
async function offer(l) {
  const w = await store('readonly', s => s.get(l.code)).catch(() => null), done = 'asked:' + TEAM.slice(0, 6) + ':' + l.code;
  if (!w || !(w.added.length + w.gone.length) || localStorage[done] || $('dialog').open) return;
  dialog('Add your own drawing?', [para(`You drew at this airport alone in this browser before: ${w.added.length} new or changed, ${w.gone.length} deleted. Do you want to add that to the team drawing?`)], [btn('Not now', () => $('dialog').close()), btn('Add it', () => {
    $('dialog').close(); if (L !== l) return; localStorage[done] = 1; const m = withChanges(S.items, w); commit(m.items, m.fresh.filter(i => i.layer !== 'real').map(i => i.id));
  }, { className: 'primary' })]);
}
})();
