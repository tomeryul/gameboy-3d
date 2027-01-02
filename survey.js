// Step 1 of the diorama: find whole objects (trees, buildings, fences, cliffs...) and the height of the land, before any 3D is made.
import { outsideOf, squareName } from './outside.js';
import { flights } from './stairway.js';
import { K, SPECIES, ROUND, POOL, STEPS } from './catalog.js';

// The top of a mountain that stands in the sky: a court, two terraces behind it with stairs up the middle, and the flanks and the front that fall away below.
// Every corner of every square gets its own height, so the drawing lies on one unbroken piece of rock. Squares half rock and half sky take the whole square beside them.
const SUMMIT = { 0x08a50f34: { air: 695, mark: 644, foot: 9, whole: { 782: 710, 783: 711, 787: 796, 789: 797, 775: 774, 784: 788, 786: 788, 832: 788, 826: 788, 825: 788, 794: 790, 795: 790 } } };
function summit(m, s) {
  const { W, H, id } = m, top = id.indexOf(s.mark); if (top < 0 || id[0] !== s.air) return m; const X = top % W, Y = (top / W | 0) + 2, crest = m.crest = new Map();   // the court begins at row Y
  const at = (x, y) => { const d = Math.abs(x - X - .5), low = (Y + s.foot - y) * .9; if (d <= 2.5 && y <= Y) return 4 + Math.max(0, Math.min(2, Y - y, 2.5 - d)); if (d <= 2.5 && y <= Y + 4) return 4; return Math.max(0, Math.min(3.6, low, d > 3.5 ? 3.6 - (d - 3.5) * .6 : 9)); };
  for (let i = 0; i < id.length; i++) { const x = i % W, y = i / W | 0; if (id[i] === s.air || y >= Y + s.foot || y < Y - 6 || Math.abs(x - X) > 11) continue; const c = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]; crest.set(i, { c, look: s.whole[id[i]] ?? id[i] }); }
  m.h.fill(0); m.ridge.fill(0); m.ramp.clear(); m.behind.fill(0);
  for (const [i, { c }] of crest) { m.h[i] = (c[0] + c[1] + c[2] + c[3]) / 4; if (id[i] === s.mark) m.ramp.set(i, [c[0], c[3]]); else m.kind[i] = K.floor; }
  return m;
}
export function survey(w, L, b, T, PAD) { const m = scan(w, L, b, T, PAD), s = SUMMIT[T.ts[1]]; if (w.mood?.(T) === 'cave') { storeys(m); falls(w, m, T); } return s ? summit(m, s) : m; }
function scan(w, L, b, T, PAD) {
  // a cave whose ledges do not add up to consistent levels is drawn as plain rock walls, one block high
  const m = land(w, L, b, T, PAD, () => false), N = m.h.length, W = m.W;
  if (T.cat.s?.cave) { let all = 0, odd = 0; for (let i = 0; i < N; i++) { const c = m.cliff(i); if (c && c !== 't') { all++; if (m.ridge[i] || m.h[i] > 8) odd++; } } return odd > all * .1 ? land(w, L, b, T, PAD, () => true) : m; }
  // outdoors the same goes for a thick outcrop of rock; a thin line of cliff stays a low bank
  const lump = new Uint8Array(N), seen = new Uint8Array(N); let any = false;
  for (let s = 0; s < N; s++) if (!seen[s] && m.kind[s] === K.cliff) { const st = [s], cells = []; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; cells.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && m.kind[j] === K.cliff) { seen[j] = 1; st.push(j); } }
    let inner = 0, odd = 0; for (const i of cells) { odd += m.ridge[i]; if ([i - 1, i + 1, i - W, i + W].every(j => m.kind[j] === K.cliff)) inner++; }
    if (cells.length > 5 && cells.length < 400 && odd > cells.length * (cells.length > 30 && inner > cells.length * .3 ? .09 : .2) && inner > cells.length * .12) { any = true; for (const i of cells) lump[i] = 1; } }
  const r = any ? land(w, L, b, T, PAD, i => lump[i]) : m; terraces(w, r, T); still(r); return r;
}
// Hills drawn as steps one inside the other, and pillars of several rows: the edges in each picture say which neighbour lies lower, and the lowest heights that fit them all are taken.
const LEFT = new Set([532, 104, 107, 128, 152, 442, 445, 462, 478, 744, 746, 120, 123, 144, 168, 394, 421, 470, 486, 685, 1023, 112, 115, 133, 160, 413]), RIGHT = new Set([534, 106, 109, 130, 154, 444, 447, 463, 479, 745, 747, 122, 125, 146, 170, 395, 423, 471, 487, 686, 1022, 114, 117, 134, 162, 415]);
const BACK = new Set([532, 533, 534, 104, 105, 106, 107, 108, 109, 128, 129, 130, 152, 153, 154, 414, 442, 443, 444, 445, 446, 447, 462, 463, 478, 479, 744, 745, 746, 747, 748, 749, 1021]), FRONT = new Set([120, 121, 122, 123, 124, 125, 144, 146, 168, 170, 184, 185, 394, 395, 421, 422, 423, 470, 471, 486, 487, 685, 686, 1022, 1023]), TOP = new Set([113, 116, 178, 179, 186, 187]);
function terraces(w, m, T) {
  const { W, H, h, id, kind, hard } = m, N = W * H; if (T.cat.s?.cave) return; const more = /07ab84$/.test(T.ts[1].toString(16)), hill = i => (id[i] < 640 || more) && (arch(i) || LEFT.has(id[i]) || RIGHT.has(id[i]) || BACK.has(id[i]) || FRONT.has(id[i]) || TOP.has(id[i])), is = i => hill(i) && !m.stone[i] && (kind[i] === K.solid || kind[i] === K.cliff), done = new Uint8Array(N);
  const isle = /05dc1c$/.test(T.ts[0].toString(16)), arch = i => isle && (id[i] > 92 && id[i] < 96 || id[i] === 101 || id[i] === 103);   // the arch over the way into a cave is a piece of the wall
  // walkable tops: open ground painted as the top of a hill from end to end belongs to the hill
  const walk = new Uint8Array(N); { const got = new Uint8Array(N), free = i => kind[i] === K.floor && !hard[i] && !(m.beh[i] >= 0x10 && m.beh[i] <= 0x1b); for (let s = W; s < N - W; s++) { if (got[s] || !free(s)) continue; const l = [s]; got[s] = 1; let n = 0; for (let k = 0; k < l.length; k++) { if (TOP.has(id[l[k]]) || BACK.has(id[l[k]])) n++; for (const d of [1, -1, W, -W]) { const j = l[k] + d; if (j >= W && j < N - W && !got[j] && free(j)) { got[j] = 1; l.push(j); } } } if (isle && n > l.length * .85 && l.length > 2) for (const i of l) walk[i] = 1; } }
  for (let s = W; s < N - W; s++) { if (done[s] || !is(s)) continue; const cells = [s]; done[s] = 1; for (let k = 0; k < cells.length; k++) for (const d of [1, -1, W, -W]) { const j = cells[k] + d; if (j < W || j >= N - W || done[j] || !is(j) && !walk[j]) continue; done[j] = 1; cells.push(j); }
    // only where the heights found so far do not hold together: an edge with nothing below it
    let bad = 0, all = 0; const own = new Set(cells), drop = (i, d) => d === 1 ? RIGHT.has(id[i]) : d === -1 ? LEFT.has(id[i]) : d === W ? FRONT.has(id[i]) || arch(i) : BACK.has(id[i]); for (const i of cells) for (const d of [1, -1, W, -W]) if (!walk[i] && drop(i, d)) { all++; if (kind[i] === K.solid || h[i] < h[i + d] + .5) bad++; } if (cells.length < 4 || bad < all * (isle ? .34 : .6) || cells.length > 500) continue;
    // squares of one level hang together
    const up = new Map(cells.map(i => [i, i])), find = i => { while (up.get(i) !== i) i = up.get(i); return i; }; const wallrow = i => FRONT.has(id[i]) || arch(i); for (const i of cells) for (const d of [1, W]) { const j = i + d; if (!own.has(j) || drop(i, d) || drop(j, -d) || d === 1 && (walk[i] && arch(j) || walk[j] && arch(i))) continue; if (d === W && wallrow(j) && !wallrow(i) && !(TOP.has(id[i]) || BACK.has(id[i])) && (LEFT.has(id[i]) !== LEFT.has(id[j]) || RIGHT.has(id[i]) !== RIGHT.has(id[j]))) continue; up.set(find(j), find(i)); }
    // and every edge puts one above another: the first step is a whole one, the next ones are lower, so that a hill does not hide what lies behind it
    const at = new Map(), over = []; for (const i of cells) { const r = find(i); if (!at.has(r)) at.set(r, -99); for (const d of [1, -1, W, -W]) { const j = i + d; if (j < 0 || j >= N) continue; if (own.has(j)) { if (drop(i, d)) over.push([r, find(j)]); } else if (kind[j] !== K.empty && kind[j] !== K.solid) at.set(r, Math.max(at.get(r), h[j] + (drop(i, d) && !hill(j) ? 1 : 0))); } }
    const base = Math.min(...[...at.values()].filter(v => v > -50)); { const n = new Map(); for (const p of over) { const k = p[0] * N + p[1]; n.set(k, (n.get(k) || 0) + 1); } const under = new Map(), below = (a, b) => { const S = [a], got = new Set(S); while (S.length) for (const q of under.get(S.pop()) ?? []) { if (q === b) return true; if (!got.has(q)) { got.add(q); S.push(q); } } return false; }; over.length = 0; for (const [k] of [...n].sort((p, q) => q[1] - p[1])) { const a = Math.floor(k / N), b = k % N; if (a === b || below(b, a)) continue; (under.get(a) ?? under.set(a, []).get(a)).push(b); over.push([a, b]); } }   /* edges that would run in a circle are left out, the rarest first */
    let fine = false; for (let t = 0; t < 24 && !fine; t++) { fine = true; for (const [a, b] of over) { const v = at.get(b) + (at.get(b) > base + .9 ? .62 : 1); if (a !== b && at.get(a) < v - .001) { at.set(a, v); fine = false; } } } if (!fine) continue;
    let moved = false; for (const i of cells) { const v = at.get(find(i)); if (v < -50) continue; h[i] = v; if (walk[i]) { moved = true; continue; } kind[i] = K.cliff; m.ridge[i] = 0; (m.hills ??= new Set()).add(i); }
    if (moved) for (let x = 0; x < W; x++) for (let y = 1; y < H - 1; y++) { if (kind[y * W + x] !== K.stairs) continue; let e = y; while (e + 1 < H - 1 && kind[(e + 1) * W + x] === K.stairs) e++; const p = (y - 1) * W + x, q = (e + 1) * W + x; if (own.has(p) || own.has(q)) { const a = h[p], z = h[q], n = e - y + 1; for (let k = 0; k < n; k++) { const i = (y + k) * W + x; m.ramp.set(i, [a + (z - a) * k / n, a + (z - a) * (k + 1) / n]); h[i] = Math.min(a, z); } } y = e; }
    // what stands on the walkable top stands as high as the top
    if (moved) { const S = [], got = new Set(); for (const i of cells) if (walk[i]) S.push(i); for (let k = 0; k < S.length; k++) for (const d of [1, -1, W, -W]) { const j = S[k] + d; if (own.has(j) || got.has(j) || kind[j] === K.cliff || kind[j] === K.stairs || kind[j] === K.empty || kind[j] === K.wet || m.beh[j] >= 0x10 && m.beh[j] <= 0x1b || !hard[j] && kind[j] === K.floor) continue; got.add(j); h[j] = h[S[k]]; if (got.size < 60) S.push(j); } }
    // open ground closed in by this hill lies on top of it
    const near = new Set(); for (const i of cells) for (const d of [1, -1, W, -W]) { const j = i + d; if (!own.has(j) && kind[j] !== K.cliff && kind[j] !== K.stairs && kind[j] !== K.empty && kind[j] !== K.wet && !(m.beh[j] >= 0x10 && m.beh[j] <= 0x1b) && !near.has(j)) { const S = [j], got = new Set(S), rim = []; let sea = false; for (let k = 0; k < S.length && !sea; k++) for (const e of [1, -1, W, -W]) { const q = S[k] + e; if (q < 0 || q >= N || got.has(q)) continue; if (own.has(q)) { if (drop(q, -e)) { sea = true; break; } rim.push(h[q]); continue; } if (kind[q] === K.cliff) continue; if (kind[q] === K.stairs || kind[q] === K.wet || m.beh[q] >= 0x10 && m.beh[q] <= 0x1b || S.length > 300) { sea = true; break; } got.add(q); S.push(q); } for (const q of got) near.add(q); if (!sea && rim.length > 2) { const v = rim.sort((a, b) => a - b)[rim.length >> 1]; for (const q of got) h[q] = v; } } } }
}
function land(w, L, b, T, PAD, lump) {
  const W = b.w + PAD * 2, H = b.h + PAD * 2, N = W * H, C = T.cat, id = new Uint16Array(N), hard = new Uint8Array(N), over = new Uint8Array(N), rocky = new Uint8Array(N), elev = new Uint8Array(N), bridge = new Uint8Array(N), beh = new Uint16Array(N), kind = new Uint8Array(N);
  const attr = m => { const k = m < 640 ? 0 : 1; return w.r32(w.r32(T.ts[k] + 20) + (k ? m - 640 : m) * 4) & 511; };
  // squares that are known by sight (outlist.js): part of a house, or something that stands on its own
  const says = new Map(), sayOf = m => { if (!says.has(m)) { const p = w.compose(T, m, [1, 2]); says.set(m, outsideOf(squareName(p.some(q => q) ? p : w.compose(T, m, [0, 1, 2]), T.rgb)) ?? null); } return says.get(m); };
  const covers = new Map(), cover = m => { if (!covers.has(m)) { let r = 0; for (let i = 0; i < 4; i++) { const t = w.entry(T, m, 2, i) & 1023; if (C.ink(t) && !C.tree.has(t)) r = 1; } covers.set(m, r); } return covers.get(m); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, mx = x - PAD, my = y - PAD; let c = 1023;
    if (mx >= 0 && my >= 0 && mx < b.w && my < b.h) c = w.dv.getUint16(b.p + (my * b.w + mx) * 2, true);
    if ((c & 1023) === 1023) c = w.borderAt(L, mx, my) | 0xC00;
    const m = id[i] = c & 1023; elev[i] = c >> 12; hard[i] = c >> 10 & 3 ? 1 : 0; over[i] = cover(m); beh[i] = attr(m);
    kind[i] = C.kind(m, hard[i], over[i], beh[i] >= 0x10 && beh[i] <= 0x1b); if (C.sets.flat.has(m)) hard[i] = 0; if (kind[i] === K.solid && beh[i] === 2) { kind[i] = K.floor; hard[i] = 0; } if (kind[i] === K.cliff && lump(i)) { kind[i] = K.solid; rocky[i] = 1; } const say = sayOf(m); if (say && hard[i]) { kind[i] = say === 'house' ? K.solid : K.fence; rocky[i] = 0; } if (STEPS[T.ts[1]]?.includes(m)) { kind[i] = K.stairs; hard[i] = 0; }
  }
  // standing rocks that borrow the pictures of the cliffs
  const stone = new Uint8Array(N); if (C.s.stone) { const [a, b, c] = C.s.stone, two = (i, p) => id[i] === p[0] && id[i + 1] === p[1]; for (let i = 0; i < N - 4 * W; i++) if (two(i, a)) { let e = i + W; while (two(e, b)) e += W; if (two(e, c)) for (let j = i; j <= e; j += W) for (const k of [j, j + 1]) { kind[k] = K.solid; hard[k] = 1; stone[k] = 1; } } }
  for (const [a, b] of [C.s.islet, C.s.islets].filter(p => p)) for (let i = W; i < N - 2 * W; i++) if (id[i] === a[0] && id[i + W] === b[0]) { let e = i + 1; while (e < i + 4 && id[e] === a[1] && (id[e + W] === b[1] || id[e + W] === 330)) e++; if (id[e] === a[2] && id[e + W] === b[2]) for (let k = i; k <= e; k++) for (const j of [k, k + W]) { kind[j] = K.solid; hard[j] = 1; stone[j] = 1; } }
  // the far edge of a small plateau is sometimes left walkable: between two blocked pieces of the same edge it is a cliff too
  { const far = i => C.look(id[i]).cliff === 'n', edge = i => kind[i] === K.cliff && far(i); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W; x++) { const s = y * W + x; if (kind[s] !== K.floor || hard[s] || !edge(s - 1) || !(far(s) || id[s] === id[s - 1] + 1)) continue; let e = x; while (e < W && kind[y * W + e] === K.floor && !hard[y * W + e] && (far(y * W + e) || id[y * W + e] === id[s])) e++; if (e < W && e - x < 13 && edge(y * W + e) && (far(s) || id[y * W + e] === id[s] + 1)) for (let k = x; k < e; k++) { kind[y * W + k] = K.cliff; } x = e; } }
  // open regions: a small one shut in on all sides is not ground, most often it is a roof that was left unblocked
  const reg = new Int32Array(N).fill(-1), regs = [];
  for (let s0 = 0; s0 < N; s0++) if (!hard[s0] && reg[s0] < 0) { const st = [s0], cells = []; let shut = true; reg[s0] = regs.length; while (st.length) { const i = st.pop(), x = i % W; cells.push(i); if (!x || x === W - 1 || i < W || i >= N - W) shut = false; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !hard[j] && reg[j] < 0) { reg[j] = regs.length; st.push(j); } } cells.shut = shut && cells.length <= 80; regs.push(cells); }
  const main = regs.some(c => !c.shut && c.length > 40);
  // squares that are blocked but drawn as open ground are ground
  const walked = new Map(); for (let i = 0; i < N; i++) if (!hard[i] && !over[i] && !(main && regs[reg[i]].shut)) walked.set(id[i], (walked.get(id[i]) || 0) + 1);
  for (let i = 0; i < N; i++) if (kind[i] === K.solid && !rocky[i] && hard[i] && !over[i] && !C.sets.massif.has(id[i]) && (C.sets.plain.has(id[i]) || C.sets.flower.has(id[i]) || walked.get(id[i]) > 7)) { kind[i] = K.floor; hard[i] = 0; }
  // the inside of a roof is sometimes left unblocked, because nobody can get there: small closed pockets of art used nowhere else are part of the building
  { const wide = new Set(); for (const c of regs) if (!c.shut) for (const i of c) wide.add(id[i]);
    for (const cells of regs) if (cells.shut && cells.every(i => kind[i] === K.floor && !beh[i] && !wide.has(id[i]) && !C.sets.plain.has(id[i]) && !C.sets.flower.has(id[i]) && !C.look(id[i]).tree)) { let wall = 0, edge = 0; for (const i of cells) for (const j of [i - 1, i + 1, i - W, i + W]) if (hard[j]) { edge++; if (kind[j] === K.solid) wall++; } if (wall > edge * (cells.length > 3 ? .8 : .99)) for (const i of cells) { kind[i] = K.solid; hard[i] = 1; } } }
  // tiles of the ground people walk on: a tree drawn over paving is recognised by the tree, not by the paving
  const paved = new Set(), leafy = new Set((SPECIES[T.ts[0]] ?? []).filter(s => s.also && (!s.only || s.only.includes(T.ts[1]))).flatMap(s => s.also)); for (const [m, n] of walked) if (n > 7 && !C.look(m).tree && !leafy.has(m)) for (const l of [0, 1]) for (let q = 0; q < 4; q++) paved.add(w.entry(T, m, l, q) & 1023);
  // --- trees: one per centre mark, whatever is behind them
  const base = new Map(), trees = [], tree = new Uint8Array(N), species = (SPECIES[T.ts[0]] ?? []).filter(s => !s.only || s.only.includes(T.ts[1]));
  species.forEach((s, n) => {
    const rows = s.art.length, cols = s.art[0].length, own = t => C.ink(t & 1023) && !C.plain.has(t & 1023) && !paved.has(t & 1023), want = s.mark.map(m => { const L = [1, 2].map(l => [0, 1, 2, 3].map(q => w.entry(T, m, l, q) & 0xF7FF)); return L[0].filter(own).length > L[1].filter(own).length ? L[0] : L[1]; }), at = [0, 0];
    s.art.forEach((r, y) => r.forEach((m, x) => { if (m === s.mark[0]) { at[0] = x; at[1] = y; } }));
    const hit = new Map(), isMark = m => { if (!hit.has(m)) hit.set(m, [0, 1, 2].some(l => want.some(p => p.filter((t, q) => own(t) && (w.entry(T, m, l, q) & 0xF7FF) === t).length >= Math.max(1, Math.min(3, p.filter(own).length))))); return hit.get(m); };
    if (s.exact) { for (let i = 0; i < N - W; i++) if (id[i] === s.art[0][0] && i % W < W - 1 && s.art.every((r, y) => r.every((m, x) => id[i + y * W + x] === m))) { trees.push({ s: n, x: i % W, y: (i / W | 0) + rows - 1, w: cols }); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const j = i + y * W + x; tree[j] = 1; kind[j] = K.floor; base.set(j, s.base); } } return; }
    const mine = new Set(); for (const r of s.art) for (const m of r) for (const l of [1, 2]) for (let q = 0; q < 4; q++) { const t = w.entry(T, m, l, q) & 1023; if (C.ink(t) && !C.plain.has(t) && !paved.has(t)) mine.add(t); }
    for (let i = 0; i < N; i++) if (isMark(id[i])) trees.push({ s: n, x: i % W - at[0], y: (i / W | 0) - at[1] + rows - 1, w: cols });
    // blocks drawn only with this tree and floor are not something else
    const only = new Map(), pure = m => { if (!only.has(m)) { let t = 0, o = 0; for (let l = 0; l < 3; l++) for (let q = 0; q < 4; q++) { const e = w.entry(T, m, l, q) & 1023; if (!C.ink(e)) continue; if (mine.has(e) || C.tree.has(e)) t++; else if (l && !C.plain.has(e) && !paved.has(e)) o++; } only.set(m, t && o < 3 ? o ? 2 : 1 : 0); } return only.get(m); };
    for (let i = N - 1; i >= 0; i--) if (pure(id[i])) { if (pure(id[i]) === 2 && kind[i] === K.solid && i + W < N && kind[i + W] === K.solid && !tree[i + W] && over[i]) continue; tree[i] = 1; if (kind[i] === K.solid) kind[i] = K.floor; }
    if (s.also) { const all = new Set(s.also); for (let i = 0; i < N; i++) if (all.has(id[i])) { tree[i] = 1; if (kind[i] === K.solid || kind[i] === K.cliff || s.whole && kind[i] === K.fence) kind[i] = K.floor; } }
  });

  // the shadow and trunk row of a tree is part of the tree, on whatever ground it stands
  // (a roof in front of the tree is not)
  const roofs = new Map(), roofed = b => { if (!roofs.has(b)) { let o = 0, t = 0; for (let l = 1; l < 3; l++) for (let q = 0; q < 4; q++) { const e = w.entry(T, b, l, q) & 1023; if (!C.ink(e) || C.plain.has(e) || paved.has(e)) continue; if (C.tree.has(e)) t++; else if (l === 2) o++; } roofs.set(b, o === 4 && !t); } return roofs.get(b); };
  for (const t of trees) if (!species[t.s].rock) for (let x = Math.max(0, t.x); x < Math.min(W, t.x + t.w); x++) { const i = t.y * W + x; if (i >= 0 && i < N && kind[i] === K.solid && id[i] !== ROUND[T.ts[0]] && !roofed(id[i])) { kind[i] = K.floor; tree[i] = 1; } }
  // bridges: walked on top, drawn over what passes below
  { const shut = new Set(); for (let i = 0; i < N; i++) if (hard[i]) shut.add(id[i]); const seen = new Uint8Array(N), on = i => kind[i] === K.solid && !hard[i] && over[i] && (elev[i] === 15 || elev[i] > 3 && elev[i] < 8);
    for (let s = 0; s < N; s++) if (!seen[s] && on(s)) { const st = [s], cells = []; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; cells.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N) { if (on(j)) { if (!seen[j]) { seen[j] = 1; st.push(j); } } } } let e = 0, up = 0; for (const i of cells) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && !on(j)) { e++; if (hard[j] && over[j] && kind[j] === K.solid) up++; }
      if (cells.length > 2 && up < e * .4 && cells.filter(i => shut.has(id[i])).length < cells.length * .3) for (const i of cells) { bridge[i] = 1; kind[i] = K.floor; } } }

  // --- buildings and small things: connected leftovers
  // what is drawn on a square once the ground around it is taken away
  const tint = new Map(); let total = 0; for (const [b, n] of walked) for (const p of w.compose(T, b, [0, 1])) if (p) { tint.set(T.rgb[p], (tint.get(T.rgb[p]) || 0) + n); total += n; }
  const soil = new Set([...tint].filter(([, n]) => n > total * .02).map(([c]) => c)); for (const b of C.s.plain) for (const p of w.compose(T, b, [0, 1])) soil.add(T.rgb[p]);
  const face = new Map(), faceOf = b => { if (!face.has(b)) { const p = w.compose(T, b, [0, 1, 2]), o = new Uint8Array(256); for (let l = 0; l < 3; l++) for (let q = 0; q < 4; q++) { const e = w.entry(T, b, l, q), n = e & 1023; if (!C.ink(n)) continue; const g = paved.has(n) || C.plain.has(n) || C.tree.has(n) ? 1 : l === 2 ? 2 : 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const fx = e & 1024 ? 7 - x : x, fy = e & 2048 ? 7 - y : y, v = T.tiles[n * 32 + fy * 4 + (fx >> 1)]; if (fx & 1 ? v >> 4 : v & 15) o[((q >> 1) * 8 + y) * 16 + (q & 1) * 8 + x] = g; } }
    // a striped roof or plank wall can share every colour with the ground: only quiet squares are ground by colour alone
    let n = 0, m1 = 0, m2 = 0, own = 0; for (let i = 0; i < 256; i++) if (p[i] && o[i] !== 1) { const c = T.rgb[p[i]], g = (c & 31) + (c >> 5 & 31) * 2 + (c >> 10 & 31) * .5; n++; m1 += g; m2 += g * g; if (soil.has(c)) own++; }
    const loud = n > 200 && own > n * .85 && Math.sqrt(m2 / n - (m1 / n) ** 2) > 5.5;
    for (let i = 0; i < 256; i++) p[i] = !p[i] || o[i] === 1 || !o[i] && !loud && soil.has(T.rgb[p[i]]) ? 0 : 1; face.set(b, p); } return face.get(b); };
  // part of a roof that was left walkable, or that a tree leans over: well covered, with building below and beside it
  { const bulk = b => { let n = 0; for (const v of faceOf(b)) n += v; return n; }; for (let pass = 0; pass < 6; pass++) { let any = false; for (let i = N - W - 1; i > W; i--) if (kind[i] === K.floor && !bridge[i] && over[i] && beh[i] !== 2 && kind[i + W] === K.solid && !tree[i + W] && !rocky[i + W] && (kind[i - 1] === K.solid && over[i - 1] || kind[i + 1] === K.solid && over[i + 1]) && !C.look(id[i]).cliff && bulk(id[i]) > 110) { kind[i] = K.solid; tree[i] = 0; any = true; } if (!any) break; } }
  const seen = new Uint8Array(N);
  // splits a clump of blocked squares into the separate objects drawn on it; squares showing only ground are given back to the ground
  const pieces = cells => {
    if (cells.length > 1500) return [cells];
    const xs = cells.map(i => i % W), ys = cells.map(i => i / W | 0), x0 = Math.min(...xs), y0 = Math.min(...ys), cw = Math.max(...xs) - x0 + 1, ch = Math.max(...ys) - y0 + 1, pw = cw * 16 + 2, ph = ch * 16 + 2, px = new Uint8Array(pw * ph).fill(2), at = i => [(i % W - x0) * 16 + 1, ((i / W | 0) - y0) * 16 + 1], lump = i => rocky[i] || C.sets.massif.has(id[i]);
    for (const i of cells) { const f = faceOf(id[i]), [X, Y] = at(i), r = lump(i); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px[(Y + y) * pw + X + x] = r || f[y * 16 + x] ? 1 : 0; }
    const q = []; for (let i = 0; i < px.length; i++) if (px[i] === 2) q.push(i); while (q.length) { const i = q.pop(), x = i % pw; for (const j of [x ? i - 1 : -1, x < pw - 1 ? i + 1 : -1, i - pw, i + pw]) if (j >= 0 && j < px.length && px[j] === 0) { px[j] = 3; q.push(j); } }
    const inkAt = (x, y) => px[y * pw + x] < 2, set = new Set(cells), par = new Map(cells.map(i => [i, i])), find = i => { while (par.get(i) !== i) i = par.get(i); return i; }, ink = new Map(), join = (a, b) => { const p = find(a), q = find(b); if (p !== q) par.set(p, q); };
    for (const i of cells) { const [X, Y] = at(i); let n = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inkAt(X + x, Y + y)) n++; ink.set(i, n); }
    const bare = i => ink.get(i) < 14, empty = new Set(cells.filter(i => bare(i) && [i - 1, i + 1, i - W, i + W].filter(j => set.has(j) && !bare(j)).length < 3));
    for (const i of cells) { if (empty.has(i)) continue; const [X, Y] = at(i), r = i + 1, d = i + W;
      if (set.has(r) && !empty.has(r) && i % W < W - 1) { let n = 0; for (let y = 0; y < 16; y++) if (inkAt(X + 15, Y + y) && inkAt(X + 16, Y + y)) n++; if (n >= (id[i] === id[r] ? 12 : 6)) join(i, r); }
      if (set.has(d) && !empty.has(d)) { let n = 0; for (let x = 0; x < 16; x++) if (inkAt(X + x, Y + 15) && inkAt(X + x, Y + 16)) n++; if (n >= (id[i] === id[d] ? 11 : 3)) join(i, d); } }
    const groups = new Map(); for (const i of cells) if (!empty.has(i)) { const r = find(i); (groups.get(r) ?? groups.set(r, []).get(r)).push(i); }
    // squares closed in by one object belong to it
    for (const g of groups.values()) if (g.length > 7 && g.length < 400) { const own = new Set(g), gx = g.map(i => i % W), gy = g.map(i => i / W | 0), a = Math.min(...gx) - 1, b = Math.max(...gx) + 1, c = Math.min(...gy) - 1, d = Math.max(...gy) + 1, out = new Set(), st = []; if (a < 0 || c < 0 || b >= W || d >= H) continue; const see = (x, y) => { const i = y * W + x; if (x >= a && x <= b && y >= c && y <= d && !own.has(i) && !out.has(i)) { out.add(i); st.push([x, y]); } }; see(a, c); while (st.length) { const [x, y] = st.pop(); see(x + 1, y); see(x - 1, y); see(x, y + 1); see(x, y - 1); }
      const inner = []; for (let y = c + 1; y < d; y++) for (let x = a + 1; x < b; x++) { const i = y * W + x; if (!own.has(i) && !out.has(i)) inner.push(i); } if (inner.length && inner.length <= g.length && inner.every(i => (kind[i] === K.floor || kind[i] === K.solid) && !tree[i] && beh[i] !== 2 && (beh[i] < 0x60 || beh[i] > 0x6f))) for (const i of inner) { if (set.has(i) && !empty.has(i)) { const r = find(i); if (groups.has(r)) { if (groups.get(r) === g) continue; const o = groups.get(r); if (!o.every(k => inner.includes(k))) continue; groups.delete(r); g.push(...o); continue; } continue; } empty.delete(i); kind[i] = K.solid; g.push(i); seen[i] = 1; } }
    // a scrap held on three sides by something bigger is a part of it
    for (const [r, g] of groups) if (g.length < 3) { const n = new Map(); let sides = 0; for (const i of g) for (const j of [i - 1, i + 1, i - W, i + W]) if (!g.includes(j)) { sides++; if (set.has(j) && !empty.has(j)) { const k = find(j); n.set(k, (n.get(k) || 0) + 1); } } for (const [k, c] of n) if (c >= sides * .7 && groups.get(k).length > 5) { groups.get(k).push(...g); groups.delete(r); par.set(r, k); break; } }
    for (const g of groups.values()) { let n = 0; for (const i of g) n += ink.get(i) ?? 256; g.ink = n / g.length / 256; }
    for (const i of empty) { kind[i] = K.floor; if (hard[i]) { hard[i] = 0; } }
    return [...groups.values()];
  };
  const comps = [], owner = new Int32Array(N).fill(-1);
  // a boulder in the sea or on a beach, two squares by two, drawn with the pictures of a cliff
  { const free = i => (kind[i] === K.floor || kind[i] === K.wet) && !tree[i] && (!hard[i] || beh[i] >= 0x10 && beh[i] <= 0x1b); for (let y = 1; y < H - 3; y++) for (let x = 1; x < W - 3; x++) { const i = y * W + x, q = [i, i + 1, i + W, i + W + 1]; if (!q.every(j => kind[j] === K.cliff && hard[j])) continue; let ok = 1; for (let k = -1; k < 3 && ok; k++) for (const j of [i - W + k, i + 2 * W + k, i + k * W - 1, i + k * W + 2]) if (!free(j)) ok = 0; if (ok) for (const j of q) { kind[j] = K.solid; stone[j] = 1; } } }
  const take = cells => { const xs = cells.map(i => i % W), ys = cells.map(i => i / W | 0), c = { cells, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; for (const i of cells) owner[i] = comps.length; comps.push(c); return c; };
  if (ROUND[T.ts[0]]) for (let i = 0; i < N; i++) if (id[i] === ROUND[T.ts[0]] && kind[i] === K.solid) { const cells = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = i % W + dx, y = (i / W | 0) + dy, j = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && (kind[j] === K.solid || C.sets.base.has(id[j]) || dy === -2 && over[j] || kind[j] === K.cliff && !C.look(id[j]).listed && C.look(id[j]).other > 3)) { cells.push(j); seen[j] = 1; kind[j] = K.solid; } } take(cells).round = true; }
  for (let s = 0; s < N; s++) if (kind[s] === K.solid && !seen[s]) {
    const st = [s], cells = []; seen[s] = 1;
    while (st.length) { const i = st.pop(), x = i % W; cells.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && kind[j] === K.solid && !seen[j]) { seen[j] = 1; st.push(j); } }
    for (const part of pieces(cells)) {
    // a thin line of squares is a fence or a low wall
    if (part.length > 2) { const p = new Set(part), n = new Map(); for (const i of part) n.set(id[i], (n.get(id[i]) || 0) + 1); if (!part.some(i => p.has(i + 1) && p.has(i + W) && p.has(i + W + 1)) && part.filter(i => hard[i]).length > part.length * .8 && [...n.values()].filter(c => c > 1).reduce((a, b) => a + b, 0) >= (part.length < 6 ? 0 : part.length * .7) && !part.some(i => rocky[i] || C.sets.massif.has(id[i]))) { const xs = part.map(i => i % W), ys = part.map(i => i / W | 0); if (Math.max(...xs) - Math.min(...xs) > 2 || Math.max(...ys) - Math.min(...ys) > 3 || part.length < 6 && part.length < (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1)) { for (const i of part) kind[i] = K.fence; continue; } } }
    take(part).ink = part.ink;
    }
  }
  for (const c of comps) {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1, set = new Set(c.cells);
    // doorways are walkable but belong to the wall around them
    if (cw >= 3) for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0 + 1; x < c.x1; x++) { const i = y * W + x; if (!set.has(i) && kind[i] === K.floor && !tree[i] && set.has(i - 1) && set.has(i + 1)) { set.add(i); c.cells.push(i); owner[i] = owner[i - 1]; } }
    const cols = new Map(); for (const i of c.cells) cols.set(i % W, Math.max(cols.get(i % W) ?? 0, i / W | 0)); c.foot = cols;
    // how many rows of plain wall stand in front, going by what the character can walk behind
    const fronts = [...cols].map(([x, y]) => { let n = 0; while (y >= c.y0 && set.has(y * W + x) && !over[y * W + x]) { n++; y--; } return y >= c.y0 && set.has(y * W + x) ? n : 0; }).filter(n => n).sort((a, b) => a - b); c.front = fronts.length * 2 >= cols.size ? fronts[fronts.length >> 1] : 0;
    const solid = c.cells.filter(i => hard[i]).length, full = c.cells.length / (cw * ch);
    c.pool = c.cells.some(i => POOL[T.ts[1]]?.includes(id[i]));
    c.type = c.cells.every(i => stone[i]) ? 'thing' : c.cells.some(i => C.sets.massif.has(id[i]) || rocky[i]) ? c.cells.length === 4 && cw === 2 || c.cells.length === 1 && (c.ink < .9 || [1, -1, W, -W].every(d => kind[c.cells[0] + d] === K.floor)) ? 'thing' : 'mass' : !solid && cw >= 3 && ch >= 2 && full > .8 ? 'canopy' : c.round ? 'round' : cw >= 3 && ch >= 3 && ch <= 13 && cw <= 26 && full > .55 && solid >= cw && !(cw < 5 && ch < 5 && c.ink < .78) ? 'house' : cw === 2 && ch >= 3 && ch < 7 && c.ink > .82 && solid >= 4 ? 'house' : cw <= 4 && ch <= 5 ? 'thing' : 'mass';
  }

  // --- the land: walkable areas, and cliffs that separate a high one from a low one
  const area = new Int32Array(N).fill(-1); let areas = 0;
  const open = i => (kind[i] === K.floor || kind[i] === K.wet) && !hard[i] && beh[i] !== 0x13, isTop = i => kind[i] === K.cliff && C.look(id[i]).cliff === 't';
  for (let s = 0; s < N; s++) if (area[s] < 0 && (open(s) || isTop(s))) { const t = isTop(s), ok = t ? isTop : open, st = [s]; area[s] = areas; while (st.length) { const i = st.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && area[j] < 0 && ok(j) && (bridge[i] === bridge[j] || (bridge[i] ? elev[j] === 0 || elev[j] === 4 && beh[j] < 0x10 : elev[i] === 0 || elev[i] === 4 && beh[i] < 0x10))) { area[j] = areas; st.push(j); } } areas++; }
  const node = i => area[i] >= 0 ? area[i] : areas + i, par = new Int32Array(areas + N).map((_, i) => i), off = new Int32Array(areas + N);
  const find = i => { let r = i, d = 0; while (par[r] !== r) { d += off[r]; r = par[r]; } let c = i, e = d; while (par[c] !== r && c !== r) { const n = par[c], o = off[c]; par[c] = r; off[c] = e; e -= o; c = n; } return [r, d]; };
  // tie(a, b, d): level(a) = level(b) + d. False when the map says otherwise.
  const tie = (a, b, d) => { const [ra, da] = find(a), [rb, db] = find(b); if (ra === rb) return da === db + d; par[ra] = rb; off[ra] = db + d - da; return true; };
  const DIR = { s: [0, -1], n: [0, 1], w: [1, 0], e: [-1, 0] }, cl = i => kind[i] === K.cliff ? C.look(id[i]).cliff : '', cliffs = [], bends = [], bend = i => C.sets.bend.has(id[i]);
  for (let i = 0; i < N; i++) if (cl(i) && cl(i) !== 't') (bend(i) ? bends : cliffs).push(i);
  const nb = (i, dx, dy) => { const x = i % W + dx, y = (i / W | 0) + dy; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  for (const i of cliffs) { const t = cl(i), s = t === 's' || t === 'n' ? [1, 0] : [0, 1], j = nb(i, ...s); if (j >= 0 && cl(j) === t && !bend(j)) tie(node(i), node(j), 0); }
  for (const i of cliffs) { const [dx, dy] = DIR[cl(i)], j = nb(i, dx, dy); if (j < 0) continue; if (bend(i) || bend(j)) continue; if (cl(j) === cl(i)) tie(node(j), node(i), 1); else if (cl(j)) tie(node(j), node(i), 0); }
  for (const i of cliffs) { const [dx, dy] = DIR[cl(i)], j = nb(i, dx, dy); if (j >= 0 && open(j)) tie(node(i), node(j), 0); }
  const bad = new Map(), good = new Map(), vote = (i, ok) => { const m = ok ? good : bad, r = i; m.set(r, 1); };
  // longest agreements first: count how often each pair of areas meets across a cliff
  const pairs = new Map(); for (const i of cliffs) { const [dx, dy] = DIR[cl(i)], j = nb(i, -dx, -dy); if (j < 0 || !open(j)) continue; const k = find(node(i))[0] + ',' + find(node(j))[0]; (pairs.get(k) ?? pairs.set(k, []).get(k)).push([i, j]); }
  for (const list of [...pairs.values()].sort((a, b) => b.length - a.length)) for (const [i, j] of list) vote(i, tie(node(i), node(j), 1));
  // terraces: a face that comes down on the rocky top of the next step
  if (STEPS[T.ts[1]]) { const steps = new Map(); for (const i of cliffs) { const [dx, dy] = DIR[cl(i)], j = nb(i, -dx, -dy); if (j < 0 || !isTop(j)) continue; const k = find(node(i))[0] + ',' + find(node(j))[0]; (steps.get(k) ?? steps.set(k, []).get(k)).push([i, j]); }
    for (const list of [...steps.values()].sort((a, b) => b.length - a.length)) if (list.length > 2) for (const [i, j] of list) tie(node(i), node(j), 1); }
  // weaker clues, used only where cliffs said nothing: stairs climb one level, and land on both sides of a bush, fence or tree is level
  for (let x = 0; x < W; x++) for (let y = 1; y < H - 1; y++) if (kind[y * W + x] === K.stairs) { let e = y; while (e + 1 < H - 1 && kind[(e + 1) * W + x] === K.stairs) e++; const a = (y - 1) * W + x, z = (e + 1) * W + x; if (open(a) && open(z)) { let n = 1; const great = STEPS[T.ts[1]]?.includes(id[y * W + x]), seen = []; for (const d of great ? [-4, -3, -2, 2, 3, 4] : [-1, 1]) { let k = 0; for (let r = y; r <= e; r++) if (cl(r * W + x + d) === 's') k++; n = Math.max(n, k); seen.push(k); } if (great) n = Math.max(1, seen.sort((a, b) => a - b)[3]); tie(node(a), node(z), n); } y = e; }
  const soft = i => hard[i] && kind[i] !== K.cliff && kind[i] !== K.stairs || (kind[i] === K.solid); for (const far of [0, 1]) for (let i = 0; i < N; i++) if (soft(i)) for (const j of [i + 1, i + W, i - 1, i - W]) if (j >= 0 && j < N && (far ? soft(j) : open(j))) tie(node(i), node(j), 0);
  const ridge = new Uint8Array(N); for (const i of bad.keys()) ridge[i] = 1;
  for (let pass = 0; pass < 2; pass++) for (const i of cliffs) if (!ridge[i] && !good.has(i)) { const t = cl(i), s = t === 's' || t === 'n' ? [1, 0] : [0, 1]; for (const k of [-1, 1]) { const j = nb(i, s[0] * k, s[1] * k); if (j >= 0 && ridge[j] && !good.has(i)) ridge[i] = 1; } }
  // the biggest walkable area is the zero level
  const size = new Int32Array(areas); for (let i = 0; i < N; i++) if (open(i)) size[area[i]]++;
  let big = 0; for (let a = 1; a < areas; a++) if (size[a] > size[big]) big = a; const [root, zero] = find(big);
  const h = new Float32Array(N).fill(NaN); for (let i = 0; i < N; i++) { const [r, d] = find(node(i)); if (r === root) h[i] = Math.max(STEPS[T.ts[1]] ? -8 : -3, Math.min(9, d - zero)); }
  // a corner belongs to the wall it joins
  for (const i of bends) { let top = NaN, low = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = nb(i, dx, dy); if (j < 0 || !cl(j) || cl(j) === 't') continue; if (ridge[j]) low++; else if (!bend(j) && !(top >= h[j])) top = h[j]; } h[i] = top; if (low && isNaN(top)) ridge[i] = 1; }
  // the sea is level: water that hangs together has one height, whatever the shores around it suggest
  { const sea = i => beh[i] >= 0x10 && beh[i] <= 0x1b && beh[i] !== 0x13 && (kind[i] === K.floor || kind[i] === K.wet) || kind[i] === K.wet, got = new Uint8Array(N); for (let s = 0; s < N; s++) if (!got[s] && sea(s)) { const l = [s], n = new Map(); got[s] = 1; for (let k = 0; k < l.length; k++) { const i = l[k], x = i % W; if (!isNaN(h[i]) && !ridge[i]) n.set(h[i], (n.get(h[i]) || 0) + 1); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !got[j] && (sea(j) || beh[j] >= 0x44 && beh[j] <= 0x53 && kind[j] === K.floor && !hard[j])) { got[j] = 1; l.push(j); } } if (n.size < 2) continue;   /* whirlpools and currents are sea too */ 
      // each height is tried against the shore: open land should lie level with the water, and the foot of a cliff in it
      const edge = [], own = new Set(l); for (const i of l) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && !own.has(j) && !isNaN(h[j]) && !ridge[j]) { if (cl(j)) edge.push([h[j], 1]); else if (open(j) && !bridge[j]) edge.push([h[j], 0]); }
      const price = v => { let c = 0; for (const [q, rock] of edge) { const d = q - (rock ? 1 : 0) - v; c += d < -.1 ? 3 : d > .1 ? (rock ? .12 : .25) * d : 0; } return c; };
      const best = [...n.keys()].map(v => [price(v), v]).sort((a, b) => a[0] - b[0] || (edge.length ? a[1] - b[1] : n.get(b[1]) - n.get(a[1])))[0][1]; for (const i of l) h[i] = best;
      // so do the rocks and the flat islands that stand in it: everything the water closes in, when no cliff or stair says it is higher
      const done = new Set(); for (const i of l) for (const s of [i - 1, i + 1, i - W, i + W]) { if (s < 0 || s >= N || own.has(s) || done.has(s)) continue; const r = [s]; done.add(s); let high = false; for (let k = 0; k < r.length; k++) { const c = r[k], x = c % W, y = c / W | 0; if (kind[c] === K.cliff || kind[c] === K.stairs || bridge[c] || !x || !y || x === W - 1 || y === H - 1) high = true; for (const q of [c - 1, c + 1, c - W, c + W]) if (q >= 0 && q < N && !own.has(q) && !done.has(q)) { done.add(q); r.push(q); } } if (!high && r.length < 600) for (const q of r) h[q] = best; } } }
  // everything else takes the height of the land around it, the ground in front of it first
  // a cliff that goes on in one line on both sides of a flight of steps is one cliff: it stands a level below what lies behind it, all along
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const s = i => kind[i] === K.cliff && cl(i) === 's' && !ridge[i]; if (!s(y * W + x)) continue; let e = x, gap = 0; while (e < W && (s(y * W + e) || kind[y * W + e] === K.stairs)) { if (!s(y * W + e)) gap++; e++; } const run = []; for (let X = x; X < e; X++) if (s(y * W + X)) run.push(y * W + X); x = e; if (!gap) continue; const lo = Math.min(...run.map(i => h[i])), up = run.filter(i => h[i] > lo); if (up.length && up.every(i => h[i] === lo + 1 && h[i - W] === h[i]) && run.every(i => h[i - W] === lo + 1)) for (const i of up) h[i] = lo; }
  for (let i = 0; i < N; i++) if (ridge[i]) h[i] = NaN;
  let q = []; for (let i = 0; i < N; i++) if (!isNaN(h[i])) q.push(i);
  const fill = new Uint8Array(N); while (q.length) { const n = []; for (const i of q) { const x = i % W; for (const j of [i - W, x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i + W]) if (j >= 0 && j < N && isNaN(h[j])) { h[j] = h[i]; fill[j] = 1; n.push(j); } } q = n; }
  if (isNaN(h[0])) h.fill(0);
  const behind = new Uint8Array(N); for (const [t, step, lim] of [['s', 1, W], ['w', W, H], ['e', W, H]]) for (const i of cliffs) if (cl(i) === t && !ridge[i]) for (let n = 1; n <= 4; n++) { const j = i + step * n; if (j >= N || (step === 1 && (j / W | 0) !== (i / W | 0))) break; if (cl(j)) { if (n > 1 && cl(j) === t && !ridge[j] && Math.abs(h[j] - h[i]) < .1) for (let k = 1; k < n; k++) { const q = i + step * k; h[q] = h[i]; behind[q] = t.charCodeAt(0); } break; } if (kind[j] === K.stairs || (!hard[j] && !tree[j])) break; }
  // a single stone, bush or post lies on the land around it
  for (let i = W; i < N - W; i++) if (hard[i] && (kind[i] === K.rock || kind[i] === K.bush || kind[i] === K.fence)) { const L = [i - 1, i + 1, i - W, i + W].filter(j => kind[j] !== K.cliff).map(j => h[j]), v = L.find(q => L.filter(p => p === q).length > 2 || L.length > 1 && L.every(p => p === q)); if (v !== undefined && !L.includes(h[i])) h[i] = v; }
  // woods nobody can enter take no height of their own: where they would stand higher than the land next to them and no cliff is drawn there, they come down to it
  for (let pass = 0; pass < 3; pass++) { const got = new Uint8Array(N), wood = i => (kind[i] === K.floor || kind[i] === K.fence || kind[i] === K.bush || kind[i] === K.hedge) && !bridge[i] && !ridge[i] && !(beh[i] >= 0x10 && beh[i] <= 0x1b) && kind[i] !== K.wet; let any = false;
    for (let s = 0; s < N; s++) if (!got[s] && wood(s) && hard[s]) { const l = [s]; got[s] = 1; let free = 0, step = 0, rock = 0, low = 99; for (let k = 0; k < l.length; k++) { const i = l[k], x = i % W; if (!hard[i]) free++; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) { if (j < 0 || j >= N) continue; const d = h[i] - h[j]; if (wood(j) && Math.abs(d) < .1) { if (!got[j]) { got[j] = 1; l.push(j); } } else if (wood(j) && d > .5) { step++; low = Math.min(low, h[j]); } else if (kind[j] === K.cliff && cl(j) !== 't' && !ridge[j] && h[j] >= h[i] - .1) rock++; } }
      if (step > 1 && step > rock && free < 4 + Math.min(8, l.length * .01) && low < 99) { for (const i of l) h[i] = low; any = true; } } if (!any) break; }
  for (const c of comps) if (c.type !== 'mass') { const c0 = [...c.foot].map(([x, y]) => h[Math.min(H - 1, y + 1) * W + x]).sort((a, b) => a - b), v = c0[c0.length >> 1]; for (const i of c.cells) if (!behind[i]) h[i] = v; c.h = v; }

  // stairs become ramps: height at the south and north edge of the block
  const great = STEPS[T.ts[1]] ? flights(i => w.compose(T, id[i], [0, 1]), W, H, i => kind[i] === K.stairs && STEPS[T.ts[1]].includes(id[i]), T.rgb) : [];
  const ramp = new Map(); for (let x = 0; x < W; x++) for (let y = 1; y < H - 1; y++) if (kind[y * W + x] === K.stairs) { let e = y; while (e + 1 < H - 1 && kind[(e + 1) * W + x] === K.stairs) e++; const a = h[(y - 1) * W + x], z = h[(e + 1) * W + x], n = e - y + 1; for (let k = 0; k < n; k++) { const i = (y + k) * W + x; ramp.set(i, [a + (z - a) * k / n, a + (z - a) * (k + 1) / n]); h[i] = Math.min(a, z); } y = e; }
  const rock = new Uint8Array(N); for (const c of comps) if (c.type === 'mass' && c.cells.some(i => C.sets.massif.has(id[i]) || rocky[i] || C.look(id[i]).cliff)) for (const i of c.cells) rock[i] = 1;
  // the great stairway goes down in flights, with level landings between them, and its rails stand on it
  for (const g of great) { g.top = h[(g.y0 - 1) * W + g.x0 + 1]; g.foot = h[Math.min(H - 1, g.y1 + 1) * W + g.x0 + 1]; const d = g.top - g.foot; g.rails = new Set(); for (let y = g.y0; y <= Math.min(H - 1, g.y1 + 1); y++) { for (let x = g.x0; x <= g.x1 && y <= g.y1; x++) { const r = (y - g.y0) * 16, a = g.foot + d * g.slope(r), z = g.foot + d * g.slope(r + 16); ramp.set(y * W + x, [a, z]); h[y * W + x] = Math.min(a, z); } for (const x of [g.x0 - 1, g.x1 + 1]) { const i = y * W + x; if (!hard[i]) continue; g.rails.add(i); } } g.beasts = id[g.y1 * W + g.x0 - 1] === 736 ? (g.y1 - g.y0) * 16 - 11 : 0; for (const i of g.rails) h[i] = g.foot + d * g.slope(((i / W | 0) - g.y0) * 16 + 16); }
  return { great, rock, bridge, elev, paved, W, H, id, hard, over, beh, kind, tree, trees, species, base, comps, owner, h, ridge, ramp, T, behind, cliff: cl, stone, indoor: false };
}
export function groundAt(m, x, y, e) {
  const X = Math.max(0, Math.min(m.W - 1, Math.floor(x))), Y = Math.max(0, Math.min(m.H - 1, Math.floor(y))), i = Y * m.W + X, r = m.ramp.get(i);
  const d = m.decks?.get(i); if (d && e && e < 4) return d.low - (d.wet ? .2 : 0);   // who passes below a bridge
  const b = m.slope?.get(i); if (b) { const p = Math.max(0, Math.min(1, x - X)), q = Math.max(0, Math.min(1, y - Y)); return (b[0] * (1 - p) + b[1] * p) * (1 - q) + (b[3] * (1 - p) + b[2] * p) * q; }
  return r ? r[0] + (r[1] - r[0]) * (y - Y) : m.h[i] - (m.beh[i] >= 0x10 && m.beh[i] <= 0x1b ? .2 : 0);
}

