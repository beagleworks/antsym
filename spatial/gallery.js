import {T,V,X,Y,abs,min,max,sqrt,sin,cos,clamp,ceil,floor,mix,smooth,n,c,shade,
  group,put,mesh,indexed,release} from './kit.js';
import {groundAt,front,back,L} from './topography.js';

// A gallery is the union of swept ellipsoids, including the partially
// excavated ends. Surface nets produce a single shell with no internal
// partitions at junctions. The field is temporary and never carries agents.
const step=3.1,origin=[-380,-267,-132],nx=247,ny=93,nz=79;
const plane=nx*ny,stride=[1,nx,plane];
const corners=[0,1,nx,1+nx,plane,plane+1,plane+nx,plane+nx+1];
const links=[];
for(let j=0;j<8;j++)for(let d=0;d<3;d++)if(!(j&(1<<d)))links.push(j,j+(1<<d),d);
const cells=new Array(256);
for(let a=0;a<256;a++){
  const entries=[];
  for(let i=0;i<links.length;i+=3){
    const start=links[i],end=links[i+1];
    if(((a>>start)&1)!==((a>>end)&1))entries.push(start,end,links[i+2]);
  }
  cells[a]=entries;
}
function volume(nest,output,index,base) {
  // Complete tunnels and open rooms never change shape. The field is a
  // max-union, so these imprints can be reused exactly. Compare objects,
  // not room numbers: a rewound history or a different nest may share IDs.
  const fixed=new Set(),working=[];
  for(const e of nest.edges)if(e.len&&e.progress){
    if(e.progress===1)fixed.add(e);else working.push(e);
  }
  for(const r of nest.rooms)if(r.id!==0&&r.open!==false)fixed.add(r);
  let field=base.field,lo=base.lo,hi=base.hi;
  let reset=!base.fixed;
  if(!reset)for(const p of base.fixed)if(!fixed.has(p)){reset=true;break;}
  if(reset){field.fill(-1);lo.fill(nx);hi.fill(-2);}
  index.fill(-1);
  function imprint(x,y,z,w,h,d) {
    const xx=(x-origin[0])/step,yy=(y-origin[1])/step,zz=(z-origin[2])/step;
    const rx=w/step,ry=h/step,rz=d/step;
    for(let j=max(1,floor(yy-ry-1));j<=min(ny-2,yy+ry+1);j++) {
      const offsetY=(j-yy)/ry;
      for(let i=max(1,floor(xx-rx-1));i<=min(nx-2,xx+rx+1);i++){
        const offsetX=(i-xx)/rx;
        const planar=1-offsetY*offsetY-offsetX*offsetX;
        if(planar<-.64)continue;
        const base=i+nx*j;
        const zc=zz;
        for(let k=max(1,floor(zc-rz-1));k<=min(nz-2,zc+rz+1);k++){
          const dz=(k-zc)/rz,at=base+k*plane;
          const baseField=planar-dz*dz;
          const mottling=w>13?.115:.052;
          const noise=baseField<.5?mottling*(n(i*.29+k*.11,j*.43-k*.11)+.76*n(j*.125+i*.09,k*.2+i*.096)):0;
          field[at]=max(field[at],baseField+noise);
          if(field[at]>0){
            const m=j+k*ny;
            lo[m]=min(lo[m],i);hi[m]=max(hi[m],i);
          }
        }
      }
    }
  }
  function tunnel(e){
    for(const p of e.path){
      const w=e.width*(1.028+.024*n(.068*p.x+.054*p.z,.074*p.y));
      imprint(X(p.x),Y(p.y),p.z,w,w,w);
    }
  }
  function chamber(r){
    imprint(X(r.x),Y(r.y),r.z,r.rx*1.02,r.ry*1.02,r.rz*1.02);
  }
  for(const p of fixed)if(reset||!base.fixed.has(p)){
    if(p.path)tunnel(p);else chamber(p);
  }
  base.fixed=fixed;
  // In-progress shafts and partial chambers are transient. Never cache
  // their old faces or let a future cut leak into an earlier replay.
  output.set(field);field=output;
  lo=lo.slice();hi=hi.slice();
  for(const e of working)tunnel(e);
  for(const r of nest.partials)chamber(r);
  const vertices=[],triangles=[],value=new Float32Array(8);
  const sx=[0,1,0,1,0,1,0,1],sy=[0,0,1,1,0,0,1,1],sz=[0,0,0,0,1,1,1,1];
  const points=[0,0,0];
  for(let k=0;k<nz-1;k++) for(let j=0;j<ny-1;j++) {
    const m=j+k*ny;
    const start=max(0,min(lo[m],lo[m+1],lo[m+ny],lo[m+ny+1])-1);
    const stop=min(nx-2,max(hi[m],hi[m+1],hi[m+ny],hi[m+ny+1]));
    if(start>stop)continue;
    let at=j*nx+k*plane+start;
    for(let i=start;i<=stop;i++,at++){
      if(field[at]===-1 && field[at+1]===-1 && field[at+nx]===-1 && field[at+plane]===-1 &&
         field[at+plane+nx+1]===-1 && field[at+nx+1]===-1 && field[at+plane+1]===-1 && field[at+plane+nx]===-1)continue;
      let mask=0;
      for(let b=0;b<8;b++){
        value[b]=field[at+corners[b]];
        if(value[b]>0)mask|=1<<b;
      }
      if(!mask||mask===255)continue;
      const edges=cells[mask];
      points.fill(0);
      for(let m=0;m<edges.length;m+=3) {
        const a=edges[m],b=edges[m+1],axis=edges[m+2];
        points[0]+=sx[a];points[1]+=sy[a];points[2]+=sz[a];
        points[axis]+=value[a]/(value[a]-value[b]);
      }
      const weight=3/edges.length;
      const next=index[at]=vertices.length/3;
      vertices.push(origin[0]+(i+points[0]*weight)*step,origin[1]+(j+points[1]*weight)*step,origin[2]+(k+points[2]*weight)*step);
      for(let axis=0;axis<3;axis++) {
        if(((mask>>0)&1)===((mask>>(1<<axis))&1))continue;
        const du=stride[(axis+1)%3],dv=stride[(axis+2)%3];
        const b=index[at-du],e=index[at-du-dv],d=index[at-dv];
        if(b<0||e<0||d<0) continue;
        if(mask&1)triangles.push(next,b,e,next,e,d);
        else triangles.push(next,d,e,next,e,b);
      }
    }
  }
  // Laplacian relaxation removes the trace of the sampling lattice.
  const positions=new Float32Array(vertices),avg=new Float32Array(vertices.length),deg=new Uint8Array(vertices.length/3);
  for(let iter=0;iter<2;iter++) {
    avg.fill(0);deg.fill(0);
    for(let i=0;i<triangles.length;i+=3)for(let j=0;j<3;j++){
      const a=triangles[i+j],b=triangles[i+(j+1)%3];
      deg[a]++;deg[b]++;
      for(let q=0;q<3;q++){avg[3*a+q]+=positions[3*b+q];avg[3*b+q]+=positions[3*a+q];}
    }
    for(let i=0;i<positions.length;i++)positions[i]=mix(positions[i],avg[i]/max(1,deg[floor(i/3)]),.49);
  }
  return indexed(positions,null,triangles);
}
const vertexShader=`
  varying vec3 vN; varying vec3 vV; varying vec3 at;
  void main(){
    vN=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vV=-p.xyz;  at=position; gl_Position=projectionMatrix*p;
  }`;
