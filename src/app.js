(() => {
  'use strict';
  const {W,H,STEPS,DT,HOLE,clamp,groundY}=Eco;
  const $=id=>document.getElementById(id);
  const KEY='aribiyori.v1';
  const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
  const write=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}};
  class Camera {
    constructor(canvas) {
      this.canvas=canvas;
      this.zoom=1;
      this.stacked=matchMedia('(max-width:720px) and (height > 520px), (max-width:515px)');
      this.x=360;this.y=210;
      this.resize();
    }
    resize() {
      const {width,height}=this.canvas.parentNode.getBoundingClientRect();
      this.width=width;this.height=height;
      this.baseWidth=Math.min(W,Math.max(286,width/height*H*1.21));
      this.baseHeight=H;
      this.apply();
    }
    apply() {
      const vw=this.baseWidth/this.zoom,vh=this.baseHeight/this.zoom;
      const x=clamp(this.x,vw*.5,W-vw*.5),y=clamp(this.y,vh*.5,H-vh*.5);
      this.x=x; this.y=y;
      this.sx=this.width/vw;this.sy=this.height/vh;
      this.left=Math.round((vw*.5-x)*this.sx);
      this.top=Math.round((vh*.5-y)*this.sy);
      Object.assign(this.canvas.style,{width:Math.round(W*this.sx)+'px',height:Math.round(H*this.sy)+'px',
        left:this.left+'px',top:this.top+'px'});
      $('scale').textContent=this.zoom.toFixed(1)+'x';
      $('minus').disabled=this.zoom<=1.001;
      $('plus').disabled=this.zoom>=3.999;
    }
    world(x,y) {return {x:(x-this.left)/this.sx,y:(y-this.top)/this.sy};}
    setZoom(z,x=this.width*.5,y=this.height*.5) {
      const at=this.world(x,y);
      const next=clamp(z,1,4);
      this.x+=(at.x-this.x)*(1-this.zoom/next);
      this.y+=(at.y-this.y)*(1-this.zoom/next);
      this.zoom=next;
      this.apply();
    }
    pan(dx,dy) {
      this.x-=dx/this.sx; this.y-=dy/this.sy;
      this.apply();
    }
    center(x=360,y=210,z=1) {
      this.x=x; this.y=y; this.zoom=z; this.apply();
    }
    follow(pt,t) {
      if (!pt || this.zoom===1 && this.baseWidth===W) return;
      const portrait=this.stacked.matches;
      // Leave space for the tracking card over the lower edge of a phone.
      const biasY=portrait && this.zoom>1?-.045*H/this.zoom:0;
      const f=Math.min(1,t*5);
      const dx=this.baseWidth*.5/this.zoom,dy=this.baseHeight*.5/this.zoom;
      const x=clamp(pt.x,dx,W-dx),y=clamp(pt.y-biasY,dy,H-dy);
      if (Math.abs(x-this.x)+Math.abs(y-this.y)<.04) return;
      this.x+=(x-this.x)*f;this.y+=(y-this.y)*f;
      this.apply();
    }
  }
  class Observatory {
    constructor() {
      this.canvas=$('world');
      this.prefs={autosave:true,daylight:false,...read(KEY+'.prefs')};
      let saved=this.prefs.autosave && read(KEY);
      try{this.model=saved?Colony.load(saved):new Colony({layout:NestPlans.next()});}
      catch{this.model=new Colony({layout:NestPlans.next()});saved=false;}
      this.speed=1;this.paused=false;this.skip=null;
      this.t=0;this.residue=0;this.prev=[];this.since=0;
      this.camera=new Camera(this.canvas);
      this.view=new Habitat(this.canvas);
      this.sound=new Soundscape();
      this.tool='inspect';this.foodType='berry';this.pheromone=false;this.above=false;
      this.track=null;this.following=false;this.path=[];this.hover=null;this.ghost=null;
      this.pointers=new Map();
      this.ui=new Interface(this);
      this.controls();
      this.ui.refresh(true);
      this.last=performance.now();
      this.loop=this.loop.bind(this);
      this.loop(this.last);
      if(this.camera.baseWidth<W-100) this.ui.hint('左右に動かして、草むらを見てみよう',3300);
      if(saved && !this.model.alive) this.ui.hint('この巣の観察は終了しました。設定から新しい巣を始められます',5500);
    }
    save() {
      const prefs=write(KEY+'.prefs',this.prefs);
      return (this.prefs.autosave?write(KEY,this.model.serialize()):true) && prefs;
    }
    setPref(key,val) {
      this.prefs[key]=val;
      if (key==='autosave' && !val) try{localStorage.removeItem(KEY);}catch{}
      if(!this.save()) this.ui.hint('このブラウザでは記録を保存できません');
    }
    reset(start,seed=809394,temp=25,layout=0) {
      this.replace(new Colony({start,seed,temp,layout}));
    }
    replace(model) {
      this.model=model;
      this.prev=[];this.t=0;this.residue=0;
      this.stopTrack();
      this.view.positions.clear();
      this.camera.center();
      this.skip=null; this.paused=false;this.pheromone=false;this.above=false;this.speed=1;
      this.tool='inspect';this.ghost=null;this.hover=null;
      this.ui.clearPanels();this.ui.closeDialog();
      this.ui.refresh(true);
      this.save();
    }
    get daylight() {return this.prefs.daylight;}
    project(z) {return this.above?Surface.y(z):groundY(z);}
    antY(a) {return this.above?Surface.y(a.z):a.y;}
    groundPoint(x,y) {
      if (y<(this.above?100:119) || y>(this.above?319:175)) return null;
      const stone=this.foodType==='rock',limit=stone?46:63,margin=stone?34:14;
      const z=clamp(this.above?(y-209)/1.46:(y-groundY(0))/.30,-limit,limit);
      if(this.above?Math.hypot(x-HOLE,z)<(stone?42:30):Math.abs(x-HOLE)<(stone?37:26)) return null;
      return {x:clamp(x,margin,W-margin),z,type:this.foodType};
    }
    switchView() {
      this.ui.clearPanels();
      const a=this.tracked;
      if (!a || !this.above && a.mode!=='field') this.stopTrack();
      this.above=!this.above;
      this.path=[];this.hover=null;
      this.view.positions.clear();
      this.view.ants=[];
      if(this.track) this.camera.center(a.x,this.antY(a),this.camera.zoom);
      else this.camera.center(this.camera.x);
      this.ui.refresh(true);
      if(this.above && this.model.nest.sealed)
        this.ui.hint('巣口は閉じています。働きアリが地表まで掘ると開通します',3900);
    }
    get tracked() {
      return this.track===1 && this.model.queen.alive?this.model.queen:
        this.model.workers.find(a=>a.id===this.track);
    }
    stopTrack() {
      this.track=null;this.path=[];this.following=false;
      $('inspector').hidden=true;
    }
    select(a) {
      if (!a || this.skip || a.alive===false) return;
      if (this.above && a.mode!=='field') this.switchView();
      this.ui.clearPanels();
      this.path=[];this.track=a.id;this.following=true;
      this.ui.inspect(a);
      this.ui.refresh(true);
    }
    focus() {
      const a=this.tracked;
      if (!a) return;
      this.following=true;
      this.camera.center(a.x,this.antY(a),this.camera.zoom>1.1?1:2.15);
      this.ui.refresh(true);
    }
    setSpeed(speed) {
      this.speed=speed;this.paused=false;
      this.ui.refresh(true);
    }
    pause() {
      if(this.skip) return this.stopSkip();
      this.paused=!this.paused;
      this.ui.refresh(true);
    }
    jump(days,untilBirth=false) {
      this.ui.clearPanels();this.ui.closeDialog();this.stopTrack();
      if (untilBirth && this.above) this.switchView();
      this.skip={from:this.model.tick,to:this.model.tick+Math.round(STEPS*days),
        before:this.model.workers.length,births:this.model.totals.born,untilBirth};
      this.paused=false;
      this.prev=[];this.residue=0;
      this.ui.fastProgress();
    }
    stopSkip() {
      const run=this.skip;
      if (!run) return;
      this.skip=null;this.speed=1;this.paused=true;
      const count=this.model.workers.length;
      const born=this.model.totals.born-run.births;
      this.ui.fastProgress();
      if(run.untilBirth && born>0) {
        const first=this.model.nextId-born;
        const worker=this.model.workers.find(a=>a.id>=first);
        if(worker) {
          this.camera.center(worker.x,worker.y,1.6);
          this.select(worker);
        }
      }
      this.ui.refresh(true);this.save();
      const result=born?born+'匹が羽化。':run.untilBirth && this.model.tick>=run.to?'期間内に羽化はありませんでした。':'';
      this.ui.hint(result+'働きアリ '+run.before+'匹 → '+count+'匹　時間を止めました',4200);
    }
    copyPositions() {
      const q=this.model.queen;
      for (const a of this.model.workers) {
        const pt=this.prev[a.id]??={};
        pt.x=a.x;pt.y=a.y;pt.z=a.z;pt.walk=a.walk;
      }
      this.prev[1]={x:q.x,y:q.y,walk:q.walk};
    }
    tick(dt) {
      const s=this.model;
      if(this.skip) {
        const end=performance.now()+19;
        let steps=0;
        while(this.skip && performance.now()<end && steps<2400) {
          const run=this.skip;
          // Stop on the very brood update that produced the first adult.
          const n=Math.min(run.untilBirth?75-s.tick%75:75,run.to-s.tick);
          s.advance(n);steps+=n;
          if(s.tick>=run.to || !s.alive || (run.untilBirth && s.totals.born>run.births)) this.stopSkip();
        }
        this.t+=dt*2;
        if(this.skip) this.ui.fastProgress();
        return;
      }
      this.t+=dt*Math.min(this.speed,2.5);
      this.residue+=dt*this.speed/DT;
      const steps=Math.floor(this.residue);
      this.residue-=steps;
      if(steps) {
        if (steps>1) s.advance(steps-1);
        this.copyPositions();
        s.step();
        if(this.track) {
          const a=this.tracked;
          if (!a) {
            this.ui.hint('観察中のアリが一生を終えました');
            this.stopTrack();
          } else {
            if(this.above && a.mode!=='field') {
              this.switchView();
              this.ui.hint('追跡中のアリが巣に戻りました');
            }
            const last=this.path.at(-1),y=this.antY(a);
            if (!last || Math.hypot(a.x-last.x,y-last.y)>2) this.path.push({x:a.x,y});
            if (this.path.length>48) this.path.shift();
          }
        }
        if(!s.alive) {
          this.paused=true;this.ui.refresh(true);
          this.ui.hint('巣の活動が止まりました。設定から新しい巣を始められます',6000);
        }
      }
    }
    loop(now) {
      const dt=clamp((now-this.last)/1000,0,.18);
      this.last=now;
      const running=!this.paused && !$('dialog').open && !document.hidden;
      if(running) {
        this.tick(dt);
        this.since+=dt;
        if(this.since>=15 && !this.skip) {this.since=0;this.save();}
      }
      if(!document.hidden) {
        if(this.sound.enabled) this.sound.update(this.model);
        const s=this.model;
        // Repaint a still frame only when a visible setting, selection or item changes.
        const stamp=running?null:[this.t,s.tick,this.above,this.daylight,this.pheromone,this.track,
          this.hover,this.ghost?.type,this.ghost?.x,this.ghost?.z,this.camera.sx,this.camera.sy,this.camera.left,this.camera.top,
          s.env.weather,s.env.soil,s.food.length,s.rocks.length,s.events[0]?.text].join('|');
        const changed=running || stamp!==this.stamp || s!==this.lastModel;
        if(changed) {
          this.view.draw(this.t,this.residue,this,s);
          this.stamp=stamp;this.lastModel=s;
        }
        const cam=this.camera, oldLeft=cam.left, oldTop=cam.top;
        if (this.track && this.following) this.camera.follow(this.view.positions.get(this.track),dt);
        const moved=cam.left!==oldLeft||cam.top!==oldTop;
        if(this.mouse && !this.aim && (changed || moved))this.move(this.mouse.x,this.mouse.y);
        if(this.aim)this.positionAim();
        if ((changed || moved) && (!running || now-(this.updateAt||0)>120)) {
          this.ui.refresh();this.updateAt=now;
        }
      }
      requestAnimationFrame(this.loop);
    }
    hit(x,y) {
      let best=null,min=Infinity;
      const radius=clamp(17/this.camera.sx,7,17);
      const scene=this.view;
      for(let j=scene.ants.length-1;j>=0;j--) {
        const a=scene.ants[j],pt=scene.positions.get(a.id);
        const d=Math.hypot(pt.x-x,(pt.y-y-1)*1.25);
        if (d<min && d<(a.id===1?17:radius)) {min=d;best=a;}
      }
      if(best) return {ant:best};
      const item=this.objectAt(x,y);
      if(item) return item;
      if(this.above) return !this.model.nest.sealed && Math.hypot(x-HOLE,y-Surface.y(0))<27?{gate:true}:null;
      const room=this.model.nest.rooms.find(r=>r.open && Math.hypot((x-r.x)/r.rx,(y-r.y)/r.ry)<1);
      return room?{room}:null;
    }
    objectAt(x,y,erase=false) {
      let best=null,min=Infinity;
      for(const [kind,items] of [['food',this.model.food],['rock',this.model.rocks]]) {
        for(const f of items) {
          if(!erase && f.amount===0) continue;
          const extra=kind==='rock'?(this.above?0:6):(this.above?3:8);
          const d=Math.hypot(f.x-x,(this.project(f.z)-extra-y)*(this.above?.85:1));
          if (d<min && d<(erase?25:18)) {min=d;best={[kind]:f};}
        }
      }
      return best;
    }
    clearAim() {
      this.aim=null;$('reticle').hidden=true;
    }
    positionAim() {
      const el=$('reticle'),cam=this.camera;
      el.hidden=false;
      el.style.left=(this.aim.x*cam.sx+cam.left)+'px';
      el.style.top=(this.project(this.aim.z)*cam.sy+cam.top)+'px';
    }
    aimWithKeys(key,fine) {
      const cam=this.camera,s=this.model,erase=this.foodType==='erase';
      const step=fine?2:9;
      const dx=key==='arrowleft'?-1:key==='arrowright'?1:0;
      const dz=key==='arrowup'?-1:key==='arrowdown'?1:0;
      let point;
      if(erase) {
        const targets=[...s.food,...s.rocks].sort((a,b)=>a.x-b.x);
        if(!targets.length)return this.ui.hint('取り除くものがありません');
        const j=targets.indexOf(this.aim);
        point=targets[j<0?0:(j+dx+dz+targets.length)%targets.length];
      }else{
        const at=this.aim||{x:Math.abs(cam.x-HOLE)<45?HOLE+(dx<0?-66:66):cam.x,z:0};
        const limit=this.foodType==='rock'?46:63, margin=this.foodType==='rock'?34:14;
        point={x:clamp(at.x+dx*step,margin,W-margin),z:clamp(at.z+dz*step,-limit,limit)};
      }
      this.mouse=null;this.aim=point;
      this.ghost=erase?null:{x:point.x,z:point.z,type:this.foodType};
      this.ui.panel.hidden=true;
      this.canvas.focus({preventScroll:true});
      const xx=point.x*cam.sx+cam.left,yy=this.project(point.z)*cam.sy+cam.top;
      if(xx<55||xx>cam.width-55||yy<118||yy>cam.height-128)cam.center(point.x,this.project(point.z),cam.zoom);
      this.positionAim();
      this.ui.hint('矢印で移動　Enterで'+(erase?'取り除く':'置く')+'　Escで終了');
    }
    act(x,y) {
      if(this.skip) return;
      this.stamp=null;
      this.clearAim();
      const s=this.model;
      if (this.tool==='food') {
        if (this.foodType==='erase') {
          const best=this.objectAt(x,y,true);
          if (best?.food) {s.removeFood(best.food.id);this.ui.hint('エサを取り除きました');}
          else if(best?.rock) {s.removeRock(best.rock.id);this.ui.hint('小石を取り除きました');}
          else this.ui.hint('取り除くエサか小石を選んでください');
          return;
        }
        const point=this.groundPoint(x,y);
        if(!point) {
          this.ui.hint('巣口を避けて、地表の黄色い道に置いてください');return;
        }
        const {z,type}=point;
        x=point.x;
        const stone=type==='rock';
        if(!stone && s.food.some(f=>f.type!==type && Math.hypot(x-f.x,(f.z-z)*(this.above?1.2:.38))<23)) {
          this.ui.hint('エサから少し離れた場所に置いてください');return;
        }
        const ok=stone?s.addRock(x,z):s.addFood(type,x,z);
        this.ghost=null;
        if(ok) {
          this.ui.clearPanels();
          this.ui.hint((stone?'小石':Eco.FOOD[type].name)+'を置きました');
        } else this.ui.hint((stone?s.rocks.length>=12:s.food.length>=18)?
          'これ以上は置けません。先に取り除いてください':'エサや小石から離れた場所に置いてください');
        this.sound.click();
        return;
      }
      const wasOpen=!$('tool-panel').hidden;
      const target=this.hit(x,y);
      this.ui.clearPanels();
      if(target?.ant) this.select(target.ant);
      else if(target?.food) this.ui.foodDetail(target.food);
      else if(target?.rock) this.ui.rockDetail(target.rock);
      else if(target?.gate) this.switchView();
      else if(target?.room) this.ui.roomDetail(target.room);
      else if(this.track || !$('inspector').hidden) this.stopTrack();
      else if(!wasOpen) this.ui.hint('アリを選ぶと、その1匹を追跡できます',2000);
    }
    move(x,y) {
      if(this.aim)this.clearAim();
      this.mouse={x,y};
      const pt=this.camera.world(x,y);
      this.hover=null;this.ghost=null;
      let cursor=this.camera.zoom>1 || this.camera.baseWidth<W?'pan':'';
      if(this.tool==='food') {
        cursor='food';
        if(this.foodType!=='erase') this.ghost=this.groundPoint(pt.x,pt.y);
      } else {
        const h=this.hit(pt.x,pt.y);
        if(h?.ant && h.ant.id!==this.track) this.hover=h.ant.id;
        if(h) cursor='target';
      }
      if (this.canvas.dataset.cursor!==cursor) this.canvas.dataset.cursor=cursor;
    }
    controls() {
      const c=this.canvas, pts=this.pointers, camera=this.camera;
      const pinch=()=>{
        const [a,b]=[...pts.values()];
        return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.hypot(a.x-b.x,a.y-b.y)};
      };
      c.addEventListener('pointerdown',e=>{
        if(e.button!==0) return;
        this.clearAim();this.mouse=null;
        c.setPointerCapture(e.pointerId);
        pts.set(e.pointerId,{x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY});
        if(pts.size>1) for(const v of pts.values()) v.drag=true;
      });
      c.addEventListener('pointermove',e=>{
        const v=pts.get(e.pointerId);
        if(!v) {if(e.pointerType!=='touch')this.move(e.clientX,e.clientY);return;}
        const old=pts.size===2?pinch():null;
        const dx=e.clientX-v.x,dy=e.clientY-v.y;
        v.x=e.clientX; v.y=e.clientY;
        if (Math.hypot(v.x-v.ox,v.y-v.oy)>5) v.drag=true;
        if(!v.drag) return;
        this.following=false;this.hover=null;this.ghost=null;
        if (old) {
          const now=pinch();
          camera.setZoom(camera.zoom*now.d/Math.max(1,old.d),now.x,now.y);
          camera.pan(now.x-old.x,now.y-old.y);
        } else if(pts.size===1) {
          camera.pan(dx,dy);
          c.classList.add('drag');
        }
      });
      const up=e=>{
        const v=pts.get(e.pointerId);
        pts.delete(e.pointerId);
        if(!pts.size) c.classList.remove('drag');
        if(v && !v.drag && e.type==='pointerup'){
          const {x,y}=camera.world(e.clientX,e.clientY);
          this.act(x,y);
        }
        if(e.pointerType==='touch') {this.hover=null;this.ghost=null;}
      };
      c.addEventListener('pointerup',up);
      c.addEventListener('pointercancel',up);
      c.addEventListener('lostpointercapture',up);
      c.addEventListener('pointerleave',()=>{this.mouse=null;this.hover=null;if(!this.aim)this.ghost=null;});
      c.addEventListener('wheel',e=>{
        e.preventDefault();
        camera.setZoom(camera.zoom*Math.exp(-e.deltaY*.0014),e.clientX,e.clientY);
        this.following=false;this.move(e.clientX,e.clientY);
      },{passive:false});
      window.addEventListener('resize',()=>camera.resize());
      document.addEventListener('visibilitychange',()=>{
        this.last=performance.now();
        if(document.hidden) this.save();
        this.sound.visibility(document.hidden);
      });
      window.addEventListener('pagehide',()=>this.save());
    }
  }
  globalThis.antsym=new Observatory();
})();
