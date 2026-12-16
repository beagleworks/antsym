// Local pose for a live, independently simulated ant. No rendered joint
// feeds back into contacts, navigation, feeding or excavated geometry.
import {T,V,PI,TAU,cos,sin,max,sqrt,clamp,smooth,hash,right} from './kit.js';
import {anatomy,chitin,SCAPE} from './anatomy.js';
import {ground,rimHeight} from './topography.js';

const body=new T.Matrix4(),head=new T.Matrix4(),m=new T.Matrix4();
const dir=V(),u=V(),rot=new T.Quaternion(),scale=V(),temp=V(),liftAxis=V();
const start=V(),end=V(),mid=V(),tip=V(),socket=V(),elbow=V();
const tint=new T.Color(),cropTint=new T.Color();
const adult=new T.Color(1,1,1),fresh=new T.Color(3.72,3.43,2.37);

// Put a +X oriented unit-length section between two points. Only the
// length changes. Section radius and joint orientation are independent.
function bone(batch,parent,a,b,thickness,col){
  dir.subVectors(b,a);
  const length=dir.length();
  if(length<.0001)return;
  rot.setFromUnitVectors(right,dir.multiplyScalar(1/length));
  m.compose(a,rot,scale.set(length,thickness,thickness)).premultiply(parent);
  batch.push(m,col);
}

// One foot cycle per travelled stride. During stance the tarsus moves back
// at walking speed. The three opposite feet swing while it bears weight.
// Relative lengths and the time spent in stance are visual approximations.
const limbs=[
  // coxa X, tarsal end X / distance from middle, femur / tibia, toe X / Z
  [ 1.30, 5.67,3.94,2.91,3.63, 1.17,.78],
  [  .14,-.41,5.61,3.01,3.76,-.29,1.24],
  [-1.02,-6.53,4.46,3.55,4.28,-1.48,.94]
];

function footHeight(p,x,z,open){
  if(!p.surface)return -2.88;
  // Sample the same terrain as the colony, including the soil rim. A
  // small reach bound avoids a snapped leg at the steep entrance lip.
  temp.set(x,-2.91,z).multiplyScalar(p.size).applyQuaternion(p.rot).add(p.center);
  const d=ground(temp.x,temp.z)+rimHeight(temp.x,temp.z,open)+.104-temp.y;
  return -2.91+clamp(d/(p.size*max(.55,p.normal.y)),-.86,.91);
}
function legs(mesh,p,queen,cycle,motion,heave,open){
  const thick=queen?1.20:1,s=queen?1.12:1;
  for(let i=0;i<3;i++){
    const [x,tx,tz,f,t,fx,fz]=limbs[i];
    const reach=f*s,shin=t*s;
    for(let sign=-1;sign<=1;sign+=2){
      const phi=(cycle+((i===1)===(sign>0)?.5:0))%1;
      const support=.565;
      const h=clamp((phi-support)/(1-support));
      const raised=sin(PI*h)**2;
      const swing=phi<support?.5-phi/support:smooth(0,1,h)-.5;
      const fore=tx*s+motion*(3.43*swing);
      const out=(tz*s+.21*raised*motion)*sign;
      const y=footHeight(p,fore,out,open)+raised*motion*.91;
      // Three fixed hip pairs. The knee is the upper, outward solution
      // of the two-sphere intersection, not a squash of the whole limb.
      start.set(queen?.14+(x-.14)*1.26:x,(queen?-1.02:-.72)+heave,(queen?1.51:.724)*sign);
      tip.set(fore,y,out);
      end.set(fore-fx*s,y+.32+.22*raised*motion,out-sign*fz*s);
      u.subVectors(end,start);
      const d=max(.001,u.length());u.multiplyScalar(1/d);
      const along=(reach*reach-shin*shin+d*d)/(2*d);
      const height=sqrt(max(0,reach*reach-along*along));
      liftAxis.set((1-i)*.51,1,sign*.38);
      liftAxis.addScaledVector(u,-u.dot(liftAxis)).normalize();
      mid.copy(start).addScaledVector(u,along).addScaledVector(liftAxis,height);
      bone(mesh.femur,body,start,mid,thick,tint);
      bone(mesh.tibia,body,mid,end,thick,tint);
      bone(mesh.foot,body,end,tip,thick,tint);
    }
  }
}

