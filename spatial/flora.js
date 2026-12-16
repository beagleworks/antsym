import {T,V,PI,TAU,cos,sin,min,max,abs,sqrt,pow,clamp,smooth,mix,noise,n,fbm,rng,tint,c,shade,
  Batch,group,mesh,matte,unlit,up,right,put} from './kit.js';
import {front,back,L,ground,groundAt,verdure} from './topography.js';

const moss=[0x4c5922,0x677132,0x748334,0x898e36,0x465725,0x7f903e];
const foliage=[0x6f8a39,0x4c742d,0x62872b,0x5b7d2a,0x35632b,0x90a53b,0x697f39];
const litter=[0xaf622c,0xba6e28,0x96552c,0x754c29,0xc69a42,0x9b5225];
const rock=[0x72695d,0x747062,0x535c55,0x615b54,0x887959,0x70634d,0x787571];
const oat=[0xbf9e47,0xe7c669,0xd5ae50,0xb98839];
const dir=a=>V(cos(a),0,sin(a));
const term=(p,v,t=1)=>p.clone().addScaledVector(v,t);

function cushion(b,p,size,loose=false){
  const r=b.rng;
  for(let j=0;j<(loose?6:12);j++){
    const k=r(0,TAU),t=r(.17,1),h=size*r(.29,.63);
    const q=V(p.x+cos(k)*t*size,p.y+h*.20,p.z+sin(k)*t*size*.82);
    b.stone(q,h,h*.71,h*.81,r.pick(moss),0,.31,k);
  }
}
// The two halves of a folded blade have independent normals. The midrib
// follows the center line even when its tip droops.
function blade(b,p,vec,w,lift,color,rot=0,steps=4,shape=.81,rib=false){
  const right=V(-vec.z,0,vec.x).normalize().applyAxisAngle(vec.clone().normalize(),rot);
  const low=shade(color,.60),high=shade(color,1.16);
  let prev,left,lastR,prevColor;
  const spine=[];
  for(let j=0;j<=steps;j++){
    const t=j/steps;
    const q=term(p,vec,t);q.y+=lift*4*t*(1-t);
    const width=w*pow(max(0,sin(t*PI)),shape)*(1.08-t*.25);
    const l=term(q,right,-width),rr=term(q,right,width);
    l.y+=w*.12*sin(t*PI);rr.y+=w*.36*sin(t*PI);
    const col=tint(low,high,t);
    if(j){
      b.quad(prev,q,l,left,prevColor,col,col,prevColor);
      b.quad(prev,lastR,rr,q,prevColor,prevColor,col,col);
    }
    prevColor=col;prev=q;left=l;lastR=rr;
    if(rib)spine.push(q.clone().addScaledVector(up,.17));
  }
  if(rib)b.twig(spine,.23,shade(color,1.37),3,.13,false);
}
function tuft(b,p,h,count,dry=false){
  const r=b.rng;
  for(let i=0;i<count;i++){
    const a=r(0,TAU),vx=cos(a),vz=sin(a);
    const k=r(.24,1),t=h*r(.55,1.21),w=clamp(h*r(.028,.074),.26,1.45);
    const o=V(p.x+vx*k*h*.11,p.y-1,p.z+vz*k*h*.11);
    const mid=V(p.x+vx*k*t*.36,p.y+t*(.75-k*.23),p.z+vz*k*t*.36);
    const end=V(p.x+vx*k*t*.85,p.y+t*(1.23-k*.85),p.z+vz*k*t*.85);
    const col=r.pick(dry?oat:foliage);
    const side=dir(a+1.57+r(-.73,.73));
    const left=term(mid,side,-w*.69),right=term(mid,side,w*.69);
    const bottom=shade(col,.34),tip=shade(col,1.46);
    b.quad(term(o,side,-w),term(o,side,w),right,left,bottom,bottom,col,col);
    b.tri(left,right,end,col,col,tip);
  }
}
function fern(b,x,z,size,count,turn=0,baseColor=0x547b31){
  const r=b.rng,center=groundAt(x,z,.75);
  for(let i=0;i<count;i++){
    const len=size*r(.65,1.13);
    const a=i*2.39996+turn+r(-.15,.15),d=dir(a),e=dir(a+PI*.5);
    const slope=r(.09,.70), sideLean=r(-.32,.32),col=shade(baseColor,r(.82,1.24));
    const path=t=>term(term(center,d,len*t*(1-.25*slope)),e,sideLean*len*t*t)
      .addScaledVector(up,len*(.19+.13*slope)*sin(t*PI)+slope*t*len);
    const joints=[],radii=[];
    for(let j=0;j<=12;j++){joints.push(path(j/12));radii.push(mix(1,.13,j/12)*size/63);}
    b.twig(joints,radii,tint(col,0xc9b858,.32),4,.08);
    for(let j=0;j<12;j++)for(const sign of [-1,1]){
      const t=.19+.062*j+(sign===1?.024:0);
      const p=path(t);
      const span=len*(.044+.124*pow(sin(PI*pow(t,.73)),1.53))*r(.91,1.05);
      const v=e.clone().multiplyScalar(sign*span).addScaledVector(d,span*(.42+.62*t));
      v.y=span*(.07+sign*sideLean+.25*slope);
      const color=tint(col,0xa9ba48,.05+.32*t);
      blade(b,p,v,span*.196,span*.17,color,r(-.37,.32),3,.73);
    }
    blade(b,path(.915),d.clone().multiplyScalar(len*.145).addScaledVector(up,(slope-.65)*len*.12),
      len*.019,len*.013,0x90a938,3);
  }
}
function broadPlant(b,x,z,sz,leafCount,tone){
  const r=b.rng,root=groundAt(x,z,-1);
  for(let i=0;i<leafCount;i++){
    const a=r(0,TAU),span=sz*r(.52,1.07),v=dir(a).multiplyScalar(span);
    v.y=sz*r(.2,1.09);
    const color=shade(tone,r(.72,1.06));
    blade(b,root,v,sz*r(.13,.205),sz*.34,color,r(-.65,.65),6,.72,true);
  }
}
function grassSeeds(b,x,z,sz,count){
  const r=b.rng;
  for(let i=0;i<count;i++){
    const h=sz*r(.58,1.11),a=r(0,TAU);
    const root=groundAt(x+r(-7,7),z+r(-5,5),-1);
    const offset=dir(a).multiplyScalar(r(.13,.59)*h);
    const tip=term(root,offset).addScaledVector(up,h);
    const mid=term(root,offset,.37).addScaledVector(up,h*.58);
    const direction=tip.clone().sub(mid).normalize();
    const seed=term(tip,direction,h*.25);
    b.twig([root,mid,tip,seed],[.54,.46,.35,.19],0x929044,4);
    for(let j=0;j<8;j++){
      const base=term(tip,direction,j*h*.029);
      const v=dir(a+j*2.4).multiplyScalar(h*.044).addScaledVector(direction,h*.09);
      blade(b,base,v,h*.024,h*.004,r.pick(oat),r(-.71,.71),3);
    }
  }
}
function inflorescence(b,x,z,h,amount,pale){
  const r=b.rng;
  for(let i=0;i<amount;i++){
    const root=groundAt(x+r(-13,13),z+r(-8,8),-.35);
    const v=dir(r(0,TAU)).multiplyScalar(r(6,16));v.y=r(.50,1.06)*h;
    const tip=term(root,v),middle=term(root,v,.57);
    middle.x+=r(-3,3);
    b.twig([root,middle,tip],[.58,.46,.38],0x5b7627,4);
    blade(b,term(root,v,.31),V(r(-10,10),5,6),2,.8,0x81a831,0,3);
    if(pale) {
      const size=r(2.7,4.6);
      const slope=r(-1,.1);
      for(let j=0;j<7;j++){
        const angle=j*TAU/7;
        const v=V(cos(angle)*size,.7+slope*size*sin(angle),size*sin(angle));
        blade(b,tip,v,size*.32,.21,r.pick([0xf6e6bb,0xfffae7,0xfff7ce]),0,3,.44);
      }
      b.stone(term(tip,up,.5),size*.36,size*.35,size*.36,0xe8a42e);
    } else {
      for(let j=0;j<6;j++){
        const p=term(tip,dir(j*2.4),r(.12,3.25));
        p.y+=r(-1,2);
        b.stone(p,1.61,1.77,1.46,r.pick([0xd9992c,0xc78315,0xffc553]),0);
      }
    }
  }
}
function mushroom(b,x,z,h,k){
  const r=b.rng,p=groundAt(x,z,-1),w=h*r(.34,.53),tx=h*r(-.2,.2);
  const mid=p.clone().add(V(tx,0,.5)).addScaledVector(up,h);
  b.twig([p,term(p,up,h*.45),mid],[h*.105,h*.075,h*.063],0xe6d4ac,7);
  const cap=mid.clone().addScaledVector(up,w*.61);
  let last;
  const tinting=r.pick([0xc18a57,0xbb6630,0xdd9146,0xce7536,0xcb7f48]);
  for(const [rad,y] of [[.04,.61],[.35,.54],[.75,.33],[.97,.11],[1,0],[.94,-.07],[.20,-.06]]){
    const loop=[];
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      loop.push(mid.clone().add(V(cos(a)*rad,y+.113*k*cos(a)*rad+.06*n(cos(a),sin(a))*rad,sin(a)*rad).multiplyScalar(w)));
    }
    if(last)for(let j=0;j<12;j++){
      const color=y<0?0xefcb8f:tint(tinting,0xffdc91,y*.38);
      b.quad(loop[j],last[j],last[(j+1)%12],loop[(j+1)%12],color);
    }
    last=loop;
  }
}
function log(b,x,z,sz,theta){
  const r=b.rng,d=dir(theta),a=groundAt(x,z,6),w=sz*.152;
  const t=term(a,d,sz);t.y=ground(t.x,t.z)+w*.58;
  const d2=t.clone().sub(a).normalize();
  const orth=V().crossVectors(d2,up).normalize();
  const points=[a,a.clone().lerp(t,.47).addScaledVector(up,w*.19),t];
  b.twig(points,[w,w*.93,w*.91],0x5e3925,14,.26);
  for(let i=0;i<24;i++) {
    const u=i*TAU/24,move=up.clone().multiplyScalar(sin(u)).addScaledVector(orth,cos(u));
    const path=points.map((p,i)=>term(p,move,w*[1,.93,.91][i]));
    if(i%3===0)path[2].addScaledVector(d2,r(0,5));
    b.twig(path,[w*.13,w*.15,w*.11],r.pick([0x523326,0x784025,0x855136,0x66351d]),5);
  }
  for(let j=0;j<5;j++){
    const origin=term(t,d2,.6+j*.27);
    b.twig([origin,term(origin,d2,.32)],w*[.84,.78,.62,.58,.23][j],[0xd3a367,0xb57941,0x8c552b,0xc99052,0x92552c][j],13);
  }
  const stub=term(points[1],up,w*.68);
  b.twig([stub,stub.clone().add(V(6,11,2)),stub.clone().add(V(10,15,8))],[5.5,4,2.2],0x6b4125,7);
  for(let j=0;j<12;j++) {
    const u=r(.03,.82),p=a.clone().lerp(t,u);
    p.y+=w; p.z+=r(-5,5);
    cushion(b,p,r(3.2,7.1),true);
  }
}
export class Flora {
  constructor(parent){
    this.group=group(parent,'sorrel, fern and forest litter');
    this.hardscape();
    this.understory();
  }
  hardscape(){
    const b=new Batch(19754),r=b.rng;
    // Moss cushions at the torn edge leave a clear foraging strip.
    for(let i=0;i<880;i++){
      const x=r(-L+7,L-7),side=r.sign();
      const z=side===1?front(x,0)-r(3,14):back(x,0)+r(6,34);
      if(z>0&&abs(x+8)<20) continue;
      const radius=r(3.2,10.2)*smooth(72,97,abs(z));
      if(radius<1.2)continue;
      const p=groundAt(x,z,-.4);
      b.stone(p,radius*1.38,radius*r(.3,.82),radius,r.pick(moss),0,.23,r(-1,1));
      if(i%6===0)cushion(b,p,radius,true);
    }
    for(const [x,z,w,h,d] of [
      [-342,-93,31,22,30],[-304,-112,37,34,26],[-277,-91,22,18,15],[-333,74,25,16,18],
      [-78,-104,38,23,26],[-47,-103,20,14,19],[116,-116,35,25,27],
      [257,-103,40,38,25],[292,-99,28,24,19],[338,-114,38,28,24],[358,25,19,23,16],[228,91,18,10,11],
    ]){
      const p=groundAt(x,z,1);
      b.stone(p,w,h,d,r.pick(rock),1,.25,r(-.45,.45),r(-6,6));
      for(let j=0;j<5;j++){
        const q=term(p,dir(r(0,TAU)),w*r(.17,.72));
        q.y+=h*(1-smooth(0,w*1.22,hypot2(q,p))*.5)-2;
        cushion(b,q,w*r(.25,.42),true);
      }
    }
    log(b,-235,-105,117,.12);
    for(let i=0;i<360;i++){
      const x=r(-373,373),z=r(-122,front(x,0)-6);
      const grass=verdure(x,z);
      let radius=r(.68,3.25)+grass*r(1,8);
      if(z>0&&abs(x+8)<30)radius*=.37;
      b.stone(groundAt(x,z,.05),radius,radius*r(.25,.67),radius*.69,r.pick(rock),0,.32,r(0,TAU));
    }
    for(let i=0;i<1650;i++){
      const x=r(-374,374),z=r(-105,front(x,0)-3);
      if(abs(x+8)<16&&abs(z)<17)continue;
      const w=r(.28,1.56);
      b.stone(groundAt(x,z,.12),w,w*r(.16,.53),w*r(.43,1.21),r.pick([0xd3af7e,0x896837,0x83664a,0xb17848,0xe6c690,0xe1bc6d]),0,.1,r(0,TAU));
    }
    for(let i=0;i<47;i++){
      const x=r(-346,355),z=r(-88,78);
      if(abs(x)<28 || i%3 && abs(z)<56)continue;
      const v=dir(r(0,TAU)).multiplyScalar(r(9,28));v.y=r(-.46,1.8);
      blade(b,groundAt(x,z,.72),v,v.length()*.23,r(.3,2.1),r.pick(litter),.0,7,.85,true);
    }
    for(let i=0;i<15;i++){
      const x=r(-339,329),z=r.sign()*r(44,84);
      const d=dir(r(0,TAU)).multiplyScalar(r(16,37));
      const stem=[0,.4,.75,1].map(t=>groundAt(x+d.x*t,z+d.z*t+r(-1,1),1));
      b.twig(stem,[1.35,1.13,.95,.55],r.pick([0x87643f,0x604326,0x5e4029]),5);
    }
    b.add(this.group);
  }
  understory(){
    const b=new Batch(1684),r=b.rng;
    for(let i=0;i<1380;i++){
      const x=r(-L+8,L-8),frontSide=i%2===0,z=frontSide?front(x,0)-r(1.1,20):r(back(x,0)+4,-74);
      const t=1+.43*n(x*.062,z*.029);
      if(frontSide && abs(x+8)<16)continue;
      tuft(b,groundAt(x,z,.39),r(5,frontSide?13:32)*t,5,r()<.076);
    }
    for(let i=0;i<75;i++){
      const x=r(-362,363),z=r.pick([1,-1]);
      const at=z>0?min(85,front(x,0)-8):r(-100,-62);
      if(z>0 && abs(x+8)<38)continue;
      broadPlant(b,x,at,r(7,z>0?15:33),r(4,8),r.pick(foliage));
    }
    for(let i=0;i<56;i++){
      const x=r.sign()*r(356,372),z=r(-95,88);
      tuft(b,groundAt(x,z),r(8,18),8);
    }
    fern(b,-314,-94,86,11,0,0x487631);
    fern(b,-208,-121,63,8,.84,0x739536);
    fern(b,-137,-90,46,6,1.61,0x517c25);
    fern(b,-8,-111,60,7,.76,0x57762b);
    fern(b,125,-108,46,6,2,0x709432);
    fern(b,267,-116,87,10,.82,0x487029);
    fern(b,348,-85,50,6,2.1,0x668a2d);
    fern(b,-341,80,34,6,.46,0x739638);
    fern(b,317,94,37,6,1.1,0x476b2b);
    broadPlant(b,-326,-61,56,11,0x49712c);
    broadPlant(b,204,-94,49,11,0x416328);
    broadPlant(b,334,-69,43,10,0x799134);
    for(const [x,z,h,num] of [[-270,-85,45,5],[-194,-93,42,6],[42,-110,68,7],[172,-99,48,6],[323,-104,65,5]]){
      grassSeeds(b,x,z,h,num);
    }
    for(const [x,z,h,a,light]of [[-298,-82,54,8,1],[-239,-81,44,11,0],[-217,-68,33,8,1],[-45,-124,57,6,1],
      [59,-114,43,7,0],[134,-75,43,9,1],[205,-92,49,8,0],[319,-89,56,9,1],[-306,82,20,4,1],[115,94,16,3,0]]){
      inflorescence(b,x,z,h,a,light);
    }
    for(const [x,z,h]of [[-266,-62,28],[-251,-58,18],[-274,-49,13],[181,-70,37],[198,-63,26],[171,-59,17],[194,-50,11],[-79,85,14],[-68,89,9]]){
      mushroom(b,x,z,h,r.sign());
    }
    const plants=this.plants=b.add(this.group);
    const time=this.time={value:0};
    plants.material.onBeforeCompile=shader=>{
      shader.uniforms.windTime=time;
      shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n float lean=max(0.0,position.y-11.0); transformed.x+=0.00066*lean*lean*(sin(windTime*1.08+position.x*.042)+.46*sin(windTime*1.79+position.z*.062));');
    };
  }
}
function hypot2(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
