// A place designed by hand: soft ground, cliffs of broken stone, leafy trees, hedges, flower beds and water with a real shore.
// Everything is a quad of eight numbers a corner (place, u, v, material, light, 0), like the rest of the scenery.
// Materials: -5 ground (painted by the shader from the map of ways), -8 water, and -10 - colour - 32768 * stuff for a colour with a surface of its own.
import { K } from './catalog.js';
export const STUFF = { plain: 0, plaster: 1, wood: 2, tile: 3, glass: 4, brick: 5, metal: 6, leaf: 7, rock: 8, bark: 9 };
const { sin, cos, abs, min, max, hypot, floor, sqrt, PI } = Math, TAU = PI * 2;
export const rgb = h => { const n = parseInt(h, 16); return n >> 19 & 31 | (n >> 11 & 31) << 5 | (n >> 3 & 31) << 10; };
export const dice = s => { s = (s * 7919 + 13) & 0x7fffffff; const R = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff; R(); R(); return R; };
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export const noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const step = v => { v = min(1, max(0, v)); return v * v * (3 - 2 * v); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };

export class Kit {
  constructor() { this.v = []; }
  // everything made inside f stands at a place of its own, turned about its upright axis
  place(x, y, z, a, f) { const was = this.t, C = cos(a), S = sin(a); this.t = p => { const q = [x + p[0] * C + p[2] * S, y + p[1], z + p[2] * C - p[0] * S]; return was ? was(q) : q; }; f(); this.t = was; }
  round([x, y, z], r, c, stuff = 0, seg = 24, rows = 15) { const P = (i, k) => { const f = i / rows * PI, t = k / seg * TAU; return [x + sin(f) * sin(t) * r, y + cos(f) * r, z + sin(f) * cos(t) * r]; }; for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) this.q([P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)], c, stuff, [k / seg * 2, i / rows, (k + 1) / seg * 2, i / rows, (k + 1) / seg * 2, (i + 1) / rows, k / seg * 2, (i + 1) / rows]); }
  q(P, c, stuff = 0, uv = [0, 0, 1, 0, 1, 1, 0, 1], s = 1) { if (this.t) P = P.map(this.t); if (this.shift) P = P.map(p => p.map((v, i) => v + this.shift[i])); const m = -10 - c - 32768 * stuff; for (let k = 0; k < 4; k++) this.v.push(P[k][0], P[k][1], P[k][2], uv[k * 2], uv[k * 2 + 1], m, Array.isArray(s) ? s[k] : s, 0); }
  // a flat piece whose u and v are measured in squares, so that every surface has the same grain
  flat(P, c, stuff, s) { const a = hypot(...sub(P[1], P[0])), b = hypot(...sub(P[3], P[0])); this.q(P, c, stuff, [0, 0, a, 0, a, b, 0, b], s); }
  box(x0, y0, z0, x1, y1, z1, c, stuff = 0, skip = '') { const f = (P, n) => { if (!skip.includes(n)) this.flat(P, c, stuff); }; f([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], 's'); f([[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], 'n'); f([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], 'e'); f([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], 'w'); f([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 't'); if (skip.includes('!')) f([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], 'b'); }
  // a round limb from a to b
  limb(a, b, ra, rb, c, stuff = 9, n = 8) { const d = unit(sub(b, a)), e = unit(cross(d, abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), f = cross(d, e), P = (o, r, k) => { const t = k / n * TAU; return [0, 1, 2].map(i => o[i] + (e[i] * cos(t) + f[i] * sin(t)) * r); }, l = hypot(...sub(b, a)); for (let k = 0; k < n; k++) this.q([P(b, rb, k), P(b, rb, k + 1), P(a, ra, k + 1), P(a, ra, k)], c, stuff, [k / n * 2, l, (k + 1) / n * 2, l, (k + 1) / n * 2, 0, k / n * 2, 0]); }
  // a leaf: where it grows, where it points, which way the crown faces there
  leaf(p, d, side, l, w, n, c, s) { const m = p.map((v, i) => v + d[i] * l * .45), e = p.map((v, i) => v + d[i] * l), u = n[0], v = n[2] + (n[1] < 0 ? 4 : 0), t = side.map(k => k * w); this.q([p, m.map((k, i) => k + t[i]), e, m.map((k, i) => k - t[i])], c, 7, [u, v, u, v, u, v, u, v], s); }
  // a ball of shade inside a bush
  core([x, y, z], r, c, s = .5, seg = 10, rows = 6, sq = 1) { const P = (i, k) => { const f = i / rows * PI, t = k / seg * TAU; return [x + sin(f) * sin(t) * r, y + cos(f) * r * sq, z + sin(f) * cos(t) * r]; }; for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) { const f = (i + .5) / rows * PI, t = (k + .5) / seg * TAU, n = [sin(f) * sin(t), cos(f), sin(f) * cos(t)], u = n[0], v = n[2] + (n[1] < 0 ? 4 : 0); this.q([P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)], c, 7, [u, v, u, v, u, v, u, v], s); } }
  // a broken stone: a block with its corners and edges cut off by planes
  stone([x, y, z], [a, b, d], R, c, s = 1, back = null, low = -.45) {
    let F = [[[1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1]], [[1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1]], [[1, 1, 1], [1, -1, 1], [1, -1, -1], [1, 1, -1]], [[-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1]], [[-1, 1, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1]], [[1, 1, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1]]].map(P => P.map(p => p.map((v, i) => v * [a, b, d][i])));
    const cut = (n, k) => { const rim = []; F = F.map(P => { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], A = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - k, B = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] - k; if (A <= 0) o.push(p); if (A * B < 0) { const t = A / (A - B), m = p.map((v, j) => v + (q[j] - v) * t); o.push(m); rim.push(m); } }); return o; }).filter(P => P.length > 2); if (rim.length > 2) { const o = rim.reduce((s, p) => s.map((v, i) => v + p[i] / rim.length), [0, 0, 0]), e = unit(cross(n, abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), f = cross(n, e), at = p => Math.atan2((p[0] - o[0]) * f[0] + (p[1] - o[1]) * f[1] + (p[2] - o[2]) * f[2], (p[0] - o[0]) * e[0] + (p[1] - o[1]) * e[1] + (p[2] - o[2]) * e[2]); F.push(rim.sort((p, q) => at(p) - at(q))); } };
    for (let k = 0; k < 7; k++) { const t = k / 7 * TAU + R() * .7, n = unit([cos(t) / a, (R() * 1.5 - .25) / b, sin(t) / d]); cut(n, hypot(n[0] * a, n[1] * b, n[2] * d) * (.74 + R() * .2)); } { const n = unit([(R() - .5) * .7, 1, (R() - .2) * .8]); cut(n, b * (.78 + R() * .15)); }
    const t = R() * TAU, C = cos(t), S = sin(t), u = R() * 9; for (const P of F) { const Q = P.map(p => [x + p[0] * C + p[2] * S, y + p[1], z + p[2] * C - p[0] * S]); let nx = 0, ny = 0, nz = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); } const nl = hypot(nx, ny, nz); if (!nl) continue; const out = (nx * (Q[0][0] - x) + ny * (Q[0][1] - y) + nz * (Q[0][2] - z)) < 0 ? -nl : nl; if (ny / out < low || back && (nx * back[0] + nz * back[1]) / out > .3 && ny / out < .6) continue; for (let i = 1; i + 1 < Q.length; i += 2) this.q([Q[0], Q[i], Q[i + 1], Q[min(i + 2, Q.length - 1)]], c, 8, [u, 0, u, 0, u, 0, u, 0], s); } }
  get verts() { return Float32Array.from(this.v); }
}

