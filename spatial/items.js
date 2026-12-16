import {T,V,X,Y,PI,TAU,abs,sqrt,min,max,floor,ceil,round,pow,sin,cos,clamp,hash,rng,n,tint,c,shade,up,
  group,put,mesh,matte,standard,unlit,Batch,release,shared} from './kit.js';
import {ground,groundAt} from './topography.js';
import {Parts,shadowMat,shadowPlane} from './ants.js';
import {ink,tile} from './figures.js';
const amber=0xfa9e1f;
const q=new T.Quaternion(),mat=new T.Matrix4(),sz=V(),p=V();
const stonePalette=[0x625a50,0x8e8576,0x777469,0x797264];
const goods={};
function ringShape(b,loops,colors,N,x=0,z=0) {
  const prev=[];
  for(let j=0;j<loops.length;j++){
    const points=[];
    const [w,y,d=w,dx=0,dz=0]=loops[j];
    for(let k=0;k<N;k++){
      const a=k*TAU/N;
      const scale=1+.075*n(1.7*cos(a),1.7*sin(a));
      const point=V(x+dx+cos(a)*w*scale,y,z+dz+sin(a)*d*scale);
      points.push(point);
    }
    if(j)for(let i=0;i<N;i++) {
      const k=(i+1)%N;
      b.quad(prev[i],points[i],points[k],prev[k],colors[j-1],colors[j],colors[j],colors[j-1]);
    }
    prev.splice(0,prev.length,...points);
  }
}
function leaf(b,x,y,z,r,tilt,angle,tone) {
  const tip=V(x+cos(angle)*r,y+tilt,z+sin(angle)*r),start=V(x,y,z);
  for(const side of [-1,1]){
    let last=start,mid=start;
    for(let j=1;j<=6;j++){
      const t=j/6,width=sin(t*PI)*r*.30*side;
      const a=start.clone().lerp(tip,t);
      a.y+=sin(t*PI)*r*.07;
      const end=a.clone().add(V(-sin(angle)*width,-abs(width)*.28,cos(angle)*width));
      b.quad(last,mid,a,end,j%2?tone:shade(tone,.91));
      last=end;mid=a;
    }
  }
}
function strawberry(){
  const b=new Batch(710);
  const levels=[[0,-2],[4,1],[8.8,7],[11.7,14],[11.4,18],[8.3,21],[4,21.6],[0,21.5]];
  ringShape(b,levels,[0x651f18,0x931f1b,0xb41e1b,0xba291b,0xcf3821,0xc4261b,0xbd482b,0x712617],16);
  for(let i=0;i<5;i++){
    const number=[8,11,14,14,11][i],height=[4.1,8.2,12.2,15.9,19.3][i],rad=[6.4,9.4,11.3,11.95,10.6][i];
    for(let j=0;j<number;j++){
      const t=TAU*(j+(i%2)*.5)/number;
      const w=rad*(1+.07*n(1.7*cos(t),1.7*sin(t)));
      b.stone(V(w*cos(t),height+.39*sin(j*34),w*sin(t)),.43,.94,.43,0xfab449,0,0,t);
    }
  }
  b.twig([V(0,19),V(.6,23),V(1.3,25,-2)],[1.63,1.2,.84],0x52632c);
  for(let j=0;j<7;j++)leaf(b,0,22,0,13,-3.1+3*sin(j*14),TAU*j/7,j%2?0x61832f:0x456725);
  const g=b.geometry();
  g.rotateZ(.74);g.translate(6,-.7,0);
  return g;
}
function drop(){
  const b=new Batch();
  leaf(b,-13,.55,4,33,1.2,-.23,0x5a742c);
  leaf(b,4,.58,2,24,2.3,2.36,0x6d862a);
  ringShape(b,[[0,1],[9.5,1.4],[11.8,4.5],[10,8.5],[5.8,12],[2.8,13.2],[0,13.7]],
    [0x6b3507,0xd5630d,0xf99707,0xffb115,0xffc328,0xf9c634,0xffdb58],18);
  b.stone(V(-9,3,8),4.1,3,3.5,amber,1);
  b.stone(V(9,2.7,7),2,2.4,2.1,amber,1);
  b.stone(V(-4.1,11.62,5.9),2.7,.9,1.6,0xffefb5,1,0,-.33,.59);
  return b.geometry();
}
function morsel(){
  const b=new Batch();
  ringShape(b,[[0,0],[15,.7,8,-1],[14.5,3.4,8.1],[13,6.5,7,1],[11,7.3,6.8,1.2],[10,9.4,6.2,1.7],[0,11,0,3]],
    [0xbc7952,0xd18860,0xefa878,0xe79573,0xffdaa2,0xe79a76,0xffc994],8);
  for(let i=0;i<4;i++)b.stone(V(-8+i*3.4,8.8+.38*i,1),.61,.92,4.65,0xffd4ac,0,.17,-.32);
  return b.geometry();
}
function boulder(){
  const b=new Batch(914);
  b.stone(V(0,4,0),18.5,15.1,16,0x7b786c,1,.23,.2,-5);
  b.stone(V(8,1,6),10,7,11,0x6e7065,0,.26,.65);
  for(let i=0;i<14;i++){
    const a=i*2.5;
    b.stone(V(cos(a)*17,.41,sin(a)*15),b.rng(1.6,4.1),b.rng(1,3.7),b.rng(1.7,5),b.rng.pick(stonePalette),0,.19,a);
  }
  return b.geometry();
}
function token(type,ghost=false){
  if(!goods[type])goods[type]=({berry:strawberry,honey:drop,protein:morsel,rock:boulder})[type]();
  const material=standard(0xffffff,{side:T.DoubleSide,vertexColors:true,
    roughness:type==='honey'?.26:.78,transparent:ghost,opacity:ghost?.54:1,depthWrite:!ghost});
  const m=new T.Mesh(goods[type],material);
  m.castShadow=!ghost;m.receiveShadow=true;
  m.userData.shared=true;
  return m;
}

