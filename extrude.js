// Gives a flat pixel picture real thickness: a front, a back, and an edge for every outline pixel.
// t: texture box in the atlas; size ww x hh, thick deep, front face at z = 0 going back to -thick.
export function extrude(atlas, stride, t, ww, hh, thick, put, back) {
  const x0 = Math.round(t[0]), y0 = Math.round(t[1]), w = Math.round(t[2]) - x0, h = Math.round(t[3]) - y0, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && atlas[(y0 + y) * stride + x0 + x], X = x => x / w * ww, Y = y => hh - y / h * hh, e = .02;
  put([[0, hh, 0], [ww, hh, 0], [ww, 0, 0], [0, 0, 0]], [x0 + e, y0 + e, x0 + w - e, y0 + e, x0 + w - e, y0 + h - e, x0 + e, y0 + h - e], 1);
  put([[ww, hh, -thick], [0, hh, -thick], [0, 0, -thick], [ww, 0, -thick]], ((x, y) => [x + w - e, y + e, x + e, y + e, x + e, y + h - e, x + w - e, y + h - e])(...back ?? [x0, y0]), .8);
  for (let x = 0; x < w; x++) for (const d of [-1, 1]) for (let y = 0; y < h;) { if (!on(x, y) || on(x + d, y)) { y++; continue; } let q = y; while (q < h && on(x, q) && !on(x + d, q)) q++; const X0 = X(d < 0 ? x : x + 1), u = x0 + x + .5; put(d < 0 ? [[X0, Y(y), -thick], [X0, Y(y), 0], [X0, Y(q), 0], [X0, Y(q), -thick]] : [[X0, Y(y), 0], [X0, Y(y), -thick], [X0, Y(q), -thick], [X0, Y(q), 0]], [u, y0 + y + e, u, y0 + y + e, u, y0 + q - e, u, y0 + q - e], d < 0 ? .72 : .82); y = q; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w;) { if (!on(x, y) || on(x, y - 1)) { x++; continue; } let q = x; while (q < w && on(q, y) && !on(q, y - 1)) q++; const v = y0 + y + .5; put([[X(x), Y(y), -thick], [X(q), Y(y), -thick], [X(q), Y(y), 0], [X(x), Y(y), 0]], [x0 + x + e, v, x0 + q - e, v, x0 + q - e, v, x0 + x + e, v], 1.06); x = q; }
}
