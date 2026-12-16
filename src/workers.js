(() => {
  'use strict';
  const {DT,clamp,FOOD,HOLE,STEPS} = Eco;
  const {pointOn,names}=Architecture;

  function walkTo(a,x,y,speed) {
    const dx=x-a.x,dy=y-a.y;
    const d=Math.hypot(dx,dy);
    const travel=Math.min(speed,d);
    if (Math.abs(dx)>.4) a.face=Math.sign(dx);
    if (d>0) {a.x+=dx/d*travel; a.y+=dy/d*travel;}
    a.walk+=travel;
    return d<=speed;
  }
  function followTunnel(a,e,d,sign) {
    const p=pointOn(e,d), norm=Math.max(1,Math.hypot(p.dx,p.dy));
    const ox=p.dy/norm*a.offset, oy=-p.dx/norm*a.offset;
    const x=p.x+ox,y=p.y+oy;
    const v=x-a.x;
    if (Math.abs(p.dx)>.29) a.face=sign*Math.sign(p.dx);
    a.walk+=Math.hypot(v,y-a.y);
    a.x=x; a.y=y;
  }
  Object.assign(globalThis.Colony.prototype,{
    seek(a,node,action,spot=null) {
      const r=this.nest.rooms[node];
      if (!r || !r.open) throw Error('行き先が開通していません');
      a.mode='travel'; a.action=action;
      a.target=node; a.edge=-1; a.entering=true;
      a.goalX=spot?.x??(r.x+(this.rand()-.5)*r.rx*1.49);
      a.goalY=spot?.y??(r.y+(this.rand()-.5)*r.ry*1.06);
    },
    wait(a,action,duration) {
      a.mode='wait'; a.action=action; a.wait=duration;
    },
    task(a,role) {
      if (role!==a.role) {
        a.oldRole=a.role;
        a.lastTask=this.tick;
        a.role=role;
        this.rememberEvent(a,'task',role);
      }
    },
    transfer(a,type,amount) {
      this.sugar+=FOOD[type].sugar*amount;
      this.protein+=FOOD[type].protein*amount;
    },
    sampleStores(a) {
      const type=this.nest.rooms[a.node].type;
      // Stored nutrition is a pooled proxy for the full crops of nestmates.
      // Workers retain their last estimate until they revisit a supply chamber
      // or the queen. An ant outside is never told about a remote depletion.
      if(a.sampleAt===undefined || type==='food' || type==='queen') {
        a.wantSugar=this.needSugar;
        a.wantProtein=this.needProtein;
        a.sampleAt=this.tick;
      }
    },
    select(a) {
      const nest=this.nest, n=this.workers.length;
      this.sampleStores(a);
      const m=a.memory;
      const previous=a.role;
      // A young adult responds more strongly to brood. Experience, hunger and
      // recent antennal contacts increase the chance of going outside.
      const mature=clamp((a.age-9)/46,0,1);
      const urgent=clamp((8-n)/7,0,1);
      const excitation=a.signal>this.tick?1:0;
      const learned=m && this.tick-m.tick<STEPS*.6 && m.misses===0;
      const deficit=Math.max(a.wantSugar,a.wantProtein);
      const need=m ? (m.type==='protein'?a.wantProtein:a.wantSugar):deficit;
      const ageBias=.045+.72*mature+.13*a.bold+.51*urgent;
      let fieldWeight=ageBias*(.036+.32*deficit)+.08*excitation+(learned?.21*need:0);
      fieldWeight*=this.foraging;
      if (nest.sealed || (a.age<4 && n>10)) fieldWeight=0;
      const site=nest.active;
      const wall=!(nest.rooms[a.node].blockedUntil>this.tick);
      const dig=nest.sealed ? 8 : (site?.17:wall?this.digPressure*.31:0)*(.5+a.bold);
      const nurse=this.brood.length?(.15+1.2*(1-mature)+.23*(previous==='nurse'))*
        clamp(this.brood.length/Math.max(1,n),.26,1.6):0;
      const idle=.52+(this.quiet?.28:0)+(1-this.activity)*.68;
      let draw=this.rand()*(fieldWeight+nurse+idle+dig);
      if ((draw-=fieldWeight)<0) {
        this.task(a,'forage');
        a.signal=0;
        this.seek(a,0,'leave',{x:HOLE,y:Eco.groundY(0)});
      } else if ((draw-=dig)<0) {
        this.task(a,'dig');
        if(this.seekSite){this.seekSite(a);return;}
        if (site) {
          this.seek(a,site.a,'front',nest.rooms[site.a]);
        } else {
          const here=nest.rooms[a.node];
          const other=nest.rooms[1+Math.floor(this.rand()*(nest.rooms.length-1))];
          this.seek(a,here.type==='queen'||this.rand()<.65?other.id:a.node,'patrol');
        }
      } else if ((draw-=nurse)<0 && this.brood.length) {
        this.task(a,'nurse');
        // No global list of hungry larvae. Notice the local brood pile, or
        // look in one of the familiar chambers, including the queen's.
        const local=this.brood.some(b=>b.node===a.node && !b.carrier && b.care<.81);
        let next=nest.queen;
        if(local && this.rand()<.75) next=a.node;
        else if(this.rand()>.31) {
          let count=0;
          for(const r of nest.rooms) if(r.open && r.type==='brood' && this.rand()*++count<1) next=r.id;
        }
        this.seek(a,next,next===nest.queen?'fetch':'visit');
      } else {
        this.task(a,'idle');
        const local=nest.links[a.node].filter(i=>i!==0);
        if (this.tick-a.sampleAt>STEPS*.4) {
          this.seek(a,nest.closest(a.node,'food'),'stroll');
        } else if (!nest.sealed && a.node!==0 && this.rand()<.1) {
          this.seek(a,0,'guard');
        } else if (local.length && (this.rand()<.6 || a.node===0)) {
          this.seek(a,local[Math.floor(this.rand()*local.length)],'stroll');
        } else if (this.rand()<.53) {
          this.seek(a,a.node,'stroll');
        } else {
          this.wait(a,'rest',2+this.rand()*10);
        }
      }
    },
    arrive(a) {
      const nest=this.nest;
      if (a.action==='leave') {this.leave(a); return;}
      if (a.action==='unload') {
        this.transfer(a,a.load.type,a.load.qty);
        this.rememberEvent(a,'delivery',a.load.type);
        if(a.load.type!=='protein') this.totals.liquidLoads++;
        a.load=null; a.success++;
        a.lastDelivery=this.tick;
        this.today.loads++; this.totals.loads++;
        this.wait(a,'store',.7+this.rand()*1.9);
        return;
      }
      if (a.action==='fetch') {
        const b=this.brood.find(b=>b.node===a.node && b.stage===1 && !b.carrier);
        if (b) {
          const rooms=nest.rooms.filter(r=>r.type==='brood' && r.open);
          if (rooms.length) {
            b.carrier=a.id; a.parcel=b.id;
            const r=rooms[Math.floor(this.rand()*rooms.length)];
            this.seek(a,r.id,'brood');
            return;
          }
        }
      }
      if (a.action==='brood' || a.action==='visit' || a.action==='fetch') {
        if (a.parcel) {
          const b=this.brood.find(c=>c.id===a.parcel);
          if (b) {b.node=a.node; b.carrier=0;this.rememberEvent(a,'carryBrood',a.node);}
          a.parcel=0;
        }
        const local=this.brood.filter(c=>!c.carrier && c.node===a.node).sort((b,c)=>b.care-c.care);
        for(let i=0;i<Math.min(local.length,3);i++) local[i].care=1;
        if (local.length) {
          a.care++;
          this.rememberEvent(a,'care',Math.min(local.length,3));
        }
        this.wait(a,local.length?'nurse':'rest',1.7+this.rand()*5);
        return;
      }
      if (a.action==='patrol' || a.action==='front') {
        if(this.atWall){this.atWall(a);return;}
        const room=nest.rooms[a.node];
        if (!nest.active && this.digPressure>0 && !(room.blockedUntil>this.tick)) {
          const nurseries=nest.rooms.filter(r=>r.open && r.type==='brood').length;
          nest.probe(a.node,this.brood.length>nurseries*20,this.env.heating);
          if (nest.active) {
            this.note('dig','#'+a.id+' が新しい通路を掘り始めました');
            this.rememberEvent(a,'breakGround');
          }
          else room.blockedUntil=this.tick+Math.round(STEPS*.35);
        }
        const site=nest.active;
        if (site) {
          if (site.a!==a.node) {
            this.seek(a,site.a,'front',nest.rooms[site.a]); return;
          }
          a.site=nest.site;
          a.d=0; a.mode='burrow'; a.action='front';
          return;
        }
      }
      if (a.action==='soil') {
        if(a.node===0&&this.outSoil){this.outSoil(a);return;}
        a.soil=false; a.digs++;
        this.rememberEvent(a,'soil');
        this.today.dug++; this.totals.dug++;
        if (a.node===0) {this.seek(a,nest.links[0][0],'stroll'); return;}
      }
      this.wait(a,a.action==='guard'?'guard':'rest',1+this.rand()*4.6);
    },
    inside(a) {
      if (a.socialUntil>this.tick) return;
      if (a.mode==='wait') {
        a.wait-=DT*this.activity;
        if (a.wait<=0 || a.signal>this.tick && a.action==='guard') this.select(a);
        return;
      }
      const speed=(3.9+a.speed*.24)*this.activity*DT*(a.soil?.82:1);
      const nest=this.nest;
      if (a.mode==='burrow') {
        const e=nest.edges[a.site];
        if (nest.site!==a.site && !a.soil) a.action='retrace';
        if (a.action==='front') {
          a.d=Math.min(e.len*Math.min(1,e.progress*1.4),a.d+speed);
          followTunnel(a,e,a.d,1);
          if (a.d>=e.len*Math.min(1,e.progress*1.4)) {
            a.action='dig'; a.wait=1.4+this.rand()*2.2;
          }
        } else if (a.action==='dig') {
          if ((a.wait-=DT*this.activity)>0) return;
          if (nest.site===a.site) {
            // Calibrated for a 50-worker group. The smaller plug sealing a
            // founding chamber is treated separately from a new gallery.
            const opened=nest.work((nest.sealed?.20:.096)*(this.env.soil==='clay'?11.07/14.50:1));
            if (opened) {
              this.rememberEvent(a,'opened',opened.type);
              this.note('dig',opened.id===0?'働きアリが巣口を開けました。地上へ出られます':names[opened.type]+'が新しくできました');
              this.demand();
            }
          }
          a.action='soil'; a.soil=true;
        } else {
          a.d=Math.max(0,a.d-speed);
          followTunnel(a,e,a.d,-1);
          if (!a.d) {
            if(a.soil) this.seek(a,nest.sealed?nest.queen:0,'soil');
            else this.wait(a,'rest',1);
          }
        }
        return;
      }
      if (a.node===a.target) {
        if (walkTo(a,a.goalX,a.goalY,speed)) this.arrive(a);
        return;
      }
      if (a.edge===-1) {
        const room=nest.rooms[a.node];
        if (a.entering && !walkTo(a,room.x,room.y+a.offset,speed)) return;
        a.entering=false;
        a.edge=nest.route[a.node][a.target];
        if (a.edge<0) {this.wait(a,'rest',1);return;}
        a.d=0;
      }
      const edge=nest.edges[a.edge], forward=edge.a===a.node;
      a.d=Math.min(edge.len,a.d+speed);
      followTunnel(a,edge,forward?a.d:edge.len-a.d,forward?1:-1);
      if (a.d>=edge.len) {a.node=forward?edge.b:edge.a; a.edge=-1;this.sampleStores(a);}
    },
    // Local encounters only. An antennal contact raises readiness to explore,
    // without passing coordinates. A liquid load can also pass to a nestmate.
    meet() {
      // Check only laden initiators. Distance is symmetric and the two
      // surfaces never mix, even when projected onto the same screen pixel.
      for (const a of this.workers) {
        if (!a.load || a.socialUntil>this.tick) continue;
        const field=a.mode==='field';
        let b=null, min=14*14;
        for (const other of this.workers) {
          const dx=other.x-a.x;
          if (dx>14 || dx< -14 || other.load || other.soil || other.parcel ||
              other.socialUntil>this.tick || other.mode==='burrow' || other.action==='feed' ||
              field!==(other.mode==='field')) continue;
          const dy=field?other.z-a.z:other.y-a.y;
          const d=this.nest.space===3?dx*dx+(other.y-a.y)**2+(other.z-a.z)**2:dx*dx+dy*dy*2.2;
          if (d>=min) continue;
          if(this.nest.space===3&&!this.nest.contact(a,other))continue;
          if (field && Math.abs(a.x-HOLE)>34 && Math.cos(a.heading-other.heading)<-.25 &&
            (other.passed!==a.id || this.tick-other.passedAt>15)) {
            other.headOn=(other.headOn||0)+1;
            other.passed=a.id;other.passedAt=this.tick;
          }
          if (a.lastMeet===other.id && this.tick-a.meetTick<40) continue;
          b=other;min=d;
        }
        if (!b || this.rand()>(field?.15:.17)) continue;
        const donor=a, receiver=b;
        const share=!field && donor.load.type!=='protein' && donor.load.qty>.35 && this.rand()<.72;
        if (share) {
          const amount=donor.load.qty*.38;
          donor.load.qty-=amount;
          this.transfer(receiver,donor.load.type,amount);
          // The recipient's impression of sugar shortage drops after feeding.
          receiver.wantSugar=Math.max(0,(receiver.wantSugar??this.needSugar)-.28*amount);
          receiver.shared++; donor.shared++;
          this.today.sharing++; this.totals.exchange++;
        }
        receiver.signal=this.tick+68;
        this.rememberEvent(donor,share?'give':'touch',donor.load.type,receiver.id);
        this.rememberEvent(receiver,share?'receive':'touch',donor.load.type,donor.id);
        this.totals.signalled++;
        a.lastMeet=b.id; b.lastMeet=a.id;
        a.meetTick=b.meetTick=this.tick;
        a.met++; b.met++;
        a.face=a.x<b.x?1:-1; b.face=-a.face;
        a.socialUntil=b.socialUntil=this.tick+(share?8:3);
        a.social=b.social=share?'pass':'contact';
        this.contacts.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,field,a:a.id,b:b.id,share,end:this.tick+10});
      }
    }
  });
})();
