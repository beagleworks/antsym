'use strict';
// Uses Playwright as an optional development dependency. The artwork has no
// runtime dependency on Node, a web server or the network.
const assert=require('node:assert/strict');
const {chromium,firefox,webkit}=require('playwright');
const engine=process.argv[2]||'chromium';
assert.ok(['chromium','firefox','webkit'].includes(engine));
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {layout,sizes}=require('./layout.cjs');
const base=path.resolve(__dirname,'..');
const scratch=path.join(base,'.work','browser');
fs.mkdirSync(scratch,{recursive:true});
const output='アリ日和.html';
const launch=()=>({chromium,firefox,webkit})[engine].launch({
  headless:true,executablePath:engine==='chromium'?process.env.CHROME||undefined:undefined
});
const errors=[];
function check(page) {
  page.on('pageerror',err=>errors.push(err.stack));
  page.on('requestfailed',req=>errors.push(req.url().slice(0,130)+' '+req.failure()?.errorText));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
  page.setDefaultTimeout(6000);
}
async function ready(page) {
  await page.waitForFunction(()=>globalThis.antsym&&antsym.view.ants.length);
  await page.evaluate(()=>document.fonts.ready);
  assert.ok(await page.evaluate(()=>document.fonts.check('800 14px Round','アリ日和')&&document.fonts.check('23px Jersey')));
}
async function run(page) {
  const $=s=>page.locator(s);
  const click=s=>$(s).click();
  const press=k=>page.keyboard.press(k);
  const evaluate=(fn,arg)=>page.evaluate(fn,arg);
  const frame=()=>evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))));
  const wait=fn=>page.waitForFunction(fn,null,{timeout:25000});
  const point=async(x,y)=>{
    const [u,v]=await evaluate(([x,y])=>{
      const c=antsym.camera;return [x*c.sx+c.left,y*c.sy+c.top];
    },[x,y]);
    await page.mouse.click(u,v);
    await frame();
  };
  const pause=async()=>{if(!await evaluate(()=>antsym.paused))await click('#pause');};
  const track=async id=>{
    const pt=await evaluate(id=>antsym.view.positions.get(id),id);
    assert.ok(pt);
    await point(pt.x,pt.y);
    assert.equal(await evaluate(()=>antsym.track),id);
  };
  await pause();await frame();
  const tick=await evaluate(()=>antsym.model.tick);
  await page.waitForTimeout(280);
  assert.equal(await evaluate(()=>antsym.model.tick),tick);
  await click('[data-speed="5"]');
  await wait(()=>antsym.speed===5&&!antsym.paused);
  await page.waitForTimeout(280);await press('Space');
  assert.equal(await evaluate(()=>antsym.paused),true);
  assert.ok(await evaluate(()=>antsym.model.tick)>tick);
  await click('[data-speed="30"]');
  await wait(()=>antsym.speed===30);
  await click('#fast');await click('#turbo');
  await wait(()=>antsym.speed===120);await pause();
  await click('[data-speed="1"]');await pause();
  await click('#plus');assert.ok(await evaluate(()=>antsym.camera.zoom>1));
  await click('#scale');assert.equal(await evaluate(()=>antsym.camera.zoom),1);
  const hasAudio=await evaluate(()=>!!(window.AudioContext||window.webkitAudioContext));
  await click('#sound');
  if(hasAudio) {
    await wait(()=>antsym.sound.enabled);
    await click('#sound');await wait(()=>!antsym.sound.enabled);
  } else {
    assert.ok((await $('#hint').innerText()).includes('音声に対応していない'));
    assert.equal(await evaluate(()=>antsym.sound.enabled),false);
    console.log('Web Audio なしの環境で無音と案内文を確認');
  }
  await click('#settings');await click('#hide-ui');
  assert.equal(await $('#hud').isVisible(),false);
  await click('#restore-ui');
  await press('h');await press('Escape');assert.ok(await $('#hud').isVisible());
  await click('#settings');await click('#howto');
  assert.ok((await $('#dialog').innerText()).includes('地表を見る'));
  await click('#close-modal');
  console.log('時刻・ズーム・音・画面表示・ガイド');
  await frame();await track(1);
  assert.ok((await $('#inspector').innerText()).includes('女王アリ'));
  await click('#focus');
  assert.ok(await evaluate(()=>antsym.camera.zoom>2));
  await click('#focus');await click('#next-ant');
  assert.equal(await evaluate(()=>antsym.track),2);
  await click('#diary');
  assert.ok((await $('#dialog').innerText()).includes('これまでの分業'));
  await click('#resume-ant');await click('#close-card');
  await click('[data-tool=inspect]');await click('[data-track=forage]');
  assert.equal(await evaluate(()=>antsym.tracked.role),'forage');
  await click('#close-card');
  await press('q');await press('Escape');
  assert.equal(await evaluate(()=>antsym.track),null);

  // Food and terrain are editable on both projections.
  await click('[data-tool=food]');await click('[data-bait=honey]');
  await point(180,148);
  assert.equal(await evaluate(()=>antsym.model.food.length),4);
  assert.ok(await $('#hint').isVisible());
  await click('[data-tool=food]');await click('[data-bait=erase]');await point(180,144);
  assert.equal(await evaluate(()=>antsym.model.food.length),3);
  await press('Escape');
  await click('[data-tool=trail]');await click('[data-tool=view]');
  await frame();
  assert.ok(await evaluate(()=>antsym.above&&antsym.pheromone&&antsym.view.ants.every(a=>a.mode==='field')));
  assert.ok(await $('#scent-key').isVisible());
  assert.ok(!(await $('#scent-key').innerText()).includes('口移し'));
  await click('[data-tool=food]');await click('[data-bait=rock]');
  await point(177,144);
  assert.equal(await evaluate(()=>antsym.model.rocks.length),3);
  await point(177,144);
  await click('#remove-rock');assert.equal(await evaluate(()=>antsym.model.rocks.length),2);
  await click('[data-tool=food]');await click('[data-bait=protein]');
  await point(190,140);
  assert.equal(await evaluate(()=>antsym.model.food.at(-1).type),'protein');
  await point(190,136);await click('#remove');
  assert.equal(await evaluate(()=>antsym.model.food.length),3);
  await press('v');await press('p');await frame();
  assert.ok(await evaluate(()=>!antsym.above&&!antsym.pheromone));
  await press('f');await press('ArrowLeft');await press('Shift+ArrowUp');
  assert.ok(await $('#reticle').isVisible());
  await press('Enter');
  assert.equal(await evaluate(()=>antsym.model.food.length),4);
  assert.equal(await $('#reticle').isVisible(),false);
  await press('f');await click('[data-bait=erase]');
  await press('ArrowRight');
  for(let i=0;i<7&&!await evaluate(()=>antsym.aim?.x===277);i++)await press('ArrowRight');
  await press('Enter');await press('Escape');
  assert.equal(await evaluate(()=>antsym.model.food.length),3);
  await click('[data-tool=environment]');await click('[data-weather=rain]');await click('[data-soil=clay]');await click('#renew');
  await $('#temp').focus();await press('Home');
  assert.deepEqual(await evaluate(()=>antsym.model.env),{weather:'rain',temp:17,soil:'clay',renew:false});
  await press('End');await press('ArrowLeft');
  assert.equal(await evaluate(()=>antsym.model.env.temp),26.5);
  await press('Escape');
  assert.ok(await $('#tool-panel').isHidden());
  await click('#settings');await click('#daylight');
  assert.equal(await evaluate(()=>antsym.daylight),true);
  await click('#snapshot');await click('#close-modal');
  const before=await evaluate(()=>JSON.stringify(antsym.model.serialize()));
  await click('#fast');await click('[data-jump="1"]');
  await wait(()=>antsym.paused&&!antsym.skip);
  assert.equal(await evaluate(()=>antsym.model.tick),JSON.parse(before).tick+3600);
  await click('#settings');await click('#restore');await click('#swap');
  assert.equal(await evaluate(()=>JSON.stringify(antsym.model.serialize())===localStorage.getItem('aribiyori.v1')),true);
  assert.equal(await evaluate(s=>JSON.stringify(antsym.model.serialize())===s,before),true);
  console.log('直接追跡・個体記録・2視点・エサと石・環境・控えの復元');

  await click('#settings');await click('#restart');await click('[data-start=founder]');
  await $('#initial-temp').selectOption('25');await click('#create');
  await pause();
  assert.equal(await evaluate(()=>antsym.model.workers.length),0);
  await click('#fast');await click('#hatch');await wait(()=>antsym.paused&&!antsym.skip);
  const first=await evaluate(()=>[antsym.model.elapsed,antsym.model.workers.length,antsym.model.nest.sealed]);
  assert.ok(first[0]>=37&&first[0]<45&&first[1]>0&&first[2],first.join('/'));
  assert.ok(await evaluate(()=>antsym.track===2 && antsym.model.tick%75===0 && !antsym.above));
  await frame();
  assert.equal(await $('#a-face').getAttribute('data-phase'),'young');
  await click('#diary');
  assert.equal(await $('.growth-track div').count(),3);
  assert.ok((await $('#dialog').innerText()).includes('41.1日'));
  assert.ok((await $('#dialog .simulated').innerText()).includes('計算結果'));
  await click('#resume-ant');
  const previousSize=page.viewportSize();
  for(const [width,height] of [[320,568],[375,667],[390,844],[568,320]]) {
    await page.setViewportSize({width,height});await frame();
    const visible=await evaluate(()=>{
      const p=antsym.view.positions.get(antsym.track),c=antsym.camera;
      const x=p.x*c.sx+c.left,y=p.y*c.sy+c.top;
      return ['inspector','hint','toolbar'].every(id=>{
        const b=document.getElementById(id).getBoundingClientRect();
        return x+8<b.left||x-8>b.right||y+10<b.top||y-10>b.bottom;
      });
    });
    assert.ok(visible,'羽化した個体の追跡 '+width+'×'+height);
  }
  await page.setViewportSize(previousSize);await frame();
  await click('#fast');await click('[data-jump="7"]');await wait(()=>antsym.paused&&!antsym.skip);
  assert.equal(await evaluate(()=>antsym.model.nest.sealed),false);
  await click('#fast');await click('[data-jump="30"]');await wait(()=>!!antsym.skip);
  await click('#stop-fast');await wait(()=>antsym.paused&&!antsym.skip);
  await click('#population');assert.ok((await $('#page').innerText()).includes('女王からの巣'));
  const stopped=await evaluate(()=>antsym.model.tick);
  await click('[data-tab="1"]');
  await $('#choose-day').focus();await press('Home');
  assert.ok((await $('#day-readout').innerText()).includes('1日目'));
  for(let i=0;i<4;i++){
    await click('[data-series="'+i+'"]');
    assert.ok(await $('#plot svg').isVisible());
    assert.equal(await $('#choose-day').inputValue(),'0');
    assert.ok(!/NaN|undefined|Infinity/.test(await $('#plot').innerHTML()));
  }
  const [dl]=await Promise.all([page.waitForEvent('download'),click('#export')]);
  const csv=fs.readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/);
  assert.ok(csv.length>40&&csv[0].startsWith('経過日数'));
  assert.ok(csv.every(r=>r.split(',').length===22));
  await click('[data-tab="2"]');
  assert.ok((await $('#page').innerText()).includes('作品の仮定'));
  await click('#toSources');assert.ok(await $('#page .references li').count()>=12);
  assert.ok(await $('#page table').count()>=6);
  for(const el of await $('#page summary').all())await el.click();
  assert.ok(!/NaN|undefined|Infinity/.test(await $('#page').innerText()));
  assert.equal(await evaluate(()=>antsym.model.tick),stopped);
  await press('Escape');
  console.log('女王からの創巣・次の羽化・中断・ノート4ページ・CSV');
  await click('#settings');await click('#restart');await click('[data-start=garden]');await click('#plan-original');await click('#create');
  await pause();await frame();
  await click('[data-tool=view]');await frame();
  const antId=await evaluate(()=>antsym.view.ants.find(a=>a.action==='home')?.id||antsym.view.ants.at(-1).id);
  await track(antId);
  await click('[data-speed="30"]');
  await wait(()=>!antsym.above&&antsym.tracked&&antsym.tracked.mode!=='field');
  await pause();
  assert.equal(await evaluate(()=>antsym.track),antId);
  await click('#close-card');
  if(!await evaluate(()=>antsym.model.workers.some(a=>a.diary?.some(e=>e.peer)))) {
    await click('#fast');await click('[data-jump="1"]');await wait(()=>antsym.paused&&!antsym.skip);
  }
  const author=await evaluate(()=>antsym.model.workers.find(a=>a.diary?.some(e=>e.peer))?.id);
  assert.ok(author);
  await click('[data-tool=inspect]');await $('#pick-ant').selectOption(String(author));await click('#pick');
  await click('#diary');
  const peer=await $('[data-peer]').first().getAttribute('data-peer');await $('[data-peer]').first().click();
  assert.equal(await evaluate(()=>antsym.track),Number(peer));
  await click('#close-card');
  const saved=await evaluate(()=>[antsym.model.tick,antsym.model.workers.length,antsym.model.initialSeed]);
  await page.reload();await ready(page);await pause();
  assert.ok(await evaluate(t=>antsym.model.tick>=t[0]&&antsym.model.tick<t[0]+8&&antsym.model.initialSeed===t[2],saved));
  assert.ok(await evaluate(()=>antsym.prefs.daylight));
  await click('#settings');await click('#autosave');await click('#close-modal');
  assert.equal(await evaluate(()=>localStorage.getItem('aribiyori.v1')),null);
  await click('#settings');await click('#autosave');await click('#close-modal');
  console.log('帰巣に伴う視点変更・接触相手への追跡切替・自動保存と再読込');
}
async function touch(browser,url) {
  const context=await browser.newContext({isMobile:true,hasTouch:true,deviceScaleFactor:2,
    viewport:{width:390,height:844},reducedMotion:'reduce'});
  const page=await context.newPage();check(page);
  const tap=selector=>page.locator(selector).tap();
  await page.goto(url);await ready(page);
  await tap('[data-tool=inspect]');await tap('[data-track=forage]');
  await page.waitForTimeout(670);
  await tap('#focus');
  await page.waitForTimeout(580);
  function anchored(){
    const box=document.getElementById('toolbar').getBoundingClientRect();
    const root=document.getElementById('garden');
    return root.scrollLeft===0 && root.scrollTop===0 && Math.abs((box.right+box.left)/2-innerWidth/2)<1;
  }
  assert.ok(await page.evaluate(anchored),'追跡時のスクロール');
  assert.ok(await page.evaluate(()=>antsym.following&&antsym.camera.zoom>2));
  await tap('#pause');await tap('#diary');
  await tap('#resume-ant');await tap('#close-card');
  await tap('#scale');
  await tap('[data-tool=view]');await tap('[data-tool=trail]');
  await tap('[data-tool=food]');await tap('[data-bait=honey]');
  const at=await page.evaluate(()=>[Math.round(antsym.camera.left+300*antsym.camera.sx),Math.round(Surface.y(35)*antsym.camera.sy+antsym.camera.top)]);
  await page.touchscreen.tap(...at);
  assert.equal(await page.evaluate(()=>antsym.model.food.length),4);
  const cdp=await context.newCDPSession(page);
  const contacts=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
  await contacts('touchStart',[[150,315],[240,315]]);
  for (let i=1;i<=5;i++)await contacts('touchMove',[[150-10*i,315],[240+10*i,315]]);
  await contacts('touchEnd',[]);await page.waitForTimeout(120);
  assert.ok(await page.evaluate(()=>antsym.camera.zoom>1.7));
  const x=await page.evaluate(()=>antsym.camera.x);
  await contacts('touchStart',[[233,384]]);
  for(let i=1;i<=6;i++)await contacts('touchMove',[[233-i*14,384]]);
  await contacts('touchEnd',[]);await page.waitForTimeout(160);
  assert.ok(await page.evaluate(()=>antsym.camera.x)>x);
  assert.ok(await page.evaluate(anchored),'ピンチ操作時のスクロール');
  await tap('[data-tool=view]');await tap('[data-tool=inspect]');await tap('[data-track=queen]');
  await page.setViewportSize({width:568,height:320});
  await page.waitForTimeout(360);
  assert.ok(await page.evaluate(anchored));
  await tap('#close-card');
  await tap('#notebook');await tap('[data-tab="1"]');
  const r=await page.locator('#plot svg').boundingBox();
  await page.touchscreen.tap(Math.round(r.x+r.width*.09),Math.round(r.y+r.height*.28));
  assert.equal(await page.locator('#choose-day').inputValue(),'0');
  await tap('#close-modal');
  await context.close();
  console.log('タッチ端末の追跡・向き変更・エサ設置・ピンチ・ドラッグ・時系列');
}
async function main(){
  const browser=await launch();
  console.log(engine,browser.version());
  let page;
  try{
    const context=await browser.newContext({viewport:{width:1366,height:768},reducedMotion:'reduce',acceptDownloads:true});
    page=await context.newPage();check(page);
    const address=pathToFileURL(path.join(base,'ui','classic.html')).href;
    await page.goto(address);await ready(page);
    await run(page);
    assert.deepEqual(errors,[]);
    const geometry=await layout(page);
    assert.deepEqual(geometry,[]);console.log(sizes.length+'通りの画面サイズ');
    await context.close();
    // Copy only the single page to an empty directory, block the network, and
    // verify that even the illustration, sound and data are available offline.
    // Playwright's WebKit offline flag blocks file: URLs too. Refuse HTTP(S)
    // instead, and check every observed URL below on all engines.
    const offline=await browser.newContext({offline:engine!=='webkit',viewport:{width:1280,height:720},reducedMotion:'reduce',acceptDownloads:true});
    await offline.route(/^https?:\/\//i,route=>route.abort());
    page=await offline.newPage();check(page);
    const requests=[];
    page.on('request',req=>{if(!req.url().startsWith('data:'))requests.push(req.url());});
    fs.copyFileSync(path.join(base,'ui',output),path.join(scratch,output));
    const url=pathToFileURL(path.join(scratch,output)).href;
    await page.goto(url);await ready(page);
    await run(page);
    assert.ok(requests.every(r=>r===url||r.startsWith('blob:')),requests.join(' '));
    assert.deepEqual(errors,[]);
    console.log('単体HTMLをオフラインでも再試験しました');
    await offline.close();
    // The pinch test sends two simultaneous contacts using Chromium's CDP.
    if(engine==='chromium')await touch(browser,url);
    assert.deepEqual(errors,[]);
  }catch(err){
    console.error(errors);
    if(page&&!page.isClosed())await page.screenshot({path:path.join(scratch,'failed-'+engine+'.png')});
    throw err;
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
