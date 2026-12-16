/* Spatial locomotion. All agent coordinates and distances are evaluated
   here, including the entrance, long before any projection to a display. */
(() => {
  'use strict';
  const {DT,clamp,HOLE}=Eco;
  const {dist,unit,dot,delta,floorY,hub,pointOn,append,newEdge,names}=Architecture;
  const {hypot,cos,sin,min,max,abs,sqrt,PI}=Math;
  const {surfaceY,hash}=Terrain;
  const lanes=new WeakMap();
  const traffic=new WeakMap();
  // Traffic is indexed by branch, travel direction and lateral offset.
  // Each file follows a single 3D curve. Distances along adjacent curves
  // must never be compared, since the outside of a bend is longer.
  function fileIndex(a,e){
    return a.edge*10+(a.node===e.a?0:5)+((a.file??a.lane)+1);
  }
  function trafficAt(model){
    let table=traffic.get(model);
    if(!table){table={tick:-1,files:[],active:[]};traffic.set(model,table);}
    if(table.tick!==model.tick){
      for(const file of table.active)file.length=0;
      table.active.length=0;
      for(const w of model.workers){
        if(w.edge<0)continue;
        const file=table.files[fileIndex(w,model.nest.edges[w.edge])]??=[];
        if(!file.length)table.active.push(file);
        file.push(w);
      }
      table.tick=model.tick;
    }
    return table;
  }
  function enter(model,a,id,e){
    const table=trafficAt(model),forward=a.node===e.a;
    // On a broad passage, a worker can use the second file on its
    // side if another worker is waiting at the lip. No global headcount.
    const preferred=e.width>=7.1&&a.lane>0?3:1;
    a.edge=id;
    a.joined=model.tick;
    a.file=preferred;
    if(e.width>=7.1){
      const file=table.files[fileIndex(a,e)];
      if(file?.length){
        let near=0,other=0;
        const limit=forward?0:lane(e,a,false).len;
        for(const b of file)if(b.edge===id&&abs(b.d-limit)<12)near++;
        if(near){
          a.file=4-preferred;
          const alternate=table.files[fileIndex(a,e)];
          if(alternate?.length){
            const end=forward?0:lane(e,a,false).len;
            for(const b of alternate)if(b.edge===id&&abs(b.d-end)<12)other++;
            if(other>=near)a.file=preferred;
          }
        }
      }
    }
    const file=table.files[fileIndex(a,e)]??=[];
    if(!file.length)table.active.push(file);
    file.push(a);
    a.d=forward?0:lane(e,a,false).len;
  }
  function limitPace(model,a,e,forward,speed){
    const others=trafficAt(model).files[fileIndex(a,e)];
    if(!others||others.length<2)return speed;
    for(const b of others){
      if(b===a||b.edge!==a.edge||a.node!==b.node)continue;
      const ahead=forward?b.d-a.d:a.d-b.d;
      if(ahead<0||ahead>13)continue;
      if(ahead===0){
        const order=(b.joined??0)-(a.joined??0);
        if(order>0||order===0&&b.id>a.id)continue;
      }
      if(ahead<=8.35)return 0;
      speed=min(speed,ahead-8.35);
    }
    return speed;
  }
  const record=(a,x,y,z,len)=>{
    const dx=x-a.x,dy=y-a.y,dz=z-a.z;
    if(abs(dx)>.04)a.face=Math.sign(dx);
    if(abs(dx)+abs(dy)+abs(dz)>.0001){
      a.dx=dx;a.dy=dy;a.dz=dz;
    }
    a.walk+=len??hypot(dx,dy,dz);
    a.x=x;a.y=y;a.z=z;
  };
  function chamberStep(a,r,tx,tz,budget) {
    const x=tx-a.x,z=tz-a.z;
    const d=hypot(x,z);
    if(d<.000001){record(a,tx,floorY(r,tx,tz),tz);return true;}
    let f=min(budget/d,1),y=0;
    for(let n=0;n<3;n++){
      y=floorY(r,a.x+f*x,a.z+f*z);
      const len=hypot(f*d,y-a.y);
      if(len<=budget+1e-7)break;
      f*=budget/len;
    }
    const xx=a.x+x*f,zz=a.z+z*f;
    record(a,xx,floorY(r,xx,zz),zz);
    return f>=1-1e-7;
  }
  function move3(a,p,speed){
    const distance=dist(a,p);
    if(distance<=speed){record(a,p.x,p.y,p.z);return true;}
    const t=speed/distance;
    record(a,a.x+t*(p.x-a.x),a.y+t*(p.y-a.y),a.z+t*(p.z-a.z));
    return false;
  }
  // Parallel transport of a side vector avoids a sudden flip as a tunnel
  // bends through the vertical. Every lane has its own measured 3D arc.
  function lane(e,a,forward) {
    const side=(a.file??a.lane??0)*(forward?1:-1);
    const key=side+3;
    let list=lanes.get(e);
    if(!list){list=[];lanes.set(e,list);}
    if(list[key])return list[key];
    const path=e.path,l=newEdge(e.a,e.b,e.width,path[0]);
    let u=null;
    for(let i=1;i<path.length-1;i++){
      const p=path[i],d=delta(path[max(0,i-3)],path[min(path.length-1,i+3)]);
      if(!u)u=hypot(d.x,d.z)>.1?unit(-d.z,0,d.x):unit(1,0,0);
      const proj=dot(u,d);
      u=unit(u.x-d.x*proj,u.y-d.y*proj,u.z-d.z*proj);
      const k=clamp(min(p.d,e.len-p.d)/16,0,1);
      const lateral=.193*side*e.width*k;
      const down=e.width*.29*k;
      append(l,{x:p.x+u.x*lateral-d.x*d.y*down,
        y:p.y+u.y*lateral+(1-d.y*d.y)*down,
        z:p.z+u.z*lateral-d.z*d.y*down});
    }
    append(l,path.at(-1));
    list[key]=l;return l;
  }
  function march(a,path,target,speed) {
    // A shaft constrains headings. Apply part of the open-plane speed
    // contrast along its tangent; this transfer is a model assumption.
    if(!speed)return abs(target-a.d)<.000001;
    const tangent=pointOn(path,a.d);
    const response=Terrain.slope(hypot(tangent.dx,tangent.dz),tangent.dy);
    const amount=min(abs(target-a.d),speed*(.62+.38*response.speed));
    a.d+=Math.sign(target-a.d)*amount;
    const p=pointOn(path,a.d);
    record(a,p.x,p.y,p.z,amount);
    return abs(target-a.d)<.000001;
  }
  function goal(r,rand){
    const dir=rand()*PI*2,radius=sqrt(rand())*.81;
    return {x:r.x+cos(dir)*radius*r.rx,z:r.z+sin(dir)*radius*r.rz};
  }
  Object.assign(globalThis.Colony.prototype,{
    seekSite(a){
      const nest=this.nest;
      // A worker remembers its last dig. It also sees workers leaving a
      // face in this room and at neighbouring tunnel mouths, not distant
      // jobs across the whole nest.
      let chosen=-1,best=0;
      for(const id of nest.sites){
        const e=nest.edges[id];
        const weight=nest.sealed?5:a.node===e.a?4:a.site===id?3:nest.links[a.node].includes(e.a)?1:0;
        if(!weight||this.crowdedFace(id))continue;
        const score=weight*(.72+.56*this.rand());
        if(score>best){best=score;chosen=id;}
      }
      if(chosen>=0){
        const room=nest.edges[chosen].a;
        this.seek(a,room,'front',nest.rooms[room]);
        return;
      }
      const local=nest.links[a.node].filter(i=>i!==0);
      const next=local.length&&(!a.node||this.rand()<.72)?
        local[Math.floor(this.rand()*local.length)]:a.node;
      this.seek(a,next,'patrol');
    },
    atWall(a){
      const n=this.nest,r=n.rooms[a.node];
      let id=n.sites.find(i=>n.edges[i].a===a.node);
      const limit=this.digPressure<.38?1:this.workers.length<26?1:this.workers.length<96?2:3;
      if(id==null&&r.id&&n.sites.length<limit&&this.digPressure>0&&!(r.blockedUntil>this.tick)){
        const nursery=n.rooms.reduce((k,x)=>k+Number(x.type==='brood'),0);
        if(n.probe(r.id,this.brood.length>nursery*20,this.env.heating,limit)){
          id=n.sites.at(-1);n.edges[id].started=this.tick;
          this.note('dig','#'+a.id+' が'+names[r.type]+'から通路を掘り始めました');
          this.rememberEvent(a,'breakGround');
        }else r.blockedUntil=this.tick+Math.round(Eco.STEPS*.19);
      }
      if(id==null||this.crowdedFace(id)){
        if(!a.node)this.seek(a,n.links[0][0],'stroll');
        else this.seek(a,r.id,'stroll');
        return;
      }
      if(dist(a,n.edges[id].path[0])>.01){this.seek(a,r.id,'front',r);return;}
      a.site=id;a.d=0;a.mode='burrow';a.action='front';a.strokes=0;
      a.onWall=false;a.removed=0;
    },
    crowdedFace(id){
      const e=this.nest.edges[id];
      let count=0;
      const limit=2+Math.floor(e.len/39);
      for(const b of this.workers)if(b.mode==='burrow'&&b.site===id&&!b.soil&&
        (b.d<9||++count>=limit))return true;
      return false;
    },
    outSoil(a){
      // Inspect the ring around the opening. Prefer a lightly occupied
      // sector, and keep the food trail clear when there is a choice.
      const grains=this.nest.grains??=[];
      const theta=this.rand()*PI*2,reach=16+this.rand()*11;
      let best=Infinity;
      for(let i=0;i<4;i++){
        const angle=theta+i*PI/2,x=HOLE+cos(angle)*reach,z=sin(angle)*reach;
        let cost=this.trail.sense(x,z)*.45;
        for(const g of grains)if((g.x-x)**2+(g.z-z)**2<25)cost++;
        if(this.rocks.some(r=>hypot(r.x-x,r.z-z)<r.r+4))cost+=8;
        if(cost<best){a.spoilX=x;a.spoilZ=z;best=cost;}
      }
      a.mode='field';a.disposing=true;a.marking=false;a.node=0;
      a.heading=Math.atan2(a.spoilZ,a.spoilX-HOLE);
    },
    soilTrip(a){
      const x=a.soil?a.spoilX:HOLE,z=a.soil?a.spoilZ:0;
      a.heading=Math.atan2(z-a.z,x-a.x);
      const speed=(5.32+a.speed*.32)*this.activity*DT*(a.soil?.82:1);
      if(!this.groundStep(a,x-a.x,z-a.z,speed*Terrain.hillside(a).speed))return;
      if(a.soil){
        const grains=this.nest.grains;
        grains.push({x:a.x,z:a.z,tick:this.tick,id:a.id,clay:this.env.soil==='clay'});
        if(grains.length>168)grains.shift();
        a.soil=false;a.digs++;this.today.dug++;this.totals.dug++;
        this.rememberEvent(a,'soil');a.action='lost';
      }else{
        a.disposing=false;
        this.seek(a,this.nest.links[0][0],'stroll');
      }
    },
    placeWorker(a,r){
      a.lane=clamp(1+Math.round(a.offset/2),-1,2);
      const seed=a.id*13+this.initialSeed;
      const angle=hash(seed)*PI*2,radius=sqrt(hash(seed+2))*.74;
      a.x=r.x+r.rx*radius*cos(angle);a.z=r.z+r.rz*radius*sin(angle);
      a.y=floorY(r,a.x,a.z);a.dx=a.face;a.dy=0;a.dz=0;
    },
    walkQueen(q,r){
      if(this.tick%52===0){
        q.targetX=r.x+(this.rand()-.5)*r.rx*.41;
        q.targetZ=r.z+(hash(this.tick+this.initialSeed)-.5)*r.rz*.76;
      }
      if(q.action!=='lay')chamberStep(q,r,q.targetX??r.x,q.targetZ??r.z,.24);
    },
    groundStep(a,dx,dz,budget){
      const tx=clamp(a.x+dx,9,711),tz=clamp(a.z+dz,-70,70);
      let x=tx-a.x,z=tz-a.z,y=surfaceY(tx,tz);
      // Limit distance in xyz even when approaching the steep lip. Bisect
      // only on steep slopes, where one rescale can overshoot the budget.
      let d=hypot(x,y-a.y,z);
      if(d>budget+.000001){
        let lo=0,hi=1,m=budget/d;
        for(let i=0;i<8;i++){
          y=surfaceY(a.x+m*x,a.z+m*z);
          d=hypot(m*x,y-a.y,m*z);
          if(d<=budget){lo=m;if(d>=budget*.9995)break;}
          else hi=m;
          m=(hi+lo)*.5;
        }
        x*=lo;z*=lo;y=surfaceY(a.x+x,a.z+z);
      }
      record(a,a.x+x,y,a.z+z);
      if(a.x<=9||a.x>=711)a.heading=PI-a.heading;
      if(a.z<=-70||a.z>=70)a.heading=-a.heading;
      return hypot(tx-a.x,tz-a.z)<.00001;
    },
    seek(a,node,action,spot=null){
      const r=this.nest.rooms[node];
      if(!r?.open)throw Error('行き先が開通していません');
      const p=spot||!node?hub(r):goal(r,()=>this.rand());
      a.mode='travel';a.action=action;a.target=node;a.edge=-1;a.entering=true;
      a.goalX=p.x;a.goalY=floorY(r,p.x,p.z);a.goalZ=p.z;
    },
    inside(a){
      if(a.socialUntil>this.tick)return;
      if(a.mode==='wait'){
        a.wait-=DT*this.activity;
        if(a.wait<=0||a.signal>this.tick&&a.action==='guard')this.select(a);
        return;
      }
      const nest=this.nest;
      const speed=(5.32+a.speed*.32)*this.activity*DT*(a.soil?.82:1);
      if(a.mode==='burrow'){
        const e=nest.edges[a.site];
        if(e.progress>=1&&!a.soil)a.action='retrace';
        if(a.action==='front'||a.action==='dig'){
          // Another excavator can push the wall further away while this
          // worker waits. It has to catch up before it can take a new load.
          if(a.d<e.len-1e-6||a.action==='front'){
            a.action='front';
            let pace=speed;
            for(const b of this.workers){
              if(b.mode!=='burrow'||b.site!==a.site||b===a||b.soil||b.d<a.d||b.d===a.d&&b.id>a.id)continue;
              pace=min(pace,max(0,b.d-a.d-8.3));
            }
            if(march(a,e,e.len,pace)){
              a.action='dig';a.wait=a.strokes?.13:.64+this.rand()*.72;
            }
            return;
          }
          const face=nest.face(e);
          if(dist(a,face)>.00001){
            a.onWall=true;
            if(!move3(a,face,speed))return;
          }
          if((a.wait-=DT*this.activity)>0)return;
          const before=nest.excavated;
          // One transport represents a bout of excavation. A shaft advances
          // in short strokes. The ant must step forward between strokes.
          const expanding=e.phase==='chamber',pieces=expanding?1:4;
          const amount=(nest.sealed?.092:.123)*(this.env.soil==='clay'?11.07/14.50:1);
          const opened=nest.work(amount/pieces,this.env.heating,a);
          const removed=nest.excavated-before;
          a.removed+=removed;a.strokes++;
          if(removed>0){
            e.lastCut=this.tick;e.miner=a.id;
            e.lastPoint={x:a.x,y:a.y,z:a.z};
            // Compact read-only history. The centreline is append-only.
            // Keep the true time, path prefix, excavated chamber volume
            // and worker ID. The complete geometry is stored only once.
            (e.cuts??=[]).push([this.tick,e.path.length,e.widened??0,a.id,e.azimuth??0]);
          }
          if(!opened&&e.phase!=='chamber'&&a.strokes<pieces)return;
          a.soil=a.removed>0;
          if(opened){
            e.finished=this.tick;
            const msg=opened.id<0?'硬い壁で掘る向きを探し直します':opened.id===0?
              '働きアリが巣口を開けました。地上へ出られます':e.linked?
              names[opened.type]+'へ抜ける通路がつながりました':names[opened.type]+'が新しくできました';
            if(opened.id>=0)this.rememberEvent(a,'opened',opened.type);
            this.note('dig',msg);this.demand();
          }
          a.action=a.soil?'soil':'retrace';
        }else if(a.onWall){
          if(move3(a,e.path.at(-1),speed))a.onWall=false;
        }else if(march(a,e,0,speed)){
          if(a.soil)this.seek(a,nest.sealed?nest.queen:0,'soil');
          else this.wait(a,'rest',1);
        }
        return;
      }
      const r=nest.rooms[a.node];
      if(a.node===a.target){
        if(chamberStep(a,r,a.goalX,a.goalZ,speed))this.arrive(a);
        return;
      }
      if(a.edge===-1){
        if(a.entering){
          const need=dist(a,hub(r));
          if(!chamberStep(a,r,r.x,r.z,speed))return;
          a.entering=false;
          if(need>.0001)return; // never spend a time step twice
        }
        const next=nest.route[a.node][a.target];
        if(next<0){this.wait(a,'rest',1);return;}
        enter(this,a,next,nest.edges[next]);
      }
      const e=nest.edges[a.edge],forward=e.a===a.node,l=lane(e,a,forward);
      if(march(a,l,forward?l.len:0,limitPace(this,a,e,forward,speed))){
        a.node=forward?e.b:e.a;a.edge=-1;this.sampleStores(a);
      }
    }
  });
})();
