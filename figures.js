// Characters as solid figures: the front, back and side pictures of one pose are carved into a body that can be walked around.
// Local axes: x to the right as seen from the front, y up, z towards where the figure looks. 16 units of the picture = 1 square.
export class Figures {
  constructor() { this.cache = new Map(); }
  picture(u8, src, w, h, flip) { const p = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const b = u8[src + ((y >> 3) * (w >> 3) + (x >> 3)) * 32 + (y & 7) * 4 + ((x & 7) >> 1)]; p[y * w + (flip ? w - 1 - x : x)] = x & 1 ? b >> 4 : b & 15; } return p; }
  // the black line around a drawing is not part of the body: it takes the colour just inside it
  clean(p, w, h, lum) { const o = p.slice(), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? p[y * w + x] : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at(x, y); if (!c || lum[c] > 24) continue; let sx = 0, sy = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!at(x + a, y + b)) { sx -= a; sy -= b; } if (!sx && !sy) continue; let best = 0; for (const [a, b] of [[sx, sy], [sx, 0], [0, sy], [2 * sx, 2 * sy]]) { if (!a && !b) continue; const k = at(x + a, y + b); if (k && lum[k] > 24) { best = k; break; } } if (best) o[y * w + x] = best; }
    return o; }
  get(u8, f, b, s, w, h, lum, tag) {
    const key = f.src + ',' + b.src + ',' + s.src + ',' + tag; let m = this.cache.get(key); if (m) { this.cache.delete(key); this.cache.set(key, m); return m; }
    m = this.carve(this.picture(u8, f.src, w, h, f.flip), this.picture(u8, b.src, w, h, b.flip), this.picture(u8, s.src, w, h, s.flip), w, h, lum); this.cache.set(key, m);
    if (this.cache.size > 90) { const k = this.cache.keys().next().value; this.cache.get(k).drop?.(); this.cache.delete(k); } return m;
  }
  carve(F0, B0, S0, w, h, lum) {
    const F = this.clean(F0, w, h, lum), B = this.clean(B0, w, h, lum), S = this.clean(S0, w, h, lum), N = w, on = new Uint8Array(w * h * N), I = (x, y, z) => (y * w + x) * N + z, span = (P, y) => { let a = -1, b = -1; if (y >= 0 && y < h) for (let x = 0; x < w; x++) if (P[y * w + x]) { if (a < 0) a = x; b = x; } return a < 0 ? null : [a, b + 1]; };
    const fr = [], sr = []; for (let y = 0; y < h; y++) { fr.push(span(F, y)); sr.push(span(S, y)); }
    const near = (l, y) => { for (let d = 0; d < 4; d++) { if (l[y - d]) return y - d; if (l[y + d]) return y + d; } return -1; }, col = new Uint8Array(w * h * N);
    for (let y = 0; y < h; y++) { const f = fr[y]; if (!f) continue; const sy = near(sr, y); if (sy < 0) continue; const s = sr[sy], fw = (f[1] - f[0]) / 2, mx = (f[0] + f[1]) / 2, sw = Math.min((s[1] - s[0]) / 2, fw * 1.6 + 1.5), mz = (s[0] + s[1]) / 2;
      let ra = -1, rb = -1; for (let x = f[0]; x < f[1]; x++) { if (!F[y * w + x]) continue; if (x >= rb) { ra = rb = x; while (rb < f[1] && F[y * w + rb]) rb++; } const u = Math.abs(x + .5 - mx) / (fw + .01), rw = (rb - ra) / 2, own = rb - ra < f[1] - f[0] ? (rw * 1.5 + .8) * Math.sqrt(Math.max(.2, 1 - ((x + .5 - (ra + rb) / 2) / (rw + .6)) ** 2)) : 99, d = Math.min(own, Math.max(.9, sw * Math.pow(1 - Math.pow(u, 2.5), 1 / 2.5))); /* ears, arms and legs are round by themselves */ for (let k = s[0]; k < s[1]; k++) { if (Math.abs(k + .5 - mz) > d || !S[sy * w + k] && s[1] - s[0] > 3 && sr[sy] && !S[Math.max(0, sy - 1) * w + k]) continue; on[I(x, y, w - 1 - k)] = 1; } } }
    // faces, coloured by the picture taken from that side
    const v = [], has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < N && on[I(x, y, z)], pick = (P, y, x, l) => { const c = P[y * w + x]; if (c) return c; for (let d = 1; d < 9; d++) { if (P[y * w + x - d] && x - d >= 0) return P[y * w + x - d]; if (P[y * w + x + d] && x + d < w) return P[y * w + x + d]; } return l; };
    const mid = new Float32Array(h); for (let y = 0; y < h; y++) { let a = 0, n = 0; for (let x = 0; x < w; x++) for (let z = 0; z < N; z++) if (on[I(x, y, z)]) { a += z; n++; } mid[y] = n ? a / n : N / 2; } let zc = 0, zn = 0; for (let y = h >> 1; y < h; y++) if (fr[y]) { zc += mid[y] + .5; zn++; } zc = zn ? zc / zn : N / 2;
    const X = x => (x - w / 2) / 16, Y = y => (h - y) / 16, Z = z => (z - zc) / 16, face = (P, c, s) => { for (const p of P) v.push(X(p[0]), Y(p[1]), Z(p[2]), c, 0, -3, s, 0); };
    const soft = (x, y, z) => { let a = 0, b = 0, c = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (has(x + i, y + j, z + k)) { a -= i; b += j; c -= k; } const n = Math.hypot(a, b, c) || 1; return .9 + .17 * b / n + .05 * c / n - .04 * Math.abs(a / n); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < N; z++) { if (!on[I(x, y, z)]) continue; const zz = z > mid[y], sy = Math.max(0, near(sr, y)), fc = F[y * w + x], front = () => zz ? fc : pick(B, y, w - 1 - x, fc), side = () => pick(S, sy, w - 1 - z, fc); let sh = 0; const crown = () => { const n = {}; let best = fc, m = 0; for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) { const X0 = zz ? x + i : w - 1 - x + i, c = X0 >= 0 && X0 < w && y + j < h ? (zz ? F : B)[(y + j) * w + X0] : 0; if (c && (n[c] = (n[c] || 0) + 1 + (lum[c] > 24 ? .5 : 0)) > m) { m = n[c]; best = c; } } return best; }, L = () => sh ||= soft(x, y, z);
      if (!has(x, y, z + 1)) face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], front(), L());
      if (!has(x, y, z - 1)) face([[x + 1, y, z], [x, y, z], [x, y + 1, z], [x + 1, y + 1, z]], front(), L() * .97);
      if (!has(x + 1, y, z)) face([[x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1]], side(), L() * .97);
      if (!has(x - 1, y, z)) face([[x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z]], side(), L() * .97);
      if (!has(x, y - 1, z)) face([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], crown(x, y, z), L() * 1.04);
      if (!has(x, y + 1, z) && y < h - 1) face([[x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z]], front(), .74); }
    return { verts: new Float32Array(v), quads: v.length / 32 };
  }
}
