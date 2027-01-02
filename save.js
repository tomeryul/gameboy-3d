// Where saves live. A save is one record: the whole machine (state), the cartridge's own memory (sav), a small picture and the time.
// Every record is kept on this device (IndexedDB) and, when the page runs inside Claude, also in the player's private part of the page's database.
// The game file itself is only ever kept on the device.
const SLOTS = ['auto0', 'auto1', 'slot1', 'slot2', 'slot3'];

// --- this device ------------------------------------------------------------------
const db = new Promise(r => { try { const q = indexedDB.open('gba3d', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => r(q.result); q.onerror = q.onblocked = () => r(null); } catch { r(null); } });
let store = null; db.then(d => store = d);
export const put = (k, v) => { const go = d => d ? new Promise(r => { try { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = () => r(true); t.onerror = t.onabort = () => r(false); t.commit?.(); } catch { r(false); } }) : false;
  return store ? go(store) : db.then(go); };                                                // no waiting when the page is about to be put away
export const get = async k => { const d = await db; if (!d) return null; return new Promise(r => { try { const q = d.transaction('f').objectStore('f').get(k); q.onsuccess = () => r(q.result ?? null); q.onerror = () => r(null); } catch { r(null); } }); };
export const tag = b => { let h = b.length; for (let i = 0; i < b.length; i += 997) h = (h * 31 + b[i]) | 0; return (h >>> 0).toString(36); };
const crc = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return h >>> 0; };
export const same = (a, b) => !!a && !!b && a.length === b.length && crc(a) === crc(b);

// --- packing ----------------------------------------------------------------------
const pipe = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
const text = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function pack(r) {
  const gz = typeof CompressionStream !== 'undefined', p = async b => b ? text(gz ? await pipe(b, new CompressionStream('gzip')) : b) : '';
  return { format: 'gameboy-3d-save', v: 1, gz, game: r.game, slot: r.slot, at: r.at, pic: r.pic || '', flow: r.flow || null, sum: r.state ? crc(r.state) : 0, state: await p(r.state), sav: await p(r.sav) };
}
export async function unpack(d) {
  if (!d || d.format !== 'gameboy-3d-save' || typeof d.sav !== 'string') return null;
  try {
    const p = async s => s ? (d.gz ? await pipe(bytes(s), new DecompressionStream('gzip')) : bytes(s)) : null, state = await p(d.state), sav = await p(d.sav);
    if (state && crc(state) !== d.sum) return null;
    return { game: String(d.game), slot: SLOTS.includes(d.slot) ? d.slot : 'auto0', at: +d.at || 0, pic: /^data:image\/jpeg;base64,[\w+/=]+$/.test(d.pic) ? d.pic : '', state, sav };
  } catch { return null; }
}

// --- the account --------------------------------------------------------------------
// 'none' = this view has no account storage, 'wait' = still asking, 'on' = reading and writing work, 'off' = it stopped working
export const cloud = { state: 'wait', docs: new Map(), dirty: new Map(), busy: false, change: () => {} };
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, undefined))]);
let shelf = null;
export const ready = (async () => {
  const use = window.claude?.use; if (!use) { cloud.state = 'none'; return; }
  try {
    const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), me = d && u && await u.id();
    if (!me) { cloud.state = 'none'; return; }
    shelf = d.collection('data/users/' + me);
    // only an answer that the server itself confirmed says what is really there
    await new Promise((ok, no) => { let stop, done = false; stop = shelf.onSnapshot(s => { if (done || s.metadata.fromCache) return; done = true; for (const x of s.docs) cloud.docs.set(x.id, x.data()); setTimeout(() => stop?.()); ok(); }, no); });
    cloud.state = 'on';
  } catch (e) { console.warn('account saves', e?.code || e); cloud.state = 'off'; }
})().finally(() => { cloud.change(); drain(); });
async function drain() {
  if (cloud.busy || cloud.state !== 'on') return; cloud.busy = true;
  while (cloud.dirty.size) {
    const [key, rec] = cloud.dirty.entries().next().value; cloud.dirty.delete(key);
    try { const d = await pack(rec), w = () => shelf.doc(key).set(d); try { await w(); } catch (e) { if (e?.code !== 'unavailable' && e?.code !== 'resource_exhausted') throw e; await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500)); await w(); } cloud.docs.set(key, d); cloud.last = rec.at; cloud.failed = false; }
    catch (e) { console.warn('account save', e?.code || e); cloud.failed = true; if (!cloud.dirty.has(key)) cloud.dirty.set(key, rec); if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code)) cloud.state = 'off'; break; }
    cloud.change();
  }
  cloud.busy = false; cloud.change();
}

// --- the shelf of saves of one game -----------------------------------------------------
const local = (game, slot) => `save-${game}-${slot}`;
// all saves of a game, the newest copy of each slot; waits a little for the account
export async function list(game, wait = 0) {
  if (wait && cloud.state === 'wait') await within(ready, wait);
  const out = {};
  for (const slot of SLOTS) { const a = await get(local(game, slot)), b = cloud.docs.get(game + '-' + slot); out[slot] = a && (!b || a.at >= b.at) ? a : b ? await unpack(b) || a : null; }
  return out;
}
export const newest = l => ['auto0', 'auto1'].map(s => l[s]).filter(Boolean).sort((a, b) => b.at - a.at)[0] || null;
// the newest thing in the account, for a device that no longer has the game file
export const latest = () => [...cloud.docs.values()].filter(d => d.format === 'gameboy-3d-save').sort((a, b) => b.at - a.at)[0] || null;
// a session writes over the older of the two automatic saves, so the place where it started is never lost
export const spare = l => !l.auto0 ? 'auto0' : !l.auto1 ? 'auto1' : l.auto0.at <= l.auto1.at ? 'auto0' : 'auto1';
export async function save(rec, account) {
  const here = put(local(rec.game, rec.slot), rec);
  if (account) { cloud.dirty.set(rec.game + '-' + rec.slot, rec); if (cloud.state === 'on') drain(); }
  return here;
}
