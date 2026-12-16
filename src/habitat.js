(() => {
  'use strict';
  const {W,H,HOLE,groundY,clamp,lerp,FOOD,NX,NZ,CELL,MID}=Eco;
  const {Paint,paint}=Pixel, S=Sprites;
  const {sin,cos,round,abs}=Math;
  function shadow(p,x,y,w=8,h=2) {p.arc(x,y,w,h,'#8a461e53');}
  function sparkle(p,x,y,t) {
    if (sin(t*3)<.24) return;
    if (sin(t*3)<.74) p.dot(x,y,'#ffffee');
    else p.paste(S.spark,x-2,y-2);
  }
  function patch(p,type,x,y,amount,t) {
    const sprite=S[type];
    if(amount<.01) return;
    const size=clamp(.82+Math.sqrt(amount)*.067,.8,1.45);
    const w=sprite.width*size,h=sprite.height*size;
    shadow(p,x+1,y+3,w*.64,3);
    if (type==='honey') {
      p.paste(S.leaf,x-12,y-9,23,17,true);
      p.paste(S.leaf,x-3,y-10,18,14);
    } else if (type==='berry') {
      p.paste(S.leaf,x+2,y-8,15,12);
    }
    p.paste(sprite,x-w*.5,y-h+4,w,h);
    if(amount>=20) {
      p.paste(S.crumb[type],x-w*.55-4,y-2);
      p.paste(S.crumb[type],x+w*.5-1,y+1,4,4);
    }
    sparkle(p,x+w*.4,y-h+4,t+x);
    sparkle(p,x-w*.59,y-h*.44,t+x+1);
  }
  function stores(p,r,model,index,t) {
    const kinds=index%2===1?['protein','berry','honey']:['honey','berry','protein'];
    const n=model.nest.rooms.filter(s=>s.open && s.type==='food').length;
    let offset=-r.rx*.62;
    for(let j=0;j<3;j++){
      const type=kinds[j];
      const amt=(type==='protein'?model.protein:model.sugar*.5)/n;
      if(amt>.08) {
        const count=clamp(Math.ceil(amt/3.1),1,8);
        const w=type==='berry'?8:9;
        const x=round(r.x+offset),y=round(r.y+3+sin(j*9+index)*3);
        for(let k=count-1;k>=0;k--) {
          let dx=k<3?k*5:k<6?2+(k-3)*4:4+(k-6)*3;
          let dy=k<3?0:k<6?-4:-7;
          if (type==='honey') p.paste(S.honey,x+dx,y+dy-2,8,9);
          else p.paste(S.crumb[type],x+dx,y+dy,7,7);
        }
        if(amt>7) sparkle(p,x+w,y-7,t+j);
      }
      offset+=r.rx*.51;
    }
  }
  function eggs(p,r,model) {
    const kids=model.brood.filter(b=>b.node===r.id && b.carrier===0);
    if (!kids.length) return;
    const queen=r.type==='queen', side=queen?-1:1;
    const cx=queen?r.x-r.rx*.55:r.x;
    const span=queen?r.rx*.62:r.rx*1.4;
    const cols=clamp(Math.ceil(Math.sqrt(kids.length)*1.5),2,Math.max(2,Math.floor(span/8)));
    const rows=Math.ceil(kids.length/cols);
    const spaceX=Math.min(span/Math.max(1,cols-1),9);
    const spaceY=Math.min(5.6,r.ry/(rows*.81));
    for(let j=0;j<kids.length;j++){
      const b=kids[j],sprite=[S.egg,S.larva,S.pupa][b.stage];
      const yIndex=(j/cols)|0, xIndex=j%cols;
      const x=cx+((xIndex-(cols-1)*.5)*spaceX+(yIndex%2)*2)*side;
      const y=r.y+(yIndex-(rows-1)*.5)*spaceY+sin(b.id*12.32)*1.3+(queen?3:2);
      shadow(p,x,y+2,sprite.width*.45,1);
      p.paste(sprite,x-sprite.width*.5,y-3);
    }
  }
  function rain(p,t,above=false) {
    for(let i=0;i<(above?340:170);i++) {
      const x=(i*131-t*36%W+W)%W, y=(i*29+t*139)%(above?435:184)-12;
      if (!above && y>154) { if (y<158) p.box(x-3,y,4,1,'#e0f9ff91');continue; }
      p.line(x,y,x-2,y+7,i%2?'#d6fbffb0':'#e9ffff66');
    }
  }
  function flutter(p,x,y,t) {
    const k=.5+.5*cos(t*12);
    x+=sin(t*.79)*12; y+=sin(t*1.9)*4+cos(t*.61)*3;
    const w=round(6+k*8);
    p.paste(S.butterfly,x-w*.5,y-4,w,9+2*(1-k));
  }
  function fireflies(p,t,night){
    for(let i=0;i<15;i++){
      const x=(i*83+cos(t*.6+i)*5+50)%W, y=101+sin(t*.8+i*4)*11;
      const m=.4+.4*sin(t*2.6+2*i);
      p.g.globalAlpha=m*night;
      p.arc(x,y,5,5,'#fff57438');p.arc(x,y,3,3,'#fff36170');
      p.dot(x,y,'#faff8c',2);
    }
    p.g.globalAlpha=1;
  }
  const moon=paint(53,51,p=>{
    for (const [r,c] of [[25,'#ffffee0c'],[20,'#fffcd617'],[15,'#fffbc428']])
      p.arc(26,25,r,r,c);
    p.arc(26,25,11,11,'#e4ad54');
    p.arc(26,24,11,10,'#fff0a7');
    p.arc(27,23,10,9,'#fffbd7');
    // The cut-out lives on its own transparent sprite.
    p.g.globalCompositeOperation='destination-out';
    p.arc(31,20,10,10,'#fff');
    p.g.globalCompositeOperation='source-over';
    p.dot(18,24,'#ffe09b',2);p.dot(23,31,'#fff8d8',2);p.dot(20,27,'#ffe5af');
  });
  function atmosphere(p,t,s,options) {
    const hours=s.minute/60;
    let night=clamp(Math.max(7-hours,hours-17.5)/2.5,0,1);
    if(options.daylight) night=0;
    const cloud=s.env.weather!=='sun';
    if (!cloud && night<.78) {
      flutter(p,255+sin(t*.4)*15,78,t);
      if (sin(t*.32)>0) flutter(p,523+sin(t*.45)*28,92,t+.7);
      for(let j=0;j<45;j++) {
        const x=(83*j+t*(3+j%3))%W, y=62+(j*139)%60+sin(j+t)*4;
        if(sin(t*1.5+j)>0) p.dot(x,y,'#fffab6c9',j%6===0?2:1);
      }
    }
    const gold=options.daylight?0:Math.max(0,1-Math.min(abs(18.3-hours),abs(6.3-hours))/1.46);
    const g=p.g;
    if(gold>.01) {
      g.globalAlpha=gold*(cloud?.16:.34);
      p.box(0,0,W,168,'#f7904e');
    }
    if(cloud){
      g.globalAlpha=s.env.weather==='cloud'?.24:.43;
      p.box(0,0,W,168,'#445a85');
    }
    if(night>.02) {
      g.globalAlpha=night*.73;
      p.box(0,0,W,117,'#112053');
      for(let y=117;y<130;y++) {
        g.globalAlpha=night*(.73-(y-117)*.017);
        p.box(0,y,W,1,'#112053');
      }
      g.globalAlpha=night*.51;
      p.box(0,130,W,39,'#112053');
      g.globalAlpha=night*(cloud?.29:.94);
      for(let i=0;i<64;i++) {
        const x=(i*257+25)%W, y=(i*71+5)%81;
        p.dot(x,y,'#fff4c8');
        if (i%8===0) sparkle(p,x,y,t+i);
      }
      if(!cloud){
        const track=clamp(((hours+6.5)%24)/13.5,0,1);
        const x=562-111*track,y=75-14*sin(track*Math.PI);
        p.paste(moon,x-26,y-25);
        sparkle(p,x+13,y-8,t+1);
        fireflies(p,t,night);
      }
    }
    g.globalAlpha=1;
    if(s.env.weather==='rain') rain(p,t);
    return night;
  }
  function scentMap(s,above,habitat) {
    const h=above?219:45, y0=above?100:126;
    const cache=habitat.cachedScent??={};
    if(cache.tick===s.tick && cache.trail===s.trail && cache.above===above) return cache.image;
    if(!cache.image || cache.image.height!==h) {
      cache.image=Pixel.canvas(W,h);
      cache.ctx=cache.image.getContext('2d');
      cache.img=cache.ctx.createImageData(W,h);
    }
    cache.tick=s.tick;cache.trail=s.trail;cache.above=above;
    const {data}=cache.img;
    data.fill(0);
    for (let y=0;y<h;y++) {
      const z=above?(y+y0-209)/1.46:(y+y0-148)/.30;
      for (let x=0;x<W;x++) {
        const amount=s.trail.sense(x,z);
        if (amount<.04) continue;
        const i=(x+W*y)*4;
        const k=clamp(Math.sqrt(amount*.31),0,1);
        data[i]=20+32*k;
        data[i+1]=95+138*k;
        data[i+2]=164+62*k;
        data[i+3]=Math.min(206,k*258);
      }
    }
    cache.ctx.putImageData(cache.img,0,0);
    return cache.image;
  }
  function scent(p,s,t,above,habitat) {
    const g=p.g;
    if(!above) p.box(0,122,W,48,'#57375335');
    if(s.trail.active) p.paste(scentMap(s,above,habitat),0,above?100:126);
    const grid=s.trail.grid;
    const project=above?Surface.y:groundY;
    for(let j=1;j<NZ-1;j++)for(let i=0;i<NX;i++){
      const v=grid[i+j*NX];
      if(v<.23 || sin(i*77+j*37)<.24) continue;
      const x=i*CELL+2*sin(i*51+j*31), y=project((j-MID)*CELL);
      g.globalAlpha=Math.min(1,v*.67)*(.56+.43*sin(t*3+i*21+j));
      p.dot(x,y,'#e3fff8',above?3:1);
      p.box(x-1,y,3,1,'#c6fff4');
    }
    g.globalAlpha=1;
    for(const c of s.contacts) {
      const age=1-(c.end-s.tick)/10;
      const a=s.workers.find(v=>v.id===c.a), b=s.workers.find(v=>v.id===c.b);
      if (!a || !b || above && !c.field) continue;
      const cy=above?Surface.y(c.z):c.y;
      if (s.tick<a.socialUntil) {
        const ay=above?Surface.y(a.z):a.y, by=above?Surface.y(b.z):b.y;
        p.line(a.x,ay,b.x,by,'#eb4869',2);
        p.line(a.x,ay,b.x,by,'#ffbac6');
      }
      if(c.share) p.paste(S.heart,c.x-4,cy-12-4*age);
      else {
        const y=cy-10-age*3;
        p.dot(c.x,y-1,'#f45882',3);p.box(c.x+1,y-5,1,3,'#fff7db');
        p.line(c.x-4,y-3,c.x-2,y-2,'#fff7db');p.line(c.x+4,y-2,c.x+6,y-3,'#fff7db');
      }
    }
  }
  const selected=new Map();
  function pointer(p,x,y,queen,t,width) {
    const w=Math.max(queen?21:12,Math.ceil(width*.5)+2), h=queen?15:9;
    for (let vx of [-1,1]) for(let vy of [-1,1]){
      p.box(x+vx*w-(vx>0?4:1),y+vy*h-1,6,3,'#82431d');
      p.box(x+vx*w-1,y+vy*h-(vy>0?4:1),3,6,'#82431d');
      p.box(x+vx*w-(vx>0?4:0),y+vy*h,5,1,'#fff888');
      p.box(x+vx*w,y+vy*h-(vy>0?4:0),1,5,'#fff888');
    }
    p.paste(S.cursor,x-4,y-h-9+sin(t*5)*1.5);
  }
  class Habitat {
    constructor(canvas) {
      this.p=new Paint(canvas);
      this.sky=Meadow.sky();
      this.clouds=Meadow.clouds();
      this.rear=Meadow.rear();
      this.garden=Garden.front();
      this.rim=Garden.rim();
      this.soil=Earth.soil();
      this.revision=-1;
      this.ants=[];
      this.positions=new Map();
    }
    roomLayer(s) {
      if(this.nest!==s.nest || this.revision!==s.nest.revision) {
        this.nest=s.nest;
        this.revision=s.nest.revision;
        this.tunnels=Earth.cast(this.nest);
      }
    }
    draw(t,k,options,s) {
      if(options.above) {
        this.drawSurface(t,k,options,s);return;
      }
      const p=this.p, g=p.g;
      p.paste(this.sky,0,0);
      p.paste(this.clouds,-100+sin(t*.011)*90,0);
      p.paste(this.rear,0,0);
      p.paste(this.soil,0,0);
      p.paste(this.garden,0,0);
      p.paste(this.rim,0,0);
      this.roomLayer(s);
      p.paste(this.tunnels,0,0);
      if(!s.nest.sealed) Garden.hill(p,HOLE,groundY(0),true);
      for(const rock of s.rocks) Surface.stone(p,rock,false);
      for(const f of s.food) patch(p,f.type,f.x,groundY(f.z),f.amount,t);
      const night=atmosphere(p,t,s,options);
      let storeIndex=0;
      for(const r of s.nest.rooms) if(r.open) {
        if(r.type==='food') stores(p,r,s,storeIndex++,t);
        if(r.id!==0) eggs(p,r,s);
      }
      if (options.pheromone) scent(p,s,t,false,this);
      if (options.ghost) {
        const {x,z,type}=options.ghost;
        g.globalAlpha=.66;
        if(type==='rock') Surface.stone(p,{x,z,id:s.nextRock,r:16},false);
        else patch(p,type,x,groundY(z),42,t);
        g.globalAlpha=1;
      }
      const site=s.nest.active;
      if(site && site.progress>0 && site.progress<1 && s.workers.some(a=>a.site===s.nest.site && a.action==='dig')){
        const at=Architecture.pointOn(site,site.len*Math.min(1,site.progress*1.4));
        for(let i=0;i<5;i++) {
          const v=(t*1.7+i/5)%1;
          p.dot(at.x+sin(i*17)*7*v,at.y-4+v*v*9,i%2?'#8c4423':'#c57739',i%3===0?2:1);
        }
      }
      if (options.track && options.path) {
        for (let i=0;i<options.path.length;i++) {
          const pt=options.path[i];
          g.globalAlpha=.22+.73*i/options.path.length;
          p.dot(pt.x,pt.y,'#a2571d',2);p.dot(pt.x,pt.y,'#fff889');
        }
        g.globalAlpha=1;
      }
      this.drawAnts(s,t,k,options);
      if (night>0) {
        g.globalAlpha=night*.17;
        p.box(0,168,W,H-168,'#241238');
        g.globalAlpha=1;
      }
    }
    drawSurface(t,k,options,s) {
      const p=this.p,g=p.g;
      this.overhead??=Surface.landscape();
      p.paste(this.overhead,0,0);
      Surface.gate(p,!s.nest.sealed);
      if (options.pheromone) scent(p,s,t,true,this);
      for(const rock of s.rocks) Surface.stone(p,rock,true);
      for(const f of s.food)patch(p,f.type,f.x,Surface.y(f.z)+5,f.amount,t);
      if(options.ghost) {
        const {type,x,z}=options.ghost;
        g.globalAlpha=.66;
        if(type==='rock') Surface.stone(p,{x,z,id:s.nextRock,r:16},true);
        else patch(p,type,x,Surface.y(z)+5,42,t);
        g.globalAlpha=1;
      }
      const hours=s.minute/60;
      const night=options.daylight?0:clamp(Math.max(7-hours,hours-17.5)/2.5,0,1);
      if(night>0 || s.env.weather!=='sun'){
        g.globalAlpha=Math.min(.6,night*.54+(s.env.weather==='rain'?.32:s.env.weather==='cloud'?.17:0));
        p.box(0,0,W,H,'#11214f');
        g.globalAlpha=1;
      }
      if(s.env.weather==='rain') rain(p,t,true);
      if(options.track && options.path) for(const pt of options.path) {
        p.dot(pt.x,pt.y,'#a2571d',2);p.dot(pt.x,pt.y,'#fff889');
      }
      this.drawAnts(s,t,k,options);
    }
    drawAnts(s,t,k,options) {
      const p=this.p, positions=this.positions;
      positions.clear();
      const all=options.above?s.workers.filter(a=>a.mode==='field'):s.queen.alive?s.workers.concat(s.queen):s.workers.slice();
      const queen=s.queen;
      for(const a of all) {
        const old=options.prev?.[a.id];
        const x=old?lerp(old.x,a.x,k):a.x;
        const y=options.above?Surface.y(old?lerp(old.z??0,a.z,k):a.z):old?lerp(old.y,a.y,k):a.y;
        const w=old?lerp(old.walk,a.walk,k):a.walk;
        positions.set(a.id,{x,y,w,id:a.id});
      }
      // Separate coincident silhouettes by a couple of pixels in display space.
      // This never modifies navigation, pheromone sensing or the RNG stream.
      const drawn=[];
      for(const a of all) {
        const pos=positions.get(a.id);
        if (a!==queen) {
          if (queen.alive && abs(a.x-queen.x)<21 && abs(a.y-queen.y)<12) {
            pos.x+=clamp((a.x<queen.x?-20:20)+queen.x-a.x,-9,9);
            pos.y+=a.y<queen.y?-5:5;
          }
          for (let j=drawn.length-1;j>=0;j--) {
            const other=drawn[j];
            if(abs(pos.x-other.x)<11 && abs(pos.y-other.y)<6) {
              const dir=pos.y<other.y?-1:1;
              const centerY=options.above?Surface.y(a.z):a.y;
              pos.y=clamp(other.y+dir*6,centerY-4.5,centerY+4.5);
              pos.x+=clamp((pos.x-other.x)*.47,-2,2);
              break;
            }
          }
        }
        drawn.push(pos);
      }
      all.sort((a,b)=>(a.id===options.track?2000:a===queen?1000:positions.get(a.id).y)-
        (b.id===options.track?2000:b===queen?1000:positions.get(b.id).y));
      this.ants=all;
      for(const a of all) {
        const isQueen=a===queen;
        const pos=positions.get(a.id),x=round(pos.x),y=round(pos.y);
        const moving=a.mode==='travel'||a.mode==='field'&&a.action!=='feed'||a.mode==='burrow';
        const frame=moving?1+(Math.floor(pos.w*.29)%2):sin(t*3+a.id*17)>.991?3:0;
        const sprites=isQueen?S.queen:a.age<.72?S.young:S.ant;
        const im=sprites[frame];
        const size=(isQueen?1.16:(a.age<2?.79:.92))*(options.above?1.12:1);
        const aspect=options.camera?clamp(options.camera.sy/options.camera.sx,.86,1.42):1;
        const w=round(im.width*size*aspect),h=round(im.height*size);
        const yy=y+(a.action==='dig'||a.action==='nurse'?round(sin(6*t+a.id)):0);
        const face=a.face;
        shadow(p,x,y+(isQueen?9:4),w*.43,isQueen?3:1);
        const focused=a.id===options.track;
        if(focused || a.id===options.hover) pointer(p,x,y,isQueen,t,w);
        // A single pale outline separates the tracked ant from siblings and brood.
        if(focused && !selected.has(im))selected.set(im,Pixel.outline(im,'#fff8b5'));
        const edge=focused?1:0;
        p.paste(focused?selected.get(im):im,x-Math.floor(w/2)-edge,yy-Math.floor(h*.61)-edge,w+2*edge,h+2*edge,face<0);
        if(isQueen){
          if(S.garden!=='real'){
            p.paste(S.crown,x+face*9,yy-19,14,10);
            sparkle(p,x+face*19,yy-15,t);
          }
          if(a.action==='lay') p.paste(S.egg,x-face*19-4,y+4);
        } else {
          const object=a.parcel?S.larva:a.soil?S.clod:a.load?S.crumb[a.load.type]:null;
          if (object) p.paste(object,x+w*.48*face-3,yy-7);
          if (options.pheromone && a.marking && a.mode==='field') {
            p.dot(x-10*face,yy+1,'#13a7b6',3);
            p.dot(x-10*face,yy+1,'#b3fff6');
          }
        }
      }
    }
  }
  globalThis.Habitat=Habitat;
})();
