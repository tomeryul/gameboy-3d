// Buildings that were taken apart by hand, one design at a time. The game draws a building as it is seen from above and in front:
// a point at height y and depth z is drawn in row z - y. So every face that the drawing shows takes its very own pixels (`seen`),
// and only what the drawing hides (the sides, the back) is filled in from the plain parts of it.
// All measures are pixels of the drawing: x to the east, y up, z to the south.
const TAU = Math.PI * 2;
export class Mass {
  constructor(pic, w, h, store, put) { this.pic = pic; this.w = w; this.h = h; this.put = put; this.store = store; this.q = store(pic, w, h); }
  // the same picture after repairs: rows or columns copied from elsewhere
  sheet(w, h, at) { const px = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = at(x, y); px[y * w + x] = this.pic[Math.max(0, Math.min(this.h - 1, b | 0)) * this.w + Math.max(0, Math.min(this.w - 1, a | 0))]; } const q = this.store(px, w, h); return q && { ...q, px }; }
  uv(q, L) { const o = []; for (const [x, y] of L) o.push(q.x + Math.max(.03, Math.min(q.w - .03, x)), q.y + Math.max(.03, Math.min(q.h - .03, y))); return o; }
  // corners top left, top right, bottom right, bottom left, as seen from where the face looks
  seen(P, s) { this.put(P, this.uv(this.q, P.map(p => [p[0], p[2] - p[1]])), s); }
  from(P, L, s, q = this.q) { this.put(P, this.uv(q, L), s); }
  // a wall of any length covered with a strip that repeats
  strip(a, b, y0, y1, q, s, rows = [0, q.h]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < L - .01; t += q.w) { const e = Math.min(L, t + q.w), A = [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L], B = [a[0] + (b[0] - a[0]) * e / L, a[1] + (b[1] - a[1]) * e / L]; this.from([[A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], y0, B[1]], [A[0], y0, A[1]]], [[0, rows[0]], [e - t, rows[0]], [e - t, rows[1]], [0, rows[1]]], s, q); } }
  // an upright outline carried from y0 to y1, its front part with the drawing, the rest with a strip
  ring(L, y0, y1, q, shade = a => .84 + .14 * Math.cos(a)) { for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], n = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), s = shade(n); if (Math.cos(n) > .2) this.seen([[a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]], s); else this.strip(a, b, y0, y1, q, s); } }
  box(x0, x1, y0, y1, z0, z1, q) { this.ring([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y0, y1, q); this.seen([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 1.04); }
}

// A gym: a long wooden hall under one wide roof with a raised rim, a round canopy on two pillars over the door, and a step.
function hall(m, p) {
  const [x0, x1, zf, zb] = p.wall, top = p.eave, [r0, r1] = p.roof, fz = zf + p.over, bz = zb - p.over, y0 = top + p.over, y1 = y0 + p.rim, y2 = y1 + p.rise, i = p.inset;
  // the wall without what stands in front of it: planks from beside the window
  const clean = m.sheet(x1 - x0, zf - p.top, (x, y) => { const X = x0 + x; if (X >= p.porch[0] && X < p.porch[1] && !(X >= p.door[0] && X < p.door[1] && y + p.top >= p.door[2])) return [p.plank[0] + (X - p.porch[0]) % (p.plank[1] - p.plank[0]), p.top + y]; return [X, p.top + y]; }), plank = m.sheet(p.plank[1] - p.plank[0], zf - p.top, (x, y) => [p.plank[0] + x, p.top + y]);
  const H = zf - p.top; m.from([[x0, H, zf], [x1, H, zf], [x1, 0, zf], [x0, 0, zf]], [[0, 0], [x1 - x0, 0], [x1 - x0, H], [0, H]], 1, clean); m.strip([x1, zf], [x1, zb], 0, H, plank, .82); m.strip([x1, zb], [x0, zb], 0, H, plank, .68); m.strip([x0, zb], [x0, zf], 0, H, plank, .74);
  const A = [[r0, fz], [r1, fz], [r1, bz], [r0, bz]], B = [[r0 + i, fz - i], [r1 - i, fz - i], [r1 - i, bz + i], [r0 + i, bz + i]], row = { f0: p.rows[0], f1: p.rows[1], b0: p.rows[2], b1: p.rows[3] };       // rows of the drawing: bottom of the rim, its top, the near edge of the thatch, the far edge
  const edge = m.sheet(16, row.f0 - row.f1, (x, y) => [r0 + 20 + x, row.f1 + y]); m.from([[r0, y1, fz], [r1, y1, fz], [r1, y0, fz], [r0, y0, fz]], [[r0, row.f1], [r1, row.f1], [r1, row.f0], [r0, row.f0]], 1); for (const [a, b, s] of [[A[1], A[2], .82], [A[2], A[3], .68], [A[3], A[0], .74]]) m.strip(a, b, y0, y1, edge, s);
  m.from([[r0, y0, bz], [r1, y0, bz], [r1, y0, fz], [r0, y0, fz]], [[r0 + 30, row.f0 - 1], [r0 + 31, row.f0 - 1], [r0 + 31, row.f0 - .5], [r0 + 30, row.f0 - .5]], .5);
  const T = (q, y) => [q[0], y, q[1]], t = p.cap; m.from([T(B[0], y2), T(B[1], y2), T(A[1], y1), T(A[0], y1)], [[r0 + i, row.b0], [r1 - i, row.b0], [r1, row.f1], [r0, row.f1]], 1); m.from([T(A[3], y1), T(A[2], y1), T(B[2], y2), T(B[3], y2)], [[r0, t], [r1, t], [r1 - i, row.b1], [r0 + i, row.b1]], .92);
  m.from([T(A[3], y1), T(B[3], y2), T(B[0], y2), T(A[0], y1)], [[r0, t], [r0 + i, row.b1], [r0 + i, row.b0], [r0, row.f1]], .98); m.from([T(B[2], y2), T(A[2], y1), T(A[1], y1), T(B[1], y2)], [[r1 - i, row.b1], [r1, t], [r1, row.f1], [r1 - i, row.b0]], .94);
  m.from([T(B[3], y2), T(B[2], y2), T(B[1], y2), T(B[0], y2)], [[r0 + i, row.b1], [r1 - i, row.b1], [r1 - i, row.b0], [r0 + i, row.b0]], 1.05);
  // the canopy
  { const c = p.canopy, n = 12, L = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (k / n - .5); L.push([c.x + Math.sin(a) * c.r, c.z + Math.cos(a) * c.d, c.y + Math.cos(a) * 0]); } const mid = m.sheet(1, 1, () => [c.x, c.row + 1]);
    for (let k = 0; k < n; k++) { const a = L[k], b = L[k + 1], f = x => c.row - (1 - Math.sqrt(Math.max(0, 1 - ((x - c.x) / c.r) ** 2))) * c.sag; m.from([[a[0], c.y + c.h, a[1]], [b[0], c.y + c.h, b[1]], [b[0], c.y, b[1]], [a[0], c.y, a[1]]], [[a[0], f(a[0])], [b[0], f(b[0])], [b[0], f(b[0]) + c.h], [a[0], f(a[0]) + c.h]], .9 + .1 * Math.cos(Math.PI * ((k + .5) / n - .5))); m.from([[a[0], c.y + c.h, zf], [b[0], c.y + c.h, zf], [b[0], c.y + c.h, b[1]], [a[0], c.y + c.h, a[1]]], [[a[0], p.top], [b[0], p.top], [b[0], f(b[0])], [a[0], f(a[0])]], 1.06); m.from([[a[0], c.y, zf], [b[0], c.y, zf], [b[0], c.y, b[1]], [a[0], c.y, a[1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], .6, mid); } }
  // pillars and the step
  const s = p.step; for (const [a, b] of p.pillars) { const q = m.sheet(b - a, s.pz - p.canopy.row - 6, (x, y) => [a + x, p.canopy.row + 6 + y]), L = [[a, s.z0 + 8], [b, s.z0 + 8], [b, s.z0 + 8 - (b - a)], [a, s.z0 + 8 - (b - a)]]; for (let k = 0; k < 4; k++) m.strip(L[k], L[(k + 1) % 4], s.h, p.canopy.y, q, [1, .82, .66, .74][k]); }
  { const c = s.cut, L = [[s.x0 + c, s.z1 - s.h], [s.x1 - c, s.z1 - s.h], [s.x1, s.z1 - s.h - c], [s.x1, zf], [s.x0, zf], [s.x0, s.z1 - s.h - c]].map(([x, z]) => [x, z + s.h]), q = m.sheet(8, s.h, (x, y) => [s.x0 + 14 + x, s.z1 - s.h + y]); for (const k of [0, 1, 2, 4, 5]) m.strip(L[k], L[(k + 1) % 6], 0, s.h, q, [1, .9, .8, 0, .72, .84][k]); const Y = s.h, U = ([x, z]) => [x, Y, z], V = ([x, z]) => [x, z - Y]; for (const f of [[L[4], L[3], L[2], L[5]], [L[5], L[2], L[1], L[0]]]) m.from(f.map(U), f.map(V), 1.04); }
}

// A glass dome on a low round wall. Going round it, the drawing serves twice: once in front, once mirrored behind.
function dome(m, p) {
  const { x, a, b, z, wall, high } = p, N = 40, K = [0, .16, .31, .42, .54, .66, .77, .87, .95, 1], at = (t, r, y) => [x + Math.sin(t) * a * r, y, z + Math.cos(t) * b * r], lift = r => wall + p.band + high * Math.sqrt(Math.max(0, 1 - (r * .97) ** 2)) - high * Math.sqrt(1 - .97 ** 2);
  const fold = t => { const c = Math.cos(t); return [Math.sin(t), Math.abs(c)]; };
  // where the drawing shows the point at angle t, a share r of the way from the top to the rim
  const spot = (t, r) => { const [s, c] = fold(t), real = Math.cos(t), o = p.oval, wide = r < o.r ? r / o.r * o.h : o.h + (r - o.r) / (1 - o.r) * (p.front - o.h), C = r <= o.r + .001 ? real : c; return [x + s * r * (a - 1), o.y + C * wide + p.drop * (1 - Math.sqrt(1 - Math.min(1, r) ** 2 * .9999))]; };
  for (let k = 0; k < N; k++) { const t0 = k / N * TAU, t1 = (k + 1) / N * TAU, tm = (t0 + t1) / 2, s = .86 + .12 * Math.cos(tm);
    for (let j = 1; j < K.length; j++) { const r0 = K[j - 1], r1 = K[j]; m.from([at(t0, r0, lift(r0)), at(t1, r0, lift(r0)), at(t1, r1, lift(r1)), at(t0, r1, lift(r1))], [spot(t0, r0), spot(t1, r0), spot(t1, r1), spot(t0, r1)], s + (1 - r1) * .14); }
    const rim = t => { const [s2, c] = fold(t); return [x + s2 * (a - 1), p.rim + c * p.front]; }, A = rim(t0), B = rim(t1), dn = (q, d) => [q[0], q[1] + d];
    m.from([at(t0, 1.03, wall + p.band), at(t1, 1.03, wall + p.band), at(t1, 1.03, wall), at(t0, 1.03, wall)], [A, B, dn(B, p.band), dn(A, p.band)], s + .04); m.from([at(t0, .95, wall), at(t1, .95, wall), at(t1, .95, 0), at(t0, .95, 0)], [dn(A, p.band), dn(B, p.band), dn(B, p.band + p.face), dn(A, p.band + p.face)], s + .04); m.from([at(t0, 1, wall + p.band), at(t1, 1, wall + p.band), at(t1, 1.03, wall + p.band), at(t0, 1.03, wall + p.band)], [A, B, dn(B, 1), dn(A, 1)], s); m.from([at(t0, .95, wall), at(t1, .95, wall), at(t1, 1.03, wall), at(t0, 1.03, wall)], [A, B, dn(B, 1), dn(A, 1)], .55); }
}

// A house with a ridged roof, of which the front is partly hidden by what stands before it.
function house(m, p) {
  const [x0, x1, zf, zb] = p.wall, H = p.high, [r0, r1] = p.roof, zr = (zf + zb) / 2, o = p.over, yr = H + p.rise, ye = H - 1, [t0, t1, t2, t3] = p.rows, wallPx = m.sheet(x1 - x0, H, (x, y) => [x < p.side ? x0 + x : x1 - x0 - x <= p.side ? x0 + x : x0 + 2 + (x - p.side) % (p.side - 2), y < 8 ? t3 + y : t3 + 7]), side = m.sheet(4, H, (x, y) => [x0 + 2 + x, y < 8 ? t3 + y : t3 + 7]);
  m.from([[x0, H, zf], [x1, H, zf], [x1, 0, zf], [x0, 0, zf]], [[0, 0], [x1 - x0, 0], [x1 - x0, H], [0, H]], 1, wallPx); m.strip([x1, zf], [x1, zb], 0, H, side, .82); m.strip([x1, zb], [x0, zb], 0, H, side, .68); m.strip([x0, zb], [x0, zf], 0, H, side, .74);
  for (const [x, s] of [[x1, .82], [x0, .74]]) m.from([[x, yr - 1, zr], [x, yr - 1, zr], [x, H, x === x1 ? zb : zf], [x, H, x === x1 ? zf : zb]], [[1, 1], [2, 1], [2, 6], [1, 6]], s, side);
  m.from([[r0, yr, zr], [r1, yr, zr], [r1, ye, zf + o], [r0, ye, zf + o]], [[r0, t1], [r1, t1], [r1, t2], [r0, t2]], 1.04); m.from([[r1, yr, zr], [r0, yr, zr], [r0, ye, zb - o], [r1, ye, zb - o]], [[r1, t1], [r0, t1], [r0, t0], [r1, t0]], .82); m.from([[r0, ye, zf + o], [r1, ye, zf + o], [r1, ye - 2, zf + o], [r0, ye - 2, zf + o]], [[r0, t2], [r1, t2], [r1, t3], [r0, t3]], .9);
  if (p.hatch) { const [a, b, u, w, e] = p.hatch, zh = zf - 2, yb = ye + 2, yt = yb + (e - w) * .8, q = m.sheet(3, 8, (x, y) => [a + 1 + x, w + 2 + y]); m.from([[a, yt, zh], [b, yt, zh], [b, yb - 3, zh], [a, yb - 3, zh]], [[a, w], [b, w], [b, e], [a, e]], 1); m.from([[a, yt + 2, zr - 2], [b, yt + 2, zr - 2], [b, yt, zh], [a, yt, zh]], [[a, u], [b, u], [b, w], [a, w]], 1.05); m.strip([b, zh], [b, zr - 2], yb - 3, yt + 1, q, .82); m.strip([a, zr - 2], [a, zh], yb - 3, yt + 1, q, .74); m.strip([b, zr - 2], [a, zr - 2], yb - 3, yt + 2, q, .68); }
}
// --- solids that are seen whole: a stack of outlines, each a little higher (or further in) than the last ------------------------------
// outlines: n points, clockwise from the south as seen from above; every one of a stack has the same number of points
export const oval = (x, z, a, b, n = 36, t0 = 0) => Array.from({ length: n }, (_, i) => [x + Math.sin(t0 + i / n * TAU) * a, z + Math.cos(t0 + i / n * TAU) * b]);
export const slot = (x0, x1, z0, z1, r, n = 9) => { const o = []; for (const [x, z, a] of [[x1 - r, z1 - r, 0], [x1 - r, z0 + r, 1], [x0 + r, z0 + r, 2], [x0 + r, z1 - r, 3]]) for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; o.push([x + Math.sin(t) * r, z + Math.cos(t) * r]); } return o; };
export const many = (L, k) => L.flatMap((p, i) => { const q = L[(i + 1) % L.length]; return Array.from({ length: k }, (_, j) => [p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); });
export const shrink = (L, k, kz = k, x, z) => { x ??= (Math.min(...L.map(p => p[0])) + Math.max(...L.map(p => p[0]))) / 2; z ??= (Math.min(...L.map(p => p[1])) + Math.max(...L.map(p => p[1]))) / 2; return L.map(p => [x + (p[0] - x) * k, z + (p[1] - z) * kz]); };
// stack: [[outline, height, row shift], ...] from the ground up. squash: how deep the drawing shows it, compared with how deep it is; z: the line that stays put
// back: the span of x whose pixels dress what nobody sees in the drawing (the far side), otherwise the near side is mirrored
function pile(m, p) {
  const S = p.stack, L0 = S[0][0], xs = L0.map(q => q[0]), zs = L0.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, k = p.squash ?? 1, z0 = p.z ?? cz, n = L0.length;
  const row = (q, y, d) => z0 + (q[1] - z0) * k - y + (d || 0), turn = q => [q[0], 2 * cz - q[1]];
  const far = x => { const [a, b] = p.back, w = b - a, t = (((x - a) % (2 * w)) + 2 * w) % (2 * w); return a + (t < w ? t : 2 * w - t); };
  for (let j = 1; j < S.length; j++) { const [A, ya, da] = S[j - 1], [B, yb, db] = S[j]; for (let i = 0; i < n; i++) { const e = (i + 1) % n, a = A[i], b = A[e], c = B[e], d = B[i], u = [b[0] + c[0] - a[0] - d[0], 0, b[1] + c[1] - a[1] - d[1]], v = [c[0] + d[0] - a[0] - b[0], 2 * (yb - ya), c[1] + d[1] - a[1] - b[1]];
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1, nx = -N[0] / l * -1, ny = N[1] / l, nz = N[2] / l, shown = ny + nz * k > .04 && !(nz < (p.edge ?? -.02) && j <= (p.blind ?? 0)), s = (p.light ?? 1) * (.84 + .13 * nz + .1 * Math.max(0, ny) - .03 * nx);
    const at = (q, y, sh) => { if (shown) return [q[0], row(q, y, sh)]; const t = q[1] < cz ? turn(q) : q; return [p.back ? far(q[0]) : t[0], row(t, y, sh)]; }, P = [[d[0], yb, d[1]], [c[0], yb, c[1]], [b[0], ya, b[1]], [a[0], ya, a[1]]];
    if (p.skin && !shown) { const [X, Y, w, h] = p.skin, l = Math.min(w, Math.hypot(b[0] - a[0], b[1] - a[1])), t = Math.min(h, Math.max(1, Math.abs(yb - ya))), o = (i * l) % Math.max(1, w - l + .01); m.from(P, [[X + o, Y], [X + o + l, Y], [X + o + l, Y + t], [X + o, Y + t]], s); continue; }
    if (p.back && !shown) { const w = Math.hypot(b[0] - a[0], b[1] - a[1]), x = far((i + .5) / n * 300), o = [-w / 2, w / 2, w / 2, -w / 2], r = [db, db, da, da], q = [d, c, b, a]; m.from(P, q.map((h, g) => { const X = Math.max(p.back[0], Math.min(p.back[1], x + o[g])), base = [cx - (cx - X), 0], f = front(L0, X); return [base[0], z0 + ((g < 2 ? inner(B, L0, f, cz) : f) - z0) * k - (g < 2 ? yb : ya) + (r[g] || 0)]; }), s); continue; }
    const tr = 1 - (p.trim ?? 0); m.from(P, [at(d, yb, db), at(c, yb, db), at(b, ya, da), at(a, ya, da)].map(([x, y]) => [cx + (x - cx) * tr, y]), s); } }
  const [T, y, d] = S.at(-1); if (p.open) return; const mid = [T.reduce((s, q) => s + q[0], 0) / n, T.reduce((s, q) => s + q[1], 0) / n]; for (let i = 0; i < n; i += 2) { const q = [T[i], T[(i + 1) % n], T[(i + 2) % n], mid].map(h => [h[0], y, h[1]]); m.from([q[3], q[2], q[1], q[0]], [q[3], q[2], q[1], q[0]].map(h => [h[0], row([h[0], h[2]], y, d)]), (p.light ?? 1) * (p.top ?? 1)); }
}
// the southern edge of an outline at x, and the same place on a smaller outline
const front = (L, x) => { let b = -1e9; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) b = Math.max(b, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); } return b > -1e9 ? b : Math.max(...L.map(p => p[1])); };
const inner = (B, A, f, cz) => { const a = Math.max(...A.map(p => p[1])) - cz, b = Math.max(...B.map(p => p[1])) - cz; return cz + (f - cz) * (a ? b / a : 1); };
// a house whose gable looks south: pts are the edge of its roof in front, left to right, [x, row]; the ridge runs back to zb. side: a strip of wall, back: a piece of plain wall, slate: a piece of roof when the drawing shows none
// (and below it: reliefs)
// a flat face cut from the drawing: corners in space, corners in the drawing
function prow(m, p) {
  const { pts, zf, zb, side, back } = p, n = pts.length, y = r => zf - r, H = y(Math.min(...pts.map(q => q[1]))), ye = y(pts[0][1]), yw = y(pts[n - 1][1]), q = m.sheet(side[1] - side[0], Math.round(ye), (X, Y) => [side[0] + X, pts[0][1] + Y]), s2 = back && m.sheet(back[2], Math.ceil(H), (X, Y) => [back[0] + X, back[1] + Y % back[3]]);
  for (let i = 0; i + 1 < n; i++) { const [a, ra] = pts[i], [b, rb] = pts[i + 1], ya = y(ra), yb = y(rb), lean = (ya - yb) / Math.hypot(b - a, ya - yb); m.seen([[a, ya, zf], [b, yb, zf], [b, 0, zf], [a, 0, zf]], 1);
    const P = [[a, ya, zb], [b, yb, zb], [b, yb, zf], [a, ya, zf]], s = .98 + .08 * lean; if (p.slate) { const [X, Y, w, h] = p.slate; m.from(P, [[X, Y], [X + w, Y], [X + w, Y + h], [X, Y + h]], s); } else m.seen(P, s);
    if (s2) { const u = x => (x - pts[0][0]) % s2.w; for (let t = 0; t < 1; t += .25) { const A = a + (b - a) * t, B = a + (b - a) * (t + .25), h = yy => Math.min(s2.h, yy / H * s2.h), yA = ya + (yb - ya) * t, yB = ya + (yb - ya) * (t + .25), U = Math.min(s2.w - (B - A), u(A)); m.from([[B, yB, zb], [A, yA, zb], [A, 0, zb], [B, 0, zb]], [[U + B - A, s2.h - h(yB)], [U, s2.h - h(yA)], [U, s2.h], [U + B - A, s2.h]], .7, s2); } } }
  m.strip([pts[n - 1][0], zf], [pts[n - 1][0], zb], 0, yw, q, .84); m.strip([pts[0][0], zb], [pts[0][0], zf], 0, ye, q, .77);
}
// something low that lies on the ground, cut out of its picture and h high. paper: colours around it
function relief(m, { rect: [x0, y0, x1, y1], paper, h }) { const skip = new Set(paper.flatMap(([x, y, a, b]) => Array.from({ length: a * b }, (_, i) => m.pic[(y + (i / a | 0)) * m.w + x + i % a]))), on = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1 && !skip.has(m.pic[y * m.w + x]);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (!on(x, y)) continue; let e = x; while (on(e, y)) e++; const a = x, b = e, z = y + h; m.from([[a, h, z], [b, h, z], [b, h, z + 1], [a, h, z + 1]], [[a, y], [b, y], [b, y + 1], [a, y + 1]], 1.03); m.from([[b, h, z + 1], [b, h, z], [b, 0, z], [b, 0, z + 1]], [[b - 1, y], [b - .5, y], [b - .5, y + 1], [b - 1, y + 1]], .84); m.from([[a, h, z], [a, h, z + 1], [a, 0, z + 1], [a, 0, z]], [[a, y], [a + .5, y], [a + .5, y + 1], [a, y + 1]], .77);
    for (const [d, s] of [[1, .92], [-1, .7]]) for (let i = a; i < b; i++) { if (on(i, y + d)) continue; let j = i; while (j < b && !on(j, y + d)) j++; const Z = d > 0 ? z + 1 : z, P = d > 0 ? [[i, h, Z], [j, h, Z], [j, 0, Z], [i, 0, Z]] : [[j, h, Z], [i, h, Z], [i, 0, Z], [j, 0, Z]]; m.from(P, d > 0 ? [[i, y], [j, y], [j, y + 1], [i, y + 1]] : [[j, y], [i, y], [i, y + 1], [j, y + 1]], s); i = j; } x = e; } }
