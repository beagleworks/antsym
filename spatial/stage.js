import {T,V,RAD,PI,TAU,clamp,cos,sin,max,min,rng,c,put,canvas,mix} from './kit.js';

// A defocused forest in the far plane. It remains separate from the specimen
// so orbiting and ray picking always act on the carved three-dimensional soil.
function forest() {
  const w=1280,h=800,el=canvas(w,h),p=el.getContext('2d');
  const r=rng(384);
  const rect=style=>{p.fillStyle=style;p.fillRect(0,0,w,h)};
  const glow=(x,y,rad,col,clear='rgba(0,0,0,0)')=>{
    const g=p.createRadialGradient(x,y,0,x,y,rad);
    g.addColorStop(0,col);g.addColorStop(1,clear);rect(g);
  };
  const bg=p.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,'#1f3734');bg.addColorStop(.45,'#344b41');bg.addColorStop(.75,'#1a302e');bg.addColorStop(1,'#111c1d');
  rect(bg);glow(453,40,616,'#89875891');
  p.filter='blur(15px)';
  for(let i=0;i<68;i++){
    const a=r(-95,1300),b=r(-118,58),rw=r(13,79),color=r.pick(['#071a1b5e','#b0c3821f','#0c23203b','#2c40224f']);
    p.fillStyle=color;p.beginPath();p.moveTo(a,-50);p.lineTo(a+rw,-50);p.lineTo(a+rw+b,522);p.lineTo(a+b,534);p.fill();
  }
  for(let i=0;i<175;i++){
    const x=r(-50,w+50),y=r(-50,h*.58);
    p.fillStyle=r.pick(['#132f2599','#07231e63','#91ac5e21','#42583e40']);
    p.beginPath();p.ellipse(x,y,r(12,85),r(9,47),r(-.9,.9),0,TAU);p.fill();
  }
  p.filter='blur(6px)';
  for(let i=0;i<100;i++){
    p.fillStyle=r.pick(['#fcffad15','#ffffce1b','#f7ffa20c']);
    p.beginPath();p.arc(r(0,w),r(-30,h*.4),r(3,20),0,TAU);p.fill();
  }
  p.filter='blur(19px)';
  for(let j=0;j<7;j++){
    const a=r(180,670),sz=r(8,77);
    p.fillStyle='#fff7aa09';p.beginPath();p.moveTo(a,-20);p.lineTo(a-234,472);p.lineTo(a-140+sz,479);p.lineTo(a+sz,-24);p.fill();
  }
  p.filter='none';
  const dark=p.createLinearGradient(0,0,0,h);
  dark.addColorStop(0,'#09181bc2');dark.addColorStop(.26,'#07131817');dark.addColorStop(.58,'#101f1bc5');dark.addColorStop(1,'#0e1918d1');
  rect(dark);glow(w*.47,h*.88,h*.56,'#46504260');
  p.save();p.translate(w*.5,h*.817);p.scale(1,.14);
  const shadow=p.createRadialGradient(0,0,110,0,0,521);
  shadow.addColorStop(0,'#020704ee');shadow.addColorStop(.65,'#050d0a9c');shadow.addColorStop(1,'#030b0a00');
  p.fillStyle=shadow;p.fillRect(-550,-550,1100,1100);p.restore();
  const vignette=p.createRadialGradient(640,330,271,640,372,752);
  vignette.addColorStop(0,'#060f1300');vignette.addColorStop(1,'#050f1380');
  rect(vignette);
  const im=p.getImageData(0,0,w,h);
  for(let i=0;i<w*h;i++) {
    let a=r(-1.85,1.85);
    for(let s=0;s<3;s++)im.data[4*i+s]+=a;
  }
  p.putImageData(im,0,0);
  const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;
  return t;
}
export class Stage {
  constructor(canvas){
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    // At steep viewing angles progressively section the soil below the
    // observer. Keep the plane present to avoid shader recompilation on orbit.
    this.cutPlane=new T.Plane(V(0,1,0),330);
    renderer.clippingPlanes=[this.cutPlane];
    const scene=this.scene=new T.Scene();
    this.substrate=new T.Scene();
    this.substrate.background=forest();
    this.lens={value:new T.Vector4(0,0,0,-1)};
    this.lensSet=new WeakSet();
    renderer.autoClear=false;
    this.camera=new T.PerspectiveCamera(10,innerWidth/innerHeight,1,5200);
    this.yaw=19;this.pitch=15;this.zoom=1;
    this.target=V(0,-109,0);
    this.key=put(scene,new T.DirectionalLight(0xffebc6,3.13));
    this.key.position.set(-608,512,173);
    this.key.castShadow=true;
    this.key.shadow.mapSize.set(2048,2048);
    Object.assign(this.key.shadow.camera,{left:-445,right:445,top:355,bottom:-332,near:120,far:1580});
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.bias=-.00029;
    this.key.shadow.normalBias=.32;
    this.hemi=put(scene,new T.HemisphereLight(0xe2f4ff,0xe0b18b,1.38));
    this.rim=put(scene,new T.DirectionalLight(0xffeaaf,1.30));
    this.rim.position.set(160,280,-360);
    this.fill=put(scene,new T.DirectionalLight(0xcbdffa,.52));
    this.fill.position.set(560,50,350);
    this.soilLights=[this.key,this.rim,this.hemi,this.fill].map(source=>{
      const lamp=source.clone();lamp.castShadow=false;
      put(this.substrate,lamp);return {lamp,source};
    });
    this.resize();
  }
  resize() {
    this.w=innerWidth;this.h=innerHeight;
    this.renderer.setPixelRatio(min(devicePixelRatio,2));
    this.renderer.setSize(this.w,this.h,false);
    this.renderer.domElement.style.width='100vw';
    this.renderer.domElement.style.height='100dvh';
    this.camera.aspect=this.w/this.h;
  }
  // In the tracking ring, reveal the ant behind the foreground soil lip.
  // Use fragment depth, so the wall behind the ant remains in the scene.
  cutaway(pose,scale,...groups){
    const u=this.lens;
    if(pose?.visible&&!pose.surface){
      const screen=pose.center.clone().project(this.camera);
      const ratio=this.renderer.getPixelRatio();
        const radius=max(12,pose.size*scale*pose.extent)+5;
      u.value.set((screen.x+1)*.5*this.w*ratio,(screen.y+1)*.5*this.h*ratio,
        radius*ratio,screen.z*.5+.5-.00024);
    }else u.value.w=-1;
    for(const group of groups)group.traverse(node=>{
      const m=node.material;
      if(!m||this.lensSet.has(m))return;
      this.lensSet.add(m);
      const hook=m.onBeforeCompile,key=m.customProgramCacheKey();
      m.onBeforeCompile=function(shader,renderer){
        hook.call(this,shader,renderer);
        shader.uniforms.observationLens=u;
        shader.fragmentShader='uniform vec4 observationLens;\n'+shader.fragmentShader.replace(
          /void\s+main\s*\(\s*\)\s*\{/,
          '$&\nif (gl_FragCoord.z < observationLens.w && distance(gl_FragCoord.xy,observationLens.xy)<observationLens.z) discard;\n');
      };
      m.customProgramCacheKey=()=>key+'|observationLens';
      m.needsUpdate=true;
    });
  }
  updateCamera() {
    const camera=this.camera,phi=this.pitch*RAD,theta=this.yaw*RAD;
    const height=max(549,min(865,951/camera.aspect)),fov=10*RAD;
    this.frustum=height;
    const d=height/(2*Math.tan(fov/2))/this.zoom;
    camera.position.set(sin(theta)*cos(phi)*d,sin(phi)*d,cos(theta)*cos(phi)*d).add(this.target);
    camera.lookAt(this.target);
    camera.near=max(1,d-700);camera.far=d+980;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  render(){
    const r=this.renderer;
    for(const {lamp,source} of this.soilLights){
      lamp.color.copy(source.color);lamp.intensity=source.intensity;
    }
    // The soil skin is a backdrop. A second depth buffer opens a window
    // onto the *actual* cavities from any direction, without flattening z.
    r.clear();r.render(this.substrate,this.camera);
    r.clearDepth();r.render(this.scene,this.camera);
  }
  draw(){
    this.updateCamera();this.render();
  }
}
