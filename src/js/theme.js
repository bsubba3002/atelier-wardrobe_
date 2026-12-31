// Colour themes. Every surface, border and text colour is worked out from two colours, then checked for readable contrast.
const Theme = (function () {
  const THEMES = {
    mulberry: ['Mulberry', '#8f1d58', '#c9a9cf'], bottle: ['Bottle green', '#0e5a48', '#e2b3bd'], cobalt: ['Cobalt', '#2445d6', '#a9c3e6'], saffron: ['Saffron', '#e2960c', '#b5b0e0'],
    ruby: ['Ruby', '#b4213a', '#b9c6cf'], lagoon: ['Lagoon', '#08748a', '#e6cf9c'], violet: ['Violet', '#6a45c9', '#b9dccb'], graphite: ['Graphite', '#363b47', '#b4b9c4']
  };
  const DEF = { theme: 'mulberry', accent: '', mode: 'auto', font: 'atelier', shape: 'soft', density: 'roomy' };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)) };
  const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }); return .2126 * r + .7152 * g + .0722 * b };
  const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
  const until = (c, bg, to, min) => { let o = c; for (let t = 0; t <= 1 && con(o, bg) < min; t += .05) o = mix(c, to, t); return o };
  const dark = matchMedia('(prefers-color-scheme:dark)'); let now = { ...DEF };
  function apply(look) {
    now = { ...DEF, ...look }; const th = THEMES[now.theme] || THEMES.mulberry, custom = /^#[0-9a-f]{6}$/i.test(now.accent), a = custom ? now.accent : th[1], t = custom ? now.accent : th[2];
    const d = now.mode === 'dark' || (now.mode === 'auto' && dark.matches), r = document.documentElement, v = {};
    v.bg = d ? mix('#131217', t, .05) : mix('#fbfbfc', t, .22); v.card = d ? mix('#1f1e25', t, .06) : '#ffffff'; v.well = d ? mix('#2a2932', t, .08) : mix('#ffffff', t, .13);
    v.line = d ? mix('#383742', t, .1) : mix('#e2e2e8', t, .35); v.ink = d ? '#f4f2f6' : mix('#15131b', a, .16);
    v.mut = until(d ? '#a9a6b3' : mix('#6b6875', a, .12), v.bg, d ? '#ffffff' : '#000000', 4.8);
    v.acc = d && lum(a) < .06 ? mix(a, '#ffffff', .16) : a; v.on = con('#ffffff', v.acc) >= 4.5 ? '#ffffff' : con('#17131c', v.acc) >= con('#ffffff', v.acc) ? '#17131c' : '#ffffff';
    v.acct = until(a, d ? v.well : v.bg, d ? '#ffffff' : '#000000', 4.8); v.stage = d ? mix(mix('#1b1a21', a, .22), t, .06) : mix('#ffffff', t, .5);
    v.bad = until(d ? '#ff9b9b' : '#b3202e', v.bg, d ? '#ffffff' : '#000000', 4.8); v.brass = d ? '#c9a45c' : '#b18a3f';
    for (const k in v) r.style.setProperty('--' + k, v[k]);
    r.dataset.mode = d ? 'dark' : 'light'; r.dataset.font = now.font; r.dataset.shape = now.shape; r.dataset.density = now.density; r.style.colorScheme = d ? 'dark' : 'light';
    let m = document.querySelector('meta[name=theme-color]'); if (m) m.content = v.bg;
    try { localStorage.setItem('atelier-look', JSON.stringify(now)) } catch (e) {}
  }
  dark.addEventListener('change', () => apply(now));
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('atelier-look')) || {} } catch (e) {}
  apply(saved); return { THEMES, DEF, apply };
})();
