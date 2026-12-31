// The buttons under the picture. The thumbs do not have to look: the whole left half steers, the whole right half is A and B.
const KEY = { ArrowUp: 64, ArrowDown: 128, ArrowLeft: 32, ArrowRight: 16, KeyX: 1, KeyZ: 2, Enter: 8, ShiftRight: 4, KeyA: 512, KeyS: 256 };
export function controls(root, change, live) {
  const $ = id => root.querySelector('#' + id), dpad = $('dpad'), A = $('A'), B = $('B'), marks = [...root.querySelectorAll('[data-k]')], down = new Map(), kb = new Set(); let was = 0;
  const middle = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  const tell = () => { let k = 0; for (const p of down.values()) k |= p.k; for (const v of kb) k |= v; const hit = k & ~was; if (k === was) return; was = k; for (const m of marks) m.classList.toggle('on', !!(k & +m.dataset.k)); if (hit && down.size) try { navigator.vibrate?.(8); } catch {} change(k, hit); };
  // four directions; near a diagonal the thumb keeps the direction it already had
  const steer = (p, x, y) => {
    let dx = x - p.x, dy = y - p.y; const d = Math.hypot(dx, dy), reach = p.size * .42; if (d < p.size * .085) { p.k = 0; return; }
    if (d > reach) { p.x += dx * (1 - reach / d); p.y += dy * (1 - reach / d); }            // the cross comes along with a thumb that wanders off, so turning back is always near
    const side = p.k & 48 ? 1.3 : p.k & 192 ? .77 : 1; p.k = Math.abs(dx) * side > Math.abs(dy) ? (dx > 0 ? 16 : 32) : dy > 0 ? 128 : 64;
  };
  const show = p => { const lim = p.size * .2, f = v => Math.max(-lim, Math.min(lim, v)).toFixed(1); dpad.style.transform = p.k || p.far ? `translate(${f(p.x - p.x0)}px,${f(p.y - p.y0)}px)` : ''; };
  const letter = (p, x, y) => { const [ax, ay, w] = middle(A), [bx, by] = middle(B), a = Math.hypot(x - ax, y - ay), b = Math.hypot(x - bx, y - by), keep = w * .12;
    if (Math.min(a, b) > w * 1.35) { if (!p.k) p.k = 0; return; } p.k = p.k === 1 ? (b + keep < a ? 2 : 1) : p.k === 2 ? (a + keep < b ? 1 : 2) : a <= b ? 1 : 2; };
  root.addEventListener('pointerdown', e => {
    e.preventDefault(); const b = e.target.closest('.k'), z = e.target.closest('.zone'); let p;
    if (b) p = { kind: 'key', k: +b.dataset.k };
    else if (z?.id === 'lz') { dpad.style.transform = ''; const [x0, y0, size] = middle(dpad), far = Math.hypot(e.clientX - x0, e.clientY - y0) > size * .62; p = { kind: 'dir', k: 0, x: far ? e.clientX : x0, y: far ? e.clientY : y0, x0, y0, size, far }; for (const [i, o] of down) if (o.kind === 'dir') down.delete(i); steer(p, e.clientX, e.clientY); show(p); }
    else if (z?.id === 'rz') { p = { kind: 'ab', k: 0 }; letter(p, e.clientX, e.clientY); }
    if (p) { down.set(e.pointerId, p); tell(); }
  });
  root.addEventListener('pointermove', e => { const p = down.get(e.pointerId); if (!p || p.kind === 'key') return; if (p.kind === 'dir') { steer(p, e.clientX, e.clientY); show(p); } else letter(p, e.clientX, e.clientY); tell(); });
  const up = e => { const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId); if (p.kind === 'dir') dpad.style.transform = ''; tell(); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('touchstart', e => e.preventDefault(), { passive: false });          // no double-tap zoom, no magnifying glass
  addEventListener('keydown', e => { if (KEY[e.code] && live()) { kb.add(KEY[e.code]); tell(); e.preventDefault(); } }); addEventListener('keyup', e => { if (kb.delete(KEY[e.code])) tell(); });
  const clear = () => { down.clear(); kb.clear(); dpad.style.transform = ''; tell(); }; addEventListener('blur', clear);
  return { clear };
}
