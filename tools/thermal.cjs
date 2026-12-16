/**
 * Depth sensitivity with the paper's mean initial workforce. Temperature,
 * vessel, brood mix and provisioning differ. The preference comes from day
 * 88 of the same study. This is not an independent prediction of its CT data.
 * npm run validate:thermal for day 7, or add -- --long to simulate 88 days
 * and replace the output tables. --rich compares the middle treatment
 * with abundant food. Parallelism is only across separate nests.
 */
'use strict';
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {availableParallelism}=require('node:os');
const {resolve}=require('node:path');
const {writeFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {Colony,Eco,Architecture}=require('./engine3d.cjs');
const {population,connected}=require('../tests/invariants.cjs');
const {Nest,UNIT}=Architecture;
const seeds=Array.from({length:6},(_,i)=>41020+i);
const mean=a=>a.reduce((sum,b)=>sum+b,0)/a.length;
const fix=x=>Number(x.toFixed(2));
const cached=process.argv.includes('--summarize');
const rich=process.argv.includes('--rich');
const days=rich?[7,14,28,88,100]:cached||process.argv.includes('--long')?[7,14,28,88]:[7];
const levels=rich?[1]:[0,1,2];
function sample({heat,seed,days,rich}){
  const s=new Colony({start:'young',seed,temp:25});
  for(let i=0;i<90;i++)s.worker(1,2+103*s.rand());
  for(let i=0;i<25;i++){
    const b=s.child(i%3,1);
    b.progress=s.rand()*.65+.18;
  }
  s.sugar=125;s.protein=43;
  assert.equal(s.workers.length,106);assert.equal(s.brood.length,33);
  s.setEnv('heating',heat);
  if(rich)s.setEnv('supply','rich');
  s.demand();
  let last=0;
  return days.map(day=>{
    s.advance((day-last)*Eco.STEPS);last=day;
    const nest=s.nest,rooms=nest.rooms.slice(2);
    population(s,[106,33]);connected(nest);
    assert.ok(rooms.length && nest.joins>=0);
    const {areas,peak}=nest.profile();
    return {seed,heat,day,depth:nest.depth,rooms:rooms.length,
      centre:mean(rooms.map(r=>(r.y-148)/UNIT)),individualPeak:peak,
      areas,joins:nest.joins,workers:s.workers.length};
  });
}
async function collect(){
  if(cached)return summarize(require(rich?'../research/abundant.json':'../research/thermal.json').runs);
  const queue=levels.flatMap(heat=>seeds.map(seed=>({heat,seed,days,rich})));
  const runs=[];
  const parallel=Math.min(6,Math.max(1,availableParallelism()-1));
  await Promise.all(Array.from({length:parallel},async()=>{
    while(queue.length){
      const task=queue.shift();
      const run=await new Promise((done,reject)=>{
        const worker=new Worker(__filename,{workerData:task});
        worker.once('message',done);worker.once('error',reject);
        worker.once('exit',code=>{if(code)reject(new Error('worker '+code));});
      });
      runs.push(...run);
      if(days.length>1)console.log(runs.length/days.length+' / '+levels.length*seeds.length,task.heat,task.seed);
    }
  }));
  runs.sort((a,b)=>a.day-b.day||a.heat-b.heat||a.seed-b.seed);
  return summarize(runs.map(r=>({...r,areas:r.areas.map(fix)})));
}
function summarize(runs){
  const results=[];
  for(const day of days)for(const heat of levels){
    const rows=runs.filter(r=>r.day===day&&r.heat===heat);
    assert.deepEqual(rows.map(r=>r.seed),seeds);
    assert.ok(rows.every(r=>r.areas.length===UNIT*23&&r.areas.every(x=>Number.isFinite(x)&&x>=0)));
    const profile=rows[0].areas.map((_,i)=>mean(rows.map(r=>r.areas[i])));
    const stats={day,heat,n:rows.length};
    for(const key of ['workers','rooms','joins','depth','centre','individualPeak'])stats[key]=fix(mean(rows.map(r=>r[key])));
    stats.profilePeak=fix(Nest.peak(profile));
    const volume=profile.reduce((a,b)=>a+b);
    stats.shares=Array.from({length:23},(_,i)=>fix(100*profile.slice(UNIT*i,UNIT*(i+1)).reduce((a,b)=>a+b)/volume));
    assert.ok(Math.abs(stats.shares.reduce((a,b)=>a+b)-100)<.14);
    results.push(stats);
  }
  console.table(results.map(({shares,...stats})=>stats));
  const raw=runs.map(({areas,...r})=>r);
  if(process.argv.includes('--detail'))console.table(raw);
  if(!rich)for(const key of ['centre','profilePeak']){
    assert.ok(results[0][key]<results[1][key]&&results[1][key]<results[2][key]);
  }
  if(days.includes(88)){
    writeFileSync(resolve(__dirname,rich?'../src/rich3d.js':'../src/thermal3d.js'),
      '// Model output. Recreate with node tools/thermal.cjs '+(rich?'--rich':'--long')+'\n'+
      'globalThis.'+(rich?'Abundant':'Thermal')+' = '+JSON.stringify(results,null,2)+';\n');
    if(!cached)writeFileSync(resolve(__dirname,rich?'../research/abundant.json':'../research/thermal.json'),JSON.stringify({
      description:'模型の出力。巣ごとに、深さ1/11模型cm刻みの空洞断面積を末尾に収録。',supply:rich?'rich':'standard',runs
    },null,1)+'\n');
  }
}
if(isMainThread)collect().catch(err=>{console.error(err);process.exitCode=1;});
else parentPort.postMessage(sample(workerData));
