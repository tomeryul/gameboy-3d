// The maps on the other side of the border. The game itself only keeps the one the player is in; here the towns and roads that touch it
// are built ahead of time from the cartridge, in a worker, so that they stand where they belong before the player gets there.
import { MEET } from './places.js';
import { World, isRom } from './world.js';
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
  make(hdr) {
    const w = new World(this), L = this.r32(hdr); w.refresh(); w.at = { hdr: HDR }; this.u8.copyWithin(HDR, RAM + hdr - 0x08000000, RAM + hdr - 0x08000000 + 28);
    const mw = this.r32(L), mh = this.r32(L + 4), b = { w: mw + 15, h: mh + 14, p: 0 }; if (b.w * b.h * 2 > HDR) return null; const grid = new Uint16Array(this.buffer, 0, b.w * b.h).fill(0x3ff), own = this.squares(w, L);
    for (let y = 0; y < mh; y++) grid.set(own.subarray(y * mw, y * mw + mw), (y + M) * b.w + M);
    for (const q of around(this.r32, this.r8, hdr)) { const d = this.squares(w, this.r32(q.hdr)); for (let y = -M; y < mh + M; y++) for (let x = -M; x < mw + M + 1; x++) { if (x >= 0 && y >= 0 && x < mw && y < mh) continue; const X = x - q.dx, Y = y - q.dy; if (X >= 0 && Y >= 0 && X < q.w && Y < q.h) grid[(y + M) * b.w + x + M] = d[Y * q.w + X]; } }
    const T = w.T = Object.assign(w.tileset(L), { L }); w.parse(L, b, T); if (!w.map?.outdoor) return null;
    const m = w.mesh(); return { mesh: { verts: m.verts, count: m.count, blocks: m.blocks, ways: m.ways && { d: m.ways.d, W: m.ways.W, H: m.ways.H }, atlas: m.atlas.slice(0, (m.atlasW || 1024) * (m.rows || 16)), atlasW: m.atlasW || 1024, rows: m.rows || 16, inst: (m.inst ?? []).map(g => ({ ...g, pos: Float32Array.from(g.pos) })) }, tiles: T.tiles, rgb: T.rgb, ts: T.ts[1], W: w.map.W, H: w.map.H, lie: lie(w), lawn: w.lawn(), beh: w.map.beh, kind: w.map.kind, grid: grid.slice(), form: form(w.map), tops: w.tops };
  }
}
// how high the ground lies on every square
// what building the mesh settles about the ground: slopes and the level under houses
const form = ({ h, ramp, slope, bladed }) => ({ h, ramp, slope, bladed });
export const lie = w => { const { W, H } = w.map, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = w.heightAt(x + .5, y + .5); return o; };

const inWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope; let shelf;
if (inWorker) { console.warn = () => {}; onmessage = ({ data }) => { if (data.rom) { shelf = new Shelf(data.rom); return; } let out = null; try { out = shelf.make(data.hdr); } catch {} const t = []; if (out) { t.push(out.mesh.verts.buffer, out.mesh.atlas.buffer, out.lie.buffer); } postMessage({ key: data.key, out }, t); }; }

