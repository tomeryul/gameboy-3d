// the big mesh of a crafted map, sorted into blocks of ground, so that only the blocks in sight are drawn
export const B = 10;
export function blocks(m, W, H) {
  const v = m.verts, n = v.length / 32, cw = Math.ceil(W / B), ch = Math.ceil(H / B), at = new Uint32Array(n), many = new Uint32Array(cw * ch + 1), cell = new Uint16Array(n), lim = (a, b) => Math.max(0, Math.min(b - 1, a));
  for (let i = 0; i < n; i++) { const o = i * 32, x = lim(Math.floor((v[o] + v[o + 8] + v[o + 16] + v[o + 24]) / 4), W), z = lim(Math.floor((v[o + 2] + v[o + 10] + v[o + 18] + v[o + 26]) / 4), H); at[i] = z * W + x; cell[i] = (z / B | 0) * cw + (x / B | 0); many[cell[i] + 1]++; }
  // within a block the stones come last
  const big = new Uint32Array(cw * ch), stone = i => { const p = v[i * 32 + 5]; return p < -10 - 32768 * 8 && p > -10 - 32768 * 9 ? 1 : 0; }; for (let i = 0; i < n; i++) if (!stone(i)) big[cell[i]]++;
  for (let i = 0; i < cw * ch; i++) many[i + 1] += many[i]; const to = many.slice(), last = many.map((m, i) => m + big[i]), out = new Float32Array(v.length), cells = new Uint32Array(n), list = Array.from({ length: cw * ch }, (_, c) => ({ from: many[c], n: many[c + 1] - many[c], big: big[c], cx: c % cw * B, cz: (c / cw | 0) * B, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }));
  for (let i = 0; i < n; i++) { const c = cell[i], q = stone(i) ? last[c]++ : to[c]++, o = i * 32, b = list[c].b; for (let k = 0; k < 32; k++) out[q * 32 + k] = v[o + k]; cells[q] = at[i]; for (let k = o; k < o + 32; k += 8) for (let j = 0; j < 3; j++) { const t = v[k + j]; if (t < b[j]) b[j] = t; if (t > b[j + 3]) b[j + 3] = t; } }
  return { ...m, verts: out, floor: undefined, blocks: { list: list.filter(b => b.n), cells, W, H } };
}
// more pieces for a mesh, in the same picture
export const join = (m, more) => { if (!more.length) return m; if (m.blocks) return { ...m, rest: m.rest?.length ? Float32Array.from([...m.rest, ...more]) : more }; const all = new Float32Array(m.verts.length + more.length); all.set(m.verts); all.set(more, m.verts.length); return { ...m, verts: all, count: all.length / 8 }; };
