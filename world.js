// Turns a running FireRed-engine overworld into a 3D diorama.
// It reads the live map, tiles, palettes and sprites from the emulator's memory; it contains no game data itself.

import { craft } from './craft.js';
import { PLACES } from './places.js';
import { HOMES } from './homes.js';
import { cavern } from './cavern.js';
import { blocks } from './land.js';
import { Catalog } from './catalog.js';
import { survey, groundAt } from './survey.js';
import { build } from './build.js';
import { extrude } from './extrude.js';
import { readRoom } from './rooms.js';
import { buildRoom, levels } from './buildroom.js';

export const isRom = p => p >= 0x08000000 && p < 0x0A000000;
const mod = (a, n) => ((a % n) + n) % n;
const PAD = 10;            // rings of border blocks drawn past the map's own margin
const PRIMARY = 640;       // blocks in the primary tileset

// places the game files as insides that lie under the open sky (snowfields, a roof garden, piers, decks), and two halls of ice and fire that are caves
const OPEN = new Set([0x8fc7854, 0x906a094, 0x942cfb0, 0x8ed1c34, 0x8f9d880, 0x959c07c, 0x8fda48c, 0x8fda3ec, 0x8ecd264, 0x9713a08, 0x8ca5b6c, 0x91f1988, 0x8ec93bc, 0x9715310]), ROCKY = new Set([0x9072740, 0x9072c14]);
export class World {
  constructor(emu) { this.emu = emu; this.at = null; this.map = null; this.key = ''; this.cam = null; }

  // --- memory helpers -------------------------------------------------------
  refresh() {
    const m = this.emu.memory.buffer;
    if (this.buf !== m) {
      this.buf = m; this.dv = new DataView(m); this.u8 = new Uint8Array(m); const e = this.emu;
      this.ew = e.mem(2); this.iw = e.mem(3); this.pal = e.mem(5); this.vram = e.mem(6); this.oam = e.mem(7); this.rom = e.mem(8); this.io = e.ioptr();
    }
  }
  r32(p) { return this.dv.getUint32(this.rom + p - 0x08000000, true); }
  r16(p) { return this.dv.getUint16(this.rom + p - 0x08000000, true); }
  reg(o) { return this.dv.getUint16(this.io + o, true); }
  isLayout(p) {
    if (!isRom(p) || p & 3 || p > 0x09ffffe0) return false;
    const w = this.r32(p), h = this.r32(p + 4);
    return w > 0 && w < 400 && h > 0 && h < 400 && [8, 12, 16, 20].every(o => isRom(this.r32(p + o)));
  }

  // --- locate the map header and the working copy of the map ----------------
  find() {
    const { dv, ew, iw } = this;
    if (this.at) { const L = dv.getUint32(ew + this.at.hdr, true); if (this.isLayout(L) && this.backup(this.at.bak, L)) return L; }
    for (let i = 0; i < 0x40000; i += 4) {
      const L = dv.getUint32(ew + i, true); if (!this.isLayout(L)) continue;
      for (let j = 0; j < 0x8000 - 12; j += 4) if (this.backup(j, L)) { this.at = { hdr: i, bak: j }; return L; }
    }
    return 0;
  }
  backup(j, L) {
    const { dv, iw } = this, w = dv.getUint32(iw + j, true), h = dv.getUint32(iw + j + 4, true), p = dv.getUint32(iw + j + 8, true);
    if (w !== this.r32(L) + 15 || h !== this.r32(L + 4) + 14 || p >>> 24 !== 2 || p & 1) return null;
    return { w, h, p: this.ew + p - 0x02000000 };
  }

  // --- tilesets (read from the ROM the player loaded) -----------------------
  lz(p, max) {
    const o = this.rom + p - 0x08000000, u = this.u8; if (u[o] !== 0x10) return u.slice(o, o + max);
    const n = u[o + 1] | u[o + 2] << 8 | u[o + 3] << 16, out = new Uint8Array(n); let s = o + 4, d = 0;
    while (d < n) { const f = u[s++]; for (let b = 7; b >= 0 && d < n; b--) {
      if (f >> b & 1) { const a = u[s++], c = u[s++], len = (a >> 4) + 3, dist = ((a & 15) << 8 | c) + 1; for (let k = 0; k < len && d < n; k++, d++) out[d] = out[d - dist]; }
      else out[d++] = u[s++]; } }
    return out;
  }
  tileset(L) {
    const ts = [this.r32(L + 16), this.r32(L + 20)], tiles = new Uint8Array(0x8000), rgb = new Uint16Array(256);
    ts.forEach((t, k) => {
      const comp = this.u8[this.rom + t - 0x08000000] & 1, src = this.r32(t + 4), max = k ? 384 * 32 : 640 * 32;
      const o = this.rom + src - 0x08000000, d = comp ? this.lz(src, max) : this.u8.slice(o, o + max);
      tiles.set(d.subarray(0, max), k ? 640 * 32 : 0);
      const pp = this.r32(t + 8); for (let i = k ? 112 : 0; i < (k ? 208 : 112); i++) rgb[i] = this.r16(pp + i * 2);
    });
    const span = this.r32(ts[0] + 20) - this.r32(ts[0] + 12), step = span === PRIMARY * 24 ? 24 : 16;
    return { ts, tiles, rgb, step, meta: ts.map(t => this.r32(t + 12)) };
  }
  // The three drawn layers of a block, as 4 tile entries each: [bottom, middle, top]
  entry(T, m, layer, i) { const k = m < PRIMARY ? 0 : 1; return this.r16(T.meta[k] + (k ? m - PRIMARY : m) * T.step + (layer * 4 + i) * 2); }

