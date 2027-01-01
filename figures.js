// Characters as solid figures: the front, back and side pictures of one pose are carved into a body that can be walked around.
// Local axes: x to the right as seen from the front, y up, z towards where the figure looks. 16 units of the picture = 1 square.
export class Figures {
  constructor() { this.cache = new Map(); }
  picture(u8, src, w, h, flip) { const p = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const b = u8[src + ((y >> 3) * (w >> 3) + (x >> 3)) * 32 + (y & 7) * 4 + ((x & 7) >> 1)]; p[y * w + (flip ? w - 1 - x : x)] = x & 1 ? b >> 4 : b & 15; } return p; }
  // the black line around a drawing is not part of the body: it takes the colour just inside it
  clean(p, w, h, lum) { const o = p.slice(), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? p[y * w + x] : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at(x, y); if (!c || lum[c] > 24) continue; let sx = 0, sy = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!at(x + a, y + b)) { sx -= a; sy -= b; } if (!sx && !sy) continue; let best = 0; for (const [a, b] of [[sx, sy], [sx, 0], [0, sy], [2 * sx, 2 * sy]]) { if (!a && !b) continue; const k = at(x + a, y + b); if (k && lum[k] > 24) { best = k; break; } } if (best) o[y * w + x] = best; }
    return o; }
  has(f, b, s, tag) { return this.cache.has(f.src + ',' + b.src + ',' + s.src + ',' + tag); }
  get(u8, f, b, s, w, h, lum, tag) {
    const key = f.src + ',' + b.src + ',' + s.src + ',' + tag; let m = this.cache.get(key); if (m) { this.cache.delete(key); this.cache.set(key, m); return m; }
    m = this.carve(this.picture(u8, f.src, w, h, f.flip), this.picture(u8, b.src, w, h, b.flip), this.picture(u8, s.src, w, h, s.flip), w, h, lum); this.cache.set(key, m);
    if (this.cache.size > 240) { const k = this.cache.keys().next().value; const old = this.cache.get(k); old.drop?.(); old.a = null; old.live = false; this.cache.delete(k); } return m;
  }
  // a drawing as it is: one pose stands upright as a thin sheet, corners cut fine, every colour the game's own
  sheet(u8, f, w, h) { const key = 'sheet,' + f.src + ',' + f.flip; let m = this.cache.get(key); if (m) { this.cache.delete(key); this.cache.set(key, m); return m; }
    const P = this.fine(this.picture(u8, f.src, w, h, f.flip), w, h), W = w * 2, H = h * 2, v = []; let foot = 0; P.forEach((c, i) => { if (c) foot = (i / W | 0) + 1; }); const used = new Uint8Array(P.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = P[y * W + x]; if (!c || used[y * W + x]) continue; let e = x + 1; while (e < W && P[y * W + e] === c && !used[y * W + e]) e++; let b = y + 1; for (; b < H; b++) { let ok = true; for (let k = x; k < e && ok; k++) ok = P[b * W + k] === c && !used[b * W + k]; if (!ok) break; } for (let j = y; j < b; j++) used.fill(1, j * W + x, j * W + e);
      for (const [X, Y] of [[x, b], [e, b], [e, y], [x, y]]) v.push((X - W / 2) / 32, (foot - Y) / 32, 0, c, 0, -4, 1, 0); }
    m = { verts: Float32Array.from(v), quads: v.length / 32, flat: true }; this.cache.set(key, m); return m; }
  // the long dark lines inside a drawing are folds, not paint: they take the colour beside them, one shade darker (+16); small dark spots are eyes and stay
  folds(p, w, h, lum) { const o = p.slice(), seen = new Uint8Array(w * h); for (let i = 0; i < p.length; i++) { if (seen[i] || !p[i] || lum[p[i]] > 24) continue; const L = [i]; seen[i] = 1; for (let n = 0; n < L.length; n++) { const x = L[n] % w, y = L[n] / w | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b, k = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[k] || !p[k] || lum[p[k]] > 24) continue; seen[k] = 1; L.push(k); } }
    if (L.length < 6) continue; for (const k of L) { const n = new Map(); let best = 0, m = 0; for (const [a, b, q] of [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1], [2, 0, 1], [-2, 0, 1], [0, 2, 1], [0, -2, 1]]) { const X = k % w + a, Y = (k / w | 0) + b, c = X >= 0 && Y >= 0 && X < w && Y < h ? p[Y * w + X] : 0; if (!c || lum[c] <= 24) continue; const v = (n.get(c) || 0) + q; n.set(c, v); if (v > m) { m = v; best = c; } } if (best) o[k] = best + 16; } } return o; }
  // twice as fine: a corner that the drawing steps over is cut off
  fine(p, w, h) { const o = new Uint8Array(w * h * 4), at = (x, y) => p[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = p[y * w + x], a = at(x, y - 1), b = at(x + 1, y), d = at(x - 1, y), e = at(x, y + 1), k = (y * 2) * w * 2 + x * 2; o[k] = d === a && d !== e && a !== b ? a : c; o[k + 1] = a === b && a !== d && b !== e ? b : c; o[k + w * 2] = e === d && e !== b && d !== a ? d : c; o[k + w * 2 + 1] = b === e && b !== a && e !== d ? b : c; } return o; }
  // the black line around a drawing is two fine pixels wide and belongs to nobody: see clean
  carve(F0, B0, S0, w, h, lum) { const q = P => this.fine(this.folds(this.clean(P, w, h, lum), w, h, lum), w, h); return this.body(q(F0), q(B0), q(S0), w * 2, h * 2, lum, 2); }
  body(F, B, S, w, h, lum, U) {
    const N = w, on = new Uint8Array(w * h * N), I = (x, y, z) => (y * w + x) * N + z, span = (P, y) => { let a = -1, b = -1; if (y >= 0 && y < h) for (let x = 0; x < w; x++) if (P[y * w + x]) { if (a < 0) a = x; b = x; } return a < 0 ? null : [a, b + 1]; };
    const fr = [], sr = []; for (let y = 0; y < h; y++) { fr.push(span(F, y)); sr.push(span(S, y)); }
    const near = (l, y) => { for (let d = 0; d < 4 * U; d++) { if (l[y - d]) return y - d; if (l[y + d]) return y + d; } return -1; }, col = new Uint8Array(w * h * N);
    for (let y = 0; y < h; y++) { const f = fr[y]; if (!f) continue; const sy = near(sr, y); if (sy < 0) continue; const s = sr[sy], fw = (f[1] - f[0]) / 2, mx = (f[0] + f[1]) / 2, sw = Math.min((s[1] - s[0]) / 2, fw * 1.6 + 1.5 * U), mz = (s[0] + s[1]) / 2;
      let ra = -1, rb = -1; for (let x = f[0]; x < f[1]; x++) { if (!F[y * w + x]) continue; if (x >= rb) { ra = rb = x; while (rb < f[1] && F[y * w + rb]) rb++; } const u = Math.abs(x + .5 - mx) / (fw + .01), rw = (rb - ra) / 2, own = rb - ra < f[1] - f[0] ? (rw * 1.5 + .8 * U) * Math.sqrt(Math.max(.2, 1 - ((x + .5 - (ra + rb) / 2) / (rw + .6 * U)) ** 2)) : 99, d = Math.min(own, Math.max(.9 * U, sw * Math.pow(1 - Math.pow(u, 2.5), 1 / 2.5))); /* ears, arms and legs are round by themselves */ for (let k = s[0]; k < s[1]; k++) { if (Math.abs(k + .5 - mz) > d || !S[sy * w + k] && s[1] - s[0] > 3 * U && sr[sy] && !S[Math.max(0, sy - 1) * w + k]) continue; on[I(x, y, w - 1 - k)] = 1; } } }
    // faces, coloured by the picture taken from that side
    const has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < N && on[I(x, y, z)], pick = (P, y, x, l) => { const c = P[y * w + x]; if (c) return c; for (let d = 1; d < 9 * U; d++) { if (P[y * w + x - d] && x - d >= 0) return P[y * w + x - d]; if (P[y * w + x + d] && x + d < w) return P[y * w + x + d]; } return l; };
    const mid = new Float32Array(h); for (let y = 0; y < h; y++) { let a = 0, n = 0; for (let x = 0; x < w; x++) for (let z = 0; z < N; z++) if (on[I(x, y, z)]) { a += z; n++; } mid[y] = n ? a / n : N / 2; } let zc = 0, zn = 0; for (let y = h >> 1; y < h; y++) if (fr[y]) { zc += mid[y] + .5; zn++; } zc = zn ? zc / zn : N / 2;
    // every corner of the blocks becomes a point of a skin, which is then drawn smooth
    let np = 0, nf = 0; const ids = new Int32Array((w + 1) * (h + 1) * (N + 1)).fill(-1), K = 16 * U; let P = new Float32Array(3 * 4096), ring = new Int32Array(6 * 4096).fill(-1), fq = new Int32Array(4 * 4096), fc = new Int16Array(3 * 4096); const more = (A, v = 0) => { const B = new A.constructor(A.length * 2); if (v) B.fill(v); B.set(A); return B; };
    const id = (x, y, z) => { const k = (y * (w + 1) + x) * (N + 1) + z; let i = ids[k]; if (i < 0) { i = ids[k] = np++; if (np * 3 > P.length) { P = more(P); ring = more(ring, -1); } P[i * 3] = (x - w / 2) / K; P[i * 3 + 1] = (h - y) / K; P[i * 3 + 2] = (z - zc) / K; } return i; }, tie = (a, b) => { for (let k = a * 6; k < a * 6 + 6; k++) { if (ring[k] === b) return; if (ring[k] < 0) { ring[k] = b; return; } } };
    const face = (x, y, z, a, b, c, d) => { if (nf * 4 + 4 > fq.length) { fq = more(fq); fc = more(fc); } const q = [a, b, c, d]; for (let i = 0; i < 4; i++) { const u = q[i], v = q[i + 1 & 3]; tie(u, v); tie(v, u); fq[nf * 4 + i] = u; } fc[nf * 3] = x; fc[nf * 3 + 1] = y; fc[nf * 3 + 2] = z; nf++; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < N; z++) { if (!on[I(x, y, z)]) continue;
      if (!has(x, y, z + 1)) face(x, y, z, id(x, y, z + 1), id(x + 1, y, z + 1), id(x + 1, y + 1, z + 1), id(x, y + 1, z + 1));
      if (!has(x, y, z - 1)) face(x, y, z, id(x + 1, y, z), id(x, y, z), id(x, y + 1, z), id(x + 1, y + 1, z));
      if (!has(x + 1, y, z)) face(x, y, z, id(x + 1, y, z + 1), id(x + 1, y, z), id(x + 1, y + 1, z), id(x + 1, y + 1, z + 1));
      if (!has(x - 1, y, z)) face(x, y, z, id(x, y, z), id(x, y, z + 1), id(x, y + 1, z + 1), id(x, y + 1, z));
      if (!has(x, y - 1, z)) face(x, y, z, id(x, y, z), id(x + 1, y, z), id(x + 1, y, z + 1), id(x, y, z + 1));
      if (!has(x, y + 1, z) && y < h - 1) face(x, y, z, id(x, y + 1, z + 1), id(x + 1, y + 1, z + 1), id(x + 1, y + 1, z), id(x, y + 1, z)); }
    const blend = (A, k, own) => { const B = new Float32Array(np * 3); for (let i = 0; i < np; i++) { let a = 0, b = 0, c = 0, m = 0; for (let j = i * 6; j < i * 6 + 6 && ring[j] >= 0; j++) { const r = ring[j] * 3; a += A[r]; b += A[r + 1]; c += A[r + 2]; m++; } const t = i * 3; if (own) { B[t] = A[t] + a * k; B[t + 1] = A[t + 1] + b * k; B[t + 2] = A[t + 2] + c * k; } else { B[t] = A[t] + (a / m - A[t]) * k; B[t + 1] = Math.max(0, A[t + 1] + (b / m - A[t + 1]) * k); B[t + 2] = A[t + 2] + (c / m - A[t + 2]) * k; } } return B; };
    P = P.slice(0, np * 3); for (let n = 0; n < 8; n++) P = blend(P, n & 1 ? -.34 : .5);
    let M = new Float32Array(np * 3); for (let f = 0; f < nf; f++) { const a = fq[f * 4] * 3, b = fq[f * 4 + 1] * 3, c = fq[f * 4 + 2] * 3, d = fq[f * 4 + 3] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], tx = P[d] - P[b], ty = P[d + 1] - P[b + 1], tz = P[d + 2] - P[b + 2], X = uy * tz - uz * ty, Y = uz * tx - ux * tz, Z = ux * ty - uy * tx; for (const i of [a, b, c, d]) { M[i] -= X; M[i + 1] -= Y; M[i + 2] -= Z; } }
    // spread the directions a little, so that the light runs softly over the body
    for (let n = 0; n < 4; n++) M = blend(M, .6, true);
    const v = new Float32Array(nf * 32); let k = 0; for (let f = 0; f < nf; f++) { const x = fc[f * 3], y = fc[f * 3 + 1], z = fc[f * 3 + 2]; let a = 0, b = 0; for (let i = 0; i < 4; i++) { a += M[fq[f * 4 + i] * 3]; b += M[fq[f * 4 + i] * 3 + 2]; }
      // painted by the picture that was taken from where this piece of skin looks
      const sy = Math.max(0, near(sr, y)), c0 = F[y * w + x], c = Math.abs(a) > Math.abs(b) * 1.15 ? pick(S, sy, w - 1 - z, c0) : b > 0 ? c0 : pick(B, y, w - 1 - x, c0), dim = c > 15 ? .72 : 1;
      for (let i = 0; i < 4; i++) { const r = fq[f * 4 + i] * 3, l = Math.hypot(M[r], M[r + 1], M[r + 2]) || 1; v[k++] = P[r]; v[k++] = P[r + 1]; v[k++] = P[r + 2]; v[k++] = c & 15; v[k++] = 0; v[k++] = -3; v[k++] = (.93 + .17 * M[r + 1] / l + .06 * M[r + 2] / l - .05 * Math.abs(M[r] / l)) * dim; v[k++] = 0; } }
    return { verts: v, quads: nf };
  }
}
