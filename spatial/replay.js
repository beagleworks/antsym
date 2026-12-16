// An observer of recorded excavation steps. Moving the slider never runs
// the colony forward or backward, and never consumes its random stream.
import {svg} from './icons.js';
import {V,X,Y,clamp,min,max} from './kit.js';
const $=id=>document.getElementById(id);
const slow=matchMedia('(prefers-reduced-motion: reduce)');
const dateAt=t=>Math.floor(t/Eco.STEPS)+1+'日目　'+UIKit.clock(Math.floor(t%Eco.STEPS*1440/Eco.STEPS));
export class Replay {
  constructor(app){
    this.app=app;
    this.slider=$('strokes');
    this.play=$('replay-play');
    this.slider.oninput=()=>{this.toggle(false);this.seek(+this.slider.value);};
    this.play.onclick=()=>this.toggle(!this.running);
    $('replay-close').onclick=()=>this.close();
    $('rewind').onclick=()=>this.open();
  }
  open(walking=false){
    const a=this.app,n=a.model.nest;
    if(this.active||a.skip)return;
    if(walking&&(!a.track||a.trace.length<2)){
      a.ui.hint('追跡を始めたところです。少し時間を進めると、通った道を見返せます。',3900);return;
    }
    if(!walking&&!n.edges.some(e=>e.cuts?.length)){
      a.ui.hint('まだ掘削の記録がありません。最初に土を掘ると見返せます。',3800);return;
    }
    this.previous={paused:a.paused,scent:a.pheromone,cut:a.cut,
      yaw:a.camera.yaw,pitch:a.camera.pitch,zoom:a.camera.zoom,focus:a.camera.focus.clone(),
      mode:a.mode,following:a.following,growing:a.camera.growing,site:a.siteFocus,auto:a.camera.auto};
    this.walk=walking?a.trace.map(r=>Object.assign(V(X(r.x),Y(r.y),r.z),{surface:r.surface})):null;
    this.times=walking?a.trace.map(r=>r.tick):n.cutTimes(a.model.tick);
    this.end=this.times.length-1;
    this.slider.max=this.end;
    const name=a.track===1?'女王アリ':'働きアリ #'+a.track;
    $('past-title').textContent=walking?name+' の軌跡':'巣のあゆみ';
    $('dig-key').hidden=walking;$('walk-key').hidden=!walking;
    $('replay').toggleAttribute('data-walk',walking);
    $('replay').setAttribute('aria-label',walking?'追跡中の個体の軌跡':'立体巣の履歴');
    this.slider.setAttribute('aria-label',walking?'歩行の記録をたどる':'掘削の記録をたどる');
    a.ui.clearPanels();if(!walking)a.stopTrack(false);
    a.paused=true;a.pheromone=false;a.mode='xray';
    a.cut=180;a.hover=a.mouse=null;
    this.active=true;
    $('hud').classList.add('reviewing');
    $('hint').hidden=true;$('replay').hidden=false;
    a.camera.center();
    this.seek(0);this.toggle(!slow.matches);
    a.ui.refresh(true);
    this.play.focus({preventScroll:true});
  }
  seek(i){
    this.cursor=clamp(i,0,this.end);
    const t=this.times[this.cursor];
    this.slider.value=this.cursor;
    const stamp=dateAt(t);
    this.app.dirty=true;
    if(this.walk){
      // Use the present-day nest as context for the original model path.
      // This does not reconstruct other workers or interpolate their state.
      this.past=this.app.model.nest;
      const r=this.app.trace[this.cursor];
      const where=r.surface?'地表':'深さ '+(max(0,r.y-148)/Architecture.UNIT).toFixed(1)+'cm';
      const time=stamp+':'+String(t*24%60).padStart(2,'0');
      this.slider.setAttribute('aria-valuetext',time+'、'+where+'、'+r.action);
      $('past-at').textContent=time;
      $('past-state').textContent=where;$('past-worker').textContent=r.action;
      return;
    }
    const past=this.past=this.app.model.nest.asOf(t);
    this.slider.setAttribute('aria-valuetext',stamp+'、'+past.count+'室');
    $('past-at').textContent=stamp;
    $('past-state').textContent=past.count+'室　連絡路 '+past.joins+'本';
    $('past-worker').textContent=this.cursor===this.end?'現在の形':this.cursor===0?'観察開始時':
      past.lastMiner?'働きアリ #'+past.lastMiner:'枝の完成';
  }
  toggle(on){
    if(on&&this.cursor===this.end)this.seek(0);
    this.left=0;this.running=on;
    this.play.innerHTML=svg(on?'pause':this.cursor===this.end?'reset':'play');
    this.play.setAttribute('aria-label',on?'記録を一時停止':this.cursor===this.end?'最初から再生':this.walk?'軌跡を再生':'掘削の記録を再生');
  }
  tick(dt){
    if(!this.running)return;
    this.left+=dt*(this.walk?max(5,this.end/22):min(140,max(3,this.end/23)));
    const step=Math.floor(this.left);
    if(!step)return;
    this.left-=step;
    this.seek(this.cursor+step);
    if(this.cursor===this.end)this.toggle(false);
  }
  key(e){
    const k=e.key.toLowerCase(),c=this.app.camera;
    if(k==='escape')this.close();
    else if(k===' '){
      if(e.target.matches('button')&&e.target!==this.play)return;
      e.preventDefault();if(!e.repeat)this.toggle(!this.running);
    }else if(k==='r')c.spin();
    else if(k==='0')c.center();
    else if(k==='+'||k==='=')c.setZoom(c.zoom*1.2);
    else if(k==='-')c.setZoom(c.zoom/1.2);
    else if(k.startsWith('arrow')&&e.target!==this.slider){
      e.preventDefault();
      const x=Number(k==='arrowright')-Number(k==='arrowleft');
      if(e.shiftKey||!x)c.turn(20*x,k==='arrowdown'?20:k==='arrowup'?-20:0);
      else{this.toggle(false);this.seek(this.cursor+x);}
    }
  }
  close(){
    if(!this.active)return;
    const a=this.app,p=this.previous,c=a.camera;
    const walking=!!this.walk;
    this.active=this.running=false;this.walk=this.past=this.times=null;
    $('hud').classList.remove('reviewing');$('replay').hidden=true;
    a.mode=p.mode;a.pheromone=p.scent;a.paused=p.paused;a.cut=p.cut;
    c.lookAt(p.focus,p.zoom);c.yaw=p.yaw;c.pitch=p.pitch;c.spin(p.auto);
    c.focus.copy(p.focus);c.growing=p.growing;
    a.siteFocus=p.site;a.following=p.following&&!!a.track;
    a.last=performance.now();a.dirty=true;
    a.ui.refresh(true);$(walking?'trace-view':'rewind').focus({preventScroll:true});
  }
}
