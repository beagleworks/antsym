(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {iconHTML:icon,src,hydrate}=Icons;
  const {roles,activityNames,names}=Labels;
  const {FOOD,clamp,STEPS}=Eco;
  const pad=n=>String(n).padStart(2,'0');
  const clock=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const closeBtn=(id,label='閉じる')=>'<button class="close" id="'+id+'" aria-label="'+label+'">'+icon('close')+'</button>';
  const switchHTML=(id,label,on)=>'<button role="switch" class="switch" aria-checked="'+on+'" id="'+id+'"><span>'+label+'</span><b></b></button>';
  const int=v=>Math.max(0,Math.floor(v));
  const ageText=v=>v>=1?int(v)+'日':int(v*24)+'時間';
  const weather={sun:'晴れ',cloud:'くもり',rain:'雨'};
  function setIcon(id,name) {
    const el=$(id);
    if(el.dataset.icon!==name){
      el.dataset.icon=name;
      el.innerHTML=icon(name);
    }
  }
  function action(a,s) {
    if (a.socialUntil>s.tick) return activityNames[a.social];
    if(a.action==='home' && a.marking) return '匂いを残して帰る';
    return activityNames[a.action];
  }
  function where(a,s) {
    if(a.mode==='field') return '地表';
    if (a.mode==='burrow') return '掘削中の通路';
    if (a.edge>=0) return '通路';
    return names[s.nest.rooms[a.node].type];
  }
  function detailRow(key,value) {return '<div class="row"><span>'+key+'</span><strong>'+value+'</strong></div>';}
  function choice(label,key,text,current) {
    return '<button class="choice" data-'+label+'="'+key+'" aria-pressed="'+(key===current)+'">'+text+'</button>';
  }
  class Interface {
    constructor(app) {
      this.app=app;
      this.panel=$('tool-panel');
      this.dialog=$('dialog');
      this.current=null;
      this.hintTimer=null;
      hydrate();
      document.querySelector('link[rel=icon]').href=src('mascot');
      this.bind();
    }
    bind() {
      const a=this.app;
      if(globalThis.Sprites?.garden){
        const choices=[['arrow','矢印'],['real','リアル'],['pixel','ドット絵']];
        let figure=Sprites.garden==='pixel'?'pixel':'real';
        this.formOptions=()=>'<h3>個体の表示</h3><div class="choices" role="group" aria-label="個体の表示">'+
          choices.map(([id,label])=>'<button type="button" class="choice" data-look="'+id+'" aria-pressed="'+(Sprites.garden===id)+'">'+label+'</button>').join('')+
          '</div><p>2D版ではアリを横向きの絵で表します。B キーで矢印と切り替えます。</p>';
        this.changeStyle=style=>{
          style=style||(Sprites.garden==='arrow'?figure:'arrow');
          if(style!=='arrow')figure=style;
          Sprites.change(style);Icons.updateGarden();a.stamp=null;
          for(const b of this.dialog.querySelectorAll('[data-look]'))b.setAttribute('aria-pressed',String(style===b.dataset.look));
          if($('a-face'))delete $('a-face').dataset.phase;
          this.refresh(true);
        };
      }
      $('pause').onclick=()=>a.pause();
      $('fast').onclick=$('time').onclick=()=>this.openTime();
      for (const btn of document.querySelectorAll('[data-speed]')) btn.onclick=()=>{
        if (a.skip) a.stopSkip();
        a.setSpeed(+btn.dataset.speed);
      };
      for (const btn of document.querySelectorAll('[data-tool]')) btn.onclick=()=>this.chooseTool(btn.dataset.tool);
      $('notebook').onclick=() => this.book();
      $('population').onclick=() => this.book(0);
      $('settings').onclick=()=>this.settings();
      $('sound').onclick=async()=>{
        try{
          const on=await a.sound.toggle();
          if(!a.sound.ctx) {this.hint('音声に対応していないブラウザです');return;}
          setIcon('sound',on?'sound':'mute');
          $('sound').setAttribute('aria-pressed',String(on));
          const label=on?'音をオフにする':'音をオンにする';
          $('sound').setAttribute('aria-label',label); $('sound').dataset.tip=label;
          this.hint(on?'草むらの音をオンにしました':'音をオフにしました');
        }catch{this.hint('音声を再生できませんでした');}
      };
      $('minus').onclick=()=>a.camera.setZoom(a.camera.zoom/1.35);
      $('plus').onclick=()=>a.camera.setZoom(a.camera.zoom*1.35);
      $('scale').onclick=()=>{
        if(a.tracked){a.following=true;a.camera.center(a.tracked.x,a.antY(a.tracked));}
        else a.camera.center();
      };
      $('expand').onclick=async()=>{
        try{
          if(document.fullscreenElement) await document.exitFullscreen();
          else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else this.cinema();
        } catch {this.cinema();}
      };
      document.addEventListener('fullscreenchange',()=>{
        const label=document.fullscreenElement?'全画面を終了':'全画面表示';
        $('expand').setAttribute('aria-label',label); $('expand').dataset.tip=label;
      });
      $('restore-ui').onclick=()=>this.cinema();
      document.addEventListener('keydown',e=>this.keys(e));
      document.addEventListener('pointerdown',()=>this.tabFocus=false,true);
      this.dialog.addEventListener('close',()=>{
        if(!this.dialog.open) this.app.last=performance.now();
      });
      this.dialog.addEventListener('click',e=>{
        const r=this.dialog.getBoundingClientRect();
        if(e.target===this.dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) this.closeDialog();
      });
      document.addEventListener('click',e=>{
        if(e.target.closest('button') && !e.target.closest('#sound')) a.sound.click();
        $('tip').hidden=true;
      },true);
      for(const el of document.querySelectorAll('[data-tip]')) {
        el.addEventListener('pointerenter',e=>{
          if(e.pointerType==='touch') return;
          this.tipTimer=setTimeout(()=>{
            if(!el.matches(':hover')) return;
            const r=el.getBoundingClientRect(),tip=$('tip');
            tip.textContent=el.dataset.tip;tip.hidden=false;
            tip.style.left=clamp(r.left+r.width*.5-tip.offsetWidth*.5,6,innerWidth-tip.offsetWidth-6)+'px';
            tip.style.top=(r.top>innerHeight/2?r.top-tip.offsetHeight-8:r.bottom+9)+'px';
          },420);
        });
        el.addEventListener('pointerleave',()=>{clearTimeout(this.tipTimer);$('tip').hidden=true;});
      }
    }
    keys(e) {
      if(e.key==='Tab')this.tabFocus=true;
      if(this.dialog.open || e.metaKey || e.ctrlKey || e.altKey ||
          e.key!=='Escape' && ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
      const a=this.app, key=e.key.toLowerCase();
      if(globalThis.Sprites?.garden&&key==='b'){if(!e.repeat)this.changeStyle();return;}
      if (key===' ' && this.tabFocus && e.target.matches('button')) return;
      if(a.tool==='food' && key.startsWith('arrow')) {
        e.preventDefault();a.aimWithKeys(key,e.shiftKey);return;
      }
      if(key==='enter' && a.aim){
        e.preventDefault();a.act(a.aim.x,a.project(a.aim.z));return;
      }
      if(key===' '){e.preventDefault();if(!e.repeat)a.pause();}
      else if(key==='escape') {
        if(a.skip) a.stopSkip();
        else if($('hud').hidden) this.cinema();
        else if(this.current) this.clearPanels();
        else if(!$('inspector').hidden) a.stopTrack();
        else if(a.pheromone) this.chooseTool('trail');
        else a.camera.center();
      } else if(key==='h') this.cinema();
      else if(key==='p') this.chooseTool('trail');
      else if(key==='v') this.chooseTool('view');
      else if(key==='n') this.book();
      else if(key==='f') {
        this.chooseTool('food');
        this.panel.querySelector('[data-bait][aria-pressed=true]')?.focus({preventScroll:true});
      }
      else if(key==='e') this.chooseTool('environment');
      else if(key==='q' && a.model.queen.alive) a.select(a.model.queen);
      else if(key==='+' || key==='=') $('plus').click();
      else if(key==='-') $('minus').click();
      else if(key==='0') $('scale').click();
      else if(key==='1'||key==='2'||key==='3'||key==='4') {if(a.skip)a.stopSkip();a.setSpeed([1,5,30,120][+key-1]);}
      else if(key.startsWith('arrow')) {
        e.preventDefault();a.following=false;
        a.camera.pan(key==='arrowright'?-60:key==='arrowleft'?60:0,key==='arrowdown'?-60:key==='arrowup'?60:0);
      }
    }
    cinema() {
      if(this.app.skip) return;
      $('hud').hidden=!$('hud').hidden;
      $('restore-ui').hidden=!$('hud').hidden;
    }
    hint(msg,time=2450) {
      clearTimeout(this.hintTimer);
      const h=$('hint');
      h.textContent=msg;h.hidden=false;
      h.style.bottom=this.panel.hidden?'':'calc(var(--bottom) + var(--tray) + var(--aux-row, 0px) + 22px + '+this.panel.offsetHeight+'px)';
      this.hintTimer=setTimeout(()=>h.hidden=true,time);
    }
    clearPanels(){
      this.panel.hidden=true;this.panel.replaceChildren();
      this.current=null;
      this.app.clearAim();
      this.app.tool='inspect';this.app.ghost=null;
      $('hint').hidden=true;
      this.toolbar();
    }
    chooseTool(tool) {
      const a=this.app;
      if(a.skip) return;
      if(tool==='view') return a.switchView();
      if(tool==='trail') {
        a.pheromone=!a.pheromone;
        this.toolbar();
        return;
      }
      const same=this.current===tool;
      const stop=tool==='inspect'&&(a.tool==='food'||!$('inspector').hidden);
      this.clearPanels();
      a.stopTrack();
      if(same || stop) return;
      this.current=tool;
      this.panel.hidden=false;
      if(tool==='food') {a.tool='food';this.foodPanel();}
      if(tool==='inspect') this.inspectPanel();
      if(tool==='environment') this.environmentPanel();
      this.toolbar();
    }
    toolbar() {
      const a=this.app, active=this.current??a.tool;
      for (const el of document.querySelectorAll('[data-tool]')) {
        const name=el.dataset.tool;
        el.setAttribute('aria-pressed',String(name==='trail'?a.pheromone:name==='view'?a.above:active===name));
        if(name==='view') el.setAttribute('aria-label',a.above?'巣の断面に戻る':'地表を真上から見る');
      }
      setIcon('view-icon',a.above?'cutaway':'meadow');
      $('view-label').textContent=a.above?'巣に戻る':'地表を見る';
      const key=$('scent-key');
      key.hidden=!a.pheromone || !!a.skip;
      if (a.pheromone && key.dataset.above!==String(a.above)) {
        key.dataset.above=String(a.above);
        key.innerHTML='<span><b></b>道しるべ</span>'+(a.above?'':'<span>'+icon('heart')+'口移し</span>')+'<span><i class="feelers"></i>触角の接触</span>'+closeBtn('scent-off','フェロモン表示を閉じる');
        $('scent-off').onclick=()=>this.chooseTool('trail');
      }
    }
    panelContent(title,body,cls='') {
      const p=this.panel;
      p.className='plate pop '+cls;
      p.innerHTML='<div class="section-title"><h2>'+title+'</h2>'+closeBtn('close-panel')+'</div>'+body;
      $('close-panel').onclick=()=>this.clearPanels();
    }
    foodPanel() {
      const a=this.app;
      const names={berry:'イチゴ',honey:'蜜',protein:'魚の身',rock:'小石',erase:'取り除く'};
      this.panelContent('地表に置く','<div class="choices foods">'+Object.keys(names).map(k=>
        choice('bait',k,icon(k)+names[k],a.foodType)).join('')+'</div><p id="food-help"></p>','food-panel');
      const update=()=>{
        for(const btn of this.panel.querySelectorAll('[data-bait]'))
          btn.setAttribute('aria-pressed',String(btn.dataset.bait===a.foodType));
        const desc={berry:'主に糖分',honey:'糖分',protein:'たんぱく質'};
        $('food-help').textContent=a.foodType==='erase'?'地表から取り除くエサか小石を選んでください':
          a.foodType==='rock'?'黄色い道に置いて、アリの回り道を観察します':desc[a.foodType]+'を補給。地表の黄色い道を選んで配置';
      };
      for(const btn of this.panel.querySelectorAll('[data-bait]')) btn.onclick=()=>{
        a.foodType=btn.dataset.bait;a.ghost=null;update();
        if(innerHeight<760 || a.above && innerWidth<721) {
          this.panel.hidden=true;
          this.hint(a.foodType==='erase'?'取り除くエサか小石を選んでください':'黄色い道を選んで'+names[a.foodType]+'を置いてください',3500);
        }
      };
      update();
    }
    inspectPanel() {
      const a=this.app, s=a.model;
      this.panelContent('アリを探す','<p>画面のアリを直接選んでも追跡できます。</p>'+
        '<div class="choices tracks">'+[['queen','女王',s.queen.alive],['forage','採餌',true],['nurse','育児',true],['dig','巣作り',true]].map(([k,label])=>{
          const on=k==='queen'?s.queen.alive:s.workers.some(x=>x.role===k);
          return '<button class="choice" data-track="'+k+'" '+(on?'':'disabled')+'>'+icon(({queen:'queen',forage:'berry',nurse:'brood',dig:'soil'})[k])+label+'</button>';
        }).join('')+'</div>'+
        (s.workers.length?'<div class="pick"><select id="pick-ant" aria-label="個体番号">'+s.workers.map(w=>'<option value="'+w.id+'">働きアリ #'+w.id+'　'+roles[w.role]+'</option>').join('')+'</select><button id="pick" class="small-btn">追跡する</button></div>':'<p>働きアリはまだいません。</p>')+
        '<button id="watch-start" class="text-link">女王1匹から観察する '+icon('arrow')+'</button>','track-panel');
      for(const btn of this.panel.querySelectorAll('[data-track]')) btn.onclick=()=>{
        const k=btn.dataset.track;
        const found=k==='queen'?s.queen:(k==='dig'&&s.nest.space===3&&s.workers.find(x=>x.action==='dig'))||
          (k==='dig'&&s.nest.space===3&&s.workers.find(x=>x.mode==='burrow'&&x.action==='front'))||
          s.workers.find(x=>x.role===k&&x.mode==='field')||s.workers.find(x=>x.role===k);
        if(found) a.select(found);
        else this.hint('いま、この役割のアリはいません');
      };
      if($('pick')) $('pick').onclick=()=>{
        const ant=s.workers.find(w=>w.id===+$('pick-ant').value);
        if(ant) a.select(ant);else this.hint('この個体の観察は終わりました');
      };
      $('watch-start').onclick=()=>this.newColony('founder');
    }
    environmentPanel() {
      const a=this.app,s=a.model,env=s.env;
      this.panelContent('環境を変える',
        '<div class="choices weather">'+Object.keys(weather).map(k=>choice('weather',k,icon(k)+weather[k],env.weather)).join('')+'</div>'+
        '<label for="temp" class="section-title">気温 <output id="temp-num">'+env.temp+'℃</output></label>'+
        '<input type="range" id="temp" min="17" max="27" step="0.5" value="'+env.temp+'">'+
        '<div class="range-points"><span>17℃</span><span>22℃</span><span>27℃</span></div>'+
        '<div class="soil-select"><span>土の種類</span><div class="choices">'+choice('soil','sand','砂質',env.soil)+choice('soil','clay','粘土質',env.soil)+'</div></div>'+
        switchHTML('renew','自然のエサを補充',env.renew)+
        '<p id="env-help" class="help"></p>','env-panel');
      const update=()=>{
        $('env-help').textContent=env.temp<=17?'この温度では幼虫が休眠します。':
          env.weather==='rain'?'雨で外出が減り、道しるべが早く薄れます。':
          !env.renew?'地表のエサは採り終えるとなくなります。':
          '卵から羽化までの目安は約'+Math.round(Eco.rates(env.temp).reduce((sum,r)=>sum+1/r,0))+'日です。';
      };
      for(const btn of this.panel.querySelectorAll('[data-weather],[data-soil]')) btn.onclick=()=>{
        const key=btn.dataset.soil?'soil':'weather';
        s.setEnv(key,btn.dataset[key]);
        for(const opt of this.panel.querySelectorAll('[data-'+key+']'))opt.setAttribute('aria-pressed',String(opt===btn));
        update();this.refresh(true);
      };
      $('temp').oninput=e=>{
        s.env.temp=+e.target.value;
        $('temp-num').textContent=env.temp+'℃';
        update();
      };
      $('temp').onchange=()=>s.note('weather','気温を'+env.temp+'℃に変更しました');
      $('renew').onclick=()=>{
        s.setEnv('renew',!env.renew);$('renew').setAttribute('aria-checked',String(env.renew));update();
      };
      update();
    }
    card(title,body,cls='') {
      const el=$('inspector');
      el.hidden=false;el.className='plate '+cls;
      el.innerHTML='<div class="section-title"><h2>'+title+'</h2>'+closeBtn('close-card','観察を終了')+'</div>'+body;
      $('close-card').onclick=()=>this.app.stopTrack();
      this.detail=null;
    }
    inspect(a) {
      const q=a.id===1;
      this.card(q?'女王アリ':'働きアリ #'+a.id,
        '<div class="portrait"><img alt="" id="a-face"><div><strong id="a-action"></strong><small id="a-at"></small></div></div>'+
        '<div id="a-data" class="rows"></div><div class="follow-buttons"><button id="focus" class="small-btn"></button><button id="next-ant" class="border-btn">次のアリ</button></div>',
        a.x>500?'on-left':'');
      $('close-card').insertAdjacentHTML('beforebegin','<button class="diary-open" id="diary" aria-label="このアリの記録を開く">'+icon('book')+'記録</button>');
      $('diary').onclick=()=>this.diary(a);
      $('focus').onclick=()=>this.app.focus();
      $('next-ant').onclick=()=>{
        const s=this.app.model,list=s.queen.alive?[s.queen,...s.workers]:s.workers;
        this.app.select(list[(list.indexOf(a)+1)%list.length]);
      };
      $('next-ant').disabled=!this.app.model.workers.length;
      this.updateCard();
    }
    foodDetail(f) {
      this.app.stopTrack();
      this.card(icon(f.type)+FOOD[f.type].name,'<div id="a-data" class="rows"></div><button class="border-btn wide" id="remove">ここから取り除く</button>',f.x>480?'on-left':'');
      this.detail={food:f};
      this.updateCard();
      $('remove').onclick=()=>{
        this.app.model.removeFood(f.id);this.app.stopTrack();this.hint('エサを取り除きました');
      };
    }
    rockDetail(r) {
      this.app.stopTrack();
      this.card(icon('rock')+'小石','<div id="a-data" class="rows"></div><button class="border-btn wide" id="remove-rock">小石を取り除く</button>',r.x>480?'on-left':'');
      this.detail={rock:r};this.updateCard();
      $('remove-rock').onclick=()=>{
        this.app.model.removeRock(r.id);this.app.stopTrack();this.hint('小石を取り除きました');
      };
    }
    roomDetail(r) {
      this.app.stopTrack();
      this.card(names[r.type],'<div id="a-data" class="rows"></div><button id="look-closer" class="border-btn wide">この場所を拡大</button>',r.x>480?'on-left':'');
      this.detail={room:r};this.updateCard();
      $('look-closer').onclick=()=>{this.app.camera.center(r.x,r.y,2.1);this.app.stopTrack();};
    }
    updateCard() {
      if($('inspector').hidden || !$('a-data')) return;
      const app=this.app, a=app.tracked, s=app.model, row=detailRow;
      let html='';
      if(a){
        const q=a===s.queen;
        const face=$('a-face'),phase=q?'queen':a.age<.72?'young':'ant';
        if(face.dataset.phase!==phase) {
          face.dataset.phase=phase;
          face.src=this.portrait?this.portrait(phase):Sprites[phase][0].toDataURL();
        }
        $('a-action').textContent=action(a,s);
        $('a-at').textContent=where(a,s)+'・'+(q?'女王':roles[a.role]);
        html=q?row('観察中の産卵',s.totals.laid+'個')+row('育っている子',s.brood.length+'匹')+
          row('巣口',s.nest.sealed?'閉鎖中':'開通')+(!s.founded?row('体内の蓄え',int(s.reserve/27*100)+'%'):''):
          row('羽化から',ageText(a.age))+row('運んでいるもの',a.load?FOOD[a.load.type].name:a.parcel?'幼虫':a.soil?'土':'なし')+
          row('記憶したエサ',a.memory?FOOD[a.memory.type].name:'なし')+
          row('<span class="wide-label">持ち帰り</span><span class="short-label">搬入</span> / 口移し',a.success+'回 / '+a.shared+'回');
        const focus=$('focus');
        focus.textContent=app.camera.zoom>1.1?'全体で追う':'近くで追う';
      } else if(this.detail?.room) {
        const r=this.detail.room;
        const brood=s.brood.filter(b=>b.node===r.id && !b.carrier);
        html=row('働きアリ',s.workers.filter(a=>a.node===r.id && a.edge===-1 && a.mode!=='field').length+'匹')+
          row('卵・幼虫・蛹',brood.map(b=>b.id).length+'匹')+
          row('通じる道',s.nest.links[r.id].length+'本');
        if(r.type==='food')html+='<p>ここへ運んだエサは巣全体で分け合います。</p>';
      } else if(this.detail?.rock) {
        html='<p>アリは小石の縁を回り込みます。「フェロモン」を表示すると、迂回した道に残る匂いを観察できます。</p>';
      } else if(this.detail?.food) {
        const f=this.detail.food;
        if(!s.food.includes(f)) {app.stopTrack();return;}
        html=row('主な栄養',f.type==='protein'?'たんぱく質':'糖分')+
          row('残量',Math.ceil(f.amount)+'回分')+row('状態',f.amount<=0?'採り終わり':f.discovered?'発見済み':'未発見')+
          row('自然の補充',f.natural&&s.env.renew?'あり':'なし');
      }
      if(this.coordinates)html+=this.coordinates(a,this.detail);
      if ($('a-data').innerHTML!==html) $('a-data').innerHTML=html;
      if(this.positionCard)return this.positionCard(a,this.detail);
      const pt=a?app.view.positions.get(a.id)||{x:a.x,y:app.antY(a)}:
        this.detail?.room||this.detail?.food||this.detail?.rock;
      if(pt) {
        const card=$('inspector'), cam=app.camera;
        const x=pt.x*cam.sx+cam.left,y=(pt.y??app.project(pt.z))*cam.sy+cam.top;
        if(cam.stacked.matches) {
          const top=card.classList.contains('up-card');
          const tight=innerHeight<660;
          card.classList.toggle('up-card',y>innerHeight*(top?(tight?.50:.46):(tight?.535:.56)));
        } else {
          const margin=innerWidth<780?.045:.08;
          card.classList.toggle('on-left',x>innerWidth*(.5+(card.classList.contains('on-left')?-margin:margin)));
        }
      }
    }
    refresh(force=false) {
      const a=this.app,s=a.model;
      const fields={day:s.day+'日目',clock:clock(s.minute),workers:s.workers.length,young:s.brood.length,supply:int(s.sugar+s.protein)};
      for(const [id,val] of Object.entries(fields)) if($(id).textContent!==String(val)) $(id).textContent=val;
      setIcon('day-icon',s.env.weather==='sun' && (s.minute<360||s.minute>1110)?'moon':s.env.weather);
      const warn=s.hunger>1.2 && s.founded;
      $('population').classList.toggle('hungry',warn);
      $('population').dataset.tip='働きアリ '+fields.workers+'匹 ・ 卵・幼虫・蛹 '+fields.young+' ・ 食料 '+fields.supply+'単位';
      if(force) {
        setIcon('pause',a.paused?'play':'pause');
        $('pause').setAttribute('aria-pressed',String(a.paused));
        $('pause').setAttribute('aria-label',a.paused?'再生':'一時停止');
        $('pause').dataset.tip=(a.paused?'再生':'一時停止')+'（Space）';
        for (const btn of document.querySelectorAll('[data-speed]')) btn.setAttribute('aria-pressed',String(+btn.dataset.speed===a.speed));
        $('fast').setAttribute('aria-pressed',String(a.speed===120));
        $('fast').dataset.tip=a.speed===120?'120倍で観察中':'時間を進める';
        this.toolbar();
      }
      this.updateCard();
    }
    fastProgress() {
      const a=this.app,run=a.skip,bar=$('top-notice');
      if(!run) {bar.hidden=true;bar.replaceChildren();return;}
      if(bar.hidden) {
        $('scent-key').hidden=true;
        bar.hidden=false;
        bar.innerHTML='<span id="fast-label"></span><progress id="progress"></progress><button id="stop-fast">止める</button>';
        $('stop-fast').onclick=()=>a.stopSkip();
      }
      $('progress').value=(a.model.tick-run.from)/(run.to-run.from);
      $('fast-label').textContent=run.untilSite?'次の掘削まで':run.untilBirth?'次の羽化まで':((a.model.tick-run.from)/STEPS).toFixed(1)+' / '+Math.round((run.to-run.from)/STEPS)+'日';
    }
  }
  globalThis.Interface=Interface;
  globalThis.UIKit={$,icon,clock,pad,closeBtn,switchHTML,choice,detailRow,weather,action,where,ageText};
})();
