/* The video shop: each video costs 5 stars. A bought video waits on the TV at home,
   and tapping it there opens it in YouTube (one watch per video bought).
   Grown-ups can swap the shop's videos for exact YouTube links behind the PIN. */
export const PRICE = 5;
const q = s => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(s);
export const SEED_VIDS = () => [
  ['Counting songs', '🔢', q('counting songs for kids')], ['ABC sounds', '🔤', q('abc phonics song for kids')],
  ['Dinosaurs', '🦕', q('dinosaur songs for kids')], ['Farm animals', '🐮', q('farm animal sounds for kids')],
  ['Trains', '🚂', q('trains for kids')], ['Space', '🚀', q('space for kids')]
].map(([t, ic, url], i) => ({ id: 'v' + i, t, ic, url }));
export const VID_ICONS = ['🎬', '🎵', '🔢', '🔤', '🦕', '🐮', '🚂', '🚀', '🐠', '🦁', '🚒', '🌈', '🎨', '🧸', '🐶', '🌍'];

export function ensureVids(S) {
  if (!S.vids || typeof S.vids !== 'object') S.vids = {};
  const V = S.vids;
  if (!Array.isArray(V.list)) V.list = SEED_VIDS();
  if (!Array.isArray(V.own)) V.own = [];
  if (typeof V.next !== 'number') V.next = 100;
  return V;
}

// only plain YouTube addresses, so the TV never opens anything else
export function youTubeUrl(s) {
  let u; try { u = new URL(String(s || '').trim()); } catch (e) { return null; }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.toLowerCase();
  if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtubekids.com', 'youtubekids.com'].includes(h)) return null;
  if (u.username || u.password || u.port) return null;
  return u.href;
}

export function buy(S, vidId) {
  const V = ensureVids(S), v = V.list.find(x => x.id === vidId);
  if (!v || (S.stars || 0) < PRICE) return null;
  S.stars -= PRICE;
  const o = { k: 'o' + (V.next++), v: v.id, t: v.t, ic: v.ic, url: v.url };
  V.own.push(o); return o;
}
// watching uses the video up and gives back its address
export function watch(S, k) {
  const V = ensureVids(S), i = V.own.findIndex(x => x.k === k); if (i < 0) return null;
  const o = V.own.splice(i, 1)[0]; const url = youTubeUrl(o.url);
  if (!url) return null;
  V.watched = (V.watched || 0) + 1; return url;
}
export function addVid(S, t, ic, url) {
  const V = ensureVids(S); t = String(t || '').trim().slice(0, 24); const u = youTubeUrl(url);
  if (!t || !u) return null;
  const v = { id: 'v' + (V.next++), t, ic: ic || '🎬', url: u }; V.list.push(v); return v;
}
export function removeVid(S, id) { const V = ensureVids(S), n = V.list.length; V.list = V.list.filter(x => x.id !== id); return V.list.length < n; }
