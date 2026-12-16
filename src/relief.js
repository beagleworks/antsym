/* A single terrain for the model and the visitor's view. x and z are
   horizontal, model y increases downwards. Only worldX in this file is
   measured from the centre of the block. No dependence on the camera. */
(() => {
  'use strict';
  const {abs,floor,min,max,hypot,sin,cos}=Math;
  const {HOLE,lerp:mix}=Eco;
  const clamp=x=>max(0,min(1,x));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const smooth=(a,b,t)=>ease((t-a)/(b-a));
  const hash=x=>{let t=(x+0x9e3779b9)|0;t=Math.imul(t^t>>>16,0x21f0aaad);t=Math.imul(t^t>>>15,0x735a2d97);return ((t^t>>>15)>>>0)/4294967296};
  const noise=(x,z=0)=>{
    const a=floor(x),b=floor(z),u=ease(x-a),v=ease(z-b),i=a+b*32233;
    return mix(mix(hash(i),hash(i+1),u),mix(hash(i+32233),hash(i+32234),u),v);
  };
  const n=(x,z)=>noise(x,z)*2-1;
  const fbm=(x,z)=>n(x,z)*.56+n(2.1*x+10.6,2.03*z)*.27+n(4.08*x,4.17*z-2.2)*.13+n(8.3*x,8.1*z)*.06;
  const ground=(worldX,z)=>{
    const x=worldX,t=fbm(.019*x,.023*z);
    const bank=smooth(57,126,abs(z))+smooth(337,380,abs(x))*.72;
    return 4.4*t+1.2*n(x*.011,z*.03)+(.11+.38*bank)*n(x*.31,z*.33)+bank*(10+9*fbm(.036*x-7,.03*z));
  };
  function rimHeight(worldX,z,open=true) {
    const d=hypot(worldX+360-HOLE,z/.92);
    return open?min(6.7*clamp((d-7)/5),max(0,6.7-.385*(d-13))):0;
  }
  // Linear interpolation across a one-unit mesh. This prevents millions
  // of octave evaluations while running weeks of surface walks headlessly.
  const rows=new Map();
  function row(j){
    if(!rows.has(j)){
      const line=new Float64Array(721);
      for(let i=0;i<=720;i++)line[i]=148-ground(i-360,j);
      rows.set(j,line);
    }
    return rows.get(j);
  }
  const surfaceY=(x,z)=>{
    const i=min(719,max(0,floor(x))),j=floor(z),v=x-i;
    const a=row(j),b=row(j+1);
    return mix(mix(a[i],a[i+1],v),mix(b[i],b[i+1],v),z-j)-rimHeight(x-360,z);
  };
  // Lower cost between compact layers. The real soil map is unknown.
  // This stationary 3D material field is a hypothesis, independent of view.
  function resistance(x,y,z,seed) {
    const d=y-148;
    const layer=sin(.125*d+.009*x+.013*z+.5*sin(.03*x-.021*z));
    return 1+.26*layer+.11*cos(.089*x+.055*z-.023*d)+
      .27*n(x*.031+seed%707+d*.016,z*.037-d*.022);
  }
  // Interpolate within the measured inclination series. Beyond 60° we
  // hold the endpoint, because no steeper support was tested.
  const samples=globalThis.Inclines;
  const response=degrees=>{
    const i=samples.findIndex(row=>row.degrees>=degrees);
    const hi=i<0?samples.length-1:i;
    const b=samples[hi],a=samples[max(0,hi-1)],base=samples[0];
    const t=clamp((degrees-a.degrees)/(b.degrees-a.degrees||1));
    return {speed:mix(a.speed,b.speed,t)/base.speed,turn:mix(a.turn,b.turn,t)/base.turn,
      align:max(0,mix(a.alignment,b.alignment,t)-base.alignment)};
  };
  const table=Array.from({length:241},(_,i)=>response(i/4));
  function slope(horizontal,elevation) {
    return table[min(240,Math.round(Math.atan2(abs(elevation),horizontal)*720/Math.PI))];
  }
  function hillside(a) {
    const x=a.x,z=a.z;
    const dx=surfaceY(x-3,z)-surfaceY(x+3,z),dz=surfaceY(x,z-3)-surfaceY(x,z+3);
    a.slopeAxis=Math.atan2(dz,dx);
    return slope(6,hypot(dx,dz));
  }
  globalThis.Terrain={ground,rimHeight,surfaceY,resistance,hash,noise,n,fbm,response,slope,hillside};
})();
