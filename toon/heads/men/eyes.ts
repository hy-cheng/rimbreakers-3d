import type { Material } from 'three';
import { mensEyes, type EyeProfile } from '../../atelier/eyes';
import { cast } from '../cast';
import { mix, type Point } from '../mesh';
import type { Form } from '../portrait';
import { curve, dye, line, smooth, type Sample, type Sculpt } from '../sculpt';
import type { Man } from './portraits';

export type Eyes = {
  socket:EyeProfile;
  brow:[inner:number,peak:number,tail:number,bend:number,weight:number,slant:number];
};

const dark='#21131D',orbit:Point=[1,0,-3];

function brow(head:Sculpt,id:Man,side:number,skin:string,form:Form,fit:Eyes) {
  const [inner,peak,tail,bend,weight,slant]=fit.brow;
  const arch=[[.49,inner+.114,.021],[.702,inner,.821],[1.094,inner+.067,1.04],
    [1.586,mix(inner,peak,.417),.994],[3.69*bend,peak,.712],[3.125,mix(peak,tail,.32),.4],[3.676,tail,.004]];
  const paint=(t:number,v:number,offset:number):Sample=>{
    const [x,y,r]=curve(arch,t);
    const k=1-smooth(.064,.761,t);
    const p=(press:number)=>{
      const dy=slant*side*(1-press)+(.126-.343*k)*press;
      return form.at(offset)(side*(x-.115*k*press),y+dy+r*weight*v);
    };
    return {p:p(0),c:cast[id].brow,art:orbit,morph:{focus:{p:p(.715)},effort:{p:p(1)}}};
  };
  head.grid(32,4,(t,v)=>{
    const q=paint(t,2*v-1,.057);
    // Rio keeps his dark brows under the bleached curls.
    const streak=id==='rio'?cast[id].low:cast[id].base;
    q.c=dye(cast[id].brow,streak,.53*Math.sin(v*Math.PI)*smooth(.012,.587,t));
    return q;
  },false,side<0);
  if(id==='kenzo' && side<0)for(const t of [.66,.709]) {
    // Two narrow silver cuffs travel with his physical right eyebrow.
    head.grid(5,8,(u,v)=>{
      const q=paint(t+.023*(u-.5)-.026*(v-.5),2.58*v-1.29,.083+.024*Math.sin(Math.PI*u));
      q.c=dye('#6A4B48','#FFF9EF',Math.sin(Math.PI*u));
      return q;
    },false,side<0);
  }
  const strong=id==='bo'||id==='teo'||id==='malik';
  head.grid(1,12,(u,v)=>{
    const t=Math.sin(Math.PI*v),x=side*(.316+.116*v+.152*(1-v)**4);
    const p=(press:number)=>form.at(.044)(x+(u-.5)*t*(.024+.048*press)-side*.102*press*v,
      inner-.125+v*(strong?.732:.558)-.224*press*(1-v));
    const c=dye(skin,dark,strong?.433:.248);
    return {p:p(0),c,art:line,morph:{focus:{p:p(.807),c:dye(c,dark,.265)},effort:{p:p(1),c:dye(c,dark,.47)}}};
  });
}

export function eyes(head:Sculpt,id:Man,skin:string,form:Form,fit:Eyes,material?:Material) {
  for(const side of [-1,1])brow(head,id,side,skin,form,fit);
  const palette=cast[id];
  mensEyes(head,form,skin,fit.socket,[palette.brow,palette.iris,palette.sparkle],material);
}
