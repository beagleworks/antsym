// Section profiles from repeatable, independent model runs. This chart
// never reads or mutates the nest the visitor is currently watching.
import '../src/thermal3d.js';
import planStudy from '../research/plan-runs-3d.json';
import '../src/rich3d.js';

const labels=['弱','中','強'];
const days=[7,14,28,88];
const width=456,dy=10.2,top=33;
const mx=Math.max(...Thermal.flatMap(r=>r.shares));
const cm=v=>v.toFixed(2)+' cm';
const peak=(day,heat)=>Thermal.find(r=>r.day===day&&r.heat===heat).profilePeak;

function graph(day){
  const cols=Thermal.filter(r=>r.day===day);
  const alt=cols.map(r=>'加熱'+labels[r.heat]+'で'+cm(r.profilePeak)).join('、');
  let svg='<svg class="heat-plot" role="img" aria-label="'+day+'日後に空洞が多い深さ。'+alt+'" viewBox="0 0 '+width+' 306">';
  const bottom=top+dy*23;
  for(let j=0;j<=20;j+=5){
    const y=top+j*dy;
    svg+='<path d="M45 '+y+'H449" stroke="#d1d5c2"/><text x="39" y="'+(y+4)+'" text-anchor="end">'+
      (j===0?'地表':j)+'</text>';
  }
  svg+='<text x="39" y="'+bottom+'" text-anchor="end">cm</text>';
  for(const r of cols){
    const cx=113+r.heat*134,px=top+r.profilePeak*dy;
    svg+='<text class="label" x="'+cx+'" y="21">加熱 '+labels[r.heat]+'</text>';
    svg+='<path d="M'+cx+' '+top+'V'+bottom+'" stroke="#bac4ae"/>';
    for(let i=0;i<23;i++){
      const f=r.shares[i];
      if(!f)continue;
      const w=Math.max(1,110*f/mx);
      svg+='<rect x="'+(cx-w*.5)+'" y="'+(top+dy*i+.8)+'" width="'+w+'" height="'+(dy-1.6)+'" rx="2" fill="#528372">'+
        '<title>'+i+'〜'+(i+1)+'cm　'+f.toFixed(2)+'%</title></rect>';
    }
    if(day===88){
      const y=top+dy*Architecture.CT.peak[r.heat];
      svg+='<path d="M'+(cx-60)+' '+y+'h120" stroke="#b25a22" stroke-width="2" stroke-dasharray="5 3"/>';
    }
    svg+='<circle cx="'+cx+'" cy="'+px+'" r="5" fill="#153f36" stroke="#fff8dd" stroke-width="2"/>'+
      '<text class="label" x="'+cx+'" y="292">'+cm(r.profilePeak)+'</text>';
  }
  return svg+'</svg>';
}
function content(){
  return '<div id="heat-comparison"><div class="choices" aria-label="開始からの日数">'+
    days.map(day=>UIKit.choice('ctday',day,day+'日',88)).join('')+'</div>'+
    '<div id="heat-slice" aria-live="polite">'+graph(88)+'</div>'+
    '<div class="ct-key"><span>模型で空洞が多い深さ</span><span id="ct-ref">CTの値（88日目）</span></div></div>';
}
function bind(el){
  const root=el.querySelector('#heat-comparison');
  if(!root)return;
  const buttons=root.querySelectorAll('button');
  for(const button of buttons)button.onclick=()=>{
    const day=+button.dataset.ctday;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    root.querySelector('#heat-slice').innerHTML=graph(day);
    root.querySelector('#ct-ref').hidden=day!==88;
  };
}
globalThis.DepthStudy={content,bind,peak};
globalThis.PlanStudy=planStudy;
