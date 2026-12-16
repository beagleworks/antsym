import {T,V,X,Y,PI,TAU,abs,cos,sin,pow,exp,min,max,hypot,clamp,mix,hash,c,
  right,towards,canvas,group,put} from './kit.js';
import {rimHeight,ground} from './topography.js';
import {ink,antBody,feet,pointer,bellyBand,crumb} from './figures.js';
import {NaturalAnts} from './natural.js';

const colors={honey:0xffae1d,protein:0xff7755,berry:0xfd5477,soil:0xdf9450,larva:0xfff4cb};
const shoe=[0x68c5d9,0xffb39a,0x77d9b6];
const obj=new T.Matrix4(),part=new T.Matrix4();
const v=V(),dir=V(),q=new T.Quaternion(),sz=V();
const shadowPlane=new T.PlaneGeometry(1,1);
const shadowTex=()=>{
  const el=canvas(64),g=el.getContext('2d'),b=g.createRadialGradient(32,32,0,32,32,32);
  b.addColorStop(0,'rgba(95,53,29,.94)');b.addColorStop(.48,'rgba(95,53,29,.59)');b.addColorStop(1,'rgba(95,53,29,0)');
  g.fillStyle=b;g.fillRect(0,0,64,64);return new T.CanvasTexture(el);
};
const shadowMat=new T.MeshBasicMaterial({map:shadowTex(),transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide,toneMapped:false});

// All ants use the same small set of instanced meshes, including the queen.
// Each matrix is a single moving anatomical part in the individual's frame.
class Parts {
  constructor(parent,geometry,material,capacity,shadows=true) {
    this.parent=parent;this.geometry=geometry;this.material=material;this.shadows=shadows;
    this.allocate(capacity);
  }
  allocate(capacity){
    const m=new T.InstancedMesh(this.geometry,this.material,capacity);
    put(this.parent,m);m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow=this.shadows;
    m.receiveShadow=this.shadows;
    if(this.item){
      m.instanceMatrix.array.set(this.item.instanceMatrix.array);
      if(this.item.instanceColor){m.setColorAt(0,c(0));m.instanceColor.array.set(this.item.instanceColor.array);}
      this.item.removeFromParent();this.item.dispose();
    }
    this.capacity=capacity;this.item=m;
  }
  push(matrix,col){
    if(this.idx>=this.capacity)this.allocate(this.capacity*2);
    this.item.setMatrixAt(this.idx,matrix);
    if(col!=null)this.item.setColorAt(this.idx,c(col));
    this.idx++;
  }
  commit() {
    if(!this.idx&&!this.item.count)return;
    this.item.count=this.idx;
    this.item.instanceMatrix.needsUpdate=true;
    if(this.item.instanceColor)this.item.instanceColor.needsUpdate=true;
  }
}

