(() => {
  'use strict';
  const {DT,FOOD,STEPS,HOLE,groundY,clamp,memoryChance,markChance} = Eco;
  const dist2=(x,z)=>x*x+z*z;
  const tau=2*Math.PI;
  const senses=[-1.15,-.6,0,.6,1.15];
  // Food and trail sensing are strictly local. A memory is a snapshot of a
  // past encounter, never a pointer to the live food location or availability.
  Object.assign(globalThis.Colony.prototype,{
    leave(a) {
      a.mode='field';
      a.action='explore';
      a.journeys++;
      if(this.nest.space===3){a.x=HOLE;a.z=0;a.y=Terrain.surfaceY(HOLE,0);}
      else {a.x=HOLE; a.z=a.offset; a.y=groundY(a.z);a.walk=0;}
      a.fieldTime=0; a.decision=0; a.marking=false;
      a.headOn=0;
      // A forager carries an estimate of the needs it encountered in the nest.
      // Changes in stores while it is on the surface cannot reach it directly.
      a.wantSugar??=this.needSugar;
      a.wantProtein??=this.needProtein;
      a.goalFood=null;
      a.deadline=18+this.rand()*21;
      const m=a.memory;
      const remember=m && this.rand()<memoryChance(m.visits)*Math.exp((m.tick-this.tick)/(2.4*STEPS))*(1-.35*m.misses);
      if (remember) {
        a.action='recall';
        a.heading=Math.atan2(m.z-a.z,m.x-a.x);
        a.marking=this.rand()<markChance(m.visits,false);
      } else {
        // At the entrance, sample directions with a bias towards a strong local trail.
        const side=[{weight:0,max:0},{weight:0,max:0}];
        for(let i=0;i<14;i++) {
          const phi=(i+this.rand())*tau/14, dx=Math.cos(phi), dz=Math.sin(phi);
          const p=this.trail.sense(HOLE+dx*17,a.z+dz*17);
          const arm=side[dx>0?1:0];
          const current=(.08+Math.pow(p,1.35))*(.35+Math.abs(dx));
          arm.weight+=current;
          arm.max=Math.max(arm.max,p);
          if (this.rand()*arm.weight<current) {
            arm.phi=phi; arm.p=p;
          }
        }
        const left=Eco.branchChance(side[0].max,side[1].max,a.journeys>1);
        const choice=this.rand()<left?side[0]:side[1];
        a.heading=choice.phi;
        a.action=choice.p>.09?'trail':'explore';
      }
      this.rememberEvent(a,'depart',a.action);
    },
    collect(a,f) {
      const take=Math.min(1,f.amount);
      const item=FOOD[f.type];
      const m=a.memory;
      const visits=m && m.id===f.id ? m.visits+1 : 1;
      a.memory={id:f.id,type:f.type,x:f.x,z:f.z,visits,tick:this.tick,misses:0};
      a.load={type:f.type,qty:take};
      a.lastPickup=this.tick;
      a.action='home';
      a.feedTime=0;
      const p=this.trail.sense(a.x,a.z);
      const need=a.wantSugar===undefined?this.scarcity:Math.max(a.wantSugar,a.wantProtein);
      a.homeDist=Math.max(1,Math.hypot(a.x-HOLE,a.z));
      const base=p>.16?markChance(visits,true):Eco.freshChance(a.homeDist,visits)/FOOD.honey.strength;
      const chance=base*item.strength*(.82+.33*need)*Eco.crowdFactor(a.headOn||0);
      a.marking=take>=.6 && this.rand()<chance;
      this.rememberEvent(a,a.marking?'mark':'collect',f.type);
      a.heading=Math.atan2(-a.z,HOLE-a.x);
      f.amount-=take;
      if (!f.discovered) {
        this.note('food','#'+a.id+' が'+item.name+'を見つけました');
        f.discovered=true;
      }
      if (f.amount<.001) {
        if (!f.depleted) this.note('food',item.name+'を採り終えました');
        f.amount=0; f.depleted=true;
        if (!f.natural) this.food.splice(this.food.indexOf(f),1);
      }
    },
    avoidStone(a) {
      // Local obstacle edge. Commit to a side until the stone is passed.
      // No ant gets a global map. A trail on one tangent biases this choice.
      let near=false;
      for (const rock of this.rocks) {
        const dx=rock.x-a.x,dz=rock.z-a.z,r=rock.r+4;
        if (Math.abs(dx)>r+25 || Math.abs(dz)>r+25) continue;
        const d=Math.hypot(dx,dz);
        if (d>r+25) continue;
        if (a.detour===rock.id) near=true;
        const ux=Math.cos(a.heading),uz=Math.sin(a.heading),cross=uz*dx-ux*dz;
        const along=dx*ux+dz*uz;
        if (d>=r && (along<=0 || Math.abs(cross)>r)) continue;
        const center=Math.atan2(dz,dx);
        if (a.detour!==rock.id) {
          a.detour=rock.id;
          const left=this.trail.sense(a.x+18*Math.cos(center-1.1),a.z+18*Math.sin(center-1.1));
          const right=this.trail.sense(a.x+18*Math.cos(center+1.1),a.z+18*Math.sin(center+1.1));
          const bias=clamp(cross/(r*1.5),-.42,.42)+clamp((right-left)*.2,-.36,.36);
          a.skirt=this.rand()<.5+bias?1:-1;
          if(Math.abs(rock.z)>36 && Math.abs(a.z)>Math.abs(rock.z)-5)
            a.skirt=dx*rock.z>0?-1:1;
        }
        near=true;
        const arc=d<r?Math.PI*.7:Math.asin(Math.min(1,r/d))+.05;
        a.heading=center+a.skirt*arc;
        a.decision=1;
      }
      if (!near) a.detour=0;
    },
    field(a) {
      if (a.socialUntil>this.tick) return;
      if(a.disposing){this.soilTrip(a);return;}
      a.fieldTime+=DT;
      const dx=HOLE-a.x, dz=-a.z;
      const home=dist2(dx,dz);
      const m=a.memory;
      let speed=a.speed*Eco.MM*this.activity*(this.env.weather==='rain'?.72:1);
      const incline=this.nest.space===3?Terrain.hillside(a):null;
      if(incline)speed*=incline.speed;
      if (a.action==='feed') {
        a.feedTime-=DT;
        if(a.feedTime>0) return;
        const f=this.food.find(f=>f.id===a.goalFood);
        if (f && f.amount>.01 && dist2(f.x-a.x,f.z-a.z)<=26*26) this.collect(a,f);
        else a.action='explore';
        return;
      }
      if (a.action==='home' || a.action==='lost') {
        if (home<9*9) {
          if(this.nest.space===3) {
            a.heading=Math.atan2(dz,dx);
            if(!this.groundStep(a,dx,dz,speed*DT*(a.load?.84:1)))return;
          }else {a.x=HOLE; a.y=groundY(0); a.z=0;}
          a.node=0;
          a.marking=false;
          if (a.load) {
            this.seek(a,this.nest.closest(0,'food'),'unload');
          } else {
            this.seek(a,this.nest.links[0][0],'stroll');
          }
          return;
        }
        // Path integration with correlated lateral error. Trails are left by the
        // actual return route, including detours, rather than drawn to a target.
        a.heading=Math.atan2(dz,dx)+.18*Math.sin(a.fieldTime*1.6+a.id)+(this.rand()-.5)*.3;
        if (a.load) speed*=.84;
      } else {
        // Antennal range plus a short-range food odour. Avoid over-supplied foods.
        let best=null,bestScore=0;
        for (const f of this.food) {
          if (f.amount<.25 || Math.abs(f.x-a.x)>43) continue;
          const d2=dist2(f.x-a.x,f.z-a.z)+(this.nest.space===3?(a.y-Terrain.surfaceY(f.x,f.z))**2:0);
          if (d2>43*43) continue;
          const need=f.type==='protein'?a.wantProtein:a.wantSugar;
          if (need<.025) {
            if (m && m.id===f.id && a.action==='recall') a.action='explore';
            a.marking=false;
            continue;
          }
          const score=(.1+need)*FOOD[f.type].strength/(52+d2);
          if (score>bestScore) { bestScore=score; best=f; }
        }
        if (best) {
          const x=best.x-a.x, z=best.z-a.z;
          a.heading=Math.atan2(z,x);
          a.action='approach';
          if (dist2(x,z)<14*14) {
            a.face=x>=0?1:-1;
            a.action='feed'; a.feedTime=1.5+this.rand()*2.9;
            a.goalFood=best.id;
            return;
          }
        } else if (a.fieldTime>a.deadline || (this.env.weather==='rain' && this.rand()<.014)) {
          a.action='lost'; a.marking=false;
          a.heading=Math.atan2(dz,dx);
        } else if (a.action==='recall' && m) {
          const x=m.x-a.x, z=m.z-a.z;
          if (dist2(x,z)<29*29) {
            if (++m.misses>=2) a.memory=null;
            a.action='explore'; a.marking=false;
            a.heading+=Math.PI*(this.rand()-.5);
          } else {
            a.heading=Math.atan2(z,x)+(this.rand()-.5)*.42;
          }
        } else if (--a.decision<=0 || a.action==='approach') {
          a.decision=2;
          const old=a.heading;
          let bestTurn=0, weight=0, strongest=0;
          for (const turn of senses) {
            const angle=old+turn, vx=Math.cos(angle),vz=Math.sin(angle);
            const p=this.trail.sense(a.x+14*vx,a.z+14*vz);
            const out=clamp(1-(dx*vx+dz*vz)/Math.max(20,Math.sqrt(home)),.06,2);
            const w=(.01+p*p)*out*(1-.45*Math.abs(turn));
            if (this.rand()*(weight+w)<w) bestTurn=turn;
            weight+=w;
            strongest=Math.max(strongest,p);
          }
          if (strongest>.075 && this.rand()<.91) {
            a.heading=old+bestTurn+(this.rand()-.5)*.19;
            a.action='trail';
          } else {
            a.action='explore';
            // Median absolute change of direction for an unrestricted step
            // of 0.4 s equals the assigned worker's measured median.
            a.heading=old+(this.rand()-.5)*a.turn*4*(incline?.turn??1);
            if(incline)a.heading+=incline.align*Math.sin(2*(a.slopeAxis-a.heading));
            // Radial bias away from the entrance, without knowing which side has food.
            if (home<140*140 && this.rand()<.28)
              a.heading=Math.atan2(-dz,-dx)+(this.rand()-.5)*1.4;
          }
        }
      }
      if(this.rocks.length) this.avoidStone(a);
      const vx=Math.cos(a.heading)*speed*DT, vz=Math.sin(a.heading)*speed*DT;
      const x0=a.x,z0=a.z,step=speed*DT;
      if(this.nest.space===3)this.groundStep(a,vx,vz,step);
      if (a.marking && (a.action==='home' || a.action==='recall')) {
        const qty=a.load?1:.38;
        const quality=a.load?FOOD[a.load.type].strength:1;
        const rate=a.load?Eco.markDensity(a.homeDist,1-Math.sqrt(home)/a.homeDist):1;
        const dose=rate*.49*quality*qty*speed*DT/5;
        this.trail.drop(x0+(this.nest.space===3?a.x-x0:vx)*.5,z0+(this.nest.space===3?a.z-z0:vz)*.5,dose);
      }
      if(this.nest.space===3)return;
      a.x+=vx; a.z+=vz;
      if (a.x<9 || a.x>711) {a.x=clamp(a.x,9,711); a.heading=Math.PI-a.heading;}
      if (a.z<-70 || a.z>70) {a.z=clamp(a.z,-70,70); a.heading=-a.heading;}
      a.y=groundY(a.z);
      if (Math.abs(vx)>.35) a.face=Math.sign(vx);
      a.walk+=speed*DT;
    }
  });
})();
