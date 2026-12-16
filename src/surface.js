(() => {
  'use strict';
  const {W,H,HOLE}=Eco, {paint}=Pixel, S=Sprites;
  const {sin,cos}=Math;
  const y=z=>209+z*1.46;
  function rosette(p,x,z,w) {
    const dark=['#256236','#337d34','#63aa30','#a3d53f'];
    const pale=['#416625','#6c9520','#a4c333','#dcec64'];
    p.arc(x+4,z+3,w*.88,w*.63,'#42552465');
    const n=p.int(6,9),phase=p.rand();
    for (let i=0;i<n;i++) {
      const theta=i*Math.PI*2/n+phase;
      const r=w*(p.rand()*.4+.65);
      Garden.leaf(p,x,z,r*cos(theta),r*sin(theta)*.9,w*.235,i%4?dark:pale);
    }
    p.arc(x,z,2,2,'#80a92d');p.dot(x-1,z-1,'#dded60',2);
  }
  function landscape() {
    return paint(W,H,p=>{
      p.box(0,0,W,H,'#8cb936');
      for(let j=0;j<350;j++) {
        const x=p.int(0,W),v=p.int(0,H/3),yy=p.rand()>.5?v:H-v;
        p.arc(x,yy,p.int(6,44),p.int(5,23),p.pick(['#7bad3280','#67a23374','#c2d94d70','#aeca4076']));
      }
      const boundaries=[];
      for(let x=0;x<W;x++){
        const xx=x/92;
        const top=92+6*sin(xx*3.8)+3*sin(xx*14)+2*cos(xx*43)+p.int(-1,1);
        const bottom=327+7*sin(xx*3)+4*cos(xx*9)+3*sin(xx*31)+p.int(-1,1);
        boundaries.push([top,bottom]);
        for(const [i,color] of [[21,'#9dc535'],[14,'#b4ce3d'],[7,'#cfca45'],[3,'#dbb552'],[0,'#efbf64'],[-9,'#f2cc72'],[-15,'#f4d57f']]) {
          p.box(x,top-i,1,bottom-top+2*i,color);
        }
      }
      for(let i=0;i<520;i++){
        const x=p.int(0,W),yy=p.int(110,303);
        const w=p.int(6,39),h=p.int(2,13);
        p.arc(x,yy,w,h,p.pick(['#ffe1964a','#e7b25327','#ffd6842c','#ffeda530']));
      }
      for(let j=0;j<5600;j++) {
        const x=p.int(0,W-1),yy=p.int(0,H);
        const b=boundaries[x];
        if(yy<b[0] || yy>b[1]){
          if(j%5===0 && (yy<b[0]-4||yy>b[1]+8)) Garden.tuft(p,x,yy,p.int(3,9),p.int(0,3));
          else p.box(x,yy,p.int(1,4),p.int(1,2),p.pick(['#c3db49','#d6e458','#8eb935','#71a12e']));
        } else {
          p.box(x,yy,p.int(1,4),p.int(1,2),p.pick(['#f9db8b','#ffe59e','#efbe67','#f4c56b','#f1ca71']));
          if(j%14===0) {
            p.box(x,yy,p.int(2,4),1,'#daa457');
            p.box(x,yy-1,2,1,'#ffecab');
          }
        }
      }
      for (let i=0;i<180;i++){
        const x=p.int(0,W-1), b=boundaries[x], top=p.rand()>.5;
        const yy=top?b[0]-2:b[1]+3;
        const c=p.pick(['#85b12f','#bace3b','#cccb4f']);
        p.box(x,yy,p.int(3,11),2,c);
        if(i%2) Garden.tuft(p,x,yy,p.int(4,9),2);
      }
      for (let i=0;i<130;i++) {
        const x=p.int(2,W-2),yy=p.int(113,304);
        const r=p.int(2,5);
        p.arc(x,yy,r+1,r*.5,'#dea557');
        p.arc(x-1,yy-1,r,r*.5,'#f1bd6a'); p.box(x-1,yy-2,2,1,'#fff2b8');
      }
      for (let i=0;i<52;i++) {
        const x=p.int(0,W-1), yy=p.rand()<.5?p.int(5,78):p.int(356,420);
        rosette(p,x,yy,p.int(9,26));
      }
      for(const [x,yy,r] of [[7,84,27],[83,76,18],[169,82,26],[247,63,17],[411,77,21],[533,86,12],[647,82,23],[708,90,28],
         [18,342,24],[82,354,21],[191,346,28],[293,350,18],[481,352,29],[590,337,23],[675,355,17],[706,350,21]])rosette(p,x,yy,r);
      for (let i=0;i<70;i++) {
        const x=p.int(0,W-1),yy=p.rand()>.45?p.int(7,84):p.int(346,418);
        const color=p.pick([0,0,0,1,2,3,4]);
        for(let j=0;j<3;j++)Garden.flower(p,x+p.int(-12,12),yy+p.int(-6,6),p.int(3,9),p.int(-2,2),p.int(2,5),color);
      }
      for (const [x,yy,r] of [[34,61,29],[59,66,18],[630,54,34],[657,64,17],[108,327,27],[132,335,19],[543,332,29],[700,324,35]]) {
        p.arc(x+r*.5,yy+r,r*.62,r*.24,'#51412366');
        p.paste(S.mushroom,x,yy,r,r);
      }
    },50771);
  }
  function stone(p,o,fromAbove) {
    const x=o.x,v=fromAbove?y(o.z):Eco.groundY(o.z),r=o.r;
    const z=fromAbove?v:v-r*.33;
    const colors=['#4f463b','#736653','#99917b','#bfb998','#ede4b3'];
    p.arc(x+1,v+(fromAbove?r*.79:r*.2),r+3,fromAbove?9:4,'#a45c2970');
    Soil.stone(p,x,z,r*.91,r*(fromAbove?1.19:.54),colors);
    p.seed=1702+o.id*3;
    Garden.tuft(p,x+r*.76,z+r*(fromAbove?.76:.46),fromAbove?10:6,0);
    Soil.stone(p,x-r*.76,z+r*(fromAbove?.72:.43),r*.36,r*.26,colors);
    if(fromAbove) {
      p.line(x-r*.3,z-r*.85,x+2,z-r*.64,'#a49c7e');
      p.line(x+3,z-r*.64,x-1,z-r*.45,'#8d806c');
      p.arc(x+r*.4,z-r*.53,r*.23,3,'#9ca843');
      p.box(x+r*.35,z-r*.66,5,1,'#cdd355');
    }
  }
  function gate(p,open) {
    const x=HOLE,v=y(0);
    p.seed=111;
    if (!open) {
      p.arc(x,v,17,12,'#ecb663');
      p.arc(x,v-1,15,10,'#f0c478');
      for(let i=0;i<40;i++)p.box(x+p.int(-12,12),v+p.int(-7,7),p.int(1,3),1,p.pick(['#dda153','#ffe098']));
      return;
    }
    p.arc(x+3,v+4,36,29,'#be78376e');
    for(let i=0;i<94;i++) {
      const theta=6.28*i/94,d=p.int(29,35);
      p.arc(x+cos(theta)*d,v+sin(theta)*d*.8,p.int(2,5),p.int(2,4),'#b97236');
    }
    for(let i=0;i<190;i++) {
      const theta=6.28*i/190,d=p.int(18,33);
      const xx=x+cos(theta)*d,yy=v+sin(theta)*d*.8;
      p.arc(xx,yy,4,4,p.pick(['#d1833f','#e8994b','#e09a4b','#f5ae58']));
      if(i%3===0)p.box(xx,yy-3,3,2,'#ffd375');
    }
    p.arc(x,v,21,18,'#ffbc61');
    p.arc(x,v,18,15,'#a75b2e');
    p.arc(x,v-1,15,12,'#622f27');
    p.arc(x,v-2,12,9,'#34212b');
  }
  globalThis.Surface={landscape,stone,gate,y};
})();