// keeps what was built, asks for what is missing, and says where everything goes
export class Neighbours {
  constructor(rom) { this.kept = new Map(); this.asked = new Set(); this.list = []; this.version = 0; try { this.worker = new Worker(new URL('./near.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => { this.asked.delete(data.key); this.keep(data.key, data.out); this.dirty = true; }; this.worker.onerror = () => { this.worker = null; this.asked.clear(); }; const b = new ArrayBuffer(RAM + rom.length); new Uint8Array(b).set(rom, RAM); this.worker.postMessage({ rom: b }, [b]); } catch { this.worker = null; } }
  stop() { this.worker?.terminate(); this.worker = null; }
  keep(key, out) { this.kept.delete(key); this.kept.set(key, out); for (const k of this.kept.keys()) { if (this.kept.size <= 9) break; if (!this.list.some(n => n.key === k) && k !== this.here) this.kept.delete(k); } }
  // called for every picture; cheap unless the map has changed or something new has arrived
  look(w) {
    if (!w.map?.outdoor || w.T.cat?.s?.cave || w.at?.hdr === undefined) { if (this.list.length) { this.list = []; this.version++; } this.from = null; return; }
    const r32 = p => w.r32(p), one = w.dv.getUint32(w.iw + 0x5ad0, true) - 0x02000000; if (one < 0x100 || one > 0x3c000) return; const g = w.dv.getUint8(w.ew + one + 4), m = w.dv.getUint8(w.ew + one + 5), hdr = headerOf(r32, g, m); if (!isRom(hdr) || r32(hdr) !== w.T.L) return;
    const from = g + '.' + m; if (from === this.from && w.version === this.seen && !this.dirty) return; this.from = from; this.here = from; this.seen = w.version;
    if (w.raw) { const r = w.raw, T = w.T; this.keep(from, { mesh: { ...r, atlas: r.atlas.slice(0, r.atlasW * r.rows) }, tiles: T.tiles, rgb: T.rgb, ts: T.ts[1], W: w.map.W, H: w.map.H, lie: w.map.lie ??= lie(w), lawn: w.lawn(), beh: w.map.beh, kind: w.map.kind, grid: null, form: form(w.map) }); w.raw = null; } this.dirty = false;
    const all = around(r32, p => w.u8[w.rom + p - 0x08000000], hdr), lay = w.map.lie ??= lie(w), W = w.map.W, H = w.map.H, list = [];
    for (const q of all) { if (!this.kept.has(q.key)) { if (this.worker && !this.asked.has(q.key)) { this.asked.add(q.key); this.worker.postMessage({ key: q.key, hdr: q.hdr }); } continue; } const o = this.kept.get(q.key); if (!o) continue; this.keep(q.key, o);
      // both maps know the squares along the border: there the ground has to meet
      // (and most of all where one can walk across)
      const E = PAD + M, rim = q.dy === -q.h ? (x, y) => Math.abs(y - E + .5) < 2 : q.dx === -q.w ? (x, y) => Math.abs(x - E + .5) < 2 : q.dx === W - 2 * E - 1 ? (x, y) => Math.abs(x - q.dx - E + .5) < 2 : (x, y) => Math.abs(y - q.dy - E + .5) < 2, steps = (x, y) => !w.map.hard[y * W + x] && rim(x, y);
      const n = new Map(); for (let y = Math.max(PAD, PAD + q.dy); y < Math.min(H - PAD, q.dy + o.H - PAD); y++) for (let x = Math.max(PAD, PAD + q.dx); x < Math.min(W - PAD, q.dx + o.W - PAD); x++) { const d = Math.round((lay[y * W + x] - o.lie[(y - q.dy) * o.W + x - q.dx]) * 4) / 4; n.set(d, (n.get(d) || 0) + (steps(x, y) ? 40 : 1)); }
      let up = 0, best = 0; for (const [d, c] of n) if (c > best) { best = c; up = d; } const meet = MEET[from + '>' + q.key]; if (meet !== undefined) up = meet; list.push({ ...q, up, o }); }
    const sum = L => L.map(n => n.key + n.dx + ',' + n.dy + ',' + n.up).join(); if (sum(list) !== sum(this.list) || this.cut !== w.version) { this.version++; } this.cut = w.version; this.list = list;
  }
  // every piece of land is drawn once: inside a map by that map, around them by the map on screen, and beyond that by the first neighbour that reaches there
  owner(w) { const E = PAD + M, L = this.list, W = w.map.W, H = w.map.H, mw = W - 2 * E - 1, mh = H - 2 * E; return (x, z) => { if (x >= E && z >= E && x < E + mw && z < E + mh) return -1; for (let i = 0; i < L.length; i++) { const n = L[i]; if (x >= E + n.dx && z >= E + n.dy && x < E + n.dx + n.w && z < E + n.dy + n.h) return i; } if (x >= 0 && z >= 0 && x < W && z < H) return -1; for (let i = 0; i < L.length; i++) { const n = L[i]; if (x >= n.dx && z >= n.dy && x < n.dx + n.o.W && z < n.dy + n.o.H) return i; } return -1; }; }
}
// where two maps do not agree on a height, a bank of earth closes the step between them
export function banks(w, list, own) {
  const { W, H } = w.map, lay = w.map.lie, v = [], EARTH = -10 - (17 | 11 << 5 | 9 << 10); if (!lay) return new Float32Array(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (own(x + .5, y + .5) >= 0) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, i = own(X + .5, Y + .5); if (i < 0) continue; const n = list[i], u = X - n.dx, t = Y - n.dy; if (u < 0 || t < 0 || u >= n.o.W || t >= n.o.H) continue;
      const p = lay[y * W + x], q = n.o.lie[t * n.o.W + u] + n.up, lo = Math.min(p, q) - .02, hi = Math.max(p, q); if (hi - lo < .08) continue; const s = a ? .78 : .88, e = a ? [[x + (a > 0), y], [x + (a > 0), y + 1]] : [[x, y + (b > 0)], [x + 1, y + (b > 0)]];
      for (const [[c, d], h] of [[e[0], hi], [e[1], hi], [e[1], lo], [e[0], lo]]) v.push(c, h, d, 0, 0, EARTH, s, 0); } }
  return Float32Array.from(v);
}
// the part of a mesh that lies on its owner's land
export function part(mesh, mine, dx = 0, dz = 0) {
  const v = mesh.verts, inst = (mesh.inst ?? []).map(g => { const pos = []; for (let i = 0; i < g.pos.length; i += 3) if (mine(g.pos[i] + dx, g.pos[i + 2] + dz)) pos.push(g.pos[i], g.pos[i + 1], g.pos[i + 2]); return { ...g, pos: Float32Array.from(pos) }; });
  // whole blocks stay as they are; of a block that is shared out, the pieces on the own side are copied
  if (mesh.blocks) { const { list, cells, W, H } = mesh.blocks, keep = [], bits = []; for (const b of list) { let yes = 0, no = 0; for (let z = b.cz; z < Math.min(H, b.cz + B); z++) for (let x = b.cx; x < Math.min(W, b.cx + B); x++) mine(x + .5 + dx, z + .5 + dz) ? yes++ : no++; if (!no) { keep.push(b); continue; } if (yes) for (let i = b.from; i < b.from + b.n; i++) if (mine(cells[i] % W + .5 + dx, Math.floor(cells[i] / W) + .5 + dz)) bits.push(i); } const rest = new Float32Array(bits.length * 32); bits.forEach((i, k) => rest.set(v.subarray(i * 32, i * 32 + 32), k * 32)); return { ...mesh, blocks: { ...mesh.blocks, list: keep }, rest, inst }; }
  const out = new Float32Array(v.length); let n = 0;
  for (let i = 0; i < v.length; i += 32) { const x = (v[i] + v[i + 8] + v[i + 16] + v[i + 24]) / 4 + dx, z = (v[i + 2] + v[i + 10] + v[i + 18] + v[i + 26]) / 4 + dz; if (!mine(x, z)) continue; out.set(v.subarray(i, i + 32), n); n += 32; }
  return { ...mesh, verts: out.subarray(0, n), count: n / 8, inst };
}
