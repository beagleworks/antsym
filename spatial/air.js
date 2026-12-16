import {T,V,X,Y,TAU,PI,sin,cos,min,max,floor,abs,hash,rng,clamp,mix,smooth,c,tint,
  group,put,mesh,gridIndices,indexed} from './kit.js';
import {ground,rimHeight} from './topography.js';
const {NX,NZ,MID,CELL}=Eco;

export class Signals {
  constructor(scene){
    const map=this.map=new T.DataTexture(new Uint8Array(NX*NZ*4),NX,NZ,T.RGBAFormat,T.UnsignedByteType);
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    this.root=group(scene,'pheromone measurements');
    this.uniforms={map:{value:map},time:{value:0}};
    const pos=[],uv=[],nx=240,nz=56;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++) {
      const x=720*i/nx-360,z=148*j/nz-74;
      pos.push(x,ground(x,z)+rimHeight(x,z)+.79,z);
      uv.push(((x+360)/CELL+.5)/NX,(z/CELL+MID+.5)/NZ);
    }
    const paint=new T.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 loc;varying vec3 pos;
        void main(){loc=uv;pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 loc;varying vec3 pos;uniform float time;uniform sampler2D map;
        void main(){
          float signal=texture2D(map,loc).r;
          if(signal<.045||length(pos.xz-vec2(-8.,0.))<11.)discard;
          float ink=smoothstep(.045,.46,signal);
          vec3 col=mix(vec3(.005,.147,.151),vec3(.013,.71,.57),signal);
          col=mix(col,vec3(.54,1.,.8),smoothstep(.61,.97,signal));
          float grid=abs(fract(signal*4.)-.5);
          col+=vec3(.042,.14,.107)*(1.-smoothstep(.01,.08,grid));
          gl_FragColor=vec4(col,ink*.82+.12*signal);
          #include <colorspace_fragment>
        }`});
    const road=mesh(this.root,indexed(pos,null,gridIndices(nx,nz,true),uv),paint,false,false);
    road.renderOrder=3;
    const positions=new Float32Array(NX*NZ*3),phase=new Float32Array(NX*NZ);
    for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
      const a=i+NX*j,x=i*CELL-360+(hash(a)-.5)*4,z=(j-MID)*CELL+(hash(a*71)-.5)*5;
      positions.set([x,ground(x,z)+rimHeight(x,z)+1.73,z],a*3);
      phase[a]=hash(a*13+7);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(positions,3));
    g.setAttribute('phase',new T.BufferAttribute(phase,1));
    this.strength=new T.BufferAttribute(new Float32Array(NX*NZ),1);
    g.setAttribute('intensity',this.strength);
    const ink=put(this.root,new T.Points(g,new T.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`attribute float phase, intensity;varying float value;uniform float time;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          value=smoothstep(.37,.84,intensity)*(.58+.42*sin(4.*time+79.*phase));
          gl_PointSize=clamp(11800./max(1.,-p.z),1.7,17.)*(.52+phase*.97);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying float value;void main(){
        float a=smoothstep(0.,1.,1.-2.*length(gl_PointCoord-vec2(.5)));
        gl_FragColor=vec4(.72,1.,.97,a*value);
      }`})));
    ink.renderOrder=4;
  }
  update(s,t,active) {
    this.root.visible=active && s.trail.active;
    if(!this.root.visible)return;
    this.uniforms.time.value=t;
    if(s===this.model && this.last===s.tick)return;
    this.last=s.tick;this.model=s;
    const raw=this.map.image.data,grid=s.trail.grid;
    for(let i=0;i<grid.length;i++) {
      const f=this.strength.array[i]=clamp(Math.sqrt(grid[i]*.31));
      raw[i*4]=floor(f*255);
    }
    this.map.needsUpdate=true;this.strength.needsUpdate=true;
  }
}

function dust(scene,r) {
  const g=new T.BufferGeometry(),p=[],phase=[];
  for(let j=0;j<375;j++){
    p.push(r(-520,520),r(2,202),r(-250,182));
    phase.push(r());
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('phase',new T.Float32BufferAttribute(phase,1));
  return put(scene,new T.Points(g,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{time:{value:0},night:{value:0},level:{value:1}},
    vertexShader:`uniform float time,night;attribute float phase;varying float beta;
      void main(){
        float age=time*(.16+.18*phase)+113.*phase;
        vec3 loc=position;
        loc.x+=16.*sin(age*.76);loc.y+=7.*cos(age*1.07);loc.z+=8.*cos(age*.7);
        vec4 p=modelViewMatrix*vec4(loc,1.);
        gl_PointSize=clamp(9400./max(-p.z,1.),1.8,14.)*(.6+phase)*(1.+night*1.7);
        beta=(.55+.45*sin(age*4.1))*(.23+.44*phase)*mix(.75,1.,night);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float night,level;varying float beta;void main(){
      float d=2.*length(gl_PointCoord-vec2(.5));
      float w=pow(max(0.,1.-d),2.)+.53*(1.-smoothstep(.07,.29,d));
      gl_FragColor=vec4(mix(vec3(1.,.93,.67),vec3(.7,1.,.31),night),w*beta*level);
    }`
  })));
}
function rainfall(scene,r) {
  const g=new T.BufferGeometry(),points=[];
  for(let i=0;i<1250;i++){
    const x=r(-438,438),y=r(),z=r(-161,134);
    points.push(x,y,z,x,y,z);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  return put(scene,new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{time:{value:0}},
    vertexShader:`uniform float time;varying float a;
      void main(){
        vec3 p=position;
        float seg=mod(float(gl_VertexID),2.);
        float h=fract(position.y-time*(.92+.17*sin(position.x)));
        p.y=h*317.+seg*16.+.8;p.x+=.24*p.y;
        a=(1.-seg)*(.22+.34*h);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.77,.88,.99,a);}`
  })));
}
export class Atmosphere {
  constructor(stage,plants,land){
    this.stage=stage;this.plants=plants;this.land=land;
    const r=rng(227);
    this.dust=dust(stage.scene,r);this.rain=rainfall(stage.scene,r);
    this.rain.frustumCulled=false;
    this.sunny=c(0xffe6bd);this.gray=c(0xc9dcf8);this.blue=c(0x79aae1);
    this.day=c(0xe2f4ff);
    this.gold=c(0xff9d52);
  }
  update(s,t,daylight,xray=false){
    const hrs=s.minute/60, wet=s.env.weather==='rain',shade=s.env.weather!=='sun';
    const night=daylight?0:max(smooth(6.96,4.8,hrs),smooth(17.35,19.5,hrs));
    const twilight=daylight?0:clamp(1-min(abs(hrs-18.1),abs(hrs-6.0))/1.6);
    const {key,rim,hemi,fill,scene}=this.stage;
    const grey=wet?.88:shade?.57:0;
    key.color.copy(this.sunny).lerp(this.gold,twilight*.81).lerp(this.gray,grey).lerp(this.blue,night);
    key.intensity=3.13*(1-.79*grey)*(1-.44*night);
    hemi.intensity=1.38*(1-.36*grey)*(1-.62*night);
    hemi.color.copy(this.day).lerp(this.gray,grey).lerp(this.blue,night);
    fill.intensity=.52+.17*night;
    rim.intensity=1.3*(1-.66*grey)*(1-.31*night);
    rim.color.copy(key.color);
    this.night=night;
    this.land.section.material.color.setRGB(1-.29*night-.12*grey,1-.37*night-.12*grey,1-.24*night-.08*grey);
    this.plants.time.value=t;
    this.dust.visible=!wet && !xray;
    this.rain.visible=wet && !xray;
    this.rain.material.uniforms.time.value=t;
    const u=this.dust.material.uniforms;
    u.time.value=t;u.night.value=night;u.level.value=shade?.46:.87;
  }
}
