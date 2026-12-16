'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Colony,Eco,Architecture,Terrain}=require('../tools/engine3d.cjs');
const {population,connected,collisionFree}=require('../tests/invariants.cjs');
const {Nest,hub,dist,pointOn,UNIT}=Architecture;
const copy=x=>JSON.parse(JSON.stringify(x));
const almost=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const seated=(a,r)=>Object.assign(a,hub(r),{node:r.id,edge:-1,mode:'wait'});

test('狭い縦穴では先着順で譲り、逆向きの列も互いを通り抜けず進む',()=>{
  for(const width of [6.64,8.7]){
    const s=new Colony({start:'young'}),n=s.nest;
    const e=n.edges[0];e.width=width;
    s.workers.length=0;
    const list=[];
    for(let i=0;i<96;i++){
      const start=i%2,a=seated(s.worker(start),n.rooms[start]);
      s.seek(a,1-start,'stroll',n.rooms[1-start]);
      // Lower IDs arrive later. Late arrivals cannot crowd earlier workers out.
      list.push({a,start,release:Math.floor((95-i)/4),done:false});
    }
    const files=new Map();
    for(let j=0;j<950&&list.some(q=>!q.done);j++){
      s.tick++;
      for(const q of list){
        if(q.done||q.release>j)continue;
        const {a,start}=q,before={x:a.x,y:a.y,z:a.z};
        s.inside(a);
        assert.ok(dist(before,a)<5);
        if(j%11===0)assert.ok(n.contains(a,.001));
        if(a.node!==start){
          q.done=true;
          const key=start+'-'+a.file;
          assert.ok(q.release>=(files.get(key)??0),'後着の個体が先着の個体を追い越した');
          files.set(key,q.release);
        }
      }
      const moving=list.filter(({a,start})=>a.node===start&&a.edge===0&&a.walk>0);
      for(const {a} of moving)for(const {a:b} of moving){
        if(a.id<=b.id||a.node!==b.node||a.file!==b.file)continue;
        assert.ok(Math.abs(a.d-b.d)>8.34999);
      }
    }
    assert.ok(list.every(q=>q.done),'通路の片端で停止したままの個体がある');
    assert.equal(files.size,width<7.1?2:4);
  }
});

test('曲がりながら伸びた坑道も、壁との距離判定に直ちに反映する',()=>{
  const p={x:342,y:225,z:26},e=Architecture.newEdge(1,-1,7,p);
  Architecture.append(e,{...p,y:300});
  const tip={...p,z:-60,y:321};
  assert.equal(Architecture.inTube(tip,e),false);
  Architecture.append(e,tip);
  assert.equal(Architecture.inTube(tip,e),true);
  assert.equal(Architecture.inTube({...tip,x:p.x+7},e),true);
  assert.equal(Architecture.inTube({...tip,x:p.x+7.01},e),false);
});

test('傾斜の5資料と補間、測定域外での境界値',()=>{
  assert.deepEqual(Inclines.map(x=>x.degrees),[0,20,30,45,60]);
  for(const key of ['n','rows','filled','breaks'])assert.equal(
    Inclines.reduce((sum,row)=>sum+row[key],0),{n:345,rows:845608,filled:1,breaks:1}[key]);
  for(const x of Inclines){
    const phi=x.degrees*Math.PI/180;
    const r=Terrain.slope(Math.cos(phi),Math.sin(phi));
    almost(r.speed,x.speed/Inclines[0].speed);
    almost(r.turn,x.turn/Inclines[0].turn);
  }
  almost(Terrain.slope(0,1).speed,Terrain.response(60).speed);
  almost(Terrain.response(25).speed,(Terrain.response(20).speed+Terrain.response(30).speed)*.5);
  assert.notEqual(Terrain.resistance(345,272,-28,2),Terrain.resistance(345,272,28,2));
});