function antennae(mesh,a,p,t,attend,move){
  const inspect=attend||p.peer,period=t*(inspect?5.2:move?4.2:1.7)+a.id*1.83;
  for(let sign=-1;sign<=1;sign+=2){
    const wave=sin(period+sign*1.18);
    const aw=inspect?.11:move?.19:.105;
    const yaw=(p.peer?.92:1.18)+aw*wave+.07*sin(1.74*period+sign);
    const elev=.34+.145*cos(period*.83+.86*sign)+(inspect?-.12:0);
    socket.set(1.03,.815,.647*sign);
    elbow.set(cos(yaw)*cos(elev),sin(elev),sin(yaw)*cos(elev)*sign)
      .multiplyScalar(SCAPE).add(socket);
    // The second part turns forward from the scape. Bring the tips
    // inward in a meeting and lower them while sampling a food patch.
    const spread=(p.peer?-.55:attend?-.14:.074)+.29*sin(period*.91+sign*1.26);
    const down=(p.peer?-.265:attend?-.54:-.32)+.125*cos(period+sign);
    tip.set(cos(spread)*cos(down),sin(down),sign*sin(spread)*cos(down)).multiplyScalar(3.16).add(elbow);
    bone(mesh.scape,head,socket,elbow,1,tint);
    bone(mesh.flag,head,elbow,tip,1,tint);
  }
}

export class NaturalAnts {
  constructor(batch){
    const shell=chitin(),make=fine=>{
      const batches={};
      for(const [name,geometry] of Object.entries(anatomy(fine))){
        const n=['queen','royal'].includes(name)?1:['scape','flag'].includes(name)?192:
          ['foot','tibia','femur'].includes(name)?576:96;
        batches[name]=batch(geometry,shell,n);
      }
      return batches;
    };
    this.detail=make(true);this.simple=make(false);
    const matte=new T.MeshStandardMaterial({roughness:.86,emissive:0x1a0c04});
    this.load=batch(new T.DodecahedronGeometry(1,0),matte,32);
    this.brood=batch(new T.SphereGeometry(1,10,7),matte,16);
    this.batches=[...Object.values(this.detail),...Object.values(this.simple),this.load,this.brood];
  }
  render(a,p,t,detail,open){
    const queen=a.id===1,mesh=detail||queen?this.detail:this.simple;
    const n=hash(193*a.id);
    const cycle=(p.walk/(queen?7.42:6.07)+n)%1;
    const motion=p.motion;
    const feeding=a.action==='feed',dig=a.action==='dig',attend=dig||feeding||a.action==='nurse';
    const dip=dig?.41+.10*cos(t*12+a.id):feeding?.31:attend?.23:.0;
    const heave=(queen?-.08:-.268)+.069*motion*cos(TAU*2*cycle);
    const liquid=a.load&&a.load.type!=='protein';
    const volume=liquid?clamp(a.load.qty,0,1.15):0;
    tint.copy(adult).lerp(fresh,queen?0:1-smooth(0,1.42,a.age)).multiplyScalar(.91+n*.18);
    body.compose(p.center,p.rot,scale.setScalar(p.size));

    m.makeTranslation(0,heave,0).premultiply(body);
    (queen?mesh.queen:mesh.trunk).push(m,tint);

    const lift=queen?.0:.039*motion*sin(TAU*cycle);
    m.makeRotationZ(lift).scale(scale.set(1+.068*volume,1+.155*volume,1+.152*volume));
    m.setPosition(queen?-3.51:-2.58,heave-.174,0).premultiply(body);
    cropTint.copy(tint);
    if(liquid)cropTint.multiply(a.load.type==='berry'?fruitTint:nectarTint);
    (queen?mesh.royal:mesh.gaster).push(m,cropTint);

    const nod=-.083-dip+(motion?.023*sin(TAU*cycle):.013*cos(2*t+a.id));
    head.makeRotationY(.037*sin(t*3+n*9)*(attend?1:.39));
    head.multiply(m.makeRotationZ(nod));
    if(queen)head.scale(scale.setScalar(.947));
    head.setPosition(queen?4.51:4.012,heave+.038-.83*dip,0).premultiply(body);
    mesh.head.push(head,tint);
    antennae(mesh,a,p,t,attend,motion);
    legs(mesh,p,queen,cycle,motion,heave,open);

    if(a.parcel||a.soil||(a.load&&!liquid)){
      const size=a.parcel?1.08:a.soil?.93:1.02;
      m.makeRotationY(a.parcel?1.04:n*.94);
      m.scale(scale.set(a.parcel?1.744:size,size*.807,size));
      m.setPosition(2.62,-.57,0).premultiply(head);
      if(a.parcel)this.brood.push(m,0xf9e8c4);
      else this.load.push(m,a.soil?0xc6803f:0xe29b67);
    }
  }
}
// Subtle warm translucency of the extended abdomen. No external liquid
// object is put in the jaws. Exact cargo remains in the inspector.
const fruitTint=new T.Color(1.44,.82,.91),nectarTint=new T.Color(1.58,1.27,.84);
