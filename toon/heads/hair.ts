import { cast, type Hero } from './cast';
import type { Anchor } from './index';
import * as starters from './starters';
import * as guards from './guards';
import { type Clay, type Point, tau } from './mesh';

// The shell starts at a shaped hairline instead of a plane through the eyes.
// Independent locks continue from it over the temple, ear and nape.
function cap(clay:Clay, id:Hero) {
  const {base,low}=cast[id];
  const shorn=id==='bo'||id==='kenzo'||id==='malik'||id==='saran'||id==='zane';
  const x=shorn?6.14:6.38, h=shorn?7.87:8.13;
  const rows=Array.from({length:10},(_,k)=>Array.from({length:28},(_,i)=>{
    const a=tau*i/28, c=Math.cos(a), s=Math.sin(a);
    const y0=c>0?-.26+4.13*Math.pow(c,.64):-.26+5.08*c;
    const b=Math.asin(y0/h)*(1-k/9)+1.569*(k/9);
    const r=Math.cos(b)*(k===0?.957:1);
    const p:Point=[x*r*s,Math.sin(b)*h,-.58+(c<0?7.02:6.95)*r*c];
    return {p,color:k<2?low:base,gain:.96+.06*Math.sin(8*a)};
  }));
  clay.grid(rows);
}

export function hair(clay:Clay,id:Hero,anchor:Anchor) {
  cap(clay,id);
  if(id==='dani' || id==='val'||id==='camille'||id==='amara'||id==='mina'||id==='soraia') starters[id](clay,anchor);
  if(id==='jade'||id==='tala'||id==='ish'||id==='defne') guards[id](clay,anchor);
}
