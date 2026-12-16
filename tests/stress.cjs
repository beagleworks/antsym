'use strict';
const assert=require('node:assert/strict');
const spatial=process.argv.includes('--3d');
const {Colony,Eco}=require(spatial?'../tools/engine3d.cjs':'../tools/engine.cjs');
const {collisionFree,population,connected}=require('./invariants.cjs');
const {STEPS}=Eco;
const scenarios={
  bare:[],
  garden:null,
  pairs:[168,225,282,420,477,534].flatMap(x=>[[x,-25],[x,25]]),
  edges:[168,225,282,420,477,534].flatMap(x=>[[x,-46],[x,46]]),
  alternating:[180,225,282,420,477,534].flatMap(x=>x%2?[[x,-26],[x,26]]:[[x,0]]),
  ends:[[22,-46],[22,46],[698,24]]
};
console.log('障害物を通過する6条件 × 10組');
for (const [name,stones] of Object.entries(scenarios)) {
  let positions=0,max=0,trips=0;
  for(let seed=110;seed<120;seed++){
    const s=new Colony({seed,warm:false});
    if (stones) {
      s.rocks=[];
      for(const pt of stones) assert.ok(s.addRock(...pt));
    }
    for(let k=0;k<STEPS;k++){
      s.step();collisionFree(s);
      for(const a of s.workers)if(a.mode==='field'){
        positions++;max=Math.max(a.fieldTime||0,max);
      }
    }
    population(s);connected(s.nest);trips+=s.totals.loads;
  }
  console.log(name,positions,'地点 / 最大外出',max.toFixed(1),'歩行秒 / 搬入',trips,'回');
  assert.ok(max<110);
}
for (const [start,seed,days,scenario] of [
  ['garden',809394,180,'reference'],['founder',809394,135,'founding'],
  ['garden',417034,90,'mixed'],['garden',175614,60,'rescue'],
  ...spatial?[['young',7805,105,'young']]:[]
]){
  let s=new Colony({start,seed});
  let peak=0;
  if(scenario==='rescue'){s.food=[];s.env.renew=false;}
  const sample=[];
  for(let i=1;i<=days;i++){
    if(scenario==='mixed' && i%5===1) {
      s.setEnv('temp',17+Math.floor(i*13)%11);
      s.setEnv('soil',i%2?'clay':'sand');
      if(spatial)s.setEnv('heating',i%3);
      s.setEnv('weather',['cloud','rain','sun'][i%3]);
      for(let k=0;k<3;k++){
        s.addFood(['berry','protein','honey'][k],(i*17+93*k)%676+22,i%2?43:-41);
        if(s.rocks.length>7)s.removeRock(s.rocks[0].id);
        s.addRock((i*31+k*135)%648+36,(i*k*13)%92-46);
      }
    }
    if(scenario==='rescue' && i===9) {
      assert.ok(s.hunger>3 && s.queen.alive);
      assert.ok(s.addFood('berry',115,-10,85,true));
      assert.ok(s.addFood('honey',525,0,78,true));
      assert.ok(s.addFood('protein',633,-32,55,true));
      s.setEnv('renew',true);
    }
    for(let j=0;j<8;j++) {
      s.advance(STEPS/8);population(s);collisionFree(s);
      if(spatial){
        for(const a of s.workers)if(a.mode!=='field')assert.ok(s.nest.contains(a,.001),'壁の内側にいません #'+a.id);
        assert.ok(s.nest.sites.length<=3 && s.nest.depth<23);
      }
      peak=Math.max(peak,s.workers.length);
    }
    connected(s.nest);
    if(i%15===0) {
      sample.push(s.workers.length);
      s=Colony.load(JSON.parse(JSON.stringify(s.serialize())));
    }
  }
  if(scenario!=='mixed')assert.ok(s.founded && s.queen.alive && s.workers.length>0);
  console.log(scenario,days,'日 / 15日ごとの働きアリ',sample.join('・'),'最大',peak,'匹 / 最後の部屋数',s.nest.count,'/ 記録',Math.ceil(JSON.stringify(s.serialize()).length/1024),'Ki文字');
}
console.log('長期検査を完了');
