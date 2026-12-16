/* Reader-facing observation pages. All statistics except the explicitly
   labelled reference trials come from the open colony. */
(() => {
  'use strict';
  const icon=k=>Icons.iconHTML(k);
  const {STEPS,clamp}=Eco;
  const row=(k,v)=>UIKit.detailRow(k,v);
  const days=d=>Math.round(d*10)/10+'日';
  const qty=(n,unit='匹')=>n.toLocaleString('ja-JP')+unit;
  const group=(title,body)=>'<section class="entry"><h3>'+title+'</h3>'+body+'</section>';
  const para=text=>'<p>'+text+'</p>';
  const activity=[['forage','#d38436'],['nurse','#689742'],['dig','#a46247'],['idle','#6588a7']];
  const jobbar=(jobs,n)=>'<div class="job-bar">'+activity.map(([k,c])=>'<i style="background:'+c+';width:'+(jobs[k]/Math.max(1,n)*100)+'%"></i>').join('')+'</div>';
  const stamp=tick=>(1+Math.floor(tick/STEPS))+'日目 '+UIKit.clock(Math.floor(tick%STEPS*1440/STEPS));
  function growthRecord(g) {
    if(!g)return '';
    const whole=g.emerged-g.laid;
    const events=[g.laid,g.hatched,g.pupated,g.emerged];
    const temp=g.low===g.high?g.low+'℃':g.low+'〜'+g.high+'℃';
    const phases=[['egg','卵'],['larva','幼虫'],['pupa','蛹']];
    const ribbon=phases.map(([k,label],i)=>{
      const dt=events[i+1]-events[i];
      return '<div>'+icon(k)+'<strong>'+label+'</strong><span>'+days(dt/STEPS)+'</span></div>';
    }).join('');
    let reference='';
    if(g.first && g.low===g.high) {
      const measured=Eco.duration.find(([temp])=>temp===g.low);
      if(measured) {
        reference=para('<span class="badge observed">実測</span>'+g.low+'℃で育った初代の平均は'+measured[1]+'日（'+measured[2]+'匹、文献［1］）。');
      } else {
        const rates=Eco.rates(g.low);
        if(rates.every(x=>x>0))reference=para('<span class="badge estimate">研究から推定</span>この温度での初代の発育の目安は約'+
          days(rates.reduce((n,v)=>n+1/v,0))+'。文献［1］の発育率を段階ごとに補間しています。');
      }
    } else if(g.first) {
      reference=para('途中で気温が変わったため、一定温度で測った研究の平均との比較は省きました。');
    }
    return group('卵から羽化まで',
      '<div class="growth-track">'+ribbon+'</div>'+
      para('<span class="badge simulated">計算結果</span>'+temp+'で'+days(whole/STEPS)+'。産卵は'+stamp(g.laid)+'、羽化は'+stamp(g.emerged)+'。')+
      reference);
  }
  function individual(s,a) {
    const queen=a===s.queen, m=a.memory;
    const total=a.time?Object.values(a.time).reduce((s,x)=>s+x,0):0;
    // Round the cumulative shares to keep the visible percentages at 100%.
    let sum=0;
    const shares=activity.map(([key])=>{
      if(!total)return 0;
      const before=Math.round(100*sum/total);
      sum+=a.time[key];
      return Math.round(100*sum/total)-before;
    });
    const bits=(a.diary||[]).slice().reverse().map(e=>{
      const v=e.value,food=Eco.FOOD[v]?.name;
      const other=e.peer?'#'+e.peer:'';
      const events={
        existing:['worker','この巣で観察を開始'],born:['worker','蛹から羽化'],
        task:['leaf',Labels.roles[v]+'に交代'],depart:['meadow',Labels.activityNames[v]+'ために巣を出る'],
        collect:[v,food+'を集めて出発'],mark:['trail',food+'から匂いの道を残して帰る'],
        delivery:[v,food+'を巣に届ける'],carryBrood:['brood','幼虫を育児室へ運ぶ'],
        care:['brood','子どもの世話をする'],soil:['soil','土を運び出す'],
        breakGround:['soil','新しい道を掘り始める'],opened:['cutaway',Labels.names[v]+'を開通させる'],
        give:['heart',other+' に糖分を分ける'],receive:['heart',other+' から糖分を受け取る'],
        touch:['trail',other+' と触角で接触'],lay:['egg','卵を産む（観察中の'+v+'個目）'],
        birth:['worker','働きアリ '+other+' が羽化']
      };
      const [symbol,label]=events[e.kind]||['leaf','行動を記録'];
      const link=e.peer && s.workers.some(w=>w.id===e.peer)?
        '<button data-peer="'+e.peer+'" aria-label="働きアリ '+other+' を追う">'+other+' を追う '+icon('arrow')+'</button>':'';
      return '<li><time>'+stamp(e.tick)+'</time>'+icon(symbol)+'<span>'+label+link+'</span></li>';
    }).join('');
    const status='<div class="paper-tip">'+icon(queen?'queen':'worker')+para(
      (queen?'女王アリ':a.age<1/24?'羽化したばかりの働きアリ':'羽化から'+UIKit.ageText(a.age)+'の働きアリ')+'。'+UIKit.where(a,s)+'での行動は「'+UIKit.action(a,s)+'」。')+'</div>';
    const stats=queen?group('女王と子どもたち',
      row('観察中の産卵',s.totals.laid+'個')+row('育っている卵・幼虫・蛹',s.brood.length+'匹')+
      row('観察中の羽化',s.totals.born+'匹')+(s.firstWorker?row('最初の子の発育',days(s.firstWorker.age)):'')+
      (s.firstBrood.length?row('初代の平均発育日数（'+s.firstBrood.length+'匹）',days(s.firstBrood.reduce((acc,d)=>acc+d,0)/s.firstBrood.length)):'')):
      group('これまでの分業',jobbar(a.time,total)+
        '<div class="time-share">'+activity.map(([k,c],i)=>'<span><i class="job-dot" style="background:'+c+'"></i>'+Labels.roles[k]+'　'+shares[i]+'％</span>').join('')+'</div>'+
        row('外出 / 持ち帰り',a.journeys+'回 / '+a.success+'回')+
        row('育児 / 土の搬出',a.care+'回 / '+a.digs+'回')+
        row('仲間との接触 / うち口移し',a.met+'回 / '+a.shared+'回')+
        row('記憶した場所',m?Eco.FOOD[m.type].name+'（'+m.visits+'回採餌）':'なし')+
        para('時間の割合と回数は観察開始または羽化からの累計です。接触は荷を持つ仲間との情報交換を数えます。')+
        '<details><summary>歩き方のもとになった実測値</summary>'+para('公開軌跡から割り当てた速さは '+a.speed+' mm/秒、0.4秒ごとの向きの変化は約'+Math.round(a.turn*180/Math.PI)+'度。どちらも軌跡ごとの中央値で、実際の動きは気温、荷物、匂いなどで変わります。観察ノートの文献［3］を参照。')+'</details>');
    return status+growthRecord(a.growth)+stats+'<h3>最近のできごと</h3>'+(bits?'<ol class="timeline">'+bits+'</ol>':para('まだ記録がありません。'))+
      '<button class="primary wide" id="resume-ant">観察に戻る</button>';
  }
  function profile(nest) {
    const p=nest.profile(),shares=p.shares;
    const peak=Math.max(...shares),norm=285/peak;
    const x=58,dy=11,top=21,base=top+dy*shares.length;
    let plot='<svg class="profile-plot" viewBox="0 0 420 296" role="img" aria-label="深さごとの空洞の割合。最も広い層の中心は模型で'+p.peak.toFixed(1)+'cm">'+
      '<text x="6" y="13">地表</text><text x="390" y="13" text-anchor="end">空洞の割合</text>';
    for(let i=0;i<=shares.length;i+=5){
      const y=top+i*dy;
      plot+='<path d="M50 '+y+'H390" stroke="#e4d9bc"/>';
      if(i)plot+='<text x="43" y="'+(y+4)+'" text-anchor="end">'+i+'cm</text>';
    }
    for(const [i,f] of shares.entries()){
      if(!f)continue;
      const y=top+dy*i+1,w=norm*f,lit=i===Math.floor(p.peak);
      plot+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="9" rx="3" fill="'+(lit?'#b76c28':'#447c72')+'">'+
        '<title>'+i+'〜'+(i+1)+' cm　'+(100*f).toFixed(1)+'%</title></rect>';
      if(f>.015)plot+='<text x="'+(x+w+6)+'" y="'+(y+9)+'">'+(100*f).toFixed(1)+'%</text>';
    }
    const h=top+p.peak*dy;
    plot+='<path d="M46 '+h+'l8 -4v8Z" fill="#b76c28"/><text x="58" y="'+(base+15)+'">模型の深さ</text></svg>';
    return para('空洞が最も多い層の中心は、地表から約 <b>'+p.peak.toFixed(1)+'cm</b> です。')+plot+
      para('1cmごとの層に含まれる空洞を、巣全体に対する割合で示します。橙の三角は幅1cmの範囲を少しずつ下げ、空洞が最大になる位置を探したものです。交差する通路は一度だけ数えます。');
  }
  function summary(s) {
    const {stages,jobs}=s.counts();
    const n=s.workers.length, q=s.queen, larvae=stages[1], eggs=stages[0];
    const units=s.sugar+s.protein;
    const numbers=[['worker','働きアリ',n],['egg','卵',eggs],['larva','幼虫',larvae],['pupa','蛹',stages[2]]];
    let hint;
    if(!s.alive) hint='巣の活動が止まりました。「観察記録」から、数が減り始めた時期と食料の変化を見比べられます。';
    else if(s.arrested) hint='幼虫は休眠中です。「環境」で少しずつ暖かくすると、発育が再び始まることがあります。';
    else if(!s.founded)hint='女王が体に蓄えた栄養で最初の世代を育てています。最初の働きアリが羽化するまでは外に出ません。';
    else if(s.nest.sealed) hint='働きアリが生まれました。地表に向かって、はじめての通路を掘る様子を見ましょう。';
    else if(!q.alive)hint='女王がいなくなり、新たな卵は増えません。残った世代がどう過ごすか観察できます。';
    else if(s.hunger>1 || s.sugar<s.needS*.3)hint='糖分が不足しています。地表に蜜を置いて、外に出るアリと巣に戻るアリの流れを追ってみましょう。';
    else if(s.protein<s.needP*.4 && larvae)hint='幼虫の成長に必要なたんぱく質が不足しています。魚のかけらを置くと変化が見られます。';
    else if(s.nest.active)hint=s.nest.space===3?'巣を広げています。「透視」の「掘削点へ」で枝の先を、「個体観察」の「巣作り」で働きアリの土を運ぶ道を追えます。':'新しい通路を掘っています。「観察」から巣作り中のアリを選んで、土を運ぶ道をたどってみましょう。';
    else hint='地表でエサを見つけたアリを選んでみましょう。フェロモン表示をオンにすると、帰り道に残した匂いを仲間がたどる様子が見えます。';
    return '<div class="note-meta"><span><i>Lasius niger</i>　'+(s.start==='founder'?'女王からの巣':s.start==='young'?'ひと部屋の巣':'にぎやかな巣')+
      '</span><span>'+s.day+'日目　'+UIKit.clock(s.minute)+'　'+s.env.temp+'℃・'+UIKit.weather[s.env.weather]+'</span></div>'+
      '<div class="family">'+numbers.map(([img,name,count])=>'<div>'+icon(img)+'<span>'+name+'</span><b class="digital">'+count+'</b></div>').join('')+'</div>'+
      '<div class="paper-tip">'+icon('leaf')+para(hint)+'</div>'+
      '<div class="note-grid">'+group('働きアリの分業',
        jobbar(jobs,n)+
        activity.map(([k,c])=>row('<i style="background:'+c+'" class="job-dot"></i>'+Labels.roles[k],qty(jobs[k]))).join(''))+
      group('巣と食料',row('巣番号',String(NestPlans.number(s.nest.layout)))+row('女王アリ',q.alive?'1匹':'0匹')+row('部屋の数',s.nest.count+'室')+
        (s.founded?row('糖分',s.sugar.toFixed(1)+' 単位')+row('たんぱく質',s.protein.toFixed(1)+' 単位'):
          row('女王の体内の蓄え',Math.floor(100*s.reserve/27)+'%')+row('巣口','閉鎖中'))+
          para('左下の蜜の数字は、巣全体の食料の合計です。1単位は満載の蜜1回分を基準にしています。'))+'</div>'+
      (s.nest.space===3?group('地中の広がり','<div class="report-line">'+[
        ['最大の深さ',s.nest.depth.toFixed(1)+' cm'],['前後の幅',s.nest.extent.toFixed(1)+' cm'],
        ['掘削中',s.workers.length?s.nest.sites.length+'か所':'0か所'],['連絡路の開通',s.nest.joins+'本'],
        ['土の搬出',s.totals.dug+'回']
      ].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
        para('単位は模型のcm。深さは地表の基準面から測ります。「観察記録」の「立体巣」で変化をたどれます。')+
        '<details id="depth-profile"><summary>空洞はどの深さに多い？</summary><div></div></details>'):'')+
      group('観察を始めてから','<div class="report-line">'+[
        ['持ち帰り',s.totals.loads+'回'],['口移し',s.totals.exchange+'回'],['産卵',s.totals.laid+'個'],
        ['羽化',s.totals.born+'匹'],['働きアリの死',s.totals.died+'匹']
      ].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>')+
      '<div class="note-actions"><button id="begin" class="border-btn">女王1匹から始める</button><button id="tips" class="flat-btn">操作ガイド</button><button id="toRecords" class="primary">記録を見る</button></div>';
  }
  const series=[
    {name:'個体数',unit:'匹・個', lines:[['働きアリ','#387b46',d=>d.workers],['卵・幼虫・蛹','#ce682c',d=>d.eggs+d.larvae+d.pupae]]},
    {name:'食料',unit:'単位',lines:[['糖分','#c87113',d=>d.sugar],['たんぱく質','#a24b4e',d=>d.protein]]},
    {name:'活動',unit:'回／日',lines:[['持ち帰り','#276f87',d=>d.loads],['口移し','#bc4e6a',d=>d.sharing],['土の搬出','#9e6131',d=>d.dug]]},
    {name:'発育',unit:'匹・個',lines:[['卵','#b46232',d=>d.eggs],['幼虫','#368178',d=>d.larvae],['蛹','#8e5d9d',d=>d.pupae]]}
  ];
  if(Architecture.UNIT)series.push({name:'立体巣',unit:'模型cm',lines:[
    ['最大の深さ','#387567',d=>d.depth],['前後の幅','#af652a',d=>d.span]]});
  function chart(el,s,group,chosen) {
    const history=s.observations(121);
    const start=history[0].tick, end=Math.max(s.tick,start+1);
    const {lines,unit}=series[group];
    const ceiling=Math.max(5,...lines.flatMap(([, ,get])=>history.map(get)));
    const gap=ceiling>80?10:ceiling>16?5:1;
    const max=Math.ceil(ceiling/(4*gap))*4*gap;
    const x=t=>42+(t-start)/(end-start)*528,y=n=>152-133*n/max;
    const label=(x,y,str,anchor='end')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+str+'</text>';
    let svg='<svg viewBox="0 0 600 181" class="plot" role="img" aria-label="時系列　'+lines.map(([k,,f])=>k+'は'+f(history[0])+'から'+(+f(history.at(-1)).toFixed(1))).join('、')+'">';
    for(let i=0;i<=4;i++) {
      const level=max*i/4;
      svg+='<path d="M42 '+y(level)+'H570" stroke="#ddc49c" stroke-dasharray="3 3"/>'+label(32,y(level)+4,level);
    }
    const labels=new Set([start,s.tick]);
    if (end-start>=4*STEPS) for(let n=1;n<4;n++)labels.add(start+Math.round((end-start)/STEPS*n/4)*STEPS);
    for(const tick of labels)svg+=label(x(tick),174,end-start<STEPS?UIKit.clock(Math.floor(tick%STEPS*1440/STEPS)):(Math.floor(tick/STEPS)+1)+'日','middle');
    for(const [,color,get] of lines) {
      const data=history.map(snap=>[x(snap.tick).toFixed(1),y(get(snap)).toFixed(1)]);
      svg+='<polyline stroke-linecap="round" stroke-linejoin="round" stroke-width="3" fill="none" stroke="'+color+'" points="'+data.map(v=>v.join(',')).join(' ')+'"/>';
      for (let i=0;i<data.length;i++) if(data.length<48 || i===0 || i===data.length-1) {
        const d=history[i];
        svg+='<circle cx="'+data[i][0]+'" cy="'+data[i][1]+'" r="3.5" fill="'+color+'"><title>'+
          (Math.floor(d.tick/STEPS)+1)+'日目　'+(+get(d).toFixed(1))+'</title></circle>';
      }
    }
    svg+='<g id="chart-focus"></g></svg>';
    el.innerHTML='<div class="plot-key">'+lines.map(([k,c])=>'<span><i class="job-dot" style="background:'+c+'"></i>'+k+'</span>').join('')+'<small>'+unit+'</small></div>'+svg+
      '<input id="choose-day" type="range" min="0" step="1" max="'+(history.length-1)+'" aria-label="確認する時点" '+(history.length===1?'disabled':'')+'>'+
      '<div id="day-readout"></div>'+
      para(s.history.length<2?'日付が変わるたびに記録が増えます。':'日付を選ぶと、その時点の記録を読めます。初日と今日の活動回数は、観察した時間だけの合計です。');
    const cursor=el.querySelector('#chart-focus'),readout=el.querySelector('#day-readout');
    const slide=el.querySelector('#choose-day'),plot=el.querySelector('svg');
    const select=i=>{
      const d=history[i],xx=x(d.tick);
      cursor.innerHTML='<path d="M'+xx+' 11V152" stroke="#714833" stroke-dasharray="5 3" stroke-width="1.5"/>'+
        lines.map(([,color,get])=>'<circle r="5.5" cx="'+xx+'" cy="'+y(get(d))+'" fill="'+color+'" stroke="#fff8dd" stroke-width="2"/>').join('');
      const when=d.tick%STEPS===0?d.tick/STEPS+'日目の終わり':stamp(d.tick);
      slide.value=i;slide.setAttribute('aria-valuetext',when);
      readout.innerHTML='<strong>'+when+'</strong><span>'+icon(d.weather)+d.temp+'℃・'+UIKit.weather[d.weather]+'</span>'+
        '<div>'+lines.map(([name,color,get])=>'<span><i class="job-dot" style="background:'+color+'"></i>'+name+' <b>'+Number(get(d).toFixed(1))+'</b></span>').join('')+'</div>'+
        '<div class="day-summary">働きアリ '+d.workers+'匹　食料 '+(d.sugar+d.protein).toFixed(1)+'単位　'+d.rooms+'室'+
        (group===4?'　連絡路 '+d.joins+'本　加熱 '+['弱','中','強'][d.heating]:'')+'</div>';
    };
    slide.oninput=()=>select(+slide.value);
    const scrub=e=>{
      const r=plot.getBoundingClientRect();
      const t=start+(end-start)*clamp(((e.clientX-r.left)/r.width*600-42)/528,0,1);
      const i=history.reduce((best,d,j)=>Math.abs(d.tick-t)<Math.abs(history[best].tick-t)?j:best,0);
      if(+slide.value!==i)select(i);
    };
    plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);scrub(e);};
    plot.onpointermove=e=>{if(e.buttons===1)scrub(e);};
    select(chosen??history.length-1);
  }
  function history(s) {
    const symbols={queen:'queen',food:'berry',birth:'worker',death:'leaf',nest:'mascot',dig:'soil',warning:'honey',egg:'egg',weather:'environment'};
    return '<div class="graph-nav"><h3>巣の変化</h3><div class="choices">'+series.map((g,i)=>UIKit.choice('series',i,g.name,0)).join('')+'</div></div>'+
      '<div class="chart" id="plot"></div>'+
      '<div class="section-title event-title"><h3>できごと</h3><button id="export" class="border-btn">日々の記録をCSVで保存</button></div>'+
      '<ol class="timeline">'+s.events.map(e=>'<li><time>'+stamp(e.tick)+
        '</time>'+icon(symbols[e.kind]||'leaf')+'<span>'+e.text+'</span></li>').join('')+'</ol>'+
      para('新しい順に180件まで表示。CSVには開始時と各日の終わり、現在の巣の状態が入ります。');
  }
  function draw(el,i,s) {
    el.innerHTML=[summary,history,()=>NatureNotes.model(s),()=>NatureNotes.evidence()][i](s);
    if(i===3&&globalThis.DepthStudy)DepthStudy.bind(el);
    const section=el.querySelector('#depth-profile');
    if(section)section.ontoggle=()=>{
      const body=section.querySelector('div');
      if(section.open&&!body.hasChildNodes())body.innerHTML=profile(s.nest);
    };
    if(i!==1)return;
    const plot=el.querySelector('#plot');
    chart(plot,s,0);
    for(const button of el.querySelectorAll('[data-series]'))button.onclick=()=>{
      for(const b of el.querySelectorAll('[data-series]')) b.setAttribute('aria-pressed',String(b===button));
      chart(plot,s,+button.dataset.series,+el.querySelector('#choose-day').value);
    };
  }
  globalThis.Notebook={draw,individual};
})();
