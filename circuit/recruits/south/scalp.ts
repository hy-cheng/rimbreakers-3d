import { mix, tau, type Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { dye, section, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Hair } from '../../heads/styles';

export function scalp(form:Form,a:number,y:number,d:number):Point {
  const [,w,f,b]=section(form.cuts,y),c=Math.cos(a),s=Math.sin(a),x=w*s;
  const z=c>0?form.z(x,y):.5*(b+f+(f-b)*c);
  return [x+d*s,y,z+d*c];
}

// A U-shaped base follows the actual temples without closing over the dome.
export function receding(head:Sculpt,form:Form,hair:Hair,opening:number,top:number) {
  head.grid(78,24,(u,v)=>{
    const start=opening+.078*Math.sin(3.44*v+.49)-.021*Math.sin(42*v);
    const a=mix(start,tau-start,u),c=Math.cos(a);
    const lower=-1.168-3.136*smooth(-.047,-.811,c)-.911*smooth(.17,.471,c);
    const upper=top-.91*c+.036*Math.sin(23*a);
    const y=mix(lower,upper,v);
    const wave=.547+.223*Math.sin(39*a+6.94*v)+.197*Math.cos(92*a+8.614*v);
    const d=.211*smooth(.012,.256,v)*smooth(1,.891,v)*smooth(0,.041,Math.min(u,1-u));
    const c0=dye(hair.return,hair.base,wave);
    return {p:scalp(form,a,y,d+.046),c:dye(c0,hair.light,.534*wave*v),art:[.261,0,.122]};
  });
}

export function polish(head:Sculpt,form:Form,glow:Tint) {
  // Both strokes follow the local radius. A fixed crown height would
  // carry the light beyond Atlas's flatter silhouette as he turns.
  const top=form.cuts[form.cuts.length-1][0],paint=form.at(.026);
  for(const [lo,hi,start,end,w] of [[.493,.883,-.866,-.612,.092],[.588,.766,-.681,-.534,.057]]){
    head.grid(2,18,(u,t)=>{
      const y=mix(lo,hi,t)*top,r=section(form.cuts,y)[1];
      const x=mix(start,end,t*t)*r+w*(2*u-1)*Math.sin(t*Math.PI);
      return {p:paint(x,y),c:glow,art:[.53,1,.046]};
    });
  }
}
