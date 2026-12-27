import { mix, tau, type Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { dye, section, smooth, type Sculpt } from '../../../toon/heads/sculpt';

// Fit the short, clipped areas directly to the actor's own skull. Leave the
// free lengths and crown lifts to the individual cuts.
export function scalp(form:Form,a:number,y:number,lift:number):Point{
  const [,w,f,b]=section(form.cuts,y),s=Math.sin(a),c=Math.cos(a);
  const x=w*s,z=c>0?form.z(x,y):.5*(b+f+(f-b)*c);
  const t=y/form.cuts[form.cuts.length-1][0],r=Math.sqrt(Math.max(0,1-t*t));
  return [x+lift*s*r,y+lift*t,z+lift*c*r];
}

// Very short hair follows the scalp. The uneven strokes lie in the
// direction of the fade, growing longer and denser towards the crown.
export function clip(head:Sculpt,form:Form,lineAt:(a:number,c:number)=>number,
  lower:string,upper:string,grain:string,depth:number,top:number){
  const at=(a:number,t:number,raise=0)=>{
    const c=Math.cos(a),edge=lineAt(a,c);
    const y=mix(edge,top,t),base=.06+depth*smooth(.02,.763,t);
    return scalp(form,a,y,base+raise-.221*smooth(.051,0,t));
  };
  head.grid(136,26,(u,t)=>{
    const a=tau*(u-.5);
    const nap=.099*Math.sin(137*a+7.433*t)+.076*Math.cos(61*a+11.891*t);
    const c=dye(lower,upper,.103+.873*t+nap);
    return {p:at(a,t),c:dye(c,grain,.116+.059*Math.cos(55*a+2.16*t)),art:[.292,0,.066]};
  },true);
  for(let i=0;i<372;i++){
    const a=(i*.61803398875%1-.5)*tau,t=.099+.782*(.5+.5*Math.sin(12.6731*i));
    if(Math.cos(a)>.641)continue;
    const w=.035+.013*Math.cos(2.6871*i),side=Math.sign(a);
    const h=.013+.035*(.5+.5*Math.sin(5.824*i));
    head.grid(1,3,(u,v)=>{
      const angle=a+(u-.5)*.014*Math.sin(v*Math.PI)+side*w*(v-.44);
      return {p:at(angle,t+h*v,.016),c:dye(grain,upper,.523+.274*Math.cos(1.1227*i)),art:[.283,0,.114]};
    });
  }
}
