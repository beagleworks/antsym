import '../src/measurements.js';
import '../src/ecology.js';
import '../src/nest-plans.js';
import '../src/inclines.js';
import '../src/relief.js';
import '../src/burrows.js';
import '../src/excavation.js';
import '../src/colony.js';
import '../src/workers.js';
import '../src/foraging.js';
import '../src/walk3d.js';
import '../src/calibration3d.js';
import './profiles.js';
import './icons.js';
import '../src/sound.js';
import '../src/nature.js';
import '../src/notebook.js';
import '../src/ui.js';
import '../src/nest-picker.js';
import '../src/dialogs.js';
import {Stage} from './stage.js';
import {V,X,Y,clamp,hypot,min,smooth} from './kit.js';
import {Land,groundAt} from './topography.js';
import {Gallery} from './gallery.js';
import {Flora} from './flora.js';
import {Contents} from './items.js';
import {Signals,Atmosphere} from './air.js';
import {Ants} from './ants.js';
import {Lens} from './controls.js';
import {Marks} from './marks.js';
import {Board} from './panel.js';
import {Replay} from './replay.js';
import {read,write} from './storage.js';

const {DT,STEPS,W,HOLE}=Eco;
const $=id=>document.getElementById(id);
const KEY='arinoniwa.v2';

