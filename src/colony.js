(() => {
  'use strict';
  const {STEPS,random,clamp,FOOD,HOLE,groundY} = Eco;
  const {Nest,names} = Architecture;
  const START = STEPS/3; // 08:00
  const activityNames = {
    explore:'エサを探す', trail:'匂いの道をたどる', recall:'覚えた場所へ向かう', approach:'エサに近づく',
    feed:'エサを集める', home:'エサを運ぶ', lost:'巣に戻る', unload:'食料室へ運ぶ',
    pass:'蜜を分け合う', contact:'触角で伝える', store:'食料を渡す', guard:'巣口で待つ',
    nurse:'子どもの世話', fetch:'幼虫を迎えにいく', brood:'幼虫を運ぶ', visit:'育児室へ向かう',
    rest:'ひと休み', stroll:'巣内を歩く', leave:'巣口へ向かう', dig:'土を掘る',
    front:'掘りかけの道へ', soil:'土を運ぶ', retrace:'通路を引き返す', patrol:'壁を調べる', queen:'卵を見守る', lay:'産卵中',
    absent:'観察を終了', founding:'子どもを育てる'
  };
  const roles={forage:'採餌', nurse:'育児', dig:'巣作り', idle:'内勤・休息', queen:'女王アリ'};
  class Colony {
    constructor({start='garden',seed=809394,warm=true,temp=25,layout=0}={}) {
      this.version=1;
      this.initialSeed=this.seed=seed>>>0;
      this.start=start;
      this.tick=START;
      this.env={temp,weather:'sun',soil:'sand',renew:true};
      this.trail=new Eco.Trail();
      this.nest=new Nest(start,seed,layout);
      this.workers=[]; this.brood=[]; this.food=[];
      this.rocks=[{id:1,x:239,z:-15,r:17},{id:2,x:473,z:6,r:15}];
      this.nextRock=3;
      this.history=[]; this.events=[]; this.contacts=[];
      this.nextId=2; this.nextBrood=1; this.nextFood=1;
      this.totals={laid:0,hatched:0,born:0,died:0,lost:0,loads:0,liquidLoads:0,exchange:0,signalled:0,dug:0};
      const founding=start==='founder', room=this.nest.rooms[this.nest.queen];
      this.founded=!founding;
      this.firstWorker=null;
      this.firstBrood=[];
      this.queen={id:1,x:room.x,y:room.y+3,face:-1,role:'queen',age:founding?0:330,
        alive:true,action:founding?'founding':'queen',node:room.id,layUntil:0,walk:0};
      if(this.nest.space===3){
        this.env.heating=1;
        this.env.rich=false;
        Object.assign(this.queen,Architecture.hub(room));
      }
      this.diapauseThreshold=this.rand();
      this.founderLimit=15+Math.floor(9*this.rand());
      this.reserve=founding?27:0;
      this.sugar=founding?0:49;
      this.protein=founding?0:18;
      this.hunger=0; this.eggCredit=0;
      this.today={loads:0,born:0,died:0,sharing:0,dug:0};
      this.addFood('berry',119,-21,85,true);
      this.addFood('honey',574,9,78,true);
      this.addFood('protein',662,-39,55,true);
      if (founding) {
        this.note('queen','女王が巣口を閉じ、ひとりで子育てを始めました');
        this.eggCredit=.91;
      } else if(start==='young' && this.nest.space===3) {
        this.queen.age=63;
        this.sugar=16;this.protein=6;
        for(let i=0;i<16;i++)this.worker(1,3+this.rand()*18).wait=this.rand()*4;
        for(let i=0;i<8;i++){
          const stage=i<4?0:i<7?1:2,b=this.child(stage,1);
          b.progress=.1+this.rand()*.8;
          b.birthday=this.tick-STEPS*([0,16,26][stage]+b.progress*[16,10,15][stage]);
        }
        this.note('nest','巣口が開き、女王と働きアリ16匹がひと部屋で暮らしています');
      } else {
        for (let i=0;i<48;i++) {
          const home=[1,2,3,4,5,6,7,8,1,2,3,4,6][i%13];
          const a=this.worker(home,2+this.rand()*103);
          a.wait=this.rand()*6;
        }
        for (let i=0;i<33;i++) {
          const stage=i<12?0:i<22?1:2;
          const node=i<6?4:i%2?2:6;
          const b=this.child(stage,node);
          b.progress=(this.rand()*.8+.1);
          b.birthday=this.tick-STEPS*([0,16,26][stage]+b.progress*[16,10,15][stage]);
        }
        this.note('nest','働きアリ48匹と女王が暮らす巣の観察を始めました');
      }
      this.demand();
      this.record();
      // Give scouts two hours of colony time to explore before first paint.
      if (warm && !founding && start!=='young') this.advance(STEPS/12);
    }
    rand() {return random(this);}
    get day() {return 1+Math.floor(this.tick/STEPS);}
    get elapsed() {return (this.tick-START)/STEPS;}
    get minute() {return Math.floor((this.tick%STEPS)*1440/STEPS);}
    get quiet() {return this.hunger>2.5;}
    get alive() {return this.queen.alive || this.workers.length>0 || this.brood.length>0;}
    note(kind,text) {
      this.events.unshift({tick:this.tick,kind,text});
      if (this.events.length>180) this.events.length=180;
    }
    rememberEvent(a,kind,value=null,peer=0) {
      const list=a.diary??=[];
      list.push({tick:this.tick,kind,value,peer});
      if(list.length>16) list.shift();
    }
    addFood(type,x,z,amount=42,natural=false) {
      if (!Object.hasOwn(FOOD,type) || !Number.isFinite(x+z+amount) || amount<=0) return false;
      x=clamp(x,14,706);z=clamp(z,-63,63);
      if (Math.hypot(x-HOLE,z)<30) return false;
      if (this.rocks.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+17)) return false;
      const same=this.food.find(f=>f.type===type && Math.hypot(f.x-x,f.z-z)<21);
      if (same) {
        same.amount+=amount;
        same.capacity=Math.max(same.capacity,same.amount);
        same.discovered=false;
      } else {
        if (this.food.length>=18) return false;
        this.food.push({id:this.nextFood++,type,x,z,amount,
          natural,capacity:amount,discovered:false});
      }
      if(!natural) this.note('food', FOOD[type].name+'を地表に置きました');
      return true;
    }
    addRock(x,z) {
      if (!Number.isFinite(x+z) || this.rocks.length>=12) return false;
      // Leave a walkable margin at both the short and long sides of the arena.
      x=clamp(x,34,686);z=clamp(z,-46,46);
      if (Math.hypot(x-HOLE,z)<42 ||
          this.food.some(f=>Math.hypot(f.x-x,f.z-z)<34) ||
          this.rocks.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+32)) return false;
      const o={id:this.nextRock++,x,z,r:16};
      this.rocks.push(o);
      // If a stone is dropped right on a trail, move its occupants to the
      // closest rim before the next step. No contents of their crops change.
      for(const a of this.workers) if (a.mode==='field' && Math.hypot(a.x-x,a.z-z)<o.r+4) {
        const dir=Math.atan2(a.z-z,a.x-x);
        a.x=x+(o.r+4)*Math.cos(dir);
        a.z=z+(o.r+4)*Math.sin(dir);
        a.y=this.nest.space===3?Terrain.surfaceY(a.x,a.z):groundY(a.z);
      }
      this.note('soil','地表に小石を置きました');
      return true;
    }
    removeRock(id) {
      const i=this.rocks.findIndex(r=>r.id===id);
      if (i>=0) {
        this.rocks.splice(i,1);
        this.note('soil','地表の小石を取り除きました');
      }
    }
    removeFood(id) {
      const f=this.food.find(f=>f.id===id);
      if (!f) return;
      this.food.splice(this.food.indexOf(f),1);
      this.note('food',FOOD[f.type].name+'を取り除きました');
    }
    setEnv(key,value) {
      if(key==='supply'&&this.nest.space===3){
        if(!['off','standard','rich'].includes(value))return;
        const renew=value!=='off',rich=value==='rich';
        if(this.env.renew===renew&&this.env.rich===rich)return;
        this.env.renew=renew;this.env.rich=rich;
        this.note('weather','餌の補充を「'+({off:'なし',standard:'標準',rich:'豊富'})[value]+'」に変更しました');
        return;
      }
      if (this.env[key]===value) return;
      const choices={temp:[17,27],weather:['sun','cloud','rain'],soil:['sand','clay'],renew:[true,false]};
      if(this.nest.space===3)choices.heating=[0,1,2];
      if (!(key in choices)) return;
      if (key==='temp') { if (!Number.isFinite(value)) return; value=clamp(value,17,27); }
      else if (!choices[key].includes(value)) return;
      this.env[key]=value;
      const label={sun:'晴れ',cloud:'くもり',rain:'雨',sand:'砂質の土',clay:'粘土質の土'};
      this.note('weather',key==='heating'?'地表の加熱を「'+['弱','中','強'][value]+'」に変更しました':key==='temp'?'気温を'+value+'℃に変更しました':key==='renew'?
        '自然のエサの補充を'+(value?'再開':'停止')+'しました':label[value]+'に変わりました');
    }
    worker(node,age=0) {
      const profile=Math.floor(this.rand()*Measured.walk.length);
      const [speed,turn]=Measured.walk[profile], r=this.nest.rooms[node];
      const a={id:this.nextId++,node,age,profile,speed,turn,bold:this.rand(),face:this.rand()<.5?-1:1,
        endAge:age*.38+128+this.rand()*216,role:'idle',action:'rest',mode:'wait',
        x:r.x+(this.rand()-.5)*r.rx*1.4,y:r.y+(this.rand()-.5)*r.ry,walk:0,z:0,heading:0,
        offset:(this.rand()-.5)*8,wait:1+this.rand()*3,edge:-1,load:null,parcel:0,memory:null,
        signal:0,socialUntil:0,lastMeet:-1,met:0,journeys:0,success:0,shared:0,care:0,digs:0,
        lastDelivery:0,lastPickup:0,lastTask:this.tick,marking:false,oldRole:null,
        time:{forage:0,nurse:0,dig:0,idle:0}};
      if(this.placeWorker)this.placeWorker(a,r);
      this.workers.push(a);
      this.rememberEvent(a,age?'existing':'born');
      return a;
    }
    child(stage,node) {
      const b={id:this.nextBrood++,node,stage,progress:0,care:1,stress:0,carrier:0,
        birthday:this.tick,pace:.94+this.rand()*.12};
      this.brood.push(b);
      return b;
    }
    counts() {
      const stages=[0,0,0], jobs={forage:0,nurse:0,dig:0,idle:0};
      for (const b of this.brood) stages[b.stage]++;
      for (const a of this.workers) jobs[a.role]++;
      return {stages,jobs};
    }
    demand() {
      const n = this.workers.length;
      const larvae=this.brood.reduce((sum,b)=>sum+(b.stage===1),0);
      this.needS=1.8+n*.52+larvae*.06;
      this.needP=.44+n*.02+larvae*.46;
      // Scaled to approximate the area reached by 50 adults after 90 h.
      this.needSpace=(n+this.brood.length*.36)*.326 + .9;
      this.digPressure=clamp((this.needSpace-this.nest.area)/3.4,0,1);
      this.needSugar=clamp(1-this.sugar/(this.needS*4),0,1);
      this.needProtein=clamp(1-this.protein/(this.needP*4),0,1);
      this.scarcity=Math.max(this.needSugar,this.needProtein);
      this.activity=clamp(.45+(this.env.temp-17)*.068,.4,1.15);
      this.foraging=this.activity*(this.env.weather==='rain'?.35:1);
      this.larvae=larvae;
    }
    snapshot() {
      const {stages,jobs}=this.counts();
      return {tick:this.tick,workers:this.workers.length,queen:+this.queen.alive,
        eggs:stages[0],larvae:stages[1],pupae:stages[2],...jobs,
        sugar:+this.sugar.toFixed(2),protein:+this.protein.toFixed(2),rooms:this.nest.count,
        ...this.today,...this.env,...(this.nest.space===3?{
          depth:+this.nest.depth.toFixed(2),span:+this.nest.extent.toFixed(2),joins:this.nest.joins,
          excavated:Math.round(this.nest.excavated),capacity:+this.nest.area.toFixed(2)
        }:{})};
    }
    observations(limit=1461) {
      const list=this.history.slice(-limit);
      if(list.at(-1)?.tick!==this.tick)list.push(this.snapshot());
      return list;
    }
    record() {
      this.history.push(this.snapshot());
      if (this.history.length>1461) this.history.splice(1,1);
    }
    biology() {
      const dt=1/48, n=this.workers.length, q=this.queen, temp=this.env.temp;
      this.demand();
      const r=Eco.rates(temp);
      const founding=!this.founded;
      const metabolism=.56+.44*this.activity;
      const cost=(n*.52+(q.alive?1.8:0))*dt*metabolism;
      if (founding || this.nest.sealed) {
        this.reserve=Math.max(0,this.reserve-.10*metabolism*dt);
        if (this.reserve<=0) this.hunger+=dt;
      } else {
        // Worker crops plus the common reserve. Starvation is cumulative, not instant.
        if (this.sugar<cost) this.hunger+=dt*(1-this.sugar/Math.max(.001,cost));
        else this.hunger=Math.max(0,this.hunger-dt*2.4);
        this.sugar=Math.max(0,this.sugar-cost);
        this.protein=Math.max(0,this.protein-dt*n*.02);
      }
      if (q.alive) {
        q.age+=dt;
        if (this.hunger>21 || (this.founded && !n && !this.brood.length && this.hunger>7)) {
          q.alive=false;
          this.note('queen','空腹が続き、女王が一生を終えました');
        }
      }
      if (q.alive && this.hunger<1.5) {
        const lowTemp=clamp((temp-15)/10,.22,1.12);
        if (founding && this.totals.laid<this.founderLimit && this.reserve>.3) {
          this.eggCredit+=dt*(2.2+.9*this.rand())*lowTemp;
        } else if (n && !this.nest.sealed && this.sugar>.35 && this.protein>.22) {
          const support=clamp((n+2)*1.6/(this.brood.length+1),.1,1);
          const room=clamp(this.nest.area/this.needSpace,.25,1);
          const food=clamp(Math.min(this.sugar/this.needS,this.protein/this.needP),0,1);
          this.eggCredit+=dt*(.38+.028*n)*support*lowTemp*room*food*(.65+this.rand()*.7);
        }
        if (this.eggCredit>=1) {
          this.eggCredit-=1;
          if (founding) this.reserve-=.14;
          else {this.protein-=.22; this.sugar-=.1;}
          const egg=this.child(0,q.node);
          // Keep only events observed since the start. The initial garden
          // brood has an assumed age, so it has no reconstructed timeline.
          egg.growth={laid:this.tick,low:temp,high:temp,first:founding};
          this.totals.laid++;
          this.rememberEvent(q,'lay',this.totals.laid);
          q.layUntil=this.tick+20;
          if(this.totals.laid===1 || this.totals.laid%20===0) this.note('egg',this.totals.laid===1?
            '観察を始めてから最初の産卵です':'観察中の産卵が'+this.totals.laid+'個に達しました');
        }
      }
      // One live record per egg, larva or pupa. Care is refreshed in person.
      const chilled=founding && this.diapauseThreshold > Eco.successAt(temp);
      this.arrested=chilled || r[1]===0;
      const larvaeHunger=founding ? +(this.reserve>.02) :
        clamp(Math.min(this.protein/(Math.max(1,this.larvae)*.46*dt),this.sugar/(Math.max(1,this.larvae)*.06*dt)),0,1);
      for (let i=this.brood.length-1;i>=0;i--) {
        const b=this.brood[i];
        if(b.growth) {
          b.growth.low=Math.min(temp,b.growth.low);
          b.growth.high=Math.max(temp,b.growth.high);
        }
        if ((n===0 || this.nest.sealed) && q.alive && b.node===q.node) b.care=1;
        const care=clamp(b.care*1.8,0,1);
        const dormant=b.stage===1 && this.arrested;
        let feed=b.stage===1 ? larvaeHunger : 1;
        if (b.stage===1 && !dormant) {
          if (founding || this.nest.sealed) {
            feed=+(this.reserve>0);
            this.reserve=Math.max(0,this.reserve-.67*r[1]*dt*feed);
          } else {
            this.protein=Math.max(0,this.protein-.46*dt*feed*care);
            this.sugar=Math.max(0,this.sugar-.06*dt*feed*care);
          }
        }
        b.care=Math.max(0,b.care-dt*.46);
        const factor=dormant ? 0 : (b.stage===1 ? care*feed : .87+.13*care);
        if (!dormant && (feed<.32 || care<.18 || this.hunger>2)) b.stress+=dt;
        else b.stress=Math.max(0,b.stress-dt*.8);
        if (b.stress>3 && this.rand()<dt*.26) {
          this.totals.lost++;
          if(b.carrier) {
            const a=this.workers.find(x=>x.id===b.carrier);
            if (a) a.parcel=0;
          }
          this.brood.splice(i,1);
          continue;
        }
        b.progress+=r[b.stage]*factor*dt*b.pace;
        if (b.progress<1 || b.carrier) continue;
        if (b.stage<2) {
          b.progress=0; b.stage++;
          if(b.growth) b.growth[b.stage===1?'hatched':'pupated']=this.tick;
          if (b.stage===1) this.totals.hatched++;
          if (founding && !this.brood.some(c=>c!==b && c.stage===b.stage)) {
            this.note('egg',b.stage===1?'卵から最初の幼虫がかえりました':'最初の幼虫が繭を作りました');
          }
        } else {
          const a=this.worker(b.node);
          if(b.growth) a.growth={...b.growth,emerged:this.tick};
          this.brood.splice(i,1);
          this.totals.born++; this.today.born++;
          this.rememberEvent(q,'birth',null,a.id);
          const days=(this.tick-b.birthday)/STEPS;
          if(this.start==='founder' && b.id<=this.founderLimit) this.firstBrood.push(days);
          if (!this.founded) {
            this.founded=true; this.firstWorker={age:days,day:this.elapsed};
            this.sugar+=Math.max(0,this.reserve*.86);
            this.protein+=Math.max(0,this.reserve*.23);
            this.note('queen','初めての働きアリが羽化しました。卵から'+days.toFixed(1)+'日です');
          } else if (this.today.born===1 || this.totals.born%10===0) {
            this.note('birth','働きアリ #'+a.id+' が羽化しました');
          }
        }
      }
      for (let i=this.workers.length-1;i>=0;--i) {
        const a=this.workers[i];
        a.age+=dt;
        const risk=(a.mode==='field'?.0028:.00045)+Math.max(0,this.hunger-3)*.03*(a.age<10?.12:1);
        if (a.age<a.endAge && this.rand()>=risk*dt) continue;
        if (a.parcel) {
          const b=this.brood.find(z=>z.id===a.parcel);
          if (b) {b.carrier=0; b.node=a.node || this.nest.queen;}
        }
        this.workers.splice(i,1);
        this.today.died++; this.totals.died++;
        if (this.today.died===1) this.note('death','働きアリ #'+a.id+' が一生を終えました');
      }
      if (this.hunger>1 && this.hunger<=1+dt) this.note('warning','糖分の蓄えが尽き、空腹が続いています');
      if (this.env.renew) for (const f of this.food) if (f.natural) {
        // A fully provisioned site is refreshed every 30 colony minutes.
        // No resource enters the nest unless a worker actually brings it in.
        const gain=this.env.rich?f.capacity:{berry:19,honey:25,protein:18}[f.type]*dt;
        f.amount=Math.min(f.capacity,f.amount+gain);
        if (f.amount>=5 && !f.discovered) f.depleted=false;
      }
      this.demand();
    }
    step() {
      this.tick++;
      if (this.tick%5===0) {
        this.trail.fade(2,this.env.weather);
        while (this.contacts.length && this.contacts[0].end<=this.tick) this.contacts.shift();
      }
      if (this.tick%75===0) this.biology();
      const q=this.queen;
      if (q.alive) {
        const room=this.nest.rooms[q.node];
        q.action=this.tick<q.layUntil?'lay':this.founded?'queen':'founding';
        if(this.walkQueen)this.walkQueen(q,room);
        else {
          if (this.tick%52===0) {q.targetX=room.x+(this.rand()-.5)*room.rx*.38;}
          const dx=(q.targetX??room.x)-q.x;
          if (Math.abs(dx)>.25 && q.action!=='lay') {
            q.face=Math.sign(dx);
            q.x+=q.face*.24; q.walk+=.24;
          }
        }
      }
      for (let i=0;i<this.workers.length;i++) {
        const a=this.workers[i];
        if(a.time) a.time[a.role]++;
        if (a.mode==='field') this.field(a);
        else this.inside(a);
      }
      if (this.tick%3===0 && this.workers.length>1) this.meet();
      if (this.tick%STEPS===0) {
        this.record();
        this.today={loads:0,born:0,died:0,sharing:0,dug:0};
      }
    }
    advance(steps) {
      for (let i=0;i<steps;++i) this.step();
    }
    serialize() {
      const {trail,nest,...state}=this;
      return {...state, nest:nest.serialize(), trail:Array.from(trail.grid)};
    }
    static load(data) {
      if (data.version!==1 || !Array.isArray(data.workers) || data.trail.length!==Eco.NX*Eco.NZ) throw Error('記録の形式が異なります');
      const model=Object.assign(Object.create(Colony.prototype),data);
      model.rocks??=[]; model.nextRock??=1;
      for(const a of model.workers) {
        a.time??={forage:0,nurse:0,dig:0,idle:0};
        if (a.mode==='field') {
          a.wantSugar??=model.needSugar;
          a.wantProtein??=model.needProtein;
        }
      }
      model.firstBrood??=[];
      model.totals.liquidLoads??=0;
      model.trail=new Eco.Trail();
      model.trail.grid.set(data.trail);
      model.trail.active=model.trail.grid.some(Boolean);
      model.nest=Nest.load(data.nest);
      if(model.nest.space===3)model.env.rich??=false;
      return model;
    }
  }
  globalThis.Colony=Colony;
  globalThis.Labels={roles,activityNames,names};
})();
