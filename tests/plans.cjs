'use strict';
// Run once for each edition. They have deliberately different movement and
// excavation models, but share the candidate selector and room identities.
const assert=require('node:assert/strict');
const three=process.argv.includes('--3d');
const {Eco,Colony,Architecture:{Nest}}=require(three?'../tools/engine3d.cjs':'../tools/engine.cjs');
const {connected,population,collisionFree}=require('./invariants.cjs');
const starts=three?['garden','young','founder']:['garden','founder'];
const shape=n=>[n.rooms,n.edges.map(e=>[e.a,e.b,e.width,e.path])];
const count=process.argv.includes('--sample')?10000:125;
const networks=new Set(),frequency={};
let minDepth=Infinity,maxDepth=-Infinity;
for(let i=0;i<count;i++){
  const layout=i*25933%999999+1;
  const n=new Nest('garden',809394,layout);
  assert.equal(n.layout,layout);
  assert.equal(n.count,8);
  assert.equal(n.rooms[n.queen].type,'queen');
  assert.ok(n.edges.length>=9&&n.edges.length<=12);
  assert.equal(n.links[0].length,1);
  assert.equal(n.revision,1);
  assert.equal(n.joins||0,0);
  assert.equal(n.completed,0);
  connected(n);
  assert.ok(Math.max(...n.dist[0])<=530&&n.dist[0][n.queen]<=325);
  assert.ok(n.area>(three?15.6:18.9)&&n.area<(three?19.4:20.4));
  const key=n.edges.map(e=>e.a+'-'+e.b);
  assert.equal(new Set(key).size,key.length);
  networks.add(key.sort().join('.'));
  frequency[n.edges.length]=(frequency[n.edges.length]||0)+1;
  for(const r of n.rooms.slice(1)){
    assert.ok(r.x>r.rx+10&&r.x<710-r.rx);
    assert.ok(r.y>173+r.ry&&r.y<392-r.ry);
    if(three)assert.ok(r.z>-111+r.rz&&r.z<79-r.rz);
    for(const s of n.rooms.slice(1,r.id)){
      assert.ok(Math.hypot((r.x-s.x)/(r.rx+s.rx+15),(r.y-s.y)/(r.ry+s.ry+14))>=1);
    }
  }
  if(three){
    minDepth=Math.min(minDepth,n.depth);maxDepth=Math.max(maxDepth,n.depth);
    assert.ok(n.extent>4&&n.extent<18);
  }
  for(const e of n.edges){
    assert.ok(e.len>0&&e.progress===1&&e.volume>=0);
    const points=e.path;
    for(const [r,p] of [[n.rooms[e.a],points[0]],[n.rooms[e.b],points.at(-1)]]){
      const origin=three?Architecture.hub(r):r;
      assert.ok(Math.hypot(p.x-origin.x,p.y-origin.y,(p.z||0)-(origin.z||0))<1e-6);
    }
    for(let j=1;j<points.length;j++){
      const p=points[j];
      assert.ok(p.d>points[j-1].d&&p.d<=e.len+1e-6);
      if(three)assert.ok(p.z>=-98&&p.z<=66);
      if(e.a!==0)assert.ok(p.y>=185&&p.y<=375);
    }
  }
}
assert.ok(networks.size>count*.9);
assert.equal(Object.keys(frequency).length,4);
console.log(three?'3D':'2D',count,'巣、異なる接続',networks.size,'通路本数ごとの数',frequency,
  three?[minDepth.toFixed(2),maxDepth.toFixed(2)]:[]);
for(const start of starts){
  const regular=new Nest(start,809394);
  assert.deepEqual(shape(regular),shape(new Nest(start,809394,0)));
  const items=[1,219021,999999,86795];
  const seen=new Set();
  for(const layout of items){
    const n=new Nest(start,809394,layout);
    assert.notDeepEqual(shape(n),shape(regular));
    assert.deepEqual(shape(n),shape(new Nest(start,53,layout)),'行動の乱数種で初期形状は変わらない');
    assert.equal(n.seed,regular.seed);
    assert.equal(n.count,start==='garden'?8:1);
    assert.equal(n.sealed,start==='founder');
    connected(n);
    const queen=n.rooms[n.queen];
    seen.add([queen.x,queen.y,queen.z].join());
    const s=new Colony({start,layout,warm:false});
    assert.equal(s.seed,new Colony({start,warm:false}).seed,'配置は行動の乱数列を消費しない');
    assert.deepEqual(shape(s.nest),shape(n));
    const zero=s.tick;
    s.advance(start==='founder'?44*Eco.STEPS:Eco.STEPS);
    assert.ok(!s.nest.sealed&&s.workers.length>0);
    if(start==='garden')assert.ok(s.totals.loads>0&&s.totals.dug>0&&s.totals.exchange>0);
    if(three){
      const past=s.nest.asOf(zero);
      assert.equal(past.count,n.count);
      assert.equal(past.rooms[0].open,n.rooms[0].open);
      assert.deepEqual(past.edges.map(e=>e.path),n.edges.filter(e=>e.progress===1).map(e=>e.path));
    }
    const saved=JSON.stringify(s.serialize());
    const restored=Colony.load(JSON.parse(saved));
    assert.equal(restored.nest.layout,layout);
    s.advance(247);restored.advance(247);
    assert.equal(JSON.stringify(s.serialize())===JSON.stringify(restored.serialize()),true,'再開した巣は同じ行動を続ける');
    population(s);connected(s.nest);collisionFree(s);
  }
  assert.equal(seen.size,items.length);
}
console.log('番号の再現、個体の初期化、開通、採餌、土運び、過去の形、保存復元の一致を確認');
