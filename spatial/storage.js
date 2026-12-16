// Preserve every path point and every cut. Long observations can take
// multiple megabytes, and the observer can keep two independent nests.
import {gzipSync,gunzipSync,strFromU8,strToU8} from 'fflate';

const tag='A3.gz1.';
const compress=text=>{
  const data=gzipSync(strToU8(text),{level:2,mtime:0});
  return tag+btoa(strFromU8(data,true));
};
export function read(key){
  try{
    const raw=localStorage.getItem(key);
    if(raw===null)return null;
    if(!raw.startsWith(tag))return JSON.parse(raw);
    const bytes=strToU8(atob(raw.slice(tag.length)),true);
    return JSON.parse(strFromU8(gunzipSync(bytes)));
  }catch{return null;}
}
export function write(key,object){
  try{
    const text=JSON.stringify(object);
    if(text.length<512*1024){
      try{localStorage.setItem(key,text);return true;}
      catch{if(text.length<1024)return false;}
    }
    // setItem replaces the old value atomically. A quota error must leave
    // the last successful observation available.
    localStorage.setItem(key,compress(text));
    return true;
  }catch{return false;}
}
