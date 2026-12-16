(() => {
  'use strict';
  const {W,H,clamp}=Eco;
  const {paint}=Pixel;
  // Precompute the grain at each world coordinate so nearby digging doesn't
  // move the texture on distant walls. Pack RGBA in native canvas byte order.
  const packed=hex=>new Uint32Array(new Uint8Array([hex>>>16,hex>>>8,hex,255]).buffer)[0];
  const shades=Object.fromEntries([0x502426,0x54242a,0x492127,0xb4643d,0x81382a,0x6f3327,0xeb9e52,0xad572f,0x99502f,0xffcb78,0xd17c43,0xb96737,0xcf8048,0xe09454,0xe09857,0xeeaa64,0xf4b971,0xfac578,0xf2b26b,0xffd68b,0xffcd7f,0xe69954,0xe79750,0xec9f58,0xd98a4b,0xb86c39,0x623026,0x743126,0xa95a34]
    .map(n=>['#'+n.toString(16),packed(n)]));
  shades['#3f1d2544']=new Uint32Array(new Uint8Array([63,29,37,68]).buffer)[0];
  const texture=new Float32Array(W*H), decorations=[], rng={seed:302};
  const random=()=>Eco.random(rng);
  for(let y=151;y<384;y++)for(let x=1;x<W-1;x++)
    texture[y*W+x]=.42*Math.sin(x*.89+y*.48)+.5*Math.cos(x*.38-y*.74)+.4*(random()-.5);
  const chips=[0xffd68b,0xffcd7f,0xe69954,0xe79750,0xec9f58,0xd98a4b].map(packed);
  for(let i=0;i<11500;i++) {
    const x=2+Math.floor(random()*(W-6)), y=160+Math.floor(227*random());
    decorations.push([x+y*W,[1,1,1,2,2,2,3,4][(random()*8)|0],chips[(random()*6)|0],random()<.4]);
  }
  const completed=new WeakMap();
  // A signed depth field blends rooms and hand-excavated passages. The top of
  // each cut is shaded more heavily so a tunnel reads as a recess in the soil.
  function cast(nest){
    return paint(W,H,p=>{
      const previous=completed.get(nest);
      const reuse=previous?.count===nest.completed;
      const field=reuse?previous.data.slice():new Float32Array(W*H).fill(-40);
      function hollow(x,y,rx,ry,seed,room) {
        if(rx<.3 || ry<.3) return;
        const minX=Math.max(0,Math.floor(x-rx-9)),maxX=Math.min(W-1,Math.ceil(x+rx+9));
        const minY=Math.max(0,Math.floor(y-ry-9)),maxY=Math.min(H-1,Math.ceil(y+ry+9));
        for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++){
          const dx=(xx-x)/rx,dy=(yy-y)/ry;
          let d=(1-Math.sqrt(dx*dx+dy*dy))*ry;
          if(room){
            d+=Math.sin(xx*.18+seed)*.97+Math.cos(yy*.38+seed+xx*.06)*.86;
            d+=Math.sin(yy*.17+xx*.061)*1.35;
          }
          const i=xx+yy*W;
          if(d>field[i]) field[i]=d;
        }
      }
      function carve(e) {
        if(e.progress<=0) return;
        const end=e.len*Math.min(1,e.progress*1.4);
        for(const pos of e.path) {
          if(pos.d>end) break;
          const w=e.width+.6*Math.sin(pos.d*.25)+.7*Math.sin(pos.d*.1+e.b*4);
          hollow(pos.x,pos.y,w,w,0,false);
        }
        if(e.progress<1 && e.progress>.715 && e.b!==0) {
          const s=clamp((e.progress-.715)/.285,0,1);
          const r=nest.rooms[e.b];
          hollow(r.x,r.y,e.width+(r.rx-e.width)*s,e.width+(r.ry-e.width)*s,r.id,true);
        }
      }
      if(!reuse) {
        for(const e of nest.edges) if(e.progress===1) carve(e);
        for(const r of nest.rooms) if(r.open && r.type!=='exit') hollow(r.x,r.y,r.rx,r.ry,r.id,true);
        completed.set(nest,{count:nest.completed,data:field.slice()});
      }
      if(nest.active) carve(nest.active);
      const img=p.g.createImageData(W,H),pixels=new Uint32Array(img.data.buffer);
      for(let y=151;y<384;y++) for(let x=1;x<W-1;x++){
        const i=x+y*W, f=field[i];
        if (f<-7) continue;
        const rough=texture[i];
        const d=f+rough, up=field[i-W*3], down=field[i+W*3];
        const top=down>up+1, base=up>down+1;
        const floor=field[i-W*5]<-.3;
        let color=null;
        if (d<-4) color=base&&d>-6?'#3f1d2544':null;
        else if(d<-2) color=base?'#502426':'#54242a';
        else if(d<-.5) color=top?'#492127':base?'#b4643d':'#81382a';
        else if(d<1) color=top?'#6f3327':base?'#eb9e52':'#ad572f';
        else if(d<2.4) color=top?'#99502f':base?'#ffcb78':'#d17c43';
        else if(d<4 && top) color='#b96737';
        else if(top && (d<5.2 || floor)) color='#cf8048';
        else if(top && d<6.8) color='#e09454';
        else if(d<5 && !base) color='#e09857';
        else if(d>=8 && d<12 && top) color='#eeaa64';
        else if(d>12 && down>=up-3) color='#f4b971';
        else if(base && d<4.5) color='#fac578';
        else color='#f2b26b';
        if (color) pixels[i]=shades[color];
      }
      for(const [j,w,color,chip] of decorations) {
        const f=field[j];
        if(f>4.5 && field[j-4*W]>0) {
          for(let k=0;k<w;k++)pixels[j+k]=color;
          for(let k=1;k<w-1;k++)pixels[j+k-W]=color;
          if(w===4 && chip) pixels[j+1+W]=pixels[j+2+W]=shades['#e09454'];
        } else if (f<1 && f>-2) {
          pixels[j]=chip?shades['#a95a34']:shades['#623026'];
        }
      }
      p.g.putImageData(img,0,0);
    },302);
  }
  globalThis.Earth={soil:Soil.soil,cast};
})();
