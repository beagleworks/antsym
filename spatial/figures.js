/* Hand-built voxel figures. The cells are for appearance only. The
   centre, pitch, yaw, rhythm of steps and carried item come from the ant. */
import {T,V,shade,Batch} from './kit.js';

// Stable colours in all weathers. There is no black underside when an
// ant turns in a shaft. Each cell face has its own baked paper shade.
export const ink=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const tones={
  worker:[0x328fb5,0x45beda,0x75dff0,0xc8f8ff],
  queen:[0xc85b74,0xf17b84,0xffaf98,0xffe3b2],
  fresh:[0x349f94,0x51cfb7,0x97eacf,0xd7ffe6]
};
const cream=0xfff4d4,sun=0xffc14a;

function sculpt(build,size=.65){
  const clay=new Map(),b=new Batch();
  const key=(x,y,z)=>x+y*64+z*4096;
  function dot(x,y,z,color){
    clay.set(key(x,y,z),{x,y,z,color});
  }
  function block(x0,x1,y0,y1,z0,z1,color){
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)dot(x,y,z,color);
  }
  build(dot,block);
  // Each outward face goes into a plane. Join rectangular areas of
  // identical colour, skipping hidden faces between touching blocks.
  for(let axis=0;axis<3;axis++)for(const dir of [1,-1]){
    const u=(axis+1)%3,v=(axis+2)%3,n=dir*[1,64,4096][axis];
    const light=axis===1?(dir===1?1.12:.82):axis===0?.89:1;
    const slices=new Map();
    for(const [i,p] of clay){
      if(clay.has(i+n))continue;
      const xyz=[p.x,p.y,p.z],d=xyz[axis];
      if(!slices.has(d))slices.set(d,new Map());
      slices.get(d).set(64*(xyz[v]+32)+xyz[u]+32,p.color);
    }
    for(const [d,tiles] of slices){
      for(const k of Array.from(tiles.keys()).sort((a,b)=>a-b)){
        if(!tiles.has(k))continue;
        const color=tiles.get(k),tone=shade(color,light);
        let w=1,h=1;
        while(tiles.get(k+w)===color)w++;
        outer:for(;;h++)for(let j=0;j<w;j++)if(tiles.get(k+h*64+j)!==color)break outer;
        for(let j=0;j<h;j++)for(let t=0;t<w;t++)tiles.delete(k+j*64+t);
        function corner(i,j){
          const p=[0,0,0];
          p[axis]=d+dir*.5;p[u]=(k%64)-32.5+i;p[v]=Math.floor(k/64)-32.5+j;
          return V(...p).multiplyScalar(size);
        }
        const a=corner(0,0),bb=corner(w,0),cc=corner(w,h),dd=corner(0,h);
        if(dir>0)b.quad(a,bb,cc,dd,tone);
        else b.quad(a,dd,cc,bb,tone);
      }
    }
  }
  return b.geometry();
}

export function antBody(kind){
  const [edge,blue,light,glint]=tones[kind],queen=kind==='queen';
  return sculpt((dot,block)=>{
    // Blocky gaster, narrow petiole and a short ivory thorax. The
    // shoulders are stepped in three dimensions, including the top view.
    const rear=queen?-11:-10;
    block(rear+1,-5,-2,1,-2,2,blue);
    block(rear,-4,-1,0,-1,1,blue);
    block(rear+2,-6,-1,0,-3,3,light);
    block(rear+2,-6,2,2,-1,1,light);
    block(rear+2,-6,-3,-3,-1,1,edge);
    block(rear+1,-5,1,1,-2,2,light);
    block(rear+2,-7,2,2,-1,0,glint);
    block(-4,-2,-1,0,-1,1,edge);
    block(-2,1,-2,1,-1,1,cream);
    block(-1,0,-1,0,-2,2,cream);
    block(-1,0,2,2,-1,1,queen?sun:glint);
    block(2,3,-1,0,-1,1,edge);
    // Head. The two small highlights are fixed, with no blink or smile.
    block(4,8,-2,3,-2,2,blue);
    block(3,9,-1,2,-1,1,blue);
    block(4,8,-1,2,-3,3,blue);
    block(5,7,4,4,-1,1,light);
    block(5,7,3,3,-2,2,light);
    block(5,6,4,4,-1,0,glint);
    for(const sign of [-1,1]){
      dot(5,2,3*sign,light);
      dot(7,1,3*sign,cream);
      dot(7,0,3*sign,cream);
      // Antennae are small stepped corners, never long flexible lines.
      dot(8,4,sign,edge);dot(8,5,sign,edge);
      dot(9,5,sign,edge);dot(9,5,sign*2,edge);
      dot(10,5,sign*2,queen?sun:glint);
      if(queen)dot(5,4,sign,cream);
    }
    if(queen)for(let z=-3;z<=3;z++){
      const high=Math.abs(z)<2?2:Math.abs(z)<3?1:0;
      block(-8,-8,-high-1,high,z,z,sun);
    }
  });
}

