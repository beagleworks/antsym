(() => {
  'use strict';
  const {W,H,HOLE}=Eco;
  const {paint,mix}=Pixel;
  const strata=[
    ['#a25a37','#b76738','#86412d','#71372b','#cc7744'],
    ['#8d472f','#9a5234','#743a2d','#63302a','#b35f39'],
    ['#7d3f30','#894630','#6a352e','#582c2b','#a0583c'],
    ['#70382f','#7b3c30','#62302a','#51292a','#965036'],
    ['#62302d','#6c332e','#552c2b','#45232a','#84412f'],
    ['#512929','#5a2d2b','#48252a','#3e2027','#673331'],
    ['#40232a','#482428','#371e26','#301e28','#5d2a2c']
  ];
  function band(x,y) {
    const d=y-169+Math.sin(x/70)*6+Math.sin(x/21)*4+Math.sin(x/11)*2;
    return d<27?0:d<62?1:d<103?2:d<146?3:d<190?4:d<222?5:6;
  }
  function stone(p,x,y,w,h,colors){
    const [edge,low,mid,hi,tint]=colors;
    const pts=[[-1,-.11],[-.65,-.8],[-.23,-1],[.5,-.81],[1,-.1],[.82,.58],[.34,.95],[-.42,.91],[-.88,.52]];
    const scale=(t,offset=0,shift=0)=>pts.map(([dx,dy])=>[x+Math.round(dx*w*t)+offset,y+Math.round(dy*h*t)+shift]);
    p.poly(scale(1.07,0,2),'#361b2544');
    p.poly(scale(1.06),edge);
    p.poly(scale(.94),low);
    p.poly(scale(.8,-.4,-h*.16),mid);
    const a=scale(.74,-.68,-h*.2);
    p.poly([a[0],...a.slice(1,5),[x+w*.08,y-h*.2],[x-w*.54,y]],hi);
    if (w>6) {
      p.line(...a[1],...a[2],tint);
      p.box(x-w*.28,y-h*.65,2,1,tint);
      p.line(x+w*.5,y+h*.4,x+w*.62,y,low);
      p.line(x-w*.64,y+h*.22,x-w*.33,y+h*.53,low);
    }
  }
  function root(p,x,y,length,w,angle) {
    const dir=angle>0?1:-1;
    let t=angle,xx=x,yy=y;
    for (let i=0;i<length;i++){
      t=Eco.clamp(t+(p.rand()-.51)*.5,-1.26,1.26);
      const nx=xx+Math.sin(t)*2.3,ny=yy+Math.cos(t)*2.3;
      const radius=Math.max(1,Math.round(w*(1-i/length)));
      p.line(xx+1,yy+2,nx+1,ny+2,'#512b28',radius+1);
      p.line(xx,yy,nx,ny,'#713625',radius+1);
      p.line(xx,yy,nx,ny,radius>1?'#bc7139':'#bb6d3e',radius);
      if(radius>=2) p.line(xx,yy,nx,ny,'#db8f49');
      if (i>=3 && i<length*.78 && w>=2 && p.rand()<.16) {
        root(p,nx,ny,Math.ceil((length-i)*.54),w*.52,(p.rand()>.42?-dir:dir)*p.rand()*1.42);
      }
      xx=nx; yy=ny;
    }
  }
  function fossil(p,x,y) {
    let last=null;
    for (let j=0;j<3;j++) {
      const c=['#452527','#935438','#b4714b'][j];
      for(let i=0;i<46;i++) {
        const a=i*.266,r=13-i*.26;
        const xx=x-Math.cos(a)*r,yy=y+Math.sin(a)*r*.85;
        if (i>0) p.line(...last,xx,yy,c,j===0?4:j===1?3:1);
        if (i%4===0 && j===2) p.line(xx,yy,xx+2*Math.cos(a),yy-3*Math.sin(a),c);
        last=[xx,yy];
      }
    }
  }
  function soil(){
    return paint(W,H,p=>{
      p.box(0,165,W,H-165,strata[0][0]);
      for(let x=0;x<W;x+=2){
        let before=0;
        const jitter=p.int(-2,2);
        for(let y=169;y<H;y+=2){
          const idx=band(x,y+jitter);
          if (idx!==before){
            p.box(x,y,2,H-y,strata[idx][0]);
            before=idx;
          }
        }
      }
      // Broad angular clods, then finer washed-out grains and isolated pebbles.
      for(let j=0;j<880;j++){
        const x=p.int(0,W),y=p.int(173,H),w=p.int(3,17),h=p.int(2,9);
        const colors=strata[band(x,y)];
        const col=p.pick([colors[1],colors[2],colors[2],colors[0]]);
        p.poly([[x-w,y],[x-w*.7,y-h*.6],[x+w*.2,y-h],[x+w,y-h*.3],
          [x+w*.9,y+h*.2],[x+w*.45,y+h*.45],[x-w*.3,y+h]],col+'74');
      }
      for(let i=0;i<4500;i++) {
        const x=p.int(0,W),y=p.int(170,H),s=strata[band(x,y)];
        const c=p.pick([s[1],s[2],s[1],s[1],s[2],s[3],s[4]]);
        const w=p.pick([1,1,1,2,2,3,4,5]);
        p.box(x,y,w,1,c);
        if (w>2) p.box(x+1,y-1,w-1,1,c);
        if (w>=4) {
          p.box(x+1,y+1,w-2,1,s[2]);
          p.dot(x-2,y+1,c);
        }
      }
      const palettes=[
        ['#502825','#69362c','#864632','#9a5236','#bb6d41'],
        ['#472429','#5e2d29','#713b30','#884633','#a65c3d'],
        ['#3c2229','#4b2829','#5c302d','#723b31','#864734'],
        ['#3d2129','#48262b','#532d2b','#5e302e','#76382f'],
        ['#43232a','#543131','#6f4740','#885543','#995f45']
      ];
      for (let i=0;i<183;i++) {
        const x=p.int(0,W),y=p.int(176,H),w=p.int(2,6);
        stone(p,x,y,w,w*p.pick([.49,.63,.8]),palettes[clampBand(y)]);
      }
      function clampBand(y){return Eco.clamp(Math.floor((y-177)/65),0,3);}
      for(const [x,y,w,h,c] of [[7,212,21,12,0],[36,199,8,6,0],[104,231,22,13,4],[121,236,6,5,1],
        [273,192,14,8,0],[543,198,11,6,0],[624,218,18,11,0],[638,217,7,4,1],[679,287,28,17,4],
        [700,271,12,10,1],[609,347,24,13,2],[592,355,7,5,2],[569,318,13,6,2],[418,275,15,9,1],
        [295,350,13,8,2],[354,345,5,4,2],[353,362,18,11,2],[183,283,13,7,1],[29,316,29,15,4],[49,334,10,6,2],
        [135,356,13,7,2],[425,394,30,12,3],[674,375,15,9,3]]) stone(p,x,y,w,h,palettes[c]);
      for(let x=2;x<W;x+=p.int(6,29)){
        if(Math.abs(x-HOLE)>20) root(p,x,168,p.int(3,15),p.int(1,2),(p.rand()-.5)*2);
      }
      for(const a of [[36,166,49,5,.62],[148,166,33,3,-.25],[263,166,23,4,-.59],[414,167,34,3,.45],
        [564,166,31,4,-.8],[680,166,51,5,-.4],[717,168,18,3,.06]]) root(p,...a);
      fossil(p,94,341);
    },860);
  }
  globalThis.Soil={soil,stone};
})();
