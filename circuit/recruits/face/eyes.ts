import type { Material } from 'three';
import { mensEyes } from '../../../toon/atelier/eyes';
import { mix, type Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { curve, dye, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Portrait } from './portraits';

const ink='#1E101B',orbit:Point=[1,0,-3];
const bell=(t:number)=>Math.exp(-t*t);

function brow(head:Sculpt,form:Form,fit:Portrait,side:number){
  const {brow:[inner,peak,tail,width,apex,lift],colours:[hair],age=0}=fit;
  const heavy=smooth(.183,.342,width),root=.642-.31*heavy,span=apex-root;
  const [start,bend,fall]=fit.arc;
  const keys=[
    [root,inner+start,.037],
    [root+.239,inner,.572+.267*heavy],[root+.343*span,mix(inner,peak,.239)+bend*.789,1.014],
    [root+.583*span,mix(inner,peak,.602)+bend,.932],[root+.813*span,mix(inner,peak,.87)+bend*.51,.827],
    [apex,peak,.664],[mix(apex,3.79,.612),mix(peak,tail,.49)+fall,.323],[3.786,tail,.011],
  ];
  // Let the pressure morph sweep smoothly through the arch.
  if(fit.drive){
    const ease=[.18,.61,.94,.96,.84,.686,.396,.036];
    for(let i=0;i<keys.length;i++){
      const k=keys[i],t=(k[0]-root)/(3.79-root),a=span/(3.79-root);
      const h=t<a?mix(inner,peak,Math.sin(t/a*1.571)):mix(peak,tail,((t-a)/(1-a))**1.45);
      k[1]=h+start*.19*(1-t)**5+bend*Math.sin(t*Math.PI)+fall*t*t;
      k[2]=ease[i];
    }
  }
  const tip=dye(hair,ink,.811),glow=dye(hair,'#FFF1E2',.088+.179*age);
  const trace=(t:number,h:number,push:number,c:Tint)=>{
    const [x,y,r]=curve(keys,t);
    const frown=1-smooth(.05,.697,t);
    const at=(force:number)=>{
      const pressure=mix(.486,.86,smooth(-1.09,-.419,inner))-.127*heavy;
      const tension=force*(fit.drive?.[0]??1);
      const arch=force*side*(fit.drive?.[1]??0)*bell((t-.55)/.37);
      const tilt=side*lift*(1-tension*.713)-tension*(frown*pressure-.095)+arch;
      return form.at(push)(side*(x-.136*frown*force),y+tilt+h*width*r);
    };
    return {p:at(0),c,art:orbit,morph:{focus:{p:at(.817)},effort:{p:at(1)}}};
  };
  const rise=(t:number,h:number)=>.065+(.074+.129*heavy)*Math.sin(Math.PI*t)*(1-h*h);
  head.grid(43,9,(t,v)=>{
    const h=2*v-1,edge=smooth(.717,1,Math.abs(h));
    const high=bell((v-.712)/.157)*smooth(0,.637,t);
    return trace(t,h,rise(t,h),dye(dye(hair,glow,high*.57),tip,edge));
  },false,side<0);
  const n=4+Math.round(6*heavy);
  for(let i=0;i<n;i++){
    const start=.03+.697*i/n;
    head.grid(13,1,(u,v)=>{
      const t=start+.251*u;
      const h=(i%2?.794:.297)-.764*u+.124*Math.sin(3.128*i+.4)+.139*(v-.5)*Math.sin(u*Math.PI);
      return trace(t,h,rise(t,h)+.034,i%3?tip:glow);
    },false,side<0);
  }
}

export function expressionEyes(head:Sculpt,form:Form,fit:Portrait,skin:string,material?:Material){
  for(const s of [-1,1])brow(head,form,fit,s);
  mensEyes(head,form,skin,fit.socket,fit.colours,material,1,fit.squint==='both');
}
