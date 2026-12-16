'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {Eco,Measured,Colony,Architecture}=require('../tools/engine.cjs');
const {population,connected,collisionFree}=require('./invariants.cjs');
const {STEPS,HOLE,groundY}=Eco;
const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<=eps,'期待 '+b+' / 計算 '+a);
const same=s=>createHash('sha256').update(JSON.stringify(s.serialize())).digest('hex');
const restore=s=>Colony.load(JSON.parse(JSON.stringify(s.serialize())));

test('公開表の集計数、補間、温度の境界',()=>{
  assert.equal(Measured.walk.length,69);
  assert.equal(Measured.info.points,145723);
  assert.equal(Measured.info.runwayMissing,5);
  close(Eco.markChance(1,true),84/117);
  close(Eco.markChance(6,true),52/130);
  close(Eco.markChance(10,true),Eco.markChance(6,true));
  close(Eco.branchChance(1,0),1435/1910);
  close(Eco.branchChance(1,0,true),1293/1875);
  close(Eco.branchChance(0,0),.5);
  close(Eco.branchChance(1,0)+Eco.branchChance(0,1),1);
  close(Eco.freshChance(200*Eco.MM,1),31/102);
  close(Eco.freshChance(1000*Eco.MM,1),62/104);
  close(Eco.markDensity(200*Eco.MM,0)/Eco.markDensity(200*Eco.MM,1),62/13);
  close(Eco.crowdFactor(9),.055/.315);
  assert.ok(Eco.crowdFactor(0)>Eco.crowdFactor(2));
  close(Eco.rates(17)[1],0);
  close(Eco.rates(24.7)[0],1/16.7);
  close(Eco.rates(23.9)[1],(1/13.5+1/10.2)/2);
  close(Eco.successAt(20.5),12/19);
  for(let i=170;i<270;i++)for(let j=0;j<3;j++){
    const a=Eco.rates(i/10)[j],b=Eco.rates((i+1)/10)[j];
    assert.ok(b>=a&&a>=0,'温度に対する発育率');
  }
});

test('道しるべは局所的に広がり、雨で早く減衰する',()=>{
  const a=new Eco.Trail(), b=new Eco.Trail();
  for(const t of [a,b]){
    t.drop(300,0,1);
    close(t.sense(300,0),1);
    assert.ok(t.sense(305,4)>0 && t.sense(305,4)<1);
    close(t.sense(315,0),0);
  }
  a.fade(47,'sun');b.fade(47,'rain');
  close(a.sense(300,0),Math.exp(-1),1e-6);
  assert.ok(a.sense(300,0)>b.sense(300,0));
  a.fade(500,'sun');
  assert.equal(a.active,false);
  for(let i=0;i<100;i++)a.drop(-3,-90,3);
  assert.ok(a.grid.every(v=>v<=9));
});

test('見えない食料や離れた貯蔵量を地表の個体に伝えない',()=>{
  const a=new Colony({warm:false}),b=new Colony({warm:false});
  const wa=a.workers[0],wb=b.workers[0];
  a.rocks=[];b.rocks=[];b.food=[];
  a.leave(wa);b.leave(wb);
  b.sugar=b.protein=500;b.demand();
  for(let i=0;i<8;i++){
    a.field(wa);b.field(wb);
    assert.deepEqual(wa,wb);
  }
  const berry=a.food[0];
  wa.x=berry.x;wa.z=berry.z;
  a.collect(wa,berry);
  const memory=JSON.stringify(wa.memory);
  a.removeFood(berry.id); a.addFood('protein',40,40,5);
  assert.equal(JSON.stringify(wa.memory),memory,'記憶は採餌時の情報を保持');
  assert.ok(!a.workers.slice(1).some(w=>w.memory));
});

test('個体の口移しは近くの相手だけ。渡した分と荷の収支が一致する',()=>{
  const s=new Colony({warm:false});s.workers.length=2;
  const [a,b]=s.workers;
  s.rand=()=>0;
  a.load={type:'honey',qty:1};
  const sugar=s.sugar;
  b.x=a.x+60;b.y=a.y;
  s.meet();
  assert.equal(s.contacts.length,0);
  b.x=a.x-7;
  s.meet();
  assert.equal(s.totals.exchange,1);
  assert.equal(s.contacts[0].share,true);
  assert.ok(b.signal>s.tick);
  assert.equal(b.diary.at(-1).peer,a.id);
  assert.equal(a.diary.at(-1).kind,'give');
  close(a.load.qty+s.sugar-sugar,1);
  s.meet();assert.equal(s.totals.exchange,1);
  a.action='unload';s.arrive(a);
  close(s.sugar-sugar,1);
  assert.equal(a.load,null);
});

test('混雑は対向する個体の接近で変わり、地表では口移ししない',()=>{
  const s=new Colony({warm:false});s.workers.length=2;
  const [a,b]=s.workers;
  s.leave(a);s.leave(b);s.rand=()=>0;
  a.x=200;b.x=211;a.z=b.z=0;a.heading=0;b.heading=Math.PI;
  a.load={type:'honey',qty:1};
  s.meet();
  assert.equal(s.totals.exchange,0);assert.equal(b.headOn,1);assert.ok(s.contacts[0].field);
  s.tick+=3;s.meet();assert.equal(b.headOn,1);
});

