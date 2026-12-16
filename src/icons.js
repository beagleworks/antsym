(() => {
  'use strict';
  const {paint,spr,outline}=Pixel, S=Sprites;
  const palette={
    k:'#492b26',d:'#794632',o:'#b06b35',a:'#eb8c2c',y:'#ffce32',w:'#fffce4',j:'#fff19a',
    l:'#c0dc53',g:'#78ba42',e:'#43853d',q:'#275943',p:'#78ddf5',b:'#349ac8',n:'#23618b',
    f:'#b0f7f2',r:'#fb5853',t:'#ffa190',v:'#a36ae9',h:'#eabafa',m:'#f3c980',
    i:'#98836c',c:'#d9c4a1',x:'#596074',z:'#9faec4',u:'#fbbe50'
  };
  const icon=(...rows)=>spr(rows,palette);
  const I={};
  I.inspect=paint(23,23,p=>{
    p.line(11,11,17,17,palette.k,6);
    p.line(13,13,17,17,'#a34e2a',4);
    p.line(15,13,19,17,'#ea8842',2);
    p.line(13,15,15,13,'#ffd44b',2);
    for(const [r,c] of [[8,'#412b27'],[7,'#d48832'],[6,'#ffe476'],[5,'#4a3b35'],[4,'#5ac5e4']]) p.arc(8,8,r,r,c);
    p.arc(7,7,3,3,'#86eafa');
    p.box(6,5,3,1,'#fffef7'); p.box(5,6,2,2,'#fffef7');p.dot(5,9,'#fffef7');
    p.dot(10,10,'#efffff');
  });
  I.food=I.berry=S.berry;I.honey=S.honey;I.protein=S.protein;
  I.trail=paint(24,23,p=>{
    const dot=(x,y,r,colors)=>{
      p.arc(x,y,r,r,'#493043');p.arc(x,y,r-1,r-1,colors[0]);
      if(r>2) {p.arc(x,y-1,r-1,r-2,colors[1]); p.dot(x-1,y-1,'#fffed9');}
    };
    const sky=['#1f8ead','#42ecdd'],violet=['#914eba','#db80f3'];
    p.line(4,19,9,15,'#805b67');p.line(8,15,15,16,'#805b67');
    p.line(15,16,19,11,'#805b67');p.line(19,11,14,6,'#805b67');
    dot(3,19,3,sky);dot(9,15,2,sky);dot(14,16,2,violet);dot(19,12,3,violet);dot(15,6,4,violet);
    p.stamp(2,1,['..k..','..k..','kkykk','..k..','..k..'],palette);
    p.box(21,1,1,4,'#b568c7');p.box(20,2,3,1,'#b568c7');
  });
  I.sun=paint(23,23,p=>{
    for(let j=0;j<8;j++) {
      const dx=Math.cos(j*Math.PI/4),dy=Math.sin(j*Math.PI/4);
      p.line(10+dx*8,10+dy*10,10+dx*10,10+dy*8,'#965021',2);
    }
    p.arc(11,11,7,7,'#a34f20');p.arc(11,11,6,6,'#fa9c1c');
    p.arc(11,10,5,5,'#ffcf30');
    p.box(9,6,4,1,'#fff589');p.box(8,7,2,2,'#fff685');
  });
  I.cloud=icon(
    '......kkkkkk........',
    '.....kwwwwwwkk......',
    '....kwwwwwwwwwk.....',
    '..kkwwwwwwwwwwk.....',
    '.kwwwwwwwwwwwwkkkk..',
    'kwwwwwwwwwwwwwwwwwk.',
    'kwwwwwwwwwwwwwwwwwk.',
    'kfwwwwwwwwwwwwwwffpk',
    'kpffffffwwwwwfffpppk',
    '.kppppppppppppppbbk.',
    '..kkkkkkkkkkkkkkkk..'
  );
  I.rain=paint(20,19,p=>{
    p.paste(I.cloud,0,0);
    for(let x of [4,10,16]) {p.line(x,12,x-2,16,palette.n,2); p.line(x+1,12,x-1,16,palette.b);}
  });
  I.environment=paint(25,23,p=>{
    p.paste(I.sun,0,0,19,19);p.paste(I.cloud,6,9,19,11);
  });
  I.moon=paint(22,22,p=>{
    p.arc(10,11,9,9,palette.k);p.arc(10,11,8,8,palette.y);
    p.arc(10,10,7,7,palette.j);
    p.g.globalCompositeOperation='destination-out';p.arc(15,6,8,8,palette.k);
    p.g.globalCompositeOperation='source-over';
    p.paste(S.spark,14,2);p.dot(19,9,'#c48d21',2);
  });
  I.gear=paint(20,20,p=>{
    const points=[];
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16-Math.PI/32;
      const r=(i%4<2?9.9:7.5);
      points.push([9.5+Math.cos(a)*r,9.5+Math.sin(a)*r]);
    }
    for(const [s,c,y] of [[1,palette.k,.6],[.9,'#715849',0],[.84,'#e0c7a0',-.45],[.74,'#c59e76',.25]]) {
      p.poly(points.map(([x,z])=>[(x-9.5)*s+9.5,(z-9.5)*s+9.5+y]),c);
    }
    p.arc(10,10,5,5,'#ebc899');p.arc(10,10,4,4,palette.k);
    p.arc(10,10,2,2,'#fff6d9');
  });
  I.book=icon(
    '...kkkkkkkkkkkkkk..',
    '..kttrrrrrrrrrrrdk.',
    '.krrkrtttttttttrdk.',
    '.krrkrwrrrrrrrrrdk.',
    '.krrkrrkkkkkkkkjdk.',
    '.krrkrrkwwwwwwkrdk.',
    '.krrkrrkmmmmmmkrdk.',
    '.krrkrrkkkkkkkkrdk.',
    '.krrkrrrrrrrrrrrdk.',
    '.krrkrrrrrrrrrrrdk.',
    '.krrkrrrrrrrrrrrdk.',
    '.krrkrrrrrrrrrrrdk.',
    '.krddrrrrrrrrrrrdk.',
    '.kddkkkkkkkkkkkkdk.',
    '.kdkwwwwwwwwwwwkk..',
    '.kkwmmmmeggemmmdk..',
    '.kdwwwwweggeddwwkk.',
    '..kkkkkkegeekkkkk..',
    '........egee.......',
    '........e..e.......'
  );
  I.sound=icon('......kk........','.....kyk...k....','....kyyk....k...','...kyyok..k..k..','kkkyyyok...k.k..','kykyyyok...k..k.','kykyyyok...k..k.','kykyyyok...k..k.','kkkyyyok...k.k..','...kyyok..k..k..','....kyyk....k...','.....kyk...k....','......kk........');
  I.mute=icon('......kk........','.....kmk........','....kmmk........','...kmmik........','kkkmmmik..kk..kk','kmkmmmik...kkkk.','kmkmmmik....kk..','kmkmmmik...kkkk.','kkkmmmik..kk..kk','...kmmik........','....kmmk........','.....kmk........','......kk........');
  I.pause=icon('kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk','kkk..kkk');
  I.play=icon('kk........','kkkk......','kkkkkk....','kkkkkkkk..','kkkkkkkkkk','kkkkkkkkkk','kkkkkkkk..','kkkkkk....','kkkk......','kk........');
  I.skip=icon('k....k.....kk','kk...kk....kk','kkkk.kkkk..kk','kkkkkkkkkk.kk','kkkkkkkkkkkkk','kkkkkkkkkkkkk','kkkkkkkkkk.kk','kkkk.kkkk..kk','kk...kk....kk','k....k.....kk');
  I.worker=S.ant[0]; I.queen=S.crown; I.egg=S.egg; I.brood=paint(21,14,p=>{
    p.paste(S.egg,6,0,9,8);p.paste(S.egg,0,5,10,9);p.paste(S.egg,10,5,10,9);
  });
  I.leaf=S.leaf;I.larva=S.larva;I.pupa=S.pupa;I.soil=S.clod;
  I.close=icon('kk......kk','kkk....kkk','.kkk..kkk.','..kkkkkk..','...kkkk...','...kkkk...','..kkkkkk..','.kkk..kkk.','kkk....kkk','kk......kk');
  I.minus=icon('..........','..........','..........','..........','kkkkkkkkkk','kkkkkkkkkk','..........','..........','..........','..........');
  I.plus=icon('....kk....','....kk....','....kk....','....kk....','kkkkkkkkkk','kkkkkkkkkk','....kk....','....kk....','....kk....','....kk....');
  I.arrow=icon('kk....','kkk...','.kkk..','..kkk.','...kkk','...kkk','..kkk.','.kkk..','kkk...','kk....');
  I.fit=icon('kkkkk....kkkkk','kkkkk....kkkkk','kk..........kk','kk..........kk','kk..........kk','..............','..............','..............','..............','kk..........kk','kk..........kk','kk..........kk','kkkkk....kkkkk','kkkkk....kkkkk');
  I.clock=paint(20,21,p=>{
    p.arc(10,11,9,9,palette.k);p.arc(10,11,8,8,palette.o);
    p.arc(10,10,7,7,palette.j);
    p.box(9,5,2,6,palette.k);p.line(9,10,13,12,palette.k,2);
  });
  I.erase=icon('........kkkk...','.......kptttk..','......kptttrrk.','.....kptttrrrrk','....kptttrrrrdk','...kkkktrrrrdk.','..kwpppkrrrdk..','.kwwppppkrdk...','kwpppppppkk....','kpppppppbk.....','.kbppppbk......','..kkkkkk..kkkkk');
  I.wheat=paint(16,18,p=>{p.paste(S.crumb.protein,8,9);p.paste(S.crumb.berry,0,9);p.paste(S.honey,2,0,12,13);});
  I.heart=S.heart;
  I.meadow=paint(25,24,p=>{
    p.arc(12,19,12,4,'#69412b');
    p.arc(12,18,11,3,'#90bb39');
    p.arc(12,17,9,2,'#cbdc4c');
    Garden.flower(p,9,18,11,0,5,0);
    Garden.tuft(p,17,20,9,0);
    p.paste(S.mushroom,14,10,11,10);
  });
  I.cutaway=paint(24,23,p=>{
    p.box(2,6,20,15,'#5b2b26');
    p.box(3,7,18,13,'#a25a37');
    p.line(12,6,9,12,'#ffca78',3);
    p.line(9,12,15,16,'#ffca78',3);
    p.arc(8,12,4,2,'#ffca78'); p.arc(16,17,4,2,'#ffca78');
    p.box(1,4,22,4,'#427036'); p.box(1,4,22,2,'#adcc39');
    Garden.tuft(p,7,6,6,0);Garden.tuft(p,18,6,5,1);
  });
  I.rock=paint(25,23,p=>Surface.stone(p,{x:12,z:(15-148)/.30,r:11,id:3},false));
  const mascot=()=>paint(28,24,p=>{p.paste(S.leaf,11,0,16,13);p.paste(S.ant[0],0,7,24,17);});
  I.mascot=mascot();
  function brand(){
    // Hand-lettered アリ日和. Slightly raised highlights on an ivory die-cut edge.
    const letters=[
      ['.............','############.','############.','.........###.','.....##..##..','.....##.###..','.....#####...','.....####....','....###......','....###......','...###.......','..###........','.###.........','..#..........'],
      ['.............','.###....###..','.###....###..','.###....###..','.###....###..','.###....###..','.###....###..','.###....###..','........###..','.......###...','......####...','....#####....','...####......','....##.......'],
      ['.............','..##########.','..##########.','..##......##.','..##......##.','..##......##.','..##########.','..##########.','..##......##.','..##......##.','..##......##.','..##########.','..##########.','..##......##.'],
      ['.....##.......','..####........','#####...######','..##....######','#######.##..##','#######.##..##','..###...##..##','.#####..##..##','.######.##..##','####.##.##..##','####....##..##','#.##....######','..##....######','..##....##..##']
    ];
    const lettersArt=paint(58,15,p=>{
      for(let i=0;i<4;i++) p.stamp(i*14,0,letters[i],{'#':'#47291d'});
    });
    const tag=outline(lettersArt,'#fff8dc',1,0);
    const mascot=outline(I.mascot,'#fff8dc',1,0);
    return paint(92,26,p=>{p.paste(mascot,0,0);p.paste(tag,31,6);});
  }
  I.brand=brand();
  const urls={};
  function src(name) {
    if (!I[name]) throw new Error('Missing icon '+name);
    return urls[name]??=I[name].toDataURL();
  }
  function iconHTML(name) {return '<img draggable="false" aria-hidden="true" class="icon icon-'+name+'" src="'+src(name)+'" alt="">';}
  function hydrate(node=document) {
    node.querySelectorAll('[data-icon]').forEach(el=>{
      el.innerHTML=iconHTML(el.dataset.icon);
    });
  }
  function updateGarden(){
    I.worker=S.ant[0];I.mascot=mascot();I.brand=brand();
    for(const name of ['worker','mascot','brand']){
      delete urls[name];
      for(const img of document.querySelectorAll('.icon-'+name))img.src=src(name);
    }
    document.querySelector('link[rel=icon]').href=src('mascot');
  }
  globalThis.Icons={I,src,iconHTML,hydrate,updateGarden};
})();
