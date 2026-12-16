(() => {
  'use strict';
  const {HOLE,groundY,lerp,clamp,random} = Eco;
  const distance = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
  const names = {exit:'巣口', queen:'女王の部屋', brood:'育児室', food:'食料室', hall:'広間', rest:'休息室'};
  // The same centreline drives the cutaway, path-finding and each soil trip.
  function tunnel(a,b,bend,wave,phase,width) {
    const n = Math.max(12,Math.ceil(distance(a,b)/3)), path = [];
    const dx = b.x-a.x, dy = b.y-a.y, d = Math.hypot(dx,dy);
    let len = 0;
    for (let i=0; i<=n; i++) {
      const t=i/n;
      const offset = Math.sin(Math.PI*t) *
        (bend + wave * Math.sin(2*Math.PI*t + phase) + 1.9 * Math.sin(12*t + phase));
      const p = { x:lerp(a.x,b.x,t) - dy*offset/d, y:lerp(a.y,b.y,t) + dx*offset/d };
      if (i) len += distance(p,path[i-1]);
      path.push({...p,d:len});
    }
    return {a:a.id,b:b.id,path,len,width,progress:1,volume:0};
  }
  function pointOn(e,d) {
    const p=e.path, n=p.length-1;
    let i=clamp(Math.floor(n*d/e.len),0,n-1);
    while (i<n-1 && p[i+1].d<d) ++i;
    while (i>0 && p[i].d>d) --i;
    const a=p[i], b=p[i+1], t=clamp((d-a.d)/(b.d-a.d),0,1);
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),dx:b.x-a.x,dy:b.y-a.y};
  }
  class Nest {
    constructor(start,seed,layout=0) {
      this.seed = seed ^ 0x68765;
      this.rooms = [];
      this.edges = [];
      this.revision = 0;
      this.site = -1;
      this.completed = 0;
      this.add('exit',HOLE,groundY(0),13,6);
      if (start==='founder') {
        this.rooms[0].open=false;
        this.add('queen',364,269,29,16);
        this.queen=1;
        if(layout)NestPlans.founding(this,layout);
        const e = this.link(1,0,-14,14,1,8);
        e.progress=0;
        e.volume=e.len*e.width*.00038;
        this.site=0;
      } else {
        // Existing, populated nest at the beginning of observation only.
        this.add('hall',340,204,34,16);     // 1
        this.add('brood',219,222,43,20);
        this.add('food',462,219,38,18);
        this.add('queen',354,291,53,25);    // 4
        this.add('food',106,282,35,18);
        this.add('brood',582,278,45,21);
        this.add('rest',215,335,32,15);
        this.add('rest',479,329,33,16);
        this.queen=4;
        if(layout&&NestPlans.garden(this,layout)){this.rebuild();return;}
        this.link(0,1,-5,6,0,10);
        this.link(1,2,-4,8,.5,10);
        this.link(1,3,4,10,1,10);
        this.link(1,4,21,12,2,10);
        this.link(2,5,-5,8,3,9);
        this.link(2,4,13,7,0,8);
        this.link(3,6,-11,7,2,9);
        this.link(4,7,-5,9,2,9);
        this.link(4,8,9,8,1,9);
        this.link(5,7,5,10,1,8);
        this.link(6,8,-8,6,5,8);
      }
      this.rebuild();
    }
    add(type,x,y,rx,ry,open=true) {
      const room={type,x,y,rx,ry,id:this.rooms.length,open};
      this.rooms.push(room);
      return room;
    }
    link(from,to,bend,wave,phase,width) {
      const e=tunnel(this.rooms[from],this.rooms[to],bend,wave,phase,width);
      this.edges.push(e);
      return e;
    }
    get sealed() {return this.edges[0].progress<1;}
    get active() {return this.edges[this.site];}
    get count() {return this.rooms.length-1-(this.active && !this.sealed ? 1 : 0);}
    get area() {return this.baseArea + (this.active ? this.active.volume*this.active.progress : 0);}
    // Shortest paths through completed tunnels. No travel through the soil.
    rebuild() {
      const n=this.rooms.length;
      this.links=Array.from({length:n},()=>[]);
      const route=this.route=Array.from({length:n},()=>Array(n).fill(-1));
      const dist=this.dist=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:Infinity));
      this.baseArea = 0;
      for (const r of this.rooms) if (r.open && r.id>0) this.baseArea+=r.rx*r.ry*.0026;
      for (let i=0; i<this.edges.length; ++i) {
        const e=this.edges[i];
        if (e.progress<1) continue;
        this.baseArea+=e.len*e.width*.00038;
        this.links[e.a].push(e.b); this.links[e.b].push(e.a);
        dist[e.a][e.b]=dist[e.b][e.a]=e.len;
        route[e.a][e.b]=route[e.b][e.a]=i;
      }
      for (let k=0;k<n;++k) for(let i=0;i<n;++i) for(let j=0;j<n;++j)
        if (dist[i][k]+dist[k][j]<dist[i][j]) {
          dist[i][j]=dist[i][k]+dist[k][j];
          route[i][j]=route[i][k];
        }
      this.revision++;
    }
    closest(start,type) {
      let best=-1;
      for (const r of this.rooms) if (r.open && r.type===type && (best<0 || this.dist[start][r.id]<this.dist[start][best])) best=r.id;
      return best<0 ? this.queen : best;
    }
    // A worker probes the wall of its current room. Reject a direction when
    // there isn't enough unexcavated ground or the branch would cross a gallery.
    probe(id,needsBrood) {
      if (this.active || id===0) return;
      const r=this.rooms[id], rand=()=>random(this);
      const rx=24+rand()*10, ry=13+rand()*4;
      for (let i=0;i<12;i++) {
        const angle=rand()*2*Math.PI, len=79+rand()*70;
        const x=r.x+Math.cos(angle)*len, y=r.y+Math.sin(angle)*len*.75;
        if (x<rx+13 || x>707-rx || y<188+ry || y>374-ry) continue;
        if (this.rooms.some(s=>Math.hypot((x-s.x)/(rx+s.rx+30),(y-s.y)/(ry+s.ry+20))<1)) continue;
        if (this.edges.some(e=>e.path.some(p=>Math.hypot((x-p.x)/(rx+23),(y-p.y)/(ry+20))<1))) continue;
        const food=this.rooms.some(s=>s.type==='food');
        const type=needsBrood?'brood':!food || rand()<.39?'food':'rest';
        const target={id:this.rooms.length,type,x,y,rx,ry,open:false};
        const branch=tunnel(r,target,(rand()-.5)*22,rand()*6,rand()*6,7.5);
        let clear=true;
        for (let j=3;clear && j<branch.path.length;j+=3) {
          const p=branch.path[j];
          if (p.y<184 || p.y>375 || p.x<12 || p.x>708) clear=false;
          if (distance(p,r)<r.rx+10) continue;
          if (this.rooms.some(s=>s!==r && Math.hypot((p.x-s.x)/(s.rx+15),(p.y-s.y)/(s.ry+15))<1)) clear=false;
          if (this.edges.some(e=>e.path.some(q=>Math.abs(p.x-q.x)<17 && Math.abs(p.y-q.y)<17))) clear=false;
        }
        if (!clear) continue;
        branch.progress=0;
        branch.volume=branch.len*branch.width*.00038 + rx*ry*.0026;
        this.rooms.push(target);
        this.site=this.edges.push(branch)-1;
        // Extend the path matrix with an inaccessible row, exactly as it
        // would appear if a half-dug tunnel were saved and restored.
        this.rebuild();
        return;
      }
    }
    work(amount) {
      const e=this.active;
      if (!e) return null;
      e.progress=Math.min(1,e.progress+amount/e.volume);
      this.revision++;
      if (e.progress<1) return null;
      const r=this.rooms[e.b];
      r.open=true;
      this.site=-1;
      this.completed++;
      this.rebuild();
      return r;
    }
    serialize() {
      const {links,dist,route,...data}=this;
      return data;
    }
    static load(data) {
      const nest=Object.assign(Object.create(Nest.prototype),data);
      nest.rebuild();
      nest.revision=data.revision;
      return nest;
    }
  }
  globalThis.Architecture={Nest,pointOn,names};
})();
