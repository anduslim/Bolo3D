/* Playground link: on the Olares, Bolo's own small helper at /play/ tells every device who is at the
   playground and what is in the sandpit. The page carries <meta name="bolo-play" content="/play/">
   when the helper is there; without it (the plain page) the playground is for one child. */
const PIDKEY = 'bolo3d.pid';

export function playUrl() {
  const m = document.querySelector('meta[name="bolo-play"]');
  return m && m.content === '/play/' ? '/play/' : '';
}
export function playerId() {
  let id = null; try { id = localStorage.getItem(PIDKEY); } catch (e) { }
  if (!id || !/^[a-z0-9]{8,24}$/.test(id)) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
    try { localStorage.setItem(PIDKEY, id); } catch (e) { }
  }
  return id;
}
async function post(body, keepalive = false) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch(playUrl() + 'sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', cache: 'no-store', keepalive, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* how many pets are at the playground now; null when there is no helper or it can't be reached */
export async function playCount() {
  if (!playUrl()) return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(playUrl() + 'count', { cache: 'no-store', credentials: 'same-origin', signal: ctl.signal });
    if (!r.ok) return null; const j = await r.json(); return Number.isFinite(j.n) ? j.n : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}

/* a live link while the child is at the playground.
   me() returns this pet's state; onData gets {players, sand, ev, full} after each check-in. */
export class PlayLink {
  constructor(me, onData) {
    this.id = playerId(); this.me = me; this.onData = onData;
    this.ops = []; this.ev = []; this.sv = 0; this.en = 0; this.on = false; this.busy = false; this.fails = 0;
  }
  get live() { return !!playUrl(); }
  start() {
    if (!this.live || this.on) return; this.on = true;
    const loop = async () => {
      if (!this.on) return;
      if (!this.busy && !document.hidden) await this.tick();
      if (this.on) this.timer = setTimeout(loop, this.fails ? Math.min(4000, 400 * this.fails) : 320);
    };
    loop();
  }
  async tick() {
    this.busy = true; const ops = this.ops.splice(0), ev = this.ev.splice(0);
    try {
      const j = await post({ id: this.id, me: this.me(), ops: ops.map(({ ref, ...o }) => o), ev, sv: this.sv, en: this.en });
      this.fails = 0; ops.forEach(o => { if (o.ref) o.ref.sent = true; });
      if (j.sand) this.sv = j.sand.ver;
      if (j.en) this.en = Math.max(this.en, j.en);
      if (this.on) this.onData(j);
    } catch (e) { this.fails++; this.ops.unshift(...ops.filter(o => o.op !== 'add' || this.fails < 3)); if (this.on && this.fails >= 3) this.onData({ offline: true }); }
    this.busy = false;
  }
  add(op) { if (this.on) this.ops.push(op); }
  wave(to) { if (this.on) this.ev.push({ k: 'wave', to }); }
  stop() {
    if (!this.on) return; this.on = false; clearTimeout(this.timer);
    post({ id: this.id, me: null }, true).catch(() => { });
  }
}
