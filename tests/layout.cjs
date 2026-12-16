'use strict';
const sizes=[
  [1920,1080],[1536,864],[1440,900],[1280,720],[1200,800],[1131,700],[1080,800],
  [920,680],[906,600],[874,600],[820,1180],[768,1024],[721,625],[720,860],
  [430,930],[390,844],[375,667],[360,640],[320,568],[932,430],[844,390],[740,360],[667,375],[568,320],
  [320,521],[390,660],[610,393],[661,560],[721,521],[905,620],[906,521],[1131,671],
  [320,480],[390,520],[412,440],[480,400],[500,365],[540,360],[1024,1366],[1536,580]
];
async function layout(page) {
  const results=[];
  for(const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const problems=await page.evaluate(async()=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      await frame();
      const list=[];
      const $=s=>document.querySelector(s);
      const rect=sel=>$(sel).getBoundingClientRect();
      function check(label,...targets){
        let group=[];
        for(const item of targets) {
          const r=rect(item);
          if(r.width===0)continue;
          if(r.left<-.55 || r.right>innerWidth+.55 || r.bottom>innerHeight+.55 ||r.top<-.55) list.push(label+' 画面外 '+item);
          for(const [name,o] of group) {
            const dx=Math.min(r.right,o.right)-Math.max(r.left,o.left);
            const dy=Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top);
            if(dx>1.1&&dy>1.1) list.push(label+' 重なり '+name+' '+item+' '+Math.round(dx)+'×'+Math.round(dy));
          }
          group.push([item,r]);
        }
      }
      check('標準','#brand','.clock-bar','.utility','#toolbar','#population','.view-controls');
      for(const b of document.querySelectorAll('#toolbar button')){
        const span=b.querySelector('span:last-child');
        if(span.offsetWidth>b.offsetWidth+1) list.push('道具の文字幅 '+b.dataset.tool);
      }
      const original=['day','workers','young','supply'].map(id=>$('#'+id).textContent);
      for(const id of ['day','workers','young','supply'])$('#'+id).textContent=id==='day'?'181日目':'130';
      check('長期','#brand','.clock-bar','.utility','#toolbar','#population','.view-controls');
      for(const [i,id]of ['day','workers','young','supply'].entries())$('#'+id).textContent=original[i];
      for(const tool of ['food','environment','inspect']) {
        antsym.ui.chooseTool(tool);
        check(tool,'#tool-panel','#toolbar');
        const p=$('#tool-panel');
        if(p.scrollWidth>p.clientWidth+2)list.push('パネルの横幅 '+tool);
        antsym.ui.clearPanels();
      }
      antsym.select(antsym.model.queen);
      await frame();
      check('追跡','#inspector','#toolbar');
      const a=antsym.model.queen,c=antsym.camera;
      const x=a.x*c.sx+c.left,y=a.y*c.sy+c.top;
      const r=rect('#inspector');
      if(x>r.left-8&&x<r.right+8&&y>r.top-10&&y<r.bottom+10)list.push('女王を隠す');
      antsym.stopTrack();antsym.camera.center();
      antsym.ui.book();
      await frame();
      check('観察ノート','#dialog');
      for(const btn of document.querySelectorAll('.tabs button')) {
        btn.click();
        const p=$('#page');
        if(p.scrollWidth>p.clientWidth+2)list.push('本文の横幅 '+btn.dataset.tab);
      }
      antsym.ui.closeDialog();
      return list;
    });
    if(problems.length)results.push(width+'x'+height+'  '+problems.join('　'));
  }
  return results;
}
module.exports={sizes,layout};
if(require.main===module)(async()=>{
  const {chromium}=require('playwright');
  const {pathToFileURL}=require('node:url');
  const {resolve}=require('node:path');
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
  try {
    const page=await browser.newPage({reducedMotion:'reduce'});
    page.on('pageerror',err=>console.error(err));
    await page.goto(pathToFileURL(resolve('ui/classic.html')).href);
    await page.evaluate(async()=>{antsym.pause();await document.fonts.ready;});
    const problems=await layout(page);
    if (problems.length) {console.error(problems.join('\n'));process.exitCode=1;}
    else console.log(sizes.length+' 画面幅でレイアウトを確認');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
