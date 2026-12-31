// Tests login + Drive sync logic with a fake Google and fake Drive (no real account needed). Run: node tests/cloud.test.js
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert');
const URL_ = 'file://' + path.resolve(__dirname, '../index.html');
const fake = drive => `window.AIW_CONFIG={GOOGLE_CLIENT_ID:'test'};window.__drive=${JSON.stringify(drive)};
window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken(){o.callback({access_token:'tok'})}}),hasGrantedAllScopes:()=>true,revoke(){}}}};
window.fetch=async(u,o={})=>{u=String(u);const J=x=>new Response(JSON.stringify(x));
if(u.includes('/oauth2/v3/userinfo'))return J({email:'ann@test.com',name:'Ann Test',picture:''});
if(u.includes('alt=media'))return new Response(window.__drive);
if(u.includes('/upload/')){const b=o.body||'';window.__drive=o.method==='PATCH'?b:b.split('\\r\\n\\r\\n')[2].split('\\r\\n--')[0];return J({id:'f1'})}
if(u.includes('/drive/v3/files?'))return J({files:window.__drive?[{id:'f1'}]:[]});return new Response('{}',{status:404})};`;
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (drive) => { const p = await (await b.newContext()).newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.addInitScript(fake(drive)); await p.goto(URL_); return p };
  let p = await open(null); await p.waitForSelector('#gate'); console.log('ok - login screen shown when a Client ID is set');
  await p.click('#gbtn'); await p.waitForSelector('#gate', { state: 'detached' }); assert((await p.innerText('#acctbtn')).includes('Ann')); console.log('ok - Google login, name shown in header');
  await p.waitForFunction(() => window.__drive); console.log('ok - first sign-in uploaded the wardrobe to Drive');
  await p.evaluate(() => { S.items[0].name = 'Cloud Tee'; save() }); await p.waitForFunction(() => window.__drive.includes('Cloud Tee'), null, { timeout: 9000 }); console.log('ok - edits auto-save to Drive');
  const saved = await p.evaluate(() => window.__drive);
  const q = await open(saved); await q.click('#gbtn'); await q.waitForSelector('#gate', { state: 'detached' }); await q.click('nav [data-tab=wardrobe]').catch(() => q.click('#navtog')); await q.evaluate(() => { UI.tab = 'wardrobe'; render() });
  assert((await q.innerText('#app')).includes('Cloud Tee')); console.log('ok - fresh browser loads the wardrobe from Drive');
  await q.click('#acctbtn'); await q.click('#acct .acctmenu button:last-child'); assert((await q.innerText('#acctbtn')).includes('Sign in')); console.log('ok - log out');
  const g = await open(null); await g.waitForSelector('#gate'); await g.click('#guestbtn'); await g.reload(); assert(!(await g.$('#gate'))); console.log('ok - guest choice remembered');
  assert.deepStrictEqual(errs, []); await b.close(); console.log('ALL CLOUD CHECKS PASSED');
})().catch(e => { console.error('FAILED:', e.message.split('\n').slice(0, 3).join('\n')); process.exit(1) });