class Observatory {
  constructor() {
    this.canvas=$('world');
    this.prefs={autosave:true,daylight:false,...read(KEY+'.prefs')};
    // A real insect never appears on a first visit, or after migrating a
    // pre-toggle preference. Only an explicit choice can enable that view.
    const pref=this.prefs,start=document.documentElement.dataset.startForm||location.hash.slice(1);
    const optedIn=['real','pixel'].includes(pref.figure);
    if(!optedIn||!['real','pixel','arrow'].includes(pref.style))pref.style='arrow';
    if(!optedIn)pref.figure='real';
    if(start==='arrow'||start==='seed'){pref.style='arrow';pref.figure='real';}
    if(start==='real'||start==='pixel')pref.style=pref.figure=start;
    if(pref.style!=='arrow')pref.figure=pref.style;
    document.documentElement.dataset.form=this.prefs.style;
    this.cut=180;this.siteFocus=-1;this.trace=[];
    let saved=this.prefs.autosave&&read(KEY);
    try{this.model=saved?Colony.load(saved):new Colony({layout:NestPlans.next()});}
    catch{this.model=new Colony({layout:NestPlans.next()});saved=false;}
    this.mode='nest';this.tool='inspect';this.foodType='berry';this.pheromone=false;
    this.speed=1;this.paused=!this.model.alive;this.skip=null;
    this.t=0;this.residue=0;this.prev=[];this.since=0;
    this.track=null;this.following=false;this.path=[];this.hover=null;this.ghost=null;
    this.sound=new Soundscape();
    const stage=this.stage=new Stage(this.canvas);
    this.camera=new Lens(this);
    this.land=new Land(stage.scene,stage.substrate);
    this.plants=new Flora(stage.scene);
    this.view=new Ants(stage.scene);
    this.items=new Contents(stage.scene);
    this.air=new Atmosphere(stage,this.plants,this.land);
    this.signals=new Signals(stage.scene);
    this.gallery=new Gallery(stage.scene);
    this.marks=new Marks(this);
    this.ui=new Board(this);
    this.replay=new Replay(this);
    this.ui.refresh(true);
    this.loop=this.loop.bind(this);
    this.last=this.drawAt=performance.now();
    this.updateAt=0;
    this.draw(1);
    this.last=performance.now();
    this.dirty=true;
    requestAnimationFrame(this.loop);
    if(saved&&!this.model.alive)this.ui.hint('この巣の活動は終了しました。設定から新しい巣を始められます',5500);
    addEventListener('pagehide',()=>this.save());
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now();
      this.sound.visibility(document.hidden);
      if(document.hidden)this.save();
      else this.dirty=true;
    });
  }
  get above(){return this.mode==='surface';}
  get daylight(){return this.prefs.daylight;}
  get tracked(){
    return this.track===1&&this.model.queen.alive?this.model.queen:this.model.workers.find(a=>a.id===this.track);
  }
  save(){
    const prefsOK=write(KEY+'.prefs',this.prefs);
    const saved=!this.prefs.autosave||write(KEY,this.model.serialize());
    if(!saved&&!this.saveFailed)this.ui.hint('自動保存ができません。ブラウザの空き容量と設定をご確認ください',5500);
    this.saveFailed=!saved;
    $('settings').classList.toggle('save-failed',!saved);
    $('settings').setAttribute('aria-label',saved?'設定と新しい巣':'設定と新しい巣・自動保存ができません');
    return saved&&prefsOK;
  }
  readSlot(key){return read(key);}
  writeSlot(key){return write(key,this.model.serialize());}
  setAppearance(style){
    // The nest can include months of excavation records. Changing the
    // drawing must never serialize the colony or delay a return to arrows.
    this.prefs.style=style;
    if(style!=='arrow')this.prefs.figure=style;
    this.dirty=true;
    return write(KEY+'.prefs',this.prefs);
  }
  setPref(k,v){
    this.prefs[k]=v;
    if(k==='autosave'&&!v)try{localStorage.removeItem(KEY);}catch{}
    this.dirty=true;
    if(!this.save())this.ui.hint('このブラウザでは記録を保存できません');
  }
  reset(start,seed=809394,temp=25,layout=0){
    this.replace(new Colony({start,seed,temp,layout}));
    if(start==='young'){
      this.switchView('xray');
      this.camera.growing=true;
    }
  }
  replace(model){
    this.model=model;this.t=0;this.since=0;
    this.stopTrack(false);
    this.paused=!model.alive;this.speed=1;this.skip=null;this.pheromone=false;
    this.hover=null;this.mouse=null;this.prev=[];this.residue=0;
    this.path=[];this.view.positions.clear();
    this.ui.closeDialog();this.ui.clearPanels();
    this.switchView('nest');
    this.dirty=true;this.ui.refresh(true);this.save();
  }
  switchView(mode=this.above?'nest':'surface',clear=true) {
    if(clear)this.ui.clearPanels();
    const a=this.tracked;
    if(!a || (mode==='surface'&&a.mode!=='field'))this.stopTrack(false);
    this.hover=null;this.mouse=null;
    this.mode=mode;this.camera.center();
    this.cut=180;this.siteFocus=-1;
    this.dirty=true;this.ui.refresh(true);
    if(mode==='surface'&&this.model.nest.sealed&&clear)
      this.ui.hint('巣口は閉じています。働きアリが地表まで掘ると開通します',3800);
  }
  stopTrack(resetLens=true) {
    const pullBack=this.following&&resetLens;
    this.track=null;this.path=[];this.trace=[];this.following=false;this.siteFocus=-1;
    $('inspector').hidden=true;this.dirty=true;
    if(pullBack)this.camera.center();
    this.ui?.toolbar();
  }
  select(a) {
    if(!a||this.skip||a.alive===false)return;
    if(this.above&&a.mode!=='field')this.switchView('nest');
    this.ui.clearPanels();
    this.path=[];this.trace=[];this.track=a.id;this.wasOut=a.mode==='field';
    this.cut=180;this.siteFocus=-1;
    this.samplePosition(a);
    this.hover=null;
    this.camera.follow();this.ui.inspect(a);
    this.ui.refresh(true);this.dirty=true;
  }
  focus() {
    if(!this.tracked)return;
    this.camera.follow(!this.following||this.camera.zoom<1.36);
    this.ui.refresh(true);
  }
  setSpeed(speed){this.speed=speed;this.paused=false;this.ui.refresh(true);}
  pause(){
    if(this.skip)return this.stopSkip();
    this.paused=!this.paused;this.ui.refresh(true);this.dirty=true;
  }
  samplePosition(a){
    // Capture every behavioural step, including steps between displayed
    // frames at high speed. Coordinates are raw, with no display offsets.
    const t=this.model.tick;
    this.trace.push({tick:t,x:a.x,y:a.y,z:a.z,d:a.walk,surface:a.mode==='field',
      where:UIKit.where(a,this.model),action:UIKit.action(a,this.model)});
    if(this.trace.length>18000)this.trace.splice(0,3600);
    const p=V(X(a.x),Y(a.y)+(a.mode==='field'?2:0),a.z),last=this.path.at(-1);
    if(!last||last.distanceToSquared(p)>.85){
      this.path.push(p);
      if(this.path.length>90)this.path.shift();
    }
  }
  jump(days,untilBirth=false,untilSite=false){
    if(this.skip||days<=0)return;
    this.ui.clearPanels();this.ui.closeDialog();this.stopTrack();
    if(untilBirth&&this.above)this.switchView('nest');
    this.skip={from:this.model.tick,to:this.model.tick+Math.round(STEPS*days),
      before:this.model.workers.length,births:this.model.totals.born,untilBirth,untilSite};
    this.paused=false;this.prev=[];this.residue=0;this.hover=null;
    this.mouse=null;this.canvas.dataset.cursor='';
    this.ui.fastProgress();this.ui.refresh(true);
  }
  stopSkip(){
    const run=this.skip;
    if(!run)return;
    this.skip=null;this.speed=1;this.paused=true;this.dirty=true;
    const s=this.model,born=s.totals.born-run.births;
    this.ui.fastProgress();
    if(run.untilBirth&&born>0){
      const newcomer=s.workers.find(a=>a.id>=s.nextId-born);
      if(newcomer)this.select(newcomer);
    }
    this.ui.refresh(true);this.save();
    if(run.untilSite){
      if(s.nest.active){this.ui.visitSite();this.ui.hint('掘削が始まりました。再生で続きを観察できます',3400);}
      else this.ui.hint(s.tick<run.to?'早送りを止めました':'30日間に新たな掘削はありませんでした',3500);
      return;
    }
    const result=born?born+'匹が羽化。':run.untilBirth&&s.tick>=run.to?'期間内に羽化はありませんでした。':'';
    this.ui.hint(result+'働きアリ '+run.before+'匹 → '+s.workers.length+'匹　時間を止めました',4200);
  }
  copyPositions(){
    for(const a of this.model.workers){
      const pt=this.prev[a.id]??={};
      pt.x=a.x;pt.y=a.y;pt.z=a.z;pt.walk=a.walk;
    }
    const q=this.model.queen;
    this.prev[1]={x:q.x,y:q.y,z:q.z,walk:q.walk};
  }
  tick(dt){
    const s=this.model;
    if(this.skip){
      const end=performance.now()+20;
      let steps=0;
      while(this.skip&&performance.now()<end&&steps<3600){
        const run=this.skip;
        // A brood update happens every 75 steps. Stop exactly on eclosion.
        const n=min(run.untilBirth?75-s.tick%75:75,run.to-s.tick);
        if(run.untilSite){
          for(let k=0;k<n&&!s.nest.active;k++){s.step();steps++;}
        }else {s.advance(n);steps+=n;}
        if(s.tick>=run.to||!s.alive||(run.untilBirth&&s.totals.born>run.births)||run.untilSite&&s.nest.active)this.stopSkip();
      }
      this.t+=dt*2;if(this.skip)this.ui.fastProgress();
      return;
    }
    this.t+=dt*min(this.speed,2.5);
    this.residue+=dt*this.speed/DT;
    const steps=Math.floor(this.residue);
    this.residue-=steps;
    if(steps){
      if(this.track){
        for(let i=1;i<steps;i++){s.step();const a=this.tracked;if(a)this.samplePosition(a);}
      }else if(steps>1)s.advance(steps-1);
      this.copyPositions();s.step();
      if(this.track){
        const a=this.tracked;
        if(!a){
          this.stopTrack();this.ui.hint('観察中のアリが一生を終えました');
        }else{
          this.samplePosition(a);
          const out=a.mode==='field';
          if(out!==this.wasOut){
            this.wasOut=out;
            if(!out&&this.above){
              const focused=this.following,z=this.camera.zoom;
              this.switchView('nest');
              if(focused){this.camera.follow();this.camera.setZoom(z);}
              this.ui.hint('追跡中のアリが巣に戻りました');
            }
            if(this.following&&this.mode!=='xray'&&!this.camera.drag)
              this.camera.pitch=out?41:11;
          }
        }
      }
      if(!s.alive){
        this.paused=true;this.ui.refresh(true);
        this.ui.hint('巣の活動が止まりました。設定から新しい巣を始められます',6000);
      }
    }
  }
  draw(dt){
    const s=this.model,xray=this.mode==='xray',past=this.replay.past;
    this.view.group.visible=this.items.garden.visible=!past;
    this.land.group.visible=this.plants.group.visible=!xray;
    this.gallery.group.visible=xray;
    this.view.update(s,this.t,dt,this.residue,this.prev,this.mode,this.prefs.style,xray?this.cut:180);
    if(this.siteFocus>=0){
      const e=s.nest.edges[this.siteFocus],p=e.path.at(-1);
      // Widening moves the work point around the perimeter. Keep the
      // camera still at the hub and let the amber mark follow the wall.
      this.camera.focus.set(X(p.x),Y(p.y),p.z);
      if(e.progress>=1){
        this.siteFocus=-1;
        this.ui.hint(e.linked?'通路が既存の部屋とつながりました':e.b===0?'巣口が開きました':e.b<0?'この向きの掘削を終えました':'新しい部屋ができました');
      }
    }
    this.camera.update(dt);this.stage.updateCamera();
    // Straight down, the overhanging soil edge would show slices of lower rooms.
    const top=!xray&&this.stage.pitch>=82;
    this.land.walls.visible=!top&&!xray;
    this.items.inside.visible=!top&&!past;
    const cut=xray?this.cut:180;
    if(!top)this.gallery.update(past||s.nest,xray,s.env.soil,this.t,cut);
    this.gallery.window.visible=!top;
    if(!top&&!xray)this.land.update(s.nest,s.env.soil);
    this.view.display(top?'overhead':this.mode,this.stage.camera,this.track);
    this.items.sync(s,cut);
    this.air.update(s,this.t,this.daylight,xray);
    this.signals.update(s,this.t,this.pheromone);
    this.stage.cutPlane.constant=xray?330:6+324*(1-smooth(60,82,this.stage.pitch));
    if(this.mouse&&!this.camera.drag&&!this.aim)this.retarget();
    this.items.preview(this.ghost,this.ghost&&this.allowed(this.ghost));
    this.stage.cutaway(!past&&this.view.positions.get(this.track),this.camera.scale,
      this.land.group,this.plants.group,this.items.garden,this.gallery.window,this.gallery.group);
    this.stage.render();
    this.marks.draw();
  }
  loop(now){
    requestAnimationFrame(this.loop);
    const dt=clamp((now-this.last)/1000,0,.18);
    this.last=now;
    if(document.hidden||this.lost||$('dialog').open)return;
    if(this.replay.active)this.replay.tick(dt);
    const s=this.model;
    if(!this.paused){
      this.tick(dt);this.since+=dt;
      if(this.since>=15&&!this.skip){this.since=0;this.save();}
    }
    if(this.sound.enabled)this.sound.update(s);
    const interval=Math.max(0,now-this.drawAt);
    if(this.skip&&interval<128)return;
    const stamp=this.paused?[this.mode,s.tick,this.pheromone,this.track,this.hover,this.daylight,
      this.ghost?.type,this.ghost?.x,this.ghost?.z,this.aim?.x,this.aim?.z,s.env.weather,s.env.soil,
      s.food.length,s.rocks.length,s.events[0]?.text].join('|'):null;
    if(!this.paused||this.dirty||stamp!==this.stamp||this.cameraMoving||this.camera.auto||this.camera.drag||this.camera.changed){
      this.dirty=false;this.stamp=stamp;this.camera.changed=false;
      const c=this.camera,stage=this.stage;
      this.draw(min(.18,interval/1000));this.drawAt=now;
      this.cameraMoving=stage.yaw!==c.yaw||stage.pitch!==c.pitch||stage.zoom!==c.zoom||!stage.target.equals(c.focus);
      if(this.paused||now-this.updateAt>142){
        this.ui.refresh();this.updateAt=now;
      }
    }
  }
  clearAim(){
    this.aim=null;this.ghost=null;
  }
  groundPoint(x,y){
    const p=this.camera.floorAt(x,y);
    if(!p||Math.abs(p.x)>357||Math.abs(p.z)>72)return null;
    const rock=this.foodType==='rock',m=rock?34:14,lim=rock?46:63;
    return {x:clamp(p.x+360,m,W-m),z:clamp(p.z,-lim,lim),type:this.foodType};
  }
  allowed(p) {
    if(!p)return false;
    const {x,z,type}=p,s=this.model,stone=type==='rock';
    const d=f=>hypot(x-f.x,z-f.z);
    if(hypot(x-HOLE,z)<(stone?42:30))return false;
    if(s.rocks.some(o=>d(o)<o.r+(stone?32:17)))return false;
    if(stone)return s.rocks.length<12&&!s.food.some(f=>d(f)<34);
    return !s.food.some(f=>f.type!==type&&d(f)<23)&&
      (s.food.length<18||s.food.some(f=>f.type===type&&d(f)<21));
  }
  aimWithKeys(key,fine) {
    const s=this.model,erase=this.foodType==='erase',step=fine?2:9;
    const dx=key==='arrowleft'?-1:key==='arrowright'?1:0;
    const dz=key==='arrowup'?-1:key==='arrowdown'?1:0;
    let p;
    if(erase){
      const list=[...s.food,...s.rocks].sort((a,b)=>a.x-b.x);
      if(!list.length)return this.ui.hint('取り除くものがありません');
      const index=list.indexOf(this.aim);
      p=list[index<0?0:(index+dx+dz+list.length)%list.length];
    }else{
      const at=this.aim||{x:HOLE+(dx<0?-54:54),z:0};
      const rock=this.foodType==='rock',m=rock?34:14,lim=rock?46:63;
      p={x:clamp(at.x+dx*step,m,W-m),z:clamp(at.z+dz*step,-lim,lim),type:this.foodType};
    }
    this.mouse=null;this.aim=p;
    this.ghost=erase?null:p;this.ui.panel.hidden=true;this.dirty=true;
    this.canvas.focus({preventScroll:true});
    const pt=groundAt(X(p.x),p.z),pos=this.camera.project(pt);
    if(pos.x<42||pos.x>innerWidth-42||pos.y<120||pos.y>innerHeight-130)this.camera.lookAt(pt,this.camera.zoom);
    this.ui.hint('矢印で移動　Enterで'+(erase?'取り除く':'置く')+'　Escで終了');
  }
  act(x,y){
    if(this.skip||this.replay.active)return;
    this.dirty=true;
    const aim=this.aim;this.clearAim();
    const s=this.model;
    if(this.tool==='food'){
      if(this.foodType==='erase'){
        const item=aim?(aim.type?{food:aim}:{rock:aim}):this.camera.objectAt(x,y,true);
        if(item?.food){s.removeFood(item.food.id);this.ui.hint('餌を取り除きました');}
        else if(item?.rock){s.removeRock(item.rock.id);this.ui.hint('小石を取り除きました');}
        else this.ui.hint('取り除く餌か小石を選んでください');
        return;
      }
      const p=aim||this.groundPoint(x,y);
      if(!p){this.ui.hint('植物の間の土が見える場所に置けます');return;}
      const {type,z}=p,stone=type==='rock';
      if(this.allowed(p)&&(stone?s.addRock(p.x,z):s.addFood(type,p.x,z))){
        this.prev=[];
        this.ui.clearPanels();this.ui.hint((stone?'小石':Eco.FOOD[type].name)+'を置きました');
        this.sound.click();
      }else this.ui.hint((stone?s.rocks.length>=12:s.food.length>=18)?
        'これ以上は置けません。先に取り除いてください':'巣口や、ほかの餌・小石から離して置いてください');
      return;
    }
    const hit=this.camera.hit(x,y);
    this.ui.clearPanels();
    if(hit?.ant)this.select(hit.ant);
    else if(hit?.food)this.ui.foodDetail(hit.food);
    else if(hit?.rock)this.ui.rockDetail(hit.rock);
    else if(hit?.gate)this.switchView();
    else if(hit?.room)this.ui.roomDetail(hit.room);
    else this.stopTrack();
  }
  retarget(){
    if(!this.mouse||this.replay.active)return;
    const {x,y}=this.mouse;
    this.hover=null;this.ghost=null;
    let cursor='';
    if(this.tool==='food'){
      cursor='food';
      if(this.foodType!=='erase')this.ghost=this.groundPoint(x,y);
      else if(this.camera.objectAt(x,y,true))cursor='target';
    }else{
      const hit=this.camera.hit(x,y);
      if(hit?.ant&&hit.ant.id!==this.track)this.hover=hit.ant.id;
      if(hit)cursor='target';
    }
    if(this.canvas.dataset.cursor!==cursor)this.canvas.dataset.cursor=cursor;
  }
}