  // --- is the overworld on screen, and where is the camera? -----------------
  // where the game itself says the character stands and looks: 0 north, 1 east, 2 south, 3 west
  self() { const S = this.spots; if (!S) return null; const o = this.ew + S.obj; return { x: this.dv.getInt16(o + 0x10, true), y: this.dv.getInt16(o + 0x12, true), way: [2, 2, 0, 3, 1][this.dv.getUint8(o + 0x18) & 15] ?? 2 }; }
  // the same as a place of the picture: between the square the player leaves and the one they step on
  standing() { const S = this.spots; if (!S) return null; const o = this.ew + S.obj, g = k => this.dv.getInt16(o + k, true); if (!(this.dv.getUint8(o) & 1)) return null; const x = g(16), y = g(18), u = g(20), v = g(22); if (Math.abs(x - u) + Math.abs(y - v) > 2) return { x0: (x - 7) * 16, x1: (x - 7) * 16, y0: y * 16 - 72, y1: y * 16 - 72 }; return { x0: (Math.min(x, u) - 7) * 16, x1: (Math.max(x, u) - 7) * 16, y0: Math.min(y, v) * 16 - 72, y1: Math.max(y, v) * 16 - 72 }; }
  // can the character step onto this square? Doors, ladders and ledges count, for the game does something there
  free(x, y, way) {
    const S = this.spots; if (!S || !this.at || !this.T) return true; const { dv, ew } = this, b = this.backup(this.at.bak, this.T.L); if (x < 0 || y < 0 || x >= b.w || y >= b.h) return false;
    const c = dv.getUint16(b.p + (y * b.w + x) * 2, true), m = c & 1023, k = m < PRIMARY ? 0 : 1; if (m === 1023) return false; const beh = this.r32(this.r32(this.T.ts[k] + 20) + (k ? m - PRIMARY : m) * 4) & 511;
    if (beh >= 0x60 && beh <= 0x71) return true; if (beh >= 0x38 && beh <= 0x3b) return [2, 0, 3, 1][way] === beh - 0x38; if (c >> 10 & 3) return false;
    const e = dv.getUint8(ew + S.obj + 0x0b) & 15, z = c >> 12; if (e && z && z !== 15 && z !== e) return false;
    for (let n = 1; n < 16; n++) { const o = ew + S.obj + n * 0x24; if (dv.getUint8(o) & 1 && dv.getInt16(o + 0x10, true) === x && dv.getInt16(o + 0x12, true) === y && (dv.getUint8(o + 0x0b) & 15) === e) return false; }
    return true;
  }
  track() {
    this.refresh();
    const dc = this.reg(0); if ((dc & 7) !== 0 || dc & 0x80 || !(dc & 0x0400)) return false;
    const L = this.find(); if (!L) return false;
    const b = this.backup(this.at.bak, L), T = this.T && this.T.L === L ? this.T : (this.T = this.near?.tiles(L) ?? Object.assign(this.tileset(L), { L }));
    const cnt = this.reg(12); if (cnt >> 2 & 3 || cnt & 0x80) return false;
    const scr = this.vram + (cnt >> 8 & 31) * 2048, hx = this.reg(24) & 255, vy = this.reg(26) & 255, layer = T.step === 24 ? 1 : 0;
    const c0 = hx >> 4, r0 = vy >> 4, seen = [];
    for (let y = 1; y < 10; y += 2) for (let x = 0; x < 15; x += 2) {
      const cx = (c0 + x) & 15, cy = (r0 + y) & 15, o = scr + (cy * 64 + cx * 2) * 2;
      seen.push(x, y, this.dv.getUint16(o, true), this.dv.getUint16(o + 66, true));
    }
    const score = (mx, my, stop) => {
      let ok = 0, bad = 0;
      for (let i = 0; i < seen.length; i += 4) {
        const x = mx + seen[i], y = my + seen[i + 1]; let m = 1023;
        if (x >= 0 && y >= 0 && x < b.w && y < b.h) m = this.dv.getUint16(b.p + (y * b.w + x) * 2, true) & 1023;
        if (m === 1023) m = this.borderAt(L, x, y);
        if (this.entry(T, m, layer, 0) === seen[i + 2] && this.entry(T, m, layer, 3) === seen[i + 3]) ok++; else if (++bad > stop) return 0;
      }
      return ok;
    };
    const need = 24; let best = 0, bx = 0, by = 0; const n = seen.length / 4;
    const tryAt = (x, y) => { const s = score(x, y, n - need); if (s > best) { best = s; bx = x; by = y; } };
    // in long grass and on bare floors every row looks like the next one, so the tiles alone cannot tell them apart:
    // first where the game's own scrolling has taken the last place, then where the game says the player stands, and only then a look around
    const fx = hx & 15, fy = vy & 15, was = this.cam && this.cam.L === L && this.cam.hx !== undefined ? this.cam : null, near8 = v => v << 24 >> 24, me = this.standing(), apart = (x, y) => me ? Math.max(0, me.x0 - x * 16 - fx, x * 16 + fx - me.x1) + Math.max(0, me.y0 - y * 16 - fy, y * 16 + fy - me.y1) : 0;
    // just over a border the game has the new map but, for a moment, still the old numbers: this picture waits for the next one
    if (me && this.cam && this.cam.L !== L && this.stood && Math.abs(me.x1 - this.stood.x1) + Math.abs(me.y1 - this.stood.y1) < 20 && (this.held = (this.held || 0) + 1) < 3) return false;
    let px = 0, py = 0, led = false; if (was) { px = was.px + near8(hx - was.hx); py = was.py + near8(vy - was.vy); tryAt(px >> 4, py >> 4); led = best >= need; }
    if (me && (!led || apart(bx, by))) { const old = best, ox = bx, oy = by; best = 0; for (let y = me.y0 - fy + 15 >> 4; y * 16 + fy <= me.y1; y++) for (let x = me.x0 - fx + 15 >> 4; x * 16 + fx <= me.x1; x++) { const s = score(x, y, n - need); if (s > best || s === best && s && was && Math.abs(x * 16 + fx - px) + Math.abs(y * 16 + fy - py) < Math.abs(bx * 16 + fx - px) + Math.abs(by * 16 + fy - py)) { best = s; bx = x; by = y; } } if (best < need || led && best < old) { best = old; bx = ox; by = oy; } }
    if (best < need && this.cam && this.cam.L === L) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { tryAt(this.cam.mx + dx, this.cam.my + dy); if (best > n - 3) break; }
    if (best < need && (this.miss = (this.miss || 0) + 1) % 4 === 1) { for (let y = -4; y < b.h; y++) for (let x = -7; x < b.w; x++) tryAt(x, y); }
    if (best < need) return false;
    this.miss = 0;
    this.cam = { L, mx: bx, my: by, px: bx * 16 + (hx & 15), py: by * 16 + (vy & 15), hx, vy }; this.held = 0; this.stood = me;
    let h = L; const words = b.w * b.h; for (let i = 0; i < words; i++) h = (h * 31 + this.dv.getUint16(b.p + i * 2, true)) | 0;
    if (h !== this.key) { this.key = h; this.parse(L, b, T); this.version = (this.version || 0) + 1; }
    return true;
  }
  borderAt(L, x, y) {
    let w = this.u8[this.rom + L + 24 - 0x08000000], h = this.u8[this.rom + L + 25 - 0x08000000]; if (!w || !h || w > 16 || h > 16) w = h = 2;
    return this.r16(this.r32(L + 8) + (mod(y - 7, h) * w + mod(x - 7, w)) * 2) & 1023;
  }

