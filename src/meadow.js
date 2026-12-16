(() => {
  'use strict';
  const {paint,mix}=Pixel;
  const W=Eco.W, S=Sprites, TAU=Math.PI*2;
  function sky(p) {
    for(let y=0;y<135;y+=3)
      p.box(0,y,W,3,mix('#5bc8f2','#dcf6de',Math.min(1,y/105)));
    for(let i=0;i<29;i++){
      const x=p.int(0,W), y=p.int(20,89);
      p.box(x,y,p.int(6,43),1,'#ffffff36');
      if(i%4===0) p.box(x-7,y+2,10,1,'#ffffff44');
    }
  }
  function cloud(p,x,y,k) {
    const shape=[[-45,-3,12,4],[-28,-8,18,9],[-14,-13,13,13],[2,-16,17,16],
      [14,-9,15,12],[29,-7,17,8],[45,-2,13,4]];
    for(const [dx,dy,w,h] of shape) {
      p.arc(x+dx*k,y+dy*k,w*k,h*k,'#d4f1f5',0,y);
    }
    p.box(x-51*k,y,107*k,k,'#d4f1f5');
    for(const [dx,dy,w,h] of shape)
      p.arc(x+(dx-2)*k,y+(dy-3)*k,w*k,h*k,'#fffef0',0,y-5*k);
    for(const [dx,dy,w,h] of [[-52,-4,10,3],[-23,-7,11,5],[28,-5,15,4],[49,-4,8,3]])
      p.arc(x+dx*k,y+dy*k,w*k,h*k,'#fffef0',0,y-3*k);
    p.box(x-29*k,y+1,42*k,2*k,'#e4faf6');
    p.box(x-73*k,y-2*k,14*k,2*k,'#fffef0');
    p.box(x+57*k,y-2*k,10*k,2*k,'#fffef0');
    p.box(x+47*k,y+4*k,27*k,k,'#ddf2f3');
    p.box(x+68*k,y-9*k,9*k,k,'#fffcea');
  }
  function ridge(p,x0,y0,w,h,colors) {
    for(let x=-w;x<=w;x+=2) {
      const y=y0-h*Math.pow(Math.max(0,1-Math.pow(x/w,2)),2)+1.4*Math.sin(x/9)+1.2*Math.cos(x/5);
      p.box(x+x0,y,2,131-y,colors[0]);
      if(x<0) p.box(x+x0,y,2,((x+w)/w)*5+1,colors[1]);
    }
  }
  function trees(p) {
    for(const [x,y,w,h] of [[8,110,106,49],[116,116,150,46],[218,117,109,39],[424,117,123,50],[503,115,135,37],[650,110,139,53]])
      ridge(p,x,y,w,h,['#9cddcf','#b5e9d5']);
    for(const [x,w,h] of [[-13,226,31],[262,140,23],[505,161,29],[700,219,25]])
      ridge(p,x,114,w,h,['#70c9ae','#8cdcb2']);
    // A broken distant tree line.
    for(let i=0;i<180;i++){
      const x=p.int(0,W), y=103+6*Math.sin(x/46)+p.int(-4,2);
      const h=p.int(5,16);
      p.poly([[x-5,y+5],[x,y-h],[x+5,y+5]],'#62baa0');
      p.arc(x+5,y,5,p.int(4,8),'#62baa0');
    }
    for(let x=-2;x<W+12;x+=p.int(3,11)) {
      const y=103+Math.sin(x/46)*7+p.int(-3,2), rx=p.int(5,14);
      p.arc(x,y,rx,rx,'#55b098');
      p.box(x-rx,y,rx*2,126-y,'#55b098');
      p.arc(x-3,y-2,rx-2,rx-3,'#75c495',0,y-2);
    }
    for (let i=0;i<30;i++) {
      const x=p.int(0,W),y=p.int(108,120);
      p.arc(x,y,30,10,'#a2d874');
    }
    p.box(0,119,W,18,'#add960');
  }
  // Wavy silhouettes and clustered leaf planes keep the tree crowns legible
  // without relying on scaled bitmaps or per-pixel noise.
  function canopy(p,x,y,w,h,palette,roughness=1) {
    const clumps=[];
    for(let i=0;i<Math.max(10,w*.48);i++) {
      const a=TAU*p.rand(), d=Math.sqrt(p.rand());
      const xx=x+Math.cos(a)*w*d, yy=y+Math.sin(a)*h*d, r=p.int(5,11)*roughness;
      clumps.push([xx,yy,r]);
    }
    p.arc(x,y,w,h,palette[0]);
    clumps.sort((a,b)=>b[1]-a[1]);
    for (const [xx,yy,r] of clumps) {
      p.arc(xx,yy,r,r*.85,palette[0]);
      if(yy<y+h*.44) {
        p.arc(xx-1,yy-3,r,r*.75,palette[1]);
        p.arc(xx-2,yy-5,r*.75,r*.5,palette[2]);
        for(let j=0;j<4;j++) {
          const xx2=xx+p.int(-r,r*.6), yy2=yy+p.int(-r,1);
          const c=p.pick([palette[2],palette[3],palette[1]]);
          p.box(xx2,yy2,p.int(2,4),2,c);
          p.box(xx2-1,yy2+1,2,2,c);
        }
      }
    }
  }
  function vegetation(p) {
    const far=['#388b75','#51a96f','#77bf5b','#ace165'];
    const mid=['#276258','#358658','#54a747','#83c843'];
    const near=['#194f46','#236947','#399248','#62b43f'];
    for(const [x,y,w,h] of [[60,102,78,20],[146,116,48,17],[284,120,44,11],[471,123,47,10],[619,102,69,22],[690,91,53,34]]) canopy(p,x,y,w,h,far,.84);
    for (const [x,y,w,h] of [[-5,104,52,38],[120,128,64,18],[376,133,19,15],[559,128,31,14],[725,110,102,16]]) canopy(p,x,y,w,h,mid);
    for (const [x,y,w,h] of [[-12,122,55,19],[713,109,39,30],[92,128,26,12]]) canopy(p,x,y,w,h,near,.82);
    for(let x=-5;x<W;x+=p.int(1,4)) {
      const top=p.int(111,124)+Math.sin(x/35)*3, h=p.int(4,13);
      const c=p.pick(['#aace43','#8fbf40','#92cf47','#cce85d','#a7d64a','#8dc744']);
      p.line(x,top,x+p.int(-4,4),top+h,c,p.int(1,2));
    }
    for(let i=0;i<41;i++) {
      const x=p.int(10,706),y=p.int(104,120);
      p.line(x,y,x+1,y+9,'#7eb746');
      p.box(x-1,y,p.int(2,4),2,p.pick(['#fff7ac','#ffeb73','#ffffdb','#feda58']));
    }
  }
  function rear() {
    return paint(W,140,p=>{trees(p);vegetation(p);},784);
  }
  // Foreground blades, perennials and small objects are added in garden.js.
  globalThis.Meadow={sky:()=>paint(W,137,sky),clouds:()=>paint(W+200,114,p=>{
    cloud(p,160,71,1.38);cloud(p,276,57,.69);cloud(p,452,84,.91);
    cloud(p,642,61,.72);cloud(p,792,72,1.25);cloud(p,36,49,.59);
  }),rear,canopy};
})();
