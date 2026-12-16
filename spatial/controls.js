import {T,V,X,Y,clamp,mix,abs,exp,hypot,min,max} from './kit.js';
import {ground,groundAt} from './topography.js';

export const wrap=x=>((x+180)%360+360)%360-180;
export const roomPoint=r=>V(X(r.x),Y(r.y),r.z);
const axis=(stage,i)=>V().setFromMatrixColumn(stage.camera.matrixWorld,i);
const $=id=>document.getElementById(id);
const middle=pts=>[(pts[0].x+pts[1].x)*.5,(pts[0].y+pts[1].y)*.5,hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)];
const slow=matchMedia('(prefers-reduced-motion: reduce)');

export class Lens {
  constructor(app) {
    this.app=app;
    this.stage=app.stage;
    this.focus=V();
    this.auto=false;
    this.ray=new T.Raycaster();
    this.bind();
    this.center(true);
  }
  get minZoom(){return clamp(this.stage.camera.aspect*.89,.36,.66)}
  get maxZoom(){return 10}
  get portrait(){return this.stage.w<this.stage.h*.86}
  get scale(){
    const s=this.stage;
    return s.h*s.zoom/s.frustum;
  }
  preset(mode=this.app.mode) {
    const portrait=this.portrait;
    const bias=portrait?-1:0;
    const ratio=this.stage.w/this.stage.h;
    switch(mode){
      case 'surface': return portrait?
        {yaw:clamp(86-ratio*37,52,74),pitch:83,zoom:clamp(.54+.36*ratio,.63,.85),target:V(0,-17,-5)}:
        {yaw:0,pitch:84,zoom:1.085,target:V(0,-17,-5)};
      case 'xray': return {yaw:portrait?-22:-28,pitch:portrait?28:21,zoom:clamp(ratio*1.55,.56,1.05),target:V(0,-105,-5)};
      default:return {yaw:portrait?12:19,pitch:portrait?19:15,zoom:1,target:V(0,-109+bias,0)};
    }
  }
  center(immediate=false) {
    this.app.following=false;
    this.app.siteFocus=-1;
    this.app.cut=180;
    this.spin(false);
    const p=this.preset();
    this.yaw=p.yaw;this.pitch=p.pitch;this.zoom=p.zoom;
    this.focus.copy(p.target);
    this.growing=!this.app.replay?.active&&this.app.mode==='xray'&&this.app.model.start==='young'&&!this.app.track;
    if(this.app.replay?.walk)this.frameWalk(this.app.replay.walk);
    else if(this.growing||this.app.replay?.active&&this.app.model.start!=='garden')this.frameNest();
    if(immediate===true){
      const s=this.stage;
      s.yaw=this.yaw;s.pitch=this.pitch;s.zoom=this.zoom;s.target.copy(this.focus);
      s.updateCamera();
    }
    this.readout();
  }
  // Bound the actually occupied space in camera coordinates. Reserve the
  // header and player rows. Perspective introduces a little extra margin.
  fit(points,top,bottom,cap) {
    const {stage:s}=this;
    const phi=this.pitch*Math.PI/180,theta=this.yaw*Math.PI/180;
    const u=V(Math.cos(theta),0,-Math.sin(theta));
    const w=V(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi));
    const h=V().crossVectors(w,u);
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const p of points){
      const x=u.dot(p),y=h.dot(p),z=w.dot(p),r=p.radius||0;
      x0=min(x0,x-r);x1=max(x1,x+r);
      y0=min(y0,y-r);y1=max(y1,y+r);
      z0=min(z0,z-r);z1=max(z1,z+r);
    }
    const view=max(549,min(865,951/s.camera.aspect));
    const k=min((s.w-44)/max(50,x1-x0),(s.h-top-bottom)/max(50,y1-y0));
    const px=max(.1,k*.92);
    this.zoom=clamp(view*px/s.h,this.minZoom,cap);
    this.focus.copy(u).multiplyScalar((x0+x1)*.5)
      .addScaledVector(h,(y0+y1)*.5+(top-bottom)*.5*view/(s.h*this.zoom))
      .addScaledVector(w,(z0+z1)*.5);
    this.readout();
  }
  frameWalk(points){
    this.growing=false;
    this.yaw=this.portrait?-51:-26;
    this.pitch=points.every(v=>v.surface)?56:24;
    this.fit(points,min(129,this.stage.h*.18),min(152,this.stage.h*.26),3.05);
  }
  frameNest(){
    const n=this.app.model.nest,points=[];
    for(const r of [...n.rooms,...n.partials])points.push(Object.assign(roomPoint(r),{radius:max(r.rx,r.ry,r.rz)}));
    for(const e of n.edges)if(e.progress)for(const p of e.path)points.push(Object.assign(roomPoint(p),{radius:e.width}));
    const height=this.stage.h;
    this.fit(points,min(96,height*.14),min(this.app.replay?.active?142:183,height*.27),this.portrait?2.18:2.42);
    this.framedAt=n.revision;
  }
  spin(on=!this.auto) {
    if(on)this.growing=false;
    this.auto=on;this.changed=true;
    const b=$('rotate');
    b.setAttribute('aria-pressed',String(on));
    const label=on?'回転を止める':'ゆっくり回転する';
    b.setAttribute('aria-label',label);b.dataset.tip=label+'　R';
  }
  readout(){
    this.changed=true;
    const label=this.zoom.toFixed(1)+'×';
    if($('scale').textContent!==label)$('scale').textContent=label;
    $('minus').disabled=this.zoom<=this.minZoom+.001;
    $('plus').disabled=this.zoom>=this.maxZoom-.001;
  }
  limit() {
    this.focus.x=clamp(this.focus.x,-365,365);
    this.focus.y=clamp(this.focus.y,-247,48);
    this.focus.z=clamp(this.focus.z,-121,132);
  }
  pan(dx,dy) {
    this.growing=false;
    this.changed=true;
    this.app.siteFocus=-1;
    const s=this.stage;
    this.app.following=false;
    this.focus.addScaledVector(axis(s,0),-dx/this.scale).addScaledVector(axis(s,1),dy/this.scale);
    this.limit();
  }
  turn(dx,dy) {
    this.growing=false;
    this.changed=true;
    this.spin(false);
    this.yaw=wrap(this.yaw-dx*.27);
    this.pitch=clamp(this.pitch+dy*.24,-15,89.8);
  }
  rayAt(x,y){
    const s=this.stage;
    this.ray.setFromCamera({x:x/s.w*2-1,y:1-y/s.h*2},s.camera);
    return this.ray.ray;
  }
  floorAt(x,y) {
    const ray=this.rayAt(x,y),d=ray.direction,o=ray.origin;
    if(d.y>-.055)return null;
    const p=V();
    let t=-o.y/d.y;
    for(let i=0;i<6;i++) {
      ray.at(t,p);
      const dy=ground(p.x,p.z)-p.y;
      if(abs(dy)<.025) break;
      t+=dy/d.y;
    }
    return p;
  }
  project(p) {
    const s=this.stage,q=p.clone().project(s.camera);
    return {x:(q.x+1)*s.w*.5,y:(1-q.y)*s.h*.5,z:q.z};
  }
  setZoom(value,x,y) {
    this.growing=false;
    const s=this.stage,old=this.zoom;
    this.zoom=clamp(value,this.minZoom,this.maxZoom);
    if(!this.app.following && Number.isFinite(x)){
      const factor=(1-old/this.zoom)*s.frustum/(s.h*old);
      this.focus.addScaledVector(axis(s,0),(x-s.w*.5)*factor).addScaledVector(axis(s,1),(s.h*.5-y)*factor);
      this.limit();
    }
    if(!this.app.following&&value<.98){
      this.focus.lerp(this.preset().target,clamp((.98-value)*.85));
    }
    this.readout();
  }
  lookAt(p,zoom=2.3) {
    this.app.following=false;
    this.app.siteFocus=-1;
    this.spin(false);
    this.focus.copy(p);
    this.setZoom(zoom);
  }
  lookRoom(r) {
    this.lookAt(roomPoint(r),this.portrait?1.95:2.55);
    if(this.app.mode!=='xray'){this.yaw=10;this.pitch=9;}
  }
  lookFace(e,p) {
    // Choose an initial viewpoint that separates this tunnel from others.
    // No ongoing reorientation: the observer can rotate freely afterwards.
    const nest=this.app.model.nest;
    this.lookAt(V(X(p.x),Y(p.y),p.z),this.portrait?3.35:2.85);
    const last=e.path.at(-1),base=Architecture.pointOn(e,max(0,e.len-47));
    const heading=V(last.x-base.x,base.y-last.y,last.z-base.z).normalize();
    let best=Infinity;
    for(const yaw of [-32,23,51,-57,-78,76,-11,7,116,-115,158])for(const pitch of [14,26,37]){
      const theta=yaw*Math.PI/180,phi=pitch*Math.PI/180;
      const v=V(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi));
      let cost=.07*abs(yaw)/90+.18*abs(pitch-21)/24+1.8*heading.dot(v)**2;
      const overlap=(q,r)=>{
        const x=q.x-p.x,y=p.y-q.y,z=q.z-p.z,t=x*v.x+y*v.y+z*v.z;
        const d=x*x+y*y+z*z;
        if(d<625)return 0;
        const projected=Math.sqrt(max(0,d-t*t));
        return max(0,1-projected/(r+18))*(t>0?1:.23);
      };
      for(const r of nest.rooms)if(r.open)cost+=2*overlap(r,max(r.rx,r.rz));
      for(const other of nest.edges){
        if(other===e)continue;
        for(let i=0;i<other.path.length;i+=5)cost+=.54*overlap(other.path[i],other.width);
      }
      if(cost<best){best=cost;this.yaw=yaw;this.pitch=pitch;}
    }
  }
  follow(near=true,reset=true) {
    this.app.following=near;
    this.spin(false);
    const a=this.app.tracked;
    if(!near){this.center();return;}
    if(reset && this.app.mode!=='xray'){
      const out=a?.mode==='field';
      this.yaw=out?9:12;
      this.pitch=out?(this.app.above?74:41):11;
    }
    this.setZoom(this.portrait?3.25:2.65);
  }
  update(dt) {
    const {app,stage:s}=this;
    if(this.growing&&this.framedAt!==app.model.nest.revision)this.frameNest();
    if(this.auto && !$('dialog').open)this.yaw=wrap(this.yaw+dt*5.1);
    if(app.following && app.track){
      const p=app.view.positions.get(app.track);
      if(p){
        this.focus.copy(p.center);
        if(s.w<710&&s.h>490)this.focus.addScaledVector(axis(s,1),-.098*s.frustum/this.zoom);
      }
    }
    let da=wrap(this.yaw-s.yaw),dp=this.pitch-s.pitch,dz=this.zoom-s.zoom;
    const dist=s.target.distanceTo(this.focus);
    if(abs(da)+abs(dp)+abs(dz)+dist<.0001){
      s.yaw=this.yaw;s.pitch=this.pitch;s.zoom=this.zoom;s.target.copy(this.focus);return false;
    }
    const snap=slow.matches||dt>.26;
    const k=snap?1:1-exp(-dt*(this.drag?29:10));
    const follow=app.following&&!snap?1-exp(-dt*(app.speed>5?3.9:8)):k;
    s.yaw=abs(da)<.018?this.yaw:wrap(s.yaw+k*da);
    s.pitch=abs(dp)<.018?this.pitch:s.pitch+k*dp;
    s.zoom=abs(dz)<.0007?this.zoom:mix(s.zoom,this.zoom,k);
    s.target.lerp(this.focus,dist<.018?1:follow);
    return true;
  }
  /* Project interactive bodies after camera easing, in CSS pixels. */
  visible(p) {
    const {stage,app}=this;
    if(!p.visible)return false;
    if(app.mode==='xray')return true;
    if(p.surface)return stage.pitch>-1;
    return stage.pitch<65 && (p.foot.y<=-9||p.foot.y>=-1);
  }
  objectAt(x,y,erase=false){
    let best=null,near=Infinity;
    const zoom=this.scale;
    if(this.stage.pitch<-2&&this.app.mode!=='xray')return null;
    for(const [item,mesh] of this.app.items.items){
      if(!mesh.visible&&!erase)continue;
      const c=this.project(mesh.position.clone().add(V(0,mesh.scale.x*(item.type==='berry'?10:6),0)));
      const d=hypot(x-c.x,y-c.y);
      if(d<near && d<max(erase?21:14,(item.type?15*mesh.scale.x:17.5)*zoom)){
        near=d;best=item.type?{food:item}:{rock:item};
      }
    }
    return best;
  }
  hit(x,y) {
    const {app}=this;
    const zoom=this.scale;
    let best=null,near=Infinity;
    for(const a of app.view.all){
      const p=app.view.positions.get(a.id);
      if(!p || !this.visible(p)) continue;
      const c=this.project(p.center),d=hypot(x-c.x,y-c.y);
      const limit=max(11,zoom*7.6*p.size);
      if(c.z>1 || c.z< -1 || d>limit)continue;
      const score=d/(limit+1)+c.z*.09;
      if(score<near){near=score;best={ant:a};}
    }
    if(best)return best;
    const item=this.objectAt(x,y);
    if(item)return item;
    if(this.stage.pitch>4){
      const h=this.project(groundAt(X(Eco.HOLE),0,3));
      if(hypot(h.x-x,(h.y-y)*1.25)<max(15,23*zoom))return {gate:true};
    }
    if(app.mode!=='xray'&&this.stage.pitch>65)return null;
    return this.roomAt(x,y);
  }
  roomAt(x,y){
    const {app}=this;
    const {origin:o,direction:d}=this.rayAt(x,y);
    let distance=Infinity,room=null;
    const cut=app.mode==='xray'?app.cut:180;
    for(const r of app.model.nest.rooms)if(r.open&&r.id&&r.z-r.rz<=cut){
      const v=roomPoint(r),rx=(o.x-v.x)/r.rx,ry=(o.y-v.y)/r.ry,rz=(o.z-v.z)/r.rz;
      const dx=d.x/r.rx,dy=d.y/r.ry,dz=d.z/r.rz;
      const a=dx*dx+dy*dy+dz*dz,b=dx*rx+dy*ry+dz*rz;
      const det=b*b-a*(rx*rx+ry*ry+rz*rz-1);
      if(det<0)continue;
      let t=(-b-Math.sqrt(det))/a;
      if(o.z+t*d.z>cut){
        if(d.z>=0)continue;
        t=(cut-o.z)/d.z;
        if(t>(-b+Math.sqrt(det))/a)continue;
      }
      if(t>=0&&t<distance){distance=t;room=r;}
    }
    return room?{room}:null;
  }
  bind() {
    const a=this.app,c=a.canvas;
    const points=new Map();
    let moving=false,pan=false,ox,oy,prevTap;
    c.addEventListener('wheel',e=>{
      e.preventDefault();
      this.setZoom(this.zoom*exp(-clamp(e.deltaY*(e.deltaMode===1?14:1),-220,220)*.00164),e.clientX,e.clientY);
    },{passive:false});
    c.addEventListener('contextmenu',e=>e.preventDefault());
    c.addEventListener('pointerdown',e=>{
      if(a.skip)return;
      c.setPointerCapture(e.pointerId);
      c.focus({preventScroll:true});
      const x=e.clientX,y=e.clientY;
      if(!points.size) {
        moving=false;pan=e.shiftKey||e.button===1||e.button===2;
        ox=x;oy=y;
      } else moving=true;
      points.set(e.pointerId,{x,y});
      a.clearAim();a.mouse=null;a.hover=null;
      this.drag=true;
      c.dataset.cursor='drag';
    });
    c.addEventListener('pointermove',e=>{
      const x=e.clientX,y=e.clientY;
      const p=points.get(e.pointerId);
      if(!p) {
        if(!this.drag && e.pointerType!=='touch' && !a.skip){
          a.clearAim();a.mouse={x,y};a.retarget();
        }
        return;
      }
      if(!moving&&hypot(x-ox,y-oy)<5)return;
      moving=true;
      a.ghost=null;
      const m=points.size>=2?middle([...points.values()]):null;
      const dx=x-p.x,dy=y-p.y;
      p.x=x;p.y=y;
      if(m){
        const n=middle([...points.values()]);
        this.pan(n[0]-m[0],n[1]-m[1]);
        if(m[2]>10 && n[2]>10)this.setZoom(this.zoom*n[2]/m[2],n[0],n[1]);
      }else if(pan)this.pan(dx,dy);
      else this.turn(dx,dy);
    });
    c.addEventListener('pointerleave',()=>{
      a.mouse=null;a.hover=null;if(!a.aim)a.ghost=null;
    });
    const end=e=>{
      if(!points.has(e.pointerId))return;
      points.delete(e.pointerId);
      if(points.size)return;
      this.drag=false;c.dataset.cursor='';
      if(e.type!=='pointerup'||moving||pan)return;
      const x=e.clientX,y=e.clientY;
      const now=performance.now();
      if(prevTap && now-prevTap.t<315 && hypot(prevTap.x-x,prevTap.y-y)<12 && a.tool==='inspect' && !a.track){
        this.center();a.ui.clearPanels();a.stopTrack();
        prevTap=null;return;
      }
      prevTap=a.tool==='inspect'?{t:now,x,y}:null;
      a.act(x,y);
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(event,end);
    window.addEventListener('resize',()=>{
      const old=this.preset();
      const atDefault=!a.following&&a.siteFocus<0&&this.zoom===old.zoom&&this.pitch===old.pitch&&
        this.yaw===old.yaw&&this.focus.distanceToSquared(old.target)<.01;
      this.stage.resize();a.marks.resize();
      if(atDefault||this.growing){
        const cut=a.cut;this.center(true);a.cut=cut;
      }else{this.zoom=clamp(this.zoom,this.minZoom,this.maxZoom);this.readout();this.stage.updateCamera();}
      a.dirty=true;
    });
  }
}