// leaves over a clump of the crown; what is listed first is always drawn, the rest thins out with the distance
function clump(k, [x, y, z], r, n, R, C, mid, { l = .135, w = .40, low = -.55, sq = .9 } = {}) {
  for (let i = 0; i < n; i++) { const a = R() * TAU, h = low + (1 - low) * (i + R()) / n, q = sqrt(max(0, 1 - h * h)), o = [cos(a) * q, h, sin(a) * q], rr = r * (.86 + R() * .2), p = [x + o[0] * rr, y + o[1] * rr * sq, z + o[2] * rr];
    const t = unit([o[0] + (R() - .5) * 1.3, o[1] * .7 + (R() - .5) * 1.1 - .18, o[2] + (R() - .5) * 1.3]), s = unit(cross(t, unit([o[0] + .3, o[1] + R() - .5, o[2] - .2]))), g = unit(sub(p, mid)), N = unit([o[0] * .55 + g[0] * .6, o[1] * .55 + g[1] * .6 + .1, o[2] * .55 + g[2] * .6]), up = (p[1] - mid[1]) * .35 + h * .35 + R() * .5;
    k.leaf(p, t, s, l * (.75 + R() * .5), l * w, N, C[max(0, min(C.length - 1, floor((up + .25) * C.length)))], .62 + .42 * step((h + .7) / 1.3) + R() * .1); }
}
// what lies wholly inside one of the balls of a crown is never seen
const inner = (v, balls, sq = .9) => { const o = [], in1 = (x, y, z) => balls.some(([b, r]) => hypot(x - b[0], (y - b[1]) / sq, z - b[2]) < r); for (let i = 0; i < v.length; i += 32) { let hid = true; for (let j = 0; j < 32 && hid; j += 8) hid = in1(v[i + j], v[i + j + 1], v[i + j + 2]); if (!hid) for (let j = 0; j < 32; j++) o.push(v[i + j]); } return o; };
const mixed = (parts, R) => { const all = parts.flatMap(k => { const o = []; for (let i = 0; i < k.v.length; i += 32) o.push(k.v.slice(i, i + 32)); return o; }); for (let i = all.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [all[i], all[j]] = [all[j], all[i]]; } return all.flat(); };
// a plant in layers: the whole body and its leaves for nearby, and two simpler bodies, each with some larger leaves, for far away.
// lod: [first piece, how many] of near, far and farthest; shade: what throws the shadow
const layers = (k, leaves, far, last) => { const n = k.v.length, some = (c, g) => { const o = leaves.slice(0, c * 32); for (let i = 0; i < o.length; i += 32) { const m = [0, 1, 2].map(j => (o[i + j] + o[i + 16 + j]) / 2); for (let k = 0; k < 32; k += 8) for (let j = 0; j < 3; j++) o[i + k + j] = m[j] + (o[i + k + j] - m[j]) * g; } return o; }, L = leaves.length / 32, a = some(L * .1 | 0, 1.5), b = some(L * .035 | 0, 2.4), at = [0, n, leaves.length, far.v.length, a.length, last.v.length, b.length].map(v => v / 32); for (let i = 1; i < 7; i++) at[i] += at[i - 1];
  return { verts: Float32Array.from([k.v, leaves, far.v, a, last.v, b].flat()), base: n / 32, near: n / 32 + L, shade: [at[2], far.v.length / 32], far: [at[2], (far.v.length + a.length) / 32], last: [at[4], (last.v.length + b.length) / 32] }; };