  parse(L, b, T) {
    // the maps around have been built ahead: then there is nothing to do but to step onto this one
    const e = this.near?.meet(this, L, b); if (e === 'soon') { this.map = { outdoor: true, pending: true, W: b.w + PAD * 2, H: b.h + PAD * 2, T, indoor: false }; this.map.sunny = this.underSky(); this.map.mood = this.mood(T); return; } if (e) { this.map = e.map; this.tops = e.tops; return; }
    T.cat ??= new Catalog(this, T);
    const inside = !T.cat.s || this.at?.hdr !== undefined && this.u8[this.ew + this.at.hdr + 23] === 8 && b.w * b.h < 1300 && !OPEN.has(L) && !ROCKY.has(L);
    if (inside) {
      try { const r = b.w * b.h < 6900 && readRoom(this, L, b, T, PAD); if (r && r.walls.length >= Math.min(4, r.cw * .4) && r.wh >= 16) { const mesh = buildRoom(r, T), lv = levels(r); if (mesh) { this.map = { room: true, mood: 'room', indoor: true, raw: r, floorAt: (x, y) => lv.walk(x - r.x0, y - r.y0), T, W: r.W, H: r.H, comps: r.things, ready: mesh }; return; } } } catch (e) { console.warn(e); }
      if (!T.cat.s) this.parseRoom(L, b, T); if (!T.cat.s && this.map) this.map.mood ??= 'room'; if (!T.cat.s) return;
    }
    try { this.map = { outdoor: true, ...survey(this, L, b, T, PAD) }; PLACES[T.L]?.shape?.(this.map, PAD + 7); this.map.sunny = this.underSky(); this.map.mood = this.mood(T); if (this.map.mood === 'room') { let n = 0; const M = this.map; for (let y = PAD; y < M.H - PAD; y++) for (let x = PAD; x < M.W - PAD; x++) { const i = y * M.W + x; if (M.kind[i] === 9 || M.beh[i] >= 0x10 && M.beh[i] <= 0x1b) n++; } if (n > (M.H - PAD * 2) * (M.W - PAD * 2) * .12) this.map.mood = 'day'; } } catch (e) { console.warn(e); this.parseRoom(L, b, T); }
  }
  // the squares that the game itself calls a sign to read
  signs() { const out = new Set(), ev = this.dv.getUint32(this.ew + this.at.hdr + 4, true); if (!isRom(ev)) return out; const n = this.dv.getUint8(this.rom + ev - 0x08000000 + 3), p = this.r32(ev + 16); if (!n || n > 80 || !isRom(p)) return out; for (let i = 0; i < n; i++) if (this.dv.getUint8(this.rom + p - 0x08000000 + i * 12 + 5) < 5) out.add((this.r16(p + i * 12 + 2) + 7 + PAD) * this.map.W + this.r16(p + i * 12) + 7 + PAD); return out; }
  // places that were designed by hand
  made(land) { const P = PLACES[this.T.L]; return P || this.wild() ? craft((this.wilds = !P, this.homes = HOMES, this), this.map, land, P ?? null) : this.map.mood === 'cave' ? cavern(this, this.map, land) : land; }
  // everywhere else under the open sky, ground and plants are made the same way
  wild() { return !!this.map.sunny && this.map.mood !== 'cave'; }
  mesh() { if (this.map.outdoor) this.map.signs = this.signs(); const m = this.map.room ? this.map.ready : this.map.outdoor ? this.made(build(this, this.map)) : this.meshRoom(); this.tops = this.map.outdoor ? this.skyline(m) : null; return m.crafted ? blocks(m, this.map.W, this.map.H) : m; }
  // the game says of every map what it is: towns, cities, roads and the sea lie under the open sky
  underSky() { const h = this.at?.hdr; return OPEN.has(this.cam?.L) || (h === undefined ? !this.T.cat?.s?.cave : [1, 2, 3, 6].includes(this.u8[this.ew + h + 23])); }
  // the air of a place: what the game says it is, and two places with a light all their own
  mood(T) { if (PLACES[T?.L] || OPEN.has(T?.L)) return 'craft'; if (ROCKY.has(T?.L)) return 'cave'; const h = this.at?.hdr; if (h === undefined) return 'day'; const sec = this.u8[this.ew + h + 20], type = this.u8[this.ew + h + 23]; return sec === 0x5c && type < 4 ? 'haunted' : sec === 0x7e ? 'woods' : type === 4 ? 'cave' : type === 8 || type === 9 ? 'room' : type === 1 || type === 2 || this.map?.sunny ? 'craft' : null; }
  // the colours blades take from a picture, if it is a picture of grass
  sod(id, tall) { const T = this.T, p = Uint16Array.from(this.compose(T, id, [0, 1]), c => { const v = T.rgb[c], r = v & 31, e = v >> 5 & 31; return c && e > r + 4 && e < 28 ? c : 0; }); let g = 0; for (const c of p) { const v = T.rgb[c], e = v >> 5 & 31; if (c && e > (v & 31) + 5 && e >= (v >> 10 & 31) && e < 27) g++; } return g > (tall ? 60 : 150) ? p : null; }
  // where grass grows: every such square with its height and the picture under it; a picture keeps only the colours a blade may take
  lawn() { const m = this.map; if (!m?.sunny || !m.kind) return null; const out = [], pic = new Map(), pics = [];
    for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) { const i = y * m.W + x; const tall = m.bladed?.get(i); if (tall === undefined) if (m.beh[i] === 2 || m.kind[i] !== 0 && m.kind[i] !== 1 || m.hard[i] && m.kind[i] !== 1 || m.beh[i] || m.bridge[i] || m.slope?.get(i) || m.ramp?.has(i)) continue;
      const long = tall !== undefined, key = m.id[i] * 2 + long; if (!pic.has(key)) { const s = this.sod(m.id[i], long); pic.set(key, s ? pics.push(s) - 1 : -1); } const p = pic.get(key); if (p >= 0) out.push(x, y, long ? tall : m.h[i], long ? p + 4096 : p); } return { cells: Float32Array.from(out), pics, crafted: !!PLACES[this.T?.L] || this.wild() }; }
  // how high the scenery reaches over every square, so that the camera can stay out of it
  skyline(m) {
    const { W, H } = this.map, top = new Float32Array(W * H), put = (x0, x1, z0, z1, y, made) => { if (made) { const a = Math.min(.25, (x1 - x0) * .4), b = Math.min(.25, (z1 - z0) * .4); x0 += a; x1 -= a; z0 += b; z1 -= b; if (x1 - x0 < .21) { const c = (x0 + x1) / 2; x0 = c - .11; x1 = c + .11; } if (z1 - z0 < .21) { const c = (z0 + z1) / 2; z0 = c - .11; z1 = c + .11; } } for (let z = Math.max(0, Math.floor(z0 + .1)); z < Math.min(H, z1 - .1); z++) for (let x = Math.max(0, Math.floor(x0 + .1)); x < Math.min(W, x1 - .1); x++) if (top[z * W + x] < y) top[z * W + x] = y; };
    const box = (v, i) => { const b = [1e9, -1e9, 1e9, -1e9, -1e9]; for (let k = 0; k < 4; k++) { const o = i + k * 8; b[0] = Math.min(b[0], v[o]); b[1] = Math.max(b[1], v[o]); b[2] = Math.min(b[2], v[o + 2]); b[3] = Math.max(b[3], v[o + 2]); b[4] = Math.max(b[4], v[o + 1]); } return b; };
    for (let i = 0; i < m.verts.length; i += 32) put(...box(m.verts, i), m.verts[i + 5] < -32777);
    for (const g of m.inst || []) { let R = 0, Y = 0; for (let i = 0; i < g.verts.length; i += 8) { R = Math.max(R, Math.abs(g.verts[i])); Y = Math.max(Y, g.verts[i + 1]); } if (Y < 1.2) continue; for (let i = 0; i < g.pos.length; i += 3) put(g.pos[i] - R, g.pos[i] + R, g.pos[i + 2] - R, g.pos[i + 2] + R, g.pos[i + 1] + Y); }
    return top;
  }
  topAt(x, z) { const { W, H } = this.map; x = Math.floor(x); z = Math.floor(z); return this.tops && x >= 0 && z >= 0 && x < W && z < H ? this.tops[z * W + x] : 0; }
  // ground height under a point, in blocks
  heightAt(x, y, e) {
    return this.map?.outdoor ? groundAt(this.map, x, y, e) : this.map?.floorAt?.(x, y) ?? 0; }

  // --- classify every column into objects and give them depth ---------------
  parseRoom(L, b, T) {
    const W = b.w + PAD * 2, H = b.h + PAD * 2, id = new Uint16Array(W * H), hard = new Uint8Array(W * H), top = new Uint8Array(W * H), empty = new Uint8Array(W * H);
    let indoor = this.dv.getUint8(this.ew + this.at.hdr + 23) === 8;
    const beh = m => { const k = m < PRIMARY ? 0 : 1; return this.r32(this.r32(T.ts[k] + 20) + (k ? m - PRIMARY : m) * 4) & 511; };
    const dark = new Map(), black = m => { if (!dark.has(m)) dark.set(m, this.compose(T, m, [0, 1, 2]).every(p => { const c = T.rgb[p]; return !p || (c & 31) + (c >> 5 & 31) + (c >> 10 & 31) < 6; })); return dark.get(m); };
    const full = new Map(), cover = m => { if (!full.has(m)) { let n = 0; for (let i = 0; i < 4; i++) { const t = this.entry(T, m, T.step === 24 ? 2 : 1, i) & 1023; for (let k = 0; k < 32; k++) { const v = T.tiles[t * 32 + k]; n += (v & 15 ? 1 : 0) + (v >> 4 ? 1 : 0); } } full.set(m, n); } return full.get(m); };
    for (let k = 0; k < 4; k++) if (black(this.borderAt(L, 7 + (k & 1), 7 + (k >> 1)))) indoor = true;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, mx = x - PAD, my = y - PAD; let c = 1023;
      if (mx >= 0 && my >= 0 && mx < b.w && my < b.h) c = this.dv.getUint16(b.p + (my * b.w + mx) * 2, true);
      let out = (c & 1023) === 1023 || mx < 7 || my < 7 || mx >= b.w - 8 || my >= b.h - 7; if ((c & 1023) === 1023) c = this.borderAt(L, mx, my) | 0xC00;
      if (indoor && out || black(c & 1023)) empty[i] = 1;
      id[i] = c & 1023; hard[i] = c >> 10 & 3 ? 1 : 0; top[i] = cover(c & 1023) > 3 ? 1 : 0;
      const bh = beh(c & 1023); if (bh >= 0x10 && bh <= 0x1b) hard[i] = 0;            // water stays flat
    }
    // a doorway is walkable but belongs to the wall around it
    for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!hard[i] && !top[i] && hard[i - 1] && hard[i + 1] && hard[i - W] && (beh(id[i]) & 0xF0) === 0x60) hard[i] = 1; }

    const objs = [], mid = new Int32Array(W * H).fill(-1);     // mid[i]: object that owns the block's body
    for (let x = 0; x < W; x++) {
      let y = H - 1, owned = -1;                                // owned: row whose top layer an object to the south already took
      while (y >= 0) {
        let i = y * W + x;
        if (!hard[i] || empty[i]) { y--; continue; }
        const o = { x, base: y, body: [], roof: [], solid: 0 };
        const self = top[i] && owned !== y;                     // starts with its own overlay: treat as one upright piece
        o.body.push({ y, top: !!self }); mid[i] = objs.length; y--;
        while (y >= 0 && hard[y * W + x] && !empty[y * W + x] && (!top[y * W + x] || self)) { o.body.push({ y, top: !!top[y * W + x] }); mid[y * W + x] = objs.length; y--; }
        let next = y;
        while (y >= 0 && top[y * W + x] && !empty[y * W + x]) {
          o.roof.push(y); owned = y; const j = y * W + x;
          if (hard[j]) { o.solid++; if (y > 0 && hard[j - W] && !top[j - W]) { next = y; y = -9; break; } }
          y--; next = y;
        }
        y = y === -9 ? next : next;
        // rows of identical trees: cut a long body into two-row trees; a one-wide run of blocks is a fence
        const B = o.body, same = k => k + 2 < B.length && id[B[k].y * W + x] === id[B[k + 2].y * W + x];
        const lone = B.length > 2 && !hard[(o.base) * W + x - 1] && !hard[(o.base) * W + x + 1] && !hard[(o.base - 1) * W + x - 1] && !hard[(o.base - 1) * W + x + 1];
        const cut = o.roof.length < 2 && B.length > 2 ? (lone ? 1 : (same(0) || same(1)) ? 2 : 0) : 0;
        if (cut) for (let k = 0; k < B.length; k += cut) {
          const part = { x, base: B[k].y, body: B.slice(k, k + cut), roof: k + cut >= B.length ? o.roof : [], solid: 0 };
          for (const c of part.body) mid[c.y * W + x] = objs.length; objs.push(part);
        } else objs.push(o);
      }
    }
    // door mats on the last row of a room lie on the floor
    if (indoor) objs.forEach((o, k) => { const below = (o.base + 1) * W + o.x; if (o.base + 1 >= H || !empty[below]) return; if (o.body.length > 2) return; for (const c of o.body) if (mid[c.y * W + o.x] === k) mid[c.y * W + o.x] = -1; o.skip = true; });
    // shape: upright cut-out, building with a pitched roof, or a block with a flat top
    for (const o of objs) {
      const n = o.body.length, r = o.roof.length, edge = indoor && (o.base - n - r < 0 || empty[(o.base - n - r) * W + o.x]);
      o.kind = r >= 2 && n <= 6 ? 'house' : edge && n <= 3 ? 'wall' : indoor && n >= 2 ? 'box' : n <= 2 ? 'card' : 'box';
      o.h = o.kind === 'house' ? Math.min(n, 4) : o.kind === 'box' ? (indoor && !edge ? 1 : Math.min(2, n - 1)) : n + r;
      o.rows = n + r; o.depth = o.kind === 'house' ? Math.max(1, n + o.solid) : n;
    }
    // furniture: a low front with its top lying flat, as wide as it is drawn. Plants and statues stay upright.
    if (indoor) { const near = new Map(objs.map(o => [o.x + ',' + o.base, o])); for (const o of objs) if (o.kind !== 'wall' && o.kind !== 'house' && !o.skip && o.rows >= 2 && o.rows <= 5 && [-1, 1].some(d => { const q = near.get((o.x + d) + ',' + o.base); return q && !q.skip && q.kind !== 'wall' && Math.abs(q.rows - o.rows) <= 1; })) o.kind = 'desk'; }
    // neighbouring columns of one building share their proportions
    const at = new Map(objs.map((o, k) => [o.x + ',' + o.base, o]));
    const done = new Set();
    for (const o of objs) if ((o.kind === 'house' || o.kind === 'box') && !done.has(o)) {
      const g = [o]; done.add(o);
      for (let k = 0; k < g.length; k++) for (const dx of [-1, 1]) for (const dy of [0, 1, -1]) { const q = at.get((g[k].x + dx) + ',' + (g[k].base + dy)); if (q && q.kind === o.kind && !done.has(q)) { done.add(q); g.push(q); } }
      const cnt = {}; for (const q of g) cnt[q.h] = (cnt[q.h] || 0) + 1;
      const h = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0], base = Math.max(...g.map(q => q.base)), last = Math.min(...g.map(q => q.base - q.rows + 1));
      const depth = Math.max(...g.map(q => q.base + 1 - (q.base - q.depth))) , x0 = Math.min(...g.map(q => q.x)), x1 = Math.max(...g.map(q => q.x));
      const roofRows = o.kind === 'house' ? Math.max(1, base + 1 - h - last) : 0, rise = o.kind === 'house' ? Math.min(1.6, .42 * Math.max(...g.map(q => q.roof.length))) : 0;
      for (const q of g) if (o.kind === 'house') q.group = { h, base, last, depth: depth - 1, roofRows, rise, x0, x1 }; 
    }
    this.map = { W, H, id, hard, top, mid, empty, objs, indoor, T, ground: this.ground(W, H, id, hard, top, T, empty) };
  }

  // colours and blocks that count as plain floor on this map
  ground(W, H, id, hard, top, T, empty) {
    const col = new Map(), blocks = new Map(); let n = 0;
    for (let i = 0; i < W * H; i++) if (!hard[i] && !top[i] && !empty[i]) blocks.set(id[i], (blocks.get(id[i]) || 0) + 1);
    for (const [m, c] of blocks) { const px = this.compose(T, m, [0, 1]); for (const v of px) if (v) { col.set(T.rgb[v], (col.get(T.rgb[v]) || 0) + c); n += c; } }
    const cols = new Set([...col].filter(([, c]) => c > n * .02).map(([k]) => k));
    const main = [...blocks].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
    return { cols, main };
  }
  // 16x16 picture of a block as palette indices (0 = see-through)
  compose(T, m, layers) {
    const out = new Uint8Array(256), three = T.step === 24;
    for (const l of layers) { if (!three && l === 2) continue; const src = three ? l : l;
      for (let i = 0; i < 4; i++) { const t = this.entry(T, m, src, i), n = t & 1023, p = t >> 12 << 4;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const fx = t & 1024 ? 7 - x : x, fy = t & 2048 ? 7 - y : y, b = T.tiles[n * 32 + fy * 4 + (fx >> 1)], v = fx & 1 ? b >> 4 : b & 15; if (v) out[((i >> 1) * 8 + y) * 16 + (i & 1) * 8 + x] = p | v; } } }
    return out;
  }
  // the same picture with the floor around the object removed
  cutout(T, m, layers, cols) {
    const px = this.compose(T, m, layers), q = [], seen = new Uint8Array(256), hit = i => { if (!seen[i] && (!px[i] || cols.has(T.rgb[px[i]]))) { seen[i] = 1; q.push(i); } };
    for (let k = 0; k < 16; k++) { hit(k); hit(240 + k); hit(k * 16); hit(k * 16 + 15); }
    while (q.length) { const i = q.pop(), x = i & 15; px[i] = 0; if (x) hit(i - 1); if (x < 15) hit(i + 1); if (i > 15) hit(i - 16); if (i < 240) hit(i + 16); }
    return px;
  }

  // --- mesh -----------------------------------------------------------------
  // vertex: x y z, u v, palette row (or -1 for atlas), shade, unused
  meshRoom() {
    const { W, H, id, hard, top, mid, empty, objs, T, ground } = this.map, three = T.step === 24;
    const E = .02, v = [], atlas = new Uint8Array(1024 * 1024), slots = new Map(); let used = 1;
    const quad = (p, uv, pal, s, al = 0) => { for (let k = 0; k < 4; k++) v.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], uv[k * 2], uv[k * 2 + 1], pal, Array.isArray(s) ? s[k] : s, al); };
    const slot = (key, make) => { let s = slots.get(key); if (s === undefined) { const px = make(), any = px.some(a => a); s = any && used < 4096 ? used++ : -1; if (s > 0) { const X = (s & 63) * 16, Y = (s >> 6) * 16; for (let i = 0; i < 256; i++) atlas[(Y + (i >> 4)) * 1024 + X + (i & 15)] = px[i]; } slots.set(key, s); } return s; };
    const ink = (x, y) => atlas[(y | 0) * 1024 + (x | 0)];
    const uvOf = s => { const X = (s & 63) * 16, Y = (s >> 6) * 16; return [X + E, Y + E, X + 16 - E, Y + E, X + 16 - E, Y + 16 - E, X + E, Y + 16 - E]; };
    const occ = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mid[y * W + x] >= 0 ? 1 : 0;
    const ao = (x, y) => 1 - .11 * (occ(x, y) + occ(x - 1, y) + occ(x, y - 1) + occ(x - 1, y - 1));
    const nearFloor = (x, y) => { for (let r = 1; r < 6; r++) for (const [dx, dy] of [[0, r], [-r, 0], [r, 0], [0, -r]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { const i = Y * W + X; if (!hard[i] && !top[i] && !empty[i] && mid[i] < 0) return id[i]; } } return ground.main; };

    // floor, drawn from live tiles so water and flowers keep moving
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (empty[i]) continue; const m = mid[i] >= 0 || (hard[i] && top[i]) ? nearFloor(x, y) : id[i], s = [ao(x, y), ao(x + 1, y), ao(x + 1, y + 1), ao(x, y + 1)];
      for (let l = 0; l < (three ? 2 : 1); l++) for (let k = 0; k < 4; k++) {
        const t = this.entry(T, m, l, k), n = t & 1023; let ink = 0; for (let a = 0; a < 32 && !ink; a++) ink = T.tiles[n * 32 + a]; if (!ink) continue;
        const X = x + (k & 1) / 2, Z = y + (k >> 1) / 2, yy = 0, u = (n & 31) * 8, w = (n >> 5) * 8;
        const [u0, u1] = t & 1024 ? [u + 8 - E, u + E] : [u + E, u + 8 - E], [v0, v1] = t & 2048 ? [w + 8 - E, w + E] : [w + E, w + 8 - E], a = k & 1, c = k >> 1;
        const S = (fx, fz) => (s[0] * (1 - fx) + s[1] * fx) * (1 - fz) + (s[3] * (1 - fx) + s[2] * fx) * fz;
        quad([X, yy, Z, X + .5, yy, Z, X + .5, yy, Z + .5, X, yy, Z + .5], [u0, v0, u1, v0, u1, v1, u0, v1], t >> 12, [S(a / 2, c / 2), S(a / 2 + .5, c / 2), S(a / 2 + .5, c / 2 + .5), S(a / 2, c / 2 + .5)]);
      }
    }
    const flat = [v.length / 8];

    const bodyCell = (c, x) => { const m = id[c.y * W + x]; return slot('b' + m + (c.top ? 't' : ''), () => { const px = this.cutout(T, m, [0, 1], ground.cols); if (c.top) { const t = this.compose(T, m, [2]); for (let i = 0; i < 256; i++) if (t[i]) px[i] = t[i]; } return px; }); };
    const wallCell = (c, x) => { const m = id[c.y * W + x]; return slot('w' + m, () => this.compose(T, m, [0, 1])); };
    const roofCell = (y, x) => { const m = id[y * W + x]; return slot('r' + m, () => this.compose(T, m, [2])); };
    const upright = (s, x, h, z, sh, h1 = 1, al = 0) => { if (s > 0) quad([x, h + h1, z, x + 1, h + h1, z, x + 1, h, z, x, h, z], uvOf(s), -1, sh, al); };
    // side faces reuse the outermost column of the front picture
    const side = (s, x, right, h, z0, z1, hb = h + 1, hb0 = h) => { if (s <= 0) return; const u = uvOf(s), e = right ? u[2] - 1.5 : u[0] + 1.5; if (!ink(e, u[1] + 8)) return; quad([x, h + 1, z0, x, hb, z1, x, hb0, z1, x, h, z0], [e, u[1], e, u[1], e, u[5], e, u[5]], -1, right ? .72 : .6); };
    const kindAt = (x, y) => { const k = x < 0 || x >= W || y < 0 || y >= H ? -1 : mid[y * W + x]; return k < 0 ? null : objs[k]; };

    const crowd = objs.filter(o => o.kind === 'card').length > 260;
    for (const o of objs) {
      const { x, base } = o; if (o.skip) continue;
      if (o.kind === 'card' || o.kind === 'wall') {
        const cells = o.body.map((c, k) => [bodyCell(c, x), k]).concat(o.roof.map((y, k) => [roofCell(y, x), o.body.length + k])), n = o.kind === 'wall' ? 1 : 4;
for (const [s, h] of cells) { if (s <= 0) continue; const u = uvOf(s), z = base + (n > 1 ? .8 : 1); if (n < 2) upright(s, x, h, z, 1, 1, -(1 + z)); else if (crowd) for (let k = 0; k < 4; k++) upright(s, x, h, z - k * .085, k ? .74 : 1); else extrude(atlas, 1024, [u[0] - E, u[1] - E, u[4] + E, u[5] + E], 1, 1, .3, (P, uv, sh) => quad(P.flatMap(p => [p[0] + x, p[1] + h, p[2] + z]), uv, -1, sh)); }
      } else if (o.kind === 'desk') {
        const z = base + 1, hh = .72, rows = o.body.map(c => bodyCell(c, x)).concat(o.roof.map(y => roofCell(y, x))), n = rows.length - 1, same = d => { const q = kindAt(x + d, base); return q && q.kind === 'desk'; };
        if (rows[0] > 0) quad([x, hh, z, x + 1, hh, z, x + 1, 0, z, x, 0, z], uvOf(rows[0]), -1, .96);
        for (let k = 1; k <= n; k++) if (rows[k] > 0) quad([x, hh, z - k, x + 1, hh, z - k, x + 1, hh, z - k + 1, x, hh, z - k + 1], uvOf(rows[k]), -1, 1.02);
        const w = rows[0]; if (w > 0) for (const [on, X, r] of [[!same(-1), x + .01, 0], [!same(1), x + .99, 1]]) if (on) { const u = uvOf(w), e = r ? u[2] - 2.5 : u[0] + 2.5; quad([X, hh, z - n, X, hh, z, X, 0, z, X, 0, z - n], [e, u[1], e, u[1], e, u[5], e, u[5]], -1, r ? .74 : .64); }
      } else if (o.kind === 'house') {
        const g = o.group, z = base + 1, back = g.base + 1 - g.depth;
        const L = x === g.x0 || kindAt(x - 1, base)?.group !== g && !kindAt(x - 1, base - 1)?.group, R = x === g.x1 || kindAt(x + 1, base)?.group !== g && !kindAt(x + 1, base - 1)?.group;
        o.body.forEach((c, k) => { const s = k ? wallCell(c, x) : bodyCell(c, x); upright(s, x, k, z, 1); });
        const f = o.body.map(c => bodyCell(c, x));
        const roofAt = y => { const t = Math.min(1, Math.max(0, (g.base + 1 - g.h - y) / g.roofRows)); return [g.base + 1.18 - t * (g.depth + .18), g.h + g.rise * t]; };
        if (L) f.forEach((s, k) => side(s, x + .02, false, k, z, back)); if (R) f.forEach((s, k) => side(s, x + .98, true, k, z, back));
        for (const y of o.roof) { const s = roofCell(y, x); if (s <= 0) continue; const [z0, h0] = roofAt(y + 1), [z1, h1] = roofAt(y);
          quad([x, h1, z1, x + 1, h1, z1, x + 1, h0, z0, x, h0, z0], uvOf(s), -1, 1.04);
          const w = f[f.length - 1]; if (w > 0) for (const [on, X, r] of [[L, x + .06, 0], [R, x + .94, 1]]) if (on) { const u = uvOf(w), e = r ? u[2] - 1.5 : u[0] + 1.5, q = uvOf(s); if (!ink(e, u[1] + 2) || !ink(r ? q[2] - 1.5 : q[0] + 1.5, q[1] + 8)) continue; quad([X, h1, z1, X, h0, z0, X, g.h, z0, X, g.h, z1], [e, u[1] + 1, e, u[1] + 1, e, u[1] + 3, e, u[1] + 3], -1, r ? .72 : .6); } }
      } else {
        const z = base + 1, n = o.body.length, h = o.h, rest = n - h;
        const low = dx => { const q = kindAt(x + dx, base) || kindAt(x + dx, base - 1); return !q || q.kind !== 'box'; };
        for (let k = 0; k < h; k++) { const s = k ? wallCell(o.body[k], x) : bodyCell(o.body[k], x), w = wallCell(o.body[k], x); upright(s, x, k, z, 1); if (low(-1)) side(w, x + .01, false, k, z, z - n); if (low(1)) side(w, x + .99, true, k, z, z - n); }
        for (let k = h; k < n; k++) { const s = wallCell(o.body[k], x), z0 = z - (k - h) * n / rest, z1 = z - (k - h + 1) * n / rest; if (s > 0) quad([x, h, z1, x + 1, h, z1, x + 1, h, z0, x, h, z0], uvOf(s), -1, 1); }
        o.roof.forEach((y, k) => upright(roofCell(y, x), x, h + k, z - n + .02, .95));
      }
    }
    // seen from inside, a room also needs the walls that the overhead camera looks through
    const pair = new Map(); const solid = m => this.compose(T, m, [0, 1, 2]).filter(p => { const c = T.rgb[p]; return p && (c & 31) + (c >> 5 & 31) + (c >> 10 & 31) > 8; }).length > 235;
    for (const o of objs) if (o.kind === 'wall' && o.body.length + o.roof.length >= 2 && o.body.every(c => solid(id[c.y * W + o.x]))) { const k = o.body.concat(o.roof.map(y => ({ y, roof: 1 }))).slice(0, 2).map(c => id[c.y * W + o.x] + (c.roof ? 'r' : '')).join(); (pair.get(k) ?? pair.set(k, { n: 0, o }).get(k)).n++; }
    const busy = o => o.body.concat(o.roof.map(y => ({ y }))).slice(0, 2).reduce((n, c) => { const p = this.compose(T, id[c.y * W + o.x], [0, 1, 2]); for (let i = 1; i < 256; i++) if (i & 15 && p[i] !== p[i - 1]) n++; return n; }, 0);
    const plain = [...pair.values()].sort((a, b) => busy(a.o) - busy(b.o))[0]?.o;                 // the barest stretch of wall
    if (plain && this.map.indoor) { const t = plain.body.map(c => wallCell(c, plain.x)).concat(plain.roof.map(y => roofCell(y, plain.x))).slice(0, 2), mats = new Set(objs.filter(o => o.skip).flatMap(o => o.body.map(c => c.y * W + o.x)));
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (empty[i]) continue; { const c = uvOf(t[t.length - 1] > 0 ? t[t.length - 1] : 1), q = [c[0] + 8, c[1] + 9]; if (t[t.length - 1] > 0) quad([x, 2, y, x + 1, 2, y, x + 1, 2, y + 1, x, 2, y + 1], [...q, ...q, ...q, ...q], -1, .5, -4001); } if (mats.has(i)) continue; const k = mid[i] >= 0 && objs[mid[i]].kind === 'wall'; if (k) continue;
        for (let h = 0; h < 2; h++) { const s = t[h]; if (s <= 0) continue; const u = uvOf(s);
          if (empty[i + W] && !mats.has(i + W)) quad([x + 1, h + 1, y + 1, x, h + 1, y + 1, x, h, y + 1, x + 1, h, y + 1], u, -1, .7, -(1002 + y));
          if (empty[i - 1]) quad([x, h + 1, y + 1, x, h + 1, y, x, h, y, x, h, y + 1], u, -1, .84, -(2001 + x)); if (empty[i + 1]) quad([x + 1, h + 1, y, x + 1, h + 1, y + 1, x + 1, h, y + 1, x + 1, h, y], u, -1, .78, -(3002 + x)); } } }
    return { verts: new Float32Array(v), atlas, rows: Math.ceil(used / 64) * 16, count: v.length / 8 };
  }

  // --- characters -----------------------------------------------------------
  // returns {stand:[...], hud:[...]}; each piece is one hardware sprite in screen pixels
  sprites() {
    const SZ = [[[8, 8], [16, 16], [32, 32], [64, 64]], [[16, 8], [32, 8], [32, 16], [64, 32]], [[8, 16], [8, 32], [16, 32], [32, 64]]], stand = [], hud = [];
    this.folk = []; if (!(this.reg(0) & 0x1000)) return { stand, hud };
    for (let i = 0; i < 128; i++) {
      const o = this.oam + i * 8, a = this.dv.getUint16(o, true), b = this.dv.getUint16(o + 2, true), c = this.dv.getUint16(o + 4, true);
      const aff = a >> 8 & 1; if (!aff && a >> 9 & 1) continue; const shape = a >> 14; if (shape > 2 || a >> 10 & 3 && (a >> 10 & 3) === 2) continue;
      const [w, h] = SZ[shape][b >> 14]; let x = b & 511, y = a & 255; if (x >= 240) x -= 512; if (y >= 160) y -= 256; if (aff && a >> 9 & 1) { x += w / 2; y += h / 2; }
      if (x <= -w || y <= -h) continue;
      const s = { i, x, y, w, h, tile: c & 1023, prio: c >> 10 & 3, pal: c >> 12, fx: !aff && b >> 12 & 1, fy: !aff && b >> 13 & 1, big: a >> 13 & 1, ghost: (a >> 10 & 3) === 1 };
      if (s.prio === 0) hud.push(s); else if (!(s.ghost && w * h >= 2048)) stand.push(s);
    }
    // pieces of one large character share the ground line of the lowest piece
    const root = stand.map((_, i) => i), top = i => root[i] === i ? i : root[i] = top(root[i]);
    for (let i = 0; i < stand.length; i++) for (let j = i + 1; j < stand.length; j++) { const p = stand[i], q = stand[j];
      if (p.pal !== q.pal || p.prio !== q.prio || Math.abs(p.i - q.i) > 8) continue; const run = (m, n) => n.tile === m.tile + m.w * m.h / 64;
      const v = (p.y + p.h === q.y || q.y + q.h === p.y) && p.x < q.x + q.w && q.x < p.x + p.w, h = (p.x + p.w === q.x || q.x + q.w === p.x) && p.y < q.y + q.h && q.y < p.y + p.h;
      if ((v || h) && (run(p, q) || run(q, p))) root[top(j)] = top(i); }
    const foot = {}; stand.forEach((s, i) => { const r = top(i); foot[r] = Math.max(foot[r] ?? -999, s.y + s.h); }); stand.forEach((s, i) => s.foot = foot[top(i)]);
    const people = this.people(), rest = []; this.extra = people.rows ?? [];
    for (const s of stand) {
      const owner = people.find(p => !p.far && s.tile >= p.tile && s.tile < p.tile + p.w * p.h / 64); if (owner && (s.pal === owner.pal || s.fy)) continue;   // drawn from its own four-sided pictures instead (and a mirror image in the water is left out)
      // a mark over someone's head belongs above that head, whichever side it is seen from
      const m = s.x + s.w / 2, host = people.find(p => !p.far && Math.abs(p.x + p.w / 2 - m) < 10 && p.foot - s.foot > 15 && p.foot - s.foot < 46); if (host && !s.ghost && s.w <= 16) { s.up = (host.foot - s.foot) / 16; s.foot = host.foot + .1; }
      rest.push(s); }
    for (let i = hud.length; i--;) { const s = hud[i]; if (people.some(p => !p.far && s.tile >= p.tile && s.tile < p.tile + p.w * p.h / 64 && s.pal === p.pal)) hud.splice(i, 1); }     // someone on a high bridge is not part of a menu
    this.folk = people; return { stand: rest, hud, people };
  }

  // The game forgets everyone more than about nine squares away, but here one can see much farther. They are read from the map's own list
  // (in the save block, with the story's switches that hide some of them) and stand where they were last seen.
  flag(id) { const { dv, ew, iw, rom } = this, one = dv.getUint32(iw + 0x5ad0, true) - 0x02000000, two = dv.getUint32(iw + 0x5ad4, true) - 0x02000000; if (!id) return 0; let a;
    const find = t => { for (;; t += 6) { const lo = dv.getUint16(rom + t, true), hi = dv.getUint16(rom + t + 2, true); if (!lo) return -1; if (id >= lo && id < hi) return id - lo + dv.getUint16(rom + t + 4, true); } };
    if (id >= 0x4000) a = 0x5464 + (id >> 3); else { const far = find(0x1fdffac), mid = far < 0 ? find(0x1fdff64) : 0; a = far >= 0 ? two + (far >> 3) : one + 0xefb + ((mid < 0 ? id : mid) >> 3); }
    return dv.getUint8(ew + a) >> (id & 7) & 1; }
  away(list, S) {
    const { dv, ew, iw, rom } = this, one = dv.getUint32(iw + 0x5ad0, true) - 0x02000000, ok = p => isRom(p) && p < 0x09fffff0; if (S.obj !== 0x5cd4 || one < 0x100 || one > 0x3c000 || dv.getUint16(rom + 0x1fdff04, true) !== 0xa129) return;
    const ev = dv.getUint32(ew + this.at.hdr + 4, true), n = ok(ev) ? dv.getUint8(rom + ev - 0x08000000) : 0, group = dv.getUint8(ew + one + 4), num = dv.getUint8(ew + one + 5), key = group + '.' + num, px = dv.getInt16(ew + one, true), py = dv.getInt16(ew + one + 2, true); if (n > 64) return;
    if (this.epoch !== (this.near?.epoch ?? key)) { this.epoch = this.near?.epoch ?? key; this.mets = new Map(); } const seen = k => this.mets.get(k) ?? this.mets.set(k, new Map()).get(k); this.met = { key, at: seen(key) }; const near = new Set(), met = this.met.at;
    // whoever has walked along over a border still belongs to the map they come from
    for (let e = 1; e < 16; e++) { const o = ew + S.obj + e * 0x24; if (!(dv.getUint8(o) & 1)) continue; const k = dv.getUint8(o + 10) + '.' + dv.getUint8(o + 9), n = k !== key && this.near?.list.find(n => n.key === k), m = n && seen(k).get(dv.getUint8(o + 8)); if (m) { m.x = dv.getInt16(o + 16, true) - 7 - n.dx; m.y = dv.getInt16(o + 18, true) - 7 - n.dy; m.dir = list.find(q => q.i === e)?.dir ?? m.dir; } }
    for (let e = 1; e < 16; e++) { const o = ew + S.obj + e * 0x24; if (!(dv.getUint8(o) & 1) || dv.getUint8(o + 9) !== num || dv.getUint8(o + 10) !== group) continue; const id = dv.getUint8(o + 8), p = list.find(q => q.i === e); near.add(id); const g = dv.getUint16(o + 4, true); let look = met.get(id)?.look; if (!look && p?.sided && g >= 240 && g < 256) look = { key: 'seen' + g, w: p.w, h: p.h, rgb: new Uint16Array(16).map((_, i) => dv.getUint16(this.pal + 512 + p.pal * 32 + i * 2, true)), frame: p.see, sided: true, turns: true }; met.set(id, { g, look, x: dv.getInt16(o + 16, true) - 7, y: dv.getInt16(o + 18, true) - 7, dir: p?.dir ?? 0, hid: !p || p.gone }); }
    for (let k = 0; k < n; k++) {
      const t = ew + one + 0x1398 + k * 24, id = dv.getUint8(t), g = dv.getUint16(t + 1, true), way = dv.getUint8(t + 9), x0 = dv.getInt16(t + 4, true), y0 = dv.getInt16(t + 6, true); const m = met.get(id), x = m?.x ?? x0, y = m?.y ?? y0; if (near.has(id)) { if (m) m.fl = this.flag(dv.getUint16(t + 20, true)); continue; } if (dv.getUint8(t + 3) || way === 0x4c || m?.hid || !m && g >= 240 && g < 256) continue;
      const here = (x, y) => x >= px - 9 && x <= px + 10 && y >= py - 7 && y <= py + 9; if (here(x0, y0) || here(x, y)) { met.delete(id); continue; }                     // close enough for the game to show: it has a reason not to
      const fl = dv.getUint16(t + 20, true); if (fl >= 0x237 && fl < 0x244 || fl === 0x1154 || this.flag(fl) && !m?.fl) continue;
      if (!m && !x && !y) continue; const q = m?.look ?? this.looks(m?.g ?? g); if (!q || x < 0 || y < 0) continue;
      const dir = q.turns ? m?.dir ?? ({ 7: 1, 9: 2, 10: 3 })[way] ?? 0 : 0; let row = list.extra.indexOf(q.key); if (row < 0) { if (list.extra.length > 31) continue; row = list.extra.push(q.key) - 1; list.rows.push(q.rgb); }
      list.push({ w: q.w, h: q.h, tile: 0, pal: 16 + row, fx: 0, dir, see: d => q.turns ? q.frame(d) : null, sided: q.sided, i: 100 + id, id: key + ':' + id, far: true, me: false, x: x * 16 + 120 - q.w / 2 - this.cam.px, y: y * 16 + 128 - q.h - this.cam.py, foot: y * 16 + 128 - this.cam.py, lift: 0 }); }
    // the people next door, as the cartridge places them, until the player gets there
    for (const n of this.near?.list ?? []) {
      const ev = this.r32(n.hdr + 4), c = ok(ev) ? dv.getUint8(rom + ev - 0x08000000) : 0, t0 = c ? this.r32(ev + 4) : 0; if (!c || c > 64 || !ok(t0)) continue; const [G, N] = n.key.split('.').map(Number), still = new Set(); for (let e = 1; e < 16; e++) { const o = ew + S.obj + e * 0x24; if (dv.getUint8(o) & 1 && dv.getUint8(o + 9) === N && dv.getUint8(o + 10) === G) still.add(dv.getUint8(o + 8)); }
      for (let k = 0; k < c; k++) {
        const t = rom + t0 - 0x08000000 + k * 24, id = dv.getUint8(t), g = dv.getUint16(t + 1, true), way = dv.getUint8(t + 9), m = this.mets.get(n.key)?.get(id), x = m?.x ?? dv.getInt16(t + 4, true), y = m?.y ?? dv.getInt16(t + 6, true), fl = dv.getUint16(t + 20, true); if (still.has(id) || m?.hid || dv.getUint8(t + 3) || way === 0x4c || g >= 240 && g < 256 || fl >= 0x237 && fl < 0x244 || fl === 0x1154 || fl > 31 && this.flag(fl) || !x && !y || !m && (x < 0 || y < 0 || x >= n.w || y >= n.h)) continue;
        const q = this.looks(g); if (!q) continue; let row = list.extra.indexOf(q.key); if (row < 0) { if (list.extra.length > 31) continue; row = list.extra.push(q.key) - 1; list.rows.push(q.rgb); } const X = x + n.dx, Y = y + n.dy;
        list.push({ w: q.w, h: q.h, tile: 0, pal: 16 + row, fx: 0, dir: q.turns ? m?.dir ?? ({ 7: 1, 9: 2, 10: 3 })[way] ?? 0 : 0, see: d => q.turns ? q.frame(d) : null, sided: q.sided, i: 1000 + id, id: n.key + ':' + id, far: true, me: false, x: X * 16 + 120 - q.w / 2 - this.cam.px, y: Y * 16 + 128 - q.h - this.cam.py, foot: Y * 16 + 128 - this.cam.py, lift: 0 }); } }
  }
  // the pictures and the colours of one kind of character, straight from the game's tables
  looks(g) { this.kinds ??= new Map(); if (this.kinds.has(g)) return this.kinds.get(g); const { dv, rom } = this, ok = p => isRom(p) && p < 0x09fffff0, r16 = p => dv.getUint16(rom + p - 0x08000000, true); let out = null;
    const f = g < 512 ? this.r32(0x095715b0 + g * 4) : 0x0888c430 + (g - 512) * 36;
    if (ok(f)) { const tag = r16(f + 2), w = r16(f + 8), h = r16(f + 10), anims = this.r32(f + 0x18), images = this.r32(f + 0x1c), bytes = w * h / 2; let pal = 0;
      if (tag === 0x1124) { if (g >= 512) pal = this.r32(0x09af06d8 + (g - 512) * 8); } else for (let t = 0x096ddb9c; t < 0x096de400; t += 8) { const q = r16(t + 4); if (q === 0x11ff) break; if (q === tag) { pal = this.r32(t); break; } }
      if (ok(pal) && ok(anims) && ok(images) && w <= 64 && h <= 64 && (this.r32(images + 4) & 0xffff) === bytes) { const c = this.lz(pal, 32), rgb = new Uint16Array(16).map((_, i) => c[i * 2] | c[i * 2 + 1] << 8);
        const frame = k => { const t = this.r32(anims + k * 4); if (!ok(t)) return null; const v = this.r32(t), im = v & 0xffff; if (im > 200) return null; const src = this.r32(images + im * 8); return ok(src) && (this.r32(images + im * 8 + 4) & 0xffff) === bytes ? { src: rom + src - 0x08000000, bytes, flip: v >> 22 & 1, im, first: rom + this.r32(images) - 0x08000000 } : null; };
        const f4 = [0, 1, 2, 3].map(frame), sided = f4.every(f => f) && f4[0].im !== f4[1].im && f4[2].im !== f4[0].im && f4[2].im !== f4[1].im && (f4[3].im !== f4[2].im || f4[3].flip !== f4[2].flip); if (sided) out = { key: pal, w, h, rgb, frame, sided, turns: sided }; } }
    this.kinds.set(g, out); return out; }

  // The characters themselves, from the game's own list of them: where they are, which way they face, and their pictures from every side.
  // Returns pieces like sprites() does, plus see(d): the picture for facing d (0 down, 1 up, 2 left, 3 right).
  static SPOTS = [{ obj: 0x5cd4, spr: 0x3bc04, id: 0x23 }, { obj: 0x36e38, spr: 0x2063c, id: 4 }];
  people() {
    const { dv, ew } = this, out = [], SZ = [[[8, 8], [16, 16], [32, 32], [64, 64]], [[16, 8], [32, 8], [32, 16], [64, 32]], [[8, 16], [8, 32], [16, 32], [32, 64]]], s16 = o => dv.getInt16(o, true), s8 = o => dv.getInt8(o), rom = p => isRom(p) && p < 0x09fffff0;
    const read = at => {                                       // one of the game's sprite records
      const anims = dv.getUint32(at + 8, true), images = dv.getUint32(at + 12, true), n = dv.getUint8(at + 0x2a), step = dv.getUint8(at + 0x2b), a0 = dv.getUint16(at, true), a1 = dv.getUint16(at + 2, true), a2 = dv.getUint16(at + 4, true); if (!rom(anims) || !rom(images) || a0 >> 14 > 2) return null;
      const [w, h] = SZ[a0 >> 14][a1 >> 14], bytes = w * h / 2; if ((this.r32(images + 4) & 0xffff) !== bytes) return null;
      const frame = (k, c) => { const t = this.r32(anims + k * 4); if (!rom(t)) return null; const v = this.r32(t + c * 4), im = v & 0xffff; if (im > 200) return null; const src = this.r32(images + im * 8); return rom(src) && (this.r32(images + im * 8 + 4) & 0xffff) === bytes ? { src: this.rom + src - 0x08000000, bytes, flip: v >> 22 & 1, im, first: this.rom + this.r32(images) - 0x08000000 } : null; };
      // four real sides: down and up differ, right is left mirrored or a picture of its own
      const f4 = [0, 1, 2, 3].map(k => frame(k, 0)), sided = f4.every(f => f) && f4[0].im !== f4[1].im && f4[2].im !== f4[0].im && f4[2].im !== f4[1].im && (f4[3].im !== f4[2].im || f4[3].flip !== f4[2].flip), turns = sided && n < 24;
      return { w, h, tile: a2 & 1023, pal: a2 >> 12, fx: a1 >> 12 & 1, x0: s16(at + 0x20) + s8(at + 0x28), y0: s16(at + 0x22) + s8(at + 0x29), dx: s16(at + 0x24), dy: s16(at + 0x26), oamx: a1 & 511, oamy: a0 & 255, dir: turns ? n & 3 : 0, see: d => turns ? frame((n & ~3) + d, step) ?? frame((n & ~3) + d, 0) ?? f4[d] : null, sided };
    };
    const S = this.spots ??= World.SPOTS.find(q => { const o = ew + q.obj, id = dv.getUint8(o + q.id); return dv.getUint8(o) & 1 && id < 64 && rom(dv.getUint32(ew + q.spr + id * 0x44 + 12, true)); }); if (!S) return out;
    const one = this.reg(0) >> 6 & 1; if (!one || !(dv.getUint8(ew + S.obj) & 1)) return out;
    let ox = 0, oy = 0; const taken = new Set();
    for (let e = 0; e < 16; e++) { const o = ew + S.obj + e * 0x24, fl = dv.getUint32(o, true); if (!(fl & 1)) { if (!e) return out; continue; } const id = dv.getUint8(o + S.id); if (id > 63) continue; const p = read(ew + S.spr + id * 0x44); if (!p) { if (!e) return out; continue; } taken.add(id);
      // how far the picture has scrolled, from where the player stands on the screen. The game's own numbers run on past 256 on long walks, so the difference must not be folded back
      if (!e) { ox = (p.oamx << 23 >> 23) - p.x0 - p.dx; oy = (p.oamy >= 160 ? p.oamy - 256 : p.oamy) - p.y0 - p.dy; }
      if (!e) this.myLevel = dv.getUint8(o + 11) & 15; const gone = !!(fl & 0x2000); if (gone && !e) continue; out.push({ ...p, el: dv.getUint8(o + 11) & 15, i: e, id: S.obj === 0x5cd4 ? (dv.getUint8(o + 8) < 0xf0 ? dv.getUint8(o + 10) + '.' + dv.getUint8(o + 9) + ':' : 'with') + dv.getUint8(o + 8) : e, gone, me: !e, x: p.x0 + p.dx + ox, y: p.y0 + p.dy + oy, foot: p.y0 + oy + p.h, lift: Math.max(0, -p.dy) / 16 }); }
    // whatever the player rides or surfs on turns with the player
    const me = out[0]?.me && out[0]; if (me) for (let id = 0; id < 64; id++) { if (taken.has(id)) continue; const at = ew + S.spr + id * 0x44; if (!(dv.getUint8(at + 0x3e) & 1) || dv.getUint8(at + 0x3e) & 4) continue; const p = read(at); if (!p || !p.sided || p.w < 32) continue; const x = p.x0 + p.dx + ox, y = p.y0 + p.dy + oy; if (Math.abs(x + p.w / 2 - me.x - me.w / 2) < 9 && Math.abs(y + p.h - me.foot) < 14) { out.push({ ...p, el: me.el, i: 40, ride: true, x, y, foot: me.foot - .5, lift: 0 }); break; } }
    out.extra = []; out.rows = []; this.away(out, S); return out;
  }

  // text boxes and menus: background 0 plus front-most sprites, as RGBA 240x160
  hud(out, sprites) {
    out.fill(0); const cnt = this.reg(8), rgb = i => this.dv.getUint16(this.pal + i * 2, true); let n = 0, low = 0;
    const put = (x, y, c) => { if (x < 0 || y < 0 || x > 239 || y > 159) return; const r = c & 31, g = c >> 5 & 31, b = c >> 10 & 31; out[y * 240 + x] = (0xff000000 | (b << 3 | b >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; };
    if (this.reg(0) & 0x100) { const ch = this.vram + (cnt >> 2 & 3) * 16384, sc = this.vram + (cnt >> 8 & 31) * 2048, hx = this.reg(16), vy = this.reg(18), big = cnt & 128;
      const sx = hx & 7, sy = vy & 7;
      for (let ty = 0; ty < 21; ty++) for (let tx = 0; tx < 31; tx++) { const mx = (hx >> 3) + tx & 31, my = (vy >> 3) + ty & 31, t = this.dv.getUint16(sc + (my * 32 + mx) * 2, true), id = t & 1023, p = big ? 0 : t >> 12 << 4, o = ch + id * (big ? 64 : 32); if (o + 32 > this.vram + 0x10000) continue; let ink = 0;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const fx = t & 1024 ? 7 - x : x, fy = t & 2048 ? 7 - y : y; let v; if (big) v = this.u8[o + fy * 8 + fx]; else { const b = this.u8[o + fy * 4 + (fx >> 1)]; v = fx & 1 ? b >> 4 : b & 15; } if (v) { put(tx * 8 + x - sx, ty * 8 + y - sy, rgb(p + v)); ink = 1; } }
        n += ink; if (ty > 4) low += ink; } }
    for (let k = sprites.length - 1; k >= 0; k--) { const s = sprites[k], one = this.reg(0) >> 6 & 1, step = s.big ? 2 : 1;
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const fx = s.fx ? s.w - 1 - x : x, fy = s.fy ? s.h - 1 - y : y, t = s.tile + (fy >> 3) * (one ? s.w / 8 * step : 32) + (fx >> 3) * step & 1023, o = this.vram + 0x10000 + t * 32; let v; if (s.big) v = this.u8[o + (fy & 7) * 8 + (fx & 7)]; else { const b = this.u8[o + (fy & 7) * 4 + ((fx & 7) >> 1)]; v = fx & 1 ? b >> 4 : b & 15; } if (v) put(s.x + x, s.y + y, rgb(256 + (s.big ? 0 : s.pal * 16) + v)); } }
    this.menuCells = low;                                      // squares below the strip where the name of a place slides in
    return n;                                                  // how many 8x8 squares of the screen are menu
  }
}
