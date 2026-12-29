import type { Material } from 'three';
import { clamp, mix, type Point } from '../heads/mesh';
import type { Form } from '../heads/portrait';
import { section, smooth, type Sculpt } from '../heads/sculpt';
import { eyeOffset, paintEyes, type EyeFit } from './eyes';
import { atelierFace } from './face';
import { valSurface } from './valSurface';

export type WomanFit=EyeFit & {
  size:number;
  brows?:[arch:number,weight:number,lift:number];
  lip?:string;
  mood?:'call'|'smirk';
  grin?:number;
};

// The head and its eyelids use a single uniform scale. Return the same
// fitted surface to artists drawing a plaster, freckles or a mask over it.
function sockets(size:number):Form{
  const {cuts:source,depth}=valSurface();
  const cuts=source.map(row=>row.map(v=>v*size));
  function shell(x:number,y:number){
    const [,w,f,b]=section(cuts,y);
    const u=clamp(Math.abs(x)/Math.max(.001,w));
    return {u,z:.5*(f+b+(f-b)*Math.sqrt(1-u*u))};
  }
  function z(x:number,y:number){
    const surface=depth(x/size,y/size)*size;
    // Beyond the front-facing relief map, close the scalp gradually
    // around the temples where a frontal projection becomes tangent.
    const rim=shell(x,y);
    return mix(rim.z,surface,smooth(.98,.84,rim.u)*smooth(0,.84,surface));
  }
  const planes=(x:number,y:number)=>z(x,y)-shell(x,y).z;
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

export function sculptWoman(head:Sculpt,skin:string,fit:WomanFit,material?:Material):Form {
  const {size}=fit;
  const offset=eyeOffset(fit.socket);
  const painted=paintEyes(material,fit,size,offset);
  head.lobe=side=>[side*4.25*size,-3.93*size,.29*size];
  head.fit(size,()=>atelierFace(head,skin,painted,fit,offset));
  return sockets(size);
}
