'use strict';
// Isolate the display from the behavioural model, including when replaying
// an excavation, switching lenses or inspecting individuals after a long skip.
const {chromium}=require('playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
  const failures=[];
  try{
    const p=await b.newPage({offline:true,viewport:{width:960,height:620},reducedMotion:'reduce'});
    p.on('pageerror',e=>failures.push(e.message));
    await p.goto(pathToFileURL(resolve(__dirname,'..','index.html')).href);
    const results=await p.evaluate(()=>{
      const a=antsym,issues=[],cuts=[];
      const finite=mesh=>{
        if(mesh.isInstancedMesh){
          const raw=mesh.instanceMatrix.array;
          for(let i=0;i<mesh.count*16;i++)if(!Number.isFinite(raw[i]))return false;
        }
        return true;
      };
      a.paused=true;
      let snaps=0,ants=0;
      for(const start of ['garden','young','founder']){
        const plain=new Colony({start,seed:809394});
        const s=new Colony({start,seed:809394});
        a.replace(s);a.paused=true;
        const days=start==='garden'?[0,1,7,30,60]:start==='young'?[0,.04,.18,1,3]:[0,14,39,40,41,49];
        let last=0;
        for(const day of days){
          const advance=Math.round((day-last)*Eco.STEPS);last=day;
          plain.advance(advance);s.advance(advance);
          const expected=JSON.stringify(plain.serialize());
          for(const [mode,style,cut] of [['nest','real',180],['nest','pixel',180],['surface','arrow',180],['surface','real',180],
            ['xray','pixel',180],['xray','real',0],['xray','arrow',0]]){
            a.switchView(mode);a.camera.center(true);
            a.cut=cut;a.prefs.style=style;
            a.pheromone=true;a.draw(1);a.ui.refresh(true);
            snaps++;
            if(a.view.positions.size!==s.workers.length+Number(s.queen.alive))issues.push('個体数 '+day);
            for(const [id,pose] of a.view.positions){
              ants++;
              if(!Number.isFinite(pose.center.length())||Math.abs(pose.rot.length()-1)>.001)issues.push('姿勢 '+id);
              const w=id===1?s.queen:s.workers.find(b=>b.id===id);
              const foot=pose.foot;
              if(Math.hypot(foot.x+360-w.x,148-foot.y-w.y,foot.z-w.z)>1e-7)issues.push('座標 '+id);
              const visible=w.mode==='field'||mode!=='surface'&&w.z<=cut;
              if(visible!==pose.visible)issues.push('切断面 '+id);
            }
            const v=a.view,visible=[...v.positions.values()].filter(p=>p.drawn).length;
            for(const p of v.positions.values())if(p.visible&&!p.drawn){
              const q=p.center.clone().project(a.stage.camera);
              if([q.x,q.y,q.z].every(v=>Math.abs(v)<=1))issues.push('画面内の描画漏れ '+p.id);
            }
            const total=batches=>batches.reduce((n,b)=>n+b.item.count,0);
            const real=v.natural,qty=k=>real.detail[k].idx+real.simple[k].idx;
            if(style==='real'){
              if(total([...v.arrows,...v.feet,...v.bodies,v.food,v.crops]))issues.push('リアル表示の混在');
              if(qty('head')!==visible||qty('trunk')+qty('queen')!==visible||
                 qty('gaster')+qty('royal')!==visible)issues.push('頭・胸・腹の個体数');
              for(const k of ['femur','tibia','foot'])if(qty(k)!==6*visible)issues.push(k+'の個数');
              for(const k of ['scape','flag'])if(qty(k)!==2*visible)issues.push(k+'の個数');
            }else if(total(real.batches))issues.push('リアル表示の残像');
            if(style==='arrow' && (total([...v.feet,...v.bodies,v.contacts,v.crops])||total(v.arrows)!==visible))issues.push('矢印の個体数');
            if(style==='pixel' && (total(v.arrows)||total(v.bodies)!==visible||total(v.feet)!==visible*2))issues.push('立体ドット絵の個体数');
            if([...v.bodies,...v.feet,...v.arrows].some(b=>b.item.castShadow||!b.item.material.isMeshBasicMaterial||
              b.item.material.toneMapped||b.item.material.transparent))issues.push('明暗で変化する体色');
            a.stage.scene.traverseVisible(mesh=>{if(!finite(mesh))issues.push('行列 '+mode+' '+day)});
            if(mode==='nest'){
              for(const room of [...s.nest.rooms,...s.nest.partials])if(room.id!==0){
                if(a.gallery.sample(room.x-360,148-room.y,room.z)<.68)issues.push('部屋の欠落 '+day+' '+room.id);
              }
              for(const [idx,e] of s.nest.edges.entries())if(e.progress&&e.len){
                if(e.path.some(p=>a.gallery.sample(p.x-360,148-p.y,p.z)<=0))issues.push('通路の欠落 '+day+' '+idx);
              }
            }
            if(mode==='xray'){
              const g=a.gallery.shell.geometry;
              if(!g.index.count||g.attributes.position.array.some(n=>!Number.isFinite(n)))issues.push('通路の立体形状 '+day);
              cuts.push([start,day,s.nest.count,g.attributes.position.count]);
              if(a.gallery.slice.visible!==(cut<86))issues.push('切断の目印');
            }
            if(expected!==JSON.stringify(s.serialize()))issues.push('描画が行動に影響 '+day+' '+mode);
          }
        }
      }
      // Cached, completed cavities must not leak into a different colony,
      // earlier history, or an unfinished gallery when moving either way.
      const trial=new Colony({layout:523932,warm:false});
      trial.advance(2*Eco.STEPS);
      const n=trial.nest,times=n.cutTimes(trial.tick),g=a.gallery;
      if(times.length<3)issues.push('掘削履歴が少なすぎます');
      const frames=[n.asOf(times[0]),n.asOf(times[times.length>>1]),n,
        n.asOf(times[1]),n,new Colony({layout:654915}).nest];
      const values=()=>[g.field,g.shell.geometry.attributes.position.array,g.shell.geometry.index.array];
      for(const [i,frame] of frames.entries()){
        g.update(frame,true);
        const cached=values().map(x=>x.slice());
        g.base=null;g.nest=null;
        g.update(frame,true);
        for(const [j,x] of values().entries()){
          if(cached[j].length!==x.length||x.some((v,k)=>cached[j][k]!==v))
            issues.push('空洞の再構成に差 '+i+' '+j);
        }
      }
      const gl=a.stage.renderer.getContext();
      if(gl.getError()!==gl.NO_ERROR)issues.push('WebGL');
      return {issues,snaps,ants,cuts,geometry:a.stage.renderer.info.memory.geometries};
    });
    assert.deepEqual(failures,[]);
    assert.deepEqual(results.issues,[]);
    console.log(results.snaps+'枚の比較で、表示なしと3D表示の生態状態が一致。'+results.ants+'個体分の座標・姿勢、巣室、透視形状、WebGLを確認。');
    console.log('最終ジオメトリ数',results.geometry);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