const fragmentShader=`
  varying vec3 vN; varying vec3 vV; varying vec3 at;
  uniform float crystal; uniform float clay; uniform float clock;
  uniform vec3 tip; uniform vec3 tip2; uniform vec3 tip3; uniform float cut;
  float grain(vec3 p) {
    vec3 h=fract(p*.1031); h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  void main(){
    if(at.z>cut)discard;
    vec3 norm=normalize(vN);
    float facing=abs(dot(norm,normalize(vV)));
    float shade=dot(norm,normalize(vec3(.51,.92,.2)));
    float edge=pow(1.-facing,1.7);
    float cloud=.5+.5*sin(.085*at.x+.02*at.y+sin(at.z*.13));
    vec3 col=mix(vec3(.024,.093,.095),vec3(.39,.76,.62),.03+.59*facing+.28*shade+.055*cloud);
    col*=.73+.33*smoothstep(-238.,-5.,at.y);
    float f=mod(.047*at.y+.02*at.x+.1*sin(.06*at.x+.08*at.z),1.);
    col+=.029*(1.-smoothstep(.001,.065,min(f,1.-f)));
    col+=edge*vec3(.41,.73,.69);
    if(crystal<.5){
      float bend=sin(.048*at.y+.035*at.z+.034*at.x);
      float stripe=sin(.63*at.y+.036*at.x+2.*bend);
      float fleck=grain(floor(at*2.1));
      float s=.82*facing+.13-.51*shade+.025*stripe+.063*bend+.11*(fleck-.5);
      vec3 shell=mix(vec3(.46,.147,.047),vec3(.51,.117,.061),clay);
      vec3 sand=mix(vec3(1.0,.59,.268),vec3(.92,.484,.23),clay);
      col=mix(vec3(.052,.023,.012),shell,smoothstep(.045,.64,s));
      col=mix(col,sand,smoothstep(.50,1.2,s)*.86);
      col*=1.-.85*edge;
    }
    col*=mix(.74,1.08,smoothstep(-106.,83.,at.z));
    float fresh=1.-smoothstep(6.,30.,min(length(at-tip),min(length(at-tip2),length(at-tip3))));
    col=mix(col,vec3(1.,.59,.16),fresh*(.48+.13*sin(clock*3.)));
    float rim=crystal*(1.-smoothstep(.7,2.45,cut-at.z));
    col=mix(col,vec3(1.,.71,.29),rim*.92);
    gl_FragColor=vec4(col,mix(1.,.71+.21*edge+.07*rim,crystal));
    #include <colorspace_fragment>
  }`;
