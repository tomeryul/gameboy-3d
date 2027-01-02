// The roads beside the first town: how high their land really lies, and what stands on it, modelled after the game's own drawings.
import { rgb } from './craft.js';
import { C, wall, roof, window_, step, post, sign, stairs, facing } from './pallet.js';
const E = 17, { PI } = Math, IRON = rgb('8c94a4'), IRON2 = rgb('a8b0be'), [BLUE, BLUE2, RIDGE] = ['5aa4dc', '4a8cca', '3468a4'].map(rgb), [BOARD, PANE, PILLAR] = ['b08a5c', '7c5434', 'd0aa54'].map(rgb), SHUT = rgb('c8d4e2');

// heights by hand: rectangles of squares, both ends included; what lies outside the map goes on as its nearest square does
export const shaped = (list, ramps = {}) => (m, pad) => { const { W, H, h } = m, mw = W - 2 * pad - 1, mh = H - 2 * pad, at = (x, y) => (y + pad) * W + x + pad; for (const [x0, y0, x1, y1, v] of list) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) h[at(x, y)] = v;
  for (const k in ramps) { const [x, y] = k.split(',').map(Number); (m.ramp ??= new Map()).set(at(x, y), ramps[k]); h[at(x, y)] = Math.max(...ramps[k]); m.kind[at(x, y)] = 8; }
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const x = X - pad, y = Y - pad, a = Math.max(0, Math.min(mw - 1, x)), b = Math.max(0, Math.min(mh - 1, y)); if (a !== x || b !== y) h[Y * W + X] = h[at(a, b)]; } };

// small things the game stands on its land
const common = (k, g) => { const each = f => { for (let i = 0; i < g.pos.length; i += 3) f(g.pos[i], g.pos[i + 1], g.pos[i + 2]); }; if (/^(mould|post2[2-4]\d|post222|post230|post249)/.test(g.key) && g.key !== 'post237.0') { each((x, y, z) => post(k, x, y, z - .1)); return true; } if (g.key === 'sq3' || g.key === 'sq43') { each((x, y, z) => sign(k, x, y, z - .25)); return true; } return /^(post237|rail|chain|sq245|sq685|thing984|grass)/.test(g.key); };

// an iron fence between two places
function iron(k, a, b, y) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / .5)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); k.limb([x, y - .05, z], [x, y + .66, z], .055, .055, IRON, 6, 7); k.round([x, y + .70, z], .085, IRON2, 6, 8, 5); } for (const h of [.24, .5]) k.limb([a[0], y + h, a[1]], [b[0], y + h, b[1]], .032, .032, IRON2, 6, 6); }