function flat(m, p) { for (const [P, L, s] of p.faces) m.from(P, L, s ?? 1); }
// an upright block: the front takes [x0..x1] x [top row..bottom row] of the drawing, the top its own rows if it shows any, the sides a strip of columns
function block(m, p) {
  const { x: [x0, x1], z: [zb, zf], y: [y0, y1] } = p, q = p.skin ? m.sheet(p.skin[2], Math.round(y1 - y0), (x, y) => [p.skin[0] + x, p.skin[1] + y % p.skin[3]]) : m.sheet(p.side[1] - p.side[0], Math.round(y1 - y0), (x, y) => [p.side[0] + x, zf - y1 + y]);
  if (!p.noFront) m.seen([[x0, y1, zf], [x1, y1, zf], [x1, y0, zf], [x0, y0, zf]], p.light ?? 1); m.strip([x1, zf], [x1, zb], y0, y1, q, .84); m.strip([x1, zb], [x0, zb], y0, y1, q, .7); m.strip([x0, zb], [x0, zf], y0, y1, q, .77);
  const t = p.top; if (t !== null) m.from([[x0, y1, zb], [x1, y1, zb], [x1, y1, zf], [x0, y1, zf]], t ? [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]] : [[x0, zb - y1], [x1, zb - y1], [x1, zf - y1], [x0, zf - y1]], 1.05);
}
// a board cut to an outline of the drawing: pts in the drawing's own pixels, clockwise; front at z, edges in the colour of one pixel
function badge(m, { z, back, pts, edge }) { const P = pts.map(([x, r]) => [x, z - r]), n = P.length, c = [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n], E = [edge, [edge[0] + .5, edge[1]], [edge[0] + .5, edge[1] + .5], [edge[0], edge[1] + .5]];
  for (let i = 0; i < n; i++) { const a = P[i], e = P[(i + 1) % n], up = e[0] - a[0], s = .86 + .18 * up / (Math.hypot(up, e[1] - a[1]) || 1); m.seen([[c[0], c[1], z], [a[0], a[1], z], [e[0], e[1], z], [c[0], c[1], z]], 1.02); m.from([[c[0], c[1], back], [e[0], e[1], back], [a[0], a[1], back], [c[0], c[1], back]], E, .72); m.from([[a[0], a[1], back], [e[0], e[1], back], [e[0], e[1], z], [a[0], a[1], z]], E, s); } }
// a house under one ridged roof, all of it in the drawing's own rows: e is the row where the roof ends above the front wall, t the row where it begins
function gable(m, p) {
  const { x: [x0, x1], roof: [r0, r1], zf, e, t, rise, over: o = 2, lip: f = 4, y0 = 0 } = p, ye = zf + o - e, F = zf + o, B = t + ye + f, zb = B + o, zm = (F + B) / 2, yr = ye + f + rise, H = ye, q = m.sheet(p.side[1] - p.side[0], Math.round(H - y0), (x, y) => [p.side[0] + x, zf - H + y]), trim = m.sheet(6, f, (x, y) => [(r0 + r1 >> 1) + x, e - f + y]);
  m.seen([[x0, H, zf], [x1, H, zf], [x1, y0, zf], [x0, y0, zf]], 1); m.strip([x1, zf], [x1, zb], y0, H, q, .84); m.strip([x1, zb], [x0, zb], y0, H, q, .7); m.strip([x0, zb], [x0, zf], y0, H, q, .77);
  for (const [x, s] of [[x1, .84], [x0, .77]]) m.from([[x, yr - .5, zm], [x, yr - .5, zm], [x, H, x === x1 ? zb : zf], [x, H, x === x1 ? zf : zb]], [[1, 1], [2, 1], [2, 3], [1, 3]], s * .9, q);
  m.seen([[r0, yr, zm], [r1, yr, zm], [r1, ye + f, F], [r0, ye + f, F]], 1.03); m.seen([[r0, ye + f, B], [r1, ye + f, B], [r1, yr, zm], [r0, yr, zm]], .93);
  m.seen([[r0, ye + f, F], [r1, ye + f, F], [r1, ye, F], [r0, ye, F]], 1); m.strip([r1, B], [r0, B], ye, ye + f, trim, .72);
  for (const [x, s] of [[r1, .86], [r0, .8]]) for (const [a, b, c, d] of [[F, ye + f, zm, yr], [zm, yr, B, ye + f]]) m.from([[x, b, a], [x, d, c], [x, d - f, c], [x, b - f, a]], [[0, 0], [5, 0], [5, f], [0, f]], s, trim);
  m.from([[r0, ye, B], [r1, ye, B], [r1, ye, F], [r0, ye, F]], [[2, f - 1], [3, f - 1], [3, f], [2, f]], .5, trim);
}
// the stone gate of a hall: a tall middle with a pointed top between two lower wings. c: middle, top and base: rows
function gate(m, { c, top, base, back }) {
  const F = base, y = r => F - r, a = c - 13, b = c + 13, e = top + 8, A = c - 23, B = c + 24, wi = top + 19, wo = top + 23, slab = [[c - 12, top + 18], [c - 7, top + 18], [c - 7, base - 2], [c - 12, base - 2]], roof = [[c - 10, top + 8], [c - 1, top + 3], [c - 1, top + 6], [c - 10, top + 11]], wing = [[A + 2, wo + 6], [a - 3, wo + 6], [a - 3, base - 2], [A + 2, base - 2]];
  m.seen([[c, y(top), F], [c, y(top), F], [b, y(e), F], [a, y(e), F]], 1.02); m.seen([[a, y(e), F], [b, y(e), F], [b, 0, F], [a, 0, F]], 1);
  m.from([[c, y(top), back], [c, y(top), F], [a, y(e), F], [a, y(e), back]], roof, 1.02); m.from([[c, y(top), F], [c, y(top), back], [b, y(e), back], [b, y(e), F]], roof, .96); m.from([[a, y(e), back], [a, y(e), F], [a, 0, F], [a, 0, back]], slab, .8); m.from([[b, y(e), F], [b, y(e), back], [b, 0, back], [b, 0, F]], slab, .86);
  const G = F - 2; for (const [u, v, s] of [[A, a, .8], [B, b, .86]]) { const P = [[u, y(wo), G], [v, y(wi), G], [v, 0, G], [u, 0, G]]; m.from(P, [[u, wo], [v, wi], [v, base], [u, base]], .98); m.from([[u, y(wo), back], [v, y(wi), back], [v, y(wi), G], [u, y(wo), G]], [[u + (v > u ? 2 : -2), wo + 2], [v, wi + 2], [v, wi + 4], [u + (v > u ? 2 : -2), wo + 4]], 1.05); m.from([[u, y(wo), back], [u, y(wo), G], [u, 0, G], [u, 0, back]], wing, s); }
}
// steps that climb from the south: n of them between z1 (ground) and z0 (height y), in the drawing's own rows
function steps(m, p) { const { x: [x0, x1], z: [z0, z1], y, n } = p, base = p.base ?? 0, R0 = z0 - y, R1 = z1 - base; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ya = base + (y - base) * (1 - a), za = z0 + (z1 - z0) * a, zc = z0 + (z1 - z0) * b, r = t => R0 + (R1 - R0) * t, yb = base + (y - base) * (1 - b);
  m.from([[x0, ya, za], [x1, ya, za], [x1, ya, zc], [x0, ya, zc]], [[x0, r(a)], [x1, r(a)], [x1, r((a + b) / 2)], [x0, r((a + b) / 2)]], 1.05); m.from([[x0, ya, zc], [x1, ya, zc], [x1, yb, zc], [x0, yb, zc]], [[x0, r((a + b) / 2)], [x1, r((a + b) / 2)], [x1, r(b)], [x0, r(b)]], .95);
  for (const [x, s] of [[x0, .78], [x1, .84]]) { const f = x === x0 ? [[x, ya, za], [x, ya, zc], [x, base, zc], [x, base, za]] : [[x, ya, zc], [x, ya, za], [x, base, za], [x, base, zc]], c = x === x0 ? x + 1 : x - 1; m.from(f, [[c, r(b) - 1], [c + .5, r(b) - 1], [c + .5, r(b)], [c, r(b)]], s); } } }
