/* Initial cavities, before observation. At the start of observation the graph
   is complete. All subsequent excavation belongs to the workers. This module
   uses its own small, reproducible random stream, including for previews. */
(() => {
  'use strict';
  const {abs,min,max,hypot,PI}=Math;
  const {HOLE,random}=Eco;
  const limit=999999;
  function next(...avoid){
    let id=1+Math.floor(Math.random()*limit);
    while(avoid.includes(id))id=id%limit+1;
    return id;
  }
  function number(n){
    return Number.isInteger(n)&&n>=0&&n<=limit?n:0;
  }
  function generator(id){
    const s={seed:(id^0x724c1b57)>>>0};
    return (lo=0,hi=1)=>lo+(hi-lo)*random(s);
  }
  function founding(n,id){
    if(!number(id))return;
    n.layout=id;
    const rand=generator(id),r=n.rooms[n.queen];
    r.x=HOLE+rand(-52,52);
    r.y=rand(219,285);
    r.rx*=rand(.93,1.07);r.ry*=rand(.96,1.05);
    if(n.space===3){
      r.z=rand(-56,40);r.rz*=rand(.92,1.08);
    }
  }

  // x/y in the initial cutaway. A little extra space in that projection
  // keeps distinct chambers readable even when their z coordinates differ.
  function project(p){
    return p.z==null?[p.x,p.y]:
      [360+.946*(p.x-360)-.326*p.z,148+.966*(p.y-148)+.084*(p.x-360)+.245*p.z];
  }
  function scatter(rooms,three,rand){
    const entrance=rooms[1],queen=rooms[4];
    const centre=HOLE+rand(-39,39);
    const left=max(64,centre-rand(182,300)),right=min(655,centre+rand(182,300));
    const deep=rand(310,353);
    for(const r of rooms.slice(1)){
      r.rx*=rand(.954,1.047);r.ry*=rand(.96,1.033);
      if(three)r.rz*=rand(.939,1.063);
    }
    entrance.x=centre;entrance.y=rand(198,224);
    if(three)entrance.z=rand(-34,31);
    const placed=[entrance];
    const order=rooms.filter(r=>r.id>1&&r!==queen);
    for(let i=order.length-1;i>0;--i){
      const k=Math.floor(rand(0,i+1));[order[i],order[k]]=[order[k],order[i]];
    }
    // Choose a good gap among a few random candidates. There are no
    // assigned slots for the side rooms, nor predetermined connections.
    for(const r of [queen,...order]){
      let best=0,selected;
      for(let j=0;j<33;j++){
        const x=r===queen?centre+rand(-95,95):rand(left,right);
        const y=r===queen?rand(265,deep):rand(181+r.ry,deep);
        const p={x,y};
        if(three)p.z=rand(-103+r.rz,73-r.rz);
        const [u,v]=project(p);
        let gap=2.22;
        for(const other of placed){
          const [a,b]=project(other);
          const dx=x-other.x,dy=y-other.y,w=r.rx+other.rx,h=r.ry+other.ry;
          gap=min(gap,((u-a)/(w+16))**2+((v-b)/(h+14))**2,
            (dx/(w+15))**2+(dy/(h+14))**2);
        }
        if(gap<=1)continue;
        const score=gap*rand(.60,1);
        if(score>best){best=score;selected=p;}
      }
      if(!selected)return false;
      Object.assign(r,selected);placed.push(r);
    }
    return true;
  }
  const inside=(r,p,pad)=>((p.x-r.x)/(r.rx+pad))**2+((p.y-r.y)/(r.ry+pad))**2+
    (r.z==null?0:((p.z-r.z)/(r.rz+pad))**2)<1;
  const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y,(p.z||0)-(q.z||0));
  function clear(n,e){
    const via=n.edges.map(o=>{
      const joint=e.a===o.a||e.a===o.b?e.a:e.b===o.a||e.b===o.b?e.b:-1;
      return {o,room:n.rooms[joint],d:o.width+e.width+3};
    });
    for(const p of e.path){
      // Only the shaft from the entrance may approach the soil surface.
      if(p.x<24||p.x>696||p.y>375||p.z<-98||p.z>66||e.a&&p.y<185)return false;
      for(const r of n.rooms)if(r.id!==e.a&&r.id!==e.b&&inside(r,p,e.width+6))return false;
      for(const {o,room,d} of via){
        if(room&&inside(room,p,7))continue;
        for(const q of o.path){
          const dx=p.x-q.x;
          if(abs(dx)>=d)continue;
          const dy=p.y-q.y,dz=(p.z||0)-(q.z||0);
          if(dx*dx+dy*dy+dz*dz<d*d&&(!room||!inside(room,q,7)))return false;
        }
      }
    }
    return true;
  }
  function propose(n,a,b,rand){
    const three=n.space===3,shaft=a===0;
    const bend=shaft?6:14;
    for(let i=0;i<4;i++){
      const amp=bend*(1-i*.24);
      const e=three?n.link(a,b,rand(7.55,9.25),rand(-amp,amp),rand(-amp*.65,amp*.65),
        rand(-amp,amp),rand(0,2*PI)):
        n.link(a,b,rand(-amp,amp),rand(3,7),rand(0,2*PI),rand(8.3,10.1));
      n.edges.pop();
      if(clear(n,e)){n.edges.push(e);return true;}
    }
    return false;
  }
  function connect(n,rand){
    if(!propose(n,0,1,rand))return false;
    const group=n.rooms.map(r=>r.id||1),degree=[1,1,0,0,0,0,0,0,0];
    const options=[],extra=[];
    for(let a=1;a<8;a++)for(let b=a+1;b<=8;b++){
      const d=distance(n.rooms[a],n.rooms[b]);
      if(d<(n.space===3?245:218))options.push({a,b,cost:d*rand(.67,1.36)});
    }
    options.sort((u,v)=>u.cost-v.cost);
    // A distance-biased random spanning tree, then a few independent
    // alternate ways back to the entrance. Every edge uses the same
    // coordinate samples for walking, rendering and distance estimates.
    for(const pair of options){
      const {a,b}=pair;
      if(group[a]===group[b]){extra.push(pair);continue;}
      if(degree[a]>=4||degree[b]>=4||!propose(n,a,b,rand))continue;
      const prev=group[b];
      for(let k=0;k<group.length;k++)if(group[k]===prev)group[k]=group[a];
      degree[a]++;degree[b]++;
    }
    if(n.edges.length!==8)return false;
    const count=Math.floor(rand(9,13));
    for(const {a,b} of extra){
      if(n.edges.length>=count)break;
      if(degree[a]>=4||degree[b]>=4||!propose(n,a,b,rand))continue;
      degree[a]++;degree[b]++;
    }
    if(n.edges.length<9)return false;
    n.rebuild();
    // Keep the initial crowding comparable to the example: both the
    // available space and the length of food trips matter to this model.
    if(max(...n.dist[0])>530||n.dist[0][4]>325)return false;
    return n.space===3?n.area>15.6&&n.area<19.4:n.area>18.9&&n.area<20.4;
  }
  function garden(n,id){
    if(!number(id))return false;
    const rand=generator(id),source=n.rooms;
    // Reject the whole proposal if a safe, connected layout cannot be
    // formed. No partially built plan or random draws enter the colony.
    const scratch=Object.create(Object.getPrototypeOf(n));
    scratch.space=n.space;scratch.sites=[];scratch.revision=0;
    if(n.space!==3)scratch.site=-1;
    for(let k=0;k<64;k++){
      scratch.rooms=source.map(r=>({...r}));scratch.edges=[];
      if(!scatter(scratch.rooms,n.space===3,rand)||!connect(scratch,rand))continue;
      n.rooms=scratch.rooms;n.edges=scratch.edges;n.layout=id;
      return true;
    }
    return false;
  }
  globalThis.NestPlans={number,next,garden,founding,project};
})();