// a hut by the sea: pale walls between golden posts, a sliding door, and a blue roof that slopes to all four sides
function hut(k, x0, z1, y) { k.place(0, y, 0, 0, () => { const w = 3.7, d = 2.5, x1 = x0 + w, z0 = z1 - d, H = 1.32, P = 2.5, o = .24, zm = z1 - d / 2, T = [BLUE, BLUE2];
  k.box(x0 - .08, -.1, z0 - .08, x1 + .08, .13, z1 + .08, C.stone, 5); wall(k, [x0, z1], [x1, z1], .13, H, SHUT); wall(k, [x1, z1], [x1, z0], .13, H, SHUT); wall(k, [x1, z0], [x0, z0], .13, H, SHUT); wall(k, [x0, z0], [x0, z1], .13, H, SHUT);
  for (const q of [0, .42, 2.98, w]) for (const z of [z1, z0]) { const gold = q > 0 && q < w; k.box(x0 + q - (gold ? 0 : .09), .05, z - .1, x0 + q + (gold ? .3 : .09), H, z + .1, gold ? PILLAR : C.trim, gold ? 2 : 6); }
  const dx = x0 + .94, dw = .96; k.box(dx - .07, .1, z1, dx + dw + .07, 1.16, z1 + .06, PANE, 2); for (let i = 0; i < 2; i++) { const a = dx + i * dw / 2; k.box(a + .02, .13, z1 + .03, a + dw / 2 - .02, 1.1, z1 + .085 - i * .02, BOARD, 2); for (const h of [.42, .76]) k.box(a + .05, h, z1 + .05, a + dw / 2 - .05, h + .05, z1 + .105 - i * .02, PANE, 2); } step(k, dx - .12, dx + dw + .12, z1 + .02, .32);
  window_(k, x0 + 2.1, .5, z1, .7, .5, { frame: C.frame }); facing(k, x1, zm, PI / 2, () => window_(k, -.45, .5, 0, .9, .5, { frame: C.frame })); facing(k, x0, zm, -PI / 2, () => window_(k, -.45, .5, 0, .9, .5, { frame: C.frame }));
  const r0 = x0 + .85, r1 = x1 - .85, e = H - .06; roof(k, [x0 - o, e, z1 + o], [x1 + o, e, z1 + o], [r1, P, zm], [r0, P, zm], T, .34); roof(k, [x1 + o, e, z0 - o], [x0 - o, e, z0 - o], [r0, P, zm], [r1, P, zm], T, .34); roof(k, [x1 + o, e, z1 + o], [x1 + o, e, z0 - o], [r1 + .001, P, zm - .01], [r1 + .001, P, zm + .01], T, .34); roof(k, [x0 - o, e, z0 - o], [x0 - o, e, z1 + o], [r0 - .001, P, zm + .01], [r0 - .001, P, zm - .01], T, .34);
  k.limb([r0 - .05, P + .03, zm], [r1 + .05, P + .03, zm], .085, .085, RIDGE, 3, 8); for (const [a, s] of [[r0, -1], [r1, 1]]) for (const z of [z1 + o, z0 - o]) k.limb([a, P + .02, zm], [s < 0 ? x0 - o : x1 + o, e + .05, z], .065, .065, RIDGE, 3, 7);
  for (const z of [z1 + o + .02, z0 - o - .02]) k.limb([x0 - o, e - .03, z], [x1 + o, e - .03, z], .045, .045, C.steel, 6, 6); for (const x of [x0 - o - .02, x1 + o + .02]) k.limb([x, e - .03, z0 - o], [x, e - .03, z1 + o], .045, .045, C.steel, 6, 6); }); }

const SEA = new Set([272, 459]);
// the town's own edges
export const TOWN = shaped([[0, 0, 0, 39, 0], [0, 0, 8, 0, 0], [37, 0, 39, 39, 0], [39, 25, 39, 39, 0]]);
export const NORTH = {
  rocks: SEA, props: common, stairs,
  shape: shaped([[0, 0, 59, 51, -1], [2, 2, 51, 24, 0], [3, 3, 50, 17, 1], [32, 18, 39, 24, 0], [54, 51, 59, 51, 0], [0, 52, 59, 75, 0], [0, 76, 10, 76, 0], [15, 52, 16, 76, -1], [11, 69, 12, 79, -1], [11, 69, 16, 70, -1], [0, 77, 12, 79, -1], [13, 71, 19, 79, 0], [20, 54, 50, 75, 1], [20, 54, 57, 75, 1], [51, 54, 57, 55, 0], [18, 72, 35, 79, 1], [17, 72, 17, 79, 1], [14, 72, 16, 79, 0], [36, 75, 36, 79, 1], [37, 76, 59, 76, 0], [37, 76, 37, 79, 0], [38, 77, 59, 79, -1]],
    { '25,17': [1, 0], '26,17': [1, 0], '43,17': [1, 0], '44,17': [1, 0], '45,17': [1, 0], '3,24': [0, -1], '4,24': [0, -1], '43,24': [0, -1], '44,24': [0, -1], '45,24': [0, -1] }),
  build(k) { k.shift = [E, 0, E]; iron(k, [-8, 77.7], [10.75, 77.7], -1); iron(k, [10.75, 77.7], [10.75, 80.6], -1); iron(k, [38.2, 77.7], [68, 77.7], -1); k.shift = null; }
};
export const SOUTH = {
  rocks: SEA, props: common, stairs,
  shape: shaped([[58, 9, 64, 10, 1], [58, 11, 66, 14, 1], [59, 10, 63, 11, 2], [60, 12, 63, 12, 2], [75, 5, 77, 5, 1], [74, 6, 77, 6, 1], [70, 7, 77, 10, 1], [69, 11, 77, 12, 1], [69, 13, 76, 13, 1], [69, 14, 75, 16, 1]],
    { '61,12': [2, 1], '62,12': [2, 1], '64,14': [1, 0], '65,14': [1, 0], '71,7': [0, 1], '72,7': [0, 1] }),
  build(k) { k.shift = [E, 0, E]; hut(k, 57.15, 6.9, 0); hut(k, 70.15, 14.9, 1); k.shift = null; }
};
