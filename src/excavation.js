/* Construction takes place only when an individual has reached loose soil.
   A nascent tunnel has a local heading and a stochastic persistence length,
   not a hidden polyline. The destination, topology and final length emerge
   from repeated removal, material sampling, deflection and widening. */
(() => {
  'use strict';
  const {Nest,UNIT,ENLARGE,SPACE,CT,dist,unit,delta,dot,advance,size,tube,relative,near,
    floorY,hub,newEdge,append,within,radiusAt,nearPath,inTube}=Architecture;
  const {random,lerp,clamp}=Eco;
  const {resistance}=Terrain;
  const {abs,sin,cos,sqrt,min,max,PI,hypot}=Math;
  const turn=(v,jitter,rand,down)=>{
    const yaw=Math.atan2(v.z,v.x)+(rand()-.5)*jitter*2;
    const pitch=clamp(Math.asin(clamp(v.y,-1,1))+(rand()-.5)*jitter*1.6+down,-1.39,1.39);
    return {x:cos(yaw)*cos(pitch),y:sin(pitch),z:sin(yaw)*cos(pitch)};
  };
  // A preference, never a hard depth cutoff. Heat is a separate substrate
  // treatment; the measured CT lamp temperatures are not the air thermostat.
  // The terminal path sits below a prospective chamber's centre, near its floor.
  // Its offset, response width and preference strengths are model parameters.
  const FLOOR_OFFSET=9;
  const bias=(t,y)=>clamp((CT.peak[t]*UNIT-(y-148-FLOOR_OFFSET))/42,-1,1);
  function directionFree(nest,e,p,goal=-1){
    if(!within(p,e.width+2))return false;
    for(const r of nest.rooms){
      if(r.id===e.a||r.id===goal)continue;
      if(relative(r,p,e.width+3)<1)return false;
    }
    const src=nest.rooms[e.a];
    for(const other of nest.edges){
      if(other===e)continue;
      if(other.shell&&relative(other.shell,p,e.width+4)<1)return false;
      if((other.a===e.a||other.b===e.a)&&relative(src,p,3)<1)continue;
      if(goal>=0&&(other.a===goal||other.b===goal)&&relative(nest.rooms[goal],p,6)<1)continue;
      if(inTube(p,other,e.width+3))return false;
    }
    // No reversal into the tunnel being excavated.
    if(e.path.length>2)for(let i=0;i<e.path.length-1;i+=2){
      const a=e.path[i];
      if(e.len-a.d<30)break;
      if(dist(a,p)<2*e.width+4)return false;
    }
    return true;
  }
  function spaceFor(nest,e,r) {
    if(!within(r,r.rx+1,r.ry+1,r.rz+1))return false;
    if(nest.rooms.some(q=>near(q,r,10)))return false;
    for(const edge of nest.edges){
      if(edge===e)continue;
      if(edge.shell&&near(edge.shell,r,10))return false;
      const pad=edge.width+5;
      if(!nearPath(r,edge,r.rx+pad,r.ry+pad,r.rz+pad))continue;
      for(const q of edge.path)if(relative(r,q,edge.width+5)<1)return false;
    }
    return true;
  }
  function chamber(nest,e,scale=1) {
    const p=e.path.at(-1),r={...e.shape};
    r.rx*=scale;r.ry*=scale;r.rz*=scale;
    r.x=p.x;r.y=p.y-.52*r.ry;r.z=p.z;
    if(!spaceFor(nest,e,r))return false;
    e.shell=r;e.phase='chamber';e.widened=0;
    e.progress=.57;
    return true;
  }
  function joinable(nest,e,p){
    let end=null,best=Infinity;
    for(const r of nest.rooms){
      if(!r.open||!r.id||r.id===e.a||nest.links[e.a].includes(r.id))continue;
      if(nest.sites.some(i=>nest.edges[i].a===r.id&&nest.edges[i].linkTo===e.a))continue;
      const q=hub(r),distance=dist(q,p);
      if(distance>=best || distance>r.rx+25 || relative(r,p,25)>1)continue;
      const v=delta(p,q);
      if(dot(e.dir,v)<.3)continue;
      let ok=true;
      for(let d=2;d<distance;d+=3){
        if(!directionFree(nest,e,advance(p,v,d),r.id)){ok=false;break;}
      }
      if(ok){best=distance;end=r;}
    }
    return end;
  }
  function finish(nest,e,room) {
    e.progress=1;
    if(room){
      e.b=room.id;
      if(e.phase==='plug')room.open=true;
      else if(e.phase==='join'){nest.joins++;e.linked=true;}
      else e.volume-=size(room); // transferred to the opened room in rebuild()
      e.phase='open';
    }else e.phase='blind';
    for(const k of ['shape','shell','widened','dir','aim','turnIn','lining','linkTo','azimuth'])delete e[k];
    nest.sites.splice(nest.sites.indexOf(nest.edges.indexOf(e)),1);
    nest.completed++;nest.rebuild();
    return room||{id:-1,type:'blind'};
  }
  Object.assign(Nest.prototype,{
    probe(id,needsBrood,heat=1,limit=1){
      if(this.sites.length>=limit||!id||!this.rooms[id]?.open||this.sealed||
          this.sites.some(index=>this.edges[index].a===id))return false;
      const rand=()=>random(this),r=this.rooms[id],p=hub(r);
      const width=lerp(...CT.tunnel,.25+rand()*.52)*ENLARGE/2;
      const e=newEdge(id,-1,width,p);
      let best=-Infinity;
      for(let n=0;n<27;n++){
        const theta=2*PI*(n+rand())/27;
        const elevation=clamp((rand()-.5)*2.1+bias(heat,p.y)*.74,-1.38,1.38);
        const dir={x:cos(theta)*cos(elevation),y:sin(elevation),z:sin(theta)*cos(elevation)};
        const radius=radiusAt(r,p,dir);
        const start=advance(p,dir,max(1,radius-width*.86));
        const first=advance(p,dir,radius+7),next=advance(p,dir,radius+18);
        if(!directionFree(this,e,first)||!directionFree(this,e,next))continue;
        const score=rand()*.66-.53*resistance(first.x,first.y,first.z,this.strata)
          +(within(next,17,13,17)?.21:0)
          -.38*resistance(next.x,next.y,next.z,this.strata)+.48*dir.y*bias(heat,p.y);
        if(score>best){best=score;e.dir=dir;e.start=start;}
      }
      if(!e.dir)return false;
      // A visit to the current wall does not remove any earth. The interior
      // approach is inscribed in the already open parent chamber.
      append(e,e.start);delete e.start;
      e.lining=e.len;
      e.shape={rx:24+rand()*10,ry:lerp(...CT.chamber,.08+rand()*.51)*ENLARGE/2,rz:17+rand()*8};
      e.shape.type=needsBrood?'brood':!this.rooms.some(q=>q.type==='food')||rand()<.39?'food':'rest';
      e.turnIn=15+rand()*9;e.aim=73+rand()*52;
      e.phase='cut';
      this.sites.push(this.edges.push(e)-1);this.revision++;
      return true;
    },
    // One load, taken at the live face. Crossing a hard layer uses up more
    // effort for the same removed volume. No off-site growth timer exists.
    work(amount,heat=1,worker=null) {
      const e=worker&&this.edges[worker.site];
      if(!e||e.progress>=1||!(amount>0))return null;
      const p=this.face(e);
      if(!(dist(worker,p)<=.35))return null;
      const rand=()=>random(this);
      const hard=e.starter?1:resistance(p.x,p.y,p.z,this.strata);
      const budget=amount*SPACE/clamp(hard,.65,1.46);
      this.revision++;
      if(e.phase==='chamber'){
        const dv=min(budget,max(0,size(e.shell)-e.widened));
        e.widened+=dv;e.volume+=dv;this.excavated+=dv;
        e.azimuth=(e.azimuth??0)+2.4;
        e.progress=.57+.43*e.widened/size(e.shell);
        if(e.progress<1-1e-9)return null;
        const r=e.shell;
        return finish(this,e,this.add(r.type,r.x,r.y,r.z,r.rx,r.ry,r.rz));
      }
      if(e.phase==='plug'||e.phase==='join'){
        const to=this.rooms[e.phase==='plug'?0:e.linkTo];
        const q=hub(to),d=dist(p,q);
        const open=e.starter?.82:1;
        const step=min(d,budget/(PI*e.width**2*open));
        append(e,step>=d?q:advance(p,delta(p,q),step));
        const dv=tube(e,step);
        this.excavated+=dv;e.volume+=dv;
        if(step>=d-1e-8)return finish(this,e,to);
        e.progress=e.starter?e.len/e.aim:1-.39*dist(e.path.at(-1),q)/e.aim;
        return null;
      }
      const target=e.len>=43&&joinable(this,e,p);
      if(target){
        e.phase='join';e.linkTo=target.id;e.aim=dist(hub(target),p);
        return this.work(amount,heat,worker);
      }
      const stride=min(6.5,205*amount,budget/(PI*e.width**2));
      const tendency=.22*bias(heat,p.y);
      let best=-Infinity,chosen=null;
      const straight=e.turnIn>0;
      // Probe a short cone ahead. Deflection is only possible in unoccupied
      // soil, including the z-direction behind an existing chamber.
      for(let i=0;i<23;i++){
        const v=i===0?e.dir:turn(e.dir,i<8?.48:1.16,rand,tendency);
        const tip=advance(p,v,stride);
        const beyond=advance(p,v,stride+3);
        if(!directionFree(this,e,advance(p,v,stride*.45))||!directionFree(this,e,tip)||
          !directionFree(this,e,beyond))continue;
        const value=.44*dot(e.dir,v)-resistance(tip.x,tip.y,tip.z,this.strata)+
          (within(tip,26,18,22)?.27:0)+
          .14*rand()+.31*bias(heat,tip.y)*v.y;
        if(value>best){chosen=v;best=value;}
        if(i===0&&straight&&within(tip,25,19,23)||i>=7&&chosen)break;
      }
      if(!chosen){
        if(e.len>=48 && (chamber(this,e)||chamber(this,e,.82)))return this.work(amount,heat,worker);
        // A blocked heading leaves a blind branch; do not tunnel through a
        // wall or create an imaginary room. Another worker can try elsewhere.
        return finish(this,e,null);
      }
      append(e,advance(p,chosen,stride));
      const dv=tube(e,stride);
      this.excavated+=dv;e.volume+=dv;
      e.turnIn=(straight&&chosen===e.dir?e.turnIn:13+rand()*13)-stride;e.dir=chosen;
      e.progress=min(.55,.53*(e.len-e.lining)/(e.aim-e.lining));
      // Away from favourable depths, a miner may choose another short cut
      // instead of widening. A blocked tip can still become a room anywhere.
      if(e.len>=e.aim && e.len<e.aim+45){
        const reluctance=abs(bias(heat,e.path.at(-1).y));
        if(rand()<.94*reluctance)return null;
      }
      if(e.len>=e.aim && !chamber(this,e)){
        if(e.len>e.aim+24&&chamber(this,e,.85))return null;
        if(e.len>e.aim+68)return finish(this,e,null);
      }
      return null;
    }
  });
})();
