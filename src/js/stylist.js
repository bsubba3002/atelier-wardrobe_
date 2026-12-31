// The stylist: scores every combination of your own clothes against your stylist settings. Runs on this device; no AI service is called.
const Stylist = (function () {
  const DEF = { name: 'Your stylist', vibe: 'balanced', rotate: 'fresh', weather: 'any', tone: 'warm', extras: true, fav: [], avoid: [], week: L.WEEK_OCCASIONS.slice() };
  const VIBES = { balanced: ['Balanced', 'A bit of everything'], minimal: ['Minimal', 'Quiet, neutral colours'], classic: ['Classic', 'Tailored and polished'], relaxed: ['Relaxed', 'Knits, denim, trainers'], bold: ['Bold', 'Colour and statement pieces'] };
  const ROT = { fresh: ['Wear what’s neglected', 'Brings back pieces you haven’t worn lately'], loved: ['Stick to favourites', 'Leans on what you wear most'], surprise: ['Surprise me', 'Ignores wear history'] };
  const WEA = { any: ['Any weather', ''], hot: ['Hot', 'Skips jackets and coats'], cold: ['Cold', 'Always adds a layer if you own one'] };
  const TONES = { warm: 'Warm', brief: 'Brief', playful: 'Playful' };
  const has = (i, w) => w.test(i.name), CL = /blazer|shirt|trouser|chino|loafer|derby|coat|suit|watch|silk/i, RE = /jean|knit|jumper|hoodie|t-shirt|trainer|jogger|linen|cardigan/i;
  const col = i => String(i.colour || '').toLowerCase(), hit = (i, list) => list.some(c => col(i).includes(c)), neutral = i => Garment.NEUTRAL.some(n => col(i).includes(n));
  const days = (i, today) => i.lastWorn ? Math.max(0, (new Date(today) - new Date(i.lastWorn)) / 864e5) : 400;
  function piece(i, st, today, tired) {
    let s = 0;
    if (st.rotate === 'fresh') s += Math.min(days(i, today), 120) / 6; else if (st.rotate === 'loved') s += Math.min(i.wears, 25) * .9; else s += (parseInt(i.id.replace(/\D/g, '').slice(-3) || 1, 10) * 37 % 100) / 6;
    if (hit(i, st.fav)) s += 16; if (hit(i, st.avoid)) s -= 60;
    if (st.vibe === 'minimal') s += neutral(i) ? 14 : -24; if (st.vibe === 'bold') s += neutral(i) ? -4 : 16; if (st.vibe === 'classic') s += has(i, CL) ? 14 : 0; if (st.vibe === 'relaxed') s += has(i, RE) ? 14 : 0;
    return s - (tired[i.id] || 0) * 22;
  }
  function together(a, st) { const bold = new Set(a.filter(i => !neutral(i)).map(col)).size; return st.vibe === 'bold' ? (bold === 2 ? 14 : bold === 1 ? 8 : bold > 2 ? -6 : -10) : -Math.max(0, bold - 1) * 16 + (bold === 1 ? 5 : 0) }
  function one(pool, occ, st, today, tired) {
    const ok = pool.filter(i => i.occasions.includes(occ) && !i.forSale), val = i => piece(i, st, today, tired), top = c => ok.filter(i => i.category === c).sort((a, b) => val(b) - val(a)).slice(0, 6);
    const T = top('top'), B = top('bottom'), D = top('dress'), Sh = top('shoes'), bases = [];
    T.forEach(t => B.forEach(b => bases.push([t, b]))); D.forEach(d => bases.push([d]));
    if (!bases.length) (T.length ? T : B).forEach(x => bases.push([x])); if (!bases.length) return [];
    const mean = a => a.reduce((n, i) => n + val(i), 0) / a.length; let best = null, bs = -1e9;
    for (const b of bases) for (const sh of Sh.length ? Sh : [null]) { const a = sh ? [...b, sh] : b, s = mean(a) + together(a, st); if (s > bs) { bs = s; best = a } }
    const add = (cat) => { const c = top(cat).map(x => [x, val(x) + together([...best, x], st)]).sort((a, b) => b[1] - a[1])[0]; if (c && !hit(c[0], st.avoid) && !(cat === 'accessory' && st.vibe === 'minimal' && !neutral(c[0]))) best = [...best, c[0]] };
    if (st.weather === 'cold' || (st.weather !== 'hot' && occ !== 'gym')) add('outerwear');
    if (st.extras && occ !== 'gym') add('accessory');
    return best;
  }
  const A = { work: 'work', casual: 'an easy day', gym: 'the gym', party: 'a night out', holiday: 'a holiday' };
  function why(a, occ, st, today) {
    if (!a.length) return `Nothing in this wardrobe is marked for ${occ} yet. Add an item, or tick “${occ}” on something you own.`;
    const old = a.slice().sort((x, y) => days(y, today) - days(x, today))[0], fv = a.find(i => hit(i, st.fav)), n = Math.round(days(old, today)), nm = i => i.name.toLowerCase(), out = [];
    const fact = !old.lastWorn ? `you’ve never worn the ${nm(old)}` : n > 13 ? `the ${nm(old)} has been waiting ${n > 60 ? Math.round(n / 30) + ' months' : n + ' days'}` : `everything here gets regular wear`;
    if (st.tone === 'brief') out.push(`For ${A[occ]}: ${fact}.`); else if (st.tone === 'playful') out.push(!old.lastWorn ? `The ${nm(old)} still hasn’t had its first outing. Let’s fix that.` : n > 13 ? `Remember the ${nm(old)}? It remembers you. ${n > 60 ? Math.round(n / 30) + ' months' : n + ' days'} is long enough.` : `Tried, tested and still good: your regulars, ready for ${A[occ]}.`);
    else out.push(`Chosen for ${A[occ]}: ${fact}.`);
    if (fv && st.tone !== 'brief') out.push(`I kept ${col(fv)} in because it’s one of your favourites.`);
    const bold = a.filter(i => !neutral(i)); if (st.tone !== 'brief') out.push(bold.length === 1 ? `The ${col(bold[0])} does the talking; the rest stays neutral.` : !bold.length ? 'All neutrals, so everything works together.' : '');
    if (a.some(i => hit(i, st.avoid))) out.push('One piece is a colour you avoid, because nothing else fits this occasion.');
    return out.filter(Boolean).join(' ');
  }
  function suggest(pool, occ, seed, style, today) {
    const st = { ...DEF, ...style }, tired = {}; let a = [];
    for (let k = 0; k <= (seed % 12); k++) { a = one(pool, occ, st, today, tired); a.forEach(i => tired[i.id] = (tired[i.id] || 0) + 1) }
    return { items: a, reason: why(a, occ, st, today) };
  }
  function planWeek(s, target, style, today) {
    const st = { ...DEF, ...style }, pid = s.activeProfile, pool = L.eligible(s.items.filter(i => i.profileId === pid), target), outfits = s.outfits.filter(o => !(o.profileId === pid && o.id.startsWith('o_auto_'))), plan = L.emptyPlan(), tired = {};
    L.DAYS.forEach((d, n) => {
      const occ = st.week[n], keep = s.plans[pid][d]; if (keep.worn) { const o = s.outfits.find(x => x.id === keep.outfitId); if (o) { plan[d] = keep; if (!outfits.includes(o)) outfits.push(o); return } }
      if (occ === 'none') return; const a = one(pool, occ, st, today, tired); if (!a.length) return;
      a.forEach(i => tired[i.id] = (tired[i.id] || 0) + (i.category === 'shoes' || i.category === 'accessory' ? .4 : 1)); const id = `o_auto_${pid}_${d}`;
      outfits.push({ id, profileId: pid, name: `${d}, ${occ}`, occasion: occ, itemIds: a.map(i => i.id) }); plan[d] = { outfitId: id, worn: false };
    });
    return { ...s, outfits, plans: { ...s.plans, [pid]: plan } };
  }
  return { DEF, VIBES, ROT, WEA, TONES, suggest, planWeek };
})();