export class Gallery {
  constructor(scene){
    this.group=group(scene,'inverted nest volume');
    this.group.visible=false;
    this.window=group(scene,'excavated space');
    this.uniforms={crystal:{value:0},clay:{value:0},tip:{value:V(0,500)},tip2:{value:V(0,500)},
      tip3:{value:V(0,500)},clock:{value:0},cut:{value:180}};
    this.material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.BackSide,uniforms:this.uniforms});
    this.glass=this.material.clone();
    this.glass.uniforms=this.uniforms;
    this.glass.transparent=true;this.glass.depthWrite=false;
    this.createGrid();

  }
  createGrid(){
    const points=[],nodeCount=124,nodes=[];
    for(let j=0;j<43;j++)for(let i=0;i<=nodeCount;i++){
      const x=(2*i/nodeCount-1)*L,z=mix(back(x,0),front(x,0),j/42);
      const y=groundAt(x,z).y*.41-1.1;
      points.push(x,y,z);
    }
    const faces=[];
    for(let j=0;j<42;j++)for(let i=0;i<nodeCount;i++){
      const a=j*(nodeCount+1)+i,b=a+nodeCount+1;
      faces.push(a,b,a+1,b,b+1,a+1);
    }
    const ghost=mesh(this.group,indexed(points,null,faces),new T.MeshBasicMaterial({
      color:0x90b7a5,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.52}),false,false);
    ghost.renderOrder=0;
    for(let x=-355;x<=360;x+=23){
      let last=null;
      for(let z=back(x,0)+4;z<front(x,0)-1;z+=7){
        const p=V(x,-.15,z);
        if(last)nodes.push(last,p);
        last=p;
      }
    }
    for(let z=-105;z<=97;z+=23){
      let last=null;
      for(let x=-373;x<=375;x+=7){
        const p=V(x,-.15,z);
        if(last)nodes.push(last,p);
        last=p;
      }
    }
    const lattice=put(this.group,new T.LineSegments(new T.BufferGeometry().setFromPoints(nodes),
      new T.LineBasicMaterial({color:0xb5e9d3,transparent:true,opacity:.118,depthWrite:false})));
    lattice.renderOrder=1;
    const slice=this.slice=group(this.group,'z section');
    const board=mesh(slice,new T.PlaneGeometry(720,242),new T.MeshBasicMaterial({
      color:0xbbe9d7,side:T.DoubleSide,transparent:true,opacity:.035,depthWrite:false}),false,false);
    board.position.y=-121;
    const grid=[];
    for(let j=0;j<12;j++){
      const y=-j*22;
      grid.push(V(-360,y,0),V(360,y,0));
    }
    for(let i=-8;i<=8;i++)grid.push(V(i*44,0,0),V(i*44,-242,0));
    const meshLines=put(slice,new T.LineSegments(new T.BufferGeometry().setFromPoints(grid),
      new T.LineBasicMaterial({color:0xa5e0ce,transparent:true,depthWrite:false,opacity:.11})));
    meshLines.renderOrder=2;
  }
  sample(x,y,z){
    const i=Math.round((x-origin[0])/step),j=Math.round((y-origin[1])/step),k=Math.round((z-origin[2])/step);
    return this.field[i+nx*j+plane*k]??-1;
  }
  update(nest,xray=false,soil='sand',t=0,cut=180) {
    const u=this.uniforms;
    this.slice.visible=xray&&cut<86;this.slice.position.z=cut;
    const material=xray?this.glass:this.material;
    if(this.shell)this.shell.material=material;
    u.crystal.value=+xray;u.clay.value=+(soil==='clay');u.clock.value=t;u.cut.value=cut;
    const tips=[u.tip,u.tip2,u.tip3];
    for(let i=0;i<tips.length;i++){
      const edge=nest.edges[nest.sites[i]];
      const face=edge&&nest.face(edge);
      if(face)tips[i].value.set(X(face.x),Y(face.y),face.z);
      else tips[i].value.set(0,500,0);
    }
    if(this.version===nest.revision && this.nest===nest)return;
    this.version=nest.revision;this.nest=nest;
    this.field??=new Float32Array(nx*ny*nz);
    this.index??=new Int32Array(nx*ny*nz);
    this.base??={field:new Float32Array(nx*ny*nz),lo:new Int32Array(ny*nz),hi:new Int32Array(ny*nz)};
    const body=volume(nest,this.field,this.index,this.base);
    if(this.shell){this.shell.geometry.dispose();this.shell.geometry=body;}
    else this.shell=mesh(this.window,body,material,false,false);
  }
}