// a statue: every row of its picture becomes a slice of a rounded body. ink(c): colours that belong to it
function statue(m, p) {
  const [x0, y0, x1, y1] = p.rect, paper = new Set(p.paper.flatMap(([x, y, a = 1, b = 1]) => Array.from({ length: a * b }, (_, i) => m.pic[(y + (i / a | 0)) * m.w + x + i % a]))), on = new Uint8Array((x1 - x0) * (y1 - y0)).fill(1), w = x1 - x0, h = y1 - y0, Q = []; const hit = (x, y) => { const k = y * w + x; if (on[k] && paper.has(m.pic[(y0 + y) * m.w + x0 + x])) { on[k] = 0; Q.push(k); } };
  for (let x = 0; x < w; x++) { hit(x, 0); if (!p.seated) hit(x, h - 1); } for (let y = 0; y < h; y++) { hit(0, y); hit(w - 1, y); } while (Q.length) { const k = Q.pop(), x = k % w, y = k / w | 0; if (x) hit(x - 1, y); if (x < w - 1) hit(x + 1, y); if (y) hit(x, y - 1); if (y < h - 1) hit(x, y + 1); }
  const runs = y => { const o = []; let a = -1; for (let x = 0; x <= w; x++) { const q = x < w && y >= 0 && y < h && on[y * w + x]; if (q && a < 0) a = x; if (!q && a >= 0) { if (x - a > 1) o.push([x0 + a, x0 + x]); a = -1; } } return o; }, n = 16, plain = p.plain, R = []; for (let y = 0; y < h; y++) R.push(runs(y));
  const deep = (a, b, y) => Math.min(p.deep, (b - a) / 2 * (p.round ?? .8)), ring = ([a, b], y) => oval((a + b) / 2, p.z, (b - a) / 2, deep(a, b, y), n);
  for (let y = 0; y < h; y++) for (const r of R[y]) { const Y = p.y + h - y, near = R[y - 1]?.filter(q => q[0] < r[1] && q[1] > r[0]) ?? [], up = near.length === 1 && R[y].filter(q => q[0] < near[0][1] && q[1] > near[0][0]).length === 1 ? near[0] : null, A = ring(r, y), B = up ? ring(up, y - 1) : A, top = up ? Y : Y;
    for (let i = 0; i < n; i++) { const e = (i + 1) % n, N = Math.cos((i + .5) / n * TAU), sx = Math.sin((i + .5) / n * TAU), F = p.both || N > -.05, ux = F ? [B[i][0], B[e][0], A[e][0], A[i][0]] : null, s = .84 + .14 * N - .03 * sx, P = [[B[i][0], top, B[i][1]], [B[e][0], top, B[e][1]], [A[e][0], top - 1, A[e][1]], [A[i][0], top - 1, A[i][1]]]; m.from(P, F ? ux.map((x, g) => [Math.max(r[0] + .5, Math.min(r[1] - .5, x)), y0 + y + (g < 2 ? .1 : .9)]) : [[plain[0], plain[1]], [plain[0] + 1, plain[1]], [plain[0] + 1, plain[1] + 1], [plain[0], plain[1] + 1]], s); }
    if (!up) for (let i = 0; i < n; i += 2) m.from([[(r[0] + r[1]) / 2, Y, p.z], [A[(i + 2) % n][0], Y, A[(i + 2) % n][1]], [A[(i + 1) % n][0], Y, A[(i + 1) % n][1]], [A[i][0], Y, A[i][1]]], Array.from({ length: 4 }, (_, g) => [Math.max(r[0] + .5, Math.min(r[1] - .5, [(r[0] + r[1]) / 2, A[(i + 2) % n][0], A[(i + 1) % n][0], A[i][0]][g])), y0 + y + .5]), 1.02); }
}
export const KIND = { hall, dome, house, pile, flat, block, steps, statue, gable, gate, badge, prow, relief };

// fingerprint of the squares -> where its drawing begins (squares from the corner of the piece), how large it is, and its parts
// the halls of the far towns share their wall: a window every sixteen pixels over slats, on a light base. wall(...): what to paint over the gate and the bushes
const cover = (x0, x1, row, top, low, base, bx) => { const o = []; for (let x = x0; x < x1; x += 8) o.push([x, row, 8, 15, top + (x - x0) % 16, row], [x, row + 15, 8, 17, low + (x - x0) % 16, row + 15], [x, row + 31, 8, 8, base + (bx ? (x - x0) % bx : 0), row + 31]); return o; };
const bush = (x, y, paper) => ['statue', { rect: [x, y, x + 16, y + 35], paper, z: y + 31, y: 0, deep: 7, round: .95, seated: true, both: true, plain: [x + 8, y + 20] }];
const half = (x, z, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x - Math.cos(i / n * Math.PI) * a, z + Math.sin(i / n * Math.PI) * b]);
// a round canopy on two pillars over a wide step; x: middle, r: row where the wall meets the ground
const canopy = (x, r) => [['pile', { stack: [[half(x, r, 18, 13), 30], [half(x, r, 18, 13), 36]] }], ...[[x - 16, x - 11], [x + 12, x + 17]].map(([a, b]) => ['block', { x: [a, b], z: [r + 1, r + 6], y: [0, 30], side: [a + 1, a + 4] }]), ['pile', { trim: .02, stack: [0, 4].map(y => [[[x - 19, r + 16], [x + 19, r + 16], [x + 23, r + 12], [x + 23, r], [x - 23, r], [x - 23, r + 12]], y]) }]];
// a rectangle with its corners cut off, four points a side so that every outline of a stack matches: f front corners, b back corners
const cutbox = (x0, x1, z0, z1, f = 0, b = 0, fz = f) => [[x1 - f, z1], [x1, z1 - fz], [x1, z0 + b], [x1 - b, z0], [x0 + b, z0], [x0, z0 + b], [x0, z1 - fz], [x0 + f, z1]];
const ring = (x, y, a, c = a, n = 14) => Array.from({ length: n }, (_, i) => [x - Math.cos(i / n * TAU) * a, y - Math.sin(i / n * TAU) * c]);
// the barrel with its metal board that stands beside the shops: x, and the row where it meets the ground
const barrel = (x, r) => [['block', { x: [x - 7, x + 7], z: [r - 11, r - 9], y: [0, 15], side: [x - 7, x - 5] }], ['pile', { back: [x - 5, x + 5], trim: .05, stack: [[oval(x, r - 4.5, 5.5, 3.4, 18), 0], [oval(x, r - 4.5, 7, 4.2, 18), 4], [oval(x, r - 4.5, 7, 4.2, 18), 9]], top: .9 }]];
// shop or Pokemon Center of the old town: eight walls, a tiled roof with a level top, a sign over the door. x0..x1 the eaves, z the foot, H the walls, t the far row of the roof
const clinic = (x0, x1, z, H, t, c, sign, posts, skin) => { const y = H + 1, B = t + y; return [['pile', { skin, edge: -.5, stack: [[cutbox(x0 + 1.5, x1 - 1.5, B + 2, z, 6.5, 2), 0], [cutbox(x0 + 1.5, x1 - 1.5, B + 2, z, 6.5, 2), y]], open: true }],
  ['pile', { trim: .01, light: 1.03, stack: [[cutbox(x0, x1, B, z + 1.5, 3, 3), y], [cutbox(x0 + 7, x1 - 7, B + 7, z - 2.5, 1, 1), y + 4]] }], ['flat', { faces: [[[[x0, y, B], [x1, y, B], [x1, y, z + 1.5], [x0, y, z + 1.5]], [[x0 + 9, z - H], [x0 + 10, z - H], [x0 + 10, z - H + .5], [x0 + 9, z - H + .5]], .5]] }],
  ...posts.map(([a, b]) => ['block', { x: [a, b], z: [z - 6, z + 1], y: [0, sign.y], side: [a + 2, a + 5] }]), ['badge', { z: z + 3, back: z - 1, pts: sign.plate, edge: sign.edge }], ['badge', { z: z + 3.6, back: z - 1, pts: ring(c, sign.r, sign.a, sign.b), edge: sign.edge }]]; };
// an eating house under one striped roof with a beam along its ridge
const eatery = (bx, by, w = 0) => [['gable', { x: [19, 77 + w], roof: [17.5, 78.5 + w], zf: 95, e: 67, t: 32, rise: 3.5, over: 3, lip: 3, side: [20, 24] }], ['block', { x: [16, 80 + w], z: [79.5, 84.5], y: [37, 41.5], side: [30, 34], top: [24, 43, 72, 46] }], ...[[25, 32], [64 + w, 71 + w]].map(([a, b]) => ['block', { x: [a, b], z: [90, 96.5], y: [0, 25], side: [a + 1, a + 6] }]), ...(bx ? barrel(bx, by) : [])];
// the inn: two tiled roofs, one above the other, and red lanterns. z the foot, a and c how far back the lower and the upper roof reach
const log = (x, z) => ['pile', { back: [x - 2.5, x + 1.5], stack: [[oval(x, z - 2.5, 3, 2.5, 12), 0], [oval(x, z - 2.5, 3, 2.5, 12), 11]] }];
const under = (x0, x1, y, b, f, r) => ['flat', { faces: [[[[x0, y, b], [x1, y, b], [x1, y, f], [x0, y, f]], [[60, r], [61, r], [61, r + .5], [60, r + .5]], .6]] }];
const lanterns = z => [20, 36, 60, 83.5, 106.5, 121.5].map(x => ['pile', { stack: [[oval(x, z + 2.5, 1, 1, 10), 19], [oval(x, z + 2.5, 3, 3, 10), 21], [oval(x, z + 2.5, 3, 3, 10), 24], [oval(x, z + 2.5, 1.2, 1.2, 10), 26]], back: [x - 2, x + 2] }]);
const inn = (z, a, c) => [['block', { x: [32, 112], z: [a + 8, z], y: [0, 30], side: [33, 39], top: null }],
  ['pile', { trim: .01, edge: -.1, blind: 1, open: true, stack: [[cutbox(17, 127, a, z + 4, .1, .1), 29], [cutbox(32, 112, a + 13, z - 9, .1, .1), 38]] }], under(17, 127, 29, a, z + 4, z - 25.8), ['block', { x: [32, 112], z: [c + 7, z - 9], y: [37, 49], side: [44, 66], top: null }],
  ['pile', { trim: .01, edge: -.1, blind: 1, top: 1.03, stack: [[cutbox(25, 119, c, z - 6, .1, .1), 51], [cutbox(40, 104, c + 15, z - 18, .1, .1), 60]] }], under(25, 119, 51, c, z - 6, z - 57.8),
  ...lanterns(z)];
const shed = (x0, x1, z, low, high, [tips, wide, step] = [[], 0, 0]) => [['gable', { fix: tips.map(c => [c - wide, z - 15, wide * 2, 16, c - wide + step, z - 15]), x: [x0 + 1, x1 - 1], roof: [x0, x1], zf: z, e: z - 31, t: z - 78, rise: 5, over: 2, lip: 5, side: [x0 + 8, x0 + 24] }], ...low.map(a => ['block', { x: [a, a + 8], z: [z - 17, z - 7], y: [1, 22], side: [a + 2, a + 5], top: [a + 2, z - 25, a + 6, z - 15] }]), ...high.map(a => ['block', { x: [a, a + 7], z: [z - 39, z - 29], y: [14, 31], side: [a + 1, a + 5], top: [a + 2, z - 57, a + 6, z - 49] }])];
const mart = (...B) => [...clinic(17, 79, 95, 19, 34, 48, { y: 17, plate: [[33, 69], [36, 66.5], [60, 66.5], [63, 69], [63, 74], [61, 76], [35, 76], [33, 74]], r: 71, a: 8.5, b: 8.5, edge: [35, 73] }, [[40, 47.5], [64.5, 72]], [41, 77, 5, 18]), ...B.flatMap(([x, r]) => barrel(x, r))];
const center = (...B) => [...clinic(33, 111, 111, 26, 43, 72, { y: 17, plate: [[57, 86], [60, 83.5], [84, 83.5], [87, 86], [87, 92], [85, 94], [59, 94], [57, 92]], r: 87, a: 9, b: 9.5, edge: [60, 91] }, [[56, 63.5], [80.5, 88]], [57, 97, 5, 14]), ...B.flatMap(([x, r]) => barrel(x, r))];
const gym = [['pile', { skin: [87, 80, 20, 23], edge: -.5, open: true, stack: [[cutbox(18, 126, 62, 103, 4, 1), 0], [cutbox(18, 126, 62, 103, 4, 1), 25]] }], ['pile', { trim: .005, light: 1.03, stack: [[cutbox(16.5, 127.5, 60, 104.5, 1, 1), 25], [cutbox(22.5, 121.5, 62.5, 102, .1, .1), 28.5]] }], ['flat', { faces: [[[[16.5, 25, 60], [127.5, 25, 60], [127.5, 25, 104.5], [16.5, 25, 104.5]], [[60, 78.2], [61, 78.2], [61, 78.7], [60, 78.7]], .6]] }],
    ['pile', { skin: [59, 97, 4, 13], edge: -.5, top: 1, stack: [[cutbox(58.5, 85.5, 102, 111, 3, .1), 0], [cutbox(58.5, 85.5, 102, 111, 3, .1), 15]] }], ['block', { x: [58, 86], z: [102, 108.5], y: [13, 28.5], side: [59, 62], top: [60, 81, 84, 83] }], ['block', { x: [97, 111], z: [114, 116.5], y: [1, 15], side: [98, 100], top: null }], ['badge', { z: 116.5, back: 114, pts: [[97, 103], [99, 99.5], [102, 97.5], [106, 97.5], [109, 99.5], [111, 103]], edge: [98, 104] }], ...[98, 107.5].map(x => ['block', { x: [x, x + 2.5], z: [114, 116.5], y: [0, 1.5], side: [x, x + 2] }])];
const at = (x, y, w, h, clear, parts, o) => ({ at: [x, y], size: [w, h], clear: clear?.[0]?.length ? clear : [clear], parts, ...o });
// a house that leaves alone what stands round it: only what lies within its own ground belongs to it
const own = (x, y, w, h, clear, parts, o) => { const d = at(x, y, w, h, clear, parts, o), c = d.clear, p = Math.min(...c.map(q => q[0])), r = Math.min(...c.map(q => q[1])); return { zone: [p, r, Math.max(...c.map(q => q[2])) - p, Math.max(...c.map(q => q[3])) - r], ...d }; };
const aMart = (B = [], y = -2, x = -1) => at(x, y, B.length ? 7 : 6, 7, [1, B.length ? 0 : 1, B.length ? 6 : 5, 6], mart(...B)), aCenter = (B = [], x = -1, y = -2) => at(x, y, 8, 8, [B.some(b => b[0] < 30) ? 1 : 2, 1, B.length ? 8 : 7, 7], center(...B)), aGym = () => at(-1, -2, 10, 8, [1, 2, 8, 7], gym), aShed = (x0, x1, low, high, tips, w = Math.ceil(x1 / 16) + 1) => at(-1, -2, w, 7, [x0 >> 4, 2, x1 >> 4, 7], shed(x0, x1, 111, low, high, tips));
const bigeatery = [['gable', { x: [35, 126], roof: [33.5, 127.5], zf: 111, e: 83, t: 48, rise: 3.5, over: 3, lip: 3, side: [36, 40] }], ...[[32, 49], [111, 129]].map(([a, b]) => ['block', { x: [a, b], z: [95.5, 100.5], y: [37, 41.5], side: [a + 6, a + 10], top: [a + 6, 59, b - 6, 62] }]), ...[[41, 48], [112, 119]].map(([a, b]) => ['block', { x: [a, b], z: [106, 112.5], y: [0, 25], side: [a + 1, a + 6] }]),
    ['gable', { x: [50, 110], roof: [49.5, 110.5], zf: 106, e: 67, t: 33, rise: 3.5, over: 3, lip: 3, y0: 28, side: [54, 60] }], ['block', { x: [48, 112], z: [88.5, 93.5], y: [46, 50.5], side: [62, 66], top: [60, 44, 100, 47] }], ...barrel(24, 94)];