const GREEN = { round: ['41652c', '4c7430', '5a8436', '6c943e', '86a84c'], fresh: ['46703a', '54803e', '648f44', '78a04c', '92b45c'], deep: ['2c5634', '35643a', '427440', '548548', '6e9a54'] };

export function tree(seed, { H = 2.7, wide = 1.06, tone = 'round', many = 1050 } = {}) {
  const R = dice(seed), k = new Kit(), leaves = new Kit(), C = GREEN[tone].map(rgb), bark = rgb('6a4c34'), bend = [(R() - .5) * .16, 0, (R() - .5) * .16], t1 = H * .46, top = [bend[0], t1, bend[2]];
  k.limb([0, -.05, 0], [bend[0] * .4, t1 * .45, bend[2] * .4], .19, .125, bark); k.limb([bend[0] * .4, t1 * .45, bend[2] * .4], top, .125, .09, bark);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R(); k.limb([cos(a) * .3, -.04, sin(a) * .3], [cos(a) * .08, .24, sin(a) * .08], .035, .09, bark, 9, 5); }
  const mid = [bend[0], H * .6, bend[2]], balls = [[[bend[0], H * .70, bend[2]], wide * .66]]; const n = 5 + (R() * 2 | 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * .6, d = wide * (.44 + R() * .12); balls.push([[bend[0] + cos(a) * d, H * (.48 + R() * .1), bend[2] + sin(a) * d], wide * (.42 + R() * .12)]); } balls.push([[bend[0] + (R() - .5) * .3, H * .87, bend[2] + (R() - .5) * .3], wide * .4]);
  for (const [p, r] of balls) { k.core(p, r * .80, C[1], .55, 8, 4, .9); if (p[1] < H * .6) k.limb(top, p, .05, .025, bark, 9, 5); }
  const solid = balls.map(([p, r]) => [p, r * .67]); k.v = inner(k.v, solid);
  const sum = balls.reduce((s, b) => s + b[1] ** 2, 0); for (const [p, r] of balls) clump(leaves, p, r, many * r * r / sum | 0, R, C, mid, { l: .2 }); leaves.v = inner(leaves.v, solid);
  const crown = (q, seg, rows, limbs) => { q.limb([0, -.05, 0], top, .17, .09, bark, 9, limbs); for (const [p, r] of balls) q.core(p, r * .84, C[1], .6, seg, rows, .9); q.v = inner(q.v, balls.map(([p, r]) => [p, r * .55])); return q; };
  return layers(k, mixed([leaves], R), crown(new Kit(), 6, 3, 4), crown(new Kit(), 5, 2, 3));
}
export function pine(seed, { H = 2.5, wide = .66 } = {}) {
  const R = dice(seed), k = new Kit(), leaves = new Kit(), C = GREEN.deep.map(rgb); k.limb([0, -.05, 0], [0, H * .9, 0], .11, .02, rgb('5c4230')); const T = 7, solid = [];
  for (let i = 0; i < T; i++) { const f = i / (T - 1), y = .42 + f * (H - .62), r = wide * (1 - f * .84), n = 22 - i * 2; k.core([0, y + .04, 0], r * .62, C[0], .6, 8, 4, .7); solid.push([[0, y + .04, 0], r * .62 * .85]); for (let j = 0; j < n * 3; j++) { const a = R() * TAU, q = .45 + R() * .55, o = [cos(a), 0, sin(a)], p = [o[0] * r * q * .8, y + .16 - q * .2 + R() * .08, o[2] * r * q * .8]; leaves.leaf(p, unit([o[0], -.45 + R() * .25, o[2]]), unit([-o[2], (R() - .5) * .5, o[0]]), .24, .075, unit([o[0], .7, o[2]]), C[min(4, (q * 2 + f * 1.5 + R()) | 0)], .7 + q * .35); } }
  k.v = inner(k.v, solid, .7); leaves.v = inner(leaves.v, solid, .7);
  const cone = (seg, n) => { const q = new Kit(); q.limb([0, -.05, 0], [0, H * .9, 0], .11, .02, rgb('5c4230'), 9, 4); for (let i = 0; i < n; i++) { const f = i / (n - 1), y = .42 + f * (H - .62); q.core([0, y + .04, 0], wide * (1 - f * .84) * .7, C[0], .65, seg, 3, .7 * T / n); } return q; };
  return layers(k, mixed([leaves], R), cone(6, 5), cone(5, 3));
}
export function bush(seed, { r = .52, H = .74, blooms = 0, many = 420 } = {}) {
  const R = dice(seed), k = new Kit(), leaves = new Kit(), C = GREEN.fresh.map(rgb), mid = [0, H * .3, 0], balls = [[[0, H * .46, 0], r * .8], [[-.2, H * .36, .1], r * .62], [[.22, H * .38, .06], r * .6], [[.03, H * .36, -.2], r * .62]];
  for (const [p, q] of balls) k.core(p, q * .80, C[1], .55, 8, 4); const base = k.v.length / 32; for (const [p, q] of balls) clump(leaves, p, q, many * q * q / .75 | 0, R, C, mid, { l: .15, low: -.3 });
  for (let i = 0; i < blooms; i++) { const a = R() * TAU, h = .25 + R() * .7, q = sqrt(1 - h * h); flower(leaves, [cos(a) * q * r, H * .3 + h * r * .92, sin(a) * q * r], unit([cos(a) * q, h, sin(a) * q]), .055, rgb(R() < .6 ? 'f8f4e4' : 'f8d870'), rgb('f0b840'), R); }
  return { verts: Float32Array.from(k.v.concat(mixed([leaves], R))), base };
}
// an open flower: five petals and a middle
function flower(k, p, n, r, c, mid, R) { const e = unit(cross(n, abs(n[1]) > .9 ? [1, 0, .2] : [0, 1, 0])), f = cross(n, e), a0 = R() * TAU, N = unit([n[0] * .4, 1, n[2] * .4]); for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU, d = [0, 1, 2].map(j => e[j] * cos(a) + f[j] * sin(a) + n[j] * .28), s = [0, 1, 2].map(j => -e[j] * sin(a) + f[j] * cos(a)); k.leaf(p, unit(d), s, r * 1.25, r * .52, N, c, 1.02 + R() * .12); } const o = p.map((v, i) => v + n[i] * r * .22); k.leaf(o.map((v, i) => v - e[i] * r * .3), e, f, r * .6, r * .3, N, mid, 1.15); }
export function bed(seed, hue = ['e8483c', 'f06848', 'd83040']) {
  const R = dice(seed), k = new Kit(), g = GREEN.round.map(rgb); for (let i = 0; i < 46; i++) { const a = R() * TAU, d = sqrt(R()) * .36, o = [cos(a), 0, sin(a)]; k.leaf([o[0] * d, 0, o[2] * d], unit([o[0] * .7, .9 + R() * .5, o[2] * .7]), unit([-o[2], 0, o[0]]), .2 + R() * .12, .035, unit([o[0] * .5, 1, o[2] * .5]), g[1 + (R() * 3 | 0)], .8 + R() * .3); }
  const base = k.v.length / 32; for (let i = 0; i < 11; i++) { const a = i * 2.4 + R() * .5, d = sqrt((i + .5) / 11) * .36, x = cos(a) * d, z = sin(a) * d, h = .26 + R() * .14, n = unit([x * 1.3, 1, z * 1.3 + .25]); k.limb([x * .8, 0, z * .8], [x, h, z], .009, .007, g[1], 0, 3); flower(k, [x, h, z], n, .085 + R() * .02, rgb(hue[i % hue.length]), rgb('f8d048'), R); }
  return { verts: k.verts };
}
export function tuft(seed) { const R = dice(seed), k = new Kit(), g = GREEN.fresh.map(rgb); for (let i = 0; i < 15; i++) { const a = R() * TAU, o = [cos(a), 0, sin(a)], d = R() * .1; k.leaf([o[0] * d, 0, o[2] * d], unit([o[0] * (.35 + R() * .5), 1, o[2] * (.35 + R() * .5)]), unit([-o[2], 0, o[0]]), .2 + R() * .2, .022, unit([o[0] * .4, 1, o[2] * .4]), g[1 + (R() * 4 | 0)], .85 + R() * .25); } return { verts: k.verts }; }