const fallback=message=>{
  $('hud').hidden=true;$('fallback').hidden=false;
  if(message)$('trouble').textContent=message;
  $('reload').onclick=()=>location.reload();
  $('original').onclick=async()=>{
    const compressed=$('classic-data');
    const form=document.documentElement.dataset.form||'arrow';
    if(!compressed){location.href='アリ日和.html#'+form;return;}
    try {
      $('original').disabled=true;
      if(globalThis.antsym){antsym.paused=true;antsym.lost=true;}
      const bytes=Uint8Array.from(atob(compressed.textContent),v=>v.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const frame=document.createElement('iframe');
      frame.title='アリ日和　ドット絵のコロニー観察室';
      frame.allow='fullscreen';
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0';
      const classic=await new Response(stream).text();
      frame.srcdoc=classic.replace('<html lang="ja">','<html lang="ja" data-garden="'+form+'">');
      document.title='アリ日和　Lasius niger の観察室';
      document.body.replaceChildren(frame);
      frame.focus();
    }catch{
      $('trouble').textContent='ドット絵版の展開には新しいブラウザが必要です。資料集に同封した「アリ日和.html」からも観察できます。';
      $('original').disabled=false;
    }
  };
};
try {
  const app=globalThis.antsym=new Observatory();
  globalThis.ready=true;
  app.canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();app.lost=true;app.save();
    fallback('描画が中断されました。復帰しない場合は、再読み込みしてください。');
  });
  app.canvas.addEventListener('webglcontextrestored',()=>{
    app.lost=false;app.dirty=true;
    $('hud').hidden=false;$('fallback').hidden=true;
  });
}catch(error){
  console.error(error);fallback(error.message.includes('WebGL')?'':'立体模型の読み込みに失敗しました。もう一度お試しください。');
}
