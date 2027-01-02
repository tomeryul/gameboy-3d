// The maps on the other side of the border. The game itself only keeps the one the player is in; here the towns and roads that touch it
// are built ahead of time from the cartridge, in a worker, so that they stand where they belong before the player gets there.
import { MEET } from './places.js';
import { World, isRom } from './world.js';
import { groundAt } from './survey.js';
import { B } from './land.js';

const M = 7, PAD = 10, GROUPS = 0x09e7b5f0, RAM = 0x40000, HDR = 0x30000;

// what touches a map: [{key, hdr, dx, dy, w, h}] in squares, from the map's own corner
export function around(r32, u8, hdr) {
  const c = r32(hdr + 12), out = []; if (!isRom(c)) return out; const n = r32(c), p = r32(c + 4), L = r32(hdr), W = r32(L), H = r32(L + 4); if (n > 8 || !isRom(p)) return out;
  for (let i = 0; i < n; i++) {
    const e = p + i * 12, dir = u8(e), off = r32(e + 4) | 0, g = u8(e + 8), m = u8(e + 9), t = r32(GROUPS + g * 4); if (dir < 1 || dir > 4 || g > 90 || !isRom(t)) continue; const q = r32(t + m * 4); if (!isRom(q) || !isRom(r32(q))) continue;
    const l = r32(q), w = r32(l), h = r32(l + 4); if (!(w > 0 && h > 0 && w < 400 && h < 400)) continue;
    const dx = dir === 3 ? -w : dir === 4 ? W : off, dy = dir === 2 ? -h : dir === 1 ? H : off; if (out.some(q => dx < q.dx + q.w && q.dx < dx + w && dy < q.dy + q.h && q.dy < dy + h)) continue;      // of two that share a place, the game goes to the first
    out.push({ key: g + '.' + m, hdr: q, w, h, dx, dy }); }
  return out;
}
export const headerOf = (r32, g, m) => { const t = r32(GROUPS + g * 4); return g < 91 && isRom(t) ? r32(t + m * 4) : 0; };

// one map by itself, out of the cartridge: the same steps as for the map on screen
export class Shelf {
  constructor(buffer) {
    this.buffer = buffer; this.u8 = new Uint8Array(buffer); this.dv = new DataView(this.buffer);
    this.memory = { buffer: this.buffer }; this.r32 = p => this.dv.getUint32(RAM + p - 0x08000000, true); this.r8 = p => this.u8[RAM + p - 0x08000000];
  }
  mem(n) { return n === 8 ? RAM : 0; } ioptr() { return 0; }
  squares(w, L) { const n = this.r32(L) * this.r32(L + 4), p = this.r32(L + 12), v = this.r32(p), b = (v & 255) === 0x10 && v >>> 8 === n * 2 ? w.lz(p) : this.u8.slice(RAM + p - 0x08000000, RAM + p - 0x08000000 + n * 2); return new Uint16Array(b.buffer, 0, n); }
  make(hdr, live) {
    const w = new World(this), L = this.r32(hdr); w.refresh(); w.at = { hdr: HDR }; this.u8.copyWithin(HDR, RAM + hdr - 0x08000000, RAM + hdr - 0x08000000 + 28);
    const mw = this.r32(L), mh = this.r32(L + 4), b = { w: mw + 15, h: mh + 14, p: 0 }; if (b.w * b.h * 2 > HDR) return null; const grid = new Uint16Array(this.buffer, 0, b.w * b.h).fill(0x3ff), own = this.squares(w, L);
    for (let y = 0; y < mh; y++) grid.set(own.subarray(y * mw, y * mw + mw), (y + M) * b.w + M);
    for (const q of around(this.r32, this.r8, hdr)) { const d = this.squares(w, this.r32(q.hdr)); for (let y = -M; y < mh + M; y++) for (let x = -M; x < mw + M + 1; x++) { if (x >= 0 && y >= 0 && x < mw && y < mh) continue; const X = x - q.dx, Y = y - q.dy; if (X >= 0 && Y >= 0 && X < q.w && Y < q.h) grid[(y + M) * b.w + x + M] = d[Y * q.w + X]; } }
    if (live?.length === grid.length) grid.set(live);      // as the story has changed it
    const T = w.T = Object.assign(w.tileset(L), { L }); w.parse(L, b, T); if (!w.map?.outdoor) return null;
    return pack(w, w.mesh(), grid.slice());
  }
}
// all that is kept of a map once it is built: what is drawn, and what is asked about the ground later
const ASKED = ['outdoor', 'W', 'H', 'h', 'ramp', 'slope', 'bladed', 'hard', 'beh', 'bridge', 'decks', 'kind', 'id', 'sunny', 'mood', 'indoor'];
export function pack(w, m, grid) {
  const T = w.T, mesh = { verts: m.verts, count: m.count, blocks: m.blocks, ways: m.ways && { d: m.ways.d, W: m.ways.W, H: m.ways.H }, atlas: m.atlas.slice(0, (m.atlasW || 1024) * (m.rows || 16)), atlasW: m.atlasW || 1024, rows: m.rows || 16, inst: (m.inst ?? []).map(g => ({ ...g, pos: Float32Array.from(g.pos) })) };
  return { mesh, map: Object.fromEntries(ASKED.map(k => [k, w.map[k]])), tops: w.tops, lawn: w.lawn(), grid, L: T.L, T: { ts: T.ts, tiles: T.tiles, rgb: T.rgb, step: T.step, meta: T.meta, L: T.L }, cave: !!T.cat?.s?.cave };
}
const buffers = o => { const s = new Set(), go = v => { if (!v || typeof v !== 'object') return; if (ArrayBuffer.isView(v)) s.add(v.buffer); else if (v instanceof Map) return; else for (const k in v) if (k !== 'inst') go(v[k]); }; go(o); for (const g of o.mesh.inst) s.add(g.pos.buffer); return [...s]; };

const inWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope; let shelf; const sent = new Set();
if (inWorker) { console.warn = () => {}; onmessage = ({ data }) => { if (data.rom) { shelf = new Shelf(data.rom); return; } let out = null; try { out = shelf.make(data.hdr, data.grid); } catch {}
  // one kind of tree is sent once, however many maps it grows on
  if (out) for (const g of out.mesh.inst) if (g.shared) { if (sent.has(g.shared)) g.verts = null; else sent.add(g.shared); }
  postMessage({ key: data.key, out }, out ? buffers(out).filter(b => b !== shelf.buffer) : []); }; }

// --- the land around the player ---------------------------------------------------------
// All maps lie in one world, each at its own place and height, and the camera, the light and the people move through that world. Stepping over a border
// changes nothing in it. Only what is near is there: maps are built in the worker while they are still out of sight, and let go when they are far behind.
const E = PAD + M, LOAD = 76, DROP = 96, ROOM = 80e6, FADE = 24;
const away = (n, x, y) => Math.hypot(Math.max(n.x + E - x, 0, x - n.x - E - n.w), Math.max(n.y + E - y, 0, y - n.y - E - n.h)), over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export class Neighbours {
  constructor(rom) {
    this.kept = new Map(); this.asked = new Set(); this.wants = new Map(); this.shapes = new Map(); this.links = new Map(); this.pieces = []; this.plan = []; this.list = []; this.here = null; this.epoch = 0; this.spot = null; this.at = { x: 0, y: 0 }; this.moved = null;
    try { this.worker = new Worker(new URL('./near.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => this.got(data.key, data.out); this.worker.onerror = () => { this.worker = null; this.asked.clear(); }; const b = new ArrayBuffer(RAM + rom.length); new Uint8Array(b).set(rom, RAM); this.worker.postMessage({ rom: b }, [b]); } catch { this.worker = null; } }
  stop(gl) { this.worker?.terminate(); this.worker = null; this.clear(gl); }
  clear(gl) { for (const p of this.pieces) gl?.forget(p); this.pieces = []; this.plan = []; this.list = []; if (gl) gl.light.list = []; }
  got(key, out) { this.asked.delete(key); if (out) for (const g of out.mesh.inst) if (g.shared) { if (g.verts) this.shapes.set(g.shared, g.verts); else g.verts = this.shapes.get(g.shared); } this.keep(key, out); this.spot = null; if (key === this.here) this.fresh = true; }
  keep(key, e) {
    if (e) { e.bytes = e.mesh.verts.byteLength + e.mesh.atlas.byteLength + 5e5; e.map.T = e.T; } this.kept.delete(key); this.kept.set(key, e); let sum = 0; for (const q of this.kept.values()) sum += q?.bytes ?? 0;
    for (const [k, q] of this.kept) { if (sum < ROOM) break; if (!q || k === key || k === this.here || this.pieces.some(p => p.key === k) || this.plan.some(p => p.key === k)) continue; this.kept.delete(k); sum -= q.bytes; } }
  // which map the game is in now
  which(w, L) { const r32 = p => w.r32(p), one = w.dv.getUint32(w.iw + 0x5ad0, true) - 0x02000000; if (one >= 0x100 && one < 0x3c000) { const g = w.dv.getUint8(w.ew + one + 4), m = w.dv.getUint8(w.ew + one + 5), hdr = headerOf(r32, g, m); if (isRom(hdr) && r32(hdr) === L) return { key: g + '.' + m, hdr }; } const n = this.plan.find(n => r32(n.hdr) === L && n.key !== this.here); return n ? { key: n.key, hdr: n.hdr } : null; }
  // the game has a map on screen: is it here already, or on its way? Otherwise it has to be built at once (null)
  meet(w, L, b) {
    const k = this.which(w, L); this.now = k; if (!k) return null; const e = this.kept.get(k.key), near = this.plan.find(n => n.key === k.key), live = new Uint16Array(w.buf, b.p, b.w * b.h);
    if (e) { if (this.same(e.grid, live)) this.wants.delete(k.key); else if (this.worker) { this.wants.set(k.key, live.slice()); this.spot = null; } else return null; return e; }
    return this.worker && near && this.pieces.length && !this.kept.has(k.key) ? 'soon' : null; }
  tiles(L) { for (const e of this.kept.values()) if (e?.L === L) return e.T; return null; }
  same(g, live) { if (g.length !== live.length) return false; for (let i = 0; i < g.length; i++) if ((g[i] ^ live[i]) & 0xfff && !((g[i] & 1023) === 1023 && (live[i] & 1023) === 1023)) return false; return true; }
  // the map on screen has changed: on foot into the next one, or through a door into another place
  enter(w, gl) {
    const k = this.now ?? { key: 'L' + w.T.L, hdr: 0 }, was = this.here, out = this.out; this.here = k.key; this.out = false; this.spot = null; this.fresh = false;
    if (!w.map.pending && !this.kept.get(k.key)) { const b = w.backup(w.at.bak, w.T.L); this.keep(k.key, pack(w, w.mesh(), new Uint16Array(w.buf, b.p, b.w * b.h).slice())); w.map = this.kept.get(k.key).map; }
    if (was === k.key && !out) return; const n = this.pieces.find(p => p.key === k.key) ?? this.plan.find(p => p.key === k.key), walked = !out && !!n;
    if (walked) this.moved = [n.x - this.at.x, n.y - this.at.y]; else { this.epoch++; this.jumped = true; if (gl) gl.gy = undefined; }
    if (n) { this.at = n; return; } this.clear(gl); const L = w.r32.bind(w), h = k.hdr ? L(k.hdr) : w.T.L; this.at = { key: k.key, hdr: k.hdr, x: 0, y: 0, w: L(h), h: L(h + 4) }; this.plan = [this.at]; }
  leave() { if (this.out) return; this.out = true; this.epoch++; }
  touching(w, n) { if (!n.hdr) return []; let l = this.links.get(n.key); if (!l) this.links.set(n.key, l = around(p => w.r32(p), p => w.u8[w.rom + p - 0x08000000], n.hdr)); return l; }
  // once a picture. Never more than one piece of work in it, so that no picture takes long
  step(w, gl) {
    if (this.fresh) { this.fresh = false; const e = this.kept.get(this.here); if (e) w.map = e.map; }
    if (w.map.pending && !this.worker) w.key = '';
    // through a door: the place itself has to stand there in the very first picture
    if (this.jumped) { const e = this.kept.get(this.here); let p = this.pieces.find(p => p.key === this.here && !p.next); if (!p && e) this.plan = this.plan.map(n => n === this.at ? p = this.place(n, e) : n); if (p) { this.at = p; while (!p.ready) this.work(p, gl); p.veil = 0; this.settle(); while (this.pieces.some(p => p.cut)) this.trim(gl); this.jumped = false; } }
    const A = this.at, x = w.cam.px / 16 + 7.5 + PAD + A.x, y = w.cam.py / 16 + 5.5 + PAD + A.y; if (!this.spot || Math.abs(x - this.spot[0]) + Math.abs(y - this.spot[1]) > 3) { this.spot = [x, y]; this.look(w, gl, x, y); }
    this.advance(gl);
    for (const p of this.pieces) if (p.ready && p.veil > 0) { p.veil = Math.max(0, p.veil - 1 / FADE); if (!p.veil) this.settle(); }
    gl.quads = 0; for (const p of this.pieces) if (p.ready) gl.quads += p.e.mesh.count / 4; }
  look(w, gl, x, y) {
    const A = this.at, plan = [A], far = n => away(n, x, y), cave = this.kept.get(this.here)?.cave;
    if (!cave) for (let i = 0; i < plan.length && plan.length < 24; i++) { const p = plan[i]; for (const q of this.touching(w, p)) { const n = { key: q.key, hdr: q.hdr, w: q.w, h: q.h, x: p.x + q.dx, y: p.y + q.dy, by: p.key }; if (plan.some(o => o.key === n.key || over(o, n)) || far(n) > LOAD) continue; plan.push(this.pieces.find(o => o.key === n.key && o.x === n.x && o.y === n.y && !o.next) ?? n); } }
    for (const p of [...this.pieces]) if (!plan.includes(p) && p.key !== this.here && !p.next && (far(p) > DROP || plan.some(n => n.key === p.key || over(n, p)))) this.remove(p, gl);
    plan.sort((a, b) => (b === A) - (a === A) || far(a) - far(b)); this.plan = plan; this.list = plan.filter(n => n !== A && far(n) < 70).map(n => ({ key: n.key, hdr: n.hdr, w: n.w, h: n.h, dx: n.x - A.x, dy: n.y - A.y }));
    // one map at a time: first what has changed underfoot, then the nearest that is missing
    for (const n of plan) { const e = this.kept.get(n.key); if (e) { if (!this.pieces.some(p => p.key === n.key)) { const p = this.place(n, e); if (n === A) this.at = p; plan[plan.indexOf(n)] = p; } else { const old = this.pieces.find(p => p.key === n.key); if (old.e !== e && !this.pieces.some(p => p.next && p.key === n.key)) { const p = this.place(old, e); p.next = old; p.up = old.up; } } } }
    if (this.worker && !this.asked.size) { const n = plan.find(n => this.wants.has(n.key) || !this.kept.has(n.key)); if (n) { this.asked.add(n.key); this.worker.postMessage({ key: n.key, hdr: n.hdr, grid: this.wants.get(n.key) }); this.wants.delete(n.key); } } }
  place(n, e) { this.keep(n.key, e); const p = { key: n.key, hdr: n.hdr, x: n.x, y: n.y, w: n.w, h: n.h, by: n.by, e, W: e.map.W, H: e.map.H, up: undefined, stage: 0, ready: false, veil: 1, mask: null, cut: false }; this.pieces.push(p); return p; }
  remove(p, gl) { this.pieces = this.pieces.filter(q => q !== p); gl?.forget(p); this.settle(); }
  work(p, gl) {
    if (!p.mask) { if (p.up === undefined) p.up = this.rise(p); p.mask = this.mine(p, this.pieces.filter(q => q === p || q.ready && q.key !== p.key)); return; }
    if (!p.sent) { p.stage = gl.send(p, p.stage); p.sent = !p.stage; return; }
    cut(p, this.pieces.filter(q => q.ready && q.key !== p.key)); gl.trim(p); p.ready = true; gl.light.near = '';
    if (p.next) { const old = p.next; p.next = null; p.veil = 0; if (this.at === old) this.at = p; this.plan = this.plan.map(q => q === old ? p : q); this.remove(old, gl); } }
  advance(gl) { const p = this.pieces.find(p => !p.ready); if (p) this.work(p, gl); else this.trim(gl); }
  // what stands for good shares out the squares between the maps; what is still fading in lies over the others until then
  settle() { const on = this.pieces.filter(p => p.ready && !p.veil), new1 = []; for (const p of on) { const m = this.mine(p, on); if (!p.on || m.some((v, i) => v !== p.mask[i])) { p.mask = m; p.on = true; new1.push(p); } } for (const p of on) if (new1.some(q => p.x <= q.x + q.W && q.x <= p.x + p.W && p.y <= q.y + q.H && q.y <= p.y + p.H)) p.cut = true; }
  trim(gl) { const p = this.pieces.find(p => p.cut); if (!p) return; p.cut = false; cut(p, this.pieces.filter(q => q.ready && !q.veil && q !== p)); gl.trim(p); gl.light.near = ''; }
  // every square is drawn once: inside a map by that map, and around the maps by the one it lies beside (the seams are straight that way), whoever walks where
  mine(p, all) {
    const { W, H } = p, m = new Uint8Array(W * H), off = (q, X, Y) => { const a = Math.max(q.x + E - X, 0, X - q.x - E - q.w + 1), b = Math.max(q.y + E - Y, 0, Y - q.y - E - q.h + 1); return a && b ? 2 : a || b ? 1 : 0; }, rest = all.filter(q => q !== p && p.x < q.x + q.W && q.x < p.x + W && p.y < q.y + q.H && q.y < p.y + H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let yes = 1; const X = x + p.x, Y = y + p.y, d = off(p, X, Y); if (d) for (const q of rest) { if (X < q.x || Y < q.y || X >= q.x + q.W || Y >= q.y + q.H) continue; const o = off(q, X, Y); if (o < d || o === d && rank(q) < rank(p)) { yes = 0; break; } } m[y * W + x] = yes; } return m; }
  // both maps know the squares along the border: there the ground has to meet, and most of all where one can walk across
  rise(p) {
    const q = this.pieces.find(q => q.key === p.by && q.ready) ?? this.pieces.find(q => q.ready && q.key !== p.key && over(q, { x: p.x - 14, y: p.y - 14, w: p.w + 28, h: p.h + 28 })); if (!q) return 0; const meet = MEET[q.key + '>' + p.key]; if (meet !== undefined) return q.up + meet; const n = new Map(), by = (r, X, Y) => Math.max(r.x + E - X, 0, X - r.x - E - r.w + 1, r.y + E - Y, Y - r.y - E - r.h + 1);
    for (let Y = PAD + Math.max(p.y, q.y); Y < Math.min(p.y + p.H, q.y + q.H) - PAD; Y++) for (let X = PAD + Math.max(p.x, q.x); X < Math.min(p.x + p.W, q.x + q.W) - PAD; X++) { const a = ground(q, X + .5, Y + .5), b = ground(p, X + .5, Y + .5), d = Math.round((a - b) * 4) / 4; n.set(d, (n.get(d) || 0) + (!q.e.map.hard[(Y - q.y) * q.W + X - q.x] && by(p, X, Y) < 3 && by(q, X, Y) < 3 ? 40 : 1)); }
    let up = 0, best = 0; for (const [d, c] of n) if (c > best) { best = c; up = d; } return q.up + up; }
  // whose square this is; where nothing is yet, the map that reaches there
  owner(x, y) { const X = Math.floor(x), Y = Math.floor(y); for (const p of this.pieces) if (p.ready && !p.veil && X >= p.x && Y >= p.y && X < p.x + p.W && Y < p.y + p.H && p.mask[(Y - p.y) * p.W + X - p.x]) return p; return null; }
  height(x, y, e) { const p = this.owner(x, y) ?? (this.at.ready ? this.at : this.pieces.find(p => p.ready)); return p ? ground(p, x, y, e) + p.up : 0; }
  top(x, y) { const p = this.owner(x, y); return p?.e.tops ? p.e.tops[(Math.floor(y) - p.y) * p.W + Math.floor(x) - p.x] + p.up : -99; }
}
// the game numbers its towns before its roads: where both reach, the town goes on
const rank = p => { const [g, m] = p.key.split('.').map(Number); return g * 256 + m || 0; };
const ground = (p, x, y, e) => groundAt(p.e.map, x - p.x, y - p.y, e);
// where two maps do not agree on a height, a bank of earth closes the step between them
export function banks(p, all) {
  const { W, H, mask } = p, v = [], EARTH = -10 - (17 | 11 << 5 | 9 << 10), rest = all.filter(q => q !== p && q.mask && p.x <= q.x + q.W && q.x <= p.x + W && p.y <= q.y + q.H && q.y <= p.y + H); if (!rest.length) return new Float32Array(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!mask[y * W + x]) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H && mask[Y * W + X]) continue; const q = rest.find(q => { const u = X + p.x - q.x, t = Y + p.y - q.y; return u >= 0 && t >= 0 && u < q.W && t < q.H && q.mask[t * q.W + u]; }); if (!q || q.key < p.key) continue;
      const h = ground(p, x + p.x + .5, y + p.y + .5), g = ground(q, X + p.x + .5, Y + p.y + .5) + q.up - p.up, lo = Math.min(h, g) - .02, hi = Math.max(h, g); if (hi - lo < .08) continue; const s = a ? .78 : .88, e = a ? [[x + (a > 0), y], [x + (a > 0), y + 1]] : [[x, y + (b > 0)], [x + 1, y + (b > 0)]];
      for (const [[c, d], k] of [[e[0], hi], [e[1], hi], [e[1], lo], [e[0], lo]]) v.push(c, k, d, 0, 0, EARTH, s, 0); } }
  return Float32Array.from(v);
}
// the part of a map that lies on its own squares: whole blocks stay as they are, of a block that is shared out the pieces on the own side are copied
function cut(p, all) {
  const { mask, W, H } = p, m = p.e.mesh, v = m.verts, bank = banks(p, all); const cell = (x, z) => mask[Math.max(0, Math.min(H - 1, Math.floor(z))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)))]; const runs = []; let many = 0; const take = (i, yes) => { if (!yes) return; const r = runs.at(-1); if (r && r[1] === i) r[1]++; else runs.push([i, i + 1]); many++; };
  if (m.blocks) { const keep = []; for (const b of m.blocks.list) { let yes = 0, no = 0; for (let z = b.cz; z < Math.min(H, b.cz + B); z++) for (let x = b.cx; x < Math.min(W, b.cx + B); x++) mask[z * W + x] ? yes++ : no++; if (!no) keep.push(b); else if (yes) for (let i = b.from; i < b.from + b.n; i++) take(i, mask[m.blocks.cells[i]]); } p.blocks = keep; }
  else { p.blocks = null; if (mask.every(a => a)) p.whole = true; else { p.whole = false; for (let i = 0; i < v.length / 32; i++) { const o = i * 32; take(i, cell((v[o] + v[o + 8] + v[o + 16] + v[o + 24]) / 4, (v[o + 2] + v[o + 10] + v[o + 18] + v[o + 26]) / 4)); } } }
  const rest = new Float32Array(many * 32 + bank.length); let at = 0; for (const [a, b] of runs) { rest.set(v.subarray(a * 32, b * 32), at); at += (b - a) * 32; } rest.set(bank, at); p.rest = rest;
  p.stands = m.inst.map(g => { const pos = []; for (let i = 0; i < g.pos.length; i += 3) if (cell(g.pos[i], g.pos[i + 2])) pos.push(g.pos[i], g.pos[i + 1], g.pos[i + 2]); return Float32Array.from(pos); });
}
