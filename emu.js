// Loads the mGBA core (WebAssembly, MPL-2.0) and gives it a cartridge.
export async function start(rom, sav, rate) {
  const b64 = (await import('./mgba-core.js')).default, bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const mod = await WebAssembly.compile(bin), imp = {}; let I; const dv = () => new DataView(I.exports.memory.buffer);
  for (const i of WebAssembly.Module.imports(mod)) (imp[i.module] ??= {})[i.name] = () => 0;
  Object.assign(imp.wasi_snapshot_preview1, {
    clock_time_get: (id, p, o) => { const d = new Date(); dv().setBigUint64(o, BigInt(d.getTime() - d.getTimezoneOffset() * 60000) * 1000000n, true); return 0; },
    fd_write: (f, v, n, o) => { let t = 0; for (let i = 0; i < n; i++) t += dv().getUint32(v + i * 8 + 4, true); dv().setUint32(o, t, true); return 0; },
    proc_exit: () => { throw Error('exit'); } });
  I = await WebAssembly.instantiate(mod, imp); const e = I.exports;
  try { e._start(); } catch (x) { if (x.message !== 'exit') throw x; }
  const put = b => { const p = e.alloc(b.length); new Uint8Array(e.memory.buffer).set(b, p); return p; };
  const rc = e.boot(put(rom), rom.length, sav ? put(sav) : 0, sav ? sav.length : 0, rate); if (rc) throw Error('boot ' + rc);
  // the game waits for the next picture by going round and round; the emulator can sleep through that, as mGBA does for this engine. Only where everything is exactly where it is expected
  const at = e.mem(5), v = dv(), wait = [0x8ba3, 0x421d, 0xd0fc], word = o => rom[o] | rom[o + 1] << 8, sure = v.getInt32(at + 3304, true) === 0 && v.getUint32(at + 3308, true) === 0xffffffff && v.getInt32(at + 2056, true) === 0;
  if (sure && wait.every((c, i) => word(0x492 + i * 2) === c)) v.setUint32(at + 3308, 0x08000492, true);
  return Object.assign(Object.create(e), {
    // a step whose picture nobody will see
    unseen(k) { if (sure) dv().setInt32(at + 2060, 1, true); e.frame(k); },
    getSave() { const p = e.alloc(4), n = e.save(p), at = dv().getUint32(p, true), out = new Uint8Array(e.memory.buffer).slice(at, at + n); e.release(at); e.release(p); return out; },
    getState() { const n = e.statesize(), p = e.alloc(n); e.savestate(p); const out = new Uint8Array(e.memory.buffer).slice(p, p + n); e.release(p); return out; },
    setState(b) { const p = put(b), ok = e.loadstate(p); e.release(p); return ok; } });
}
