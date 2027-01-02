// The houses of the towns outside the first one: which plan stands where, by the address of the map.
import { E, rgb } from './joinery.js';
import { sign } from './pallet.js';
import { green, heal, shop, dome, arena, store, pickets, plaque, notice } from './halls.js';
import { PLANS } from './plans.js';
import { PLOTS } from './plots.js';
const { floor, ceil, min, max } = Math;
const wide = boxes => boxes.map(b => b.map(v => v + E));
// the ground a house stands on: what people walk on just in front of it
const ground = (p, x, y, { h, W, kind }) => { const row = p.deck !== undefined ? y + E + p.deck : y + E + ceil(p.y[2] - .2), n = {}; let best = null; for (let r = row; r < row + 2 && best === null; r++) for (let i = x + E + floor(p.x[0]); i < x + E + ceil(p.x[1]); i++) { const j = r * W + i; if (kind[j] !== 0) continue; const v = h[j].toFixed(2); n[v] = (n[v] ?? 0) + 1; if (best === null || n[v] > n[best]) best = v; } if (best !== null) return +best; const at = h[(row - 1) * W + x + E + 1]; return at ?? 0; };
// A house whose back would stand on squares people walk behind it: its depth is drawn in, the front stays.
const tuck = (k, from, front, back, g) => { const v = k.v.a, n = k.v.length; let z0 = 1e9; for (let i = from; i < n; i += 8) if (v[i + 1] > g + .05 && v[i + 1] < g + 1.3) z0 = min(z0, v[i + 2]); const s = (front - back) / (front - z0); if (s < 1) for (let i = from + 2; i < n; i += 8) if (v[i] < front) v[i] = front + (v[i] - front) * s; };
const town = list => { const all = list.split(';').map(s => { const [n, x, y, b] = s.split(' '); return [PLANS[n], +x, +y, b]; }); const plot = ([p, x, y]) => { const c = p.clear ?? [-.3, -.1, .35, 1.1]; return [x + p.x[0] + c[0], y + min(p.y[0], floor(p.y[0]) ) + c[1], x + p.x[1] + c[2], y + p.y[2] + c[3]]; }, boxes = wide(all.filter(([p]) => p.things).map(plot)); return { clear: wide(all.map(plot)), props(k, g) { const P = g.pos; if (!boxes.length || !P?.length) return false; const keep = []; for (let i = 0; i < P.length; i += 3) if (!boxes.some(b => P[i] > b[0] && P[i] < b[2] && P[i + 2] > b[1] && P[i + 2] < b[3])) keep.push(P[i], P[i + 1], P[i + 2]); if (keep.length === P.length) return false; g.pos = keep; return !keep.length; }, build(k, o) { for (const [p, x, y, b] of all) { const from = k.v.length, g = ground(p, x, y, o); k.shift = [E, g, E]; p.make(k, x, y, p); if (b) tuck(k, from, y + E + (p.face ?? p.y[2] - .05), y + E + +b + .08, g); } k.shift = null; } }; };
export const HOMES = {
  0x08f11be8: { clear: wide([[23.7, 2.4, 29.3, 8.3], [7.5, 5, 15.5, 11.1], [29.7, 7, 35.4, 11.9], [24.7, 15, 29.4, 19.4], [14.7, 19, 19.4, 23.4], [33.7, 16, 37.3, 20.3], [27.9, 19.4, 36.2, 27.6], [16.7, 26, 20.3, 31.4]]),
    props: (k, g) => { if (g.key === 'sq3') { for (let i = 0; i < g.pos.length; i += 3) sign(k, g.pos[i], g.pos[i + 1], g.pos[i + 2] - .25); return true; } return /^(post2[35]|rail2[35]|sq245|made352|thing1395)/.test(g.key); },
    build(k) { k.shift = [E, 0, E]; pickets(k, [8.05, 4.72], [18.55, 4.72]); pickets(k, [18.55, -1.3], [18.55, 4.2]); plaque(k, 16.47, 10.62); notice(k, 19.5, 16.62); { const from = k.v.length; heal(k, 26.5, 5.45, 2.42); tuck(k, from, 7.15 + E, 4.08 + E, 0); } arena(k, 8.05, 9.85); green(k, 30.08, 10.75, 4.84, 2.68, { door: true, win: 2.5 }); green(k, 25.08, 18.9, 3.86, 2.82, { win: 1.45 }); green(k, 15.08, 22.9, 3.86, 2.82, { win: 1.45 }); shop(k, 34.07, 19.6, 2.86, 2.5); green(k, 29.08, 21.8, 4.84, 2.1, { rise: .95, win: 1.8 }); dome(k, 32, 24.45, 4.0, 2.5); store(k, 17.1, 30.85); k.shift = null; } }
};
for (const L in PLOTS) HOMES[L] ??= town(PLOTS[L]);
// what the comparison of drawings did not find: towers that run over the edge of the map, and stone gateways
for (const [L, t] of [[0x8fda94c, 'bluetower 4 0'], [0x9eab0d8, 'bluetower 55 -8'], [0x9fbfee0, 'shrine 10 3;shrine 87 5;shrine 31 6;shrine 102 7;shrine 119 7;shrine 43 8;shrine 11 12'], [0x8ca8c98, 'shrine 26 8;shrine 19 18;shrine 3 20'], [0x93cfef4, 'shrine 18 3;shrine 36 7;shrine 28 11']]) HOMES[L] = town(PLOTS[L] ? PLOTS[L] + ';' + t : t);