// the round Pokemon Center: a plinth, a ring of glass and pillars, a wide dark roof and half a ball on top of it
const dish = (() => { const o = (a, b) => oval(56, 88, a, b, 44), p = { squash: .708, z: 88, back: [22, 46], trim: .02 }; return [['pile', { ...p, stack: [[o(40, 24), 0, 6], [o(40, 24), 3, 6]], top: .95 }], ['pile', { ...p, open: true, stack: [[o(37, 20), 3, 1], [o(37, 20), 31, 6]] }],
  ['pile', { ...p, back: [18, 38], edge: -.05, blind: 9, stack: [[o(38, 22), 29, 6], [o(40, 24), 30, 6], [o(40, 24), 32, 6], [o(23, 14), 35, 6]] }], ['pile', { ...p, skin: [46, 36, 18, 8], edge: -.12, blind: 9, stack: [[18.5, 34], [20, 43], [18.9, 50], [15.4, 56], [10, 60], [5, 61.7], [1, 62.2]].map(([a, y]) => [o(a, a * .8), y, 6]) }]]; })();
// the green shop: a white frame round its dark roof, and a sign board across the front
const greenMart = [['gable', { x: [17, 79], roof: [16.5, 79.5], zf: 94, e: 63, t: 32, rise: 5, over: 1, lip: 4, side: [64, 70] }], ['block', { x: [19, 77], z: [92, 96.5], y: [18.5, 31.5], side: [70, 74], top: [30, 64, 70, 66] }]];
// The temple town. beam: a long white beam that runs north, x its left edge, rows r0..r1 of the drawing its top, from height y down to lo
const beam = (x, z0, z1, y, lo, r0, r1, o) => { const a = x, b = x + 15, m = y - 3, c = x + 3, d = x + 12; return ['flat', { ...o, faces: [[[[c, y, z0], [d, y, z0], [d, y, z1], [c, y, z1]], [[c, r0], [d, r0], [d, r1], [c, r1]], 1.05],
  [[[c, y, z0], [c, y, z1], [a, m, z1], [a, m, z0]], [[c, r0], [c, r1], [a, r1], [a, r0]], .95], [[[d, y, z1], [d, y, z0], [b, m, z0], [b, m, z1]], [[d, r1], [d, r0], [b, r0], [b, r1]], 1], [[[a, m, z0], [a, m, z1], [a, lo, z1], [a, lo, z0]], [[a + 1, r0], [a + 1, r1], [a + 2, r1], [a + 2, r0]], .78], [[[b, m, z1], [b, m, z0], [b, lo, z0], [b, lo, z1]], [[b - 1, r1], [b - 1, r0], [b - 2, r0], [b - 2, r1]], .84],
  [[[c, y, z1], [d, y, z1], [b, m, z1], [a, m, z1]], [[c, r1], [d, r1], [b, r1 + 3], [a, r1 + 3]], .98], [[[a, m, z1], [b, m, z1], [b, lo, z1], [a, lo, z1]], [[a, r1 + 3], [b, r1 + 3], [b, r1 + 6], [a, r1 + 6]], .98], [[[d, y, z0], [c, y, z0], [a, m, z0], [b, m, z0]], [[d, r1], [c, r1], [a, r1 + 3], [b, r1 + 3]], .72], [[[b, m, z0], [a, m, z0], [a, lo, z0], [b, lo, z0]], [[b, r1 + 3], [a, r1 + 3], [a, r1 + 6], [b, r1 + 6]], .7], [[[a, lo, z0], [b, lo, z0], [b, lo, z1], [a, lo, z1]], [[c, r1 + 5], [d, r1 + 5], [d, r1 + 6], [c, r1 + 6]], .5]] }]; };
const post = (x, z, d = 0, o) => ['pile', { ...o, back: [x + 2, x + 13], trim: .04, stack: [[7.6, 0], [7.6, 3], [7, 4], [7.3, 15], [7, 27], [7.6, 28], [7.6, 31]].map(([r, y]) => [oval(x + 7.5, z - 7.6, r, r, 20), y, d]) }];
const lion = (x, z) => [['block', { x: [x + 1, x + 15], z: [z + 2, z + 15], y: [0, 15], side: [x + 1, x + 4], top: [x + 2, z + 1, x + 14, z + 3] }], ['statue', { rect: [x + 1, z - 17, x + 15, z], paper: [[x + 2, z - 24, 11, 6]], z: z + 9, y: 15, deep: 6, round: .9, seated: true, both: true, plain: [x + 8, z - 6] }]];
// a row of rooms under one flat roof, a beam over every post; lions: the posts with a beast before them
const temple = (z, t, xs, lions = [], skip = -1) => { const a = xs[0] + 2, b = xs.at(-1) + 13, w = [xs[0] + 17, xs[0] + 25]; const mended = lions.flatMap(x => [[x, z - 16, 16, 11, x, z - 27], [x, z - 5, 16, 6, x, z - 27]]); return [['block', { x: [a, b], z: [t + 37, z - 3], y: [0, 30], side: w, top: null }], ['block', { x: [a - 1, b + 1], z: [t + 35, z - 2.5], y: [30, 32], side: [xs[0] + 20, xs[0] + 28], top: [a + 16, t + 4, b - 15, z - 34] }],
  ...xs.filter(x => x !== skip).flatMap(x => { const l = lions.includes(x), fix = l ? { fix: mended } : {}; return [post(x, z, 0, fix), post(x, t + 50, z - t - 50, fix), beam(x, t + 32, z + .5, 36, 30, t, z - 35), ...(l ? lion(x, z) : [])]; })]; };
// two bent beams across a path, rungs between them and half rounds below the front one. rows a and b: the tops of the two beams
const bower = (x0, x1, a, b, rungs, bells, o = {}) => { const Y = 38, X = [x0, x0 + 11, x1 - 11, x1], D = [11, 0, 0, 11], span = r => { const z = r + 2 + Y, F = []; for (let i = 0; i < 3; i++) { const [p, q] = [X[i], X[i + 1]], [u, v] = [Y - D[i], Y - D[i + 1]], P = [[p, u, z], [q, v, z], [q, v - 7, z], [p, u - 7, z]], uv = P.map(h => [h[0], h[2] - h[1]]); F.push([P, uv, 1], [[[q, v, z - 6], [p, u, z - 6], [p, u - 7, z - 6], [q, v - 7, z - 6]], [uv[1], uv[0], uv[3], uv[2]], .74], [[[p, u, z - 6], [q, v, z - 6], [q, v, z], [p, u, z]], [[p, r + D[i]], [q, r + D[i + 1]], [q, r + 2 + D[i + 1]], [p, r + 2 + D[i]]], 1.05], [[[p, u - 7, z], [q, v - 7, z], [q, v - 7, z - 6], [p, u - 7, z - 6]], [uv[3], uv[2], uv[2], uv[3]], .5]); } for (const [p, s] of [[x0, .78], [x1, .84]]) { const f = p === x0 ? [z - 6, z] : [z, z - 6]; F.push([[[p, Y - 11, f[0]], [p, Y - 11, f[1]], [p, Y - 18, f[1]], [p, Y - 18, f[0]]], [[p === x0 ? p + 1 : p - 2, r + 13], [p === x0 ? p + 2 : p - 1, r + 13], [p === x0 ? p + 2 : p - 1, r + 19], [p === x0 ? p + 1 : p - 2, r + 19]], s]); } return ['flat', { ...o, faces: F }]; };
  return [span(a), span(b), ...rungs.map(x => ['block', { ...o, x: [x, x + 3], z: [a + 40, b + 34], y: [33, 36], side: [x, x + 1], top: [x, a + 10, x + 3, b - 2] }]), ...bells.map(x => ['badge', { ...o, z: b + 2 + Y - 1, back: b + Y - 3, pts: Array.from({ length: 9 }, (_, i) => [x + Math.cos(i / 8 * Math.PI) * 6, b + 8 + Math.sin(i / 8 * Math.PI) * 6]), edge: [x, b + 11] }])]; };
const slope = { tilt: [32, 192] };
// a market stall: a cloth over a frame on four legs; crates of fruit
const stall = (x0, x1, t, z) => { const y = z - t - 16; return [['block', { x: [x0, x1], z: [z - 16, z], y: [y - 8, y], side: [x0 + 4, x0 + 12], top: null }], ['flat', { faces: [[[[x0, y, z - 16], [x1, y, z - 16], [x1, y, z], [x0, y, z]], [[x0, t], [x1, t], [x1, t + 16], [x0, t + 16]], 1.04], [[[x0, y - 7, z], [x1, y - 7, z], [x1, y - 7, z - 16], [x0, y - 7, z - 16]], [[x0 + 8, t + 18], [x0 + 9, t + 18], [x0 + 9, t + 19], [x0 + 8, t + 19]], .6]] }], ...[x0 + .5, x1 - 4.5].flatMap(x => [z - .5, z - 11.5].map(Z => ['block', { x: [x, x + 4], z: [Z - 4, Z], y: [0, y - 7], skin: [x + .5, z - 12, 3, 10] }]))]; };
const crates = (x, z, d = 24) => [['block', { x: [x + .5, x + 15.5], z: [z - d, z], y: [0, 8], side: [x + 2, x + 8] }]];
// a striped awning over a pier
const awning = t => [['block', { x: [16.5, 63.5], z: [t + 15, t + 33], y: [12, 15], side: [18, 30], top: [17, t, 63, t + 18] }], ['flat', { faces: [[[[16, 12, t + 33], [64, 12, t + 33], [64, 12, t + 15], [16, 12, t + 15]], [[20, t + 18], [21, t + 18], [21, t + 19], [20, t + 19]], .6]] }], ...[17, 60].flatMap(x => [t + 18, t + 32].map(z => ['block', { x: [x, x + 3], z: [z - 3, z], y: [0, 12], skin: [x, t + 21, 3, 10], top: null }]))];
// a field of ripe grain, in rows
const grain = (x0, x1, t, z) => { const F = [], R = r => Math.min(z - 1, r); for (let r = t; r < z - 7; r += 8) { const Z = r + 8; F.push([[[x0, 11, Z + 4], [x1, 11, Z + 4], [x1, 4, Z + 8], [x0, 4, Z + 8]], [[x0, r + 1], [x1, r + 1], [x1, R(r + 8)], [x0, R(r + 8)]], 1.02], [[[x1, 11, Z + 4], [x0, 11, Z + 4], [x0, 4, Z], [x1, 4, Z]], [[x1, r + 1], [x0, r + 1], [x0, r + 7], [x1, r + 7]], .84]); for (const [x, s] of [[x1, .84], [x0, .77]]) { const u = x === x1 ? x - 9 : x + 1, [a, c] = x === x1 ? [Z + 8, Z] : [Z, Z + 8]; F.push([[[x, 11, Z + 4], [x, 11, Z + 4], [x, 0, c], [x, 0, a]], [[u + 4, r], [u + 4, r], [u + 8, r + 7], [u, r + 7]], s]); } } const e = z + 0; F.push([[[x0, 4, e], [x1, 4, e], [x1, 0, e], [x0, 0, e]], [[x0, z - 5], [x1, z - 5], [x1, z - 1], [x0, z - 1]], .92]); return [['flat', { faces: F }]]; };
const surf = (d, t) => [['prow', { pts: [[16, 93 + d], [56, 66 + d], [96, 93 + d]], zf: 110 + d, zb: 80 + d, side: [22, 34], back: [20, 97 + d, 16, 10] }]];
// a building with a flat roof: the roof takes rows t to e, the wall e to z. wall: a strip of it for the sides; fix: what to paint over first
const slab = (x0, x1, t, e, z, wall = [x0 + 1, x0 + 7], o) => ['block', { x: [x0, x1], z: [t + z - e, z], y: [0, z - e], side: wall, ...o }];
// the same with cut corners
const octa = (x0, x1, t, e, z, f = 8, o) => ['pile', { trim: .004, stack: [[cutbox(x0, x1, t + z - e, z, f, f), 0], [cutbox(x0, x1, t + z - e, z, f, f), z - e]], ...o }];
// flats of several floors, with the machine on the roof that starts at x, row r
const flats = (x0, t, z, ac, fix = []) => { const e = t + 43, H = z - e, a = ac && x0 + ac; return [slab(x0, x0 + 77.5, t, e, z, [x0 + 8, x0 + 32], { fix: [...fix, ...(ac ? [[a - 1, t + 1, 23, 31, x0 + 20, t + 1]] : [])] }), ...(ac ? [['block', { x: [a, a + 21], z: [t + 15 + H, t + 28 + H], y: [H, H + 13], side: [a + 1, a + 4], top: [a, t + 1, a + 21, t + 15] }]] : [])]; };
// a shop under a glass roof, its awning on two posts
const glazed = (x0, x1, t, e, z, [a0, a1], r, posts) => [slab(x0, x1, t, e, z, 0, { skin: [x0 + 12, e + 5, 12, 5] }), ['block', { x: [a0, a1], z: [z, z + 5], y: [z + 5 - r - 14, z + 5 - r], side: [a0 + 2, a0 + 7], top: [a0, r, a1, r + 3] }], ...posts.map(x => ['block', { x: [x, x + 3], z: [z + 2, z + 5], y: [0, z - r - 9], side: [x, x + 3], top: null }])];
// a boathouse between four red frames, d: how far to the right in the crop
const dock = (d, n = 0) => [['gable', { x: [17 + d, 95 + d], roof: [16 + d, 96 + d], zf: 119 - n, e: 97 - n, t: 49 - n, rise: 8, over: 1, lip: 4, side: [18 + d, 26 + d] }], ...[[1, 83 - n], [96, 83 - n], [1, 115 - n], [96, 115 - n]].map(([x, r]) => ['statue', { rect: [x + d, r - 26, x + d + 15, r], paper: [[d, 16, 16, 16], [d, n ? 8 : 32, 16, 16]], z: r - 2, y: 0, deep: 2.5, round: .9, seated: true, both: true, plain: [x + d + 7, r - 22] }])];
// a league hall: x0 to x1, its foot on row z, the door at cx
const arena = (x0, x1, z, cx) => { const n = z - 103, d = cx - 72, sk = (x, y, w, h) => [x + d, y + n, w, h], R = [[x0 - 1.5, 25, 60 + n], [x1 + 1.5, 25, 60 + n], [x1 + 1.5, 25, z + 1.5], [x0 - 1.5, 25, z + 1.5]]; return [['pile', { skin: sk(87, 80, 20, 23), edge: -.5, open: true, stack: [0, 25].map(y => [cutbox(x0, x1, z - 41, z, 4, 1), y]) }], ['pile', { trim: .005, light: 1.03, stack: [[cutbox(x0 - 1.5, x1 + 1.5, 60 + n, z + 1.5, 1, 1), 25], [cutbox(x0 + 4.5, x1 - 4.5, 62.5 + n, z - 1, .1, .1), 28.5]] }], ['flat', { faces: [[R, [[60, 78.2 + n], [61, 78.2 + n], [61, 78.7 + n], [60, 78.7 + n]], .6]] }],
    ['pile', { skin: sk(59, 97, 4, 13), edge: -.5, top: 1, stack: [0, 15].map(y => [cutbox(cx - 13.5, cx + 13.5, z - 1, z + 8, 3, .1), y]) }], ['block', { x: [cx - 14, cx + 14], z: [z - 1, z + 5.5], y: [13, 28.5], side: [cx - 13, cx - 10], top: [cx - 12, 81 + n, cx + 12, 83 + n] }]]; };
