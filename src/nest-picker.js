/* A model-only preview. No workers, warm-up ticks or persistent writes. */
(() => {
  'use strict';
  const {$}=UIKit;
  const {project,number,next}=NestPlans;
  const round=x=>Math.round(x*10)/10;
  function preview(n){
    const paths=[],rooms=[];
    let queen;
    for(const r of n.rooms){
      if(!r.id)continue;
      const [x,y]=project(r);
      if(r.id===n.queen)queen=[x,y];
      rooms.push('<ellipse cx="'+round(x)+'" cy="'+round(y)+'" rx="'+round(r.rx)+'" ry="'+round(r.ry)+'"/>');
    }
    for(const e of n.edges){
      if(e.progress<1)continue;
      const points=e.path.filter((p,i)=>i%2===0||i===e.path.length-1).map(p=>project(p).map(round).join(','));
      const curve='<polyline points="'+points.join(' ')+'"';
      // A dark edge separates routes which only cross in projection.
      paths.push({z:e.path[e.path.length>>1].z??0,svg:
        curve+' stroke="#442f23" stroke-width="'+round(2*e.width+4)+'"/>'+
        curve+' stroke-width="'+round(2*e.width)+'"/>'});
    }
    const [x,y]=queen.map(round),[u,v]=project(n.rooms[0]).map(round);
    // A sealed chamber has no completed shaft. Keep its entrance closed
    // and refrain from illustrating any future path through the ground.
    const open=n.sealed?'':'<circle cx="'+u+'" cy="'+v+'" r="8" fill="#fae9b1"/>';
    return '<svg viewBox="0 110 720 306" aria-hidden="true" focusable="false" width="720" height="306">'+
      '<defs><linearGradient id="wall" gradientTransform="rotate(90 .5 .5)">'+
      '<stop stop-color="#694935"/><stop offset="1" stop-color="#302828"/></linearGradient>'+
      '<linearGradient id="earth-light" x2="0" y2="1"><stop stop-color="#ffebbf"/><stop offset="1" stop-color="#d8a167"/></linearGradient></defs>'+
      '<path fill="url(#wall)" d="M0 146 Q90 138 200 150 T360 147 T590 145 T720 148 V416 H0Z"/>'+
      '<path fill="#c18451" opacity=".15" d="M0 201 Q80 241 160 225 T384 224 T623 217 L720 242 V170 Q570 155 470 180 T0 163Z"/>'+
      '<path fill="#2b2023" opacity=".29" d="M0 349 Q123 313 275 367 T543 359 T720 370 V416 H0Z"/>'+
      '<path stroke="#a0b670" stroke-width="5" fill="none" d="M0 145 Q90 137 200 149 T360 146 T590 144 T720 147"/>'+
      '<g stroke="#90ae67" stroke-linecap="round" stroke-width="5" fill="none">'+
      '<path d="M92 140l-14-12m15 12 4-17m10 20 8-11m93 14-7-10m63 15 2-9m277 3-11-13m12 12 10-22m3 20 8-7m87 12-4-9m6 9 9-8"/></g>'+
      '<g fill="none" stroke="#e3b57c" stroke-linejoin="round" stroke-linecap="round">'+paths.sort((a,b)=>a.z-b.z).map(p=>p.svg).join('')+'</g>'+
      '<g fill="url(#earth-light)">'+rooms.join('')+'</g>'+open+
      '<g transform="translate('+x+' '+y+')"><circle r="12.5" fill="#743429"/>'+
      '<path fill="#ffe9a5" d="M0-10 8 0 0 10-8 0Z"/></g></svg>';
  }
  const dice='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">'+
    '<rect x="2.8" y="2.8" width="18.4" height="18.4" rx="4.4" fill="none" stroke="currentColor" stroke-width="1.7"/>'+
    '<circle cx="7.5" cy="7.5" r="1.5"/><circle cx="16.5" cy="7.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/>'+
    '<circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/></svg>';
  function controls(){
    return '<section class="plan" aria-label="最初の巣の形">'+
      '<div class="plan-caption"><b>はじめの形</b><span id="plan-stats"></span></div>'+
      '<div class="plan-illustration" id="plan-image" role="img"></div>'+
      '<div class="plan-line"><span class="queen-mark">女王の部屋</span>'+
      '<button type="button" id="plan-back" aria-label="ひとつ前の候補に戻す" title="前の候補に戻す" disabled>'+
      '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M7 4 3 8 7 12M3 8h9a4 4 0 0 1 0 8H9"/></svg></button>'+
      '<button type="button" id="plan-random" aria-label="別の形をランダムに選ぶ">'+dice+'別の形</button></div>'+
      '<div class="plan-line plan-code"><label for="plan-number">巣番号</label>'+
      '<input id="plan-number" inputmode="numeric" autocomplete="off" spellcheck="false" aria-describedby="plan-help">'+
      '<button id="plan-mine" type="button">今の番号</button><button id="plan-original" type="button" title="初期の標準形（巣番号0）">標準</button></div>'+
      '<p id="plan-help">同じ種類と番号で、最初の形を再現できます。</p>'+
      '<span id="plan-message" class="plan-sr" role="status"></span></section>';
  }
  function bind(model,kind,initial){
    const mine=number(model.nest.layout),history=[];
    const input=$('plan-number'),help=$('plan-help'),message=help.textContent,box=$('plan-image');
    const create=$('create');
    let id=initial==null?next(mine):number(initial),start=kind;
    function invalid(warning){
      input.setAttribute('aria-invalid',String(!!warning));
      create.disabled=!!warning;
      help.textContent=warning||message;
      if(warning)$('plan-message').textContent=warning;
    }
    function draw(){
      const selected=$('dialog').querySelector('.picker [data-start][aria-pressed=true]');
      if(selected)selected.parentElement.dataset.summary=selected.querySelector('small').textContent;
      const n=new Architecture.Nest(start,model.initialSeed,id);
      if(number(n.layout)!==id){invalid('この番号で巣を作れません。別の番号を選んでください。');return;}
      invalid('');
      const note=n.sealed?'1室・巣口は閉鎖中':n.count+'室・通路'+n.edges.length+'本';
      const description='巣番号 '+id+'、'+note;
      box.innerHTML=preview(n);
      box.setAttribute('aria-label',description+'。ひし形は女王の部屋です。');
      $('plan-stats').textContent=note;
      $('plan-message').textContent=description;
      $('plan-back').disabled=!history.length;
      $('plan-mine').setAttribute('aria-pressed',String(id===mine));
      $('plan-original').setAttribute('aria-pressed',String(!id));
    }
    function choose(value,remember=true){
      if(remember&&value!==id){
        history.push(id);
        if(history.length>100)history.shift();
      }
      id=value;input.value=String(id);draw();
    }
    $('plan-random').onclick=()=>choose(next(id,mine,...history));
    $('plan-back').onclick=()=>{if(history.length)choose(history.pop(),false);};
    $('plan-mine').title='今の巣の番号（'+mine+'）に戻す';
    $('plan-mine').onclick=()=>choose(mine);
    $('plan-original').onclick=()=>choose(0);
    let previous=null;
    input.onfocus=()=>{previous=id;input.select();};
    input.oninput=()=>{
      const val=input.value.trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0));
      if(!/^\d{1,6}$/.test(val)){invalid('巣番号は0〜999999の整数で入力してください。');return;}
      if(previous!==null&&previous!==+val){history.push(previous);previous=null;}
      id=+val;draw();
    };
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();input.blur();}};
    input.onblur=()=>{if(!create.disabled)input.value=String(id);};
    choose(id);
    return {
      change(value){start=value;choose(id);},
      get id(){return id;}
    };
  }
  globalThis.NestPicker={controls,bind};
})();
