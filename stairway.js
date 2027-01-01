// The great stairway: flights of golden steps with landings between them, a stone rail on both sides, and arches that stand over it.
// Everything is measured from the drawing: its ground layers hold the steps, its top layer the rails, the pillars and the arches.
import { Mass, KIND } from './buildings.js';
import { extrude } from './extrude.js';

const gold = c => (c & 31) > 23 && (c >> 5 & 31) > 20 && (c >> 10 & 31) < 20;
// where it lies and how high each row of its pixels is: [{x0, x1, y0, y1, at}], at(row of pixels from the top) = height above its foot, 0..1
export function flights(art, W, H, step, rgb) {
  const out = [], seen = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = y * W + x; if (seen[s] || !step(s)) continue; let x1 = x, y1 = y; while (x1 + 1 < W && step(s + x1 + 1 - x)) x1++; while (y1 + 1 < H && step((y1 + 1) * W + x)) y1++; for (let b = y; b <= y1; b++) for (let a = x; a <= x1; a++) seen[b * W + a] = 1; if (y1 - y < 3 || x1 - x !== 2) continue;
    const n = (y1 - y + 1) * 16, tread = Array.from({ length: n }, (_, r) => gold(rgb[art((y + (r >> 4)) * W + x + 1)[(r & 15) * 16 + 8]])), runs = []; for (let r = 0; r < n; r++) if (tread[r]) { let e = r; while (e < n && tread[e]) e++; let f = e; while (f < n && !tread[f] && f - e < 4) f++; runs.push([r, e, f > n ? n : f]); r = e; }
    if (runs.length) out.push({ x0: x, x1, y0: y, y1, runs, at: r => 1 - runs.filter(q => q[2] <= r + .5).length / runs.length, slope: r => 1 - runs.reduce((t, q) => t + Math.max(0, Math.min(1, (r - q[0]) / (q[2] - q[0]))), 0) / runs.length }); }
  return out;
}