// a great house: a pent roof round an upper storey under a tall ridge, a pair of white pillars at each end. d: how far down the crop it stands
const villa = (x0, x1, d = 0) => { const y = r => r + d, pier = (a, b, t, e, z) => ['block', { x: [a, b], z: [86 + d, y(z)], y: [z - e, z - 61], side: [Math.ceil(a) + 1, Math.ceil(a) + 5], top: [a, y(t), b, y(60)] }]; return [['block', { x: [x0 + 1, x1 - 1], z: [y(84), y(127)], y: [0, 25], side: [x0 + 2, x0 + 14], top: null }], ['flat', { faces: [[[[x0 + 6, 31, y(118)], [x1 - 6, 31, y(118)], [x1 - 6, 24, y(128)], [x0 + 6, 24, y(128)]], [[x0 + 6, y(87)], [x1 - 6, y(87)], [x1 - 6, y(103)], [x0 + 6, y(103)]]], [[[x1 - 6, 31, y(84)], [x0 + 6, 31, y(84)], [x0 + 6, 24, y(84)], [x1 - 6, 24, y(84)]], [[x1 - 6, y(87)], [x0 + 6, y(87)], [x0 + 6, y(103)], [x1 - 6, y(103)]], .8]] }],
    ['gable', { x: [x0 + 9, x1 - 9], roof: [x0 + 8, x1 - 8], zf: y(118), e: y(79), t: y(42), rise: 11, over: 1, lip: 4, y0: 24, side: [x0 + 20, x0 + 30] }], pier(x0, x0 + 6.5, 41, 101, 121), pier(x1 - 6.5, x1, 41, 101, 121), pier(x0 + 7, x0 + 14, 45, 87, 119.5), pier(x1 - 14, x1 - 7, 45, 87, 119.5)]; };
