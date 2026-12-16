import * as T from 'three';

export { T };
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const {sin,cos,abs,floor,ceil,min,max,pow,sqrt,exp,hypot,PI,atan2,round}=Math;
export const TAU=PI*2, RAD=PI/180;
export const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
export const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
export const smooth=(a,b,t)=>ease((t-a)/(b-a));
export const X=x=>x-360, Y=y=>148-y;
export const hash=x=>{let t=(x+0x9e3779b9)|0;t=Math.imul(t^t>>>16,0x21f0aaad);t=Math.imul(t^t>>>15,0x735a2d97);return ((t^t>>>15)>>>0)/4294967296};
export const noise=(x,z=0)=>{
  const a=floor(x),b=floor(z),u=ease(x-a),v=ease(z-b),i=a+b*32233;
  return mix(mix(hash(i),hash(i+1),u),mix(hash(i+32233),hash(i+32234),u),v);
};
export const n=(x,z)=>noise(x,z)*2-1;
export const fbm=(x,z)=>n(x,z)*.56+n(2.1*x+10.6,2.03*z)*.27+n(4.08*x,4.17*z-2.2)*.13+n(8.3*x,8.1*z)*.06;
export function rng(seed) {
  const f=(lo=0,hi=1)=>mix(lo,hi,hash(++seed));
  f.pick=ar=>ar[floor(f()*ar.length)]; f.sign=()=>f()>.5?1:-1;
  return f;
}
const colors=new Map();
export function c(color) {
  if(color?.isColor)return color;
  if(!colors.has(color))colors.set(color,new T.Color(color));
  return colors.get(color);
}
export function shade(color,f){return c(color).clone().multiplyScalar(f)}
export function tint(a,b,t){return c(a).clone().lerp(c(b),clamp(t))}
export function canvas(w,h=w) {
  const el=document.createElement('canvas');el.width=w;el.height=h;
  return el;
}
export function put(parent,obj,name='') {
  parent.add(obj);
  if(name)obj.name=name;
  return obj;
}
export const group=(parent,name)=>put(parent,new T.Group(),name);
export const standard=(color=0xffffff,options={})=>new T.MeshStandardMaterial({color,roughness:.92,...options});
export const matte=(options={})=>new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,...options});
export const unlit=(options={})=>new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...options});
export const mesh=(parent,geometry,material,cast=true,receive=true)=>{
  const obj=put(parent,new T.Mesh(geometry,material));
  obj.castShadow=cast;obj.receiveShadow=receive;return obj;
};
export function release(root,materials=true) {
  if(!root)return;
  root.traverse(obj=>{
    if(!obj.userData.shared && obj.geometry)obj.geometry.dispose();
    if(materials && obj.material && !obj.material.userData.shared) obj.material.dispose();
    if(obj.isInstancedMesh)obj.dispose();
  });
  root.removeFromParent();
}
export function shared(obj){obj.userData.shared=true;return obj;}
export const up=V(0,1,0),right=V(1),towards=V(0,0,1);
const base=new Map();
export function poly(detail=0) {
  if(!base.has(detail))base.set(detail,new T.IcosahedronGeometry(1,detail).getAttribute('position').array);
  return base.get(detail);
}
// Geometry for the landscape is baked into a few material batches. Palette
// choices and silhouette variation use a separate seed from the ant model.
export class Batch {
  constructor(seed=42){this.positions=[];this.colors=[];this.rng=rng(seed);}
  tri(a,b,d,ca,cb=ca,cd=ca) {
    this.positions.push(a.x,a.y,a.z,b.x,b.y,b.z,d.x,d.y,d.z);
    ca=c(ca);cb=c(cb);cd=c(cd);
    this.colors.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cd.r,cd.g,cd.b);
  }
  quad(a,b,d,e,ca,cb=ca,cd=ca,ce=ca) {
    this.tri(a,b,e,ca,cb,ce);this.tri(b,d,e,cb,cd,ce);
  }
  // Faceted irregular ellipsoid with correlated, closed vertices.
  stone(p,w,h,d,color,detail=0,rough=.12,spin=0,rise=0) {
    const src=poly(detail), cr=cos(spin),sr=sin(spin);
    const points=[V(),V(),V()],tone=new T.Color(),original=c(color);
    const k=this.rng(0,628), under=.74;
    for(let i=0;i<src.length;i+=9){
      let height=0;
      for(let j=0;j<3;j++){
        const x=src[i+j*3],y=src[i+j*3+1],z=src[i+j*3+2];
        const a=1+rough*(sin(k+4*x+z*2+y)*.65+sin(k*2+7*z-2*y)*.42);
        height+=y;
        points[j].set(p.x+(cr*x*w+sr*z*d)*a,p.y+(h*y+rise*x)*a,p.z+(cr*z*d-sr*x*w)*a);
      }
      tone.copy(original).multiplyScalar(this.rng(.9,1.08)*mix(under,1.07,clamp(height/3+.54)));
      this.tri(...points,tone);
    }
  }
  // A tapered polyline with a transported frame. Used for roots, stems,
  // weathered branches and cutaway depth references.
  twig(path,radii,color,sides=5,variation=.12,cap=true) {
    let last,across;
    for(let i=0;i<path.length;i++){
      const d=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      if(!across)across=V().crossVectors(d,abs(d.y)>.9?right:up).normalize();
      const v=V().crossVectors(d,across).normalize();
      across.crossVectors(v,d).normalize();
      const ring=[],radius=Array.isArray(radii)?radii[i]:radii;
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides;
        ring.push(path[i].clone().addScaledVector(across,radius*cos(a)).addScaledVector(v,radius*sin(a)));
      }
      const tone=Array.isArray(color)?color[i]:color;
      for(let j=0;j<sides;j++){
        const l=(j+1)%sides;
        if(last) {
          const col=variation?shade(tone,this.rng(1-variation,1+variation)):tone;
          this.quad(last[j],last[l],ring[l],ring[j],col);
        }
        if(cap && i===path.length-1)this.tri(ring[j],ring[l],path[i],tone);
        if(cap && i===0)this.tri(ring[l],ring[j],path[i],tone);
      }
      last=ring;
    }
  }
  geometry() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    this.positions.length=0;this.colors.length=0;
    return g;
  }
  add(parent,material=matte(),cast=true,receive=true) {
    if(!this.positions.length)return null;
    return mesh(parent,this.geometry(),material,cast,receive);
  }
}
export function indexed(pos,col,indices,uv) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos instanceof Float32Array?pos:new Float32Array(pos),3));
  if(col)g.setAttribute('color',new T.BufferAttribute(col instanceof Float32Array?col:new Float32Array(col),3));
  if(uv)g.setAttribute('uv',new T.BufferAttribute(uv instanceof Float32Array?uv:new Float32Array(uv),2));
  if(indices)g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function gridIndices(nx,ny,flip=false){
  const out=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i, b=a+1,d=a+nx+1,e=d+1;
    if(flip)out.push(a,d,b,b,d,e);else out.push(a,b,d,b,e,d);
  }
  return out;
}
export function grain(seed=907,size=512) {
  const el=canvas(size),p=el.getContext('2d'),im=p.createImageData(size,size);
  const r=rng(seed);
  for(let i=0;i<size*size;i++){
    const k=4*i, f=r(.74,1)*255;
    im.data[k]=im.data[k+1]=im.data[k+2]=f;im.data[k+3]=255;
  }
  p.putImageData(im,0,0);
  for(let j=0;j<3900;j++){
    const x=r(0,size),y=r(0,size),s=r(.15,1.65);
    p.fillStyle=r()>.36?'rgba(77,52,36,'+r(.13,.53)+')':'rgba(255,251,232,'+r(.3,.8)+')';
    p.beginPath();p.ellipse(x,y,s*r(.65,2),s,r(-1,1),0,TAU);p.fill();
  }
  const map=new T.CanvasTexture(el);
  map.wrapS=map.wrapT=T.RepeatWrapping; map.anisotropy=4;
  return map;
}