test('補充は地表に残っている自然の餌だけに働き、巣には直接届かない',()=>{
  for(const level of ['standard','off','rich']){
    const s=new Colony({start:'founder'});
    s.setEnv('supply',level);
    const f=s.food[0];f.amount=2;
    assert.ok(s.addFood('honey',279,38,12));
    const placed=s.food.at(-1);placed.amount=2;
    s.advance(75);
    assert.equal(s.sugar,0);assert.equal(s.protein,0);
    assert.equal(placed.amount,2);
    assert.equal(f.amount,level==='rich'?f.capacity:level==='off'?2:2+19/48);
    const copy=Colony.load(JSON.parse(JSON.stringify(s.serialize())));
    assert.equal(copy.env.rich,level==='rich');
    assert.equal(copy.env.renew,level!=='off');
  }
});

test('深さ方向の集計は同じ空間を二度数えず、単室の体積から1%以内',()=>{
  const n=new Nest('founder',37),r=n.rooms[1],p=n.profile();
  assert.ok(Math.abs(p.volume/Architecture.size(r)-1)<.01);
  assert.ok(Math.abs(p.peak-(r.y-148)/UNIT)<.1);
  almost(p.shares.reduce((a,b)=>a+b,0),1);
  n.rooms.push({...r,id:2});
  almost(n.profile().volume,p.volume);
  n.rooms[2].z+=60;
  almost(n.profile().volume,2*p.volume);
});

test('同じ断面の裏と表を結ぶ場合も3軸の弧長で経路を選ぶ',()=>{
  const n=new Nest('young',71);
  n.edges=[];n.rooms=[];
  for(const [x,y,z] of [[200,231,-62],[240,231,59],[240,256,-62],[300,231,-62]]){
    n.add('hall',x,y,z,10,8,8);
  }
  n.link(0,1,6);n.link(1,3,6);n.link(0,2,6);n.link(2,3,6);n.rebuild();
  assert.equal(n.route[0][3],2);
  assert.ok(n.dist[0][3]<n.edges[0].len+n.edges[1].len);
  const e=n.edges[0];
  assert.ok(e.len>125 && Math.abs(pointOn(e,e.len).z-pointOn(e,0).z)>120);
  let length=0;
  for(let i=1;i<e.path.length;i++)length+=dist(e.path[i-1],e.path[i]);
  almost(e.len,length);
  const s=new Colony({start:'young'});s.nest=n;
  const a=s.workers[0];s.workers=[a];
  seated(a,n.rooms[1]);s.seek(a,0,'stroll');
  const last=a.walk;
  for(let i=0;i<200&&a.mode==='travel';i++){s.tick++;s.inside(a);}
  assert.equal(a.node,0);assert.equal(a.mode,'wait');
  assert.ok(a.walk-last>121 && a.z< -61);
});

test('同じ画面位置でも奥行きが違う個体や壁の反対側の個体には伝わらない',()=>{
  const s=new Colony({start:'young'}),n=s.nest;
  const a=s.workers[0],b=s.workers[1];s.workers=[a,b];
  s.rand=()=>0;
  const r=n.add('rest',240,240,0,6,5,4),q=n.add('food',240,240,12,6,5,4);
  seated(a,r);seated(b,q);a.load={type:'honey',qty:1};
  b.z=50;s.meet();assert.equal(s.contacts.length,0);
  b.z=12;assert.ok(!n.contact(a,b));s.meet();assert.equal(s.contacts.length,0);
  seated(b,r);b.z=2;s.meet();
  assert.equal(s.contacts.length,1);assert.equal(s.totals.exchange,1);
  assert.equal(s.contacts[0].z,1);assert.ok(a.load.qty<1);
});

test('掘削は作業者が先端に到達したときだけ進み、行き先は先に存在しない',()=>{
  const s=new Colony({start:'young'}),n=s.nest;
  assert.equal(n.count,1);assert.equal(n.sites.length,0);
  const volume=n.volume;
  assert.ok(n.probe(1,true,1));
  const e=n.active,p=n.face(e);
  assert.equal(n.volume,volume);assert.equal(e.b,-1);
  n.work(.5);
  assert.equal(n.volume,volume);
  const a=Object.assign({},p,{z:p.z+7,site:n.site});
  n.work(.03,1,a);
  assert.equal(n.volume,volume);assert.equal(n.count,1);
  Object.assign(a,p);n.work(.03,1,a);
  assert.ok(n.volume>volume && n.count===1);
  const after=n.excavated;
  n.work(.03,1,a);assert.equal(n.excavated,after);
  s.workers.length=0;s.advance(Eco.STEPS);
  assert.equal(n.excavated,after);assert.equal(n.count,1);
  assert.deepEqual(n.links[1],[0]);
});

