'use strict';
// Repeat the initial-condition comparison without a browser or an extra
// two-hour warm-up. Each run starts at 08:00 with the same behavioural seed.
const fs=require('node:fs');
const {resolve}=require('node:path');
const {Colony,Eco}=require('./engine3d.cjs');
const {population,connected,collisionFree}=require('../tests/invariants.cjs');
const runs=[];
const seed=809394;
for(const [start,count,days] of [['garden',18,30],['founder',6,49],['young',8,30]]){
  for(let i=0;i<=count;i++){
    const layout=i*43661,s=new Colony({start,layout,seed,temp:25,warm:false}),n=s.nest;
    const row={start,layout,links:n.edges.filter(e=>e.progress===1).length,capacity:+n.area.toFixed(3),depth:+n.depth.toFixed(2),periods:[]};
    for(let day=1;day<=days;day++){
      s.advance(Eco.STEPS);
      population(s);connected(n);collisionFree(s);
      if([1,7,14,30,40,49].includes(day))row.periods.push({
        day,rooms:n.count,workers:s.workers.length,loads:s.totals.loads,dug:s.totals.dug,
        sharing:s.totals.exchange,dead:s.totals.died,closed:n.sealed,depth:+n.depth.toFixed(2)
      });
    }
    runs.push(row);
    const last=row.periods.at(-1);
    console.log(start,layout,last.day+'日後',last.rooms+'室',last.workers+'匹',last.loads+'回搬入');
  }
}
const file=resolve(__dirname,'../research/plan-runs-3d.json');
const data=JSON.stringify({seed,temperature:25,startTime:'08:00',runs},null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(file,data);
else require('node:assert/strict').deepEqual(JSON.parse(data),JSON.parse(fs.readFileSync(file,'utf8')));
console.log('初期形状による比較',runs.length,'例',process.argv.includes('--write')?'保存':'一致');
