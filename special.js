// Single things that no recipe can describe, put together by hand from the measures and the colours of their drawing.
// x to the east, y up, z to the south, in pixels; a point is drawn in row z - y.
import { rise } from './props.js';
const TAU = Math.PI * 2;
class Kit {
  constructor(a, store, emit) { this.a = a; this.q = store(a.px, a.w, a.h); this.emit = emit; }
  c(x, y) { return this.a.px[y * this.a.w + x]; }
  put(P, c, s) { this.emit(P.map(p => [p[0] / 16, rise(p[1]) / 16, p[2] / 16]), c, s); }
  // with the drawing itself: u, v of the four corners are a rectangle
  pic(P, [u0, v0, u1, v1], s) { const q = this.q; this.put(P, [q.x + u0, q.y + v0, q.x + u1, q.y + v1], s); }
  // rings of a lathe: [radius, y] from the top down, colour per step; kx, kz the half axes for radius 1
  turn(x, z, kx, kz, L, C, n = 24, from = 0, to = n) { for (let j = 0; j < L.length - 1; j++) { const [r0, y0] = L[j], [r1, y1] = L[j + 1]; if (C[j] === null) continue; const up = (r1 - r0) / (Math.hypot((r1 - r0) * kx, y0 - y1) || 1) * kx; for (let i = from; i < to; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, p = (r, y, t) => [x + Math.sin(t) * r * kx, y, z + Math.cos(t) * r * kz]; this.put([p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a)], C[j], up > .7 ? 1.04 : .84 + .14 * Math.cos(m) + .05 * Math.sin(m) + up * .12); } } }
  box(x0, x1, y0, y1, z0, z1, c, top = c) { const q = (P, k, s) => this.put(P, k, s); q([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], c, 1); q([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], c, .84); q([[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], c, .72); q([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], c, .78); q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, 1.05); }
}
export const SPECIAL = {
  // the professor's machine: a round basin on four bent legs with three balls in it, and a lens on a column behind it
  basin(a, store, emit) { const k = new Kit(a, store, emit), X = 22, INK = k.c(6, 42), GREY = k.c(20, 50), DUSK = k.c(31, 50), WHITE = k.c(22, 46), BLUE = k.c(22, 44), DEEP = k.c(12, 40), PALE = k.c(17, 18), RED = k.c(13, 32), DARK = k.c(19, 34);
    for (const d of [-1, 1]) for (const [z, far] of [[36, 15], [52, 11]]) { const q = (u, v) => d < 0 ? [X - v, X - u] : [X + u, X + v]; k.box(...q(far - 1, 20), 6, 9, z - 1.5, z + 2, DUSK, GREY); k.box(...q(16.5, 21), 1, 9, z - 2, z + 2.5, DUSK, GREY); k.box(...q(16.3, 21.2), 0, 1.2, z - 2.2, z + 2.7, INK); }
    k.turn(X, 44, 16, 13, [[1, 9.2], [1, 8.2], [1, 1], [.97, 0]], [WHITE, GREY, INK], 28); k.turn(X, 44, 16, 13, [[.86, 9.2], [1, 9.2]], [WHITE], 28); k.turn(X, 44, 16, 13, [[.84, 7.4], [.86, 9.2]], [PALE], 28); k.turn(X, 44, 16, 13, [[0, 7.4], [.3, 7.4], [.6, 7.4], [.84, 7.4]], [DEEP, DEEP, BLUE], 28);
    for (const [x, z] of [[15.5, 45], [28.5, 45], [22, 50.5]]) { const R = 4.1, y = 11, L = [], C = []; for (let i = 0; i <= 10; i++) { const h = (i / 10 - .5) * Math.PI; L.push([Math.cos(h), y - Math.sin(h) * R]); if (i < 10) C.push(i < 4 ? RED : i < 6 ? INK : WHITE); } k.turn(x, z, R, R, L, C, 14); k.turn(x, z, 1.3, 1, [[0, y + .1], [1, y + .1]], [null], 4); k.box(x - 1.2, x + 1.2, y - 1.2, y + 1.2, z + R - .6, z + R + .35, WHITE); k.turn(x - 1, z + .4, 1.1, .9, [[0, y + R + .05], [1, y + R + .02]], [WHITE], 6); void DARK; }
    // the column with its panel
    k.box(X - 12, X + 12, 7, 16.2, 27, 38, GREY); k.pic([[X - 12, 16.2, 38.1], [X + 12, 16.2, 38.1], [X + 12, 9, 38.1], [X - 12, 9, 38.1]], [X - 12, 24, X + 12, 28.9], 1); k.box(X - 13.5, X - 11, 7, 16.2, 30, 39, GREY); k.box(X + 11, X + 13.5, 7, 16.2, 30, 39, DUSK);
    // the head: the lens lies on it as it was drawn
    k.turn(X, 32, 14.5, 11, [[1, 23.2], [1, 22.4], [1, 17], [.94, 15.8]], [WHITE, PALE, INK], 28); k.turn(X, 32, 14.5, 11, [[0, 15.8], [.94, 15.8]], [INK], 28); k.turn(X, 32, 14.5, 11, [[.72, 23.2], [1, 23.2]], [GREY], 28);
    k.turn(X, 32, 14.5, 11, [[.66, 24.4], [.74, 24.4], [.76, 23.2]], [BLUE, BLUE], 28); const n = 18; for (let j = 0; j < n; j++) { const v = -1 + 2 * j / n, e = -1 + 2 * (j + 1) / n, w = Math.sqrt(1 - ((v + e) / 2) ** 2); k.pic([[X - 9.6 * w, 24.5, 32 + v * 7.3], [X + 9.6 * w, 24.5, 32 + v * 7.3], [X + 9.6 * w, 24.5, 32 + e * 7.3], [X - 9.6 * w, 24.5, 32 + e * 7.3]], [X - 9.6 * w, 9 + v * 7.2, X + 9.6 * w, 9 + e * 7.2], 1.05); }
    for (const x of [-1.6, 1.6]) k.box(X + x - .5, X + x + .5, 17, 23, 42.6, 43.3, WHITE); },
};