test('ひと部屋の巣から自律的に通路が伸び、壁を広げて排土する',()=>{
  const s=new Colony({start:'young'}),n=s.nest;
  let visited=false,removals=0,widening=false,turned=false,first=null;
  for(let i=0;i<3*Eco.STEPS;i++){
    const before=n.excavated;s.step();
    if(n.active && !first)first=n.active;
    if(n.active?.phase==='chamber' && n.partials.length){
      const part=n.partialRoom();
      assert.equal(part.id,-1);
      almost(dist(hub(part),n.active.path.at(-1)),0);
      assert.ok(n.contains(n.face(n.active)));
      widening=true;
    }
    if(n.excavated>before){
      removals++;
      const e=n.edges.find(q=>q.lastCut===s.tick);
      assert.ok(e);
      const w=s.workers.find(w=>w.id===e.miner);
      almost(dist(w,e.lastPoint),0);
      if(w.onWall)visited=true;
    }
    if(s.workers.some(a=>a.disposing&&a.soil))turned=true;
    if(i%100===0){population(s);connected(n);}
    if(n.count>=2&&turned&&widening&&visited)break;
  }
  assert.ok(first && first.progress===1);
  assert.ok(n.count>=2 && turned && widening && visited && removals>15);
  assert.ok(n.grains.length>0 && s.totals.dug>0);
  assert.ok(Math.abs(first.path[0].z-first.path.at(-1).z)>2);
  for(const [i,e] of n.edges.entries())if(e.phase==='blind'){
    assert.equal(e.b,-1);
    assert.ok(!n.route.some(row=>row.includes(i)));
  }
  const open=n.edges.find(e=>e.phase==='open'&&e.b>1&&!e.linked);
  assert.ok(open);
  const r=n.rooms[open.b];
  almost(dist(hub(r),open.path.at(-1)),0);
  assert.ok(n.dist[1][r.id]>0 && n.volume>=n.excavated);
});

test('開通した連絡路は両端から通れ、未貫通の枝は経路に入らない',()=>{
  // This initial condition produces an approach to a nearby room. Other
  // replicates can fill their space requirements without making any loops.
  const s=new Colony({start:'young',seed:12402}),n=s.nest;
  for(let i=0;i<34;i++)s.worker(1,14+85*s.rand());
  s.demand();
  let seen=false;
  for(let i=0;i<4*Eco.STEPS&&!n.joins;i++){
    s.step();
    for(const id of n.sites){
      const e=n.edges[id];
      if(e.phase==='join'){
        seen=true;
        assert.equal(e.b,-1);
        assert.ok(!n.links[e.a].includes(e.linkTo));
        assert.ok(!n.route.some(row=>row.includes(id)));
      }
    }
  }
  const e=n.edges.find(e=>e.linked);
  assert.ok(seen&&e&&n.joins>0);
  assert.ok(n.links[e.a].includes(e.b)&&n.links[e.b].includes(e.a));
  almost(dist(hub(n.rooms[e.b]),e.path.at(-1)),0);
  connected(n);
  assert.equal(s.workers.length,50+s.totals.born-s.totals.died);
});

test('同じ地形と初期値で再現し、掘る向きは地層・加熱によって変わる',()=>{
  function path(seed,heat){
    const s=new Colony({seed,start:'young'});s.setEnv('heating',heat);s.advance(1700);
    assert.ok(s.nest.edges.length>=2);
    return s.nest.edges[1].path;
  }
  const a=path(501,0);
  assert.deepEqual(path(501,0),a);
  assert.notDeepEqual(path(501,2),a);
  assert.notDeepEqual(path(502,0),a);
});

