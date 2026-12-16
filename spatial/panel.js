import {source,svg,seal} from './icons.js';
import {X,Y,V} from './kit.js';
import {roomPoint} from './controls.js';
import {groundAt} from './topography.js';

const {$,choice,closeBtn,detailRow}=UIKit;
const {UNIT}=Architecture;
const appearanceHelp='B キーで矢印と、最後に選んだアリの姿を切り替えます。';
const spatialLabel=z=>Math.abs(z)<.5?'中央':(z>0?'手前 ':'奥 ')+(Math.abs(z)/UNIT).toFixed(1)+'cm';
const depthLabel=y=>(Math.max(0,y-148)/UNIT).toFixed(1)+'cm';
export class Board extends globalThis.Interface {
  bind(){
    super.bind();
    const a=this.app;
    this.renderStyle();
    $('form').onclick=()=>this.changeStyle();
    $('look-arrow').onclick=()=>this.changeStyle('arrow');
    $('look-body').onclick=()=>this.changeStyle(a.prefs.figure);
    $('dig-view').onclick=()=>this.visitSite();
    $('slice').oninput=()=>{a.siteFocus=-1;a.cut=+$('slice').value===86?180:+$('slice').value;a.dirty=true;this.sliceControls();};
    $('full-depth').onclick=()=>{a.cut=180;a.dirty=true;this.sliceControls();};
    $('rotate').onclick=()=>a.camera.spin();
    for(const b of document.querySelectorAll('[data-mode]')) b.onclick=()=>a.switchView(b.dataset.mode);
    // Chromium can suppress the synthetic click on the first short tap
    // after a touch fling. Accept a stationary, single-finger release on
    // the same control, and cancel that tap's compatibility click only.
    for(const id of ['views','toolbar','section-tools','appearance']){
      const nav=$(id);
      let tap;
      nav.addEventListener('touchstart',e=>{
        const button=e.target.closest('button');
        tap=e.touches.length===1&&button?{button,p:e.touches[0]}:null;
      },{passive:true});
      nav.addEventListener('touchcancel',()=>tap=null,{passive:true});
      nav.addEventListener('touchend',e=>{
        const t=tap;tap=null;
        if(!t||e.touches.length||!e.cancelable||t.button.disabled)return;
        const p=e.changedTouches[0];
        if(Math.hypot(p.clientX-t.p.clientX,p.clientY-t.p.clientY)>10)return;
        if(document.elementFromPoint(p.clientX,p.clientY)?.closest('button')!==t.button)return;
        e.preventDefault();t.button.click();
      },{passive:false});
    }
    $('scale').onclick=()=>{a.camera.center();this.refresh(true);};
  }
  keys(e) {
    if(this.app.replay?.active&&!e.ctrlKey&&!e.altKey&&!e.metaKey)return this.app.replay.key(e);
    if(this.dialog.open||e.ctrlKey||e.metaKey||e.altKey||
      (e.key!=='Escape'&&e.target.matches('input,select,textarea')))return;
    const k=e.key.toLowerCase(),a=this.app;
    if(k==='b'){if(!e.repeat)this.changeStyle();return;}
    if(k==='t'&&a.track){if(!e.repeat)a.replay.open(true);return;}
    if(k==='d'){if(!e.repeat&&!a.skip)this.visitSite();return;}
    if(k==='x'){a.switchView(a.mode==='xray'?'nest':'xray');return;}
    if(k==='r'){a.camera.spin();return;}
    if(k==='enter'&&a.aim){e.preventDefault();a.act();return;}
    if(k.startsWith('arrow')&&e.shiftKey&&a.tool!=='food'){
      e.preventDefault();
      a.camera.turn(k==='arrowright'?30:k==='arrowleft'?-30:0,k==='arrowdown'?25:k==='arrowup'?-25:0);return;
    }
    super.keys(e);
  }
  formOptions(){
    return '<h3 id="look-title">個体の表示</h3><div class="form-options" role="group" aria-labelledby="look-title">'+
      [['arrow','矢印','paper'],['real','リアル','lens'],['pixel','ドット絵','worker']].map(([id,label,icon])=>
        '<button type="button" data-look="'+id+'" aria-pressed="'+(this.app.prefs.style===id)+'">'+
        svg(icon)+label+'</button>').join('')+'</div>'+
      '<p id="look-info" role="status">'+appearanceHelp+'</p>';
  }
  renderStyle(){
    const {style,figure}=this.app.prefs,paper=style==='arrow';
    const label=figure==='real'?'リアル':'ドット絵';
    document.documentElement.dataset.form=style;
    $('look-arrow').setAttribute('aria-pressed',String(paper));
    $('look-body').setAttribute('aria-pressed',String(!paper));
    $('look-arrow').dataset.tip='アリの姿を隠して矢印で表示　B';
    $('look-body').dataset.tip=figure==='real'?'実際のアリに近い姿で表示　B':'立体ドット絵で表示　B';
    $('body-name').textContent=label;
    $('look-body').firstElementChild.innerHTML=svg(figure==='real'?'lens':'worker');
    const target=paper?label:'矢印';
    $('form').dataset.tip=target+'表示に切り替える　B';
    $('form').setAttribute('aria-label',target+'表示に切り替える');
    $('form-text').textContent=target;
    for(const b of document.querySelectorAll('[data-look]'))b.setAttribute('aria-pressed',String(style===b.dataset.look));
    const marker=paper?'paper':style==='real'?'natural':'worker';
    $('seal-sign').innerHTML=seal(marker);
    $('population').querySelector('[data-icon=worker]').innerHTML=svg(marker);
    document.querySelector('link[rel=icon]').href=source(marker);
    const face=$('a-face');
    if(face)face.src=this.portrait(face.dataset.phase);
  }
  changeStyle(next){
    const a=this.app;
    next=next||(a.prefs.style==='arrow'?a.prefs.figure:'arrow');
    if(next===a.prefs.style||!['real','arrow','pixel'].includes(next))return;
    const remembered=a.setAppearance(next);
    this.renderStyle();
    // A modal or paused clock must not leave the previous mesh on screen.
    a.draw(0);
    if(!remembered){
      const warning='表示を切り替えました。このブラウザでは選択を保存できません。';
      if(this.dialog.open&&$('look-info'))$('look-info').textContent=warning;
      else this.hint(warning,3600);
      return;
    }
    if(this.dialog.open&&$('look-info'))$('look-info').textContent=appearanceHelp;
    if(!this.dialog.open)this.hint({
      real:'リアル表示　　B キーで矢印に戻せます',
      arrow:'矢印表示　　先端が個体の向きです',
      pixel:'立体ドット絵　　水色は働きアリ、コーラル色は女王です'
    }[next],2100);
  }
  visitSite(){
    const a=this.app,s=a.model,n=s.nest;
    if(!n.active||!s.workers.length){
      const founder=!s.founded;
      if(!this.open('掘る様子を観察する','soil',
        '<p>'+(founder?'最初の働きアリが羽化すると、巣口をふさいだ土を掘り始めます。':'今は掘削が止まっています。アリや子が増えて巣が手狭になると、新しい穴を掘り始めます。')+'</p>'+
        '<button class="primary wide" id="jump-dig" '+(!s.alive?'disabled':'')+'>'+
        (founder?'最初の羽化まで進める':'次の掘削まで進める')+'</button>'+
        '<p class="info">ほかの個体の行動も計算しながら、最長'+(founder?'90':'30')+'日進めて止まります。</p>'))return;
      $('jump-dig').onclick=()=>{a.switchView('xray');a.jump(founder?90:30,founder,!founder);};
      return;
    }
    const next=n.sites[(n.sites.indexOf(a.siteFocus)+1)%n.sites.length];
    const p=n.face(n.edges[next]);
    if(a.mode!=='xray')a.switchView('xray');
    a.stopTrack(false);this.clearPanels();a.cut=180;
    a.camera.lookFace(n.edges[next],p);
    a.siteFocus=next;a.dirty=true;this.refresh(true);
  }
  sliceControls(){
    const a=this.app,n=a.model.nest,box=$('section-tools');
    box.hidden=a.mode!=='xray'||!!a.skip||!!a.replay?.active||!this.panel.hidden||!$('inspector').hidden;
    if(box.hidden)return;
    const full=a.cut>=86,v=full?'全層':spatialLabel(a.cut);
    $('slice-value').textContent=v;
    if(+$('slice').value!==(full?86:a.cut))$('slice').value=full?86:a.cut;
    $('slice').setAttribute('aria-valuetext',full?'全層を表示':v+'まで表示');
    const site=n.edges[a.siteFocus];
    $('dig-label').textContent=!n.active||!a.model.workers.length?'次の掘削':site?
      (n.sites.length>1?'別の掘削点へ':'全体へ'):'掘削点へ';
    $('dig-view').onclick=site&&n.sites.length===1?()=>{a.camera.center();this.sliceControls();}:()=>this.visitSite();
  }
  refresh(force=false){
    super.refresh(force);this.sliceControls();
  }
  coordinates(a,detail){
    const target=a||detail?.room;
    if(!target)return '';
    const pos=a?.mode==='field'?'地表':depthLabel(target.y);
    return detailRow('深さ',pos)+detailRow('奥行き',spatialLabel(target.z));
  }
  environmentPanel(){
    super.environmentPanel();
    const a=this.app,s=a.model;
    $('renew').insertAdjacentHTML('beforebegin','<div class="soil-select heating"><span>地表の加熱</span><div class="choices">'+
      ['弱','中','強'].map((v,i)=>choice('heating',i,v,s.env.heating)).join('')+'</div></div>');
    const state=!s.env.renew?'off':s.env.rich?'rich':'standard';
    const feeds={off:'なし',standard:'標準',rich:'豊富'};
    $('renew').outerHTML='<div class="soil-select supply"><span>餌の補充</span><div class="choices">'+
      Object.keys(feeds).map(k=>choice('supply',k,feeds[k],state)).join('')+'</div></div>';
    for(const b of this.panel.querySelectorAll('[data-supply]'))b.onclick=()=>{
      const key=b.dataset.supply;
      s.setEnv('supply',key);
      for(const el of b.parentElement.children)el.setAttribute('aria-pressed',String(b===el));
      $('env-help').textContent=!s.food.some(f=>f.natural)?'補充の対象となる最初の餌が残っていません。':
        {off:'採り終えた餌は補充されません。',standard:'最初の餌が少しずつ回復します。',rich:'最初の餌が30分ごとに満量まで戻ります。置いた餌は対象外です。'}[key];
      this.refresh(true);
    };
    for(const b of this.panel.querySelectorAll('[data-heating]'))b.onclick=()=>{
      s.setEnv('heating',+b.dataset.heating);
      for(const el of b.parentElement.children)el.setAttribute('aria-pressed',String(b===el));
      $('env-help').textContent='加熱を強くすると、次の掘削で深い方向を選びやすくなります。';
      this.refresh(true);
    };
  }
  inspectPanel(){
    super.inspectPanel();
    $('watch-start').insertAdjacentHTML('beforebegin','<button id="visit-face" class="border-btn wide">'+svg('xray')+'掘削を透視で見る</button>'+
      '<button id="watch-small" class="text-link">ひと部屋の巣から観察する '+svg('arrow')+'</button>');
    $('visit-face').onclick=()=>this.visitSite();
    $('watch-small').onclick=()=>this.newColony('young');
  }
  inspect(a){
    super.inspect(a);
    $('next-ant').insertAdjacentHTML('beforebegin','<button class="border-btn" id="trace-view" aria-label="この個体の軌跡を立体で見る">軌跡</button>');
    $('trace-view').onclick=()=>this.app.replay.open(true);
  }
  diary(a){
    super.diary(a);
    if(!$('resume-ant'))return;
    const trace=this.app.trace;
    $('resume-ant').insertAdjacentHTML('beforebegin','<button class="border-btn wide" id="trace-replay">'+svg('xray')+
      '立体の軌跡を見返す</button><button class="border-btn wide" id="trace-csv">'+svg('pin')+
      '追跡中の3D座標を保存（CSV）</button><p class="info">追跡を始めてからの直近'+trace.length.toLocaleString('ja-JP')+'点。巣口を基準に右、下、手前が正です。表示用の補正は含みません。</p>');
    $('trace-replay').onclick=()=>{this.closeDialog();this.app.replay.open(true);};
    $('trace-csv').onclick=()=>{
      const rows=trace.map(r=>[r.tick,((r.tick-Eco.STEPS/3)/Eco.STEPS).toFixed(6),a.id,
        (r.x-Eco.HOLE).toFixed(4),(r.y-Terrain.surfaceY(Eco.HOLE,0)).toFixed(4),r.z.toFixed(4),r.d.toFixed(4),r.where,r.action].join(','));
      const file=new Blob(['\uFEFFステップ,経過日数,個体番号,X右(模型単位),Y下(模型単位),Z手前(模型単位),累積歩行距離(模型単位),場所,行動\r\n'+rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
      const link=document.createElement('a');link.href=URL.createObjectURL(file);
      link.download='蟻の庭_軌跡_'+a.id+'.csv';document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),2500);
    };
  }
  portrait(phase){
    if(this.app.prefs.style==='real')return source('natural');
    const mark=this.app.prefs.style==='arrow'?'paper':'worker';
    return source(mark,phase==='queen'?'coral':phase==='young'?'mint':'skyblue');
  }
  positionCard(a,detail){
    const card=$('inspector'),app=this.app;
    if(a&&$('focus'))$('focus').textContent=app.following&&app.camera.zoom>=1.36?'全体で追う':'近くで追う';
    let p;
    if(a)p=app.view.positions.get(a.id)?.center;
    else if(detail?.room)p=roomPoint(detail.room);
    else if(detail){
      const f=detail.food||detail.rock;
      if(f)p=groundAt(X(f.x),f.z);
    }
    if(!p)return;
    const pt=app.camera.project(p);
    card.classList.toggle('on-left',pt.x>innerWidth*(card.classList.contains('on-left')?.47:.55));
    card.classList.toggle('up-card',pt.y>innerHeight*(card.classList.contains('up-card')?.56:.61));
  }
  roomDetail(r){
    super.roomDetail(r);
    $('look-closer').onclick=()=>{this.app.stopTrack();this.app.camera.lookRoom(r);};
  }
  chooseTool(tool){
    const a=this.app;
    if(a.skip)return;
    if(tool==='trail'){
      a.pheromone=!a.pheromone;a.dirty=true;this.toolbar();
      if(a.pheromone&&!a.model.trail.active)this.hint('採餌したアリが通った場所に、匂いの道が現れます',3600);
      return;
    }
    if(tool==='view')return a.switchView();
    if(tool==='food' && this.current!=='food'){
      a.stopTrack();
      a.switchView('surface',false);
    }
    super.chooseTool(tool);
  }
  toolbar(){
    const a=this.app;
    for(const b of document.querySelectorAll('[data-tool]')){
      const k=b.dataset.tool;
      b.setAttribute('aria-pressed',String(k==='trail'?a.pheromone:k===(this.current??a.tool)));
    }
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===a.mode));
    const key=$('scent-key');
    key.hidden=!a.pheromone||!!a.skip;
    if(a.pheromone&&key.dataset.scenery!==a.mode){
      key.dataset.scenery=a.mode;
      key.innerHTML='<span><b></b>フェロモン</span><span><i></i>触角の接触</span>'+
        (a.above?'':'<span><i class="shared"></i>口移し</span>')+closeBtn('scent-off','フェロモンを非表示');
      $('scent-off').onclick=()=>this.chooseTool('trail');
    }
  }
  hint(msg,ms=2700){
    clearTimeout(this.hintTimer);
    const h=$('hint');
    h.textContent=msg;h.hidden=false;
    h.style.setProperty('--raise',(this.panel.hidden?0:this.panel.offsetHeight+14)+'px');
    this.hintTimer=setTimeout(()=>h.hidden=true,ms);
  }
  foodPanel(){
    const a=this.app;
    const types={berry:'イチゴ',honey:'蜜',protein:'魚の身',rock:'小石',erase:'取り除く'};
    const desc={berry:'主に糖分',honey:'糖分',protein:'たんぱく質'};
    this.panelContent('地表に置く','<div class="choices foods">'+Object.entries(types).map(([k,label])=>
      choice('bait',k,svg(k)+label,a.foodType)).join('')+'</div><p id="food-help"></p>','food-panel');
    const update=()=>{
      for(const b of this.panel.querySelectorAll('[data-bait]'))b.setAttribute('aria-pressed',String(b.dataset.bait===a.foodType));
      $('food-help').textContent=a.foodType==='erase'?'取り除く餌か小石を選んでください。':
        a.foodType==='rock'?'道の上に置くと、アリが迂回する様子を観察できます。':
        desc[a.foodType]+'を補給します。地表の開けた土の上を選んでください。';
    };
    for(const b of this.panel.querySelectorAll('[data-bait]'))b.onclick=()=>{
      a.foodType=b.dataset.bait;a.clearAim();a.dirty=true;update();
      if(innerHeight<795||innerWidth<760){
        this.panel.hidden=true;
        this.hint(a.foodType==='erase'?'取り除く餌か小石を選んでください':'地表の土の上を選んで'+types[a.foodType]+'を置いてください',3600);
      }
    };
    update();
  }
  howto(){
    this.open('操作ガイド','inspect',
      '<div class="guide"><h3>巣を回してみる</h3><p>ドラッグで回転、ホイールやピンチで拡大と縮小ができます。場所をずらすには、右ドラッグ、Shiftを押しながらのドラッグ、または2本指で移動。倍率の数字を押すと視点が戻ります。</p>'+
      '<h3>断面・地表・透視</h3><p>「断面」で働きアリと女王のいる部屋を、「地表」で採餌の道を観察できます。「透視」では土と草木を隠し、通路を立体で表示します。どの視点も同じ時刻の同じ巣です。</p>'+
      '<h3>通路が生まれるところ</h3><p>「透視」で「掘削点へ」を押すと、作業中の壁に金色の輪が付きます。別の作業場所に移ることもできます。作業が止まっていれば「次の掘削」で早送りします。働きアリの最初の一歩から見るには「ひと部屋の巣」を選び、5倍で観察してみましょう。</p>'+
      '<p>「奥行き」を左に動かすと、手前の層が隠れます。金色の縁は切断面です。「全層」または右端の戻すボタンで全体が見えます。位置は回転前の巣を基準にした模型のcmです。</p>'+
      '<p>「履歴」で、作業した順に巣の形を見返せます。時間を止めたまま、スライダーや左右の矢印で前後に移動できます。「今の巣へ」かEscで元の観察に戻ります。</p>'+
      '<h3>矢印とリアル表示</h3><p>右上の「リアル」を選ぶと、脚や触角のある立体のアリが現れます。「矢印」で姿を隠せます。小さい画面ではボタンに次の表示が出ます。B キーでも切り替えられます。個体の選択や追跡はそのままです。</p><p>矢印の先が個体の向きで、後ろの小さな四角が荷物です。女王はコーラル色です。リアル表示では蜜や果汁を運ぶ個体の腹部が膨らみ、土や固形の餌は口元に見えます。「設定」の「個体の表示」には立体ドット絵もあります。</p>'+
      '<h3>気になる1匹を追う</h3><p>アリを直接選ぶと、金色の輪と通った跡が現れます。「個体観察」からは役割や番号で探せます。「記録」で、接触した仲間や羽化からの行動を確認できます。追跡を始めてからの座標と歩いた距離は、記録の下にあるボタンからCSVで保存できます。</p>'+
      '<p>しばらく追ったら「軌跡」かTを押してみましょう。地表を歩いた部分が金、地下の通り道が青緑です。つまみを動かしてその時の行動を確認できます。「今の巣へ」かEscで同じ個体の追跡に戻ります。追跡を終えると軌跡も消えます。</p>'+
      '<h3>採餌と情報伝達</h3><p>「餌を置く」で種類を選び、土の上を選びます。小石を置いて、匂いの道が変わる様子も観察できます。「フェロモン」で青緑の道、触角の接触は赤、口移しは金の輪で見えます。</p>'+
      '<p>「環境」で餌の補充を「豊富」にすると、最初の餌が巣の時間で30分ごとに満量まで戻ります。地表から運ぶ仕事はアリたちが担います。取り除いた餌や新しく置いた餌は補充されません。</p>'+
      '<h3>時間と世代</h3><p>1倍で画面の1秒が巣の時計の2分です。時計から日数を指定したり、次に働きアリが羽化するまで進めたりできます。設定で自動保存や昼の明るさを選べます。</p>'+
      '<h3>キーボード</h3><p>Fで餌を開き、TabとEnterで種類を選んでから、矢印で場所を動かし、Enterで置きます。Shiftと矢印で微調整できます。</p>'+
      '<p class="info">Space　再生・一時停止　　1〜4　時間倍率<br>V　地表と断面　　X　透視　　R　自動回転<br>矢印　移動　　Shift＋矢印　回転　　0　視点を戻す<br>D　掘削点へ　　B　アリと矢印<br>Q　女王を追う　　P　匂い　　E　環境<br>N　ノート　　H　景色だけ　　Esc　閉じる</p></div>'+
      '<button class="primary wide" id="guide-young">ひと部屋の巣から観察する</button>'+
      '<button class="border-btn wide" id="from-guide">女王1匹から観察する</button>');
    $('guide-young').onclick=()=>this.newColony('young');
    $('from-guide').onclick=()=>this.newColony('founder');
  }
}