function entrance(parent,open) {
  const dx=X(Eco.HOLE),b=new Batch(324),r=b.rng;
  let last;
  const loops=open?[[.1,.46,0x19120e],[9.4,.98,0x25190f],[10,5.5,0x543928],[13.3,6.8,0xba7f46],[19.5,5,0xb38856],[29,.6,0xa78050],[33,-1,0xa38050]]:
    [[.1,4.86,0xa0794a],[16.5,3.33,0xb18658],[23,.4,0xb28b59],[27,-1,0xb28b59]];
  let lastColor;
  for(const [rad,h,color]of loops){
    const rim=[];
    for(let j=0;j<48;j++){
      const a=TAU*j/48,k=1+.115*sin(a*4+.16)+.053*sin(a*7.1);
      const x=dx+rad*cos(a)*k,z=rad*sin(a)*k*.92;
      const p=groundAt(x,z,h+min(rad/13,1)*r(-.32,.7));rim.push(p);
    }
    if(last)for(let j=0;j<48;j++){
      const i=(j+1)%48;
      b.quad(last[j],rim[j],rim[i],last[i],lastColor,color,color,lastColor);
    }
    last=rim;lastColor=color;
  }
  for(let j=0;j<310;j++){
    const a=r(0,TAU),d=r(open?13:0,31),size=r(.42,1.93);
    const p=groundAt(dx+d*cos(a),d*sin(a)*.85,open?max(.2,6.2-.37*(d-13)):max(.2,5-d*.19));
    b.stone(p,size*1.3,size,size,r.pick([0xd19556,0x99623e,0xcc935b,0xb6793d,0xab713f]),0,.35,a);
  }
  return b.add(parent,matte(),true,true);
}
export class Contents {
  constructor(scene) {
    this.garden=group(scene,'surface objects');
    this.inside=group(scene,'nursery and stores');
    this.items=new Map();
    this.mound=new Parts(this.garden,new T.DodecahedronGeometry(1,0),standard(),168,true);
    this.nursery=new Parts(this.inside,tile(),ink,96,false);
    this.stock=new Parts(this.inside,tile(true),ink,48,false);
    this.shadows=new Parts(this.inside,shadowPlane,shadowMat,172,false);
    this.pointer=group(scene,'placement');
    this.ghosts={};
    const g=new T.RingGeometry(19.1,20.4,64).rotateX(-PI*.5);
    this.cursor=mesh(this.pointer,g,new T.MeshBasicMaterial({color:0xffe1a3,transparent:true,opacity:.86,
      side:T.DoubleSide,depthTest:false,depthWrite:false}),false,false);this.cursor.renderOrder=9;
    this.pointer.visible=false;
  }
  preview(point,valid=true) {
    this.pointer.visible=!!point;
    if(!point)return;
    const {x,z,type}=point;
    if(!this.ghosts[type])this.ghosts[type]=put(this.pointer,token(type,true));
    for(const [name,m]of Object.entries(this.ghosts))m.visible=type===name;
    this.cursor.material.color.setHex(valid?0xbef5c3:0xe08d72);
    this.pointer.position.copy(groundAt(X(x),z,.83));
  }
  sync(s,cut=180) {
    if(!this.hole||this.sealed!==s.nest.sealed){
      release(this.hole);this.sealed=s.nest.sealed;
      this.hole=entrance(this.garden,!this.sealed);
    }
    const grains=s.nest.grains??[];
    if(s!==this.pileSource||this.fresh!==grains.at(-1)){
      this.pileSource=s;this.fresh=grains.at(-1);
      const mound=this.mound;mound.idx=0;
      for(let i=0;i<grains.length;i++){
        const g=grains[i],x=X(g.x),z=g.z,r=1.16+.61*hash(g.tick*132+g.id);
        const y=ground(x,z)+Terrain.rimHeight(x,z);
        let lift=0;
        for(let j=0;j<i;j++)if((g.x-grains[j].x)**2+(z-grains[j].z)**2<6.4)lift+=.79;
        mat.compose(p.set(x,y+.63+lift,z),q.setFromAxisAngle(up,hash(g.tick)*TAU),sz.set(1.28*r,r,r));
        mound.push(mat,shade(g.clay?0xa75734:0xb97c48,.68+.58*hash(g.tick+g.id)));
      }
      mound.commit();
    }
    const active=new Set();
    for(const f of [...s.rocks,...s.food]){
      const type=f.type||'rock';
      active.add(f);
      let m=this.items.get(f);
      if(!m){
        m=put(this.garden,token(type));
        m.position.copy(groundAt(X(f.x),f.z));
        m.rotation.y=hash(f.id*77)*TAU;
        this.items.set(f,m);
      }
      m.visible=type==='rock'||f.amount>.01;
      if(f.type)m.scale.setScalar(.42+.69*pow(clamp(f.amount/f.capacity),.39));
    }
    for(const [f,m] of this.items)if(!active.has(f)){release(m);this.items.delete(f);}
    if(s!==this.model || this.tick!==s.tick || this.cut!==cut){
      this.cut=cut;
      this.model=s;this.tick=s.tick;
      this.roomObjects(s,cut);
    }
  }
  roomObjects(s,cut) {
    const {nursery,stock,shadows}=this;
    nursery.idx=stock.idx=shadows.idx=0;
    const rooms=s.nest.rooms;
    const bins=rooms.map(()=>[0,0,0]);
    for(const b of s.brood)if(!b.carrier)bins[b.node][b.stage]++;
    const storeCount=rooms.filter(r=>r.open&&r.type==='food').length;
    const up=V(0,1,0),plane=new T.Quaternion().setFromAxisAngle(V(1,0,0),-PI/2);
    function add(batch,r,xx,zz,w,h,d,a,color) {
      const x=X(r.x)+r.rx*xx,z=r.z+r.rz*zz;
      if(z>cut)return;
      const y=Y(r.y)-r.ry*.85*sqrt(max(.05,1-xx**2-zz**2))+h;
      q.setFromAxisAngle(up,a);
      mat.compose(p.set(x,y-.84*h,z),plane,sz.set(w*3.66,d*3.72,1));shadows.push(mat);
      mat.compose(p.set(x,y,z),q,sz.set(w,h,d));batch.push(mat,color);
    }
    for(let i=1;i<rooms.length;i++){
      const r=rooms[i];
      if(!r.open)continue;
      const queen=r.type==='queen',kids=bins[i];
      // A little cradle of pale tiles for each stage. Crowded rooms get
      // representative tiles only. The underlying brood is never sampled.
      for(let stage=0;stage<3;stage++){
        const limit=queen?4:6,count=min(limit,kids[stage]);
        const x0=queen?-.47:(stage-1)*.435;
        const z0=queen?.2+(stage-1)*.25:.18;
        const cols=queen?4:3;
        const space=min(queen?.12:.134,6/r.rx),scale=min(1,space*r.rx/5.9);
        for(let j=0;j<count;j++){
          const row=floor(j/cols),num=min(cols,count-row*cols);
          const xx=x0+(j%cols-(num-1)*.5)*space;
          const zz=z0+row*.218+.03*cos(j*7);
          const color=[0xfffdf0,0xffedc0,0xfbcc99][stage];
          add(nursery,r,xx,zz,[2,2.49,2.78][stage]*scale,1.5+.28*stage,1.78,
            .12*sin((j+stage)*21),color);
        }
      }
      if(r.type!=='food')continue;
      const sugar=s.sugar/storeCount,protein=s.protein/storeCount;
      for(let j=0;j<2;j++){
        const amount=j?protein:sugar;
        const count=clamp(ceil(amount/6),0,6);
        const step=min(.2,6.65/r.rx),w=step*r.rx*.42;
        for(let k=0;k<count;k++){
          const row=floor(k/3),col=k%3;
          const xx=(j?1:-1)*.345+(col-1)*step+.03*row;
          const zz=.35-.31*row+.03*cos(k);
          add(stock,r,xx,zz,w,w*.88,w,.07*sin(k*29),j?k%2?0xff8766:0xffa07d:k%2?0xffd158:0xffb737);
        }
      }
    }
    nursery.commit();stock.commit();shadows.commit();
  }
}
