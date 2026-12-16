'use strict';
const assert=require('node:assert/strict');
const {Eco,Labels}=globalThis.Colony?globalThis:require('../tools/engine.cjs');

function population(s,initial){
  const [adults0,brood0]=initial??(s.start==='founder'?[0,0]:s.start==='young'?[16,8]:[48,33]);
  assert.equal(s.workers.length,adults0+s.totals.born-s.totals.died,'成虫の収支');
  assert.equal(s.brood.length,brood0+s.totals.laid-s.totals.lost-s.totals.born,'子の収支');
  assert.equal(s.nextId,adults0+2+s.totals.born);
  assert.ok([s.sugar,s.protein,s.hunger,s.reserve].every(x=>Number.isFinite(x)&&x>=0));
  assert.ok(s.food.every(f=>f.amount>=0&&f.amount<=f.capacity+1e-9));
  assert.ok(s.trail.grid.every(x=>x>=0&&x<=9));
  assert.ok(s.history.every((r,i,h)=>r.tick<=s.tick&&(!i||r.tick>h[i-1].tick)));
  assert.ok(s.events.length<=180);
  assert.ok(s.events.every((r,i,h)=>r.tick<=s.tick&&(!i||r.tick<=h[i-1].tick)));
  assert.ok([s.queen,...s.workers].every(w=>!w.diary||w.diary.length<=16));
  const adults=new Map(s.workers.map(a=>[a.id,a]));
  const children=new Map(s.brood.map(b=>[b.id,b]));
  assert.equal(adults.size,s.workers.length);
  assert.equal(children.size,s.brood.length);
  for(const b of s.brood) {
    assert.ok([0,1,2].includes(b.stage));
    assert.ok(b.care>=0&&b.care<=1&&b.progress>=0);
    assert.ok(s.nest.rooms[b.node]?.open);
    if(b.carrier) assert.equal(adults.get(b.carrier)?.parcel,b.id);
  }
  for(const a of s.workers) {
    assert.ok(a.x>=0&&a.x<=Eco.W&&a.y>=0&&a.y<Eco.H);
    assert.ok(Labels.roles[a.role]&&Labels.activityNames[a.action],a.role+' '+a.action);
    if(a.load) assert.ok(a.load.qty>0&&a.load.qty<=1&&Eco.FOOD[a.load.type]);
    if(a.parcel) assert.equal(children.get(a.parcel)?.carrier,a.id);
    if(a.mode==='field') {
      assert.equal(s.nest.sealed,false);
      assert.ok(a.z>=-70&&a.z<=70);
      assert.ok(Number.isFinite(a.heading));
      assert.ok(a.wantSugar>=0&&a.wantSugar<=1&&a.wantProtein>=0&&a.wantProtein<=1);
      assert.equal(a.y,s.nest.space===3?Terrain.surfaceY(a.x,a.z):Eco.groundY(a.z));
    }else{
      assert.ok(s.nest.rooms[a.node]?.open);
      if(a.mode==='travel') assert.ok(s.nest.rooms[a.target]?.open);
    }
    if(a.edge>=0) assert.equal(s.nest.edges[a.edge]?.progress,1);
  }
}

function connected(nest) {
  const open=nest.rooms.filter(r=>r.open);
  assert.equal(open.filter(r=>r.id!==0).length,nest.count);
  assert.equal(nest.edges.filter(e=>e.progress<1).length,nest.sites?.length??Number(!!nest.active));
  assert.equal(nest.rooms[0].open,!nest.sealed);
  for(const r of open)for(const s of open) {
    if (r===s)continue;
    let i=r.id;
    let n=0,length=0;
    while(i!==s.id) {
      const edge=nest.edges[nest.route[i][s.id]];
      assert.ok(edge,'到達不能な部屋 '+i+' → '+s.id);
      assert.equal(edge.progress,1);
      assert.ok(edge.a===i || edge.b===i);
      i=edge.a===i?edge.b:edge.a;
      length+=edge.len;
      assert.ok(++n<=open.length,'通路が循環しています');
    }
    assert.ok(Math.abs(length-nest.dist[r.id][s.id])<1e-6);
  }
}
function collisionFree(s) {
  for(const a of s.workers)if(a.mode==='field'){
    for(const rock of s.rocks) {
      const dx=a.x-rock.x,dz=a.z-rock.z;
      assert.ok(dx*dx+dz*dz>=rock.r*rock.r,'石に入り込みました #'+a.id);
    }
    // Well above a normal round trip, even in the cold.
    assert.ok(a.disposing||a.fieldTime<300,'同じ外出が続いています #'+a.id);
  }
}
module.exports={population,connected,collisionFree};