// Water that hangs together is level: a rock or a strip of shore in it does not lift it. Only the game's own waterfalls part one body from the next.
function still(m) { const { W, H, h, beh, kind, bridge } = m, N = W * H, got = new Uint8Array(N), sea = i => (beh[i] >= 0x10 && beh[i] <= 0x1b && beh[i] !== 0x13 || kind[i] === K.wet) && !bridge[i]; for (let s = 0; s < N; s++) { if (got[s] || !sea(s)) continue; const l = [s], n = new Map(); got[s] = 1; for (let k = 0; k < l.length; k++) { const i = l[k], x = i % W; n.set(h[i], (n.get(h[i]) || 0) + 1); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !got[j] && sea(j)) { got[j] = 1; l.push(j); } } if (n.size < 2) continue; const v = [...n].sort((a, b) => b[1] - a[1])[0]; if (v[1] > l.length * .6) for (const i of l) h[i] = v[0]; } }
// waterfalls inside caves: the part above a fall stands higher than the part below it, and the fall goes down in steps of water
function falls(w, m, T) {
  const { W, H, h, id, beh, kind, hard, ramp } = m, N = W * H, P = 17, FALL = 0x13, memo = new Map();
  const mean = b => { if (!memo.has(b)) { const p = w.compose(T, b, T.step === 24 ? [0, 1, 2] : [0, 1]), c = [0, 0, 0]; for (let i = 0; i < 256; i++) { const v = T.rgb[p[i]] ?? 0; c[0] += (v & 31) / 256; c[1] += (v >> 5 & 31) / 256; c[2] += (v >> 10 & 31) / 256; } memo.set(b, c); } return memo.get(b); };
  const sea = i => beh[i] >= 0x10 && beh[i] <= 0x1b, inn = i => { const x = i % W, y = i / W | 0; return x >= P && y >= P && x < W - P - 1 && y < H - P; }, near4 = [1, -1, W, -W];
  // water that carries one along is water too
  for (let i = 0; i < N; i++) if (beh[i] >= 0x50 && beh[i] <= 0x53) { const c = mean(id[i]); if (c[2] > c[0] + 6) beh[i] = 0x12; }
  // the foam at the foot of a fall is water, and so are the dark deep places in the middle of it
  for (let i = W; i < N - W; i++) if (beh[i - W] === FALL && !sea(i) && (hard[i] ? mean(id[i]).reduce((a, b) => a + b) > 68 : sea(i + W) && beh[i + W] !== FALL)) beh[i] = 0x12;
  const share = (a, b) => { const k = a * 1024 + b; if (!memo.has('s' + k)) { const e = mean(b), p = w.compose(T, a, T.step === 24 ? [0, 1, 2] : [0, 1]); let n = 0; for (let i = 0; i < 256; i++) { const v = T.rgb[p[i]] ?? 0; if (Math.abs((v & 31) - e[0]) + Math.abs((v >> 5 & 31) - e[1]) + Math.abs((v >> 10 & 31) - e[2]) < 9) n++; } memo.set('s' + k, n / 256); } return memo.get('s' + k); };
  const like = (i, d) => { if (!sea(i + d) || beh[i + d] === FALL) return false; const c = mean(id[i]), e = mean(id[i + d]); if (e[2] < e[0] + 7) return false; if (kind[i] === K.floor && c[2] > c[0] + 11 && Math.abs(c[0] / c[2] - e[0] / e[2]) < .1 && Math.abs(c[1] / c[2] - e[1] / e[2]) < .1) return true; return hard[i] && share(id[i], id[i + d]) > .5; };
  for (let n = 0, more = 1; more && n < 12; n++) { more = 0; for (let i = W; i < N - W; i++) if (!sea(i) && !ramp.has(i) && kind[i] !== K.stairs && near4.some(d => like(i, d))) { beh[i] = 0x12; kind[i] = K.floor; more = 1; } }

  if (!beh.includes(FALL)) return;
  // the parts of the cave one can go about in without using a fall
  const go = i => inn(i) && beh[i] !== FALL && (!hard[i] || sea(i) || kind[i] === K.stairs || ramp.has(i)), part = new Int32Array(N), size = [0], list = [[]];
  for (let s = 0; s < N; s++) { if (part[s] || !go(s)) continue; const n = size.length, l = [s]; part[s] = n; for (let q = 0; q < l.length; q++) for (const d of near4) { const j = l[q] + d; if (!part[j] && go(j)) { part[j] = n; l.push(j); } } size.push(l.length); list.push(l); }
  const all = [], got = new Uint8Array(N); for (let s = 0; s < N; s++) { if (got[s] || !inn(s) || beh[s] !== FALL) continue; const l = [s]; got[s] = 1; for (let q = 0; q < l.length; q++) for (const d of near4) { const j = l[q] + d; if (!got[j] && inn(j) && beh[j] === FALL) { got[j] = 1; l.push(j); } }
    const f = { l, y0: 1e9, y1: 0, up: 0, dn: 0, hu: 0, hd: 0 }; for (const i of l) { const y = i / W | 0; f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y); } for (const i of l) { if (part[i - W]) { f.up = part[i - W]; f.hu = h[i - W]; } if (part[i + W]) { f.dn = part[i + W]; f.hd = h[i + W]; } } f.rows = f.y1 - f.y0 + 1; f.rise = Math.min(5, Math.max(1, f.rows * .62)); if (f.up || f.dn) all.push(f); }
  // the largest part stays where it is, and the others are moved up or down to fit
  const off = new Map(), order = [...new Set(all.flatMap(f => [f.up, f.dn]))].filter(n => n).sort((a, b) => size[b] - size[a]);
  for (const s of order) { if (off.has(s)) continue; off.set(s, 0); for (let more = 1; more;) { more = 0; for (const f of all) { if (!f.up || !f.dn || f.up === f.dn) continue; if (off.has(f.dn) && !off.has(f.up)) { off.set(f.up, f.hd + off.get(f.dn) + f.rise - f.hu); more = 1; } else if (off.has(f.up) && !off.has(f.dn)) { off.set(f.dn, f.hu + off.get(f.up) - f.rise - f.hd); more = 1; } } } }
  // a part with only ladders leading to it goes along with the part closest to it
  { const owner = new Int32Array(N), Q = []; for (const n of off.keys()) for (const i of list[n]) { owner[i] = n; Q.push(i); } for (let q = 0; q < Q.length; q++) for (const d of near4) { const j = Q[q] + d; if (j < 0 || j >= N || owner[j] || beh[j] === FALL) continue; const n = owner[Q[q]], p = part[j]; if (p && !off.has(p)) { off.set(p, off.get(n)); for (const i of list[p]) { owner[i] = n; Q.push(i); } } else { owner[j] = n; Q.push(j); } } }
  const lift = new Float32Array(N).fill(NaN), put = (i, v) => { if (!(lift[i] >= v)) lift[i] = v; };
  for (const [n, v] of off) for (const i of list[n]) lift[i] = v;
  // the walls go along with the highest ground close to them
  const wall = i => i >= 0 && i < N && !part[i] && beh[i] !== FALL; for (const [n, v] of off) if (v) for (const i of list[n]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const j = i + b * W + a; if (wall(j)) put(j, v); }
  for (let i = 0; i < N; i++) if (lift[i]) { h[i] += lift[i]; const r = ramp.get(i); if (r) ramp.set(i, [r[0] + lift[i], r[1] + lift[i]]); }
  for (const f of all) { const lo = f.dn ? f.hd + off.get(f.dn) : f.hu + off.get(f.up) - f.rise, hi = f.up ? f.hu + off.get(f.up) : lo + f.rise, step = Math.max(1, Math.ceil(f.rows / 7)); for (const i of f.l) { const r = (i / W | 0) - f.y0, n = Math.floor(r / step) + (f.up ? 1 : 0), t = Math.ceil(f.rows / step) + (f.up ? 0 : 1); h[i] = Math.max(lo, hi - (hi - lo) * n / Math.max(1, t)); } for (const i of f.l) for (let b = -1; b <= 1; b++) for (let a = -2; a <= 2; a++) { const j = i + b * W + a; if (wall(j)) h[j] = Math.max(h[j], h[i]); } }
}
// the game keeps a level for every square, and two levels side by side cannot be crossed: in a cave drawn flat the higher level is lifted, so that its edge can be seen
function storeys(m) {
  const { W, H, h, beh, kind, hard, ramp, elev } = m, N = W * H, P = 17, near4 = [1, -1, W, -W], stair = i => kind[i] === K.stairs, sea = i => beh[i] >= 0x10 && beh[i] <= 0x1b, inn = i => { const x = i % W, y = i / W | 0; return x >= P && y >= P && x < W - P - 1 && y < H - P; };
  const go = i => inn(i) && !stair(i) && (!hard[i] || sea(i)), free = e => e === 0 || e === 15, pass = (i, j) => elev[i] === elev[j] || free(elev[i]) || free(elev[j]) || sea(i) || sea(j), part = new Int32Array(N), list = [[]];
  for (let s = 0; s < N; s++) { if (part[s] || !go(s)) continue; const n = list.length, l = [s]; part[s] = n; for (let q = 0; q < l.length; q++) for (const d of near4) { const j = l[q] + d; if (!part[j] && go(j) && pass(l[q], j)) { part[j] = n; l.push(j); } } list.push(l); }
  const level = list.map(l => { const c = {}; for (const i of l) if (!free(elev[i]) && !sea(i)) c[elev[i]] = (c[elev[i]] || 0) + 1; return +(Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1); });
  // what joins the parts: a flight of stairs, or an edge that cannot be crossed
  const ties = [], runs = [], sides = []; for (let x = P; x < W - P - 1; x++) for (let y = P; y < H - P; y++) { const i = y * W + x; if (!stair(i) || stair(i - W)) continue; let e = i; while (stair(e + W)) e += W; const a = i - W, b = e + W; if (part[a] && part[b]) { runs.push([i, e]); if (part[a] !== part[b]) ties.push([part[a], part[b], h[a] - h[b], 0]); } }
  for (let y = P; y < H - P; y++) for (let x = P; x < W - P - 1; x++) { const i = y * W + x; if (stair(i) && !stair(i - 1)) { let e = i; while (stair(e + 1)) e++; const a = i - 1, b = e + 1; if (part[a] && part[b] && part[a] !== part[b] && !part[i - W]) { sides.push([i, e]); ties.push([part[a], part[b], h[a] - h[b], 1]); } } for (const d of [1, W]) { const j = i + d; if (part[i] && part[j] && part[i] !== part[j]) ties.push([part[i], part[j], h[i] - h[j], 2]); } }
  const want = ([a, b, d]) => { const A = level[a], B = level[b]; if (A < 2 || B < 2 || A === B) return d; return A > B ? Math.max(1, d) : Math.min(-1, d); };
  if (!ties.some(t => Math.abs(want(t) - t[2]) > .5)) return;
  const off = new Float64Array(list.length), set = new Uint8Array(list.length), votes = new Map(); for (const t of ties) { const d = want(t) - t[2], k = Math.min(t[0], t[1]) + ',' + Math.max(t[0], t[1]) + ',' + t[3], v = votes.get(k) ?? [t[0], t[1], 0, 0, t[3]]; v[2] += t[0] === v[0] ? d : -d; v[3]++; votes.set(k, v); }
  const V = [...votes.values()].sort((a, b) => a[4] - b[4] || b[3] - a[3]), order = list.map((l, n) => n).slice(1).sort((a, b) => list[b].length - list[a].length);
  for (const s of order) { if (set[s]) continue; set[s] = 1; for (;;) { const v = V.find(v => set[v[0]] !== set[v[1]] && (v[4] < 2 || v[3] > 1)); if (!v) break; const d = v[2] / v[3]; if (set[v[0]]) { off[v[1]] = off[v[0]] - d; set[v[1]] = 1; } else { off[v[0]] = off[v[1]] + d; set[v[0]] = 1; } } }
  // a wall between two levels ends at the height of the upper one
  const was = h.slice(), brink = m.brink = new Uint8Array(N), far = new Int32Array(N).fill(-1), Q = []; for (let n = 1; n < list.length; n++) if (off[n]) for (const i of list[n]) h[i] += off[n];
  for (let i = 0; i < N; i++) { if (part[i] || stair(i)) continue; let hi = -99, lo = 99, lift = 0, seen = false; for (let r = 1; r < 3 && !seen; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const j = i + b * W + a; if (j < 0 || j >= N || !part[j]) continue; seen = true; if (h[j] > hi) { hi = h[j]; lift = off[part[j]]; } lo = Math.min(lo, h[j]); } if (!seen) continue; if (hi - lo > .7) { h[i] = hi - 1; if (kind[i] === K.solid || kind[i] === K.cliff) brink[i] = 1; } else h[i] = was[i] + lift; far[i] = i; Q.push(i); }
  // deeper in, the rock goes along with the edge nearest to it
  for (let q = 0; q < Q.length; q++) for (const d of near4) { const j = Q[q] + d; if (j < 0 || j >= N || far[j] >= 0 || part[j] || stair(j)) continue; const o = far[j] = far[Q[q]]; h[j] = was[j] + h[o] - was[o]; Q.push(j); }
  for (const [i, e] of runs) { const a = h[i - W], z = h[e + W], n = (e - i) / W + 1; for (let k = 0; k < n; k++) { ramp.set(i + k * W, [a + (z - a) * k / n, a + (z - a) * (k + 1) / n]); h[i + k * W] = Math.min(a, z); } }
  for (const [i, e] of sides) { const a = h[i - 1], z = h[e + 1], n = e - i + 1; for (let k = 0; k < n; k++) { h[i + k] = a + (z - a) * (k + 1) / (n + 1); ramp.delete(i + k); } }
}
