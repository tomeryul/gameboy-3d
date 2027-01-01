// The buttons under the picture. The thumbs do not have to look: the whole left half steers, the whole right half is A and B.
const KEY = { ArrowUp: 64, ArrowDown: 128, ArrowLeft: 32, ArrowRight: 16, KeyX: 1, KeyZ: 2, Enter: 8, ShiftRight: 4, KeyA: 512, KeyS: 256 };
// Through the character's eyes there is a second stick under the right thumb: it looks around, and A and B move above it.
export function controls(root, change, live, gaze = () => {}, lean = () => {}) {
  const $ = id => root.querySelector('#' + id), dpad = $('dpad'), A = $('A'), B = $('B'), stick = $('look'), knob = $('knob'), foot = $('foot'), marks = [...root.querySelectorAll('[data-k]')], down = new Map(), kb = new Set(); let was = 0;
  const middle = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  const tell = () => { let k = 0; for (const p of down.values()) k |= p.k; for (const v of kb) k |= v; const hit = k & ~was; if (k === was) return; was = k; for (const m of marks) m.classList.toggle('on', !!(k & +m.dataset.k)); for (const d of [16, 32, 64, 128]) root.classList.toggle('d' + d, !!(k & d)); if (hit && down.size) try { navigator.vibrate?.(8); } catch {} change(k, hit); };
  // the cross stays where it is: what counts is on which side of its middle the thumb is, however far. Near a diagonal the thumb keeps the direction it already had
  const steer = (p, x, y) => {
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), R = p.size * .3; foot.style.transform = `translate(${dx / Math.max(d, R) * 62}%,${dy / Math.max(d, R) * 62}%)`; if (d < p.size * .07) { p.k = 0; lean(null); return; } lean(Math.atan2(dx, -dy));   // the exact way the thumb points, from straight up
    const side = p.k & 48 ? 1.3 : p.k & 192 ? .77 : 1; p.k = Math.abs(dx) * side > Math.abs(dy) ? (dx > 0 ? 16 : 32) : dy > 0 ? 128 : 64;
  };
  const letter = (p, x, y) => { const [ax, ay, w] = middle(A), [bx, by] = middle(B), a = Math.hypot(x - ax, y - ay), b = Math.hypot(x - bx, y - by), keep = w * .12;
    if (Math.min(a, b) > w * 1.35) { if (!p.k) p.k = 0; return; } p.k = p.k === 1 ? (b + keep < a ? 2 : 1) : p.k === 2 ? (a + keep < b ? 1 : 2) : a <= b ? 1 : 2; };
  // the stick starts from wherever the thumb lands, so the picture never jumps; the farther it is pushed, the faster the look turns
  const look = (p, x, y) => { const R = p.size * .27, dx = (x - p.x) / R, dy = (y - p.y) / R, d = Math.hypot(dx, dy), s = d > 1 ? 1 / d : 1; show(dx * s, dy * s); const v = Math.min(1, d), f = v < .1 ? 0 : (v - .1) / .9 / d; gaze(dx * f, dy * f); };
  const show = (x, y) => knob.style.transform = x || y ? `translate(${x * 62}%,${y * 62}%)` : '';
  root.addEventListener('pointerdown', e => {
    e.preventDefault(); const b = e.target.closest('.k'), z = e.target.closest('.zone'); let p;
    if (b) p = { kind: 'key', k: +b.dataset.k };
    else if (z?.id === 'lz') { const [x, y, size] = middle($('move').offsetWidth ? $('move') : dpad); p = { kind: 'dir', k: 0, x, y, size }; for (const [i, o] of down) if (o.kind === 'dir') down.delete(i); steer(p, e.clientX, e.clientY); }
    else if (z?.id === 'rz' && stick.offsetWidth && e.clientY > stick.getBoundingClientRect().top - 4) { const [, , size] = middle(stick); p = { kind: 'look', k: 0, x: e.clientX, y: e.clientY, size }; for (const [i, o] of down) if (o.kind === 'look') down.delete(i); stick.classList.add('on'); look(p, p.x, p.y); }
    else if (z?.id === 'rz') { p = { kind: 'ab', k: 0 }; letter(p, e.clientX, e.clientY); }
    if (p) { down.set(e.pointerId, p); tell(); }
  });
  root.addEventListener('pointermove', e => { const p = down.get(e.pointerId); if (!p || p.kind === 'key') return; if (p.kind === 'dir') steer(p, e.clientX, e.clientY); else if (p.kind === 'look') look(p, e.clientX, e.clientY); else letter(p, e.clientX, e.clientY); tell(); });
  const up = e => { const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId); if (p.kind === 'look') rest(); if (p.kind === 'dir') still(); tell(); };
  const still = () => { lean(null); foot.style.transform = ''; };
  const rest = () => { stick.classList.remove('on'); show(0, 0); gaze(0, 0); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('touchstart', e => e.preventDefault(), { passive: false });          // no double-tap zoom, no magnifying glass
  addEventListener('keydown', e => { if (KEY[e.code] && live()) { kb.add(KEY[e.code]); tell(); e.preventDefault(); } }); addEventListener('keyup', e => { if (kb.delete(KEY[e.code])) tell(); });
  const clear = () => { down.clear(); kb.clear(); rest(); still(); tell(); }; addEventListener('blur', clear);
  return { clear };
}
