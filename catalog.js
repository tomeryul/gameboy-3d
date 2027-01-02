// What the pictures on the map are. Block numbers follow the shared "General" outdoor sheet of the FireRed engine;
// objects are recognised by the tiles they are drawn with, so a tree over water or over a cliff is still a tree.
const span = s => s.split(',').flatMap(t => { const [a, b] = t.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const GENERAL = {
  plain: span('1,8,9,16,17,189-191,195-199,203-213,216-221,224-229,259,260,269,276,277,285,293,294'),
  tree: { art: [[14, 15], [28, 29], [36, 37]], all: span('14,15,18-23,26-31,34-39') },
  cliffN: span('104-109,128-130,152,154'), cliffW: [112, 115, 133], cliffE: [114, 117, 134], cliffS: span('120-125,135,141,142,176-179,184,185'), cliffTop: [113],
  rock: [159, 167, 175], fence: span('230-243,246-249,252,253'), fenceThin: [244, 245],
  wet: span('256,257,264,265,272-275,280-283,459,460,467,468,504,505,512,513,520,521,530,531,538,539,540,580,581,588,589,606,607,614,615'),
  bend: [178, 179], stairs: [137, 145], face: 121, top: 113, bush: [343], base: [306, 307, 308], hedge: [], flower: [4], mini: [5],
};
const KANTO = { ...GENERAL, tree: { art: [[14, 15], [30, 31], [38, 39]], all: span('14,15,20-23,28-31,36-39') }, stairs: [145, 137], bush: [5], mini: [[19, 35]], hedge: span('317-319,325-327,333-335,343'), base: span('306-308,568-572') };
const ORANGE = { ...GENERAL, plain: span('1,8,9,16,17,42,77,85,189-191,195-199,203-213,216-221,224-229,230,231,269,276,277,285,293,294,336-338,344-346,352-354'), tree: { art: [[14, 15], [30, 31], [38, 39]], all: span('6,7,14,15,22,23,30,31,36-39') }, stairs: [137, 145, 161, 169], bush: [24], mini: [25, 183], flower: [5], base: span('96-100,306-308'),
  wet: span('264-267,272-275,280-283,388-391,396-401,408,409,416,417,606,607,614,615') };
// Caves share one numbering on their secondary sheet, whatever the colour of the rock.
const CAVE = { cave: true, plain: [641, 647], cliffN: span('648-650,669,670,672-674'), cliffW: [656, 710], cliffE: [658, 711], cliffS: span('651-653,659,661,664-668,707-709'), cliffTop: [657], rock: span('642,643,671,679,694,695'), bend: [659, 661, 667, 668], stairs: [644], face: 665, top: 657 };
// What a secondary sheet adds to the shared one. massif: rock drawn as one solid lump. ground: a rare floor that trees stand on. flat: blocked but level, like a pool in a stadium.
const EXTRA = {
  0x09e70aa4: { plain: [641, 648], cliffS: span('661-663'), cliffN: span('688-690'), face: 662, top: 641 },
  0x08a50f94: { stairs: [787, 788, 796] }, 0x08fbce4c: { massif: span('832-871,873-876') }, 0x09166cb0: { flat: [898] }, 0x08ff50e0: { ground: [649] },
  // snow and sand terraces of the islands
  0x0911d224: { plain: [721], cliffN: span('712-717'), cliffW: [720, 723], cliffE: [722, 725], cliffS: span('728-733,736-738'), cliffTop: [718, 719, 726, 727], corner: [718, 719, 726, 727], top: 721, face: 729 },
  0x091628b4: { plain: [649], cliffN: span('640-645'), cliffW: [648, 651], cliffE: [650, 653], cliffS: span('656-663,670,671'), cliffTop: [646, 647, 654, 655, 676, 677], corner: [646, 647, 654, 655, 676, 677], top: 649, face: 657 },
  0x097db850: { plain: [809, 812], cliffN: span('800-805,824-826'), cliffTop: [812, 822, 823, 838, 839, 830, 831, 846, 847], corner: [822, 823, 838, 839, 830, 831, 846, 847], cliffW: [808, 811, 832, 858, 864, 866], cliffE: [810, 813, 834, 859, 865, 867], cliffS: span('816-821,840-842'), top: 812, face: 820 },
};
for (const t of [0x090ac828, 0x090c6188, 0x090b2508, 0x08ff62d0, 0x08fb056c, 0x08fd936c, 0x08fe391c, 0x09e32028, 0x09357374, 0x093a8eb0, 0x093a3108, 0x093bd1b4, 0x0939517c, 0x08a50f34, 0x08a50f04, 0x08a50d3c, 0x08a50d0c]) EXTRA[t] = CAVE;
// the top of a rock in the sky: what lies round it is blue air, and its front is a sheer wall
EXTRA[0x08a50f34] = { ...CAVE, rock: CAVE.rock.filter(b => b !== 695), plain: [...CAVE.plain, 695], cliffS: [...CAVE.cliffS, ...span('739-741,776-781')] };
EXTRA[0x0939517c] = { ...CAVE, rock: CAVE.rock.filter(b => b !== 695) };
const SEVII = { ...GENERAL, plain: GENERAL.plain.filter(b => b > 17 || b === 1), tree: { art: [[14, 15], [30, 31], [38, 39]], all: span('8-23,26-31,34-39') }, bush: [5], hedge: span('317-319,325-327,333-335,343'),
  // the grass-topped cliffs of these islands
  cliffN: [...GENERAL.cliffN, 153, 186, 187, 313, 314, 315], cliffW: [...GENERAL.cliffW, 160, 161, 321], cliffE: [...GENERAL.cliffE, 162, 323, 340, 342], cliffS: [...GENERAL.cliffS, 144, 146, 168, 170, 322, 329, 330, 331, 336], bend: [...GENERAL.bend, 322, 336],
  // standing rocks drawn with pieces of the cliffs: rows from top to bottom, the middle one may be missing
  stone: [[942, 943], [950, 951], [958, 959]], islet: [[532, 533, 534], [168, 121, 170]] };
export const SHEETS = { 0x09333a30: KANTO, 0x08a509ac: { ...SEVII, islets: [[152, 153, 154], [168, 121, 170]] }, 0x08a51074: { ...SEVII, lawn: [60, 64] }, 0x08f478c0: GENERAL, 0x08f8e920: GENERAL, 0x08f08bac: GENERAL, 0x08f6e2e4: GENERAL, 0x0905dc1c: ORANGE };

// Other species, by the secondary sheet they are drawn on. shape: round crown, or palm (crossed fronds). foot: rows of flat shadow at the bottom.
const BOULDER = { art: [[669, 670], [677, 678]], mark: [669], exact: true, rock: true, base: 641, bare: true, only: [0x08fe391c, 0x09e32028, 0x08ff62d0] };
const FALL = span('712,713,720,721,728,729,736,737,744,745,752,753,760-765,850,851,896-901,908,909');
const PINE = { art: [[19], [27], [35]], mark: [27, 34], foot: 6 };
const made = (art, recipe, base, soil, ...only) => ({ art, mark: [art[0][0]], exact: true, rock: true, recipe, base, soil, only });
export const SPECIES = {
  // a mound of rock on its own, some with the mouth of a cave in it: round, not a piece of cliff
  0x09333a30: [{ art: [[104, 105, 106], [112, 113, 114], [120, 169, 122]], mark: [104], exact: true, rock: true, base: 1, hut: true, tall: .78 }, { art: [[104, 105, 106], [112, 113, 114], [120, 121, 122]], mark: [104], exact: true, rock: true, base: 1, hut: true, tall: .78 }, made([[694], [751]], '*0,16,0,19,13 thick.7 z-2;0,16,16,19,32 min10', 1, false, 0x093ea3a0), made([[1021, 804], [811, 809], [815, 822]], '*0,32,0,41 thick.4', 809, true, 0x09337bac), made([[1021, 804], [811, 809], [1020, 820]], '*0,32,0,41 thick.4', 809, true, 0x09337bac), made([[1021, 804], [811, 809], [815, 809]], '*0,32,0,41 thick.4', 809, true, 0x09337bac), made([[812, 805], [809, 813], [809, 821]], '*0,32,0,41 thick.4', 809, true, 0x09337bac),
    { art: [[14, 15], [30, 31], [38, 39]], mark: [30, 28], foot: 13 }, PINE,
    { art: [[784, 785, 786], [792, 793, 794], [779, 774, 780], [787, 782, 788]], mark: [793], also: span('757-767,771-775,779-794,797-803,805-807'), foot: 17, whole: true, only: [0x0938ae38] },
    { art: [[640, 641, 642], [648, 649, 650], [672, 673, 674], [675, 676, 677]], mark: [649, 665], foot: 16, only: [0x09783f74, 0x093674d0] },
    { art: [[714, 715], [722, 723], [730, 731]], mark: [722], palm: true, foot: 5, only: [0x0933c280] }, { art: [[640, 641, 689], [648, 649, 650], [672, 673, 674], [675, 676, 677]], mark: [649, 665], foot: 16, only: [0x09351dcc] }],
  0x0905dc1c: [{ art: [[14, 15], [30, 31], [38, 39]], mark: [30], foot: 7 }, { art: [[18, 19], [26, 27], [34, 35]], mark: [26], palm: true, foot: 4 },
    { art: [[643, 644, 645], [651, 652, 653], [675, 676, 677], [683, 684, 685]], mark: [652], foot: 17, only: [0x090615fc] }, { art: [[640, 641, 642], [648, 649, 650], [672, 673, 674], [680, 681, 682]], mark: [649], foot: 17, only: [0x090615fc] },
    { art: [[730, 731], [736, 737], [744, 745]], mark: [736], foot: 10, only: [0x0910e124] },
    { art: [[20, 21], [28, 29], [36, 37]], mark: [28], palm: true, foot: 4 },
    { art: [[680, 681], [688, 689], [696, 697]], mark: [688, 708], also: span('680-683,688-703,708,709,716-719,727'), foot: 6, only: [0x0912fa18] },
    { art: [[734, 735], [742, 743], [750, 751]], mark: [742, 756], also: span('734,735,740-743,748-751,753,755-757,760,761,763,768,769'), foot: 8, only: [0x0911d224] },
    { art: [[664, 665], [672, 673], [680, 681]], mark: [672], also: span('664-667,672-675,680,681,744,745,762,770,771'), foot: 8, only: [0x091628b4] },
    // a round hut with one door: the same way around as the rocks
    { art: [[645, 646, 647], [653, 654, 655], [661, 662, 663], [669, 670, 671]], mark: [645], exact: true, rock: true, base: 1, bare: true, hut: true, only: [0x0914071c] },
    ...[[386, 299], [460, 277], [462, 1]].map(([a, base]) => ({ art: [[a, a + 1], [a + 8, a + 9]], mark: [a], exact: true, rock: true, base }))],
  0x08a51074: [{ art: [[14, 15], [30, 31], [38, 39]], mark: [30], foot: 13 }],
  0x08a509ac: [{ art: [[757, 758, 759], [765, 766, 767], [773, 774, 775], [781, 782, 783]], mark: [766, 793], also: span('757-767,772-794,797-807'), foot: 9, whole: true, only: [0x08a50a6c] }, { art: [[14, 15], [28, 29], [36, 37]], mark: [28, 26, 30], foot: 9 }, { art: [[14, 15], [30, 31], [38, 39]], mark: [30], foot: 13, only: [0x08a50f94, 0x08a50f7c, 0x08a50a54] }],
  0x08f478c0: [{ art: [[14, 15], [28, 29], [36, 37]], mark: [28, 26, 30], foot: 9 }, { art: [[712, 713], [720, 721], [728, 729]], mark: [720, 908, 670, 697], also: FALL, foot: 9, only: [0x08f85bc8, 0x08f7990c] }, { art: [[736, 737], [744, 745], [752, 753]], mark: [744, 678, 701], also: FALL, foot: 9, only: [0x08f85bc8, 0x08f7990c] }, { art: [[656, 657], [664, 665]], mark: [656, 658, 906], foot: 7, only: [0x09e70aa4] }, BOULDER],
  0x08f8e920: [{ art: [[14, 15], [28, 29], [36, 37]], mark: [28, 26, 30], foot: 8 }, BOULDER], 0x08f08bac: [{ art: [[14, 15], [28, 29], [36, 37]], mark: [28, 26, 30], foot: 8 }, { art: [[640, 641, 642], [648, 649, 650], [672, 673, 674], [680, 681, 682]], mark: [649, 665], also: span('641,643-645,648-650,656-658,664-666,670,672-674,679-682,686-690'), foot: 17, only: [0x09dd1ac4] }],
  0x08f6e2e4: [{ art: [[14, 15], [28, 29], [36, 37]], mark: [28, 26, 30], foot: 9 }, { art: [[642, 643], [650, 651], [658, 659]], mark: [650, 674], foot: 9, only: [0x08f72ae4] }, { art: [[712, 713], [720, 721], [728, 729]], mark: [720, 697, 670], foot: 9, only: [0x08f7990c, 0x08f72ae4] }, { art: [[736, 737], [744, 745], [752, 753]], mark: [744, 678, 701], foot: 9, only: [0x08f7990c, 0x08f72ae4] }, { art: [[618, 619], [626, 627], [634, 635]], mark: [626], foot: 9 }, { art: [[620, 621], [628, 629], [636, 637]], mark: [628], foot: 9 }],
};
export const ROUND = { 0x09333a30: 554, 0x0905dc1c: 82 };   // the round Pokemon Center: block at the middle of its sign

export const STEPS = { 0x093ea3a0: [715, 716, 717, 718, 719, 723, 724, 725, 726, 727, 731, 732, 733, 734, 735] };   // the great stairway: blocks of steps and of the landings between them, some under an arch
export const POOL = { 0x09337bac: [717, 721] };                                // fountains: low, not buildings

export const K = { floor: 0, tree: 1, fence: 2, cliff: 3, rock: 4, bush: 5, hedge: 6, solid: 7, stairs: 8, wet: 9, empty: 10 };

export class Catalog {
  constructor(world, T) {
    this.w = world; this.T = T; let s = SHEETS[T.ts[0]] ?? null; this.cache = new Map(); const more = s && EXTRA[T.ts[1]];
    if (more) { s = { ...s }; for (const k in more) s[k] = Array.isArray(more[k]) ? [...(s[k] ?? []), ...more[k]] : more[k]; } this.s = s; if (!s) return;
    const tiles = (ids, layers = [1, 2]) => { const o = new Set(); for (const m of ids) for (const l of layers) for (let i = 0; i < 4; i++) { const t = world.entry(T, m, l, i) & 1023; if (this.ink(t)) o.add(t); } return o; };
    const plain = new Set([...tiles(s.plain, [0, 1, 2]), ...tiles(s.tree.art.flat(), [0]), ...tiles(s.lawn ?? [], [0])]), less = (a, ...b) => new Set([...a].filter(t => !b.some(x => x.has(t))));
    this.plain = plain; this.tree = less(tiles(s.tree.all), plain); this.fence = less(tiles([...s.fence, ...s.fenceThin]), plain, this.tree, tiles(s.cliffTop)); this.rock = less(tiles(s.rock), plain);
    const c = this.c = {}; for (const [k, ids] of [['n', s.cliffN], ['w', s.cliffW], ['e', s.cliffE], ['s', s.cliffS], ['t', s.cliffTop]]) c[k] = less(tiles(ids), plain, this.tree, this.fence);
    this.stairs = less(tiles(s.stairs), plain, c.n, c.w, c.e, c.s, c.t);
    // the tile that marks the middle of a tree: where it is drawn, a tree stands
    const body = s.tree.art[1]; this.mark = world.entry(T, body[0], 1, 3) & 1023 | (world.entry(T, body[0], 1, 3) & 0x400); this.markAlt = world.entry(T, body[0], 1, 1) & 1023;
    this.sets = Object.fromEntries(['wet', 'bush', 'hedge', 'flower', 'base', 'massif', 'flat', 'plain', 'bend', 'corner'].map(k => [k, new Set(s[k])]));
  }
  ink(t) { this.inks ??= new Map(); if (!this.inks.has(t)) { let a = 0; for (let i = 0; i < 32 && !a; i++) a = this.T.tiles[t * 32 + i]; this.inks.set(t, !!a); } return this.inks.get(t); }
  // a tile without a single clear pixel hides whatever is drawn below it
  full(t) { this.fulls ??= new Map(); if (!this.fulls.has(t)) { let a = 1; for (let i = 0; i < 32 && a; i++) { const p = this.T.tiles[t * 32 + i]; if (!(p & 15) || !(p >> 4)) a = 0; } this.fulls.set(t, !!a); } return this.fulls.get(t); }
  // facts about one block, independent of where it is used
  look(m) {
    if (this.cache.has(m)) return this.cache.get(m); const r = { tree: false, trunk: false, fence: false, rock: 0, cliff: '', stairs: false, other: 0 };
    if (this.s) { const n = { n: 0, w: 0, e: 0, s: 0, t: 0 };
      for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) { const e = this.w.entry(this.T, m, l, i), t = e & 1023; if (!this.ink(t)) continue; const under = !this.s.cave && l < 2 && this.full(this.w.entry(this.T, m, 2, i) & 1023); if (under && (this.tree.has(t) || Object.values(this.c).some(q => q.has(t)))) continue;
        if (this.tree.has(t)) { r.tree = true; if (i === 3 && (t | e & 0x400) === this.mark) r.trunk = true; continue; }
        if (this.fence.has(t)) r.fence = true; if (this.rock.has(t)) r.rock++; if (this.stairs.has(t) && l) r.stairs = true;
        let known = this.plain.has(t) || this.fence.has(t) || this.rock.has(t) || this.stairs.has(t); for (const k in n) if (this.c[k].has(t)) { n[k]++; known = true; } if (l && !known) r.other++; }
      const id = m, s = this.s; for (const [k, ids] of [['n', s.cliffN], ['w', s.cliffW], ['e', s.cliffE], ['s', s.cliffS], ['t', s.cliffTop]]) if (ids.includes(id)) { r.cliff = k; r.listed = true; }
      if (!r.cliff) { const b = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; if (b[1]) r.cliff = b[0]; } r.votes = n; if (r.cliff && !r.other) { r.rim = true; for (let i = 0; i < 4; i++) { const t = this.w.entry(this.T, m, 2, i) & 1023; if (this.ink(t) && !Object.values(this.c).some(q => q.has(t))) r.rim = false; } } if (s.rock.includes(id)) r.rock = 9; }
    this.cache.set(m, r); return r;
  }
  // kind of a block on the map
  kind(m, hard, over, water) { if (this.s?.cave && !hard && arguments[0] === 644 && this.s.stairs.includes(644)) return K.stairs;
    if (!this.s) return hard || over ? K.solid : K.floor;
    const r = this.look(m); if (this.sets.base.has(m) || this.sets.flat.has(m)) return K.floor; if (this.sets.massif.has(m)) return K.solid; if (this.sets.wet.has(m)) return K.wet; if (this.sets.bush.has(m)) return K.bush; if (this.sets.hedge.has(m)) return K.hedge;
    if (r.rock > 3) { const o = new Set(this.w.compose(this.T, m, [0, 1, 2])); if (o.size < 3) return K.floor; }   // one even colour: the haze around a cave, not a stone
    if (r.rock > 3 && !(r.listed && r.rock !== 9)) return K.rock; if (!hard && over && r.cliff && (r.listed || r.rim)) return K.floor;   // the rim of a cliff, seen while walking behind it
    if (r.fence && hard) return K.fence; if (r.stairs) return K.stairs; if (r.cliff && hard && !(r.other > 3 && Object.values(r.votes).reduce((a, b) => Math.max(a, b)) < 2)) return K.cliff; if (r.tree) return K.floor;
    return (hard || over) && !water ? K.solid : K.floor;
  }
}
