(() => {
  'use strict';
  const {paint,spr,outline}=Pixel;
  const ink='#422832', white='#fff9da';
  const S={};
  // The independent 2D edition keeps its own characters. When it is
  // opened as the WebGL fallback, inherit the chosen garden appearance
  // before generating sprites, inspector portraits or header icons.
  let form=document.documentElement.dataset.garden||location.hash.slice(1);
  // Side profile for the embedded edition on browsers without WebGL.
  // It reuses the 2D animation frames. This is not a 3D view.
  function sideProfile(step,young,queen){
    const w=queen?37:23,h=queen?20:14;
    const dark=young?'#824328':'#332628',mid=young?'#ba7535':'#59392d';
    const light=young?'#e6ae62':'#996148',gold=young?'#ffcd8c':'#bc7c49';
    const scale=queen?1.46:1,y=queen?9:6,x=queen?20:11;
    return paint(w,h,p=>{
      const stride=step===1?1:step===2?-1:0;
      const legs=(dir,tint)=>{
        for(let k=-1;k<=1;k++){
          const q=(k===0?1:-1)*stride*dir,i=x+k*1.8*scale;
          const elbow=x+k*4*scale+dir+q,foot=x+k*6*scale+dir+q;
          p.line(i,y+1,elbow,y-1,tint);p.line(elbow,y-1,foot,h-3,tint);
          p.line(foot,h-3,foot+k+q,h-2,light);
        }
      };
      legs(-1,light);
      const hx=x+(queen?7:5);
      p.line(x-4*scale,y,x+4*scale,y+1,dark,2);
      const gx=queen?7:4,r=queen?6:4;
      p.arc(gx,y,r,queen?4:3,dark);p.arc(gx,y-1,r-1,queen?3:2,mid);
      p.box(gx-2,y-(queen?4:3),3,1,light);p.dot(gx-1,y-(queen?4:3),gold);
      p.arc(x,y,queen?5:3,queen?4:2,dark);
      p.arc(x,y-1,queen?4:2,queen?3:1,mid);p.dot(x+1,y-(queen?4:2),light);
      p.arc(hx,y+1,queen?4:3,queen?3:2,dark);p.arc(hx,y,queen?3:2,queen?2:1,mid);
      p.dot(hx,y,light);p.dot(hx+1,y,dark);
      p.line(hx+1,y-1,hx+3,y-4,dark);
      p.line(hx+3,y-4,w-1,y-3+stride,light);
      p.line(hx+2,y,hx+4,y-2,dark);
      p.line(hx+4,y-2,w-2,y+1,light);
      legs(1,dark);
    });
  }
  function gardenSprite(step,young,queen){
    const [edge,body,light]=queen?['#cf6578','#fb898b','#ffb688']:
      young?['#42a996','#52ccb4','#a8f1cd']:['#348fb7','#4ac6df','#9ceafa'];
    const image=paint(19,13,p=>{
      if(form==='arrow'){
        p.poly([[1,0],[18,6],[1,13],[5,6]],white);
        p.poly([[3,2],[15,6],[6,7]],light);
        p.poly([[6,6],[15,6],[3,11]],edge);
        return;
      }
      p.box(3,6,13,2,edge);
      p.box(1,5,5,5,body);p.box(0,6,7,3,body);p.box(2,4,3,2,light);
      if(queen)p.box(3,4,1,6,'#ffe176');
      p.box(8,5,3,4,white);
      p.box(13,4,5,6,body);p.box(12,5,7,4,body);p.box(14,3,3,2,light);
      p.box(16,6,1,2,white);
      for(const x of [13,17]){p.box(x,2,1,2,edge);p.dot(x+1,1,light);}
      const stride=step===1?1:step===2?-1:0;
      for(const x of [7,9,11]){
        p.box(x,8,1,3,edge);p.box(x+(x===9?-stride:stride),10,2,1,edge);
      }
    });
    return queen?paint(33,21,p=>p.paste(image,0,0,33,21)):image;
  }
  // Workers face right. Each frame moves two sets of three legs independently.
  function ant(step,young=false,queen=false,blink=false) {
    if(form==='real')return sideProfile(step,young,queen);
    if(form==='pixel'||form==='arrow')return gardenSprite(step,young,queen);
    const edge=young?'#49303a':'#271e32';
    const body=young?'#885452':'#383047', light=young?'#cf8967':'#615575';
    const hi=young?'#ffd391':'#9885a1';
    return paint(queen?33:19,queen?21:13,p=>{
      const dx=queen?12:0, y=queen?10:6, x=dx+13;
      // Antennae.
      p.line(x-1,y-2,x-3,y-5,edge);
      p.box(x-4,y-6,2,2,edge);
      p.line(x+2,y-2,x+4,y-(step===1?4:5),edge);
      p.box(x+4,y-(step===1?5:6),2,2,edge);
      const o=step===1?1:step===2?-1:0, base=queen?19:11;
      for(let i=0;i<3;i++){
        const k=queen?13:7, h=queen?4:2;
        const x1=k+i*h, x2=x1+(i-1)*2;
        p.line(x1,y+2,x2,base-2,edge);
        p.line(x2,base-2,x2+(i===1?-o:o),base-(o===1&&i===1?1:0),edge);
        if(queen)p.line(x2-1,base-2,x2-1+o,base-1,edge);
      }
      if(queen) {
        p.arc(8,11,8,6,edge); p.arc(8,10,7,4,body); p.arc(8,9,6,3,light,5,9);
        p.arc(6,8,3,1,hi); p.box(4,8,2,1,white);
        p.line(11,6,13,10,body);p.line(13,10,12,14,body);
        p.arc(17,y+1,5,4,edge);p.arc(17,y,4,2,body);p.box(16,y-2,3,1,light);
        p.arc(x,y+1,6,5,edge);p.arc(x,y,5,4,body);p.arc(x-1,y-2,3,1,light);
        p.box(x+1,y-1,4,4,edge);
        if(!blink) p.box(x+2,y-1,2,3,'#fffcea'); else p.box(x+1,y,3,1,'#ffdeae');
        p.box(x-2,y+2,3,1,'#ee9587');
        p.box(x+5,y+2,2,1,edge);
      } else {
        p.arc(4,y+1,4,3,edge);p.arc(4,y,3,2,body);
        p.box(2,y-2,4,1,light);p.box(2,y-1,2,1,hi);
        p.box(6,y,5,4,edge);p.box(8,y,3,2,body);p.box(8,y,2,1,light);
        p.arc(x+1,y,4,4,edge);p.arc(x+1,y,3,3,body);
        p.box(x-1,y-3,3,1,light);p.dot(x-2,y-2,light);
        p.box(x+1,y-1,3,3,edge);
        if (!blink) p.box(x+2,y-1,1,2,'#fffff0'); else p.box(x+1,y,2,1,white);
        p.box(x-1,y+2,2,1,'#ee9289');
        p.dot(x+5,y+2,edge);
      }
    });
  }
  function generate(){
    S.ant=[ant(0),ant(1),ant(2),ant(0,false,false,true)];
    S.young=[ant(0,true),ant(1,true),ant(2,true),ant(0,true,false,true)];
    S.queen=[ant(0,false,true),ant(1,false,true),ant(2,false,true),ant(0,false,true,true)];
  }
  if(['pixel','arrow','real'].includes(form)){
    S.garden=form;
    S.change=style=>{S.garden=form=style;generate();};
  }
  generate();
  S.crown=spr([
    '......aa......',
    '.....aywa.....',
    '.a...ayya...a.',
    'aya.ayyyya.aya',
    'awyayywwyyaywa',
    '.ayyyooroyyya.',
    '.ayyyyrryyyya.',
    '..aooooooooa..',
    '..aywwyyyyya..',
    '..aaaaaaaaaa..'
  ],{a:'#683a20',w:'#fffbd2',y:'#ffd644',o:'#e68d1f',r:'#ee554a'});
  const berryPalette={k:'#662839',m:'#98293d',b:'#c83340',r:'#eb4044',p:'#ff6a59',s:'#ffbb88',w:'#ffe69a',g:'#366236',l:'#7fba3c',h:'#cce356',d:'#354832'};
  S.berry=spr([
    '............dd.......',
    '.....ddd...dld.......',
    '.....dhldd.dld..ddd..',
    '..ddd.dhlldlgddllld..',
    '..dhhlldhlllllhhdd...',
    '...dglhhlllllhlddd...',
    '....ddgllglllgllggd..',
    '...kkkglgrglggddkk...',
    '..ksplggrrgggrrrrbk..',
    '.ksppgrrwprggrppprbk.',
    '.kpssprrwrrrrrprwrbk.',
    'kpswwprrrrrrwrrrrrbbk',
    'kppwppprrwrrwrrrwrbbk',
    'kpppprrrrwrrrrrrwrbmk',
    '.krprwrrrrrprrbrrbbmk',
    '.krrrwrrrrwrrbrrbbmmk',
    '..krrrprrrwrbrwbbrmk.',
    '..kbrprwbrrrrbwbbmmk.',
    '...kbrrwbrrwrbbmmmk..',
    '....kbbrrrrwbbmmmk...',
    '.....kmbbrbbbmmmk....',
    '......kmmbbbmmkk.....',
    '........kkkkkk.......'
  ],berryPalette);
  S.honey=spr([
    '........kk.......',
    '.......kyyk......',
    '......kywyk......',
    '......kwwyyk.....',
    '.....kywyyyok....',
    '....kyyyyyyok....',
    '...kyyyyyyyyok...',
    '..kywwyyyyyyoak..',
    '..kwyyyyyyyooak..',
    '.kywyyyyyyyooaak.',
    '.kywyoyyyyyoaaak.',
    '.kyyooooooaaaark.',
    '.koooooooaaaarrk.',
    '..kaaaaaaaarrsk..',
    '...krrrrooyysk...',
    '....kkssyykkk....',
    '......kkkk.......'
  ],{k:'#733a24',w:'#fffcec',y:'#ffdf4f',s:'#ffef90',o:'#ffb224',a:'#ee831d',r:'#bb531a'});
  S.protein=spr([
    '.......kkkkkkkk.....',
    '.....kkpppppssskk...',
    '....kpwpssssssssrk..',
    '...kpwpssppwwpssrak.',
    '..kpwpsspppsppsrrak.',
    '.kppssppssspssrrorak',
    '.kpsppwppsssssroooak',
    'kppppppsssssrrrooabk',
    'kpssppssssrrrwooabk.',
    'krssssrrrrrwooaabk..',
    'krrrrrrowwrooabbk...',
    '.kaoowwroooabbkk....',
    '..kbaaoaabbkkk......',
    '....kkkkkk..........'
  ],{k:'#73382b',p:'#ffcea0',s:'#ff9872',r:'#e6664c',o:'#c7483e',a:'#a93d30',b:'#872e32',w:'#fff3c9'});
  S.leaf=spr([
    '............dd',
    '........ddddhd',
    '......ddhhllhd',
    '....ddhhllhld.',
    '...dhhllhhgld.',
    '..dhlllhhggld.',
    '.dhlllhgggld..',
    '.dlllhgggld...',
    '.dglgggldd....',
    '.dgglldd......',
    'dgdddd........',
    'd.............'
  ],{d:'#344a2c',g:'#41823c',l:'#86ba36',h:'#cfed52'});
  S.egg=spr([
    '..kkk..',
    '.kwwwk.',
    'kwpppwk',
    'kwppssk',
    '.ksstk.',
    '..kkk..'
  ],{k:'#975638',w:'#fffef3',p:'#fffbd6',s:'#f7dda6',t:'#e4a461'});
  S.larva=spr([
    '..kkkkk..',
    '.kwwwwwk.',
    'kwpswswpk',
    'kwpsssspk',
    '.kptstpk.',
    '..kkkkk..'
  ],{k:'#965337',w:'#fffbd9',p:'#ffefbd',s:'#f6d895',t:'#e0a856'});
  S.pupa=spr([
    '..kkkkkkkk..',
    '.kpppppppsk.',
    'kpwhwwwwphsk',
    'kpphhhhhhssk',
    '.ksshhhhssk.',
    '..kkkkkkkk..'
  ],{k:'#8e4c32',w:'#fff9d2',p:'#fff2b7',h:'#edc87d',s:'#d9a062'});
  S.clod=spr(['..kkk..','.ktttk.','ktpaatk','kttaaak','.kaabk.','..kkk..'],{k:'#58362e',t:'#c98447',a:'#975032',b:'#78392c',p:'#eba75c'});
  S.crumb={
    honey:spr(['..kk..','.kyyk.','kywyyk','kyyook','.kook.','..kk..'],{k:'#854320',y:'#ffdc35',w:'#fff59b',o:'#ff941b'}),
    berry:spr(['.kkkk.','kpsrrk','kprrbk','krrwbk','.kbbk.','..kk..'],berryPalette),
    protein:spr(['..kkkk.','.kpppak','kprrapk','krarakk','.kakk..','..k....'],{k:'#733325',p:'#ffe2aa',r:'#fe8051',a:'#c45238'})
  };
  S.spark=spr(['..y..','..w..','ywwwy','..w..','..y..'],{w:'#fffbe4',y:'#ffe767'});
  S.heart=spr(['.rr.rr.','rppprrr','rprrrrr','.rrrrr.','..rrr..','...r...'],{r:'#fa5060',p:'#ffc397'});
  S.cursor=spr(['kkkkkkkkk','kpppppppk','.kppwppk.','..kpppk..','...kpk...','....k....'],{k:'#562c2b',p:'#ffcb43',w:'#fffeb1'});
  S.mushroom=spr([
    '.........kkkkkkk..........',
    '.......kkrrrrpppkk........',
    '.....kkpwwprrpppprkk......',
    '....kppwwwwpprrrrwwwk.....',
    '...kpprpwwwprrrrrwwwrk....',
    '..kppprrrrrrrrrrrrprrrk...',
    '..kprrrrrrrrrrrrrrrrrrbk..',
    '.kprwwwrrrrwwwwrrrrrrrbk..',
    '.krrwwwrrrwwwwwrrrwwrrrbk.',
    'kprrpprrrrpwwwprrwwwwrrbk.',
    'krrrrrrrrrrrrrrrrpwwprrbk.',
    'krrrbbbbbbbbbbbbrrrrrrbbk.',
    'kbbbkkaaaaaaaaaakkbbbbbbk.',
    '.kkkssttttttttttsskkkkkk..',
    '....kkksstatttssskk........',
    '.......kkwttttttk.........',
    '........kswwwwtsk.........',
    '.......kswwwwwstk.........',
    '.......kwwwwwssstk........',
    '......kswwwwwssstk........',
    '......kswwwssssstk........',
    '......ksssssssstk.........',
    '.......kkkkkkkkk..........'
  ],{k:'#6d372f',r:'#ed4835',p:'#ff7950',b:'#b42b30',w:'#ffffdf',s:'#f8dfa1',t:'#de9e60',a:'#a55d37'});
  S.butterfly=spr([
    '.kkk.......kkk.',
    'kyyyk.....kyyyk',
    'kywwyk.k.kywwyk',
    'koywyok.koywyok',
    '.koyyokkkoyyok.',
    '..kooookooook..',
    '...kookkkoonk..',
    '..kpyyk.kypk...',
    '..kookk.kook...',
    '...kkk...kk....'
  ],{k:'#5d3c36',y:'#ffcd2d',w:'#fff8a6',o:'#ff8920',p:'#fbad33',n:'#d9691b'});
  globalThis.Sprites=S;
})();
