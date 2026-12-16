'use strict';
const {sizes:prior}=require('../tests/layout.cjs');
const sizes=[...prior,[1080,688],[960,555],[876,632],[831,630],[820,560],[800,560],[700,810],[684,651],[600,880],[414,896],[360,800],[344,740],[320,640],[950,420],[720,480],[595,372],[580,360],[375,514],[321,515],[360,480],[330,595]];
async function layout(page){
  const errors=[];
  await page.evaluate(()=>{if(!antsym.paused)antsym.pause()});
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const checks=await page.evaluate(async()=>{
      const a=antsym,ui=a.ui;
      ui.closeDialog();ui.clearPanels();a.stopTrack();a.switchView('nest');
      await new Promise(r=>requestAnimationFrame(r));
      const list=[];
      const el=selector=>document.querySelector(selector);
      function check(id,...selectors){
        let prev=[];
        for(const selector of selectors){
          const node=el(selector);
          if(!node){list.push(id+' 要素なし '+selector);continue;}
          const r=node.getBoundingClientRect();
          if(!r.width||!r.height)continue;
          if(r.left<-.8||r.right>innerWidth+.8||r.top<-.8||r.bottom>innerHeight+.8)list.push(id+' 画面外 '+selector);
          for(const [s,b] of prev)if(r.left<b.right-1&&r.right>b.left+1&&r.top<b.bottom-1&&r.bottom>b.top+1)
            list.push(id+' 重なり '+selector+' / '+s);
          prev.push([selector,r]);
        }
      }
      function scroll(id,...selectors){
        for(const selector of selectors){
          const n=el(selector);
          if(n?.clientWidth>0&&n.scrollWidth>n.clientWidth+2)list.push(id+' 横にはみ出す '+selector+' '+(n.scrollWidth-n.clientWidth));
        }
      }
      const bar=['#brand','.clock-bar','.utility','#population','#dock','#view-controls'];
      const page=['#inspector',...bar];
      check('基本',...bar);
      scroll('基本','#toolbar','#views','#population','.clock-bar');
      a.switchView('xray');a.cut=-100;ui.refresh(true);
      check('透視',...bar,'#section-tools');
      scroll('透視','#section-tools');
      a.replay.open();
      if(a.replay.active){
        check('履歴','.past-title','#replay-close','.past-player','#view-controls');
        scroll('履歴','.past-player','.past-info');
        a.replay.close();
      }
      a.switchView('nest');
      a.select(a.model.queen);
      check('追跡',...page);
      scroll('追跡','#inspector','#trace-view','#next-ant','#focus');
      a.samplePosition(a.model.queen);a.replay.open(true);
      check('個体の軌跡','.past-title','#replay-close','.past-player','#view-controls');
      scroll('個体の軌跡','.past-player','.past-info');
      a.replay.close();
      a.stopTrack();a.pheromone=true;ui.toolbar();
      check('匂い',...bar,'#scent-key');
      a.pheromone=false;ui.toolbar();
      for(const tool of ['inspect','environment','food']){
        ui.chooseTool(tool);
        check(tool,'#tool-panel',...bar);
        scroll(tool,'#tool-panel');
        if(tool==='inspect'&&innerHeight>=568&&el('#watch-start').getBoundingClientRect().bottom>
          el('#tool-panel').getBoundingClientRect().bottom+1)list.push('創巣のリンクが隠れています');
        ui.clearPanels();
      }
      ui.book();
      for(let i=0;i<4;i++){
        el('[data-tab="'+i+'"]').click();
        if(i===1)el('[data-series="4"]').click();
        check('ノート'+i,'#dialog');
        scroll('ノート'+i,'#dialog','#page','#heat-comparison');
        if(i===3){
          const detail=[...document.querySelectorAll('#page details')].find(d=>d.textContent.includes('餌の補充で巣の成長'));
          detail.open=true;
          const table=detail.querySelector('.data-table');
          if(table.scrollWidth>table.clientWidth+2)list.push('餌の比較表がはみ出します');
        }
      }
      ui.closeDialog();
      for(const action of ['settings','openTime','newColony','howto']){
        ui[action]();
        check(action,'#dialog');
        scroll(action,'.dialog-inner','.dialog-body');
      }
      ui.closeDialog();
      return list;
    });
    for(const problem of checks)errors.push(width+'×'+height+' '+problem);
  }
  return errors;
}
module.exports={layout,sizes};
if(require.main===module)(async()=>{
  const {chromium}=require('playwright');
  const {resolve}=require('node:path');
  const {pathToFileURL}=require('node:url');
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
  try {
    const p=await browser.newPage({reducedMotion:'reduce'});
    p.on('pageerror',error=>console.error(error));
    await p.goto(pathToFileURL(resolve('index.html')).href);
    const errors=await layout(p);
    if(errors.length){console.log(errors.join('\n'));process.exitCode=1;}
    else console.log(sizes.length+'通りの画面サイズで確認');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
