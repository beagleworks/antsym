(() => {
  'use strict';
  const {$,icon,closeBtn,switchHTML,choice,clock}=UIKit;
  const edition=document.documentElement.dataset.edition||'aribiyori';
  const BACKUP=edition+(edition==='arinoniwa'?'.backup.v2':'.backup.v1');
  const saveInfo=a=>a.saveFailed?'自動保存ができません。空き容量とブラウザの設定をご確認ください。':'閉じている間は時間が止まります。保存データはこの端末だけに残ります。';
  function backup(app){
    if(app.readSlot)return app.readSlot(BACKUP);
    try{return JSON.parse(localStorage.getItem(BACKUP));}catch{return null;}
  }
  function storeBackup(app) {
    if(app.writeSlot)return app.writeSlot(BACKUP);
    try{localStorage.setItem(BACKUP,JSON.stringify(app.model.serialize()));return true;}catch{return false;}
  }
  function exportCSV(s) {
    const keys=['tick','workers','queen','eggs','larvae','pupae','forage','nurse','dig','idle','sugar','protein','rooms','loads','born','died','sharing','dug','temp','weather','soil','renew'];
    const header=['経過日数','働きアリ','女王','卵','幼虫','蛹','採餌','育児','巣作り','内勤・休息','糖分','たんぱく質','部屋','持ち帰り','羽化','死亡','口移し','土の搬出','気温(℃)','天気','土質','自然補充'];
    if(s.nest.space===3){
      keys.push('depth','span','joins','excavated','capacity','heating','rich');
      header.push('最大深さ(模型cm)','前後の幅(模型cm)','新しい連絡路','掘削量(模型体積)','収容力の指標','地表加熱(弱0 中1 強2)','補充時に満量まで回復');
    }
    const states=s.observations();
    const rows=states.map(snap=>keys.map(k=>k==='tick'?((snap.tick-Eco.STEPS/3)/Eco.STEPS).toFixed(4):snap[k]).join(','));
    const file=new Blob(['\uFEFF'+header.join(',')+'\r\n'+rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(file),link=document.createElement('a');
    link.href=url;link.download=(edition==='arinoniwa'?'蟻の庭_':'アリ日和_')+s.day+'日目_巣'+NestPlans.number(s.nest.layout)+'_'+s.initialSeed+'.csv';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  Object.assign(globalThis.Interface.prototype,{
    open(title,illustration,content,kind='') {
      if(this.app.skip) return false;
      this.clearPanels();
      $('tip').hidden=true;
      const dialog=this.dialog;
      dialog.className='plate '+kind;
      dialog.innerHTML='<div class="dialog-body"><div class="dialog-inner"><div class="dialog-title"><h2 id="dialog-title">'+
        icon(illustration)+title+'</h2>'+closeBtn('close-modal')+'</div>'+content+'</div></div>';
      $('close-modal').onclick=()=>this.closeDialog();
      if(!dialog.open) dialog.showModal();
      $('close-modal').focus({preventScroll:true});
      return true;
    },
    closeDialog(){
      if(this.dialog.open) this.dialog.close();
      this.app.last=performance.now();
    },
    openTime(){
      const a=this.app,s=a.model;
      const isFirst=!s.founded;
      if(!this.open('時間を進める','clock',
        '<h3>'+s.day+'日目　'+clock(s.minute)+'　'+s.env.temp+'℃</h3>'+
        '<p>日数を選ぶと、その間の行動も計算してから一時停止します。途中で止めることもできます。</p>'+
        '<div class="choices jump" style="margin-top:16px">'+[1,7,30].map(d=>'<button class="choice" data-jump="'+d+'">'+d+'日進める</button>').join('')+'</div>'+
        '<button class="primary wide" id="hatch" '+(!s.queen.alive && !s.brood.length?'disabled':'')+'>'+
        icon('brood')+(isFirst?'最初の働きアリの羽化まで':'次の羽化まで')+'</button>'+
        '<p class="info">'+(isFirst?'女王は体内の蓄えで最初の働きアリを育てます。25℃なら卵から約41日が目安です。':'羽化は気温やエサ、育児の状況で遅れることがあります。')+' 羽化しなくても最長90日で止まります。</p>'+
        '<div class="hr"></div><h3>連続で早送り</h3><p>120倍では約6秒で巣の1日が進みます。</p><button id="turbo" class="border-btn wide">120倍で観察する '+icon('skip')+'</button>','time-dialog'))return;
      for (const btn of this.dialog.querySelectorAll('[data-jump]')) btn.onclick=()=>a.jump(+btn.dataset.jump);
      $('hatch').onclick=()=>a.jump(90,true);
      $('turbo').onclick=()=>{this.closeDialog();a.setSpeed(120);};
    },
    settings(){
      const a=this.app,old=backup(a);
      if(!this.open('観察の設定','gear',
        (this.formOptions?.()||'')+
        switchHTML('daylight','昼の明るさで固定',a.prefs.daylight)+
        switchHTML('autosave','このブラウザに自動保存',a.prefs.autosave)+
        '<p id="save-info">'+saveInfo(a)+'</p>'+
        '<div class="hr"></div><div class="settings-shortcuts">'+
        '<button class="border-btn" id="hide-ui">'+icon('fit')+'景色だけ見る</button>'+
        '<button class="border-btn" id="howto">'+icon('book')+'操作ガイド</button></div>'+
        '<div class="hr"></div><h3>巣の記録<span class="nest-code">巣番号 '+NestPlans.number(a.model.nest.layout)+'</span></h3>'+
        '<div class="settings-shortcuts"><button class="border-btn" id="snapshot">今の巣を控える</button>'+
        '<button class="border-btn" id="restore" '+(old?'':'disabled')+'>控えに戻る</button></div>'+
        '<p style="margin-top:10px" id="slot">'+(old?'控えは'+(1+Math.floor(old.tick/Eco.STEPS))+'日目、働きアリ'+old.workers.length+'匹の巣です。':'今の巣を1つだけ別に控えておくことができます。')+'</p>'+
        '<button class="primary wide" id="restart">新しい巣を始める</button>'+
        (a.previousColony?'<button class="border-btn wide" id="previous-nest">直前の巣と入れ替える　巣番号 '+NestPlans.number(a.previousColony.nest.layout)+'</button>':''))) return;
      for(const btn of this.dialog.querySelectorAll('[data-look]'))btn.onclick=()=>this.changeStyle(btn.dataset.look);
      for(const k of ['daylight','autosave']) $(k).onclick=()=>{
        a.setPref(k,!a.prefs[k]);$(k).setAttribute('aria-checked',String(a.prefs[k]));
        if(a.model.nest.space===3)$('save-info').textContent=saveInfo(a);
      };
      $('hide-ui').onclick=()=>{this.closeDialog();this.cinema();};
      $('howto').onclick=()=>this.howto();
      $('restart').onclick=()=>this.newColony('garden');
      if($('previous-nest'))$('previous-nest').onclick=()=>{
        const previous=a.previousColony;
        a.previousColony=a.model;
        a.replace(previous);
        if(!a.paused)a.pause();
        this.hint('直前の巣に戻りました');
      };
      $('snapshot').onclick=()=>{
        if(old) this.confirmSlot();
        else if(storeBackup(a)) {this.settings();$('slot').textContent='今の巣を控えました。';}
        else $('slot').textContent='このブラウザの保存領域を使えません。';
      };
      $('restore').onclick=()=>{
        if(!old) return;
        this.open('控えに戻る','clock','<p>今の巣と控えを入れ替えます。現在の状態は新しい控えとして残ります。</p>'+
          '<div class="dialog-actions"><button class="flat-btn" id="back">戻る</button><button class="primary" id="swap">入れ替える</button></div>');
        $('back').onclick=()=>this.settings();
        $('swap').onclick=()=>{
          const model=Colony.load(old);
          if(!storeBackup(a)){this.closeDialog();this.hint('控えを保存できませんでした');return;}
          a.replace(model);a.pause();this.hint('控えていた巣に戻りました');
        };
      };
    },
    confirmSlot() {
      this.open('控えを更新する','clock','<p>前に控えた巣を、今の観察状態で上書きします。</p>'+
        '<div class="dialog-actions"><button class="flat-btn" id="back">戻る</button><button class="primary" id="overwrite">更新する</button></div>');
      $('back').onclick=()=>this.settings();
      $('overwrite').onclick=()=>{
        const success=storeBackup(this.app);
        this.settings();$('slot').textContent=success?'控えを更新しました。':'このブラウザの保存領域を使えません。';
      };
    },
    newColony(start='garden',layout) {
      const a=this.app, old=backup(a);
      if (!this.open('新しい巣を始める','leaf',
        '<div class="plan-grid"><div class="picker" role="group" aria-label="巣の種類">'+
        choice('start','garden',icon(edition==='arinoniwa'?'colony':'worker')+'<span>にぎやかな巣<small>女王と働きアリ48匹。餌を探し、仲間に道を伝えます。</small></span>',start)+
        (edition==='arinoniwa'?choice('start','young',icon('soil')+'<span>ひと部屋の巣<small>女王と働きアリ16匹。最初の枝を掘るところから。</small></span>',start):'')+
        choice('start','founder',icon(edition==='arinoniwa'?'founding':'queen')+'<span>女王1匹から<small>巣口を閉じた小さな部屋で、最初の子を育てます。</small></span>',start)+'</div>'+
        NestPicker.controls()+'</div><div class="plan-options">'+
        '<label class="section-title">初期気温 <select id="initial-temp" aria-label="初期気温">'+
        Array.from({length:21},(_,i)=>17+i*.5).map(t=>'<option value="'+t+'" '+(t===25?'selected':'')+'>'+t+'℃</option>').join('')+'</select></label>'+
        switchHTML('reroll','個体差を変えて始める',false)+'</div>'+
        '<p class="info caution">'+(old?'保存済みの控えは残ります。':'保存できる場合は、今の巣を控えに残します。')+
        'このページを開いている間は「設定」から直前の巣に戻れます。</p>'+
        '<div class="dialog-actions"><button class="flat-btn" id="cancel">やめる</button><button class="primary" id="create">観察を始める</button></div>','new-colony'))return;
      const plan=NestPicker.bind(a.model,start,layout);
      let reroll=false;
      $('reroll').onclick=()=>{reroll=!reroll;$('reroll').setAttribute('aria-checked',String(reroll));};
      for(const btn of this.dialog.querySelectorAll('[data-start]')) btn.onclick=()=>{
        start=btn.dataset.start;
        for(const el of this.dialog.querySelectorAll('[data-start]')) el.setAttribute('aria-pressed',String(btn===el));
        plan.change(start);
      };
      $('cancel').onclick=()=>this.closeDialog();
      $('create').onclick=()=>{
        if(!old) storeBackup(a);
        // Keep one reversible change in this tab, even if a manual backup
        // already occupies the slot or browser storage is unavailable.
        a.previousColony=a.model;
        const temp=+$('initial-temp').value;
        a.reset(start,reroll?Math.floor(Math.random()*4294967296):a.model.initialSeed,temp,plan.id);
        if(start==='garden')this.hint('巣番号 '+plan.id+'　　新しい巣で観察を始めました',3200);
        if(start==='founder') this.hint('巣口は閉じています。時計から最初の羽化まで進められます',5600);
        if(start==='young') this.hint('「掘削点へ」で最初の枝を追えます。早送りで部屋が広がる様子も観察できます',6000);
      };
    },
    howto() {
      this.open('操作ガイド','inspect',
        '<div class="guide"><h3>気になる1匹を追う</h3><p>アリを選ぶと足跡が残ります。小さくて選びにくいときは「観察」から役割または番号で選べます。巣の部屋やエサにも触れてみてください。</p>'+
        '<h3>地表を歩く列を見る</h3><p>「地表を見る」で真上から眺められます。「エサを置く」で種類を選び、黄色い道に置きます。途中に小石を置くと、列はどう変わるでしょうか。</p>'+
        '<p>「フェロモン」をオンにすると、匂いの道や触角の接触、巣内で蜜を分ける様子が見えます。表示を消しても行動は変わりません。</p>'+
        '<h3>季節の長さを眺める</h3><p>上の時計で次の羽化や数日先まで進めます。「1x」でも観察用の縮尺です。現実の1秒で巣の時計は2分進みます。</p>'+
        '<h3>画面を動かす</h3><p>拡大はホイールかピンチ、移動はドラッグ。右下の倍率を選ぶと元の表示に戻ります。</p>'+
        '<p>キーボードで置くときはFを押し、TabとEnterで種類を選びます。矢印で場所を動かし、Enterで置きます。Shiftを押しながら矢印で微調整できます。</p>'+
        '<p class="info">Space　再生と一時停止<br>1〜4　時間の速さ　　Q　女王を追跡<br>F　エサ　 P　匂い　 E　環境　 N　ノート<br>V　地表と断面　 H　景色だけ　 Esc　閉じる</p></div>'+
        '<button class="primary wide" id="from-guide">女王1匹から始める</button>');
      $('from-guide').onclick=()=>this.newColony('founder');
    },
    diary(a) {
      const s=this.app.model,queen=a===s.queen;
      if(!this.open(queen?'女王アリの記録':'働きアリ #'+a.id+' の記録',queen?'queen':'worker',
        Notebook.individual(s,a),'individual')) return;
      for(const link of this.dialog.querySelectorAll('[data-peer]')) link.onclick=()=>{
        const other=s.workers.find(b=>b.id===+link.dataset.peer);
        if(other) {
          this.closeDialog();this.app.select(other);
          if(!this.positionCard)this.app.camera.center(other.x,this.app.antY(other),this.app.camera.zoom);
        }
      };
      $('resume-ant').onclick=()=>this.closeDialog();
    },
    book(tab=0) {
      const s=this.app.model;
      if(!this.open('観察ノート','book','<nav class="tabs" aria-label="ノートのページ">'+
        ['巣のいま','観察記録','生態とモデル','データと文献'].map((t,i)=>'<button data-tab="'+i+'">'+t+'</button>').join('')+
        '</nav><article id="page"></article>','notebook')) return;
      const render=i=>{
        for(const btn of this.dialog.querySelectorAll('[data-tab]')) {
          btn.setAttribute('aria-pressed',String(+btn.dataset.tab===i));
          btn.onclick=()=>render(+btn.dataset.tab);
        }
        const page=$('page');
        Notebook.draw(page,i,s);
        page.scrollTop=0;
        if($('export')) $('export').onclick=()=>exportCSV(s);
        if($('begin')) $('begin').onclick=()=>this.newColony('founder');
        for(const b of page.querySelectorAll('[data-plan]'))b.onclick=()=>this.newColony('garden',+b.dataset.plan);
        if($('tips')) $('tips').onclick=()=>this.howto();
        if($('toSources')) $('toSources').onclick=()=>render(3);
        if($('toRecords')) $('toRecords').onclick=()=>render(1);
      };
      render(tab);
    }
  });
})();
