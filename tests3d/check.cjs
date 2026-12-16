'use strict';
// Standalone and source browser tests. No web server or external requests.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require('playwright');
const {layout,sizes}=require('./layout.cjs');
const engine=process.argv[2]||'chromium';
const root=resolve(__dirname,'..'),work=resolve(root,'.work','3d-test',engine);
fs.mkdirSync(work,{recursive:true});
const destination=resolve(work,'蟻の庭.html');
fs.copyFileSync(resolve(root,'index.html'),destination);
const local=pathToFileURL(destination).href;
const browserType={chromium,firefox,webkit}[engine];
const errors=[];
function watch(p){
  p.setDefaultTimeout(12500);
  p.on('pageerror',e=>errors.push(String(e.stack)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,340));});
  p.on('request',req=>{if(/^https?:/i.test(req.url()))errors.push('Network '+req.url())});
}
async function create(browser,extra={}){
  const ctx=await browser.newContext({viewport:{width:1280,height:760},acceptDownloads:true,
    offline:engine!=='webkit',reducedMotion:'reduce',...extra});
  await ctx.route(/^https?:/i,r=>r.abort());
  const p=await ctx.newPage();watch(p);
  return p;
}
const frame=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
async function boot(p,url){
  await p.goto(url,{timeout:40000});
  await p.waitForFunction(()=>globalThis.ready&&antsym?.view?.positions?.size>0);
  await p.evaluate(()=>document.fonts.ready);
  assert.ok(await p.evaluate(()=>antsym.stage.renderer.info.render.triangles>230000));
}
async function controls(p){
  const click=s=>p.locator(s).click(),key=s=>p.keyboard.press(s),ev=(fn,arg)=>p.evaluate(fn,arg);
  // The historic controls fixture requires a fresh scent trail and a
  // working dig site at exactly 10:00. Other nests may have neither yet.
  assert.ok(await ev(()=>antsym.model.nest.layout>0));
  await ev(()=>antsym.reset('garden'));
  await click('#pause');await frame(p);
  const initial=await ev(()=>antsym.model.tick);
  assert.equal(await ev(()=>antsym.paused),true);
  await click('[data-mode=xray]');await frame(p);
  assert.ok(await ev(()=>antsym.gallery.group.visible&&!antsym.land.group.visible&&antsym.gallery.shell.geometry.attributes.position.count>120));
  assert.ok(await ev(()=>antsym.prefs.style==='arrow'&&antsym.view.arrows[0].idx>0&&
    [...antsym.view.feet,...antsym.view.bodies].every(b=>!b.idx)));
  const real=()=>ev(()=>{
    const {view:v}=antsym,n=v.natural;
    return v.style==='real'&&n&&n.detail.queen.idx&&n.simple.head.idx&&
      [...v.arrows,...v.feet,...v.bodies].every(b=>!b.item.count);
  });
  await key('b');await frame(p);assert.ok(await real());
  await click('#look-arrow');await frame(p);
  assert.ok(await ev(()=>antsym.view.natural.batches.every(b=>!b.item.count)&&antsym.view.arrows[1].idx));
  await click('#look-body');await frame(p);assert.ok(await real());
  await click('#settings');await click('[data-look="pixel"]');await frame(p);
  assert.ok(await ev(()=>antsym.view.arrows.every(b=>!b.idx)&&antsym.view.feet.every(b=>b.idx>0)));
  await click('[data-look="real"]');await click('#close-modal');await frame(p);
  assert.ok(await real());
  await p.locator('#slice').focus();await key('Home');await frame(p);
  assert.ok(await ev(()=>antsym.cut===-110&&antsym.gallery.slice.visible&&
    [...antsym.view.positions.values()].every(p=>p.surface===p.visible)));
  await click('#full-depth');await frame(p);
  assert.ok(await ev(()=>antsym.cut===180&&!antsym.gallery.slice.visible));
  await key('d');await frame(p);
  assert.ok(await ev(()=>antsym.siteFocus>=0&&antsym.stage.zoom>=2));
  await click('#scale');await frame(p);
  assert.ok(await ev(()=>antsym.siteFocus===-1&&antsym.stage.zoom<1.3));
  const beforeHistory=await ev(()=>JSON.stringify(antsym.model.serialize()));
  await click('#rewind');await frame(p);
  assert.ok(await ev(()=>antsym.replay.active&&antsym.replay.past.count===8&&
    !antsym.view.group.visible&&!antsym.items.garden.visible));
  await click('#replay-play');
  await p.waitForFunction(()=>antsym.replay.cursor>0);
  await click('#replay-play');await p.locator('#strokes').focus();await key('End');await frame(p);
  assert.ok(await ev(()=>antsym.replay.past.count===antsym.model.nest.count&&
    antsym.replay.past.depth===antsym.model.nest.depth));
  await key('Escape');await frame(p);
  assert.ok(await ev(()=>!antsym.replay.active&&antsym.view.group.visible&&antsym.items.garden.visible));
  assert.ok(await ev(save=>JSON.stringify(antsym.model.serialize())===save,beforeHistory));
  await click('[data-tool=trail]');await frame(p);
  assert.ok(await ev(()=>antsym.signals.root.visible&&antsym.signals.map.image.data.some(v=>v)));
  await key('p');await key('x');
  await frame(p);
  const yaw=await ev(()=>antsym.stage.yaw);
  await p.mouse.move(518,360);await p.mouse.down();await p.mouse.move(662,411,{steps:7});await p.mouse.up();await frame(p);
  assert.ok(Math.abs(await ev(()=>antsym.stage.yaw)-yaw)>20);
  await p.mouse.wheel(0,-170);await p.waitForFunction(()=>antsym.stage.zoom>1.10);
  await p.mouse.down({button:'right'});await p.mouse.move(762,371,{steps:4});await p.mouse.up({button:'right'});await frame(p);
  assert.ok(await ev(()=>Math.abs(antsym.stage.target.x)>24));
  await click('#scale');await frame(p);
  assert.equal(await ev(()=>antsym.stage.zoom),1);
  await click('#rotate');await p.waitForTimeout(160);await click('#rotate');
  assert.ok(await ev(()=>!antsym.camera.auto&&Math.abs(antsym.camera.yaw-19)>.01));
  await key('0');await frame(p);
  assert.equal(await ev(()=>antsym.model.tick),initial,'回転・透視・匂い表示は生態の時間を変えない');
  const [x,y]=await ev(()=>{const p=antsym.camera.project(antsym.view.positions.get(1).center);return [p.x,p.y]});
  await p.mouse.click(x,y);await frame(p);
  assert.equal(await ev(()=>antsym.track),1);
  assert.ok(await ev(()=>antsym.following&&antsym.stage.zoom>2));
  await click('#diary');await click('#resume-ant');
  await click('#next-ant');await frame(p);assert.ok(await ev(()=>antsym.track>1));
  await click('#focus');await frame(p);assert.equal(await ev(()=>antsym.following),false);
  await click('#focus');await frame(p);assert.equal(await ev(()=>antsym.following),true);
  await click('#close-card');
  await click('[data-tool=inspect]');await click('[data-track=forage]');
  assert.equal(await ev(()=>antsym.tracked.role),'forage');
  await key('Escape');await frame(p);
  assert.equal(await ev(()=>antsym.track),null);
  await click('[data-mode=surface]');await frame(p);
  assert.ok(await ev(()=>antsym.above&&!antsym.land.walls.visible));
  const food=await ev(()=>{const f=antsym.model.food[1],m=antsym.items.items.get(f);return antsym.camera.project(m.position)});
  await p.mouse.click(food.x,food.y);await frame(p);
  assert.ok(await p.locator('#remove').isVisible());
  await click('#close-card');
  await click('[data-tool=food]');await click('[data-bait=protein]');await frame(p);
  const where=await ev(()=>{const c=antsym.camera,p=antsym.stage.target.clone().set(-85,0,33);return c.project(p)});
  await p.mouse.move(where.x,where.y);await frame(p);
  assert.ok(await ev(()=>antsym.items.pointer.visible&&antsym.allowed(antsym.ghost)));
  await p.mouse.click(where.x,where.y);await frame(p);
  assert.ok(await ev(()=>antsym.model.food.length===4&&Math.abs(antsym.model.food[3].x-275)<3));
  await click('[data-tool=food]');await click('[data-bait=erase]');await frame(p);
  await p.mouse.click(where.x,where.y);await frame(p);
  assert.equal(await ev(()=>antsym.model.food.length),3);
  await key('Escape');await key('f');await click('[data-bait=rock]');
  await key('ArrowRight');await key('ArrowDown');await key('Enter');await frame(p);
  assert.equal(await ev(()=>antsym.model.rocks.length),3);
  await key('v');await key('e');await click('[data-weather=rain]');await click('[data-soil=clay]');
  await click('[data-heating="2"]');
  await p.locator('#temp').focus();await key('Home');await click('[data-supply=rich]');await frame(p);
  assert.ok(await ev(()=>antsym.model.env.rich&&antsym.model.env.renew));
  await click('[data-supply=off]');await frame(p);
  assert.ok(await ev(()=>{const e=antsym.model.env;return e.temp===17&&e.heating===2&&!e.renew&&e.soil==='clay'&&e.weather==='rain'&&antsym.air.rain.visible;}));
  await click('#close-panel');await click('#settings');
  await click('#daylight');await click('#snapshot');await click('#close-modal');
  await key('e');await click('[data-weather=sun]');await click('#close-panel');
  await click('#settings');await click('#restore');await click('#swap');await frame(p);
  assert.ok(await ev(()=>antsym.model.env.weather==='rain'&&antsym.paused&&antsym.daylight));
  await key('h');assert.ok(await p.locator('#restore-ui').isVisible());await click('#restore-ui');
  await click('#settings');await click('#howto');assert.match(await p.locator('#dialog').innerText(),/ピンチ/);
  await click('#close-modal');await click('#notebook');
  for(let i=0;i<4;i++){
    await click('[data-tab="'+i+'"]');
    assert.ok((await p.locator('#page').innerText()).length>65);
    if(i===0){
      await click('#depth-profile summary');
      await p.locator('.profile-plot').waitFor();
      assert.ok(await p.locator('.profile-plot rect').count()>=10);
      assert.match(await p.locator('#depth-profile').innerText(),/1cm/);
    }
    if(i===2)assert.match(await p.locator('#page').innerText(),/奥行き/);
    if(i===3){
  assert.equal(await p.locator('.references li').count(),16);
      assert.match(await p.locator('#page').innerText(),/845,608/);
      assert.match(await p.locator('#page').innerText(),/CT最深部/);
      assert.match(await p.locator('.heat-plot').getAttribute('aria-label'),/88日後/);
      assert.equal(await p.locator('.heat-plot circle').count(),3);
      const foodStudy=p.locator('#page details').filter({hasText:'餌の補充で巣の成長'});
      await foodStudy.locator('summary').click();
      assert.match(await foodStudy.innerText(),/100日後に平均358\.7匹/);
      assert.equal(await foodStudy.locator('tbody tr').count(),4);
      assert.match(await foodStudy.locator('tbody tr').last().innerText(),/301\.0/);
      await foodStudy.locator('summary').click();
      await click('[data-ctday="7"]');
      assert.ok(await p.locator('#ct-ref').isHidden());
      assert.match(await p.locator('.heat-plot').getAttribute('aria-label'),/7日後/);
      await click('[data-ctday="88"]');
      assert.ok(await p.locator('#ct-ref').isVisible());
      assert.equal(await p.locator('a[href*="0076531.s00"]').count(),5);
      assert.match(await p.locator('.licenses').textContent(),/Three\.js/);
      assert.match(await p.locator('#page').innerText(),/41\.1/);
    }
    if(i===1){
      await click('[data-series="4"]');
      assert.match(await p.locator('#plot').innerText(),/前後の幅/);
      assert.ok(await ev(()=>!document.querySelector('#plot').innerHTML.includes('NaN')));
      const [file]=await Promise.all([p.waitForEvent('download'),click('#export')]);
      assert.match(file.suggestedFilename(),/^蟻の庭.*\.csv$/);
      await file.saveAs(resolve(work,'記録.csv'));
      assert.match(fs.readFileSync(resolve(work,'記録.csv'),'utf8'),/口移し.+最大深さ.+地表加熱/);
    }
  }
  await click('#close-modal');
  console.log('回転・拡大・移動、追跡・記録、三視点、匂い、餌・小石、天候・土質、控え、文献、CSV を確認');
}
async function colony(p){
  const click=s=>p.locator(s).click(),ev=(fn,arg)=>p.evaluate(fn,arg);
  await click('[data-tool=inspect]');await click('#watch-small');await click('#create');await click('#pause');
  assert.ok(await ev(()=>antsym.model.start==='young'&&antsym.model.nest.count===1&&
    antsym.model.workers.length===16&&antsym.mode==='xray'));
  await ev(()=>{const a=antsym;a.reset('young');a.pause();a.ui.refresh(true);});
  await click('#dig-view');await click('#jump-dig');
  await p.waitForFunction(()=>!antsym.skip&&antsym.paused&&antsym.siteFocus>=0);
  assert.ok(await ev(()=>antsym.model.nest.active.phase==='cut'&&antsym.model.nest.active.b===-1));
  await click('[data-tool=inspect]');await click('[data-track=dig]');
  await ev(()=>{const a=antsym;a.setSpeed(30);a.tick(1.8);a.pause();a.draw(1);a.ui.refresh(true);});
  await click('#diary');
  const [trace]=await Promise.all([p.waitForEvent('download'),click('#trace-csv')]);
  await trace.saveAs(resolve(work,'軌跡.csv'));
  const rows=fs.readFileSync(resolve(work,'軌跡.csv'),'utf8').trim().split(/\r?\n/);
  assert.match(rows.shift(),/X右.+Y下.+Z手前.+累積歩行距離/);
  assert.equal(rows.length,271);
  assert.ok(new Set(rows.map(r=>r.split(',')[5])).size>20);
  const recording=await ev(()=>JSON.stringify([antsym.track,antsym.trace,antsym.model.serialize()]));
  await click('#trace-replay');await frame(p);
  assert.ok(await ev(()=>antsym.replay.active&&antsym.replay.walk.length===271&&antsym.paused));
  await p.locator('#strokes').focus();await p.keyboard.press('End');await p.keyboard.press('ArrowLeft');await frame(p);
  assert.ok(await ev(()=>{
    const a=antsym,r=a.trace[269],v=a.replay.walk[269];
    return a.replay.cursor===269&&r.x-360===v.x&&148-r.y===v.y&&r.z===v.z&&
      r.action===document.getElementById('past-worker').textContent;
  }));
  await p.keyboard.press('Escape');await frame(p);
  assert.equal(await ev(()=>JSON.stringify([antsym.track,antsym.trace,antsym.model.serialize()])),recording);
  assert.ok(await ev(()=>!antsym.replay.active&&antsym.following&&antsym.paused));
  await click('#trace-view');await click('#replay-close');await click('#close-card');
  await click('#look-arrow');
  await ev(()=>{localStorage.setItem('arinoniwa.v1','{"reserved":true}');antsym.save();});
  await p.reload();await p.waitForFunction(()=>globalThis.ready);await click('#pause');
  assert.ok(await ev(()=>antsym.prefs.style==='arrow'&&antsym.model.start==='young'&&
    JSON.parse(localStorage.getItem('arinoniwa.v1')).reserved&&JSON.parse(localStorage.getItem('arinoniwa.v2')).nest.space===3));
  await click('#look-body');
  console.log('ひと部屋から初掘削まで進め、3D座標と歩行距離271点、表示の保存と旧記録の分離を確認');
  await click('#settings');await click('#restart');await click('[data-start=founder]');await click('#create');
  await frame(p);
  assert.ok(await ev(()=>antsym.model.workers.length===0&&antsym.model.nest.sealed));
  await click('#fast');await click('#hatch');
  await p.waitForFunction(()=>!antsym.skip&&antsym.paused&&antsym.model.workers.length,null,{timeout:90000});
  await frame(p);
  const at=await ev(()=>[antsym.model.elapsed,antsym.model.workers.length,antsym.track,antsym.view.positions.size]);
  assert.ok(at[0]>=35&&at[0]<=54&&at[1]>=1&&at[2]===2&&at[3]===at[1]+1,JSON.stringify(at));
  await click('#close-card');
  await click('#fast');await click('[data-jump="7"]');
  await p.waitForFunction(()=>!antsym.skip&&antsym.paused,null,{timeout:90000});await frame(p);
  assert.ok(await ev(()=>!antsym.model.nest.sealed&&!antsym.items.sealed));
  await click('[data-mode=xray]');await frame(p);
  assert.ok(await ev(()=>antsym.gallery.version===antsym.model.nest.revision));
  const current=await ev(()=>{const a=antsym;a.save();return [a.model.tick,a.model.workers.length,a.model.totals.born]});
  await p.reload({timeout:30000});await p.waitForFunction(()=>globalThis.ready);await click('#pause');
  const after=await ev(()=>[antsym.model.tick,antsym.model.workers.length,antsym.model.totals.born]);
  assert.ok(after[0]>=current[0]&&after[0]-current[0]<100);
  assert.deepEqual(after.slice(1),current.slice(1));
  console.log('女王1匹から '+at[0].toFixed(2)+' 日で初羽化、初代の追跡、開通、自動保存と再読み込みを確認');
  await click('#settings');await click('#restart');await click('[data-start=garden]');await click('#create');
  await click('#pause');
  await click('#time');await click('[data-jump="30"]');
  await p.waitForFunction(()=>!!antsym.skip);
  await click('#stop-fast');
  assert.ok(await ev(()=>!antsym.skip&&antsym.paused));
  await ev(()=>{antsym.reset('garden');antsym.pause();});
  await click('#fast');await click('[data-jump="30"]');
  await p.waitForFunction(()=>!antsym.skip&&antsym.paused,null,{timeout:120000});
  await frame(p);
  const milestones=await ev(()=>{
    const a=antsym,s=a.model;
    return [s.day,s.workers.length,s.nest.count,s.totals.loads,s.totals.born,s.totals.died,a.land.version===s.nest.revision];
  });
  assert.ok(milestones[0]===31&&milestones.slice(1,5).every(n=>n>0)&&milestones[2]>8&&milestones[6]&&
    milestones[1]===48+milestones[4]-milestones[5],JSON.stringify(milestones));
  await click('[data-mode=xray]');await frame(p);
  assert.ok(await ev(()=>antsym.view.positions.size===antsym.model.workers.length+1&&antsym.gallery.version===antsym.model.nest.revision));
  console.log('30日後の働きアリ '+milestones[1]+' 匹、'+milestones[2]+' 室、搬入 '+milestones[3]+' 回、羽化 '+milestones[4]+' 匹、死亡 '+milestones[5]+' 匹');
  await ev(()=>{antsym.reset('garden');antsym.pause()});await frame(p);
  await click('[data-mode=surface]');await frame(p);
  const id=await ev(()=>{
    const a=antsym,s=a.model;
    // Allow an actual forager to collect a load before selecting it.
    const returning=()=>s.workers.find(x=>x.mode==='field'&&x.action==='home'&&x.load);
    for(let i=0;i<600&&!returning();i++)s.step();
    const w=returning();
    if(!w)return null;
    a.select(w);a.setSpeed(5);return w.id;
  });
  assert.ok(id);
  await p.waitForFunction(()=>!antsym.above&&antsym.tracked?.mode!=='field',null,{timeout:30000});
  await click('#pause');await frame(p);
  assert.ok(await ev(id=>antsym.track===id&&antsym.following&&antsym.stage.zoom>1, id));
  await p.keyboard.press('t');await frame(p);
  assert.ok(await ev(()=>antsym.replay.walk.some(r=>r.surface)&&antsym.replay.walk.some(r=>!r.surface)));
  await p.locator('#strokes').focus();await p.keyboard.press('Home');await frame(p);
  assert.equal(await p.locator('#past-state').innerText(),'地表');
  await click('#replay-close');await frame(p);
  assert.ok(await ev(()=>antsym.mode==='nest'&&antsym.following));
  console.log('餌を持つ個体 #'+id+' を地表から巣内まで追跡');
  await ev(()=>{
    const a=antsym;
    a.stopTrack();a.paused=true;
  });
  const store=await ev(()=>{
    const a=antsym,s=a.model,key='arinoniwa.v2',slot='arinoniwa.backup.v2';
    const original=s.history,initial=localStorage.getItem(slot);
    try{
      // Fill the history index to its limit without simulating four years.
      s.history=Array.from({length:1461},(_,i)=>({...s.snapshot(),tick:1200+i*Eco.STEPS}));
      const text=JSON.stringify(s.serialize());
      if(!a.save()||!a.writeSlot(slot))return ['保存失敗'];
      const encoded=localStorage.getItem(key);
      const large=encoded.startsWith('A3.gz1.')&&encoded.length<text.length;
      const restores=[slot,key].every(k=>JSON.stringify(a.readSlot(k))===text);
      const set=Storage.prototype.setItem;
      let failed;
      try{
        Storage.prototype.setItem=()=>{throw new DOMException('test','QuotaExceededError');};
        failed=!a.save()&&a.saveFailed&&document.querySelector('#settings').classList.contains('save-failed')&&
          localStorage.getItem(key)===encoded;
      }finally{Storage.prototype.setItem=set;}
      return [large,restores,failed,a.save()&&!a.saveFailed];
    }finally{
      s.history=original;
      initial==null?localStorage.removeItem(slot):localStorage.setItem(slot,initial);
      a.save();
    }
  });
  assert.deepEqual(store,[true,true,true,true]);
  console.log('長い履歴と控えの圧縮、復元、容量不足時の表示と前回記録の保持を確認');
}
async function touch(browser){
  const p=await create(browser,{isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:390,height:844}});
  await boot(p,local);
  await p.evaluate(()=>antsym.reset('garden'));
  const tap=s=>p.locator(s).tap();
  await tap('#pause');await tap('[data-tool=inspect]');await tap('[data-track=forage]');await frame(p);
  assert.ok(await p.evaluate(()=>antsym.tracked.role==='forage'&&antsym.following));
  const id=await p.evaluate(()=>antsym.track);
  await tap('#form');await frame(p);
  assert.ok(await p.evaluate(id=>antsym.track===id&&antsym.following&&antsym.view.style==='real',id));
  await tap('#form');await frame(p);
  assert.ok(await p.evaluate(id=>antsym.track===id&&antsym.following&&antsym.view.style==='arrow',id));
  await tap('#diary');await tap('#resume-ant');await tap('#close-card');
  await tap('[data-tool=food]');await tap('[data-bait=honey]');await frame(p);
  const at=await p.evaluate(()=>antsym.camera.project(antsym.stage.target.clone().set(-98,0,35)));
  await p.touchscreen.tap(at.x,at.y);await frame(p);
  assert.equal(await p.evaluate(()=>antsym.model.food.length),4);
  const cdp=await p.context().newCDPSession(p);
  const startZoom=await p.evaluate(()=>antsym.stage.zoom);
  const submit=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
  await submit('touchStart',[[150,353],[240,353]]);
  for(let i=1;i<=5;i++)await submit('touchMove',[[150-10*i,353],[240+10*i,353]]);
  await submit('touchEnd',[]);await frame(p);
  const endZoom=await p.evaluate(()=>antsym.stage.zoom);
  assert.ok(Math.abs(endZoom/startZoom-190/90)<.02,'ピンチ距離に比例して拡大');
  await tap('#scale');await frame(p);
  const startYaw=await p.evaluate(()=>antsym.stage.yaw);
  assert.ok(await p.evaluate(()=>Math.abs(antsym.stage.yaw)>50));
  await submit('touchStart',[[115,440]]);await submit('touchMove',[[230,406]]);await submit('touchEnd',[]);await frame(p);
  assert.ok(Math.abs(await p.evaluate(()=>antsym.stage.yaw)-startYaw)>16);
  await tap('[data-mode=xray]');await tap('#rewind');await frame(p);
  assert.ok(await p.evaluate(()=>antsym.replay.active));
  await tap('#replay-close');await frame(p);
  assert.ok(await p.evaluate(()=>!antsym.replay.active));
  await p.setViewportSize({width:844,height:390});await frame(p);
  assert.ok(await p.evaluate(()=>antsym.stage.w===844&&antsym.marks.canvas.width===1688));
  await tap('[data-mode=xray]');await tap('[data-tool=trail]');await tap('#notebook');await tap('[data-tab="1"]');await tap('#close-modal');
  console.log('タッチ追跡、ピンチ、回転、配置、端末の向き変更、2倍の画素密度');
  await p.context().close();
}
async function abstractStart(browser){
  const p=await create(browser);
  const file=resolve(work,'蟻の庭_矢印.html');
  fs.copyFileSync(resolve(root,'dist/arrow.html'),file);
  await boot(p,pathToFileURL(file).href);
  await p.locator('#pause').click();await frame(p);
  const abstract=()=>p.evaluate(()=>{
    const {view:v,model:s}=antsym;
    return v.style==='arrow'&&v.arrows.reduce((sum,b)=>sum+b.idx,0)===s.workers.length+1&&
      [...v.feet,...v.bodies,v.crops,v.contacts].every(b=>!b.idx&&!b.item.count);
  });
  assert.ok(await abstract());
  await p.keyboard.press('b');await frame(p);
  assert.ok(await p.evaluate(()=>antsym.view.natural.detail.queen.idx===1&&antsym.view.style==='real'));
  await p.reload();await p.waitForFunction(()=>globalThis.ready);await frame(p);
  assert.ok(await abstract());
  const realFile=resolve(work,'蟻の庭_リアル.html');
  fs.copyFileSync(resolve(root,'dist/real.html'),realFile);
  await boot(p,pathToFileURL(realFile).href);
  assert.ok(await p.evaluate(()=>antsym.view.style==='real'&&antsym.view.arrows[0].idx===0));
  await p.locator('#look-arrow').click();await frame(p);assert.ok(await abstract());
  await p.reload();await p.waitForFunction(()=>globalThis.ready);await frame(p);
  assert.equal(await p.evaluate(()=>antsym.view.style),'real');
  // A full or blocked storage area must not prevent hiding the figure.
  await p.locator('#pause').click();
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='arinoniwa.v2.prefs')throw new DOMException('Storage full','QuotaExceededError');
      return set.call(this,k,v);
    };
  });
  await p.keyboard.press('b');await frame(p);
  assert.ok(await abstract());
  assert.match(await p.locator('#hint').innerText(),/保存できません/);
  await p.locator('#settings').click();
  await p.locator('[data-look="real"]').click();
  await p.locator('[data-look="arrow"]').click();
  assert.match(await p.locator('#look-info').innerText(),/保存できません/);
  assert.ok(await abstract());
  await p.context().close();
  console.log('矢印版とリアル版の初期表示・切り替え・再読み込み・設定保存不可でも矢印に復帰');
}
async function oldPreferences(browser){
  const p=await create(browser);
  // Capture state before the first requestAnimationFrame. An old dark
  // preference may still exist, including in the original file location.
  await p.addInitScript(()=>{
    addEventListener('DOMContentLoaded',()=>{
      const {view:v,model:s,prefs}=antsym;
      window.atBoot={form:v.style,mode:document.documentElement.dataset.form,
        body:v.bodies[0].item.count,paper:v.arrows[0].item.count,
        temp:s.env.temp,light:prefs.daylight,seed:s.initialSeed};
    },{once:true});
  });
  await boot(p,local);
  for(const [old,now] of [['seed','arrow'],['wood','arrow'],['pixel','arrow']]){
    const prior=await p.evaluate(old=>{
      const a=antsym;
      a.reset('young',314159,21);a.paused=true;
      delete a.prefs.figure;Object.assign(a.prefs,{daylight:true,style:old});
      a.save();
      return {temp:a.model.env.temp,seed:a.model.initialSeed};
    },old);
    await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.atBoot);
    const first=await p.evaluate(()=>atBoot);
    assert.equal(first.form,now);assert.equal(first.mode,now);
    assert.equal(first.light,true);assert.equal(first.temp,prior.temp);
    assert.equal(first.seed,prior.seed);assert.equal(first.body+first.paper,16);
    assert.equal(first.body,now==='pixel'?16:0);
    await p.locator('#pause').click();await frame(p);
    await p.keyboard.press('q');await frame(p);
    const snapshot=()=>p.evaluate(()=>JSON.stringify([antsym.model.serialize(),antsym.track,antsym.trace]));
    const before=await snapshot();
    const priorSave=await p.evaluate(()=>{
      const s=antsym.model,serialize=s.serialize;
      window.colonyWrites=0;
      s.serialize=function(){window.colonyWrites++;return serialize.call(this);};
      return localStorage.getItem('arinoniwa.v2');
    });
    await p.keyboard.press('b');await frame(p);
    assert.ok(await p.evaluate(priorSave=>window.colonyWrites===0&&
      localStorage.getItem('arinoniwa.v2')===priorSave&&
      JSON.parse(localStorage.getItem('arinoniwa.v2.prefs')).style==='real',priorSave));
    assert.equal(await snapshot(),before);
    assert.ok(await p.evaluate(()=>antsym.view.style==='real'&&document.getElementById('a-face').src.includes('%23f5d994')));
    await p.reload();await p.waitForFunction(()=>globalThis.ready);
    assert.equal(await p.evaluate(()=>antsym.view.style),'real');
  }
  await p.context().close();
  console.log('旧設定の読み替え、初回描画、追跡中の表示切替と保存の維持');
}
async function noGL(browser){
  const p=await browser.newPage({offline:engine!=='webkit'});
  await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind.includes('webgl')?null:get.call(this,kind,...args);
    };
  });
  await p.goto(local);
  assert.ok(await p.locator('#fallback').isVisible());
  await p.locator('#original').click();
  const child=p.frameLocator('iframe');
  assert.equal(await child.locator('html').getAttribute('data-garden'),'arrow');
  const flat=()=>child.locator('#world').evaluate(el=>el.ownerDocument.defaultView.Sprites.garden);
  await child.locator('#pause').click();
  await p.keyboard.press('b');
  assert.equal(await flat(),'real');
  await child.locator('#settings').click();
  await child.locator('[data-look="arrow"]').click();
  assert.equal(await flat(),'arrow');
  await child.locator('#close-modal').click();
  await child.locator('#notebook').click({timeout:16000});
  assert.equal(await child.locator('#dialog-title').innerText(),'観察ノート');
  await p.close();console.log('WebGLなしで内蔵のドット絵版を起動');
}
async function main(){
  const browser=await browserType.launch({headless:true,executablePath:engine==='chromium'?process.env.CHROME||undefined:undefined});
  console.log(engine,browser.version());
  let p;
  try{
    const capable=await browser.newPage();
    const ok=await capable.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'));
    await capable.close();
    if(!ok){console.log('この実行環境ではWebGL 2を利用できません。代替表示のみ確認します。');await noGL(browser);return;}
    p=await create(browser);
    await boot(p,pathToFileURL(resolve(root,'ui/garden.html')).href);await controls(p);await p.context().close();
    assert.deepEqual(errors,[]);
    p=await create(browser);const requests=[];
    p.on('request',r=>{if(!r.url().startsWith('data:'))requests.push(r.url())});
    await boot(p,local);await controls(p);await colony(p);
    assert.ok(requests.every(url=>url===local||url.startsWith('blob:')),requests.join(' '));
    if(engine==='chromium'){
      const problems=await layout(p);assert.deepEqual(problems,[]);
      console.log(sizes.length+' 通りの画面サイズ、全ツール、モーダルとノート');
      await touch(browser);
    }
    await abstractStart(browser);
    await oldPreferences(browser);
    await noGL(browser);
    assert.deepEqual(errors,[]);
  }catch(e){
    if(p&&!p.isClosed())await p.screenshot({path:resolve(work,'error-'+engine+'.png')}).catch(()=>{});
    if(errors.length)console.error(errors);
    throw e;
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