// No x/y -> z projection. A pose is derived from two simulation samples.
export function pointFor(s,a,out=V(),blend=1,old){
  return out.set(X(old?mix(old.x,a.x,blend):a.x),Y(old?mix(old.y,a.y,blend):a.y),old?mix(old.z,a.z,blend):a.z);
}
export function isOutside(a){return a.mode==='field';}
export function adultSize(a){
  return (a.id===1?1.45:a.age<2?.87:1)*(.96+.09*hash(a.id*17));
}
function pose(){
  return {foot:V(),center:V(),anchor:V(),forward:V(1),normal:V(0,1),side:V(),last:V(),drift:V(),screen:V(),
    target:new T.Quaternion(),rot:new T.Quaternion(),pairs:[],surface:false,ready:false,walk:0};
}
// A small display-only correction prevents the magnified figures
// merging when several workers occupy the same hub. Use all three axes.
function spread(group){
  // A bounded change in magnification near physical neighbours. The
  // smoothstep is independent of the camera and of simulation time.
  for(let i=0;i<group.length;i++){
    const a=group[i];
    a.nearest=17;
    // The three passes can only move each figure by its own reach.
    // Build a conservative list once, preserving the original pair order.
    let count=0;
    for(let j=0;j<i;j++){
      const b=group[j],span=17.0001+a.reach+b.reach;
      if(abs(a.foot.x-b.foot.x)>span||abs(a.foot.z-b.foot.z)>span||
        (!a.surface&&abs(a.foot.y-b.foot.y)>span))continue;
      a.pairs[count++]=j;
      const d=a.foot.distanceToSquared(b.foot);
      if(d>=17*17)continue;
      const gap=Math.sqrt(d);
      a.nearest=min(a.nearest,gap);b.nearest=min(b.nearest,gap);
    }
    a.pairs.length=count;
  }
  for(const p of group)if(p.id!==1){
    const t=clamp((p.nearest-4)/13);
    p.size*=.75+.25*t*t*(3-2*t);
  }
  for(let k=0;k<3;k++){
    for(let i=1;i<group.length;i++){
      const a=group[i];
      for(let j=0;j<a.pairs.length;j++){
        const b=group[a.pairs[j]];
        const x=a.foot.x+a.drift.x-b.foot.x-b.drift.x;
        if(abs(x)>17)continue;
        const z=a.foot.z+a.drift.z-b.foot.z-b.drift.z;
        if(abs(z)>17)continue;
        const y=a.surface?0:a.foot.y+a.drift.y-b.foot.y-b.drift.y;
        if(abs(y)>17)continue;
        dir.set(x,y,z);
        let d=dir.length();
        if(d<.01){
          const u=TAU*hash(a.id*43+b.id*971);
          dir.set(cos(u),0,sin(u));d=.01;
        }else dir.multiplyScalar(1/d);
        const spacing=a.size*(3.33+3.85*dir.dot(a.forward)**2)+b.size*(3.33+3.85*dir.dot(b.forward)**2);
        if(d>spacing)continue;
        const offset=min(4,(spacing-d)*.64);
        a.drift.addScaledVector(dir,b.id===1?offset:offset*.5).clampLength(0,a.reach);
        if(b.id!==1)b.drift.addScaledVector(dir,-.5*offset).clampLength(0,b.reach);
      }
    }
  }
}
// Two ants can overlap in the picture even after 3D separation. For a
// congested underground chamber, use a little of the remaining room for
// magnification in the camera plane. Never move the queen or the selected
// worker, move agents on the ground, or change pose.foot or model data.
const rightOnScreen=V(),upOnScreen=V();
function uncrowd(visible,camera,track,arrows){
  rightOnScreen.setFromMatrixColumn(camera.matrixWorld,0);
  upOnScreen.setFromMatrixColumn(camera.matrixWorld,1);
  for(const p of visible){
    p.screen.copy(p.center).applyMatrix4(camera.matrixWorldInverse);
    p.sx=p.sy=0;
    p.limit=p.id===track||p.id===1?0:min(3.85,p.reach*.81);
    p.px=p.screen.x/p.screen.z;p.py=p.screen.y/p.screen.z;
    p.margin=p.limit/abs(p.screen.z);
    dir.set(1,0,0).applyQuaternion(p.rot);
    p.fx=dir.dot(rightOnScreen);p.fy=dir.dot(upOnScreen);
  }
  function shift(p,x,y){
    p.sx+=x;p.sy+=y;
    const d=p.sx*p.sx+p.sy*p.sy;
    if(d>p.limit*p.limit){
      const k=p.limit/Math.sqrt(d);
      p.sx*=k;p.sy*=k;
    }
  }
  function extent(p,x,y){
    return p.size*(arrows?5.42:3.56+3.72*(p.fx*x+p.fy*y)**2);
  }
  // Perspective changes the allowed displacement with depth. Bound it
  // in the same camera plane used below. Reuse the per-pose scratch lists.
  for(let i=1;i<visible.length;i++){
    const a=visible[i],u=a.screen;
    let count=0;
    for(let j=0;j<i;j++){
      const b=visible[j],v=b.screen;
      if(abs(u.z-v.z)>38||(!a.limit&&!b.limit))continue;
      const k=abs(u.z+v.z)*.5,span=18.0001+k*(a.margin+b.margin);
      if(abs(a.px-b.px)*k>span||abs(a.py-b.py)*k>span)continue;
      a.pairs[count++]=j;
    }
    a.pairs.length=count;
  }
  for(let pass=0;pass<3;pass++)for(let i=1;i<visible.length;i++){
    const a=visible[i],u=a.screen;
    for(let j=0;j<a.pairs.length;j++){
      const b=visible[a.pairs[j]],v=b.screen;
      const k=(u.z+v.z)*.5;
      const x=((u.x+a.sx)/u.z-(v.x+b.sx)/v.z)*k;
      if(abs(x)>18)continue;
      const y=((u.y+a.sy)/u.z-(v.y+b.sy)/v.z)*k;
      if(abs(y)>18)continue;
      const d=Math.sqrt(x*x+y*y+.05);
      const dx=x/d,dy=y/d,overlap=extent(a,dx,dy)+extent(b,dx,dy)-d;
      if(overlap<=0)continue;
      const move=overlap*.72;
      if(a.limit)shift(a,dx*move*(b.limit?.5:1),dy*move*(b.limit?.5:1));
      if(b.limit)shift(b,-dx*move*(a.limit?.5:1),-dy*move*(a.limit?.5:1));
    }
  }
  for(const p of visible)if(p.sx||p.sy){
    v.copy(p.drift).addScaledVector(rightOnScreen,p.sx).addScaledVector(upOnScreen,p.sy);
    p.center.copy(p.foot).add(v.clampLength(0,p.reach));
  }
}
export class Ants {
  constructor(parent){
    this.group=group(parent,'Lasius niger');
    const batch=(shape,n=96)=>new Parts(this.group,shape,ink,n,false);
    const types=['worker','queen','fresh'];
    this.bodies=types.map((kind,i)=>batch(antBody(kind),[96,1,16][i]));
    this.feet=[batch(feet(1)),batch(feet(-1))];
    this.arrows=types.map((kind,i)=>batch(pointer(kind),[96,1,16][i]));
    this.food=batch(crumb(),32);
    this.contacts=new Parts(this.group,shadowPlane,shadowMat,97,false);
    this.crops=batch(bellyBand(),32);
    this.batches=[...this.bodies,...this.arrows,...this.feet,this.food,this.contacts,this.crops];
    this.positions=new Map();this.all=[];this.matrix=new T.Matrix4();
    this.frustum=new T.Frustum();this.bounds=new T.Sphere();
  }
  update(s,t,dt,k=1,prev=[],view='nest',style='arrow',cut=180){
    if(s!==this.model){this.model=s;this.positions.clear();this.at=null;}
    const still=this.at===t;
    this.at=t;this.style=style;
    if(style==='real'&&!this.natural){
      this.natural=new NaturalAnts((geometry,material,n)=>new Parts(this.group,geometry,material,n,false));
      this.batches.push(...this.natural.batches);
    }
    for(const b of this.batches)b.idx=0;
    const all=this.all=s.queen.alive?[s.queen,...s.workers]:s.workers;
    const active=new Set(),buried=[],field=[];
    for(const a of all){
      let p=this.positions.get(a.id);
      if(!p)this.positions.set(a.id,p=pose());
      active.add(a.id);
      p.id=a.id;p.peer=a.socialUntil>s.tick?a.lastMeet:null;
      p.drift.set(0,0,0);
      const old=prev[a.id],isField=isOutside(a);
      p.reach=isField?3.3:a.edge>=0||a.mode==='burrow'?2.44:5.7;
      p.last.copy(p.foot);pointFor(s,a,p.foot,k,old);
      p.walk=old?mix(old.walk,a.walk,k):a.walk;p.size=adultSize(a);
      p.extent=style==='real'?11.3:8.7;
      p.motion=old?clamp(abs(a.walk-old.walk)*1.48):
        Number(isField&&a.action!=='feed'||a.mode==='travel'||a.mode==='burrow'&&a.action!=='dig');
      const u=p.foot,heading=p.forward;
      p.changed=isField!==p.surface;p.surface=isField;
      p.visible=isField||view!=='overhead'&&p.foot.z<=cut;
      if(isField){
        heading.set(cos(a.heading),0,sin(a.heading));
        field.push(p);
        const gy=(x,z)=>ground(x,z)+rimHeight(x,z);
        p.normal.set(gy(u.x-1.5,u.z)-gy(u.x+1.5,u.z),3,gy(u.x,u.z-1.5)-gy(u.x,u.z+1.5)).normalize();
      }else{
        const inMotion=a.action==='dig'||a.mode==='travel'||a.mode==='burrow';
        if(inMotion&&a.dx!=null){
          heading.set(a.dx,-a.dy,a.dz);
          if(heading.lengthSq()<.00001)heading.set(a.face,0,0);
          heading.normalize();
        }else{
          const angle=(hash(a.id*53)-.5)*1.48;
          heading.set(a.face*cos(angle),0,sin(angle));
        }
        buried.push(p);
      }
    }
    for(const id of this.positions.keys())if(!active.has(id))this.positions.delete(id);
    spread(buried);spread(field);
    for(const a of all){
      const p=this.positions.get(a.id),at=p.anchor.copy(p.foot).add(p.drift);
      if(p.surface){
        for(const f of s.food){
          if(f.amount<=0)continue;
          const x=at.x-X(f.x),z=at.z-f.z;
          if(abs(x)>20||abs(z)>20)continue;
          const distance=hypot(x,z),radius=(f.type==='berry'?10:11.2)*(.42+.69*pow(clamp(f.amount/f.capacity),.39))+4.5;
          if(distance<radius&&distance>.05){
            const d=min(5,radius-distance)/distance;at.x+=d*x;at.z+=d*z;
          }
        }
        at.y=ground(at.x,at.z)+.16+rimHeight(at.x,at.z,!s.nest.sealed);
      }
    }
    for(const a of all){
      const p=this.positions.get(a.id),peer=p.peer&&this.positions.get(p.peer);
      if(peer&&peer.surface===p.surface){
        dir.subVectors(peer.anchor,p.anchor);
        if(dir.lengthSq()>.01)p.forward.copy(dir).normalize();
      }
      if(!p.surface){
        // Parallel transport at steep inclines. On a level floor, return
        // naturally to the local up direction.
        if(abs(p.forward.y)<.78)p.normal.set(0,1,0);
        else if(!p.ready||p.changed)p.normal.set(0,0,1);
      }
      p.side.crossVectors(p.forward,p.normal);
      if(p.side.lengthSq()<.00001)p.side.crossVectors(p.forward,towards);
      if(p.side.lengthSq()<.00001)p.side.crossVectors(p.forward,right);
      p.side.normalize();
      if(!p.surface)p.normal.crossVectors(p.side,p.forward).normalize();
      v.crossVectors(p.normal,p.side).normalize();
      p.target.setFromRotationMatrix(this.matrix.makeBasis(v,p.normal,p.side));
      if(!p.ready||p.changed||dt>.18)p.rot.copy(p.target);
      else if(!still)p.rot.slerp(p.target,1-exp(-dt*16));
      p.ready=true;
      p.center.copy(p.anchor);
      if(p.surface)p.center.addScaledVector(p.normal,2.96*p.size);
    }
  }
  display(view,camera,track){
    if(this.style==='real')this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(view!=='overhead'){
      const visible=[];
      for(const p of this.positions.values())if(!p.surface&&p.visible)visible.push(p);
      uncrowd(visible,camera,track,this.style==='arrow');
    }
    for(const a of this.all){
      const p=this.positions.get(a.id);
      if(view==='overhead'&&!p.surface)p.visible=false;
      // Keep every ant in the simulation and the picking map. At high
      // zoom only assemble the moving joints if they could reach the
      // viewport. This envelope also covers the tips of extended feelers.
      p.drawn=this.group.visible&&p.visible&&(this.style!=='real'||
        this.frustum.intersectsSphere(this.bounds.set(p.center,14*p.size)));
      if(p.drawn)this.renderAnt(a,p,view,camera,track);
    }
    for(const b of this.batches)b.commit();
  }
  renderAnt(a,p,view,camera,track){
    if(this.style==='real'){
      const close=a.id===track||camera.position.distanceToSquared(p.center)<(1820*p.size)**2;
      this.natural.render(a,p,this.at,close,!this.model.nest.sealed);
      if(view!=='xray'){
        obj.compose(p.center,p.rot,sz.setScalar(p.size));
        part.makeRotationX(-PI*.5).scale(sz.set(a.id===1?24:19,a.id===1?10.2:7.9,1));
        part.setPosition(a.id===1?-1.5:-.47,p.surface?-2.80:-2.91,0).premultiply(obj);
        this.contacts.push(part);
      }
      return;
    }
    const arrow=this.style==='arrow',kind=a.id===1?1:a.age<.72?2:0;
    const liquid=a.load&&a.load.type!=='protein';
    if(arrow){
      // The paper glyph faces the viewer. Its tip points along the forward
      // vector in camera space, including on steep or receding tunnels.
      dir.set(1,0,0).applyQuaternion(p.rot).transformDirection(camera.matrixWorldInverse);
      if(dir.x*dir.x+dir.y*dir.y>.012)p.angle=Math.atan2(dir.y,dir.x);
      q.setFromAxisAngle(towards,p.angle||0).premultiply(camera.quaternion);
      obj.compose(p.center,q,sz.setScalar(p.size*.71));
      this.arrows[kind].push(obj);
    }else{
      obj.compose(p.center,p.rot,sz.setScalar(p.size));
      this.bodies[kind].push(obj);
      // Two groups of three tiny feet. Phase depends on distance walked,
      // so a resting worker and a paused simulation always stay still.
      const phase=p.walk*1.16+a.id*2.6;
      for(let i=0;i<2;i++){
        const sign=i?-1:1;
        part.makeTranslation(.36*sign*cos(phase),.28*max(0,sign*sin(phase)),0).premultiply(obj);
        this.feet[i].push(part,shoe[kind]);
      }
      if(view!=='xray'){
        part.makeRotationX(-PI*.5).scale(sz.set(17,8.6,1));
        part.setPosition(-.25,p.surface?-2.78:-3.05,.2).premultiply(obj);
        this.contacts.push(part);
      }
      if(liquid)this.crops.push(obj,colors[a.load.type]);
    }
    if((a.load&&(arrow||!liquid))||a.parcel||a.soil){
      const type=a.load?.type||(a.parcel?'larva':'soil');
      const size=(arrow?1.35:1.12)*pow(max(.38,a.load?.qty??1),.33);
      part.makeScale(size*(type==='larva'?1.3:1),size,size);
      part.setPosition(arrow?-5.6:7.65,.22,arrow?1.23:0).premultiply(obj);
      this.food.push(part,colors[type]);
    }
  }
}
export {Parts,shadowMat,shadowPlane};
