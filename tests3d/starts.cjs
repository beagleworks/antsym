'use strict';
// Exercise the actual controls, including the offline entry points and
// migration of a colony saved before layout numbers were introduced.
const assert=require('node:assert/strict');
const {chromium,firefox,webkit}=require('playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const engine=process.argv[2]||'chromium',root=resolve(__dirname,'..');
const type={chromium,firefox,webkit}[engine];
const problems=[];
async function check(browser,file,flat=false,phone=false){
  const context=await browser.newContext({offline:engine!=='webkit',reducedMotion:'reduce',
    hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1280,height:780}});
  await context.route(/^https?:/,r=>r.abort());
  const p=await context.newPage();
  p.setDefaultTimeout(11000);
  p.on('request',q=>{if(/^https?:/.test(q.url()))problems.push(q.url())});
  p.on('websocket',s=>problems.push(s.url()));
  p.on('pageerror',e=>problems.push(e.stack));
  const loc=v=>p.locator(v),press=v=>phone?loc(v).tap():loc(v).click(),ev=(f,x)=>p.evaluate(f,x);
  const ready=async()=>{
    await p.waitForFunction(()=>globalThis.antsym?.model?.workers?.length);
    if(!await ev(()=>antsym.paused))await press('#pause');
  };
  await p.goto(pathToFileURL(resolve(root,file)).href);
  if(!flat&&await loc('#fallback').isVisible()){
    assert.notEqual(engine,'chromium');
    await context.close();return;
  }
  await ready();
  const open=async()=>{await press('#settings');await press('#restart');};
  const number=async()=>Number(await loc('#plan-number').inputValue());
  const id=()=>ev(()=>antsym.model.nest.layout||0);
  const preview=()=>loc('#plan-image').innerHTML();
  const state=()=>ev(()=>JSON.stringify(antsym.model.serialize()));
  const compare=async wanted=>assert.ok(await ev(wanted=>{
    const s=antsym.model,n=s.nest,ref=new Architecture.Nest(s.start,s.initialSeed,wanted);
    const coords=r=>[r.x,r.y,r.z,r.rx,r.ry,r.rz,r.type];
    return (n.layout||0)===wanted&&ref.rooms.every((r,i)=>JSON.stringify(coords(n.rooms[i]))===JSON.stringify(coords(r)))&&
      ref.edges.every((e,i)=>JSON.stringify(n.edges[i].path)===JSON.stringify(e.path));
  },wanted));
  const key=flat?'aribiyori.v1':'arinoniwa.v2',backup=flat?'aribiyori.backup.v1':'arinoniwa.backup.v2';
  const initial=await id(),saved=await state();
  assert.ok(initial>=1&&initial<=999999);
  await compare(initial);
  await open();
  const first=await number(),image=await preview();
  assert.ok(first>0&&first!==initial);
  await press('#plan-random');
  assert.notEqual(await number(),first);assert.notEqual(await preview(),image);
  await press('#plan-back');
  assert.equal(await number(),first);assert.equal(await preview(),image);
  await press('#plan-mine');assert.equal(await number(),initial);
  await press('#plan-original');assert.equal(await number(),0);
  await press('[data-start=founder]');
  assert.equal(await loc('#plan-image polyline').count(),0);
  assert.match(await loc('#plan-stats').innerText(),/閉鎖中/);
  if(!flat){
    await press('[data-start=young]');assert.match(await loc('#plan-stats').innerText(),/通路1本/);
    assert.ok(await loc('#plan-image polyline').count()>0);
  }
  await press('[data-start=garden]');
  for(const invalid of ['','-6','12a','1.5','1234567']){
    await loc('#plan-number').fill(invalid);
    assert.equal(await loc('#create').isEnabled(),false);
  }
  await loc('#plan-number').fill('１３０９８３');
  await loc('#plan-number').press('Enter');
  assert.equal(await number(),130983);
  assert.ok(await loc('#create').isEnabled());
  assert.equal(await state()===saved,true);
  const reference=await preview();
  await press('#cancel');
  assert.equal(await state()===saved,true);
  assert.equal(await ev(k=>localStorage.getItem(k),backup),null);
  await open();
  await loc('#plan-number').fill('130983');
  assert.equal(await preview(),reference);
  await press('#create');await ready();await compare(130983);
  const next=await state();
  assert.notEqual(next===saved,true);
  assert.equal(await ev(k=>JSON.parse(localStorage.getItem(k)).nest.layout,backup),initial);
  await press('#settings');await press('#previous-nest');
  assert.equal(await state()===saved,true);
  await press('#settings');await press('#previous-nest');
  assert.equal(await state()===next,true);
  await p.reload();await ready();await compare(130983);
  await press('#notebook');
  assert.ok((await loc('#page').innerText()).includes('130983'));
  if(!flat){
    await press('[data-tab="3"]');
    const details=loc('#page details').filter({hasText:'初めの形で30日後'});
    await details.locator('summary').click();
    assert.equal(await details.locator('button[data-plan]').count(),4);
    await press('[data-plan="523932"]');
    assert.equal(await number(),523932);
    assert.ok((await loc('#plan-stats').textContent()).includes('12本'));
    assert.equal(await id(),130983);
  }
  await press('#close-modal');
  await open();
  await press('#plan-mine');assert.equal(await number(),130983);
  await press('#reroll');await press('#create');await ready();
  await compare(130983);
  assert.equal(await ev(k=>JSON.parse(localStorage.getItem(k)).nest.layout,backup),initial);
  // A legacy save had no layout property at all.
  await ev(()=>{antsym.reset('garden',112233,21,0);antsym.paused=true;antsym.save();});
  assert.ok(await ev(k=>!Object.hasOwn(JSON.parse(localStorage.getItem(k)).nest,'layout'),key));
  await p.reload();await ready();
  assert.deepEqual(await ev(()=>[antsym.model.initialSeed,antsym.model.env.temp]),[112233,21]);
  await compare(0);
  await open();await press('#plan-original');await press('#create');await ready();await compare(0);
  assert.equal(await ev(k=>JSON.parse(localStorage.getItem(k)).nest.layout,backup),initial);
  await context.close();
  console.log(file,phone?'タッチ':'マウス','形の変更、取消、同じ番号、復元、個体差と旧記録、オフラインを確認');
}
(async()=>{
 const b=await type.launch({headless:true,executablePath:engine==='chromium'?process.env.CHROME||undefined:undefined});
 try{
   await check(b,'index.html');
   if(engine==='chromium')await check(b,'dist/arrow.html',false,true);
   await check(b,'ui/アリ日和.html',true,engine==='chromium');
   assert.deepEqual(problems,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack,problems);process.exitCode=1});