test('女王単独の封鎖、羽化、開通の順を守り、開通前は地上へ出ない',()=>{
  const s=new Colony({start:'founder',temp:25});
  s.advance(Eco.STEPS*32);
  assert.equal(s.nest.sealed,true);
  assert.equal(s.nest.edges[0].len,0);
  assert.equal(s.workers.length,0);
  for(let i=0;i<30*Eco.STEPS && s.nest.sealed;i++){
    s.step();
    if(s.nest.sealed)assert.ok(!s.workers.some(a=>a.mode==='field'));
  }
  assert.ok(s.firstWorker && s.workers.length);
  assert.ok(!s.nest.sealed && s.nest.rooms[0].open);
  connected(s.nest);population(s);
});

test('全個体の各歩が移動予算内で、モデルの掘られた領域か地表にある',()=>{
  for(const opt of [{start:'garden',warm:false},{start:'young',temp:27},{start:'garden',seed:14123,temp:20}]){
    const s=new Colony(opt),n=s.nest;
    let changes=0,onSurface=false,depth=0;
    for(let i=0;i<Eco.STEPS;i++){
      const last=[s.queen,...s.workers].map(a=>({a,x:a.x,y:a.y,z:a.z,walk:a.walk,mode:a.mode,action:a.action}));
      s.step();
      for(const p of last){
        const a=p.a,d=dist(p,a),moved=a.walk-p.walk;
        const limit=a===s.queen?.24:Math.max(5.32+a.speed*.32,a.speed*Eco.MM)*s.activity*Eco.DT;
        if(!(d<=moved+.00001&&moved<=limit+.00001)){
          assert.fail(JSON.stringify({i,id:a.id,from:p.mode+' '+p.action,to:a.mode+' '+a.action,d,moved,limit}));
        }
        if(a.mode==='field'){
          onSurface=true;almost(a.y,Terrain.surfaceY(a.x,a.z));
        }else{
          if(i%7===0)assert.ok(n.contains(a,.0001),'壁の外 #'+a.id+' '+a.action);
          depth=Math.max(depth,Math.abs(a.z));
        }
        if(p.mode!==a.mode)changes++;
      }
      if(i%117===0){population(s);collisionFree(s);connected(n);}
    }
    assert.ok(onSurface&&depth>UNIT*2&&changes>20);
  }
});

test('進行中の掘削・個体・接触履歴を復元後も同じ未来になる',()=>{
  for(const start of ['young','garden']){
    const s=new Colony({start,seed:8009});s.advance(987);
    const loaded=Colony.load(copy(s.serialize()));
    assert.equal(loaded.nest.space,3);
    s.advance(4567);loaded.advance(4567);
    const b=copy(loaded.serialize()),a=copy(s.serialize());
    for(const key of Object.keys(a))assert.deepEqual(a[key],b[key],start+' '+key);
    connected(loaded.nest);population(loaded);
  }
});

test('掘削記録から当時の3D形状を復元しても、現時点の巣は変化しない',()=>{
  const shape=n=>({
    rooms:n.rooms.filter(r=>r.open).map(r=>[r.id,r.x,r.y,r.z,r.rx,r.ry,r.rz]),
    paths:n.edges.filter(e=>e.len&&e.progress).map(e=>[e.width, ...e.path.flatMap(p=>[p.x,p.y,p.z])]),
    partials:n.partials.map(r=>[r.x,r.y,r.z,r.rx,r.ry,r.rz]),
    joins:n.joins,depth:n.depth
  });
  for(const start of ['young','garden','founder']){
    const s=new Colony({start,warm:false}),history=[];
    history.push([s.tick,shape(s.nest)]);
    if(start==='founder')while(!s.workers.length&&s.elapsed<50)s.advance(75);
    for(let i=0;i<2600;i++){
      s.step();
      if(i%31===0||s.nest.edges.some(e=>e.finished===s.tick))history.push([s.tick,shape(s.nest)]);
    }
    const save=JSON.stringify(s.serialize()),loaded=Colony.load(JSON.parse(save));
    for(const [tick,at] of history){
      const past=loaded.nest.asOf(tick);
      assert.deepEqual(shape(past),at,start+' '+tick);
    }
    const t=loaded.nest.cutTimes(s.tick);
    assert.ok(t.every((x,i)=>!i||x>t[i-1]));
    assert.equal(t.at(-1),s.tick);assert.equal(t[0],Eco.STEPS/3);
    assert.ok(t.length>3);
    assert.deepEqual(copy(loaded.serialize()),JSON.parse(save));
  }
});
