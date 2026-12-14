// Bolo playground helper: who is at the playground right now, and the shared sandpit.
// Plain Node, no packages. Bolo's nginx passes /play/ on to this on 127.0.0.1:8090.
// Everything lives in memory: pets leave when their page stops checking in, and the sandpit
// starts empty again if the app restarts.
'use strict';
const http = require('http');

const PORT = +process.env.PORT || 8090;
const HOST = process.env.HOST || '127.0.0.1';
const MAX_PLAYERS = 8;      // pets shown at once
const MAX_BLOCKS = 60;      // pieces in the sandpit
const TTL = 6000;           // a pet that hasn't checked in for this long has gone home
const KINDS = ['cube', 'tower', 'roof', 'flag'];
const SPECIES = ['bolo', 'pip', 'moko', 'zuzu', 'chirp'];
const ACTS = ['idle', 'slide', 'swing', 'sand', 'wave'];

const players = new Map();  // id -> { p: public state, at: last check-in }
let sand = { ver: 1, blocks: [] }; let bid = 0;
let events = []; let evN = 0;  // waves between pets

const num = (v, lo, hi, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const idOk = s => typeof s === 'string' && /^[a-z0-9]{8,24}$/.test(s);
const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 12);

function sweep(now) {
  for (const [id, v] of players) if (now - v.at > TTL) players.delete(id);
  events = events.filter(e => now - e.at < 8000);
}
function publicMe(id, me) {
  const a = me.act && typeof me.act === 'object' ? me.act : {};
  return {
    id, name: cleanName(me.name) || 'Pet',
    sp: SPECIES.includes(me.sp) ? me.sp : 'bolo', col: Math.round(num(me.col, 0, 0xffffff, 0)), st: Math.round(num(me.st, 0, 2, 0)),
    x: +num(me.x, -8, 8).toFixed(2), z: +num(me.z, -3, 3).toFixed(2),
    act: { k: ACTS.includes(a.k) ? a.k : 'idle', n: Math.round(num(a.n, 0, 1e9)), i: Math.round(num(a.i, 0, 1)), to: idOk(a.to) ? a.to : undefined }
  };
}
function applyOp(id, op) {
  if (!op || typeof op !== 'object') return;
  if (op.op === 'add') {
    if (sand.blocks.length >= MAX_BLOCKS || !KINDS.includes(op.k)) return;
    sand.blocks.push({ id: ++bid, k: op.k, gx: Math.round(num(op.gx, -4, 4)), gz: Math.round(num(op.gz, -2, 2)), c: Math.round(num(op.c, 0, 5)), by: id });
    sand.ver++;
  } else if (op.op === 'del') {
    const n = sand.blocks.length; sand.blocks = sand.blocks.filter(b => b.id !== op.id); if (sand.blocks.length !== n) sand.ver++;
  } else if (op.op === 'clear') {
    if (sand.blocks.length) { sand.blocks = []; sand.ver++; }
  }
}
function sync(body, now) {
  const id = body.id; if (!idOk(id)) return [400, { error: 'id' }];
  if (body.me === null) { players.delete(id); return [200, { ok: true }]; }
  if (!body.me || typeof body.me !== 'object') return [400, { error: 'me' }];
  if (!players.has(id) && players.size >= MAX_PLAYERS) return [200, { full: true, now }];
  players.set(id, { p: publicMe(id, body.me), at: now });
  (Array.isArray(body.ops) ? body.ops.slice(0, 6) : []).forEach(op => applyOp(id, op));
  (Array.isArray(body.ev) ? body.ev.slice(0, 3) : []).forEach(e => {
    if (e && e.k === 'wave' && idOk(e.to) && e.to !== id) events.push({ n: ++evN, at: now, from: id, to: e.to, k: 'wave' });
  });
  const since = num(body.en, 0, 1e12, 0);
  return [200, {
    now, en: evN,
    players: [...players.values()].map(v => v.p).filter(p => p.id !== id),
    sand: body.sv === sand.ver ? null : sand,
    ev: events.filter(e => e.n > since && e.to === id).map(e => ({ n: e.n, from: e.from, k: e.k }))
  }];
}
function send(res, code, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(b) });
  res.end(b);
}
const server = http.createServer((req, res) => {
  const now = Date.now(); sweep(now);
  const path = (req.url || '').split('?')[0];
  if (req.method === 'GET' && path === '/play/count') return send(res, 200, { n: players.size });
  if (req.method === 'POST' && path === '/play/sync') {
    let raw = ''; let big = false;
    req.on('data', c => { raw += c; if (raw.length > 8192) { big = true; req.destroy(); } });
    req.on('end', () => {
      if (big) return;
      let body; try { body = JSON.parse(raw); } catch (e) { return send(res, 400, { error: 'json' }); }
      const [code, out] = sync(body || {}, Date.now()); send(res, code, out);
    });
    return;
  }
  send(res, 404, { error: 'not found' });
});
if (require.main === module) server.listen(PORT, HOST, () => console.log(`bolo playground on ${HOST}:${PORT}`));
module.exports = { server, sync, _reset: () => { players.clear(); sand = { ver: 1, blocks: [] }; events = []; } };
