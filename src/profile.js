/* Optional profile. Without one, progress lives in this browser only (localStorage, as before).
   With a profile name, Bolo's own server on the Olares also keeps a copy, so the same name opens the
   same progress in another browser. The file is named after a SHA-256 of the name, so the server
   never sees the name itself. On Olares the page carries <meta name="bolo-store" content="/profiles/">
   ("off" when the server cannot write); elsewhere (the plain page) there is no meta and no profile. */
const KEY = 'bolo3d.v1', PKEY = 'bolo3d.profile', AKEY = 'bolo3d.at', DKEY = 'bolo3d.dirty', BKEY = 'bolo3d.backup';
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
export const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const clean = s => String(s || '').replace(/[<>&"]/g, '').trim().replace(/\s+/g, ' ').slice(0, 40);

/* 'none': no server here (hide everything); 'off': server can't save; 'on': profiles work */
export function storeMode() {
  const m = document.querySelector('meta[name="bolo-store"]'); if (!m) return 'none';
  if (m.content !== '/profiles/') return 'off';
  if (!(window.isSecureContext && window.crypto && crypto.subtle)) return 'off';
  return 'on';
}
export const profileName = () => storeMode() === 'on' ? (ls.get(PKEY) || '') : '';

async function fileUrl(name) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bolo3d:' + norm(name)));
  return '/profiles/' + [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('') + '.json';
}
async function getRemote(name) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(await fileUrl(name), { cache: 'no-store', credentials: 'same-origin', signal: ctl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); if (!j || typeof j.S !== 'object') throw new Error('bad file'); return j;
  } finally { clearTimeout(t); }
}
async function putRemote(name, S, keepalive = false) {
  const at = Date.now(); const body = JSON.stringify({ v: 1, at, S });
  const r = await fetch(await fileUrl(name), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, credentials: 'same-origin', keepalive: keepalive && body.length < 60000 });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  ls.set(AKEY, String(at)); ls.del(DKEY); return at;
}

/* what the start screen shows: 'local' | 'synced' | 'saving' | 'error' */
let state = 'local', listener = null;
const setState = s => { state = s; if (listener) listener(s); };
export const onState = fn => { listener = fn; fn(state); };

/* Called once at start-up, before Play. If another browser saved newer progress, take it and reload. */
export async function checkOnLoad() {
  const name = profileName(); if (!name) return { reload: false };
  try {
    const j = await getRemote(name);
    if (!j) { await putRemote(name, JSON.parse(ls.get(KEY) || '{}')); setState('synced'); return { reload: false }; }
    const localAt = +(ls.get(AKEY) || 0);
    if (j.at > localAt && !ls.get(DKEY)) { ls.set(KEY, JSON.stringify(j.S)); ls.set(AKEY, String(j.at)); return { reload: true }; }
    if (ls.get(DKEY)) await putRemote(name, JSON.parse(ls.get(KEY) || '{}'));
    setState('synced'); return { reload: false };
  } catch (e) { setState('error'); return { reload: false }; }
}

/* Switch to a profile name. Returns 'loaded' (page should reload), 'made' (new profile from this
   browser's progress) or throws when the Olares can't be reached. */
export async function useProfile(raw, S) {
  const name = clean(raw); if (norm(name).length < 3) throw new Error('short');
  const j = await getRemote(name);
  if (j) {
    const cur = ls.get(KEY); if (cur) ls.set(BKEY, cur);
    ls.set(KEY, JSON.stringify(j.S)); ls.set(AKEY, String(j.at)); ls.set(PKEY, name); ls.del(DKEY);
    return 'loaded';
  }
  await putRemote(name, S); ls.set(PKEY, name); setState('synced'); return 'made';
}
export function leaveProfile() { ls.del(PKEY); ls.del(AKEY); ls.del(DKEY); clearTimeout(timer); setState('local'); }

/* every save: mark as not yet on the Olares and send it a moment later */
let timer = 0, latest = null;
export function queueSave(S) {
  const name = profileName(); if (!name) return;
  ls.set(DKEY, '1'); latest = S; clearTimeout(timer);
  timer = setTimeout(flush, 1500);
}
async function flush(keepalive = false) {
  const name = profileName(); if (!name || !latest) return;
  clearTimeout(timer); timer = 0;
  if (!keepalive) setState('saving');
  try { await putRemote(name, latest, keepalive); setState('synced'); }
  catch (e) { setState('error'); timer = setTimeout(flush, 20000); }
}
// send what is pending when the page is hidden or closed
const bye = () => { if (timer && ls.get(DKEY)) flush(true); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') bye(); });
window.addEventListener('pagehide', bye);
