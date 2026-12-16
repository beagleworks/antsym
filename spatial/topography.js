// The entire block is the soil surround. The internal window and the CT
// view both come from the same three-dimensional swept volume.
import {T,V,X,Y,PI,TAU,cos,sin,min,max,abs,sqrt,pow,clamp,smooth,mix,noise,n,fbm,rng,tint,c,shade,
  Batch,group,mesh,matte,unlit,gridIndices,indexed,grain,release,floor,hypot} from './kit.js';
export const L=378,BASE=263;
const frontProfile=(x,h)=>107+14*sin(.016*x+.009*h)+7*cos(.031*x-.012*h)+3.7*sin(.04*h+.01*x)-10*smooth(340,L,abs(x));
export const front=(x,h)=>frontProfile(x,h)+2.8*n(x*.042,h*.061)+1.2*n(x*.147,h*.16);
export const back=(x,h)=>-139+10*cos(x*.019+h*.009)+8*n(x*.016,h*.02)+6*smooth(340,L,abs(x));
export const width=(x,h)=>x+Math.sign(x)*smooth(350,L,abs(x))*(-18*smooth(202,BASE,h)+6*n(.047*h,x*.2)+2*n(.15*h,x));
export const {ground,rimHeight}=Terrain;
export const groundAt=(x,z,h=0)=>V(x,ground(x,z)+h,z);
const low=(x,z)=>-BASE-5*n(x*.01,z*.022)+6.5*n(x*.027,z*.047)+2.7*n(x*.086,z*.068);
const edgeX=(x,h)=>width(x,h);
const edgeZ=(x,h,frontSide)=> (frontSide ? front(x,h):back(x,h)) + (frontSide?-1:1)*10*smooth(244,BASE,h);
const edgeY=(x,h,z)=>-h + ground(x,z)*smooth(34,0,h) + (low(x,z)+BASE)*smooth(238,BASE,h);
export const verdure=(x,z)=>clamp(smooth(59,105,abs(z)+17*n(x*.031,z*.035))+.78*smooth(340,379,abs(x)+7*n(z*.084,1)));
export const soilColor=(x,h,side=0)=>{
  let d=h+12*fbm(x*.008+10,2+h*.003)+3.1*n(x*.051,h*.042)+n(.114*x,.19*h)*1.4;
  let color=tint(0x52372c,0x896047,smooth(12,60,d));
  color.lerp(c(0x72503e),smooth(67,99,d)).lerp(c(0x986347),smooth(102,139,d));
  color.lerp(c(0x6e4738),smooth(129,180,d)).lerp(c(0x513931),smooth(172,239,d));
  const layers=1+.09*sin(.155*d)+.045*sin(.39*d)+.045*sin(.7*d);
  return color.multiplyScalar(layers*(.98+.38*fbm(.019*x,.044*h)+.13*n(x*.123,h*.126)+.07*n(x*.32,h*.31))*(.92-.27*smooth(203,268,h)-side*.12));
};
function topSurface(parent,map) {
  const nx=276,ny=84,points=[],colors=[],uvs=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
    let x=i/nx*L*2-L;
    let z=mix(back(x,0),front(x,0),j/ny);
    let px=edgeX(x,0);
    if(i*j && i<nx && j<ny){px+=n(x,z)*.9;z+=n(z,x-13)*.9;}
    const y=ground(x,z);
    points.push(px,y,z);
    const grass=verdure(x,z);
    const mask=smooth(-.5,.55,fbm(x*.028,z*.031));
    const tone=tint(0xa4865f,0xdec493,mask).lerp(c(0x7c693d),smooth(.02,.48,grass));
    tone.lerp(tint(0x4e5e30,0x89934a,mask),smooth(.16,.95,grass));
    const dapples=.95+.14*fbm(x*.031-7,z*.022)+.06*n(x*.16,z*.23);
    tone.multiplyScalar(dapples*(.84+.16*mask));
    colors.push(tone.r,tone.g,tone.b);uvs.push(x/165,z/165);
  }
  const land=mesh(parent,indexed(points,colors,gridIndices(nx,ny,true),uvs),matte({map}),false,true);
  land.name='forest floor';
  return land;
}
// Three closed outer walls and the underside, shared with the upper lip of
// the soil. The front wall is a separate, continuously excavated surface.
function sides(parent,map) {
  const strips=[],nx=126,nh=54;
  for(let wall=0;wall<4;wall++) {
    const pos=[],cols=[],uvs=[],sx=wall===0||wall===3?nx:40,sy=wall===3?40:nh;
    for(let j=0;j<=sy;j++)for(let i=0;i<=sx;i++){
      const h=wall===3?BASE:j/sy*BASE;
      const x=wall===0||wall===3?mix(-L,L,i/sx):wall===1?-L:L;
      const z=mix(edgeZ(x,h,false),edgeZ(x,h,true),wall===3?j/sy:wall===0?0:i/sx);
      const factor=wall===0?1:.8;
      let xx=edgeX(x,h);
      if(wall===1||wall===2)xx+=4.5*n(z*.052,h*.046)*sin(PI*i/sx)*sin(PI*j/sy);
      const y=edgeY(x,h,z);
      pos.push(xx,y,z);
      const tone=soilColor((wall===0?xx:z)+wall*150,h,wall===3?1:.8).multiplyScalar(factor);
      cols.push(tone.r,tone.g,tone.b);
      uvs.push((xx+.57*z)/141,(y+.41*z)/141);
    }
    const g=indexed(pos,cols,gridIndices(sx,sy,wall===1),uvs);
    strips.push(mesh(parent,g,matte({map}),true,true));
  }
  return strips;
}
const spanX=322,spanY=116,N=(spanX+1)*(spanY+1);
export class Land {
  constructor(parent,hull){
    this.group=group(parent,'surface and cut earth');
    this.map=grain();
    this.surface=topSurface(this.group,this.map);
    this.walls=group(hull,'surrounding earth');
    sides(this.walls,this.map);
    this.buildSection();
    this.textureRim();
    this.features();
  }
  textureRim() {
    // Lichen, grit and aggregate around the exterior of the block.
    const batch=new Batch(429),r=batch.rng;
    for(let i=0;i<1700;i++){
      const s=r.sign(),h=r(2,261),z=r(back(s*L,h)+4,front(s*L,h)-4);
      const x=edgeX(s*L,h),size=r(.5,5);
      batch.stone(V(x,-h,z),.55*size,.76*size,size,shade(soilColor(z,h,1),r(.35,1.45)),0,.26,r(-.5,.5));
    }
    for(let i=0;i<1150;i++){
      const x=r(-L+2,L-2),h=r(0,1)<.6?r(242,262):r(2,16);
      if(abs(x+8)<19 && h<20)continue;
      const z=edgeZ(x,h,true),y=edgeY(x,h,z);
      const s=r(.5,3.4);
      batch.stone(V(x,y,z-.5),s,s*r(.43,1.1),s*.61,shade(soilColor(x,h),r(.38,1.26)),0,.28,r(-.5,.5));
    }
    batch.add(this.walls);
    this.soilProfiles();
  }
  soilProfiles(){
    const b=new Batch(52487),r=b.rng;
    const roll=(i,f,h)=>{
      if(!i){
        const z=edgeZ(f,h,false);
        return V(edgeX(f,h),edgeY(f,h,z),z-.6);
      }
      const side=i===1?-1:1,xx=side*L;
      const u=(f-edgeZ(xx,h,false))/(edgeZ(xx,h,true)-edgeZ(xx,h,false));
      const x=edgeX(xx,h)+4.5*n(f*.052,h*.046)*sin(u*PI)*sin(h*PI/BASE);
      return V(x+.3*side,edgeY(xx,h,f),f);
    };
    // Weathering, inclusions, and branching roots continue around the far side.
    for(let i=0;i<3;i++){
      const lo=i?-107:-368,hi=i?69:368;
      if(!i)for(let j=0;j<1570;j++){
        const u=r(lo,hi),h=r(2,260);
        const v=roll(i,u,h),size=r(.38,2.4)+7.6*pow(r(),9);
        const tone=shade(r.pick([0x624937,0x473122,0x76533e,0xb69065,0x4f3a2e]),.4+.65*r());
        v.z+=size*.22;
        b.stone(v,size,size*r(.41,1.03),size*.53,tone,size>6?1:0,.29,r(-.8,.8));
      }
      const tendril=(f,h,angle,len,w,depth,tone)=>{
        const pts=[],rs=[];
        for(let j=0;j<len;j+=3.7){
          if(f<lo||f>hi||h>=244)break;
          pts.push(roll(i,f,h));rs.push(mix(w,.18,j/len));
          if(depth&&j>7&&r()<.16)tendril(f,h,angle+r.sign()*r(.41,.97),len*r(.28,.55),w*.54,depth-1,tone);
          angle=clamp(angle+r(-.4,.4),-1.3,1.3);
          f+=3.7*sin(angle);h+=3.7*cos(angle);
        }
        if(pts.length>1)b.twig(pts,rs,tone,4);
      };
      for(let j=0;j<(i?18:56);j++){
        tendril(r(lo,hi),1,r(-.85,.85),r(21,119),r(.69,2.25),2,r.pick([0x5f402d,0x9b6e46,0xaa8359,0x785031]));
      }
    }
    const roots=b.add(this.walls,matte(),false,true);
    roots.name='exposed root systems';
  }
  buildSection(){
    const pos=new Float32Array(N*3),rgb=new Float32Array(N*3),uv=new Float32Array(N*2);

    for(let j=0;j<=spanY;j++)for(let i=0;i<=spanX;i++){
      const k=i+j*(spanX+1);
      let x=mix(-L,L,i/spanX),h=BASE*j/spanY;
      if(i>0&&i<spanX&&j>0&&j<spanY){x+=n(i+99,j)*.18;h+=n(j,i+31)*.16;}
      const z=edgeZ(x,h,true),y=edgeY(x,h,z);
      pos.set([edgeX(x,h),y,z],3*k);
      const color=soilColor(x,h).multiplyScalar(.88+.25*fbm(.14*x,.19*h));
      rgb.set([color.r,color.g,color.b],k*3);
      uv.set([x/154,y/154],k*2);

    }
    this.baseRGB=rgb.slice();
    this.geo=indexed(pos,rgb,gridIndices(spanX,spanY,true),uv);
    this.section=mesh(this.walls,this.geo,unlit({map:this.map}),false,false);
    this.section.frustumCulled=false;
  }
  update(nest,soil) {
    this.nest=nest;this.version=nest.revision;
    if(this.soil===soil)return;
    this.soil=soil;
    const col=this.geo.attributes.color,clay=soil==='clay';
    for(let i=0;i<N;i++){
      const j=3*i;
      col.setXYZ(i,this.baseRGB[j]*(clay?1.04:1),
        this.baseRGB[j+1]*(clay?.74:1),this.baseRGB[j+2]*(clay?.86:1));
    }
    col.needsUpdate=true;
  }
  features(){
    release(this.bits);
    const b=new Batch(5634),r=b.rng;
    const stones=[0x665447,0x644535,0x9f7859,0x45332c,0x675548,0xa77951,0x9f7453];
    for(let i=0;i<1860;i++){
      const x=r(-L+7,L-7),h=r(11,BASE-10);
      const size=.36+pow(r(),6)*r(3.1,10.4);
      const z=front(x,h)-size*.21;
      const tone=shade(r.pick(stones),(.67+r()*.46)*(1-.47*smooth(158,264,h)));
      const spin=r(-.45,.45);
      b.stone(V(x,-h,z),size,size*r(.43,.92),size*.5,tone,size>4?1:0,.3,spin,spin*.75*size);
    }
    // Rootlets in the external layer of the soil block.
    const roots=(x,h,drift,len,w,level,tone)=>{
      const nodes=[],radii=[];
      let u=drift;
      for(let j=0;j<=len;j+=3){
        if(h>252 || abs(x)>365)break;
        nodes.push(V(x,-h,front(x,h)+.16));
        radii.push(mix(w,.1,j/len));
        if(j>2 && level && r()<.14)roots(x,h,u+r.sign()*r(.44,1.4),len*.48,w*.43,level-1,tone);
        u=clamp(u+r(-.39,.39),-1.3,1.3);
        x+=3*u;h+=r(1.6,3.4);
      }
      if(nodes.length>1)b.twig(nodes,radii,tone,4);
    };
    for(let j=0;j<65;j++) {
      const x=r(-358,358),len=r(15,106),w=r(.33,1.84);
      roots(x,1,r(-.6,.6),len,w,2,r.pick([0x60402b,0x775036,0x755539,0x926649,0x513b2f]));
    }
    this.bits=b.add(this.walls,matte(),false,true);
  }
}
