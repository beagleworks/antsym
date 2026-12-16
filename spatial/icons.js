// Render the same simple glyphs in the key, inspector and application icon.
const paper='<g stroke="none"><path d="M2 9 22 2 15 22 11 13Z" fill="#f3ffff"/><path d="M5.3 9.1 20.2 3.8 11.7 12.3Z" fill="#7de4ef"/><path d="M11.7 12.3 20.2 3.8 14.9 18.7Z" fill="#3cbad7"/></g>';
const motif='<g transform="rotate(-25 12 12)" stroke="none"><path fill="#69d5ee" d="M1 11h1V9h5v1h1v1h8V9h1V8h4v1h2v6h-1v1h-5v-1h-2v-2H8v2H7v1H2v-1H1Zm15-4V5h2v2h-1v2h-1Zm5 1V6h1V5h2v2h-2v1Zm-12 6h2v4H8v-2h1Zm4 0h1v2h2v2h-3Z"/><path fill="#fff4d4" d="M10 10h4v5h-4zm10 1h1.5v2H20z"/><path fill="#c8f8ff" d="M3 9h3v2H3zm14-1h3v2h-3z"/></g>';
const icons={
  // No insect silhouette on the control for opting in to the realistic view.
  lens:'<circle cx="12" cy="12" r="9.35"/><path d="M12 2.65v3m9.35 6.35h-3m-6.35 9.35v-3M2.65 12h3"/><circle cx="12" cy="12" r="3.65"/>',
  swap:'<path d="M3.5 8.5h16l-4.5-5M20.5 15.5h-16l4.5 5"/>',
  natural:'<g transform="rotate(-28 12 12)" stroke="#f5d994" stroke-width="1.15"><path d="m13 12-1.5-4 2-4m1 7.8.5-3.3 3-2m-7 6-3-4-4-.8m9 6 .6 3.1 3.2 2.5m-5-6-2.1 3.7-4.2.7m5.9-4-1 4.9 1.8 3.5M19 11l2-3.5-1-3m-.7 8.5 2.4 1.9.1 3.3"/><g fill="#ebc27e" stroke-width=".65"><ellipse cx="5.3" cy="12" rx="4" ry="3.1"/><path d="M8 12h9" stroke-width="1.6"/><path d="M9.7 12c0-2 1.3-1.4 2-1.6.9-.3 1.6-1.1 2.6-.6s1.3 2.6.4 3.7c-1 1-2.2.3-3.2 0-1.1-.2-1.8-.2-1.8-1.5Z"/><circle cx="18.15" cy="11.8" r="2.3"/></g></g>',
  paper,worker:motif,queen:motif,mascot:motif,
  colony:'<path d="M12 2v4M10 9l-4 4m8-4 4 4M7 16l3 3m7-3-3 3"/><ellipse cx="12" cy="7.5" rx="4" ry="2"/><ellipse cx="5" cy="14.5" rx="3.5" ry="2"/><ellipse cx="19" cy="14.5" rx="3.5" ry="2"/><ellipse cx="12" cy="20" rx="4" ry="2"/>',
  founding:'<path d="m3 7 5 4 4-7 4 7 5-4-2 10H5ZM6 20h12"/><circle r="1.1" cx="12" cy="13.3" stroke="none" fill="currentColor"/>',
  inspect:'<circle cx="10.4" cy="10.4" r="7.1"/><path d="m15.6 15.6 5.4 5.4M6.9 10.5a3.5 3.5 0 0 1 3.5-3.5"/>',
  food:'<path d="M11.7 7c-4.1-2.1-9.6.3-8.2 6.4.7 3.3 3.8 8.2 6.4 7.4 1.6-.5 2.6-.6 4.2 0 2.9 1 6-4.3 6.6-7.6.9-4.7-2.9-8.8-8.7-6.1L10 3m2 4c1.6-4.7 4.4-5 7.5-5-.2 3-2.8 4.4-4.8 4.4M7.4 10.6q-1.1 1.6.1 3.7"/>',
  trail:'<circle cx="5" cy="16.5" r="2.4"/><circle cx="17.4" cy="5.4" r="2.5"/><circle cx="18.6" cy="18" r="1.65"/><path d="M7.3 16C17 15 4 7.7 14.8 5.6M8 19.7q3.6 1.9 6.9-.1M3.8 11a7.5 7.5 0 0 1 3.7-6" stroke-dasharray="1.6 3"/>',
  environment:'<circle cx="8" cy="8" r="3.7"/><path d="M8 1v1M2.9 2.9l.85.85M1 8h1m11-5.1-.75.85M14 8h1M2.9 13l.85-.8M12 21H9a4 4 0 1 1 .5-8 5.8 5.8 0 0 1 11 2.1 3.1 3.1 0 0 1-1.7 5.9H12"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1.7v2.8m0 15v2.8M1.7 12h2.8m15 0h2.8M4.7 4.7l2 2m10.6 10.6 2 2m0-14.6-2 2M6.7 17.3l-2 2"/>',
  cloud:'<path d="M7 19a5.2 5.2 0 1 1 .8-10.3A6.3 6.3 0 0 1 20 11a4.2 4.2 0 0 1-1.7 8Z"/>',
  moon:'<path d="M20.9 14.2A9.3 9.3 0 0 1 9.8 3.1a9.1 9.1 0 1 0 11.1 11.1Z"/>',
  rain:'<path d="M5.5 14a4.2 4.2 0 0 1 .8-8A6.3 6.3 0 0 1 18 7.2a3.5 3.5 0 0 1 .9 6.8M9 14l-1.5 4m6-4-2.6 7m6.7-5-1.4 4"/>',
  honey:'<path d="M12 2C10 6 5.1 10.5 5.1 14.9A6.9 6.9 0 0 0 19 15C19 10.7 14 5.8 12 2Z"/><path d="M8.6 15.3a3.3 3.3 0 0 0 3 3"/>',
  brood:'<ellipse cx="8.4" cy="7.8" rx="3.1" ry="5.2" transform="rotate(37 8.4 7.8)"/><ellipse cx="16.7" cy="11.8" rx="3.3" ry="5.4" transform="rotate(-21 16.7 11.8)"/><ellipse cx="8.4" cy="17" rx="3.1" ry="5" transform="rotate(-61 8.4 17)"/>',
  egg:'<ellipse cx="12" cy="12" rx="6.3" ry="9" transform="rotate(35 12 12)"/>',
  larva:'<path d="M7 6c-4 2-6 9-2 12s10 4 14-2S15 .2 7 6Z"/><path d="M6 8q8 1 8 9m-9-5q5 1 5 6M11 6q6 2 6 7"/>',
  pupa:'<rect x="6" y="2" width="12" height="20" rx="6" transform="rotate(44 12 12)"/><path d="M6.7 14.3 10 11m2-2 2-2"/>',
  protein:'<path d="M5 12c4.8-7.4 12-7.9 17 0-4.6 7.4-12.4 7.4-17 0ZM5 12 2 8v8l3-4m9-5q-3 5 0 10m3-6v.1"/>',
  rock:'<path d="m2 16 4.5-9L13 4l6 3 3 10-7 3-10-1Zm5-9 5 5 7-5m-7 5 2 8M2 16l10-4"/>',
  erase:'<path d="m12.5 4-10 10 6 6H13l9-9-7-7q-1.4-1.2-2.5 0ZM7 10l8 8m-5 2h11"/>',
  nest:'<path d="M3 8 12 3l9 5-9 4.7ZM3 8v9l9 5 9-5V8m-9 5v9M3 13l9 5 9-5"/>',
  surface:'<path d="m2 16 6 3 8-2 6 3M3 12l5 3 8-2 5 2M9 13C10 6 5 4 3 4c0 5 1 7 6 7M10 11Q10 2 20 2c-1 6-4 9-10 9Z"/>',
  xray:'<path d="M5 4h14l3 8-5 8H7l-5-8Zm7 0v5m0 0-6 3 6 5 6-5-6-3Zm0 8v3M2 12h4m12 0h4"/><circle cx="12" cy="9" r="1.3" fill="currentColor"/>',
  soil:'<path d="m2 8 10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5"/>',
  book:'<path d="M12 5.8C8.8 4 5.8 3.9 2 5v14c3.4-1 7-.9 10 1 3-1.9 6.6-2 10-1V5c-3.8-1.1-6.8-1-10 .8Zm0 0V20M5 9l3.5.4m7 0L19 9M5 12.5l3.5.3"/>',
  gear:'<path d="M9.7 4 10.3 2h3.4l.6 2 2.1 1.1 2.2-.5 2.2 2.5-.8 2.1.8 2.1 1.3 1.2-.8 3.4-2.1.6-1.5 1.9-.1 2.1-3 1.3-1.9-1.3h-2l-2.1 1-2.9-1.9.1-2.3-1.2-1.6-2.2-.8-.5-3.4 1.6-1 .9-2.1-.5-2.1L6.5 4l1.8.8Z"/><circle cx="12" cy="12" r="3.6"/>',
  mute:'<path d="M11 4 6 9H2v6h4l5 5ZM16 9l6 6m-6 0 6-6"/>',
  sound:'<path d="M11 4 6 9H2v6h4l5 5Zm4.5 4a6.1 6.1 0 0 1 0 8M19 4a11.5 11.5 0 0 1 0 16"/>',
  clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
  fit:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  pause:'<path d="M7.8 5v14m8.4-14v14" stroke-width="3.3" />',
  play:'<path d="M7 4v16l13-8Z" fill="currentColor"/>',
  skip:'<path d="m3.5 5 8 7-8 7Zm9 0 8 7-8 7Z" fill="currentColor" stroke-width=".6"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  minus:'<path d="M4 12h16"/>',
  reset:'<path d="M4 9A8.4 8.4 0 1 1 5 17M4 3v6h6"/>',
  compass:'<circle cx="12" cy="12" r="9.5"/><path d="m16 6-2 8-6 4 2-8Z"/>',
  leaf:'<path d="M4 17C1 7 11 8 19 2c6 14-4 22-15 15ZM2 22l12-11"/>',
  heart:'<path d="M2 9h15m-3-3 3 3-3 3M22 15H7m3-3-3 3 3 3"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="4"/><path d="M9 17q3 9 6 0M9 7q3-9 6 0M2 12l1 4 3-2"/>',
  pin:'<circle cx="12" cy="12" r="7.3"/><circle cx="12" cy="12" r="1.7"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  water:'<path d="M2 12q4-6 10 0t10 0"/>'
};
Object.assign(icons,{berry:icons.food,meadow:icons.surface,cutaway:icons.nest});
const svg=(k,col='currentColor')=>'<svg class="icon icon-'+k+'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+col+'" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(icons[k]??icons.leaf)+'</svg>';
const source=(k,color='#b5955f')=>{
  let img=svg(k);
  if(k==='queen'||color==='coral')img=img.replaceAll('#69d5ee','#ff988d').replaceAll('#c8f8ff','#ffe1b4')
    .replace('#7de4ef','#ffb598').replace('#3cbad7','#ef7684');
  if(color==='mint')img=img.replaceAll('#69d5ee','#87e9cc').replace('#7de4ef','#9feacf').replace('#3cbad7','#50cbb6');
  return 'data:image/svg+xml,'+encodeURIComponent(img);
};
const symbol=k=>{
  if(!['worker','queen','mascot'].includes(k))return k;
  return ({arrow:'paper',real:'natural'})[document.documentElement.dataset.form]||k;
};
const hydrate=()=>{for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=svg(symbol(el.dataset.icon))};
globalThis.Icons={iconHTML:k=>svg(symbol(k)),src:k=>source(symbol(k)),hydrate};
const seal=k=>icons[k];
export {svg,source,hydrate,seal};
