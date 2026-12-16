/**
 * Recreate the comparison table in the notebook. No rendering, outside
 * dependencies or wall-clock events are involved. Run using npm run validate.
 */
'use strict';
const spatial=process.argv.includes('--3d');
const {Colony,Eco,Measured,Architecture,Terrain}=require(spatial?'./engine3d.cjs':'./engine.cjs');
const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const n=128, seed0=12401;
const seeds=Array.from({length:n},(_,i)=>seed0+i);
const round=(d,n=2)=>Number(d.toFixed(n));
const avg=(arr,fn=x=>x)=>arr.length?arr.reduce((s,x)=>s+fn(x),0)/arr.length:0;
const results={n,seed0};
// Szabó et al., Fig. 1A. No food and no human disturbance.
const median=values=>{
  const a=[...values].sort((x,y)=>x-y);
  return (a[n/2]+a[n/2-1])/2;
};
const cohort=seeds.map(seed=>{
  const s=new Colony({start:'founder',seed,temp:24.5});
  s.food=[];s.env.renew=false;
  s.advance(49*Eco.STEPS);
  const w=s.workers.length,p=s.counts().stages[2];
  return {w,p,total:w+p};
});
results.cohort={workers:median(cohort.map(a=>a.w)),pupae:median(cohort.map(a=>a.p)),sum:median(cohort.map(a=>a.total))};
console.log('day 49',results.cohort);
results.development=Eco.success.map(([temp,ok,total],i)=>{
  const observations=[];
  const found=seeds.map(seed=>{
    const model=new Colony({seed,temp,start:'founder'});
    const days=90;
    while(model.elapsed<days && model.firstBrood.length<model.founderLimit) {
      model.advance(Eco.STEPS/4);
      if(model.founded && !model.brood.some(b=>b.id<=model.founderLimit)) break;
    }
    observations.push(...model.firstBrood);
    return model.firstWorker;
  }).filter(Boolean);
  const row={temp,ok,total,successes:found.length,actualTemp:Eco.duration[i-1]?.[0]??null,
    observed:Eco.duration[i-1]?.[1]??null,
    mean:observations.length?round(avg(observations)):null,individuals:observations.length,
    first:found.length?round(avg(found,x=>x.day)):null};
  console.log('development',row);
  if(i===0)assert.equal(found.length,0);
  else assert.ok(observations.length>0 && Math.abs(row.mean-row.observed)/row.observed<.065);
  return row;
});
// Cue marks are Bernoulli draws. Fix a full berry load, a freshly marked
// substrate and moderate demand, changing only individual visit history.
results.marking=[1,6].map(visit=>{
  const model=new Colony({seed:7419+visit,warm:false});
  const a=model.workers[0], f=model.food[0];
  a.x=f.x;a.z=f.z;f.amount=5000;
  model.scarcity=.18/.33;model.trail.drop(a.x,a.z,.5);
  let count=0;
  for(let i=0;i<4000;i++){
    a.memory=visit===1?null:{id:f.id,visits:visit-1};
    model.collect(a,f);
    if(a.marking)count++;
  }
  const [f1,f2]=Measured.maze.allowed[visit-1].slice(4,6);
  const observed=Eco.markChance(visit,true);
  assert.ok(Math.abs(observed-count/4000)<.04);
  return {visit,positive:f1[0]+f2[0],trials:f1[1]+f2[1],observed:round(observed,4),model:count/4000};
});
// Walk from a feeder 20 cm away. Measure the released scent itself, divided
// by path length, on each half of the actual return. This checks the spatial
// implementation, not the absolute units of pheromone produced by an ant.
function deposition() {
  const total=[0,0],path=[0,0];
  let marked=0;
  for(const seed of seeds) {
    const sim=new Colony({seed,warm:false});
    sim.rocks=[];sim.food=[];
    const length=200*Eco.MM;
    sim.addFood('honey',Eco.HOLE-length,0);
    const a=sim.workers[0],f=sim.food[0];
    sim.leave(a);a.x=f.x;a.z=0;a.y=spatial?Terrain.surfaceY(a.x,a.z):Eco.groundY(0);
    a.wantSugar=a.wantProtein=.18/.33;sim.collect(a,f);
    if(!a.marking)continue;
    marked++;
    let dropped=0;
    sim.trail.drop=(x,z,q)=>{dropped+=q;};
    for(let k=0;k<200 && a.mode==='field';k++) {
      const {x,y,z}=a;
      const half=x<Eco.HOLE-length/2?0:1;
      dropped=0;sim.field(a);
      if(dropped>0) {
        path[half]+=Math.hypot(a.x-x,spatial?a.y-y:0,a.z-z);
        total[half]+=dropped;
      }
    }
    assert.notEqual(a.mode,'field');
  }
  const [near,far]=Measured.runway.short.segments;
  const reference=(near[0]/near[1])/(far[0]/far[1]);
  const ratio=(total[0]/path[0])/(total[1]/path[1]);
  assert.ok(Math.abs(ratio/reference-1)<.15);
  assert.ok(Math.abs(marked/n-31/102)<.15);
  return {marked,reference:round(reference),ratio:round(ratio)};
}
results.deposition=deposition();
console.log('scent density',results.deposition);
// Approximate Toffin et al. (2010). Workers have a starting shelter instead of
// a glass arena. We measure the first time half the new, 90 h area is dug;
// the published beta is based on a fitted saturation curve.
function excavation(soil,seed,heat=1) {
  const sim=new Colony({start:'founder',seed,temp:20});
  // Initial condition for unsealed shelter, before placing the cohort.
  if(spatial)sim.nest.work(2,1,{site:0,...sim.nest.tip});
  else sim.nest.work(2);
  sim.founded=true;sim.queen.alive=false;
  sim.food=[];sim.env.renew=false;sim.sugar=130;sim.protein=10;
  sim.setEnv('soil',soil);
  if(spatial)sim.setEnv('heating',heat);
  for(let i=0;i<50;i++)sim.worker(1,14+85*sim.rand());
  sim.demand();
  const initial=sim.nest.area,area=[];
  for(let i=0;i<90*6;i++){sim.advance(Eco.STEPS/144);area.push(sim.nest.area-initial);}
  const end=area.at(-1);
  assert.ok(end>0 && sim.workers.length>=45);
  const row={end,half:(area.findIndex(x=>x>=end/2)+1)/6};
  if(spatial){
    const n=sim.nest,rooms=n.rooms.slice(2);
    assert.ok(rooms.length>0);
    Object.assign(row,{depth:n.depth,width:n.extent,rooms:rooms.length,joins:n.joins,profile:n.profile().areas,
      centre:avg(rooms,r=>(r.y-148)/Architecture.UNIT)});
  }
  return row;
}
let medium;
results.soil=['sand','clay'].map((soil,i)=>{
  const count=[24,25][i],trials=seeds.slice(0,count).map(seed=>excavation(soil,seed));
  if(spatial&&i===0)medium=trials;
  const result={soil,count,observed:[11.07,14.50][i],half:round(avg(trials,x=>x.half)),end:round(avg(trials,x=>x.end))};
  assert.ok(Math.abs(result.observed-result.half)/result.observed<.32);
  return result;
});
console.log('excavation',results.soil);
assert.ok(results.soil[0].half<results.soil[1].half);
if(spatial){
  // A test of the direction of an imposed preference only. These short
  // runs do not attempt to reconstruct the 88-day CT experiment.
  results.heat=[0,1,2].map(heat=>{
    const trials=heat===1?medium:seeds.slice(0,24).map(seed=>excavation('sand',seed,heat));
    const row={heat,count:trials.length};
    for(const key of ['depth','width','rooms','centre','joins'])row[key]=round(avg(trials,x=>x[key]));
    // Peak of the treatment-average horizontal cross section, calculated
    // over a sliding window 1 model cm wide. This is not mean room depth.
    const meanAreas=trials[0].profile.map((_,i)=>avg(trials,x=>x.profile[i]));
    row.peak=round(Architecture.Nest.peak(meanAreas));
    assert.ok(row.peak>0 && row.peak<=row.depth);
    return row;
  });
  console.table(results.heat);
  assert.ok(results.heat[2].centre>results.heat[0].centre);
  results.slopes=globalThis.Inclines.map(({degrees,speed})=>{
    const angle=degrees*Math.PI/180;
    const multiplier=Terrain.slope(Math.cos(angle),Math.sin(angle)).speed;
    assert.ok(Math.abs(speed-globalThis.Inclines[0].speed*multiplier)<1e-6);
    return {degrees,speed,multiplier:round(multiplier,3)};
  });
}
// Matched first half-day, one food source at a fixed distance. Disable scent
// detection only. Memory and antenna contacts still operate in both groups.
const experiment=(seed,trail=true,weather='sun')=>{
  const sim=new Colony({seed,warm:false});
  sim.food=[];sim.rocks=[];sim.addFood('honey',134,-14,200);
  sim.env.weather=weather;
  sim.sugar=8;sim.protein=40;sim.demand();
  if(!trail)sim.trail.sense=()=>0;
  let forageAge=0,nurseAge=0,forageN=0,nurseN=0;
  for(let k=0;k<24;k++){
    sim.advance(Eco.STEPS/48);
    for(const a of sim.workers) {
      if(a.role==='forage'){forageAge+=a.age;forageN++;}
      if(a.role==='nurse'){nurseAge+=a.age;nurseN++;}
    }
  }
  return {loads:sim.totals.loads,exchange:sim.totals.exchange,forageAge:forageAge/forageN,nurseAge:nurseAge/nurseN};
};
const full=seeds.map(seed=>experiment(seed)),noCue=seeds.map(seed=>experiment(seed,false)),rain=seeds.map(seed=>experiment(seed,true,'rain'));
results.field={
  full:round(avg(full,x=>x.loads)),without:round(avg(noCue,x=>x.loads)),rain:round(avg(rain,x=>x.loads)),
  sharing:round(avg(full,x=>x.exchange)/avg(full,x=>x.loads)),
  forageAge:round(avg(full,x=>x.forageAge)),nurseAge:round(avg(full,x=>x.nurseAge))
};
console.log('field',results.field);
// Compare transparent examples under normal and interrupted supply.
results.colonies=[true,false].map(fed=>{
  const s=new Colony({seed:809394,warm:false});
  if(!fed){s.food=[];s.env.renew=false;}
  const rows=[];
  for (let day=1;day<=30;day++){
    s.advance(Eco.STEPS);
    if([1,7,14,30].includes(day))
      rows.push({day,workers:s.workers.length,brood:s.brood.length,rooms:s.nest.count,queen:s.queen.alive,
        loads:s.totals.loads,born:s.totals.born,died:s.totals.died});
  }
  console.table(rows);
  return rows;
});
assert.ok(results.field.rain<results.field.full);
assert.ok(results.field.without<results.field.full);
assert.ok(results.field.forageAge>results.field.nurseAge);
assert.ok(results.colonies[0].at(-1).workers>results.colonies[1].at(-1).workers);
writeFileSync(resolve(__dirname,spatial?'../src/calibration3d.js':'../src/calibration.js'),
  '// Model output. Generated by tools/validate.cjs, not field observations.\n'+
  'globalThis.Validation = '+JSON.stringify(results,null,2)+';\n');
