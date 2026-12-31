// Live camera, then a small photo studio: better light, and a cut-out that removes a plain background.
const Camera = (function () {
  const MAX = 900, TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], MB = 15;
  let stream = null, facing = 'environment', done = null, base = null, opt = null, box = null, hasCut = false, timer = 0, out = null;
  const q = s => box.querySelector(s), stop = () => { clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
  function finish(v) { stop(); const b = box; box = null; if (b) b.remove(); base = null; const d = done; done = null; if (d) d(v) }
  function shell(html) { if (!box) { box = document.createElement('div'); box.className = 'cam'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Garment photo'); document.body.appendChild(box); box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); finish(null) } }) } box.innerHTML = html }
  const pickHtml = '<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden data-pick><input type="file" accept="image/*" capture="environment" hidden data-snap>';
  function wirePick() { box.querySelectorAll('input[type=file]').forEach(i => i.onchange = () => i.files[0] && fromFile(i.files[0])) }
  function message(title, text) {
    stop(); shell(`<div class="cam-msg"><h2>${title}</h2><p>${text}</p><div class="row"><button class="b p" data-c="retry">Try again</button><button class="b" data-c="snap">Use the phone’s camera app</button><button class="b" data-c="pick">Choose a photo</button><button class="b" data-c="x">Cancel</button></div>${pickHtml}</div>`);
    wirePick(); bind({ retry: live, snap: () => q('[data-snap]').click(), pick: () => q('[data-pick]').click(), x: () => finish(null) });
  }
  function bind(m) { box.onclick = e => { const b = e.target.closest('[data-c]'); if (b && m[b.dataset.c]) m[b.dataset.c](b) }; const f = box.querySelector('[data-focus]') || box.querySelector('button'); if (f) f.focus() }
  async function live() {
    stop(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return message('Live camera isn’t available here', 'Browsers only allow the live camera on a secure (https) page or a file opened on a computer. You can still take a picture with your phone’s camera app or choose one.');
    shell(`<div class="cam-stage"><video playsinline muted autoplay></video><div class="cam-frame" aria-hidden="true"></div><div class="cam-count" aria-live="assertive"></div><p class="cam-tip">Lay it flat or hang it against a plain wall</p></div>
     <div class="cam-bar"><button class="cam-b" data-c="x">Cancel</button><button class="cam-b" data-c="pick">Gallery</button><button class="cam-shot" data-c="shot" data-focus aria-label="Take photo"></button><button class="cam-b" data-c="wait">3s timer</button><button class="cam-b" data-c="flip">Flip</button></div>${pickHtml}`);
    wirePick(); bind({ x: () => finish(null), pick: () => q('[data-pick]').click(), shot: shoot, flip: () => { facing = facing === 'user' ? 'environment' : 'user'; live() }, wait: countdown });
    const mine = box; let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } }) }
    catch (e) { if (box !== mine) return; const n = e && e.name; return n === 'NotAllowedError' || n === 'SecurityError' ? message('Camera access is blocked', 'Allow the camera for this page in your browser’s address bar or site settings, then try again.') : n === 'NotFoundError' || n === 'OverconstrainedError' ? message('No camera found', 'Connect a camera, or choose a photo you already have.') : message('The camera didn’t start', 'Another app may be using it. Close that app, then try again.') }
    if (box !== mine || !q('video')) { s.getTracks().forEach(t => t.stop()); return }
    stream = s; const v = q('video'), f = (s.getVideoTracks()[0].getSettings() || {}).facingMode; v.srcObject = s; v.classList.toggle('mirror', f === 'user' || (!f && facing === 'user')); v.play().catch(() => {});
  }
  function countdown() { clearInterval(timer); let n = 3; const c = q('.cam-count'); c.textContent = n; timer = setInterval(() => { n--; if (n) c.textContent = n; else { clearInterval(timer); c.textContent = ''; shoot() } }, 1000) }
  function shoot() { const v = q('video'); if (!v || !v.videoWidth) return; const k = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight)), c = canvas(Math.round(v.videoWidth * k), Math.round(v.videoHeight * k)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); stop(); base = c; studio() }
  function fromFile(file) {
    const bad = t => box ? message('That photo can’t be used', t) : toast(t);
    if (!TYPES.includes(file.type)) return bad('Choose a JPG, PNG, WebP or GIF. iPhone HEIC photos need converting to JPG first.');
    if (file.size > MB * 1048576) return bad(`It’s ${(file.size / 1048576).toFixed(1)} MB and the limit is ${MB} MB.`);
    stop(); const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, MAX / Math.max(im.width, im.height)), c = canvas(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); base = c; studio() };
    im.onerror = () => { URL.revokeObjectURL(url); bad('The file may be damaged. Try another one.') }; im.src = url;
  }
  // ---- studio ----
  function light(d, bright) { // stretch the tonal range gently, then brighten
    const h = new Uint32Array(256), n = d.length / 4; for (let i = 0; i < d.length; i += 4) h[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++;
    let lo = 0, hi = 255, a = 0; if (opt.light) { while (a < n * .01 && lo < 90) a += h[lo++]; a = 0; while (a < n * .01 && hi > 170) a += h[hi--] }
    const g = 1 / (1 + bright / 100), t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = 255 * Math.pow(Math.max(0, Math.min(1, (i - lo) / (hi - lo))), g);
    for (let i = 0; i < d.length; i += 4) { d[i] = t[d[i]]; d[i + 1] = t[d[i + 1]]; d[i + 2] = t[d[i + 2]] }
  }
  function cut(d, w, h, tol) { // flood in from the edges through pixels that look like the background
    const seeds = [], B = 12, per = [[0, 0, 1, 0, w], [0, h - 1, 1, 0, w], [0, 0, 0, 1, h], [w - 1, 0, 0, 1, h]];
    for (const [x0, y0, dx, dy, len] of per) for (let b = 0; b < B; b++) { let r = 0, g = 0, bl = 0, n = 0; for (let i = Math.floor(b * len / B); i < Math.floor((b + 1) * len / B); i += 2) { const p = ((y0 + dy * i) * w + x0 + dx * i) * 4; r += d[p]; g += d[p + 1]; bl += d[p + 2]; n++ } if (n) seeds.push([r / n, g / n, bl / n]) }
    const med = [0, 1, 2].map(c => seeds.map(s => s[c]).sort((a, b) => a - b)[seeds.length >> 1]), refs = seeds.filter(s => Math.hypot(s[0] - med[0], s[1] - med[1], s[2] - med[2]) < 70);
    const m = new Uint8Array(w * h), st = new Int32Array(w * h); let sp = 0, gone = 0; const far = tol * tol, step = (tol * .55) ** 2;
    const near = p => { const i = p * 4; for (const s of refs) if ((d[i] - s[0]) ** 2 + (d[i + 1] - s[1]) ** 2 + (d[i + 2] - s[2]) ** 2 < far) return true; return false };
    const push = p => { if (!m[p]) { m[p] = 1; st[sp++] = p } }; for (let x = 0; x < w; x++) for (const p of [x, (h - 1) * w + x]) if (near(p)) push(p); for (let y = 0; y < h; y++) for (const p of [y * w, y * w + w - 1]) if (near(p)) push(p);
    while (sp) { const p = st[--sp], x = p % w; gone++; for (const n of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) { if (n < 0 || n >= m.length || m[n]) continue; const a = p * 4, b = n * 4; if ((d[a] - d[b]) ** 2 + (d[a + 1] - d[b + 1]) ** 2 + (d[a + 2] - d[b + 2]) ** 2 < step && near(n)) push(n) } }
    const share = gone / m.length; if (share < .04 || share > .96) return false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += m[Y * w + X]; n++ } } const f = s / n; d[(y * w + x) * 4 + 3] = m[y * w + x] ? 0 : f > .5 ? 60 : f > .2 ? 170 : 255 }
    return true;
  }
  function trim(c) { const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height; let a = w, b = h, e = 0, f = 0; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 150) { if (i < a) a = i; if (i > e) e = i; if (y < b) b = y; if (y > f) f = y } if (e <= a) return c; const o = canvas(e - a + 1, f - b + 1); o.getContext('2d').drawImage(c, -a, -b); return o }
  function render() {
    const c = canvas(base.width, base.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(base, 0, 0); const im = x.getImageData(0, 0, c.width, c.height); hasCut = false; const note = q('.st-note');
    if (opt.cut) hasCut = cut(im.data, c.width, c.height, opt.tol); light(im.data, opt.bright); x.putImageData(im, 0, 0); out = hasCut ? trim(c) : c;
    note.textContent = opt.cut && !hasCut ? 'Couldn’t separate the background. Move the strength slider, or retake it against a plain wall.' : ''; const p = q('.st-view'); p.replaceChildren(out); p.classList.toggle('cutout', hasCut);
  }
  function studio() {
    opt = { light: true, bright: 0, cut: false, tol: 46 };
    shell(`<div class="studio"><div class="st-view"></div><div class="st-side"><h2>Finish your photo</h2>
     <label class="sw"><span><b>Remove background</b><small>Works best on a plain wall, floor or bed sheet</small></span><input type="checkbox" data-o="cut"></label>
     <label class="rg" hidden data-tol>Strength<input type="range" min="14" max="110" value="46" data-o="tol"></label>
     <label class="sw"><span><b>Improve lighting</b><small>Clearer whites and deeper blacks</small></span><input type="checkbox" checked data-o="light"></label>
     <label class="rg">Brightness<input type="range" min="-40" max="60" value="0" data-o="bright"></label><p class="st-note" role="status"></p>
     <div class="row"><button class="b p" data-c="use" data-focus>Use photo</button><button class="b" data-c="again">Retake</button><button class="b" data-c="x">Cancel</button></div></div></div>`);
    box.oninput = e => { const o = e.target.dataset.o; if (!o) return; opt[o] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value); if (o === 'cut') q('[data-tol]').hidden = !opt.cut; cancelAnimationFrame(render.f); render.f = requestAnimationFrame(render) };
    bind({ x: () => finish(null), again: live, use }); render();
  }
  function colour() { const w = out.width, h = out.height, d = out.getContext('2d').getImageData(0, 0, w, h).data, bins = {}; for (let y = Math.floor(h * .25); y < h * .75; y += 3) for (let x = Math.floor(w * .3); x < w * .7; x += 3) { const p = (y * w + x) * 4; if (d[p + 3] < 200) continue; const k = (d[p] >> 5) + '-' + (d[p + 1] >> 5) + '-' + (d[p + 2] >> 5), b = bins[k] || (bins[k] = [0, 0, 0, 0]); b[0] += d[p]; b[1] += d[p + 1]; b[2] += d[p + 2]; b[3]++ } const t = Object.values(bins).sort((a, b) => b[3] - a[3])[0]; return t ? Garment.nearest([t[0] / t[3], t[1] / t[3], t[2] / t[3]]) : '' }
  function use() { cancelAnimationFrame(render.f); render(); let u; if (hasCut) { u = out.toDataURL('image/webp', .86); if (!u.startsWith('data:image/webp')) u = out.toDataURL('image/png') } else { const c = canvas(out.width, out.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(out, 0, 0); u = c.toDataURL('image/jpeg', .84) } finish({ url: u, colour: colour() }) }
  const start = fn => new Promise(r => { if (done) finish(null); done = r; fn() });
  return { open: () => start(live), edit: file => start(() => { shell('<div class="cam-msg"><p>Opening photo…</p></div>'); fromFile(file) }) };
})();