export function feet(parity){
  return sculpt((dot,block)=>{
    for(const side of [-1,1])for(let i=-1;i<=1;i++){
      if((i===0?1:-1)*side!==parity)continue;
      const x=i*2,z=side*2;
      dot(x,-2,z,0xf6fcff);
      dot(x,-3,z,0xb4d8e0);
      dot(x+i,-3,z,0xb4d8e0);
      dot(x+i,-3,z+side,0xb4d8e0);
      dot(x+i,-4,z+side,0xc1dee6);
      dot(x+i+1,-4,z+side,0xffffff);
    }
  });
}

export function bellyBand(){
  return sculpt((dot,block)=>{
    for(let z=-3;z<=3;z++){
      const high=Math.abs(z)<2?2:Math.abs(z)<3?1:0;
      block(-8,-7,-high-1,high,z,z,0xffffff);
    }
  },.683);
}

// A folded paper direction sign. Contrasting edges and the V-shaped
// notch distinguish a pointer from a body, even when it is stationary.
export function pointer(kind){
  const [dark,base,light,shine]=tones[kind];
  const b=new Batch(),point=(x,y,z=0)=>V(x,y,z);
  const nose=point(6.2,0,.1),mid=point(-1.6,0,1.25);
  const tail=point(-3.35,0,.02);
  const left=point(-5.1,4.15),right=point(-5.1,-4.15);
  const rim=0xffffff;
  b.tri(point(7.6,0,-.07),point(-6.4,5.46,-.07),point(-2.45,0,-.07),rim);
  b.tri(point(7.6,0,-.07),point(-2.45,0,-.07),point(-6.4,-5.46,-.07),rim);
  b.tri(nose,left,mid,base,light,light);
  b.tri(nose,mid,right,dark);
  b.tri(mid,left,tail,shine);
  b.tri(mid,tail,right,base);
  return b.geometry();
}

// Bright squares mark loads. A lighter bevel is painted into the mesh.
export function crumb(){
  return sculpt((dot,block)=>{
    block(-1,1,-1,1,-1,1,0xffffff);
    block(-1,1,-1,-1,-1,1,0xf1d2c1);
  },.96);
}

// Nursery tiles have a light stepped border. Stored food has a square
// footprint and a small highlight, so neither reads as a moving token.
export function tile(stock=false){
  return sculpt((dot,block)=>{
    block(-2,2,-1,1,-2,2,0xffffff);
    block(-1,1,2,2,-1,1,0xffffff);
    block(-1,1,-2,-2,-1,1,0xf3d8c5);
    block(-2,2,-1,-1,-2,2,0xf3d8c5);
    if(stock){
      block(-2,2,-2,-2,-2,2,0xebc5ad);
      block(-2,2,2,2,-2,2,0xffead3);
      block(-1,0,2,2,0,1,0xffffff);
    }else{
      block(-2,2,1,1,-2,2,0xfff3dd);
      block(-1,1,1,2,-1,1,0xffffff);
    }
  },.4);
}
