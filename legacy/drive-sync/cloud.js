// Google sign-in + Google Drive sync. Runs fully in the browser (no server).
// Data goes to a hidden app-only folder in the person's own Drive (scope drive.appdata).
(function () {
  const CID = (window.AIW_CONFIG || {}).GOOGLE_CLIENT_ID || '';
  const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
  const FILE = 'atelier-wardrobe-sync.json', AK = 'aiw-auth', DRIVE = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  let auth = null, token = null, client = null, pending = null, timer = null, busy = false, applying = false, status = '', last = null;
  try { auth = JSON.parse(localStorage.getItem(AK)); last = auth && auth.last || null } catch (e) {}
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
  const persist = () => { try { localStorage.setItem(AK, JSON.stringify(Object.assign({}, auth, { last }))) } catch (e) {} };
  const isG = () => !!(auth && auth.mode === 'google');

  function gsi() {
    return window.google && google.accounts ? Promise.resolve() : new Promise((ok, no) => { const s = el('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s) });
  }
  async function connect() { // must be called from a click
    if (!CID) { toast('Add your Google Client ID in src/js/config.js (see docs/GOOGLE-SETUP.md)'); return false }
    try { await gsi() } catch (e) { toast('Could not reach Google. Check your connection.'); return false }
    client = client || google.accounts.oauth2.initTokenClient({
      client_id: CID, scope: SCOPE,
      callback: r => { const ok = !!(r && r.access_token && (!google.accounts.oauth2.hasGrantedAllScopes || google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE))); if (ok) token = r.access_token; else if (r && r.access_token) toast('Please allow access to the app\u2019s Drive folder so your wardrobe can be saved.'); done(ok) },
      error_callback: () => done(false)
    });
    return new Promise(res => { pending = res; client.requestAccessToken({ prompt: isG() ? '' : 'consent' }) });
  }
  const done = v => { if (pending) { pending(v); pending = null } };
  async function api(url, o) {
    const r = await fetch(url, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + token }, o && o.headers) }));
    if (r.status === 401) { token = null; status = 'Disconnected \u2014 reconnect'; ui(); throw new Error('auth') }
    if (!r.ok) throw new Error('http ' + r.status);
    return r;
  }
  const find = async () => { const j = await (await api(DRIVE + '?spaces=appDataFolder&fields=files(id)&q=' + encodeURIComponent("name='" + FILE + "'"))).json(); return j.files && j.files[0] || null };
  async function pull() { const f = await find(); return f ? (await api(DRIVE + '/' + f.id + '?alt=media')).json() : null }
  async function push() {
    const data = JSON.stringify({ app: 'atelier-wardrobe', version: 3, saved: new Date().toISOString(), state: S, photos: PH }), f = await find();
    if (f) return api(UP + '/' + f.id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: data });
    const b = 'aiwb' + Date.now(), body = '--' + b + '\r\nContent-Type: application/json\r\n\r\n' + JSON.stringify({ name: FILE, parents: ['appDataFolder'] }) + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' + data + '\r\n--' + b + '--';
    return api(UP + '?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
  }
  async function apply(o) {
    applying = true;
    try { S = L.migrate(o.state); S.photosCopied = true; Object.keys(PH).forEach(k => delete PH[k]); try { await idbClear() } catch (e) {}
      for (const [k, v] of Object.entries(o.photos || {})) if (typeof v === 'string' && v.startsWith('data:image/')) { PH[k] = v; try { await idbPut(k, v) } catch (e) {} }
      UI.cur = null; UI.edit = null; UI.pedit = null; commit('Loaded from Google Drive') } finally { applying = false }
  }
  async function sync() {
    if (busy || !token || !isG()) return; busy = true; status = 'Saving\u2026'; ui();
    try { await push(); last = Date.now(); status = 'Saved to Drive'; persist() } catch (e) { if (token) status = 'Sync failed \u2014 try again' }
    busy = false; ui();
  }
  function schedule() { if (!token || !isG() || applying) return; clearTimeout(timer); status = 'Saving\u2026'; ui(); timer = setTimeout(sync, 3000) }
  const _save = save; save = function () { _save.apply(this, arguments); schedule() };

  async function login() {
    if (!(await connect())) return;
    try {
      const u = await (await api('https://www.googleapis.com/oauth2/v3/userinfo')).json();
      auth = { mode: 'google', email: u.email, name: u.name || u.email, picture: u.picture }; const remote = await pull();
      if (remote && remote.state && Array.isArray(remote.state.items)) {
        if (confirm('A saved wardrobe was found in your Google Drive' + (remote.saved ? ' (saved ' + new Date(remote.saved).toLocaleString() + ')' : '') + '.\n\nOK = load it here (replaces the data on this device)\nCancel = keep this device\u2019s data and replace the Drive copy')) await apply(remote); else await push();
      } else await push();
      last = Date.now(); status = 'Saved to Drive'; persist(); closeGate(); ui(); toast('Signed in as ' + u.email);
    } catch (e) { auth = null; token = null; ui(); toast('Signed in, but Drive access failed. Make sure the Google Drive API is enabled for your project.') }
  }
  async function reconnect() { if (await connect()) { status = ''; await sync() } }
  async function loadFromDrive() { try { const r = await pull(); if (!r) return toast('Nothing saved in Drive yet.'); if (confirm('Replace the data on this device with the copy in Google Drive?')) await apply(r) } catch (e) { toast('Could not read from Drive.') } }
  function logout() { try { if (token && window.google) google.accounts.oauth2.revoke(token) } catch (e) {} token = null; auth = { mode: 'guest' }; status = ''; persist(); ui(); toast('Logged out. Your data stays on this device.') }

  // ---- UI: account chip in the header + first-run login screen ----
  const wrap = el('span', 'acct'), btn = el('button', 'b'), menu = el('div', 'acctmenu'); wrap.id = 'acct'; btn.id = 'acctbtn'; btn.type = 'button'; wrap.append(btn, menu);
  const act = (t, f, p) => { const b = el('button', 'b' + (p ? ' p' : ''), t); b.type = 'button'; b.onclick = () => { wrap.classList.remove('open'); f() }; return b };
  function ui() {
    btn.replaceChildren(); menu.replaceChildren();
    if (isG()) {
      if (auth.picture) { const im = el('img'); im.src = auth.picture; im.alt = ''; im.referrerPolicy = 'no-referrer'; btn.append(im) }
      btn.append(el('span', '', String(auth.name || auth.email).split(' ')[0]));
      menu.append(el('b', '', auth.email), el('p', 'mut', (status || (token ? 'Connected' : 'Not connected to Drive')) + (last ? ' \u00b7 last saved ' + new Date(last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')));
      menu.append(token ? act('Save now', sync, true) : act('Reconnect to Drive', reconnect, true)); if (token) menu.append(act('Load from Drive', loadFromDrive));
      menu.append(act('Log out', logout));
    } else {
      btn.textContent = 'Sign in';
      menu.append(el('p', 'mut', 'Sign in with Google to keep your wardrobe in your own Google Drive and open it on any device.'), act('Continue with Google', login, true));
    }
  }
  function closeGate() { const g = document.getElementById('gate'); if (g) g.remove() }
  function gate() {
    const g = el('div'), c = el('div', 'card'); g.id = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true');
    const gb = el('button', 'b p', 'Continue with Google'), guest = el('button', 'b', 'Continue as guest'); gb.id = 'gbtn'; guest.id = 'guestbtn'; gb.type = guest.type = 'button';
    gb.onclick = login; guest.onclick = () => { auth = { mode: 'guest' }; persist(); closeGate(); ui() };
    c.append(el('h2', '', 'Welcome to Atelier\u00b7Wardrobe'), el('p', 'mut', 'Sign in with Google to save your wardrobe in your own Google Drive and use it on any device. Nothing is stored on our servers. We never see your Drive files.'), gb, guest, el('p', 'mut', 'Demo mode: selling, buying and posting are simulated.'));
    g.append(c); document.body.appendChild(g);
  }
  btn.onclick = e => { e.stopPropagation(); wrap.classList.toggle('open') };
  document.addEventListener('click', e => { if (!e.target.closest('#acct')) wrap.classList.remove('open') });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') wrap.classList.remove('open') });
  const row = document.querySelector('header .row'); if (row) row.insertBefore(wrap, row.firstChild);
  ui(); if (CID && !auth) gate();
})();
