import { start } from './emu.js';
import { World } from './world.js';
import { Neighbours } from './near.js';
import { Renderer } from './render.js';
import * as shelf from './save.js';
import { controls } from './pad.js';
const $ = id => document.getElementById(id), FPS = 59.7275, PAD = 10;

// the little paper forest on the start screen
$('wood').innerHTML = [[60, 230, 1.2], [130, 214, .9], [20, 262, 1.5], [470, 214, .95], [530, 236, 1.3], [585, 262, 1.6], [90, 290, 1.7], [505, 300, 1.7]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="6" cy="2" rx="28" ry="7" fill="#3f8a48"/><path d="M-6 0h12v-18h-12z" fill="#7a4a2a"/><path d="M0-86L30-14h-60z" fill="#2f7d46"/><path d="M0-86L30-14H4z" fill="#246539"/></g>`).join('');

let emu, world, gl, audio, rom, id, keys = 0, want3d = true, speed = 1, muted = false, running = false, paused = false, shown = '', miss = 99, built = -1;
const flat = $('flat').getContext('2d'), hud = $('hud').getContext('2d'), img = flat.createImageData(240, 160), hudImg = hud.createImageData(240, 160), hudBuf = new Uint32Array(hudImg.data.buffer);

// a phone only lets sound start inside a press, so this is called right in it
function wake() { if (!audio) try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch {} if (audio && audio.state !== 'running') audio.resume().catch(() => {}); }
addEventListener('pointerup', () => { if (running && !paused) wake(); });
async function boot(bytes, rec, saves) {
  rom = bytes; id = shelf.tag(rom); $('msg').textContent = 'טוען…'; await new Promise(r => setTimeout(r, 30));
  try {
    wake();
    const next = await start(rom, rec?.sav, audio ? audio.sampleRate : 48000), whole = !!rec?.state && !!next.setState(rec.state);
    emu = next; world = new World(emu); near?.stop(gl); world.near = near = new Neighbours(rom); built = -1; miss = 99; begin(rec, saves || await shelf.list(id));
    if (!gl) try { gl = new Renderer($('gl')); } catch { want3d = false; $('t3').hidden = $('eyes').hidden = true; }
    let v = view; try { v = localStorage.getItem('view') || v; } catch {} setView(v);
    $('home').hidden = true; $('play').hidden = false; $('msg').textContent = ''; size();
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    if (rec?.state && !whole) say('חזרת לשמירה האחרונה מתוך המשחק'); else if (whole && rec.at) say('ממשיכים מ' + when(rec.at));
    shelf.put('rom', rom); navigator.storage?.persist?.().catch(() => {}); return true;
  } catch (e) { console.error(e); $('msg').textContent = 'לא הצלחתי להפעיל את הקובץ. ודא שזה קובץ GBA תקין ולא ZIP או BPS.'; return false; }
}
// the newest place this game was left in, from this device or from the account; saves of the earlier version of this page still count
async function goOn(bytes) {
  const g = shelf.tag(bytes); $('msg').textContent = 'מחפש את השמירה שלך…'; const here = await shelf.list(g), l = await shelf.list(g, shelf.newest(here) ? 2500 : 9000); let rec = shelf.newest(l);
  if (!rec) { const sav = await shelf.get('sav-' + g), state = await shelf.get('state-' + g); if (sav || state) rec = { sav, state, at: 0 }; }
  return boot(bytes, rec, l);
}
$('rom').onchange = async e => { wake(); const f = e.target.files[0]; e.target.value = ''; if (!f) return; const b = new Uint8Array(await f.arrayBuffer());
  if (b.length < 0x100000 || b[0xB2] !== 0x96) { $('msg').textContent = 'זה לא קובץ GBA. צריך את הקובץ שמסתיים ב-.gba, אחרי שהחלת את הפאץ\u05f3.'; return; } goOn(b); };
// the start screen: where you stopped, and one press to be there again
async function welcome() {
  if (running) return; const r = await shelf.get('rom'), l = r && shelf.newest(await shelf.list(shelf.tag(r))), at = l || shelf.latest();
  $('resume').hidden = !r; $('resume').onclick = () => { wake(); goOn(r); }; $('pick').classList.toggle('second', !!r); $('again').hidden = !!r || !at; $('last').hidden = !at; $('intro').hidden = !!at;
  if (at) { $('lastpic').hidden = !at.pic; if (at.pic) $('lastpic').src = at.pic; $('lastat').textContent = when(at.at); }
}
welcome();

// --- main loop ------------------------------------------------------------------
let last = 0, acc = 0, playAt = 0;
// how smoothly it runs here: pictures a second, the longest wait, and how long the game and the drawing take. Shown in the menu and kept with the save
const flow = { n: 0, t: 0, long: 0, late: 0, emu: 0, cpu: 0, out: null,
  note(dt, a, b) { this.n++; this.t += dt; this.emu += a; this.cpu += b; if (dt > this.long) this.long = dt; if (dt > 34) this.late++; if (this.t < 10000) return; const l = gl?.light, r = v => Math.round(v * 10) / 10; this.out = { fps: r(this.n / this.t * 1000), long: Math.round(this.long), late: this.late, game: r(this.emu / this.n), paint: r(this.cpu / this.n), all: r(l?.cost || 0), step: l?.level > 3 ? 9 : l?.rung, size: [l?.W, l?.H, devicePixelRatio], speed, view, map: world?.cam?.L?.toString(16) }; this.n = this.t = this.long = this.late = this.emu = this.cpu = 0; } };
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.max(0, Math.min(100, now - last)); last = now; if (paused) return; glance(dt);
  // in fast play a new direction starts at normal speed, so a tap is still one step
  const pace = now - pressed < 220 ? 1 : speed; const beat = dt * FPS / 1000, even = Math.round(beat * 2) / 2; acc += (even && Math.abs(beat - even) < .12 ? even : beat) * pace;      // a screen shows pictures at even times, whatever the clock says: one step for each, never none and then two
  let n = Math.min(Math.floor(acc), 4 * pace); acc -= Math.floor(acc); if (!n) return;
  const t0 = performance.now(); for (; n > 0; n--) { const k = steer(keys | brief); n > 1 ? emu.unseen(k) : emu.frame(k); brief = 0; sound(); if (n > 1 && performance.now() - t0 > 11) { n = 0; break; } }      // a device that falls behind plays a little slower; it does not stand still to catch up
  const t1 = performance.now(); paint(); if (shown === '3d' && gl.sunny) gl.light.ease(now, t0); flow.note(dt, t1 - t0, performance.now() - t1);
}
// --- the arrows are relative to where the camera looks ----------------------------
const WAY = [64, 16, 128, 32], Q = Math.PI / 2;                 // up, right, down, left on the pad = north, east, south, west
let pressed = -999, aim = null;                                  // when the arrows last changed; the quarter the camera is turning to, if it is
let view = 'behind', eyes = false, way = 0, padWas = 0, quiet = 999, menuOpen = false, lastCam = null, drift = [0, 0], heading = 0, dragged = 0;
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), looks = () => ((Math.round(-(eyes ? gl.head + gl.lookYaw : gl.yaw) / Q) % 4) + 4) % 4;
const face = w => { way = (w + 4) % 4; gl.turn += gl.lookYaw; gl.lookYaw = 0; gl.head = -way * Q; };
function steer(k) {
  if (shown !== '3d') { padWas = k & 0xF0; return k; }
  if (fingers.size) dragged = 20; if (aim !== null && !eyes) { const gap = turn(-aim * Q - gl.yaw), s = Math.sign(gap) * Math.min(Math.abs(gap), (.01 + Math.abs(gap) * .13) / speed); gl.yaw = turn(gl.yaw + s); if (Math.abs(gap) < .002) aim = null; }
  const pad = k & 0xF0, rest = k & ~0xF0; if (menuOpen) { padWas = pad; due = course = null; ask = 0; return k; }   // choices in a text box use the arrows as usual
  const at = world.self() || { x: 0, y: 0, way }, hit = pad & ~padWas; const kept = padWas; padWas = pad; quiet = pad || due || gaze[0] || gaze[1] ? 0 : quiet + 1; if (dragged > 0) dragged--;
  if (!eyes) {
    // up is always away from the camera. The camera turns only when it is asked to: by a finger, or by the two buttons, and then the walk turns with it.
    // A view between two directions is set straight when the walk begins, so that the arrows and the picture agree.
    if (!pad) { course = null; return k; }
    if (aim !== null) heading = aim; else { if (hit === pad && !kept || dragged && Math.abs(turn(-heading * Q - gl.yaw)) > .95) heading = looks(); if (!dragged && Math.abs(turn(-heading * Q - gl.yaw)) > .002) aim = heading; }
    return rest | stride(heading * Q + eighth(slant(pad)), at);
  }
  // through the eyes: the left thumb walks forward, back and sideways, the right thumb looks, and forward is always where the eyes look
  if (pad) turned = 0; if (hit && !kept) due = { a: 0, n: 24, x: at.x, y: at.y }; if (due && pad) due.a = slant(pad);
  idle = pad || due ? 0 : idle + 1; let out = 0; const gaze0 = -(gl.head + gl.lookYaw);
  if (pad) out = stride(gaze0 + slant(pad), at); else if (!due) course = null;
  // a short press is one step also sideways, although the game first spends a moment on turning the character
  if (due && (at.x !== due.x || at.y !== due.y || !due.n--)) due = null; if (due && !pad) out = stride(gaze0 + due.a, at);
  // standing, the character turns to what the eyes look at, and A speaks to what is in front of them
  const off = at.way !== way && turned < 20; if (rest & 1 && !aWas && off && !out) ask = 14; aWas = rest & 1;
  if (ask && !out) { if (off) { turned++; return rest & ~1 | WAY[way]; } ask--; return ask > 2 ? rest & ~1 : rest | 1; } ask = 0;
  if (!out && off && idle > 14) { turned++; return rest | WAY[way]; } if (!off && !pad) turned = 20;
  return rest | out;
}
let due = null, idle = 0, turned = 20, ask = 0, aWas = 0; const gaze = [0, 0];
// the right stick, in real time, so that fast play does not turn the head faster
function glance(dt) {
  if (!eyes || !gl || shown !== '3d') return; const s = Math.min(.1, dt / 1000), [x, y] = gaze, go = v => v * (.45 + .55 * Math.abs(v)); 
  if (x || y) { gl.lookYaw = turn(gl.lookYaw - go(x) * 5 * swift * s); gl.lookPitch = Math.min(.9, Math.max(-.8, gl.lookPitch + go(y) * 2.6 * swift * s)); }
  const a = gl.head + gl.lookYaw, gap = turn(-way * Q - a); if (Math.abs(gap) > Q / 2 + .1) { const w = looks(); if (w !== way) { way = w; turned = 0; } }
}
// --- walking any way, over a game that knows four -----------------------------------
// The steps are still the game's own, one square at a time. On a slanted walk they alternate so that they stay nearest to the straight line the thumb asks for,
// and the character is shown on that line and not on the zigzag around it (gl.sway). Where one of the two ways is shut it goes on along the wall.
let tilt = null, course = null, lastEighth = 0, wall = null, stuck = 0, swift = 1;
const slant = pad => { if (tilt !== null && !(pad & pad - 1)) return tilt; const x = !!(pad & 16) - !!(pad & 32), y = !!(pad & 64) - !!(pad & 128); return x || y ? Math.atan2(x, y) : 0; };
// with the arrows there are eight ways; the four straight ones are wider, and the one in use holds on a little
const eighth = a => { let best = 0, d = 9; for (let n = 0; n < 8; n++) { const g = Math.abs(turn(a - n * Math.PI / 4)) - (n & 1 ? 0 : .16) - (n === lastEighth ? .1 : 0); if (g < d) { d = g; best = n; } } lastEighth = best; return best * Math.PI / 4; };
function stride(a, at) {
  const ux = Math.sin(a), uy = -Math.cos(a), h = ux > 0 ? 1 : 3, v = uy > 0 ? 2 : 0, ax = Math.abs(ux), ay = Math.abs(uy), main = ax > ay ? h : v, side = ax > ay ? v : h, step = d => [(d === 1) - (d === 3), (d === 2) - (d === 0)];
  const open = d => { const [x, y] = step(d); return !(wall && wall.x === at.x && wall.y === at.y && wall.d & 1 << d) && world.free(at.x + x, at.y + y, d); };
  if (wall && (wall.x !== at.x || wall.y !== at.y)) wall = null;
  let d = main, slanted = Math.min(ax, ay) > .2;
  if (slanted) {
    const A = open(main), B = open(side); if (A !== B) { d = A ? main : side; slanted = false; } else if (!A) slanted = false;
    else { const c = world.cam, l = course?.slanted ? course.o : [c.px + gl.sway[0], c.py + gl.sway[1]], off = k => { const [x, y] = step(k); return Math.abs(((at.x - 7 + x) * 16 - l[0]) * uy - ((at.y - 4.5 + y) * 16 - l[1]) * ux); }, gap = off(main) - off(side);
      d = Math.abs(gap) < .5 ? at.way === side ? side : main : gap < 0 ? main : side; }
  }
  // someone or something the map does not show: try the other way
  if (stuck && stuck.x === at.x && stuck.y === at.y && stuck.d === d) { if (++stuck.n > 40 && Math.min(ax, ay) > .2) { wall = { x: at.x, y: at.y, d: (wall?.d ?? 0) | 1 << d }; if (wall.d === (1 << main | 1 << side)) wall = null; stuck = 0; } } else stuck = { x: at.x, y: at.y, d, n: 0 };
  // the line stays while the direction does, and starts again from where the character is shown when it changes
  if (!course || course.slanted !== slanted || Math.abs(turn(course.a - a)) > .01) course = { a, u: [ux, uy], slanted, o: [world.cam.px + gl.sway[0], world.cam.py + gl.sway[1]] };
  return WAY[d];
}
// once a picture: from the zigzag to the line
function level() {
  const s = gl.sway, c = world.cam, was = level.was; level.was = c && { L: c.L, px: c.px, py: c.py }; if (!c) return; const went = was && was.L === c.L ? Math.abs(c.px - was.px) + Math.abs(c.py - was.py) : 99;
  if (went > 70) { course = null; return; } gl.trod += went;
  if (course?.slanted) { const [ux, uy] = course.u, d = (c.px - course.o[0]) * uy - (c.py - course.o[1]) * ux; let x = -d * uy, y = d * ux; const far = Math.hypot(x, y); if (far > 9) { x *= 9 / far; y *= 9 / far; course.o = [c.px + x, c.py + y]; } s[0] = x; s[1] = y; if (moving) gl.gait = Math.atan2(ux, uy); }
  else { const f = Math.pow(.84, Math.max(1, went)); s[0] = Math.abs(s[0]) < .1 ? 0 : s[0] * f; s[1] = Math.abs(s[1]) < .1 ? 0 : s[1] * f; gl.gait = null; if (course) course.o = [c.px + s[0], c.py + s[1]]; }
}
let moving = false;
// when the story moves the character, look where it is going
function follow() {
  const c = world.cam; if (!c) return; if (!lastCam || lastCam.L !== c.L) { lastCam = { L: c.L, px: c.px, py: c.py }; drift = [0, 0]; quiet = 999; moving = false; return; }
  const dx = c.px - lastCam.px, dy = c.py - lastCam.py; lastCam = { L: c.L, px: c.px, py: c.py }; moving = !!(dx || dy); if (!moving || Math.abs(dx) + Math.abs(dy) > 12) { drift = [0, 0]; return; }
  drift = [drift[0] * .9 + dx, drift[1] * .9 + dy]; if (eyes && quiet > 24 && Math.abs(drift[0]) + Math.abs(drift[1]) > 6) face(Math.abs(drift[0]) > Math.abs(drift[1]) ? (drift[0] > 0 ? 1 : 3) : (drift[1] > 0 ? 2 : 0));
}
function sound() {
  const n = emu.audio(4096); if (!audio || muted || speed > 1 || n < 32 || audio.state !== 'running') return;
  const s = new Int16Array(emu.memory.buffer, emu.abufptr(), n * 2), b = audio.createBuffer(2, n, audio.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = s[i * 2 + c] / 32768; }
  const q = audio.createBufferSource(); q.buffer = b; q.connect(audio.destination); if (playAt < audio.currentTime + .01 || playAt > audio.currentTime + .3) playAt = audio.currentTime + .06; const ahead = playAt - audio.currentTime > .12 ? 1.012 : 1; q.playbackRate.value = ahead; q.start(playAt); playAt += n / audio.sampleRate / ahead;
}
// the land around the player: near.js keeps it, and this tells it where the game is
let near = null;
// over a border the game counts its squares from another corner; whatever was measured in the old ones moves along
function shift() { if (!near?.moved) return; const [x, y] = near.moved, L = world.cam.L; near.moved = null; for (const p of [level.was, lastCam]) if (p) { p.px -= x * 16; p.py -= y * 16; p.L = L; } if (course) course.o = [course.o[0] - x * 16, course.o[1] - y * 16]; if (due) { due.x -= x; due.y -= y; } wall = null; stuck = 0; }
export function paint() {
  let mode = '2d', sp;
  if (want3d && gl) {
    let ok = world.track();
    // while the game itself is busy with the new map it shows nothing new: those few moments are not waited for
    for (let n = 0; !ok && world.held && shown === '3d' && n < 4; n++) { emu.frame(keys); sound(); ok = world.track(); }
    if (ok) { miss = 0; const fresh = built !== world.version; if (fresh) { built = world.version; if (world.map.outdoor) near.enter(world, gl); else { near.leave(); gl.setWorld(world.mesh()); } } shift(); follow(); level(); if (world.map.outdoor) near.step(world, gl); } else miss++;
    if (miss < 9 && world.cam && built === world.version && world.map) { sp = world.sprites(); const n = world.hud(hudBuf, sp.hud); menuOpen = n > 40 && world.menuCells > 12; if (n < 420 && gl.quads > 12) mode = '3d'; }
  }
  if (mode !== shown) { shown = mode; $('gl').hidden = $('hud').hidden = mode !== '3d'; $('flat').hidden = mode === '3d'; if (mode === '3d') size(); }
  $('view').classList.toggle('walk', mode === '3d' && !eyes && !menuOpen);
  if (mode === '3d') { if (!miss) gl.draw(world, sp.stand, PAD); hud.putImageData(hudImg, 0, 0); }
  else { const s = new Uint8Array(emu.memory.buffer, emu.fbptr(), 153600), d = img.data; d.set(s); for (let i = 3; i < 153600; i += 4) d[i] = 255; flat.putImageData(img, 0, 0); }
}
function size() { const v = $('view'), r = Math.min(3, devicePixelRatio || 1), c = $('gl'), w = Math.round(v.clientWidth * r), h = Math.round(v.clientHeight * r); if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } }
addEventListener('resize', size);

// --- saving ---------------------------------------------------------------------
// the whole machine is saved by itself all the time: every few seconds on the device, every half minute (and whenever you leave) in the account
const when = t => { const d = new Date(t), n = new Date(), two = v => String(v).padStart(2, '0'), day = new Date(n); day.setDate(n.getDate() - 1); return (d.toDateString() === n.toDateString() ? 'היום' : d.toDateString() === day.toDateString() ? 'אתמול' : d.getDate() + '.' + (d.getMonth() + 1)) + ' בשעה ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
const ses = { slot: 'auto0', base: 0, asked: true, moved: false, fresh: false, here: 0, there: 0, sram: null, writing: false };
function begin(rec, saves) { Object.assign(ses, { slot: shelf.spare(saves), base: rec?.at || 0, asked: shelf.cloud.state !== 'wait', moved: false, fresh: false, here: performance.now(), there: performance.now(), sram: emu.getSave(), writing: false }); }
const small = document.createElement('canvas'); small.width = 120; small.height = 80;
function picture() { try { const c = document.createElement('canvas'), g = c.getContext('2d'), im = new ImageData(240, 160); c.width = 240; c.height = 160; im.data.set(new Uint8Array(emu.memory.buffer, emu.fbptr(), 153600)); for (let i = 3; i < 153600; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); small.getContext('2d').drawImage(c, 0, 0, 120, 80); return small.toDataURL('image/jpeg', .72); } catch { return ''; } }
const record = slot => ({ game: id, slot, at: Date.now(), pic: picture(), sav: emu.getSave(), state: emu.getState(), flow: flow.out });
// force = also when no button was pressed since the last save
async function keep(account, force) {
  if (!emu || !(force || ses.moved || account && ses.fresh)) return null; const now = performance.now(), rec = record(ses.slot);
  ses.moved = false; ses.here = now; ses.fresh = !account; if (account) ses.there = now; const ok = await shelf.save(rec, account); ses.kept = ok; status(); return ok;
}
setInterval(() => {
  if (!running || paused) return; const now = performance.now(), s = emu.getSave();
  if (!shelf.same(s, ses.sram)) { ses.sram = s; ses.writing = true; }                         // the game itself is writing its save
  else if (ses.writing) { ses.writing = false; keep(true, true).then(ok => say(saved(ok))); }
  else if (now - ses.there > 30000) keep(true); else if (now - ses.here > 4000) keep(false);
}, 1000);
const saved = ok => ok || shelf.cloud.state === 'on' ? 'נשמר' : shelf.cloud.state === 'wait' ? 'שומר…' : 'השמירה נכשלה. כדאי להוריד קובץ שמירה מהתפריט.';
let hush; function say(t, act) { const b = $('say'); clearTimeout(hush); b.textContent = t; b.hidden = false; b.disabled = !act; b.onclick = act || null; hush = setTimeout(() => b.hidden = true, act ? 20000 : 2200); }
function status() {
  const c = shelf.cloud, acc = c.state === 'on' && !c.failed, last = Math.max(ses.base, acc && c.last || 0);
  $('flow').textContent = flow.out ? `המהירות כאן: ${Math.round(flow.out.fps)} תמונות בשנייה` : '';
  $('where').textContent = acc ? 'המשחק נשמר לבד כל הזמן, במכשיר הזה וגם בחשבון Claude שלך.' + (c.last ? ' נשמר לאחרונה ' + when(last) + '.' : '')
    : ses.kept === false ? 'הדפדפן הזה לא מאפשר לשמור. כדאי להוריד קובץ שמירה לפני שסוגרים.' : c.state === 'wait' ? 'המשחק נשמר לבד במכשיר הזה. עוד מתחבר לשמירה בחשבון.' : 'המשחק נשמר לבד במכשיר הזה בלבד. כדאי להוריד קובץ שמירה מדי פעם.';
}
shelf.cloud.change = () => {
  const c = shelf.cloud; if (!running) { welcome(); return; } status(); if (ses.asked || c.state === 'wait') return; ses.asked = true;
  // the account answered late and knows a newer place than the one we started from: keep it, and offer to go there
  const d = ['auto0', 'auto1'].map(s => c.docs.get(id + '-' + s)).filter(Boolean).sort((a, b) => b.at - a.at)[0]; if (!d || d.at <= ses.base) return;
  if (d.slot === ses.slot) { c.dirty.delete(id + '-' + ses.slot); ses.slot = ses.slot === 'auto0' ? 'auto1' : 'auto0'; ses.fresh = true; }
  say('יש שמירה חדשה יותר, מ' + when(d.at) + '. לחץ כדי לעבור אליה', async () => { $('say').hidden = true; const rec = await shelf.unpack(d); if (rec) await go(rec); });
};
async function go(rec) { await keep(true); if (await boot(rom, rec)) closeMenu(); }
addEventListener('pagehide', () => keep(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) { pad.clear(); keep(true); paused = true; } else { paused = !$('sheet').hidden; audio?.resume(); } });

// --- controls -------------------------------------------------------------------
let brief = 0;                                                   // a tap shorter than one picture still counts
const pad = controls($('pad'), (k, hit) => { if ((k ^ keys) & k & 0xF0) pressed = performance.now(); keys = k; brief |= hit; if (hit) { ses.moved = true; audio?.resume(); } }, () => running && !paused, (x, y) => { gaze[0] = x; gaze[1] = y; }, a => { tilt = a; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => fingers.delete(e.pointerId));
const fingers = new Map(); let gap = 0; const closer = f => { if (gl.chase) gl.near = Math.min(1.9, Math.max(.5, gl.near * f)); else gl.zoom = Math.min(1.7, Math.max(.6, gl.zoom * f)); };
$('view').addEventListener('pointerdown', e => { if (!e.target.closest('#tools,.spin')) fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
$('view').addEventListener('pointermove', e => { const p = fingers.get(e.pointerId); if (!p || !gl) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size > 1) { const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) closer(g / gap); gap = g; }
  else { dragged = 20; aim = null; if (eyes) { gl.lookYaw = turn(gl.lookYaw + dx * .006); gl.lookPitch = Math.min(.9, Math.max(-.8, gl.lookPitch + dy * .004)); }
    else { gl.yaw = turn(gl.yaw - dx * .0075); if (gl.chase) gl.low = Math.min(1.2, Math.max(.08, gl.low + dy * .005)); else gl.pitch = Math.min(1.45, Math.max(.22, gl.pitch + dy * .005)); } } });
$('view').addEventListener('wheel', e => { if (gl) closer(1 - e.deltaY * .001); }, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault()); $('play').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

for (const [b, d] of [['tl', -1], ['tr', 1]]) $(b).onclick = () => { if (gl) aim = ((aim ?? looks()) + d + 4) % 4; };
$('t3').onclick = () => { want3d = !want3d; $('t3').setAttribute('aria-pressed', want3d); miss = 99; };
// three ways to look: from behind the character, through its eyes, and from above
const VIEWS = { behind: 'מאחור', eyes: 'עיניים', above: 'מלמעלה' };
const setView = v => { view = VIEWS[v] ? v : 'behind'; const old = gl && looks(); eyes = view === 'eyes' && !!gl;
  if (gl) { gl.eyes = eyes; gl.chase = view === 'behind'; gl.gy = undefined; gl.lookYaw = gl.lookPitch = 0; if (eyes) { face(old); gl.turn = gl.head; turned = 0; due = null; } else gl.yaw = turn(-old * Q); aim = null; }
  $('play').classList.toggle('eyes', eyes); $('eyes').textContent = VIEWS[view]; try { localStorage.setItem('view', view); if (eyes && !localStorage.getItem('stick')) { localStorage.setItem('stick', 1); say('הג\'ויסטיק מימין מזיז את המבט'); } } catch {} };
$('eyes').onclick = () => { if (!want3d) { $('t3').click(); return; } const l = Object.keys(VIEWS); setView(l[(l.indexOf(view) + 1) % 3]); };
$('fast').onclick = () => { speed = speed === 1 ? 3 : 1; $('fast').setAttribute('aria-pressed', speed > 1); };
$('keep').onclick = async () => { pad.clear(); say('שומר…'); say(saved(await keep(true, true))); };
const SLOT = { slot1: 'מקום 1', slot2: 'מקום 2', slot3: 'מקום 3' };
async function slots() {
  const l = await shelf.list(id), box = $('slots'); box.textContent = '';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const other = ses.slot === 'auto0' ? l.auto1 : l.auto0, rows = [...Object.keys(SLOT).map(s => [s, SLOT[s], l[s]])]; if (other) rows.push([null, 'לפני כן', other]);
  for (const [slot, name, rec] of rows) {
    const card = el('div', 'slot'), pic = el(rec?.pic ? 'img' : 'div', 'pic'); if (rec?.pic) { pic.src = rec.pic; pic.alt = ''; } const words = el('div', 'words'); words.append(el('b', '', name), el('span', '', rec ? when(rec.at) : 'ריק')); card.append(pic, words);
    if (slot) { const b = el('button', '', 'שמירה'); b.onclick = async () => { if (rec && !b.sure) { b.sure = true; b.textContent = 'להחליף?'; return; } const ok = await shelf.save(record(slot), true); $('note').textContent = ok || shelf.cloud.state === 'on' ? 'נשמר ב' + name + '.' : saved(false); slots(); }; card.append(b); }
    if (rec) { const b = el('button', 'load', 'טעינה'); b.onclick = () => go(rec); card.append(b); }
    box.append(card);
  }
}
const closeMenu = () => { $('sheet').hidden = true; paused = false; last = performance.now(); };
$('menu').onclick = () => { pad.clear(); paused = true; $('note').textContent = ''; $('sheet').hidden = false; $('sheet').firstElementChild.scrollTop = 0; $('close').focus({ preventScroll: true }); status(); keep(true); slots(); };
$('close').onclick = closeMenu;
const picks = (box, key, set, first = '1') => { const l = [...$(box).children], go = v => { l.forEach(b => b.setAttribute('aria-pressed', b.value === v)); set(v); try { localStorage.setItem(key, v); } catch {} }; l.forEach(b => b.onclick = () => go(b.value)); let v; try { v = localStorage.getItem(key); } catch {} go(l.some(b => b.value === v) ? v : first); };
picks('quick', 'swift', v => swift = +v); picks('shells', 'shell', v => document.documentElement.dataset.shell = v, 'grape');
const sizes = $('sizes').querySelectorAll('button'), setSize = v => { document.documentElement.style.setProperty('--s', v); sizes.forEach(b => b.setAttribute('aria-pressed', b.value === v)); try { localStorage.setItem('pad', v); } catch {} size(); };
sizes.forEach(b => b.onclick = () => setSize(b.value)); { let v; try { v = localStorage.getItem('pad'); } catch {} setSize([...sizes].some(b => b.value === v) ? v : '1'); }
$('cam').onclick = () => { if (gl) { aim = null; gl.yaw = 0; gl.pitch = .86; gl.zoom = gl.near = 1; gl.low = .6; gl.lookYaw = gl.lookPitch = 0; } $('close').click(); };
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? 'הפעלת צליל' : 'השתקת צליל'; };
$('reset').onclick = async () => { const b = $('reset'); if (!b.sure) { b.sure = true; b.textContent = 'להתחיל מהמסך הראשון? לחץ שוב'; setTimeout(() => { b.sure = false; b.textContent = 'הפעלת המשחק מחדש'; }, 5000); return; } go({ sav: emu.getSave(), at: Date.now() }); };
$('load').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const b = new Uint8Array(await f.arrayBuffer()); let rec = null;
  if (b[0] === 123) try { rec = await shelf.unpack(JSON.parse(new TextDecoder().decode(b))); } catch {}
  if (rec && rec.game !== id) { $('note').textContent = 'קובץ השמירה הזה שייך למשחק אחר.'; return; }
  if (!rec && b[0] !== 123 && b.length >= 0x8000 && b.length <= 0x20100) rec = { sav: b, at: Date.now() };
  if (!rec) { $('note').textContent = 'זה לא נראה כמו קובץ שמירה.'; return; } await go(rec); keep(true, true);
};
let dl; window.claude?.use?.('downloads').then(d => dl = d);
$('out').onclick = async () => {
  const d = new Date(), name = `gameboy-3d-save-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.json`, data = new Blob([JSON.stringify(await shelf.pack(record('auto0')))], { type: 'application/json' });
  if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); $('note').textContent = 'הקובץ ירד.'; return; }
  if (!dl) { $('note').textContent = 'הורדת קבצים לא זמינה בתצוגה הזו.'; return; }
  try { await dl.save({ filename: name, data }); $('note').textContent = 'קובץ השמירה מוכן.'; } catch (e) { $('note').textContent = e?.code === 'declined' ? 'ההורדה בוטלה.' : 'הקובץ לא נשמר.'; }
};
window.__t = { get near() { return near; }, shelf, ses, keep, pad, get emu() { return emu; }, get world() { return world; }, get gl() { return gl; }, get shown() { return shown; }, get way() { return way; }, setEyes: v => setView(v ? 'eyes' : 'above'), setView, press(k) { keys = k; }, gaze, glance, lean: a => { tilt = a; }, step(n = 1) { for (; n > 0; n--) emu.frame(steer(keys)); paint(); }, face: w => { face(w); gl.turn = gl.head; }, pause(v) { paused = v; }, paint };
