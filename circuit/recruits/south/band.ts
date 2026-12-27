import { mix, tau, type Point } from '../../../toon/heads/mesh';
import { dye, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { metal } from '../../heads/styles';

type Ribbon=(a:number,v:number,d:number)=>Point;

// Wrap the folded edges back into the roots. The same angular surface is
// returned for embroidery or woven stripes so they stay seated on the band.
export function headband(head:Sculpt,center:(c:number,s:number)=>number,width:number,
  raised:number|((c:number)=>number),shade:Tint,light:Tint):Ribbon {
  const wrap:Ribbon=(a,v,d)=>{
    const x=Math.sin(a),z=Math.cos(a);
    const y=center(z,x)+(v-.5)*(width+.134*Math.sin(4*a))+.073*Math.sin(3*a+v);
    const r=Math.sqrt(1-(y/7.74)**2);
    const lip=.139*Math.sin(v*Math.PI)**.43+.038*Math.sin(3*Math.PI*v+.43*Math.sin(a));
    const fold=lip+(typeof raised==='number'?raised:raised(z))+d;
    return [x*(5.393*r+fold),y,-.442+z*(6.522*r+fold)];
  };
  head.grid(98,16,(u,v)=>{
    const a=tau*u;
    const shine=.713+.214*Math.cos(a+.371)+.056*Math.cos(12*v-.862*Math.sin(a*3));
    const edge=smooth(0,.113,Math.min(v,1-v));
    const c=dye(shade,light,shine*edge);
    return {p:wrap(a,v,0),c,art:[.31,0,.09]};
  },true);
  for(const v of [0,1]){
    head.grid(98,2,(u,t)=>({p:wrap(tau*u,v,-.846*t),c:shade,art:[.26,0,.054]}),true,v===0);
  }
  head.grid(52,2,(u,v)=>{
    const a=mix(-1.42,-.139,u)+.063*v;
    return {p:wrap(a,.854+.044*v*Math.sin(Math.PI*u),.027),c:dye(light,'#FFFFFF',.134),art:[.52,0,.09]};
  });
  return wrap;
}

export function tie(head:Sculpt,center:Point,axis:Point,r:number,w:number,color:Tint,shadow:Tint) {
  // An elastic loop on an oblique axis, with two compressed turns.
  const [x,y,z]=center,[,ny,nz]=axis;
  for(const s of [-1,1]){
    head.grid(32,8,(u,v)=>{
      const a=tau*u,h=w*(s*.421+v-.5)+.113*Math.sin(2*a+s);
      const radius=r+.179*Math.sin(Math.PI*v);
      const dx=radius*Math.sin(a),dy=radius*Math.cos(a);
      const c=dye(shadow,color,smooth(.01,.395,v));
      return {p:[x+dx,y+ny*h+nz*dy,z+nz*h-ny*dy],
        c:dye(c,'#FFF7D7',.763*smooth(.631,.924,v)*smooth(.67,.987,Math.cos(a+.538))),art:metal};
    },true,true);
  }
}
