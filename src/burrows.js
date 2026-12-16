/* Excavated 3-space, independent of Three.js. The skeleton is an index of
   paths through a union of ellipsoids and swept balls. A growing branch has
   no destination room until a worker reaches a place suitable for widening. */
(() => {
  'use strict';
  const {HOLE,clamp,lerp,random}=Eco;
  const {surfaceY,resistance}=Terrain;
  const {PI,abs,sqrt,cbrt,sin,cos,min,max,hypot}=Math;
  const names={exit:'巣口',queen:'女王の部屋',brood:'育児室',food:'食料室',hall:'広間',rest:'休息室'};
  // García Ibarra et al. (2024), §2.4 and §3.1. Ranges of mean
  // thicknesses; the three porosity peaks are treatment means at day 88.
  const CT={tunnel:[1.68,3.67],chamber:[4.41,7.61],peak:[7.6,13.1,16.9],depth:[13.7,17.2,19.3]};
  const UNIT=11, ENLARGE=6;
  // Capacity is dimensionless. Volumes in this enlarged model are not mm³.
  const SPACE=45000;
  const dist=(a,b)=>hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  const unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return {x:x/l,y:y/l,z:z/l}};
  const delta=(p,q)=>unit(q.x-p.x,q.y-p.y,q.z-p.z);
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const advance=(p,v,t)=>({x:p.x+t*v.x,y:p.y+t*v.y,z:p.z+t*v.z});
  const at=(p,q,u)=>({x:lerp(p.x,q.x,u),y:lerp(p.y,q.y,u),z:lerp(p.z,q.z,u)});
  const size=r=>4*PI/3*r.rx*r.ry*r.rz;
  const tube=(e,len)=>PI*e.width*e.width*max(0,len);
  const relative=(r,p,pad=0)=>((p.x-r.x)/(r.rx+pad))**2+((p.y-r.y)/(r.ry+pad))**2+((p.z-r.z)/(r.rz+pad))**2;
  const near=(r,s,pad)=>((s.x-r.x)/(r.rx+s.rx+pad))**2+((s.y-r.y)/(r.ry+s.ry+pad))**2+((s.z-r.z)/(r.rz+s.rz+pad))**2<1;
  // Ant centres follow the floor of each chamber. The hub is the point at
  // which a worker leaves a chamber floor to enter a particular tunnel.
  const floorY=(r,x,z)=>r.id?r.y+.52*r.ry*sqrt(max(0,1-((x-r.x)/r.rx)**2-((z-r.z)/r.rz)**2)):r.y;
  const hub=r=>({x:r.x,y:floorY(r,r.x,r.z),z:r.z});
  const newEdge=(a,b,width,p)=>({a,b,width,path:[{...p,d:0}],len:0,progress:0,volume:0});
  function append(e,p){
    const last=e.path.at(-1),d=dist(last,p);
    if(d<1e-8)return;
    const count=Math.ceil(d/2.7),first=last.d;
    for(let k=1;k<=count;k++)e.path.push({...at(last,p,k/count),d:first+d*k/count});
    e.len=first+d;
  }
  function pointOn(e,d){
    const path=e.path,n=path.length-1;
    if(n===0)return {...path[0],dx:0,dy:1,dz:0};
    let i=clamp(Math.floor(n*d/e.len),0,n-1);
    while(i<n-1 && path[i+1].d<d)++i;
    while(i>0 && path[i].d>d)--i;
    const a=path[i],b=path[i+1],t=clamp((d-a.d)/(b.d-a.d),0,1);
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
      dx:b.x-a.x,dy:b.y-a.y,dz:b.z-a.z};
  }
  // Distance to already opened space, including the interior of *segments*.
  const gap2=(p,a,b)=>{
    const x=p.x-a.x,y=p.y-a.y,z=p.z-a.z;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const t=clamp((x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
    return (x-dx*t)**2+(y-dy*t)**2+(z-dz*t)**2;
  };
  // A path grows only by appending points. Use its enclosing box to skip
  // distant tubes. Keep the index out of saved games and historical views.
  const envelopes=new WeakMap();
  function nearPath(p,e,dx,dy=dx,dz=dx){
    let box=envelopes.get(e);
    if(!box){
      box={count:0,x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity};
      envelopes.set(e,box);
    }
    while(box.count<e.path.length){
      const q=e.path[box.count++];
      box.x0=min(box.x0,q.x);box.x1=max(box.x1,q.x);
      box.y0=min(box.y0,q.y);box.y1=max(box.y1,q.y);
      box.z0=min(box.z0,q.z);box.z1=max(box.z1,q.z);
    }
    return p.x>=box.x0-dx&&p.x<=box.x1+dx&&p.y>=box.y0-dy&&p.y<=box.y1+dy&&
      p.z>=box.z0-dz&&p.z<=box.z1+dz;
  }
  function inTube(p,e,pad=0) {
    const w=e.width+pad;
    if(e.path.length>8&&!nearPath(p,e,w))return false;
    for(let i=1;i<e.path.length;i++){
      const a=e.path[i-1],b=e.path[i];
      if(abs(p.x-b.x)>w+3||abs(p.y-b.y)>w+3||abs(p.z-b.z)>w+3)continue;
      if(gap2(p,a,b)<=w*w)return true;
    }
    return false;
  }
  function within(p,w,h=w,d=w){
    return p.x>w+10 && p.x<710-w && p.y>173+h && p.y<392-h &&
      p.z> -111+d && p.z<79-d;
  }
  function radiusAt(r,from,dir){
    const axes=['x','y','z'];let a=0,b=0,c=-1;
    for(const s of axes){
      const u=(from[s]-r[s])/r['r'+s],v=dir[s]/r['r'+s];
      a+=v*v;b+=u*v;c+=u*u;
    }
    return (sqrt(max(0,b*b-a*c))-b)/(a||1);
  }
  const exposed=(e,a,b)=>{
    const from=radiusAt(a,e.path[0],delta(e.path[0],e.path[1]));
    const to=radiusAt(b,e.path.at(-1),delta(e.path.at(-1),e.path.at(-2)));
    return max(0,e.len-from-to);
  };
  class Nest {
    constructor(start,seed,layout=0) {
      this.space=3;
      this.seed=seed^0x68765;
      this.strata=seed>>>0;
      this.rooms=[];this.edges=[];
      this.revision=0;this.sites=[];this.completed=0;this.joins=0;
      this.excavated=0;
      this.add('exit',HOLE,surfaceY(HOLE,0),0,11,5,11);
      if(start==='founder'){
        this.rooms[0].open=false;
        this.add('queen',364,251,-18,28,14,19);
        this.queen=1;
        if(layout)NestPlans.founding(this,layout);
        // The foundress has sealed her old entry. Reopening follows the
        // existing, loose plug. All later extension is generated at the tip.
        const e=newEdge(1,0,7.2,hub(this.rooms[1]));
        e.phase='plug';e.starter=true;e.aim=dist(e.path[0],this.rooms[0]);
        this.sites.push(this.edges.push(e)-1);
      }else if(start==='young'){
        // An independent starting condition, after the first workers have
        // reopened the entrance and widened the founding chamber.
        this.add('queen',364,251,-18,42,18,29);
        this.queen=1;
        if(layout)NestPlans.founding(this,layout);
        this.link(1,0,7.2,-7,0,-8,3);
      }else{
        // Preserve room roles and colony sizes for comparisons. Layout 0
        // retains the original reference coordinates and links.
        this.add('hall',340,202,16,33,15,23);
        this.add('brood',215,228,-54,41,20,25);
        this.add('food',466,216,49,37,17,23);
        this.add('queen',350,294,40,50,22,30);
        this.add('food',103,272,38,34,17,20);
        this.add('brood',589,266,-52,44,20,28);
        this.add('rest',212,321,23,32,15,20);
        this.add('rest',485,322,-50,33,16,23);
        this.queen=4;
        if(layout&&NestPlans.garden(this,layout)){this.rebuild();return;}
        // Each bend is an xyz displacement of the centreline, in model units.
        this.link(0,1,8.7, 8,0,-3,1);
        this.link(1,2,8.6,-2,-9,13,2);
        this.link(1,3,8.7, 1,8,-10,3);
        this.link(1,4,9.0,-13,1,7,4);
        this.link(2,5,8.4,-2,7,-18,5);
        this.link(2,4,7.3,12,-10,-8,6);
        this.link(3,6,8.1, 1,12,-1,7);
        this.link(4,7,7.8, 0,11,-26,8);
        this.link(4,8,8.5, 4,9,20,9);
        this.link(5,7,7.3, 3,-8,6,10);
        this.link(6,8,7.7,-1,8,-15,11);
      }
      this.rebuild();
    }
    add(type,x,y,z,rx,ry,rz){
      const r={type,x,y,z,rx,ry,rz,id:this.rooms.length,open:true};
      this.rooms.push(r);return r;
    }
    link(from,to,width,bx=0,by=0,bz=0,seed=0) {
      const a=this.rooms[from],b=this.rooms[to],p=hub(a),q=hub(b);
      const e=newEdge(from,to,width,p);
      const n=Math.ceil(dist(p,q)/2.45);
      for(let i=1;i<n;i++){
        const t=i/n,u=sin(PI*t),v=sin(PI*2*t+seed)*u,point=at(p,q,t);
        point.x+=u*bx+v*4;
        point.y+=u*by+v*5.5+2.1*u*sin(15*t+seed);
        point.z+=u*bz+u*5.7*sin(8*t-seed);
        append(e,point);
      }
      append(e,q);
      e.progress=1;
      e.volume=tube(e,exposed(e,a,b));
      this.edges.push(e);return e;
    }
    get sealed(){return !this.edges.length||this.edges[0].progress<1;}
    get site(){return this.sites[0]??-1;}
    get active(){return this.edges[this.site];}
    get count(){return this.rooms.length-1;}
    get volume(){return this.sites.reduce((total,i)=>total+this.edges[i].volume,this.baseVolume);}
    // Same interface as the thin colony. In this nest it measures the
    // carrying capacity derived from gallery and chamber VOLUME.
    get area(){return this.volume/SPACE;}
    get tip(){return this.active&&this.face(this.active);}
    face(e){
      // The next load in a developing room comes from its growing rim.
      // Each worker returns to the tunnel hub before retracing the shaft.
      const part=this.partialRoom(e);
      if(!part)return e.path.at(-1);
      const angle=e.azimuth??0;
      const x=part.x+.79*part.rx*cos(angle),z=part.z+.79*part.rz*sin(angle);
      return {x,y:floorY(part,x,z),z};
    }
    get partials(){return this.sites.map(i=>this.partialRoom(this.edges[i])).filter(Boolean);}
    get depth(){
      let d=0;
      for(const r of this.rooms)if(r.open)d=max(d,r.y+r.ry-148);
      for(const e of this.edges)if(e.len&&e.progress)for(const p of e.path)d=max(d,p.y+e.width-148);
      for(const r of this.partials)d=max(d,r.y+r.ry-148);
      return d/UNIT;
    }
    get extent(){
      let z1=Infinity,z2=-Infinity;
      for(const r of this.rooms)if(r.open){z1=min(z1,r.z-r.rz);z2=max(z2,r.z+r.rz);}
      for(const e of this.edges)if(e.len&&e.progress)for(const p of e.path){z1=min(z1,p.z-e.width);z2=max(z2,p.z+e.width);}
      for(const r of this.partials){z1=min(z1,r.z-r.rz);z2=max(z2,r.z+r.rz);}
      return (z2-z1)/UNIT;
    }
    partialRoom(e=this.active){
      const r=e?.shell;
      if(!r||!e.widened)return null;
      const k=cbrt(min(1,e.widened/size(r)));
      // -1 identifies an unnumbered chamber, distinct from the entrance
      // (0). It already has a floor and a visible wall, but no graph node.
      return {...r,id:-1,y:r.y+(1-k)*.52*r.ry,rx:k*r.rx,ry:k*r.ry,rz:k*r.rz};
    }
    // Derived indices are rebuilt after changes to connectivity, never for
    // a camera move. Only complete tunnels are traversable by non-diggers.
    rebuild(){
      const n=this.rooms.length;
      this.links=Array.from({length:n},()=>[]);
      const route=this.route=Array.from({length:n},()=>Array(n).fill(-1));
      const d=this.dist=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:Infinity));
      this.baseVolume=0;
      for(const r of this.rooms)if(r.open&&r.id)this.baseVolume+=size(r);
      for(let i=0;i<this.edges.length;i++){
        const e=this.edges[i];if(e.progress<1)continue;
        this.baseVolume+=e.volume;
        if(e.b<0)continue;
        this.links[e.a].push(e.b);this.links[e.b].push(e.a);
        d[e.a][e.b]=d[e.b][e.a]=e.len;
        route[e.a][e.b]=route[e.b][e.a]=i;
      }
      for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        if(d[i][k]+d[k][j]<d[i][j]){
          d[i][j]=d[i][k]+d[k][j];route[i][j]=route[i][k];
        }
      }
      this.revision++;
    }
    closest(start,type){
      let best=-1;
      for(const r of this.rooms)if(r.open&&r.type===type&&(best<0||this.dist[start][r.id]<this.dist[start][best]))best=r.id;
      return best<0?this.queen:best;
    }
    contains(p,pad=0){
      if(this.rooms.some(r=>r.open&&relative(r,p,pad)<=1))return true;
      if(this.partials.some(r=>relative(r,p,pad)<=1))return true;
      return this.edges.some(e=>e.progress&&inTube(p,e,pad));
    }
    contact(a,b){
      if(a.mode==='field')return true;
      // A convex room permits contact throughout. Else test the line between
      // the two centres, so even adjacent parallel excavations stay separate.
      if(a.node===b.node&&a.edge<0&&b.edge<0)return true;
      const room=this.rooms[a.node],other=this.rooms[b.node];
      const edge=this.edges[a.edge],peer=this.edges[b.edge];
      for(let k=1;k<6;k++){
        const p=at(a,b,k/6);
        if(relative(room,p)<=1||relative(other,p)<=1)continue;
        if(edge&&inTube(p,edge)||peer&&peer!==edge&&inTube(p,peer))continue;
        if(!this.contains(p))return false;
      }
      return true;
    }
    cutTimes(tick){
      const times=new Set([Eco.STEPS/3,tick]);
      for(const e of this.edges){
        if(e.finished)times.add(e.finished);
        if(e.cuts)for(const row of e.cuts)times.add(row[0]);
      }
      return [...times].sort((a,b)=>a-b);
    }
    // Section planimetry for the notebook. Each row of an x-z slice is
    // a union of horizontal intervals, so a junction is counted only once.
    // Unit y/z samples, analytic x extents. Tubes are sampled at their
    // original path points as in the gallery, without the visual texture.
    profile(){
      const stride=256,rows=new Map(),areas=Array(23*UNIT).fill(0);
      function ellipsoid(x,y,z,rx,ry,rz){
        const lo=max(0,Math.ceil(y-ry-148.5)),hi=min(areas.length-1,Math.floor(y+ry-148.5));
        for(let j=lo;j<=hi;j++){
          const rem=1-((j+148.5-y)/ry)**2,dz=rz*sqrt(max(0,rem));
          for(let k=Math.ceil(z-dz-.5);k<=z+dz-.5;k++){
            const dx=rx*sqrt(max(0,rem-((k+.5-z)/rz)**2));
            const key=j*stride+k+128;
            let row=rows.get(key);
            if(!row)rows.set(key,row=[]);
            row.push([x-dx,x+dx]);
          }
        }
      }
      for(const r of [...this.rooms,...this.partials])if(r.id&&r.open!==false)
        ellipsoid(r.x,r.y,r.z,r.rx,r.ry,r.rz);
      for(const e of this.edges)if(e.len&&e.progress)
        for(const p of e.path)ellipsoid(p.x,p.y,p.z,e.width,e.width,e.width);
      for(const [key,row] of rows){
        row.sort((a,b)=>a[0]-b[0]);
        let right=-Infinity,amount=0;
        for(const [a,b] of row)if(b>right){
          amount+=b-max(a,right);right=b;
        }
        areas[Math.floor(key/stride)]+=amount;
      }
      const volume=areas.reduce((a,b)=>a+b,0);
      const shares=Array.from({length:23},(_,i)=>areas.slice(i*UNIT,(i+1)*UNIT)
        .reduce((a,b)=>a+b,0)/max(volume,1e-9));
      return {areas,shares,volume,peak:Nest.peak(areas)};
    }
    static peak(areas){
      let best=0,at=0;
      for(let start=0;start<=areas.length-UNIT;start++){
        let total=0;
        for(let i=0;i<UNIT;i++)total+=areas[start+i];
        if(total>best){best=total;at=start;}
      }
      return (at+.5*UNIT)/UNIT;
    }
    asOf(tick){
      // A view of the actual cavity history, never used for agent routing.
      const view=Object.create(Nest.prototype);
      const future=new Set();
      view.revision=tick;view.sites=[];view.edges=[];view.joins=0;view.lastMiner=null;
      for(const e of this.edges){
        if(!e.phase||e.finished<=tick){
          if(e.linked)view.joins++;
          view.edges.push(e);
          if(e.cuts?.at(-1)?.[0]===tick)view.lastMiner=e.cuts.at(-1)[3];
          continue;
        }
        const isRoom=e.b>0&&!e.linked&&!e.starter;
        if(isRoom)future.add(e.b);
        const rows=e.cuts;
        if(!rows||rows[0][0]>tick)continue;
        let i=rows.length-1;
        while(i>0&&rows[i][0]>tick)i--;
        const [time,count,widened,id,azimuth]=rows[i],path=e.path.slice(0,count);
        const partial={a:e.a,b:-1,path,width:e.width,len:path.at(-1).d,progress:.5};
        if(widened){
          partial.widened=widened;partial.azimuth=azimuth;
          partial.shell=e.shell||this.rooms[e.b];
        }
        if(time===tick){
          view.lastMiner=id;
          view.sites.push(view.edges.length);
        }
        view.edges.push(partial);
      }
      // The active set also contains paused rooms between workers' visits.
      // Materialise their partial shells independently of the highlight.
      view.rooms=this.rooms.filter(r=>!future.has(r.id));
      if(this.edges[0].starter&&!(this.edges[0].finished<=tick))view.rooms[0]={...view.rooms[0],open:false};
      const partials=view.edges.filter(e=>e.progress<1&&e.widened).map(e=>view.partialRoom(e));
      Object.defineProperty(view,'partials',{value:partials});
      return view;
    }
    serialize(){
      const {dist,route,links,baseVolume,...data}=this;
      return data;
    }
    static load(data){
      if(data.space!==3||!data.rooms?.length||!data.edges?.length)throw Error('この記録は立体巣の記録ではありません');
      const result=Object.assign(Object.create(Nest.prototype),data);
      result.rebuild();result.revision=data.revision;return result;
    }
  }
  globalThis.Architecture={Nest,pointOn,names,CT,UNIT,ENLARGE,SPACE,dist,dot,delta,unit,advance,at,size,tube,relative,near,
    floorY,hub,newEdge,append,within,radiusAt,nearPath,inTube};
})();
