import {V,clamp,min,max,TAU,hypot,X,Y} from './kit.js';
import {groundAt} from './topography.js';

export class Marks {
  constructor(app) {
    this.app=app;
    this.canvas=document.getElementById('traces');
    this.g=this.canvas.getContext('2d');
    this.resize();
  }
  resize(){
    const d=min(2,devicePixelRatio);
    this.canvas.width=innerWidth*d;this.canvas.height=innerHeight*d;
    this.g.setTransform(d,0,0,d,0,0);
  }
  drawWalk(replay,cam){
    const g=this.g,{walk,cursor}=replay;
    const colors=['#62e9dc','#ffce73'];
    const st=cam.stage,v=V();
    // Project every recorded position again when the observer rotates. The
    // path is a transparent overlay, including the part behind other rooms.
    const project=i=>{
      v.copy(walk[i]).project(st.camera);
      v.x=(1+v.x)*st.w*.5;v.y=(1-v.y)*st.h*.5;
      return v;
    };
    g.save();g.lineJoin=g.lineCap='round';
    const paint=(from,to,width,alpha)=>{
      if(to<=from)return;
      const strokes=[new Path2D(),new Path2D()];
      let p=project(from),x=p.x,y=p.y,prev=-1;
      for(let i=from+1;i<=to;i++){
        const side=+walk[i].surface,pen=strokes[side];
        p=project(i);
        if(i<to&&Math.abs(p.x-x)+Math.abs(p.y-y)<.4)continue;
        if(prev!==side)pen.moveTo(x,y);
        pen.lineTo(p.x,p.y);
        x=p.x;y=p.y;prev=side;
      }
      g.globalAlpha=alpha*.8;g.strokeStyle='#10251f';g.lineWidth=width+2.5;
      for(const stroke of strokes)g.stroke(stroke);
      g.globalAlpha=alpha;g.lineWidth=width;
      for(let i=0;i<2;i++){g.strokeStyle=colors[i];g.stroke(strokes[i]);}
    };
    paint(cursor,walk.length-1,1.5,.34);
    const recent=max(0,cursor-max(45,Math.round(walk.length*.028)));
    paint(0,recent,2.3,.81);
    paint(recent,cursor,3.3,1);
    const dot=(i,r,active)=>{
      const {x,y}=project(i);
      g.globalAlpha=active?1:.86;
      g.fillStyle=colors[+walk[i].surface];
      g.shadowColor='#071e1c';g.shadowBlur=4;
      g.beginPath();g.arc(x,y,r,0,TAU);
      g.fill();g.lineWidth=2;g.strokeStyle='#173129';g.stroke();
      if(active){
        g.strokeStyle='#fff5db';g.lineWidth=1.7;
        g.beginPath();g.arc(x,y,r+4,0,TAU);g.stroke();
      }
    };
    dot(0,4,false);dot(cursor,6,true);
    g.restore();
  }
  draw() {
    const g=this.g,a=this.app,s=a.model,cam=a.camera,poses=a.view.positions;
    if(this.active)g.clearRect(0,0,innerWidth,innerHeight);
    this.active=false;
    if(a.replay.walk){this.active=true;this.drawWalk(a.replay,cam);return;}
    if(!a.track&&!a.hover&&!a.aim&&!a.pheromone&&a.siteFocus<0)return;
    this.active=true;
    g.save();
    g.lineCap='round';g.lineJoin='round';
    const line=(p,q)=>{g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();};
    const arc=(p,r,from=0,to=TAU)=>{g.beginPath();g.arc(p.x,p.y,r,from,to);g.stroke();};
    if(a.pheromone){
      for(const e of s.contacts){
        const remaining=e.end-s.tick-a.residue;
        if(remaining<=0)continue;
        const pa=poses.get(e.a),pb=poses.get(e.b);
        if(!pa||!pb||!cam.visible(pa)||!cam.visible(pb))continue;
        const from=cam.project(pa.center),to=cam.project(pb.center);
        const midpoint={x:(from.x+to.x)*.5,y:(from.y+to.y)*.5};
        const r=clamp(.44*hypot(to.x-from.x,to.y-from.y),5,36);
        g.shadowColor='#351908';g.shadowBlur=3;
        g.strokeStyle=e.share?'#ffe175':'#ffb7a0';
        g.globalAlpha=min(1,.19*remaining);g.lineWidth=1.6;
        line(from,to);arc(midpoint,4+(.8-.065*remaining)*r);
        g.globalAlpha*=.67;g.lineWidth=1.2;
        arc(midpoint,6+(1.5-.114*remaining)*r);
      }
      g.globalAlpha=1;
    }
    if(a.siteFocus>=0){
      const n=s.nest,branch=n.edges[a.siteFocus],p=n.face(branch);
      const phase={plug:'巣口を掘る',cut:'通路を掘る',join:'通路をつなぐ',chamber:'部屋を広げる'}[branch.phase]||'掘削';
      const end=cam.project(V(X(p.x),Y(p.y),p.z));
      const radius=clamp(branch.width*cam.scale+10,14,62);
      g.lineWidth=1.55;g.strokeStyle='#ffda99';g.shadowColor='#2f1b06';g.shadowBlur=4;
      for(let j=0;j<4;j++)arc(end,radius,j*TAU/4+.14,(j+1)*TAU/4-.14);
      g.font='600 12px "Yu Gothic UI",sans-serif';
      g.textAlign='center';g.textBaseline='middle';
      const excavators=s.workers.filter(w=>w.mode==='burrow'&&w.site===a.siteFocus);
      const status=excavators.some(w=>w.action==='dig')?phase:
        excavators.some(w=>w.action==='front')?'掘削点へ移動中':
        excavators.some(w=>w.soil)?'土を搬出中':'次の作業を待つ';
      const tag=status+'　深さ '+(max(0,p.y-148)/Architecture.UNIT).toFixed(1)+'cm';
      const w=g.measureText(tag).width+24,h=end.y-radius-20;
      g.fillStyle='rgba(20,32,26,.92)';g.beginPath();
      if(g.roundRect)g.roundRect(end.x-w/2,h-13,w,26,12);else g.rect(end.x-w/2,h-13,w,26);
      g.fill();g.fillStyle='#ffecbc';g.fillText(tag,end.x,h+.25);
    }
    if(a.aim) {
      const pos=cam.project(groundAt(X(a.aim.x),a.aim.z,1));
      g.strokeStyle='#fff2bf';g.shadowBlur=3;g.shadowColor='#120d03';g.lineWidth=1.5;
      arc(pos,14);
      for(let i=0;i<4;i++){
        const angle=i*TAU/4,pt=r=>({x:pos.x+r*Math.cos(angle),y:pos.y+r*Math.sin(angle)});
        line(pt(10),pt(22));
      }
    }
    for(const id of new Set([a.hover,a.track])) {
      if(!id)continue;
      const p=poses.get(id);
      if(!p?.visible)continue;
      const track=id===a.track;
      if(!track&&!cam.visible(p))continue;
      const center=cam.project(p.center);
      const radius=max(12,p.size*cam.scale*p.extent)+(track?5:1);
      if(track && a.path.length>1){
        let start=null;
        g.strokeStyle='#fee0a1';g.lineWidth=1.55;g.shadowBlur=3;g.shadowColor='#331600';
        for(let i=0;i<a.path.length;i++){
          const pt=cam.project(a.path[i]);
          g.globalAlpha=.82*i/a.path.length;
          if(start&&hypot(pt.x-start.x,pt.y-start.y)<cam.scale*95)line(start,pt);
          start=pt;
        }
        g.globalAlpha=1;
      }
      g.strokeStyle=track?'#ffe1a0':'#ffefd4';
      g.shadowColor='#32190a';g.shadowBlur=3.6;
      g.lineWidth=track?1.9:1.2;
      if(track){
        for(let i=0;i<4;i++){
          const u=i*TAU/4;
          arc(center,radius,u+.13,u+TAU/4-.13);
        }
        if(center.x<0 || center.x>innerWidth || center.y<0 || center.y>innerHeight)continue;
        const text=id===1?'女王':'#'+id;
        g.font='600 12px "Yu Gothic UI",sans-serif';
        g.textAlign='center';g.textBaseline='middle';
        const w=g.measureText(text).width+18;
        const h=center.y-radius-19;
        g.fillStyle='rgba(20,32,26,.88)';g.beginPath();
        if(g.roundRect)g.roundRect(center.x-w/2,h-10,w,20,8);
        else g.rect(center.x-w/2,h-10,w,20);
        g.fill();g.fillStyle='#ffecbc';g.fillText(text,center.x,h+.25);
      }else arc(center,radius);
    }
    g.restore();
  }
}