test('行動刻みはまとめて計算しても保存を挟んでも同一',()=>{
  const a=new Colony(),b=new Colony({warm:false});
  b.advance(300);
  assert.equal(same(a),same(b));
  for(let i=0;i<733;i++)a.step();
  b.advance(511);b.advance(222);
  assert.equal(same(a),same(b));
  const c=restore(a);
  assert.equal(same(a),same(c));
  for(const s of [a,c]) {
    s.setEnv('weather','rain');s.advance(130);
    s.setEnv('weather','sun');s.advance(1794);
    population(s);connected(s.nest);
  }
  assert.equal(same(a),same(c));
  assert.throws(()=>Colony.load({version:0}));
});

test('女王1匹から開通まで。働きアリの誕生より先に掘らない',()=>{
  const s=new Colony({start:'founder',temp:25});
  s.advance(37*STEPS);
  assert.equal(s.workers.length,0);assert.ok(s.brood.length);
  assert.equal(s.nest.active.progress,0);
  population(s);connected(s.nest);
  while(!s.founded && s.elapsed<46)s.advance(75);
  assert.ok(s.firstWorker.age>=37 && s.firstWorker.age<45);
  assert.equal(s.nest.sealed,true);assert.equal(s.totals.loads,0);
  s.advance(STEPS*5);
  assert.equal(s.nest.sealed,false);assert.ok(s.totals.dug>0);
  assert.ok(s.totals.loads>0);assert.ok(s.nest.count>1);
  population(s);connected(s.nest);
});

test('17℃では幼虫で発育が止まり、気温を戻すと卵から育つ',()=>{
  const s=new Colony({start:'founder',temp:17});
  s.advance(65*STEPS);
  assert.ok(s.counts().stages[1]>0);
  assert.equal(s.totals.born,0);assert.equal(s.nest.active.progress,0);
  s.setEnv('temp',99);assert.equal(s.env.temp,27);
  s.advance(29*STEPS);
  assert.ok(s.totals.born>0);population(s);
  const g=s.workers[0].growth;
  assert.deepEqual([g.low,g.high],[17,27]);
});

test('産卵を観察した個体は発育の各段階を保存し、既存の個体に日時を補わない',()=>{
  const garden=new Colony({warm:false});
  assert.ok([...garden.workers,...garden.brood].every(x=>!x.growth));
  const s=new Colony({start:'founder',temp:25});
  s.advance(STEPS*19);
  const nest=restore(s);
  while(!nest.founded && nest.elapsed<47)nest.advance(75);
  const g=nest.workers[0].growth;
  assert.deepEqual([g.low,g.high,g.first],[25,25,true]);
  assert.ok(g.laid<g.hatched && g.hatched<g.pupated && g.pupated<g.emerged);
  assert.equal(g.emerged,nest.tick);
  assert.equal((g.emerged-g.laid)/STEPS,nest.firstWorker.age);
  nest.setEnv('temp',17);
  nest.advance(75);
  assert.equal(g.low,25);
  assert.deepEqual(restore(nest).workers[0].growth,g);
});

test('巣の拡張工事は壁の位置に制約され、完成するまで経路に加わらない',()=>{
  const s=new Colony({warm:false});
  const n=s.nest;const initial=n.count;
  for(let i=0;i<80&&!n.active;i++)n.probe(i%8+1,true);
  assert.ok(n.active);
  const e=n.active;
  assert.equal(n.route[e.a][e.b],-1);
  n.work(e.volume*.5);assert.equal(n.count,initial);
  const pt=Architecture.pointOn(e,e.len);
  close(pt.x,n.rooms[e.b].x);close(pt.y,n.rooms[e.b].y);
  n.work(e.volume*.5);assert.equal(n.count,initial+1);
  assert.ok(n.route[e.a][e.b]>=0);connected(n);
});

test('食料と障害物を配置、追加、撤去できる。巣口と石の上には置かない',()=>{
  const s=new Colony({warm:false});
  assert.equal(s.addFood('honey',HOLE,0),false);
  assert.equal(s.addFood('honey',239,-15),false);
  assert.equal(s.addFood('bad',45,-14),false);
  assert.equal(s.addFood('berry',42,8,3),true);
  const f=s.food.at(-1);
  assert.ok(s.addFood('berry',42,10,2));assert.equal(f.amount,5);
  assert.equal(s.addRock(f.x,f.z),false);
  assert.equal(s.addRock(HOLE,0),false);
  s.removeFood(f.id);
  assert.ok(s.addRock(42,10));s.removeRock(s.rocks.at(-1).id);
  assert.equal(s.rocks.length,2);
  const a=s.workers[0];s.leave(a);
  a.x=430;a.z=0;a.y=groundY(0);
  assert.ok(s.addRock(426,8));collisionFree(s);
  const b=s.food[0];
  b.amount=0;s.setEnv('renew',false);s.advance(75);assert.equal(b.amount,0);
  s.setEnv('renew',true);s.advance(75);assert.ok(b.amount>0);
});

test('社会活動、出生・死亡・掘削が同一の行動モデルから生じる',()=>{
  const s=new Colony({seed:809394,warm:false});
  const initial=s.workers.length;
  for(let d=0;d<7;d++){
    s.advance(STEPS); population(s);connected(s.nest);collisionFree(s);
  }
  assert.ok(s.workers.length>initial);
  assert.ok(s.totals.exchange>0 && s.totals.loads>0 && s.totals.signalled>0);
  assert.ok(s.totals.born && s.totals.dug && s.nest.count>8);
  assert.ok(s.workers.some(a=>a.care>0 && a.journeys>0));
  assert.equal(s.history.length,8);
});

test('採餌できないと蓄えを失い、長く続けば巣が衰退する',()=>{
  const s=new Colony({warm:false});
  s.food=[];s.advance(30*STEPS);
  assert.equal(s.totals.loads,0);
  assert.equal(s.alive,false);
  population(s);connected(s.nest);
});
