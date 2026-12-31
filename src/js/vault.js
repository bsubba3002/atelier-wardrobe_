// Accounts and encrypted storage. Everything a person saves is encrypted with a key only their password
// (or their recovery code) can unlock, so one account can never read another, even from the browser's own storage.
const Vault = (function () {
  const DB = 'atelier-vault', ROUNDS = 310000, SES = 'atelier-session';
  const te = new TextEncoder(), td = new TextDecoder();
  let dbp = null, me = null, key = null;
  const ok = () => !!(window.crypto && crypto.subtle && window.indexedDB);
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = u => { let s = ''; u = new Uint8Array(u); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s) };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const uname = s => String(s || '').trim().toLowerCase();

  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('users', { keyPath: 'username' }); r.result.createObjectStore('data') };
    r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error) };
  }));
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = e => rej((e.target && e.target.error) || t.error); t.onabort = () => rej(t.error || new Error('Storage was interrupted')) });
  }

  // ---- encryption ----
  async function kek(secret, salt, rounds) {
    const m = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(k, bytes, label) { const iv = rnd(12); return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(label) }, k, bytes)) } }
  const open = async (k, box, label) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv, additionalData: te.encode(label) }, k, box.ct));
  const importKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function lockWith(secret, raw, label) { const salt = rnd(16); return { salt, rounds: ROUNDS, box: await seal(await kek(secret, salt, ROUNDS), raw, label) } }
  const unlockWith = async (secret, l, label) => open(await kek(secret, l.salt, l.rounds), l.box, label);
  const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; let s = ''; while (s.length < 20) { const b = rnd(1)[0]; if (b < 240) s += A[b % 30] } return s.match(/.{5}/g).join('-') };
  const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  // ---- accounts ----
  const user = u => tx('users', 'readonly', s => s.get(uname(u)));
  async function begin(u, raw) { me = u; key = await importKey(raw); try { sessionStorage.setItem(SES, JSON.stringify({ u: u.username, k: b64(raw) })) } catch (e) {} return pub() }
  const pub = () => me && { id: me.id, username: me.username, name: me.name };
  function checkNew(username, password) {
    if (!/^[a-z0-9._@+-]{3,40}$/.test(uname(username))) throw new Error('Choose a username of 3 to 40 letters or numbers, with no spaces. An email or mobile number works too.');
    checkPw(password, username);
  }
  function checkPw(p, u) { if (String(p).length < 8) throw new Error('Use at least 8 characters for the password.'); if (uname(p) === uname(u)) throw new Error('The password can’t be the same as the username.') }
  async function signup({ username, name, password }) {
    checkNew(username, password); username = uname(username);
    const id = 'u' + b64(rnd(9)).replace(/[^a-zA-Z0-9]/g, 'x'), raw = rnd(32), code = newCode();
    const u = { username, id, name: name.trim(), created: Date.now(), pw: await lockWith(password, raw, id + ':pw'), rec: await lockWith(cleanCode(code), raw, id + ':rec') };
    try { await tx('users', 'readwrite', s => s.add(u)) } catch (e) { if (e && e.name === 'ConstraintError') throw new Error('That username is already taken on this device.'); throw e }
    await begin(u, raw); return { user: pub(), code };
  }
  const BAD = 'That username and password don’t match an account on this device.';
  async function login(username, password) {
    const u = await user(username); let raw;
    if (!u) { await kek(String(password), rnd(16), ROUNDS); throw new Error(BAD) }
    try { raw = await unlockWith(password, u.pw, u.id + ':pw') } catch (e) { throw new Error(BAD) }
    return begin(u, raw);
  }
  async function recover(username, code, password) {
    const u = await user(username); let raw;
    try { raw = await unlockWith(cleanCode(code), u.rec, u.id + ':rec') } catch (e) { throw new Error('That username and recovery code don’t match.') }
    checkPw(password, username);
    const fresh = newCode(); u.pw = await lockWith(password, raw, u.id + ':pw'); u.rec = await lockWith(cleanCode(fresh), raw, u.id + ':rec');
    await tx('users', 'readwrite', s => s.put(u)); await begin(u, raw); return { user: pub(), code: fresh };
  }
  async function changePassword(old, next) {
    const u = await user(me.username); let raw;
    try { raw = await unlockWith(old, u.pw, u.id + ':pw') } catch (e) { throw new Error('Your current password isn’t right.') }
    checkPw(next, u.username); u.pw = await lockWith(next, raw, u.id + ':pw'); await tx('users', 'readwrite', s => s.put(u)); me = u;
  }
  async function resume() {
    let s; try { s = JSON.parse(sessionStorage.getItem(SES)) } catch (e) {}
    if (!s) return null; const u = await user(s.u); if (!u) { logout(); return null }
    await begin(u, un64(s.k)); return pub();
  }
  function logout() { me = key = null; try { sessionStorage.removeItem(SES) } catch (e) {} }
  async function destroy(password) {
    try { await unlockWith(password, me.pw, me.id + ':pw') } catch (e) { throw new Error('That password isn’t right.') }
    await tx('data', 'readwrite', s => s.delete(range(me.id + ':'))); await tx('users', 'readwrite', s => s.delete(me.username)); logout();
  }
  const count = () => tx('users', 'readonly', s => s.count());

  // ---- this account's data ----
  const range = p => IDBKeyRange.bound(p, p + '\uffff');
  const need = () => { if (!key) throw new Error('Signed out') };
  async function put(k, value) { need(); const full = me.id + ':' + k, box = await seal(key, te.encode(value), full); await tx('data', 'readwrite', s => s.put(box, full)) }
  async function get(k) { need(); const full = me.id + ':' + k, box = await tx('data', 'readonly', s => s.get(full)); return box ? td.decode(await open(key, box, full)) : null }
  async function photos() {
    need(); const p = me.id + ':photo:', out = {}, keys = await tx('data', 'readonly', s => s.getAllKeys(range(p))), boxes = await tx('data', 'readonly', s => s.getAll(range(p)));
    await Promise.all(keys.map(async (k, i) => { try { out[k.slice(p.length)] = td.decode(await open(key, boxes[i], k)) } catch (e) {} })); return out;
  }
  const delPhoto = id => { need(); return tx('data', 'readwrite', s => s.delete(me.id + ':photo:' + id)) };
  const clearPhotos = () => { need(); return tx('data', 'readwrite', s => s.delete(range(me.id + ':photo:'))) };
  return { ok, signup, login, recover, changePassword, resume, logout, destroy, count, put, get, photos, putPhoto: (id, v) => put('photo:' + id, v), delPhoto, clearPhotos, get user() { return pub() } };
})();
