(() => {
  'use strict';
  const {paint}=Pixel, S=Sprites;
  const {W,HOLE}=Eco;
  const greens=[
    ['#275536','#498f37','#7cba32','#c3e347'],
    ['#18533e','#307a42','#4da940','#94d744'],
    ['#39622e','#639b27','#9fc533','#dfeb53'],
    ['#1f5836','#4b8530','#77ab28','#c1d944']
  ];
  function leaf(p,x,y,dx,dy,w,colors) {
    const len=Math.hypot(dx,dy),nx=-dy*w/len,ny=dx*w/len;
    const curve=-len*.136;
    function edge(sign) {
      return Array.from({length:13},(_,i)=>{
        const t=i/12,k=Math.sin(Math.PI*t),v=k*sign*(.76+.4*t);
        return [x+dx*t+nx*v,y+dy*t+curve*k+ny*v];
      });
    }
    const a=edge(-1),b=edge(1);
    p.poly([...a,...b.slice().reverse()],colors[0]);
    for (let i=0;i<12;++i) {
      for (const list of [a,b]) p.line(...list[i],...list[i+1],colors[0]);
    }
    const mid=edge(0);
    const left=dx>0?-1:1;
    p.poly([...edge(left*.83),...mid.slice().reverse()],colors[2]);
    p.poly([...edge(-left*.79),...mid.slice().reverse()],colors[1]);
    for(let i=1;i<11;i++) p.line(...mid[i],...mid[i+1],colors[3]);
    if(w>=6) for(let i=3;i<9;i+=3) {
      p.line(...mid[i],...edge(.67*left)[i+1],colors[3]);
      p.line(...mid[i+1],...edge(-.67*left)[i+2],colors[2]);
    }
  }
  function tuft(p,x,y,size,style=0) {
    const n=p.int(5,8);
    for(let j=0;j<n;j++){
      const t=j/(n-1),dx=(t-.5)*size*2.45;
      const h=(.5+Math.sin(Math.PI*t)*.6)*size*(.64+p.rand()*.5);
      const m=greens[(style+j%2)%greens.length];
      const k=p.int(-3,3);
      const pts=[[x+k-2,y+1],[x+dx*.38+k-2,y-h*.68],[x+dx,y-h],
        [x+dx*.47+k+1,y-h*.66],[x+k+1,y+1]];
      p.poly(pts,m[1]);
      p.line(x+dx,y-h,x+dx*.47+k,y-h*.66,m[3]);
      p.line(x+dx*.47+k,y-h*.66,x+k,y,m[2]);
    }
  }
  function bunch(p,x,y,size,style) {
    const n=p.int(5,8);
    for(let i=0;i<n;i++){
      const a=(i/(n-1)-.5)*2.3, d=size*(.72+p.rand()*.45);
      leaf(p,x+p.int(-3,3),y,Math.sin(a)*d, -Math.cos(a)*d,p.int(3,6)*size/25,greens[(i%2+style)%4]);
    }
  }
  function stem(p,x,y,h,lean){
    const x1=x+lean*.29,y1=y-h*.6;
    p.line(x,y,x1,y1,'#3b742d',2);
    p.line(x1,y1,x+lean,y-h,'#39753a',2);
    p.line(x,y,x1,y1,'#91c036');
    p.line(x1,y1,x+lean,y-h,'#89bb37');
    if(h>12) leaf(p,x1,y1+4,-h*.32,-h*.16,h*.077,greens[1]);
    if(h>19) leaf(p,x1,y1+7,h*.4,-h*.25,h*.095,greens[0]);
  }
  const petals=[
    ['#f7c68b','#ffefce','#fffefa'],
    ['#d84d39','#ff6843','#ff9e56'],
    ['#bd5185','#fc81a0','#ffbbbd'],
    ['#8b60b3','#ad89f3','#e5c3ff'],
    ['#de7d1a','#ffbe27','#ffeb49']
  ];
  function flower(p,x,y,h,lean,r,index) {
    stem(p,x,y,h,lean);
    x+=lean; y-=h;
    const colors=petals[index];
    const n=r>=7?8:6;
    for(let i=0;i<n;i++) {
      const k=(i+.28)*6.283/n;
      const dx=x+Math.cos(k)*r*.67,dy=y+Math.sin(k)*r*.66;
      p.arc(dx,dy+1,r*.36,r*.375,colors[0]);
      p.arc(dx,dy,r*.33,r*.365,colors[1]);
      p.arc(dx,dy-.7,r*.29,r*.27,colors[2]);
    }
    p.arc(x,y+.6,r*.46,r*.39,'#c56a22');
    p.arc(x,y-.6,r*.4,r*.32,'#ffb019');
    p.arc(x-.6,y-1,r*.32,r*.228,'#ffe335');
    p.dot(x-1,y-2,'#fff886');
  }
  function lupine(p,x,y,h,lean){
    stem(p,x,y,h,lean);
    for(let j=0;j<8;j++){
      const xx=x+lean*(1.04-j*.061)+(j%2===0?1:-1)*1.8, yy=y-h+j*1.96;
      p.arc(xx,yy,2,2,'#714a9f'); p.arc(xx,yy-1,1.6,1.4,j>3?'#9561da':'#b987f6');
      p.box(xx-1,yy-2,2,1,'#dec1ff');
    }
  }
  function rock(p,x,y,w,h,style=0){
    const palettes=[['#625344','#878070','#a29f83','#d8cd9d'],['#625347','#9c805c','#c9a379','#ffda93'],['#464046','#696463','#909381','#c5c590']];
    const [ol,base,main,hi]=palettes[style];
    p.arc(x,y,w+2,2,'#89563272');
    p.poly([[x-w,y+1],[x-w*.78,y-h*.72],[x-w*.43,y-h],[x+w*.34,y-h],[x+w*.86,y-h*.6],[x+w,y+1]],ol);
    p.poly([[x-w+1,y],[x-w*.78+1,y-h*.7],[x-w*.45,y-h+1],[x+w*.31,y-h+1],[x+w*.8,y-h*.55],[x+w-1,y]],base);
    p.poly([[x-w+1,y-1],[x-w*.7,y-h*.66],[x-w*.44,y-h+1],[x+w*.29,y-h+1],[x+w*.6,y-h*.6],[x+w*.17,y-h*.2]],main);
    p.line(x-w*.36,y-h+1,x+w*.2,y-h+1,hi);
    p.line(x-w*.37,y-h+1,x-w*.64,y-h*.68,hi);
    p.box(x,y-h*.67,w*.31,1,hi);
    p.box(x+w*.57,y-h*.24,2,1,ol);
  }
  function path(p){
    // Packed earth with clusters of flat stones and broken grassy edges.
    p.box(0,119,W,48,'#eebb67');
    for(let x=0;x<W;x++){
      const y=126+1.7*Math.sin(x*.06)+Math.sin(x*.31)+p.int(-1,1);
      const h=164+Math.sin(x*.089)*1.5+Math.cos(x*.04)*2+p.int(-1,1);
      p.box(x,118,1,y-114,'#9dbd38');
      p.box(x,y+1,1,h-y,'#f5cf79');
      p.box(x,y+5,1,h-y-7,'#f9d988');
      p.box(x,h,1,4,'#bda244');
    }
    for(let i=0;i<1100;i++) {
      const x=p.int(0,W),y=p.int(125,168);
      const color=p.pick(['#f1c46c','#f1c46c','#ffe69b','#ffecab','#edbb61']);
      const w=p.int(1,5);
      p.box(x,y,w,1,color);
      if (w>3 && i%3===0) p.box(x-1,y+1,w+2,1,color);
    }
    for(let i=0;i<66;i++){
      const x=p.int(0,W),y=p.int(129,164);
      p.box(x,y,3,1,'#d09946');
      p.box(x-1,y-1,3,1,'#ecb565'); p.box(x,y-2,2,1,'#fff1ab');
      if(i%2===0) p.dot(x+4,y+1,'#dca95c');
    }
    for(let i=0;i<125;i++){
      const x=p.int(0,W),y=p.int(121,128), w=p.int(2,12);
      p.arc(x,y,w,1,p.pick(['#96be39','#adb936','#b4cc3e','#c4d24a','#e4dd68']));
    }
  }
  function rim(p) {
    // The grass roots mark the transition from the surface to the soil.
    for(let x=0;x<W;x++){
      const y=Math.round(163+Math.sin(x*.089)*1.5+Math.cos(x*.04)*2);
      const lip=Math.round(6+1.8*Math.sin(x*.23)+1.2*Math.sin(x*.11))+p.int(0,2);
      p.box(x,y,1,lip+5,'#7f482c');
      p.box(x,y,1,lip+2,'#52422d');
      p.box(x,y,1,lip,'#57712d');
      p.box(x,y,1,lip*.68,'#82a92a');
      p.box(x,y,1,2,'#b4d83e');
      if (p.rand()<.2) p.box(x,y-1,1,p.int(3,5),'#d0e744');
    }
    for (let i=0;i<82;i++){
      const x=p.int(0,W),y=166+Math.sin(x*.089)*1.5+Math.cos(x*.04)*2;
      if(i%4===0) p.line(x,y+2,x+p.int(-3,3),y+p.int(6,12),'#38462a',2);
      p.box(x,y,p.int(2,6),2,p.pick(['#96b528','#4f8128','#588827','#9cb529']));
    }
    for(let x=-2;x<W;x+=p.int(3,10)){
      const y=164+Math.sin(x*.089)*1.5+Math.cos(x*.04)*2;
      if (Math.abs(x-HOLE)>29) tuft(p,x,y,p.int(3,9),2);
    }
    for (const [x,y,w] of [[0,163,27],[27,167,12],[74,163,9],[198,164,14],[256,162,9],[454,166,9],[612,166,13],[690,161,15],[716,162,31]]) {
      bunch(p,x,y,w,1);
    }
    for (const [x,y,r] of [[24,166,3],[32,162,2],[204,163,3],[610,164,3],[683,164,3],[694,163,2]]) flower(p,x,y,r*3,-1,r,0);
  }
  function front() {
    return paint(W,190,p=>{
      path(p);
      for(let i=0;i<55;i++) tuft(p,p.int(0,W),p.int(121,126),p.int(4,12),p.int(0,2));
      for (const a of [[0,129,63,1],[27,129,39,0],[84,123,24,2],[113,121,14,1],[199,123,22,0],
        [230,122,15,3],[296,123,18,2],[392,120,15,3],[423,123,28,0],[536,126,23,2],[580,122,21,0],
        [629,120,29,0],[697,128,42,1],[718,129,58,0]]) bunch(p,...a);
      for(const a of [[38,128,19,13,2],[59,127,11,8,0],[90,127,8,6,1],[170,125,12,7,1],[273,123,9,5,0],
        [403,124,19,14,0],[390,125,9,6,1],[503,123,8,4,1],[590,126,10,7,0],[634,125,20,14,0],
        [667,128,32,19,2],[687,130,13,8,0]]) rock(p,...a);
      for (const a of [[82,125,22,5,5,4],[118,123,31,-5,7,0],[136,124,23,5,5,0],
        [188,123,34,4,8,0],[201,122,24,9,6,4],[226,121,14,3,4,0],[284,121,20,3,5,2],[296,123,16,7,4,2],
        [398,120,23,-10,5,4],[430,122,32,7,8,1],[447,124,21,8,5,1],[549,124,27,-3,6,0],[569,123,18,2,5,0],
        [611,123,34,1,8,4],[622,123,24,9,5,4],[689,126,37,-14,8,0],[704,128,31,-4,6,0]]) flower(p,...a);
      for (const a of [[16,121,52,-6],[27,123,43,-5],[155,124,22,0],[241,123,33,-7],[250,123,26,-1],
        [410,118,30,-5],[581,121,44,-6],[589,121,35,1],[650,119,25,-2]]) lupine(p,...a);
      // Red-capped mushrooms and clover, growing outside the foraging strip.
      p.paste(S.mushroom,34,88,42,38);
      p.paste(S.mushroom,62,105,25,23,true);
      p.paste(S.mushroom,488,102,26,23,true);
      p.paste(S.mushroom,506,111,17,15);
      for(const a of [[22,132,23,1],[53,129,8,0],[80,126,12,2],[158,125,10,2],[214,125,14,2],
        [270,126,10,1],[406,127,13,1],[474,124,11,2],[518,125,8,1],[579,126,11,3],[647,127,14,1],
        [689,132,22,0],[719,135,35,1]]) bunch(p,...a);
      for(let i=0;i<125;i++){
        const x=p.int(0,W),y=p.int(123,129);
        if(i%3===0) tuft(p,x,y,p.int(2,6),2);
        p.box(x,y,p.int(1,5),1,p.pick(['#bdd545','#79ac30','#a4c63a','#badd52']));
      }
      for(const [x,y,r] of [[6,139,13],[17,130,6],[310,126,5],[476,128,6],[646,129,5],[709,132,7]]) rock(p,x,y,r,r*.54,1);
    },139);
  }
  function hill(p,x,y,open) {
    p.seed=666;
    p.arc(x+3,y+3,32,6,'#b56f3650');
    p.arc(x,y+1,29,6,'#ae5a29');
    p.arc(x,y-1,27,7,'#d9843e');
    p.arc(x,y-3,23,8,'#f1a154');
    p.arc(x,y-5,18,6,'#ffc16b');
    if (open) {
      p.arc(x,y-2,15,5,'#a8582d');
      p.arc(x,y-1,13,4,'#562f29');
      p.arc(x,y,10,3,'#352332');
      p.arc(x,y+2,14,2,'#e99843',y+2);
    }
    for (let j=0;j<44;j++){
      const dx=p.int(-30,30),dy=p.int(-11,7);
      if (Math.hypot(dx/31,dy/10)>1.14 || (open && Math.hypot(dx/15,dy/6)<1)) continue;
      p.box(x+dx,y+dy,p.int(1,3),2,p.pick(['#e29c4a','#ffcf79','#c87531']));
    }
  }
  globalThis.Garden={front,rim:()=>paint(W,190,rim),hill,leaf,tuft,bunch,flower};
})();