// which squares hold what, by the colours of the game's own ground
function ways(w, m) {
  const { W, H, id, T, kind, beh, hard, tree } = m, S = 8, out = new Uint8Array(W * H * S * S * 4), memo = new Map(), N = W * H;
  const sort = c => { const r = c & 31, g = c >> 5 & 31, b = c >> 10 & 31; return b > r + 7 && b > g + 1 ? 2 : r > b + 7 && g > b + 5 && r >= g - 1 ? 1 : g > 26 && r > 20 && b > 22 ? 0 : g > r + 3 && g >= b ? 3 : r > 22 && r > g + 2 && r > b + 5 && g > 16 && g - b < 7 ? 4 : -1; };
  const look = b => { if (!memo.has(b)) { const p = w.compose(T, b, [0, 1]), q = new Int8Array(S * S), n = [0, 0, 0, 0, 0]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = sort(T.rgb[p[y * 2 * 16 + x * 2]]); q[y * S + x] = k; if (k >= 0) n[k]++; } memo.set(b, { q, n }); } return memo.get(b); };
  const wet = i => beh[i] >= 0x10 && beh[i] <= 0x1b || kind[i] === K.wet, open = i => kind[i] === K.floor && !hard[i] && !tree[i] && !wet(i), R = W * S, f = [0, 1, 2, 3].map(() => new Float32Array(N * S * S)), bare = i => kind[i] === K.cliff && look(id[i]).n[4] > 40, high = m.h;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let b = open(i) || bare(i) ? i : -1; if (b < 0) { let best = 9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy, j = Y * W + X, d = hypot(dx, dy) + (X < 0 || Y < 0 || X >= W || Y >= H || Math.abs(high[j] - high[i]) < .5 ? 0 : 1.2); if (X < 0 || Y < 0 || X >= W || Y >= H || !open(j) && !bare(j) || d >= best) continue; const n = look(id[j]).n; if (!bare(j) && n[3] + n[0] + n[1] < 50) continue; best = d; b = j; } }
    const p = b < 0 ? null : look(id[b]), whole = b >= 0 && bare(b) ? 4 : b !== i && p ? (p.n[0] > 36 ? 0 : p.n[1] > 36 ? 1 : 3) : -1; for (let q = 0; q < S; q++) for (let r = 0; r < S; r++) { const k = wet(i) ? 2 : whole >= 0 ? whole : p ? p.q[q * S + r] : 3, o = (y * S + q) * R + x * S + r; if (k >= 0 && k !== 3) f[k === 4 ? 3 : k][o] = 1; } }
  // soft edges: twice over a small window
  for (const a of f) for (let n = 0; n < 2; n++) for (const [d, len, lines] of [[1, R, H * S], [R, H * S, R]]) { const t = new Float32Array(len), r = 3; for (let l = 0; l < lines; l++) { const o = d === 1 ? l * R : l; let s = 0; for (let i = -r; i < len; i++) { if (i + r < len) s += a[o + (i + r) * d]; if (i - r - 1 >= 0) s -= a[o + (i - r - 1) * d]; if (i >= 0) t[i] = s / (2 * r + 1); } for (let i = 0; i < len; i++) a[o + i * d] = t[i]; } }
  for (let i = 0; i < N * S * S; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = min(255, f[k][i] * 255 + .5);
  return { d: out, W: R, H: H * S, bare, at: (x, y, k) => f[k][max(0, min(H * S - 1, y * S | 0)) * R + max(0, min(R - 1, x * S | 0))], wet };
}