// the front of a great house: a porch with a glass roof and a step
const porch = (x0, x1, d = 0) => [slab(x0, x1, 88 + d, 110 + d, 136 + d, [x0 + 1, x0 + 5]), ['block', { x: [x0 - 1, x1 + 1], z: [136 + d, 144 + d], y: [0, 4], side: [x0 + 1, x0 + 9], top: [x0, 137 + d, x1, 140 + d] }]];
// the purple arch over the door of a flat; dx, dy: where
const portal = (X, Y) => [['badge', { z: 116.5 + Y, back: 110 + Y, pts: [[55, 98], [55, 92], [58, 84], [64, 79], [71, 77], [79, 79], [85, 84], [88, 92], [88, 98]].map(([x, r]) => [x + X, r + Y]), edge: [58 + X, 90 + Y] }], ...[56, 80].map(x => ['block', { x: [x + X, x + X + 7.5], z: [110 + Y, 117 + Y], y: [0, 19], side: [x + X + 1, x + X + 6], top: null }])];
// a house under a roof with a flat middle and sloping wings, its gable to the south. p: the front edge of the roof, t: the top row of its middle, c: where the chimney stands
const lodge = (p, t, z, c, back, tubs = []) => { const m = p[1][1], H = z - m; return [['prow', { pts: p, zf: z, zb: t + H, side: [p[0][0] + 4, p[0][0] + 8], back }], ...(c ? [['block', { x: c, z: [t + H + 4, t + H + 19], y: [H - 12, H + 4], side: [c[0] + 2, c[0] + 6], top: [c[0], t, c[1], t + 15] }]] : []), ...tubs.map(([a, b]) => ['block', { x: [a, b], z: [z, z + 8], y: [0, 14], side: [a + 1, a + 7], top: [a + 1, z - 7, b - 1, z - 1] }])]; };
const greens = (X, Y) => [['gable', { x: [17 + X, 79 + X], roof: [16.5 + X, 79.5 + X], zf: 94 + Y, e: 63 + Y, t: 32 + Y, rise: 5, over: 1, lip: 4, side: [64 + X, 70 + X] }], ['block', { x: [19 + X, 77 + X], z: [92 + Y, 96.5 + Y], y: [18.5, 31.5], side: [70 + X, 74 + X], top: [30 + X, 64 + Y, 70 + X, 66 + Y] }]];
export const BUILDINGS = {
  // the old town: shop, Pokemon Center, eating houses, the inn with two roofs, the gate
  'urdjlt': { ...aMart([[88, 78]]), lawn: [2, 1] },
  '19k89vr': aCenter([[24, 110]]),
  'qdn2a3': { at: [-1, -2], size: [7, 7], clear: [[1, 1, 6, 6]], parts: eatery(88, 78) },
  '1sc0m18': { at: [-1, -2], size: [7, 7], clear: [[1, 1, 6, 6]], parts: eatery(88, 94) },
  '13u99se': { at: [-2, -2], size: [9, 8], clear: [[1, 2, 8, 7]], parts: bigeatery },
  'dpv588': { at: [-2, -2], size: [9, 8], clear: [[1, 2, 8, 7]], parts: bigeatery },
  'o55brk': { at: [-1, -2], size: [7, 7], lawn: [3, 6], clear: [[1, 1, 6, 6]], parts: eatery() },
  'c6fay1': { at: [-1, -2], size: [9, 10], clear: [[1, 2, 8, 9]], parts: [...inn(143, 78, 84), ['block', { x: [17, 31], z: [139.5, 142], y: [2, 14], side: [18, 20] }], ...[19, 28].map(x => ['block', { x: [x, x + 2], z: [140, 142], y: [0, 2], side: [x, x + 2] }]), log(123.5, 141.5)] },
  '17kc9x5': { at: [-1, -1], size: [9, 15], lawn: [7, 14], clear: [[1, 1, 8, 14]], parts: [...inn(223, 62, 68), log(20, 221.5), log(123.5, 221.5)] },
  'zio4pi': { at: [-2, -5], size: [9, 9], yard: [4, 8], lawn: [4, 8], clear: [[1, 1, 8, 8]], parts: [['block', { x: [32, 112], z: [54, 127], y: [0, 30], side: [33, 39], top: null }], ['pile', { trim: .01, edge: -.1, blind: 1, stack: [[cutbox(17, 127, 46, 131, .1, .1), 29], [cutbox(27, 117, 55, 122, .1, .1), 34]] }], under(17, 127, 29, 46, 131, 101.2), ...lanterns(127), log(20, 125.5), log(124, 125.5)] },
  // the same houses in other towns
  '14u9456': aGym(),
  '1j1ze2i': aGym(),
  '1lit4yh': aGym(),
  '1vxsmts': aGym(),
  '302j73': aGym(),
  '3c48qh': aGym(),
  '19yisg1': aMart(),
  '1wucphs': aMart(),
  '2q8io0': aMart([[88, 78]]),
  '8te6pm': aMart(),
  'wcukw7': aMart(),
  '18pt9y4': aMart([], -3),
  'm1l0br': aCenter([[24, 110], [120, 110]]),
  '1ii2zxe': aCenter([], -2),
  'w5bhd6': aCenter([], -2, -3),
  '1avdm3d': aShed(32, 128, [24, 128], [25, 128]),
  '1h5k2ld': aShed(32, 128, [24, 128], [25, 128]),
  'ztem09': aShed(32, 128, [24, 128], [25, 128]),
  'ztd8pb': aShed(32, 128, [24, 128], [25, 128], [[48, 80, 112], 9, 16]),
  '1d9298q': aShed(32, 128, [24, 128], [25, 128], [[48, 80, 112], 9, 16]),
  '19zef6y': aShed(32, 128, [24, 128], [25, 128], [[48, 80, 112], 9, 16]),
  'ebzrgw': aShed(32, 128, [24, 128], [25, 128], [[48, 80, 112], 9, 16]),
  '1vvpmzw': aShed(16, 112, [112], [112]),
  '17kxb1b': aShed(16, 144, [144], [], [[32, 64, 96, 128], 9, 16]),
  '1vz1hqy': aShed(32, 160, [160], [25, 160], [[48, 80, 112, 144], 9, 16]),
  's76tca': aShed(32, 160, [24, 160], [25, 160], [[48, 80, 112, 144], 9, 16]),
  'kglozq': aShed(16, 160, [8], [], [[48, 96, 144], 14, -24]),
  '10ou7mq': at(-1, -2, 7, 7, [1, 1, 6, 6], eatery(), { lawn: [3, 6] }),
  '13rn9hf': at(-1, -2, 9, 7, [1, 2, 7, 6], eatery(0, 0, 32)),
  '1re52iv': at(-1, -2, 9, 11, [1, 2, 8, 10], [...inn(159, 78, 84), log(20, 157.5), log(124, 157.5)]),
  'qt6dii': at(-1, -2, 9, 10, [1, 2, 8, 9], [...inn(143, 78, 84), log(20, 141.5), log(124, 141.5)]),
  'q9jrh8': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'huszlq': at(-1, -2, 6, 7, [1, 2, 5, 6], greenMart),
  '1eg0rpc': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1pklrot': at(-1, -2, 7, 8, [1, 2, 5, 7], dish.map(([k, p], i) => [k, i ? p : { ...p, fix: [[80, 32, 16, 80, 16, 32, 1]] }])),
  '1q3dy15': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1sna9hc': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1snv3fz': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1v4fg68': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1yki3ga': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1ykithv': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '4gywe4': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '5068da': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '51d6s0': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '5y9vuh': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '8w9nmd': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'giqqhg': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'ia4gh': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'k28pxl': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'qifs7d': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  'y41elq': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1d5q1l4': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '2rs585': at(-1, -2, 7, 8, [1, 2, 6, 7], dish),
  '1j1pvao': at(-1, -2, 6, 7, [1, 2, 5, 6], greenMart),
  '1r5nbre': at(-1, -3, 6, 7, [1, 2, 5, 6], greenMart),
  '6oqgwk': at(-1, -3, 6, 7, [1, 2, 5, 6], greenMart),
  'fxsbc0': aCenter([], -2),
  'o5db4l': aCenter([], -2),
  'sk7n5e': aCenter([], -2),
  '1hgrsgr': aCenter([], -2),
  '1d3v3x4': { ...aCenter([], -2), lawn: [1, 3] },
  '15tid79': aCenter([], -2),
  'jgy5pm': aCenter([], -2, -3),
  'y3ckxx': at(-1, -2, 8, 7, [1, 2, 7, 7], temple(97, 20, [16, 64, 96])),
  'g8hfl1': at(-1, -2, 8, 7, [1, 2, 7, 7], temple(97, 20, [16, 48, 96])),
  'z2tgeu': at(-1, -2, 6, 9, [1, 3, 5, 8], temple(113, 36, [16, 64], [64])),
  'iz06k0': at(-1, -2, 12, 9, [1, 3, 11, 8], temple(113, 36, [16, 64, 112, 160], [16])),
  'f9ilte': { at: [-1, -2], size: [22, 10], zone: [1, 2, 20, 7], clear: [[1, 3, 11, 9], [14, 3, 21, 9], [11, 3, 14, 6, 12, 7]], parts: [...temple(129, 36, [16, 64, 112, 160], [160]), ...temple(129, 36, [224, 272, 320], [224]), ...bower(172, 228, 52, 76, [189, 205], [199])] },
  '1lae3xz': { at: [-1, -2], size: [22, 9], zone: [1, 2, 20, 6], clear: [[1, 3, 5, 8], [11, 3, 21, 8], [5, 2, 11, 5, 7, 6]], parts: [...temple(113, 36, [16, 64], [16, 64]), ...temple(113, 36, [176, 224, 272, 320], [176, 320]), ...bower(76, 180, 36, 60, [93, 109, 125, 142, 158], [104, 120, 136, 152])] },
  '13ty740': at(-1, -2, 6, 14, [1, 2, 5, 13], temple(193, 20, [16, 64], [16, 64])),
  '135awov': { at: [-1, -2], size: [9, 15], clear: [[1, 2, 8, 14, 4, 13]], ramp: [1, 2, 8, 12], parts: [...[16, 112].flatMap(x => [beam(x, 68, 225.5, 36, 30, 36, 190, slope), post(x, 225), ...[178, 130, 84].map(z => post(x, z, 225 - z, slope))]), ...[52, 100, 148].flatMap(r => bower(28, 116, r, r + 24, [47, 63, 79, 95], [55, 71, 87], slope))] },
  'jruy9y': { at: [-1, -2], size: [22, 22], clear: [[1, 2, 5, 13], [5, 2, 8, 8], [14, 2, 17, 8], [17, 2, 21, 22], [8, 2, 14, 5, 10, 8]], parts: [...temple(193, 36, [16, 64]), ...temple(113, 36, [64, 112], [], 64), ...temple(113, 36, [224, 272], [224], 272), ...temple(337, 36, [272, 320]), ...bower(123, 229, 36, 60, [141, 158, 174, 190, 206], [152, 168, 184, 200])] },
  '1347eri': { at: [-1, -2], size: [22, 27], clear: [[1, 2, 4, 17], [4, 2, 6, 8], [9, 2, 18, 8], [18, 2, 21, 26], [1, 20, 12, 26], [15, 20, 18, 26], [6, 2, 9, 5, 7, 7], [12, 20, 15, 23, 13, 24]], parts: [...temple(257, 36, [16, 48]), ...temple(113, 36, [48, 80], [80], 48), ...temple(113, 36, [144, 192, 240, 288], [], 288), ...temple(401, 36, [288, 320]), ...temple(401, 324, [16, 64, 80, 128, 176], [176]), ...temple(401, 324, [240, 288], [], 288), ...bower(92, 148, 36, 60, [109, 126], [119]), ...bower(188, 244, 324, 348, [205, 221], [215])] },
  // a basin of stone
  'qh1g69': at(-1, -1, 5, 5, [1, 1, 4, 4], [['block', { x: [19, 61], z: [36, 64], y: [0, 20], side: [20, 30] }], ['pile', { stack: [[18, 15, 20], [18, 15, 22], [13, 11, 22], [9, 8, 15]].map(([a, c, y]) => [oval(40, 50, a, c, 28), y]) }]]),
  // the tower of the temple: three roofs, the last one a pyramid with a golden spire
  '4ull1f': at(-1, -2, 9, 16, [1, 2, 8, 15], [['block', { x: [32, 112], z: [85, 223], y: [0, 30], side: [49, 55], top: null }],
    ...[[29, 227, 77], [51, 217, 87]].flatMap(([y, f, k]) => [['pile', { trim: .01, edge: -.1, blind: 1, open: true, stack: [[cutbox(17, 127, k, f, .1, .1), y], [cutbox(32, 112, k + 15, f - 13, .1, .1), y + 9]] }], under(17, 127, y, k, f, f - y - 1), ['block', { x: [32, 112], z: [k + 15, f - 13], y: [y + 8, y + 22], side: [44, 66], top: null }]]),
    ['pile', { fix: [[66, 20, 12, 36, 52, 20]], trim: .01, edge: -.1, blind: 1, stack: [[cutbox(17, 127, 97, 207, .1, .1), 73], [cutbox(71.5, 72.5, 151, 152, .1, .1), 97.5]] }], under(17, 127, 73, 97, 207, 133.2), ['pile', { back: [70, 74], stack: [[4, 96], [4, 98], [2.6, 99], [2.6, 115], [1.6, 116], [1.2, 130], [.2, 132]].map(([r, y]) => [oval(72, 151.5, r, r, 12), y]) }], ...barrel(40, 238), ...barrel(104, 238)]),
  'wt6ijj': at(-1, -2, 9, 11, [1, 2, 8, 10], [...inn(143, 78, 84), ...barrel(40, 158), ...barrel(104, 158)]),
  '1yrkqo0': { ...at(-1, -2, 10, 7, [], grain(16, 128, 48, 96)), clear: [], level: true },
  '7a60mc': { ...at(-1, -2, 10, 7, [], grain(16, 128, 32, 80)), clear: [], level: true },
  'afcd9i': at(-1, -2, 5, 9, [1, 2, 4, 8, 2, 5], [...awning(44), ...awning(108)]),
  '1pedw11': at(-1, -1, 5, 5, [1, 1, 4, 3, 2, 3], awning(28)),
  '1xh67em': { at: [0, 0], size: [1, 1], level: true, parts: [] },
  '14r6yo': at(-1, -2, 7, 6, [1, 2, 6, 5], [...stall(32, 96, 41, 78), ...barrel(24, 78)]),
  '1rg4afm': at(-1, -2, 8, 6, [1, 2, 7, 5], [...stall(32, 96, 41, 78), ...barrel(104, 78), ...crates(16, 72)]),
  '2c33b9': at(-1, -2, 8, 6, [1, 2, 7, 5], [...stall(32, 96, 41, 78), ...barrel(24, 78), ...crates(96, 72), ...crates(64, 78, 7)]),
  'hfo2ia': at(-1, -2, 9, 8, [1, 2, 8, 7], [...center([120, 110]), ...crates(16, 104)]),
  '1til9vj': at(-1, -2, 9, 9, [1, 2, 8, 8], [['gable', { fix: [[32, 102, 16, 9, 16, 102], [96, 102, 16, 9, 112, 102]], x: [17, 127], roof: [16.5, 127.5], zf: 111, e: 81, t: 40, rise: 5, over: 1, lip: 4, side: [20, 28] }], ['block', { x: [56, 88], z: [106, 113], y: [0, 24], side: [57, 60] }], ...barrel(40, 126), ...barrel(104, 126)]),
  '1jocyk9': at(-1, -2, 7, 8, [1, 2, 6, 7], surf(0)), '11h1koz': at(-1, -2, 7, 6, [1, 1, 6, 5], surf(-32)),
  'nd24ws': at(-1, -2, 9, 8, [1, 2, 8, 8], [['gable', { x: [17, 127], roof: [16, 128], zf: 111, e: 79, t: 34, rise: 12, over: 1, lip: 3, side: [19, 29] }], ['block', { x: [57, 88], z: [108, 119], y: [17, 21], side: [58, 62], top: [58, 84, 87, 97] }], ...[57, 82].map(x => ['block', { x: [x, x + 6], z: [113, 119], y: [0, 17], side: [x, x + 5] }])]),
  'apeyhk': at(-1, -2, 5, 7, [1, 2, 4, 6], [['block', { x: [17, 63], z: [50, 94], y: [0, 10], side: [18, 32] }]]),
  'p03kqo': at(-1, -2, 7, 7, [1, 2, 6, 5], [['relief', { rect: [18, 35, 94, 90], paper: [[14, 30, 8, 60], [44, 82, 24, 8], [30, 30, 50, 4]], h: 3 }], ['pile', { stack: [[25, 18, 0], [25, 18, 2], [24, 17, 9]].map(([a, c, y]) => [oval(56, 63, a, c, 30), y]) }]]),
  'ndljxg': at(-1, -2, 4, 6, [1, 3, 3, 5], [['prow', { pts: [[10, 62], [28.5, 46], [47, 61]], zf: 79, zb: 57, side: [11, 17], back: [34, 69, 12, 8] }], ['block', { x: [12, 48], z: [30, 57], y: [0, 15.9], side: [1, 9], top: [4, 2, 40, 22] }]]),
  '1g492lk': at(-1, -2, 8, 11, [1, 5, 7, 10], [['prow', { pts: [[16, 128], [17, 118], [21, 109], [27, 102], [34, 97.5], [40, 96], [46, 97.5], [53, 102], [59, 109], [63, 118], [64, 128]], zf: 158, zb: 136, side: [18, 26], back: [20, 132, 10, 20] }], ['gable', { x: [63, 111], roof: [64, 112], zf: 158, e: 128, t: 96, rise: 5, over: 0, lip: 3, side: [98, 108] }], ['statue', { rect: [20, 33, 60, 76], paper: [[2, 31, 24, 12], [50, 31, 20, 12], [2, 40, 14, 40], [64, 44, 12, 14], [20, 2, 30, 26], [18, 64, 4, 10]], z: 137, y: 58, deep: 7, both: true, plain: [34, 66] }]]),
  '9gqtkt': at(-1, -2, 11, 13, [1, 5, 10, 12], [['prow', { pts: [[26, 150], [28, 140], [33, 131], [41, 124], [50, 121], [56, 120.5], [62, 121], [71, 124], [79, 131], [84, 140], [86, 150]], zf: 187, zb: 147, side: [27, 31], back: [68, 138, 8, 8] }], ['block', { x: [86, 160], z: [146, 174], y: [0, 74], side: [90, 100], top: [90, 92, 158, 100] }], ['statue', { rect: [42, 40, 72, 79], paper: [[2, 40, 30, 40], [84, 40, 30, 36]], z: 160, y: 62, deep: 6, both: true, plain: [56, 72] }]]),
  // lava lies level
  '6cy5ku': { at: [0, 0], size: [1, 1], level: true, parts: [] }, 'bycmxl': { at: [0, 0], size: [1, 1], level: true, parts: [] }, 'ija3ov': { at: [0, 0], size: [1, 1], level: true, parts: [] },
  'krggnm': at(-1, -2, 9, 10, [1, 2, 7, 8], [['gable', { x: [17, 111], roof: [16.5, 111.5], zf: 127, e: 97, t: 41, rise: 12, over: 1, lip: 4, side: [20, 28] }], ['block', { x: [40, 72], z: [122, 129], y: [0, 25], side: [41, 44] }]]),
  'nu1abc': at(-1, -2, 9, 8, [1, 2, 8, 7], [['block', { x: [17, 126], z: [72, 111], y: [0, 31], side: [20, 32], top: [22, 50, 92, 72] }], ['block', { x: [17, 126], z: [71, 112], y: [29, 33], side: [20, 32], top: [17, 40, 126, 76] }], ['block', { x: [97, 116], z: [90, 101], y: [33, 41], side: [101, 106], top: [98, 42, 115, 52] }]]),
  // the gym, and the halls under a sheet roof with boxes on their sides
  '12g15h3': aGym(),
  '1xhr1e5': { at: [-1, -2], size: [8, 7], clear: [[1, 2, 8, 7]], parts: shed(32, 128, 111, [24, 128], [25, 128]) },
  '1gydish': { at: [-1, -2], size: [8, 7], clear: [[1, 2, 8, 7]], parts: shed(32, 128, 111, [24, 128], [25, 128]) },
  'bt0av': { at: [-2, -3], size: [9, 9], clear: [[2, 3, 8, 8]], parts: shed(32, 128, 127, [], []) },
  '19eixnm': { at: [-2, -3], size: [8, 9], clear: [[2, 3, 7, 8]], parts: shed(32, 112, 127, [112], []) },
  'trqeqk': { at: [-1, -2], size: [6, 6], clear: [[1, 2, 5, 6]], parts: [...[[17, 31], [65, 79]].flatMap(([a, b]) => [['block', { x: [a, b], z: [82, 96], y: [0, 36], side: [a + 3, a + 11], top: null }]]), ...[[16.5, 31], [65, 79.5]].map(([a, b]) => ['block', { x: [a, b], z: [84, 98], y: [37, 46], side: [a + 1, a + 8] }]),
    ['block', { x: [31, 65], z: [82, 98], y: [37, 50], side: [44, 58], top: [37, 35, 59, 50] }], ['flat', { faces: [[24, 31], [72, 65]].flatMap(([o, i]) => [[[[i, 50, 84], [i, 50, 98], [o, 46, 98], [o, 46, 84]], [[i, 38], [i, 48], [o, 52], [o, 43]], 1.02], [[[i, 50, 98], [i, 50, 98], [i, 46, 98], [o, 46, 98]], [[i, 48], [i, 48], [i, 52], [o, 52]], .98], [[[i, 50, 84], [i, 50, 84], [i, 46, 84], [o, 46, 84]], [[i, 48], [i, 48], [i, 52], [o, 52]], .7]]) }]] },
  '2i38us': { at: [0, -2], size: [8, 6], clear: [[0, 0, 7, 2]], parts: [['hall', { wall: [3, 110, 79, 43], eave: 31, top: 48, over: 3, rim: 7, rise: 3, inset: 6, roof: [1, 111], rows: [48, 41, 38, 5], cap: 0, porch: [37, 75], door: [47, 65, 62], plank: [21, 27], canopy: { x: 56, r: 18.5, z: 80, d: 10, y: 26, h: 6, row: 57, sag: 7 }, pillars: [[39, 45], [67, 73]], step: { x0: 33, x1: 79, z0: 79, z1: 95, h: 4, cut: 4, pz: 84 } }]] },
// halls with a stone gate
  '1klkdnt': { at: [0, -1], size: [12, 9], zone: [0, 1, 11, 7], parts: [['gable', { fix: [...cover(72, 104, 65, 40, 32, 4, 4), ...[16, 48, 64, 104, 112, 144].map(x => [x, 77, 16, 19, 32, 77]), ...Array.from({ length: 36 }, (_, i) => [16 + i * 4, 96, 4, 8, 4, 96])], x: [2, 174], roof: [1, 175], zf: 103, e: 64, t: 0, rise: 9, side: [32, 48] }], ['gate', { c: 88, top: 65, base: 112, back: 92 }], ...[16, 48, 112, 144].map(x => bush(x, 77, [[32, 66, 14, 29], [160, 68, 8, 30], [4, 97, 4, 6], [0, 105, 14, 6], [50, 108, 2, 4]]))] },
  '1xwidq8': { at: [0, 0], size: [11, 7], parts: [['gable', { fix: [...cover(72, 104, 65, 40, 32, 48, 8), [128, 77, 16, 19, 32, 77], [144, 77, 16, 19, 32, 77], [128, 96, 16, 8, 32, 96], [144, 96, 16, 8, 32, 96], [64, 77, 8, 27, 48, 77], [104, 77, 16, 27, 48, 77]], x: [2, 174], roof: [1, 175], zf: 103, e: 64, t: 17, rise: 7, side: [32, 48] }], ['gate', { c: 88, top: 65, base: 112, back: 92 }], ...[128, 144].map(x => bush(x, 77, [[32, 66, 14, 37], [112, 66, 14, 37], [160, 68, 8, 30], [0, 105, 14, 6], [112, 105, 14, 6]]))] },
  'qpif3y': { at: [0, 0], size: [11, 6], parts: [['gable', { fix: [...cover(72, 104, 49, 40, 32, 48, 8), [64, 61, 8, 27, 48, 61], [104, 61, 16, 27, 48, 61]], x: [2, 174], roof: [1, 175], zf: 87, e: 48, t: 0, rise: 7, side: [32, 48] }], ['gate', { c: 88, top: 49, base: 96, back: 76 }]] },
  // halls with a round canopy
  '1h0u5b6': { at: [0, 0], size: [9, 7], parts: [['gable', { fix: [...Array.from({ length: 14 }, (_, i) => [16 + i * 8, 69, 8, 18, 6, 71]), ...Array.from({ length: 14 }, (_, i) => [16 + i * 8, 87, 8, 9, 6, 87]), [48, 57, 16, 15, 32, 57], [64, 57, 16, 15, 32, 57], [80, 57, 12, 15, 32, 57]], x: [2, 142], roof: [0, 144], zf: 95, e: 56, t: 0, rise: 8, side: [24, 40] }], ...canopy(72, 95), ...[16, 32, 96, 112].map(x => bush(x, 68, [[3, 57, 10, 38], [20, 57, 10, 10], [36, 57, 10, 10], [100, 57, 10, 10], [116, 57, 10, 10], [17, 104, 30, 6]]))] },
  'bdwz0f': { at: [0, -4], size: [9, 8], yard: [4, 8], clear: [[0, 1, 9, 8]], parts: [['gable', { fix: [[48, 73, 16, 39, 112, 73], [64, 73, 16, 39, 112, 73], [80, 73, 16, 39, 112, 73], [32, 84, 16, 28, 16, 84], [96, 84, 16, 28, 112, 84]], x: [2, 142], roof: [0, 144], zf: 111, e: 72, t: 16, rise: 8, side: [112, 128] }], ...canopy(72, 111), ...[32, 96].map(x => bush(x, 85, [[16, 75, 14, 36], [112, 75, 14, 36]]))] },
  // white house with a red tower and a round room behind a terrace
  '1jyh6az': { at: [-1, -1], size: [7, 6], lawn: [6, 5], clear: [[1, 0, 6, 5]], parts: [['pile', { skin: [36, 68, 10, 4], blind: 4, edge: .3, trim: .08, stack: [[20, 0], [20, 26], [20, 36], [21.5, 36.5], [21.5, 38.5], [12, 41], [1, 43]].map(([a, y]) => [oval(55, 50, a, a / 2), y]) }], ['block', { x: [17, 58], z: [52, 73], y: [0, 25], skin: [36, 68, 10, 4] }], ['block', { x: [88, 96], z: [44, 64], y: [0, 28], skin: [36, 68, 10, 4] }], ['block', { x: [58, 88], z: [53, 79], y: [0, 45], skin: [36, 68, 10, 4], top: null }],
    ['flat', { faces: [[[72.5, 53.5, 52], [72.5, 53.5, 80], [57, 45, 80], [57, 45, 52]], [[72.5, 53.5, 80], [72.5, 53.5, 52], [89, 45, 52], [89, 45, 80]], [[72.5, 53.5, 80], [72.5, 53.5, 80], [89, 45, 80], [57, 45, 80]], [[72.5, 53.5, 52], [72.5, 53.5, 52], [57, 45, 52], [89, 45, 52]]].map((P, i) => [P, P.map(q => [Math.max(58, Math.min(87, q[0])), Math.max(1, (i === 3 ? 80 : q[2]) - q[1])]), [1.04, .98, 1, .8][i]]) }], ...[[86, 64, 95, 79], [51, 69, 62, 78]].map(rect => ['statue', { rect, paper: [[97, 68, 4, 8], [30, 75, 16, 3], [88, 60, 6, 3]], z: 79, y: 0, deep: 4, both: true, plain: [90, 72] }])] },
  // violet shops with two bays
  '4wjjqr': { at: [-1, -1], size: [7, 7], zone: [1, 1, 5, 5], parts: [['pile', { trim: .015, skin: [30, 50, 48, 4], stack: [0, 48].map(y => [[[24, 96], [88, 96], [94.5, 89], [94.5, 70], [89, 64], [23, 64], [17, 70], [17, 89]], y]) }], ...[27, 67].map(x => ['pile', { skin: [x + 5, 78, 8, 8], stack: [0, 38].map(y => [[[x + 4, 100], [x + 14, 100], [x + 18, 96], [x + 18, 92], [x, 92], [x, 96]], y]) }])] },
  '191k9h8': { at: [-1, -1], size: [6, 7], zone: [1, 1, 4, 5], parts: [['pile', { skin: [18, 50, 48, 4], stack: [0, 48].map(y => [[[16, 96], [72, 96], [79, 89], [79, 70], [73, 64], [16, 64]], y]) }], ['pile', { skin: [56, 78, 8, 8], stack: [0, 38].map(y => [[[55, 100], [65, 100], [69, 96], [69, 92], [51, 92], [51, 96]], y]) }], ['pile', { skin: [16, 78, 8, 8], stack: [0, 38].map(y => [[[16, 100], [25, 100], [29, 96], [29, 92], [16, 92], [16, 96]], y]) }]] },
  // the ribbed house by the sea
  '1sab6nb': { at: [0, -1], size: [8, 6], zone: [0, 1, 7, 4], parts: [['pile', { fix: [[66, 71, 32, 10, 45, 71, 1]], back: [17, 46], stack: [[0, 0], [0, 13], [2, 18], [6, 22], [12, 24]].map(([i, y]) => [slot(.5 + i, 111.5 - i, 36 + i, 79 - i, 21 - i * .8), y]) }]] },
  // shop under two striped roofs
  '1b0vp91': { at: [-1, -1], size: [8, 7], zone: [1, 1, 6, 5], parts: [['gable', { x: [19, 110], roof: [17, 111], zf: 95, e: 71, t: 33, rise: 6, over: 3, lip: 3, side: [50, 62], fix: [[33, 30, 16, 18, 17, 30], [49, 30, 16, 18, 17, 30], [65, 30, 16, 18, 95, 30], [81, 30, 15, 18, 95, 30], [33, 47, 63, 6, 33, 62]] }], ['gable', { x: [36, 93], roof: [34, 95], zf: 89, e: 54, t: 17, rise: 7, over: 3, lip: 4, y0: 28, side: [50, 60] }]] },
    // circus tent
  '1ghscbq': { at: [0, -2], size: [6, 7], parts: [['pile', { fix: [[45, 20, 6, 15, 39, 20]], trim: .045, back: [58, 84], stack: [[1, 0, -3], [1, 16], [.72, 19.5], [.4, 24.5], [.12, 30], [.02, 32]].map(([r, y, d]) => [oval(48, 65.5, 47.5 * r, 29 * r), y, d]) }], ['block', { x: [47, 49], z: [64.5, 66.5], y: [30, 61.5], side: [47, 49] }], ['flat', { faces: [[[[49, 61.5, 65.5], [63, 61.5, 65.5], [63, 50.5, 65.5], [49, 50.5, 65.5]], [[49, 4.5], [62, 4.5], [62, 15], [49, 15]]]] }]] },
  // round hall under a green dome
  '1my1mxi': { at: [0, -2], size: [7, 7], clear: [[0, 2, 7, 7]], parts: [['pile', { back: [83, 104], squash: .35, z: 110, open: true, stack: [[1, 0], [1, 27], [1.02, 27]].map(([r, y]) => [oval(56, 70, 55 * r, 40 * r, 40), y]) }], ['pile', { fix: [[32, 67, 50, 7, 32, 60], [32, 74, 50, 4, 32, 63], [32, 78, 50, 6, 84, 73]], blind: 8, trim: .035, squash: .35, z: 110, top: 1.06, stack: [[1.02, 27], [1.02, 32], [.96, 38], [.87, 44], [.73, 49], [.55, 52], [.3, 53], [.3, 57]].map(([r, y]) => [oval(56, 70, 55 * r, 40 * r, 40), y]) }],
    ['flat', { faces: [[[[57, 44, 113], [57, 44, 113], [81, 28, 113], [33, 28, 113]], [[57, 69], [57, 69], [80, 85], [34, 85]]], [[[34, 28, 113], [80, 28, 113], [80, 0, 113], [34, 0, 113]], [[34, 84], [80, 84], [80, 112], [34, 112]]],
      [[[57, 44, 70], [57, 44, 113], [33, 28, 113], [33, 28, 84]], [[44, 79], [56, 79], [56, 81], [44, 81]], .95], [[[57, 44, 113], [57, 44, 70], [81, 28, 84], [81, 28, 113]], [[56, 79], [70, 79], [70, 81], [56, 81]], 1], [[[34, 28, 90], [34, 28, 113], [34, 0, 113], [34, 0, 90]], [[34, 86], [47, 86], [47, 112], [34, 112]], .8], [[[80, 28, 113], [80, 28, 90], [80, 0, 90], [80, 0, 113]], [[67, 86], [80, 86], [80, 112], [67, 112]], .85]] }]] },
  // long house with round ends and ribs
  '1td5q3q': { at: [-1, -1], size: [9, 6], zone: [1, 1, 7, 4], parts: [['pile', { fix: [[82, 71, 32, 10, 61, 71, 1]], back: [33, 62], stack: [[0, 0], [0, 13], [2, 18], [6, 22], [12, 24]].map(([i, y]) => [slot(16.5 + i, 127.5 - i, 36 + i, 79 - i, 21 - i * .8), y]) }]] },
  // museum with a round tower
  'wzpl7j': { at: [-1, -2], size: [7, 8], parts: [['block', { fix: [[36, 57, 20, 39, 17, 57], [56, 57, 20, 39, 75, 57], [42, 34, 14, 22, 18, 34], [56, 34, 14, 22, 80, 34]], x: [16, 96], z: [71, 96], y: [0, 39], side: [18, 34] }], ['pile', { trim: .04, stack: [[20.5, 0], [20.5, 9], [19, 16], [17.5, 24], [14.5, 26], [14.5, 41], [13.5, 42], [13.5, 47], [14.5, 48], [12, 52], [8, 55], [6, 56]].map(([r, y]) => [oval(56, 94, r, r * .6), y]) }], ['steps', { x: [48, 64], z: [104, 112], y: 9, n: 4 }]] },
  // lighthouse
  'pbjbtc': { at: [-1, -6], size: [7, 15], zone: [1, 6, 4, 8], clear: [[1, 2, 6, 6]], parts: [['pile', { fix: [0, 1, 2, 3, 4].map(k => [34, 127 + k * 10, 45, 10, 34, 177]), back: [33, 40], stack: [[1, 0], [.97, 5], [.955, 34]].map(([k, y]) => [shrink(many([[33, 222], [80, 222], [95, 207], [95, 174], [79, 160], [33, 160], [17, 174], [17, 207]], 3), k), y]) }], ['block', { x: [40, 72], z: [214, 224], y: [0, 24], side: [40, 46] }],
    ['pile', { back: [62, 75], open: true, stack: [[oval(56, 195, 20.5, 13), 34], [oval(56, 195, 20.5, 13), 124]] }], ['pile', { trim: .06, stack: [[20.5, 120], [32, 121.5], [32, 131], [28, 131], [28, 140], [16, 141], [16, 149], [12, 149], [12, 155], [6, 156], [6.5, 159], [5, 161.5], [2, 163]].map(([r, y]) => [oval(56, 195, r, r * .7), y]) }]] },
  // stadium
  'xfko9p': { at: [-1, -2], size: [13, 13], parts: [['pile', { fix: [[87, 117, 34, 19, 87, 40], [41, 89, 15, 32, 57, 89], [152, 89, 15, 32, 137, 89]], back: [130, 165], stack: (L => [[L, 0], [L, 50], [shrink(L, .93), 50], [L.map(([x, z]) => { const t = Math.atan2((x - 104) / 86, (z - 130) / 62); return [104 + Math.sin(t) * 32, 130 + Math.cos(t) * 20]; }), 31], [L.map(([x, z]) => { const t = Math.atan2((x - 104) / 86, (z - 130) / 62); return [104 + Math.sin(t) * 29, 130 + Math.cos(t) * 17]; }), 29]])(many([[84, 192], [124, 192], [165, 177], [190, 148], [190, 104], [164, 82], [124, 68], [84, 68], [44, 82], [18, 104], [18, 148], [43, 177]], 3)) }],
    ['block', { x: [88, 120], z: [181, 184], y: [48, 66], side: [89, 92], top: [94, 119, 114, 121] }], ['flat', { faces: [[42, 54], [166, 154]].flatMap(([a, b]) => [[[[a, 75, 165], [b, 64, 165], [b, 59, 165], [a, 53, 165]], [[a, 91], [b, 101], [b, 105], [a, 111]]], [[[a + (b > a ? 3 : -3), 54, 165], [a + (b > a ? 5 : -5), 54, 165], [a + (b > a ? 5 : -5), 42, 165], [a + (b > a ? 3 : -3), 42, 165]], [[a + (b > a ? 4 : -4), 112], [a + (b > a ? 5 : -5), 112], [a + (b > a ? 5 : -5), 118], [a + (b > a ? 4 : -4), 118]]]]) }]] },
  // temple of the golden cat
  '7djjek': { at: [-1, -2], size: [9, 8], clear: [[1, 0, 8, 7]], parts: [['flat', { fix: [[48, 32, 48, 12, 48, 52], [48, 44, 48, 9, 48, 53], [32, 80, 16, 16, 48, 80], [96, 80, 16, 16, 80, 80]], faces: [[[[48, 24, 88], [96, 24, 88], [128, 0, 96], [16, 0, 96]], [[48, 64], [96, 64], [128, 96], [16, 96]], 1], [[[48, 24, 56], [48, 24, 88], [16, 0, 96], [16, 0, 48]], [[48, 32], [48, 64], [16, 96], [16, 64]], .95], [[[96, 24, 88], [96, 24, 56], [128, 0, 48], [128, 0, 96]], [[96, 64], [96, 32], [128, 64], [128, 96]], .95],
      [[[96, 24, 56], [48, 24, 56], [16, 0, 48], [128, 0, 48]], [[92, 66], [84, 66], [84, 96], [92, 96]], .75], [[[48, 24, 56], [96, 24, 56], [96, 24, 88], [48, 24, 88]], [[48, 32], [96, 32], [96, 64], [48, 64]], 1.08]] }], ['statue', { rect: [48, 4, 96, 52], paper: [[32, 4, 12, 20], [100, 4, 12, 20], [56, 54, 30, 9], [34, 52, 12, 10], [99, 36, 10, 20]], z: 71, y: 24, deep: 13, seated: true, plain: [64, 42] }], ...[32, 96].map(x => ['statue', { rect: [x, 80, x + 16, 111], paper: [[50, 82, 14, 12], [18, 100, 12, 24], [50, 98, 8, 4]], z: 107, y: 0, deep: 4, seated: true, plain: [x + 8, 104] }])] },
  '1z33lo': { at: [0, 0], size: [7, 7], clear: [[0, 0, 7, 7]], parts: [['house', { wall: [18, 95, 64, 30], high: 27, roof: [16, 96], over: 3, rise: 13, rows: [8, 18, 36, 39], side: 14, hatch: [64, 80, 8, 23, 39] }], ['dome', { x: 55.5, a: 55, b: 34, z: 75, wall: 21, high: 30, band: 5, face: 18, rim: 75, front: 13, drop: 23, oval: { r: .31, h: 9.5, y: 52 } }]] },
  // the ordinary houses that the drawing alone did not settle
  '7ufpgh': own(-1, -2, 9, 8, [1, 2, 8, 8], [octa(17, 127, 40, 80, 110), ...portal(0, 0)]),
  '1s2s47m': own(-1, -2, 7, 7, [1, 2, 6, 6], [octa(17, 95, 40, 65, 94)]),
  '1mnabkh': own(-1, -2, 13, 8, [1, 2, 12, 7], [...arena(18, 126, 103, 72), ['gable', { x: [130, 190], roof: [128.5, 191.5], zf: 95, e: 77, t: 40, rise: 7, over: 1, lip: 3, side: [132, 138] }]]),
  'v1snqw': own(-1, -2, 14, 6, [1, 2, 13, 6], [16, 80, 144].map(x => ['gable', { fix: Array.from({ length: 24 }, (_, i) => [16 + i * 8, 84, 8, 12, 60, 84]), x: [x + 2, x + 62], roof: [x + .5, x + 63.5], zf: 95, e: 77, t: 40, rise: 7, over: 1, lip: 3, side: [x + 42, x + 50] }])),
  'lth1l6': own(-1, -2, 6, 9, [1, 2, 5, 8], glazed(17, 79, 41, 84, 126, [19, 76], 105, [20, 72])), 'l9pwo3': own(-1, -2, 7, 8, [1, 2, 6, 7], glazed(17, 95, 41, 68, 110, [20, 92], 88, [21, 88])),
  'pug3cx': own(-1, -2, 7, 8, [0, 3, 7, 8, 0, 1], dock(0)), '16xt37j': own(-1, -2, 9, 8, [1, 3, 8, 8, 1, 1], dock(16)),
  'kae362': own(-1, -2, 7, 6, [1, 2, 6, 6], [['prow', { pts: [[32, 79], [36, 77], [40, 75.5], [48, 74], [56, 73], [64, 74], [72, 75.5], [76, 77], [80, 79]], zf: 90, zb: 57, side: [33, 36], back: [34, 80, 12, 8] }], ...[[24, 32], [80, 88]].map(([a, b]) => ['block', { x: [a, b], z: [59, 89], y: [0, 10], side: [a + 1, a + 7] }])]),
  'wkrdv2': own(-1, -2, 16, 9, [1, 2, 15, 8], [['gable', { x: [17, 238], roof: [16, 239], zf: 95, e: 64, t: 25, rise: 9, over: 1, lip: 4, side: [20, 44] }], slab(81, 158, 64, 96, 127, [84, 92])]),
  'uaxv8r': own(-1, -2, 13, 6, [1, 0, 12, 5], arena(18, 189, 70, 104)), 'fvuyxz': own(-1, -2, 8, 6, [1, 0, 7, 5], arena(18, 109, 70, 72), { zone: [1, 0, 7, 6] }),
  'gyzxtu': own(-1, -2, 5, 8, [1, 2, 3, 7], [slab(16, 47, 33, 79, 111, [18, 38]), ['block', { x: [47, 54], z: [67, 95], y: [15, 19], side: [48, 52], top: [47, 48, 54, 76] }], ['block', { x: [47, 55], z: [84, 106], y: [0, 3], side: [48, 53], top: [47, 81, 55, 103] }]]),
  '1dpido4': own(-1, -2, 11, 12, [1, 2, 10, 11], [['pile', { trim: .004, stack: [[[[160, 172], [160, 64], [50, 64], [17, 72], [17, 103], [33, 103], [33, 132], [17, 134], [17, 168], [21, 173]], 0], [[[160, 172], [160, 64], [52, 64], [49, 68], [49, 100], [49, 103], [49, 132], [49, 136], [49, 168], [54, 172]], 31]] }]]),
  'octlwq': own(-1, -2, 6, 6, [1, 2, 5, 5], [['gable', { fix: [[16, 80, 64, 16, 4, 20]], x: [18, 79], roof: [16.5, 79.5], zf: 92, e: 78, t: 43, rise: 8, over: 1, lip: 3, side: [20, 28] }]]),
  '12tiazn': own(-1, -2, 13, 10, [1, 2, 12, 9], [slab(17, 190, 33, 85, 143, [24, 36])]),
  '1xnopyj': own(-1, -2, 5, 7, [1, 2, 4, 6], [['gable', { x: [18, 62], roof: [16.5, 63.5], zf: 95, e: 78, t: 41, rise: 9, over: 1, lip: 3, side: [19, 25] }]]),
  '18dyt5y': own(-1, -2, 7, 10, [1, 3, 6, 9], [slab(17, 95, 49, 96, 143, [64, 74]), ['block', { x: [38, 74], z: [143, 151], y: [18, 26], side: [40, 46], top: [38, 115, 74, 124] }], ['steps', { x: [40, 72], z: [143, 151], y: 8, n: 3 }]]),
  'bhcmxb': own(-1, -2, 7, 7, [1, 2, 6, 7], [octa(17, 95, 33, 66, 95, 9), ...[[26, 45], [67, 86]].map(([a, b]) => ['block', { x: [a, b], z: [92, 99], y: [0, 24], side: [a + 1, a + 5], top: [a + 4, 73, b - 4, 76] }])]),
  '1w6jbye': own(-1, -2, 13, 9, [1, 2, 12, 8], villa(17, 191)),
  'hfjn0b': own(-1, -2, 13, 10, [1, 3, 12, 9], [...[[17, 83], [176, 83], [17, 131], [176, 131]].map(([x, q]) => ['statue', { rect: [x, q - 26, x + 15, q], paper: [[180, 16, 12, 16]], z: q - 2, y: 0, deep: 2.5, round: .9, seated: true, both: true, plain: [x + 7, q - 22] }]), ['pile', { fix: [43, 75, 107, 139].flatMap(x => Array.from({ length: 5 }, (_, i) => [x + i * 5, 44, 5, 45, 69, 44])), trim: .004, stack: [0, 46].map(y => [[[136, 151], [144, 142], [164, 142], [175, 137], [175, 106], [160, 96], [48, 96], [33, 106], [33, 137], [44, 142], [64, 142], [72, 151]], y]) }], ...[0, 32, 64, 96].flatMap(d => [['block', { x: [44.5 + d, 67.5 + d], z: [119, 133], y: [46, 54], side: [46 + d, 50 + d], top: [46 + d, 70, 66 + d, 79] }], ['block', { x: [48.5 + d, 63.5 + d], z: [110, 123], y: [46, 66], side: [50 + d, 62 + d], top: [48 + d, 44, 64 + d, 57] }]])], { zone: [0, 0, 13, 9] }),
  '1sy00t2': own(-1, -2, 11, 7, [1, 2, 10, 6], [['gable', { x: [17, 142], roof: [16, 143], zf: 95, e: 73, t: 32, rise: 9, over: 1, lip: 4, side: [20, 32] }]]),
  'yn4f6f': own(-1, -2, 12, 11, [1, 2, 11, 10], [...flats(17, 33, 143, 48), ...flats(97, 81, 159)]), 'a7nntu': own(-1, -2, 12, 11, [1, 2, 11, 10], [...flats(17, 81, 159), ...flats(97, 33, 127, 47)]), '1t4sitz': own(-1, -2, 7, 8, [1, 2, 6, 7], flats(17, 33, 111, 47)), '3j817e': own(-1, -2, 7, 8, [1, 2, 6, 7], flats(17, 33, 111)),
  'fmqdbr': own(-1, -2, 8, 12, [1, 2, 7, 11], [...flats(17, 33, 127, 47, [[33, 79, 62, 49, 49, 127]]), ...flats(33, 81, 175, 47)]),
  't8wj0a': own(-1, -2, 7, 15, [1, 2, 6, 14], [...flats(17, 33, 175, 47, [[16, 109, 79, 16, 16, 189], [16, 125, 79, 16, 16, 173], [16, 141, 79, 16, 16, 157], [16, 157, 79, 16, 16, 173], [16, 173, 79, 3, 16, 221]]), ...flats(17, 113, 223, 47)]),
  'atbz2m': own(-1, -2, 13, 10, [1, 1, 12, 9], [...villa(17, 191, -16), ...porch(81, 127)]), 'dwonxy': own(-1, -2, 11, 10, [1, 1, 10, 7], [...villa(17, 159, -16), ...porch(65, 111)], { zone: [1, 1, 9, 6] }),
  '1q1pmaq': own(-1, -2, 18, 13, [[1, 2, 10, 12], [10, 5, 17, 11]], [slab(17, 159, 57, 106, 190, [24, 48], { fix: [[47, 57, 32, 48, 20, 57], [79, 57, 32, 48, 20, 57], [111, 57, 18, 48, 20, 57]] }), ['block', { x: [48, 127], z: [140, 180], y: [84, 106], side: [58, 114], top: [48, 34, 127, 74] }], octa(161, 271, 88, 128, 158), ...portal(144, 48)]),
  '11qdput': own(-1, -2, 7, 7, [1, 2, 5, 6], [['gable', { x: [17, 79], roof: [16, 79.5], zf: 95, e: 78, t: 37, rise: 9, over: 1, lip: 3, side: [18, 22] }]]),
  'ji1d8c': own(-1, -2, 8, 7, [1, 2, 5, 6], [['prow', { pts: [[16, 78], [47.5, 62], [80, 78]], zf: 95, zb: 67, side: [18, 30], back: [18, 80, 10, 12] }]]), '1cnnqz7': own(-1, -2, 6, 8, [1, 3, 5, 7], [['prow', { pts: [[16, 94], [47.5, 78], [80, 94]], zf: 111, zb: 83, side: [18, 30], back: [18, 96, 10, 12] }]]),
  'q6g8dh': own(-1, -2, 10, 11, [1, 2, 9, 10], [['prow', { pts: [[16, 128], [24, 121], [34, 117], [50, 112], [66, 109], [92, 109], [108, 112], [124, 117], [134, 121], [143, 128]], zf: 159, zb: 95, side: [17, 19], back: [22, 126, 24, 30] }]]),
  '16ovrb7': own(-1, -2, 7, 6, [1, 0, 6, 5], [['prow', { pts: [[16, 63], [50, 45], [64, 45], [78, 52], [95, 62]], zf: 79, zb: 45, side: [18, 24], back: [36, 50, 8, 8] }]]),
  '6xgk75': own(-1, -2, 7, 8, [1, 2, 6, 7], [['prow', { pts: [[16, 86], [56, 67], [96, 86]], zf: 110.5, zb: 80, side: [18, 34], back: [18, 88, 24, 16], slate: [18, 55, 18, 20] }], ['prow', { pts: [[37, 58], [56, 46], [75, 58]], zf: 111, zb: 99, side: [39, 43], back: [18, 88, 24, 16] }]]),
  '1wnqig9': own(-1, -2, 7, 9, [1, 2, 6, 9], [['prow', { pts: [[16, 99], [55.5, 81], [95, 99]], zf: 127, zb: 82, side: [20, 26], back: [38, 92, 12, 7] }], ['prow', { pts: [[55, 110], [72, 99], [88, 110]], zf: 134, zb: 119, side: [20, 23], back: [38, 92, 12, 7] }], ['block', { x: [24, 57], z: [135, 138], y: [0, 11], side: [26, 29] }]]),
  '1yxg33x': own(-1, -2, 10, 11, [[1, 2, 5, 7], [5, 6, 9, 10]], [['gable', { x: [17, 79], roof: [16, 80], zf: 111, e: 75, t: 41, rise: 10, over: 1, lip: 3, side: [18, 23] }], ['block', { x: [49, 70], z: [90, 105], y: [43, 54], side: [51, 55], top: [49, 41, 70, 51] }], ...greens(64, 64)], { zone: [0, 0, 0, 0] }),
  'r9meoj': own(-1, -2, 7, 7, [1, 2, 6, 6], lodge([[16, 79], [40, 66], [72, 66], [95, 79]], 33, 95, [73, 86], [36, 74, 12, 4])),
  '149lvqe': own(-1, -2, 7, 8, [1, 2, 6, 8], lodge([[16, 79], [42, 66], [72, 66], [95, 79]], 33, 111, [73, 87], [48, 81, 14, 12], [[16, 47], [81, 95]])),
  '1t6uaqi': own(-1, -2, 7, 7, [1, 2, 6, 7], lodge([[16, 79], [42, 66], [72, 66], [95, 79]], 33, 95, [73, 87], [44, 74, 16, 4], [[16, 47], [81, 95]])),
  'l4lm0': own(-1, -2, 7, 7, [1, 2, 6, 6], lodge([[16, 79], [39, 67], [72, 67], [95, 79]], 36, 95, [73, 88], [44, 75, 12, 3])),
  '1r7tvcv': own(-1, -2, 8, 7, [[3, 2, 7, 6]], [...lodge([[48, 79], [72, 66], [111, 66]], 36, 95, null, [99, 79, 10, 13]), ['pile', { trim: .03, stack: [[10, 5, 0], [15, 10, 5], [15.5, 11, 10], [13, 9, 17], [8, 5, 22]].map(([p, q, y]) => [oval(32, 74, p, q, 24), y]) }]]),
  'qczpxq': own(-1, -2, 8, 8, [1, 2, 7, 7], [['prow', { pts: [[16, 79], [27, 73], [72, 73], [80, 79]], zf: 111, zb: 71, side: [19, 29], back: [20, 97, 12, 12] }], ['prow', { pts: [[79, 63], [82, 58], [104, 58], [110.5, 63]], zf: 101, zb: 71, side: [98, 104], back: [20, 97, 12, 12] }], ['steps', { x: [80, 97], z: [101, 111], y: 20, n: 5 }], ['block', { x: [97, 110.5], z: [101, 111], y: [0, 20], side: [99, 107] }], ['block', { x: [33, 48], z: [79, 91], y: [37, 48], side: [35, 39], top: [33, 33, 48, 44] }], ['statue', { rect: [50, 47, 65, 62], paper: [[30, 62, 18, 8]], z: 98, y: 38, deep: 5, round: .9, seated: true, both: true, plain: [57, 50] }]]),
  'd4eme3': own(-1, -2, 9, 7, [1, 2, 8, 6], [['gable', { x: [18, 126], roof: [16, 128], zf: 95, e: 77, t: 41, rise: 8, over: 1, lip: 3, side: [20, 28] }]]),
  's2cmpf': own(-1, -2, 4, 6, [1, 2, 3, 5], [['gable', { x: [17, 47], roof: [16, 48], zf: 79, e: 56, t: 33, rise: 7, over: 1, lip: 3, side: [24, 40] }]]),
  'e679k9': own(-1, -2, 8, 9, [1, 3, 7, 8], [slab(16, 111, 49, 124, 143, [24, 56], { fix: [[16, 125, 95, 19, 16, 60]] })]),
  '1i6j3zf': own(-1, -2, 6, 6, [1, 1, 5, 5], [['gable', { fix: [[47, 17, 26, 18, 20, 17]], x: [18, 79], roof: [16, 80], zf: 79, e: 53, t: 18, rise: 9, over: 1, lip: 3, side: [24, 30] }], ['statue', { rect: [48, 7, 73, 35], paper: [[20, 18, 24, 32], [32, 0, 16, 17]], z: 67, y: 32, deep: 8, round: .9, seated: true, both: true, plain: [60, 27] }]]),
  '10qouz4': own(-1, -2, 8, 7, [1, 2, 7, 6], [['gable', { x: [34, 95], roof: [32.5, 95.5], zf: 95, e: 77, t: 49, rise: 7, over: 1, lip: 3, side: [56, 64] }], ['block', { x: [35, 47], z: [80, 89], y: [22, 34], side: [36, 40], top: [36, 55, 46, 58] }], ['block', { x: [38, 45], z: [82, 87], y: [33, 43], side: [39, 43] }], ...[24, 104].map(x => ['pile', { back: [x - 5, x + 5], trim: .05, stack: [[oval(x, 81, 7.5, 5, 18), 0], [oval(x, 81, 7.5, 5, 18), 14], [oval(x, 81, 5, 3, 18), 18]] }])]),
  '44bs93': own(-1, -2, 7, 10, [2, 2, 6, 9], [slab(40, 88, 44, 89, 142, [41, 57]), ...[33, 88].map(x => ['block', { x: [x, x + 7], z: [98, 142], y: [0, 37], side: [x + 1, x + 6], top: [x, 61, x + 7, 104] }])]),
  '1gggxaq': own(-1, -2, 7, 11, [1, 2, 5, 10], [slab(17, 79, 33, 77, 120, [20, 44], { fix: [[16, 90, 64, 14, 16, 76], [16, 104, 64, 17, 16, 74]] }), octa(17, 79, 90, 128, 158, 7, { fix: [[64, 142, 16, 18, 32, 142, 1]] })]),
  'gneoje': own(-1, -2, 9, 16, [1, 2, 8, 15], [octa(17, 126, 66, 130, 239, 9), ['block', { x: [33, 110], z: [192, 227], y: [110, 124], side: [40, 100], top: [33, 67, 110, 103] }], ['gable', { fix: [[48, 62, 80, 16, 48, 46], [48, 78, 80, 18, 62, 46]], x: [50, 126], roof: [48.5, 127.5], zf: 95, e: 77, t: 41, rise: 7, over: 1, lip: 3, side: [70, 90] }]]),
  'ar3e93': own(-1, -2, 4, 7, [0, 2, 4, 7], [['pile', { trim: .03, stack: [[slot(1, 63, 57, 111, 22), 0], [shrink(slot(1, 63, 57, 111, 22), .94), 12], [shrink(slot(1, 63, 57, 111, 22), .78), 20], [shrink(slot(1, 63, 57, 111, 22), .5), 24]] }]]),
  '1ja7nmw': own(-1, -2, 6, 6, [1, 1, 5, 5], lodge([[16, 63], [40, 50], [79, 50]], 20, 79, null, [67, 63, 10, 13])), '1d1siy3': own(-1, -2, 6, 7, [1, 2, 5, 6], lodge([[16, 79], [40, 66], [79, 66]], 36, 95, null, [67, 79, 10, 13])),
  '1ej8h3x': own(-1, -2, 7, 7, [0, 2, 7, 6, 1, 1], dock(0, 16)), '5vlxom': own(-1, -2, 7, 7, [0, 2, 7, 6, 1, 1], dock(0, 16)),
  't23bfv': own(-1, -2, 7, 8, [1, 2, 6, 8], lodge([[16, 79], [42, 66], [72, 66], [95, 79]], 33, 111, [73, 87], [44, 81, 14, 12], [[16, 32], [64, 95]])),
  ...Object.fromEntries(['dwmwi8', '8t1rd'].map(k => [k, own(-1, -2, 9, 6, [1, 0, 8, 5], arena(18, 126, 70, 72), { zone: [1, 0, 8, 6] })])),
  // a pier of rock that reaches out from the wall behind it, as high as the land there
  '12p0ux3': own(-1, -2, 4, 6, [1, 2, 3, 6], [['block', { x: [16, 48], z: [30, 96], y: [0, 31.5], side: [18, 30], top: null }], ['flat', { faces: [0, 1, 2, 3].flatMap(r => [0, 1].map(c => [[[16 + c * 16, 31.5, 32 + r * 16], [32 + c * 16, 31.5, 32 + r * 16], [32 + c * 16, 31.5, 48 + r * 16], [16 + c * 16, 31.5, 48 + r * 16]], [[48, 48], [64, 48], [64, 64], [48, 64]], 1])) }]]),
};
// the same houses elsewhere, sometimes with a row more above them
for (const [k, of, dy = 0] of [['gjymbo', 'l4lm0'], ['tqh2q7', '7ufpgh'], ['i0lp6p', '1i6j3zf', 1], ['iypsj8', 'd4eme3'], ['1pa72kr', '1wnqig9'], ['1kje29u', '16ovrb7', 1]]) { const d = BUILDINGS[of]; BUILDINGS[k] = { ...d, at: [d.at[0], d.at[1] + dy] }; }
export const printOf = (c, W, look, rgb) => { let h = 7; for (const i of c.cells) { const p = look(i); h = (Math.imul(h, 31) + ((i / W | 0) - c.y0) * 50 + i % W - c.x0) | 0; for (let k = 0; k < 256; k += 5) h = (Math.imul(h, 31) + rgb[p[k]]) | 0; } return (h >>> 0).toString(36); };
const mend = (pic, w, fix) => { const o = pic.slice(); for (const [x, y, c, r, sx, sy, flip] of fix) for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) o[(y + j) * w + x + i] = pic[(sy + j) * w + (flip ? sx - i : sx + i)]; return o; };
export function raise(b, pic, room, put, fall = 0) {
  // every picture, repaired or not, goes into the atlas once
  const had = new Map(), mends = new Map(), store = (px, w, h) => { const k = w + ':' + h + ':' + px.join(); if (!had.has(k)) had.set(k, room(px, w, h)); return had.get(k); }, fixed = f => { const k = JSON.stringify(f); if (!mends.has(k)) mends.set(k, mend(pic, W, f)); return mends.get(k); };
  const W = b.size[0] * 16, H = b.size[1] * 16, out = (P, uv, s) => put(P.map(p => [p[0] / 16, p[1] / 16, p[2] / 16]), uv, s), m = new Mass(pic, W, H, store, out); if (!m.q) return false;
  // what stands on a slope goes down with it, from its southern end to its northern one
  const lean = ([z0, z1]) => (P, uv, s) => out(P.map(([x, y, z]) => [x, y + Math.max(0, Math.min(1, (z1 - z) / (z1 - z0))) * fall, z]), uv, s);
  for (const [k, p] of b.parts) { const go = p.tilt ? lean(p.tilt) : out, own = p.fix || p.tilt ? new Mass(p.fix ? fixed(p.fix) : pic, W, H, store, go) : m; if (own.q) KIND[k](own, p); } return true; }