// g: one of the above with its heights g.top and g.foot; low and high: its drawing, five squares wide, without and with the top layer
export function stairway(g, low, high, whole, rgb, store, put) {
  const w = 80, h = low.length / w, X = g.x0 - 1, Z = g.y0, drop = (g.top - g.foot) * 16, out = (P, uv, s) => put(P.map(p => [X + p[0] / 16, g.foot + p[1] / 16, Z + p[2] / 16]), uv, s), L = new Mass(low, w, h, store, out), T = new Mass(high, w, h, store, out); if (!L.q || !T.q) return;
  const Y = r => g.at(r) * drop, S = r => g.slope(r) * drop, n = (g.y1 - g.y0 + 1) * 16;
  // steps and landings
  let r = 0; const flat = (a, b) => { if (b > a) L.from([[16, Y(a), a], [64, Y(a), a], [64, Y(a), b], [16, Y(a), b]], [[16, a], [64, a], [64, b], [16, b]], 1.03); };
  for (const [a, e, f] of g.runs) { flat(r, a); L.from([[16, Y(a), a], [64, Y(a), a], [64, Y(a), f], [16, Y(a), f]], [[16, a], [64, a], [64, e], [16, e]], 1.05); L.from([[16, Y(a), f], [64, Y(a), f], [64, Y(f), f], [16, Y(f), f]], [[16, e], [64, e], [64, f], [16, f]], 1); r = f; } flat(r, n);
  // what stands on the rail: pillars, found by their dark grilles, and the two beasts at the foot
  const at = (x, y) => high[y * w + x] ? rgb[high[y * w + x]] : -1, dark = c => c >= 0 && (c & 31) + (c >> 5 & 31) + (c >> 10 & 31) < 34, grille = []; for (let y = 8; y < h - 6; y++) { let k = 0; for (let x = 4; x < 14; x++) if (dark(at(x, y))) k++; if (k > 7) grille.push(y); }
  const pillars = []; for (const y of grille) if (!pillars.length || y > pillars[pillars.length - 1][1] + 24) pillars.push([y, y]); else pillars[pillars.length - 1][1] = y;
  const RAIL = 8; let end = n; while (end < h && at(1, end) >= 0) end++; let foot = h; while (foot > 0 && !whole[(foot - 1) * w + 2]) foot--; const beasts = g.beasts, last = beasts ? beasts + 26 : Math.min(h, end), clear = pillars.length ? pillars[0][1] + 6 : 8;
  const R = z => beasts && z > beasts - 1 ? RAIL : S(Math.min(n, z)) + RAIL, cuts = new Set([0, last]); for (const [a, , f] of g.runs) { cuts.add(a); cuts.add(f); } for (const p of pillars) cuts.add(p[0]); if (beasts) { cuts.add(beasts - 3); cuts.add(beasts); } const C = [...cuts].filter(c => c >= 0 && c <= last).sort((a, b) => a - b);
  const strip = [clear + 1, clear + 3];
  for (const [a, b] of [[0, 16], [64, 80]]) { const mid = (a + b) / 2, inner = a ? a : b;
    for (let i = 0; i + 1 < C.length; i++) { const p = C[i], q = C[i + 1], yp = R(p), yq = R(q - .01); T.from([[a, yp, p], [b, yp, p], [b, yq, q], [a, yq, q]], [[a, strip[0]], [b, strip[0]], [b, strip[1]], [a, strip[1]]], 1.04);
      for (const [x, u, s] of [[a, a + 14.5, .74], [b, a + 14.5, .84]]) { const f = x === a ? [[x, yp, p], [x, yq, q], [x, -20, q], [x, -20, p]] : [[x, yq, q], [x, yp, p], [x, -20, p], [x, -20, q]]; T.from(f, [[u, strip[0]], [u + .5, strip[0]], [u + .5, strip[1]], [u, strip[1]]], s); } }
    T.from([[a, R(0), 0], [b, R(0), 0], [b, -20, 0], [a, -20, 0]].map((p, i, l) => l[[1, 0, 3, 2][i]]), [[a + 14.5, strip[0]], [a + 15, strip[0]], [a + 15, strip[1]], [a + 14.5, strip[1]]], .66); const fq = beasts ? L : T; if (beasts) { const W2 = new Mass(whole, w, h, store, out); if (W2.q) W2.from([[a, RAIL, last], [b, RAIL, last], [b, 0, last], [a, 0, last]], [[a + .5, last - 8], [b - .5, last - 8], [b - .5, last], [a + .5, last]], 1); } else fq.from([[a, R(last), last], [b, R(last), last], [b, -20, last], [a, -20, last]], [[a + 2, strip[0]], [b - 2, strip[0]], [b - 2, strip[1]], [a + 2, strip[1]]], .9);
    for (const [y0] of pillars) { const x0 = a ? a : a + 3, x1 = a ? b - 3 : b, zf = y0 + 16.5, by = R(zf) - 1, top = by + 23, zb = zf - 10, tex = T, col = a ? x0 + 1 : x1 - 1.5, rows = [zf - 22.5, zf];
      const yt = zf - 22.5; T.from([[x0, top, zf], [x1, top, zf], [x1, by, zf], [x0, by, zf]], [[x0, rows[0]], [x1, rows[0]], [x1, rows[1]], [x0, rows[1]]], 1); T.from([[x0, top, zb], [x1, top, zb], [x1, top, zf], [x0, top, zf]], [[x0, yt - 9], [x1, yt - 9], [x1, yt], [x0, yt]], 1.05);
      T.from([[x1, top, zb], [x0, top, zb], [x0, by - 8, zb], [x1, by - 8, zb]], [[x0, rows[0]], [x1, rows[0]], [x1, rows[1]], [x0, rows[1]]], .72); T.from([[x1, top, zf], [x1, top, zb], [x1, by - 8, zb], [x1, by - 8, zf]], [[x0 + 1, rows[0]], [x1 - 1, rows[0]], [x1 - 1, rows[1]], [x0 + 1, rows[1]]], .86); T.from([[x0, top, zb], [x0, top, zf], [x0, by - 8, zf], [x0, by - 8, zb]], [[x0 + 1, rows[0]], [x1 - 1, rows[0]], [x1 - 1, rows[1]], [x0 + 1, rows[1]]], .78); } }
  // the arches: cut out of the top layer and given depth; they rest on the pillars
  for (const [y0] of pillars) { const t = y0 - 24, aw = 60, ah = 19, pic = new Uint8Array(aw * ah); for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) { const sx = x + 10, sy = t + y; if (sy < 0) continue; const e = Math.min(x, aw - 1 - x), c = at(sx, sy); if (c < 0) continue; const grey = Math.abs((c & 31) - (c >> 5 & 31)) < 3; if (e < 6 ? grey && y > 5 && y < 18 || dark(c) && y > 8 && y < 18 && e > 0 : e < 10 ? grey || dark(c) : 1) pic[y * aw + x] = high[sy * w + sx]; }
    const q = store(pic, aw, ah); if (!q) continue; const zf = y0 + 15, by = R(zf) + 20, lift = by - 3; const list = extrude.bind(null, g.atlas, g.size, [q.x, q.y, q.x + aw, q.y + ah], aw, ah, 8); list((P, uv, s) => out(P.map(p => [p[0] + 10, p[1] + lift, p[2] + zf]), uv, s)); }
  // the beasts
  if (beasts) for (const a of [0, 64]) { const own = new Mass(whole, w, h, store, out); if (own.q) KIND.statue(own, { rect: [a, beasts, a + 16, beasts + 19], paper: [[a + 2, beasts - 3, 11, 3]], z: beasts + 17, y: RAIL, deep: 7, round: .95, seated: true, both: true, plain: [a + 8, beasts + 12] }); }
}