const grown = new Map(), grow = (key, make) => { if (!grown.has(key)) grown.set(key, { ...make(), shared: key }); return grown.get(key); };
export function craft(w, m, land, own) {
  const { W, H, h, id, beh, kind, hard, tree: wood, ramp } = m, k = new Kit(), way = ways(w, m), bare = way.bare, N = W * H, high = new Float32Array(N), R = dice(77), inst = [], lip = [];
  const stair = i => kind[i] === K.stairs || ramp?.has(i); for (let i = 0; i < N; i++) high[i] = h[i];
  const ground = (P, s = 1) => { for (const p of P) k.v.push(p[0], p[1], p[2], 0, 0, -5, s, 0); };
  // a finely cut square: what is flat in it is laid in as few pieces as possible
  const sheet = (P, n) => { const m = n + 1, done = new Uint8Array(n * n), even = (a, b, y) => { const o = b * m + a; return !done[b * n + a] && abs(P[o][1] - y) < 1e-3 && abs(P[o + 1][1] - y) < 1e-3 && abs(P[o + m][1] - y) < 1e-3 && abs(P[o + m + 1][1] - y) < 1e-3; };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { if (done[b * n + a]) continue; const y = P[b * m + a][1]; let u = 1, v = 1; if (even(a, b, y)) { while (a + u < n && even(a + u, b, y)) u++; grow: for (; b + v < n; v++) for (let q = 0; q < u; q++) if (!even(a + q, b + v, y)) break grow; for (let r = 0; r < v; r++) done.fill(1, (b + r) * n + a, (b + r) * n + a + u); } const o = b * m + a; ground([P[o], P[o + u], P[o + v * m + u], P[o + v * m]]); } };
  const rock = ['8c6450', '9c7460', '7c5444', 'a88470', '745048'].map(rgb);
  // how far a place on a high square is from the low land beside it, and how low that is
  const edgy = new Uint8Array(N); for (let i = W + 1; i < N - W - 1; i++) for (const d of [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W]) if (high[i + d] < high[i] - .5 || stair(i + d)) { edgy[i] = 1; break; }
  const near = (x, z, i) => { if (!edgy[i]) return [9, high[i]]; const X = i % W, Y = i / W | 0; let d = 9, lo = high[i]; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b || X + a < 0 || Y + b < 0 || X + a >= W || Y + b >= H) continue; const j = (Y + b) * W + X + a; if (high[j] > high[i] - .5 || stair(j)) continue; const e = hypot(max(X + a - x, 0, x - X - a - 1), max(Y + b - z, 0, z - Y - b - 1)); if (e < d) d = e; lo = min(lo, high[j]); } return [d, lo]; };
  const shore = (x, z, i) => { const X = i % W, Y = i / W | 0; let d = 9; const q = (n, v) => way.wet(n) ? 9 : v, c = 1.1, dx = min(q(i - 1, x - X), q(i + 1, X + 1 - x)), dz = min(q(i - W, z - Y), q(i + W, Y + 1 - z)); d = c - hypot(max(c - dx, 0), max(c - dz, 0)); if (d >= c) d = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = (Y + b) * W + X + a; if (!a || !b || way.wet(j)) continue; d = min(d, hypot(max(X + a - x, 0, x - X - a - 1), max(Y + b - z, 0, z - Y - b - 1))); } return d; };
  const level = (x, z, i) => { if (way.wet(i)) return high[i] - .62 * step((shore(x, z, i) + (noise(x * 1.5, z * 1.5) - .5) * .62 - .12) / .75) ; const [d, lo] = near(x, z, i); if (d > 1.2) return high[i]; const t = (d + (noise(x * 2.1, z * 2.1) - .5) * .2 - .05) / .36; return lo + (high[i] - lo) * step(t); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (kind[i] === K.empty) continue; if (stair(i)) continue;
    const e = way.wet(i) || near(x + .5, y + .5, i)[0] < .8; if (!e) { ground([[x, high[i], y], [x + 1, high[i], y], [x + 1, high[i], y + 1], [x, high[i], y + 1]]); continue; }
    const n = 7, P = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const X = x + a / n, Z = y + b / n; P.push([X, level(X, Z, i), Z]); } sheet(P, n);
    if (way.wet(i)) for (const p of [[[x, high[i] - .22, y], [x + 1, high[i] - .22, y], [x + 1, high[i] - .22, y + 1], [x, high[i] - .22, y + 1]]]) for (const q of p) k.v.push(...q, 0, 0, -8, 1, 0);
    // where the water drops, it falls, and it foams where it lands
    if (way.wet(i)) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const j = (y + dy) * W + x + dx; if (j < 0 || j >= N || !way.wet(j) || high[j] > high[i] - .5) continue; const e = dx ? [[x + (dx > 0), y], [x + (dx > 0), y + 1]] : [[x, y + (dy > 0)], [x + 1, y + (dy > 0)]], n = 6, rise = high[i] - high[j], at = t => [.34 * sqrt(t), high[i] - .2 - t * (rise + .1)]; for (let r = 0; r < n; r++) { const [o0, y0] = at(r / n), [o1, y1] = at((r + 1) / n); for (const [q, o, Y, t] of [[e[0], o0, y0, r / n], [e[1], o0, y0, r / n], [e[1], o1, y1, (r + 1) / n], [e[0], o1, y1, (r + 1) / n]]) k.v.push(q[0] + dx * o, Y, q[1] + dy * o, 5, t, -8, 1, 0); } for (const [q, o] of [[e[0], .1], [e[1], .1], [e[1], 1.3], [e[0], 1.3]]) k.v.push(q[0] + dx * o, high[j] - .2, q[1] + dy * o, 9, o / 1.3, -8, 1, 0); }
    // a low ledge one can jump down from
    if (kind[i] === K.cliff && beh[i] >= 0x38 && beh[i] <= 0x3b && high[i + W] > high[i] - .5) for (let c = 0; c < 3; c++) { const t = (c + .5 + (R() - .5) * .3) / 3; k.stone([x + t, high[i] + .06, y + .62 + (R() - .5) * .1], [.24 + R() * .05, .17 + R() * .07, .2], R, rock[R() * 5 | 0], .95); if (R() < .6) lip.push([x + R(), high[i], y + .38]); }
    // bare rock is never quite flat
    if (bare(i) && near(x + .5, y + .5, i)[0] > .6 && R() < .3) { const a = .08 + R() * R() * .26; k.stone([x + R(), high[i] + a * .2, y + R()], [a * 1.3, a * .7, a], R, rock[R() * 5 | 0], 1.05); }
    if (own?.rocks?.has(id[i])) { const grey = ['a8acb0', '90969e', 'bcbec0'].map(rgb); for (const [a, b, s] of [[.75, .9, .42], [1.3, 1.05, .34], [1.0, 1.35, .28], [.5, 1.3, .16]]) k.stone([x + a + (R() - .5) * .1, high[i] - .24 + s * .3, y + b], [s * 1.05, s * (.85 + R() * .4), s * .9], R, grey[R() * 3 | 0]); }
    // stones along the foot of a slope and at the water's edge
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const fx = dx ? (dx > 0 ? x + 1 : x) : 0, fz = dy ? (dy > 0 ? y + 1 : y) : 0;
      if (!way.wet(i) && high[j] < high[i] - .5 && !stair(j)) { const lo = high[j], rise = high[i] - lo; for (let r = 0; r * .52 < rise; r++) for (let c = 0; c < 2; c++) { const t = (c + .5 + (r & 1 ? .5 : 0) + (R() - .5) * .3) / 2, back = .09 + r * .17 + R() * .05, a = .3 + R() * .1, b = .3 + R() * .08; k.stone([dx ? fx - dx * back : x + t, lo + .16 + r * .46, dy ? fz - dy * back : y + t], [a, b, .24 + R() * .1], R, rock[R() * 5 | 0], .9 + R() * .2, [-dx, -dy], r ? -.75 : -.3); } for (let c = 0; c < 3; c++) { const t = R(), b = .34 + R() * .16; if (way.at(fx || x + t, fz || y + t, 3) < .3) lip.push([dx ? fx - dx * b : x + t, high[i], dy ? fz - dy * b : y + t]); } if (R() < .4) { const a = .07 + R() * .1; k.stone([dx ? fx + dx * (.15 + R() * .2) : x + R(), lo + .03, dy ? fz + dy * (.15 + R() * .2) : y + R()], [a, a * .8, a], R, rock[R() * 5 | 0]); } }
      if (way.wet(i) && !way.wet(j)) for (let c = 0; c < 3; c++) { if (R() < .3) continue; const a = .07 + R() * R() * .22, t = R(); k.stone([dx ? fx - dx * (.02 + R() * .16) : x + t, high[i] - .1 + a * .3, dy ? fz - dy * (.02 + R() * .16) : y + t], [a * 1.2, a * .8, a], R, rgb(['a09c90', '8c8880', 'b4ac9c'][R() * 3 | 0])); } } }
  // what stood on the old ground stays, except for what is made anew here
  const keep = [], V = land.verts; for (let i = land.floor * 8; i < V.length; i += 32) { const x = (V[i] + V[i + 16]) / 2, z = (V[i + 2] + V[i + 18]) / 2; if (own) continue; for (let j = 0; j < 32; j++) keep.push(V[i + j]); }
  // stairs keep their own steps
  for (let i = 0; i < land.floor * 8; i += 32) { const x = floor((V[i] + V[i + 16]) / 2), z = floor((V[i + 2] + V[i + 18]) / 2 - .001); if (stair(z * W + x) && !own) for (let j = 0; j < 32; j++) keep.push(V[i + j]); }
  // stairs of stone, whichever way they lead
  if (own?.stairs) for (let i = 0; i < N; i++) { const r = ramp?.get(i); if (!r || ramp.has(i - 1)) continue; let n = 1; while (ramp.has(i + n)) n++; const x = i % W, y = i / W | 0; if (r[0] > r[1]) own.stairs(k, x, x + n, y, r[1], r[0]); else if (r[1] > r[0]) k.place(x + n / 2, 0, y + .5, PI, () => own.stairs(k, -n / 2, n / 2, -.5, r[0], r[1])); }
  own?.build?.(k, { h, W, kind });
  const sets = new Map(), put = (key, make, x, y, z) => { if (!sets.has(key)) sets.set(key, { key, ...grow(key, make), pos: [] }); sets.get(key).pos.push(x, y, z); };
  for (const g of land.inst) { const kindOf = g.key.startsWith('tree2') ? 'tree' : g.key.startsWith('tree3') ? 'pine' : g.key.startsWith('round') ? 'bush' : g.key.startsWith('bloom') ? 'bed' : ''; if (!kindOf) { if (!own?.own && !own?.props?.(k, g)) inst.push(g); continue; }
    for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2], v = hash(x, z) * 5 | 0, dx = (hash(z, x) - .5) * .16; if (kindOf === 'tree') put('ctree' + v, () => tree(v + 3, { H: [2.7, 2.95, 2.5, 3.1, 2.75][v], wide: [1.06, 1.1, 1.12, 1.02, 1.08][v], tone: ['round', 'fresh', 'round', 'deep', 'fresh'][v] }), x + dx, y, z); else if (kindOf === 'pine') put('cpine' + v % 2, () => pine(v % 2 + 9), x, y, z); else if (kindOf === 'bush') put('cbush' + v % 3, () => bush(v % 3 + 20, { blooms: v % 3 === 1 ? 12 : 4 }), x, y, z); else put('cbed' + v % 3, () => bed(v % 3 + 40), x, y, z); } }
  // loose tufts where the grass meets the ways
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (kind[i] !== K.floor || hard[i] || wood[i] || stair(i) || way.wet(i)) continue; for (let c = 0; c < 3; c++) { const X = x + R(), Z = y + R(), p = way.at(X, Z, 0) + way.at(X, Z, 1); if (p > .12 && p < .45 && near(X, Z, i)[0] > .5) { const v = R() * 3 | 0; put('ctuft' + v, () => tuft(60 + v), X, high[i], Z); } } }
  for (const [x, y, z] of lip) { const v = R() * 3 | 0; put('ctuft' + v, () => tuft(60 + v), x, y - .02, z); }
  for (const s of sets.values()) { s.pos = Float32Array.from(s.pos); inst.push(s); }
  const verts = new Float32Array(k.v.length + keep.length); verts.set(k.v); verts.set(keep, k.v.length);
  return { ...land, verts, count: verts.length / 8, inst, ways: { d: way.d, W: way.W, H: way.H }, crafted: true };
}
