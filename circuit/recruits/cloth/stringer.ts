import type {Body} from '../../../toon/roster';
import {bell,smooth} from '../../../toon/mesh';

// Stretch the underlying rib cage into the new side opening. At the
// shoulder, turn the outer edge around the pec towards the neck; pulling
// the same edge inwards on x alone would bury the strap in the chest.
export function stringer(b:Body,x:number,y:number,z:number,under:boolean){
  const width=b.shoulder*.89,depth=5.81*b.hip/5;
  const a=Math.atan2(Math.abs(x)/width,Math.abs(z)/depth);
  const side=smooth((a-.43)/.9);
  if(under){
    const fall=side*smooth((77.4-y)/6.22);
    const stretch=.17*fall;
    return [-x*stretch,-6.57*fall,-z*stretch];
  }

  const fall=side*smooth((y-61.98)/11)*smooth((80.13-y)/7.15);
  const turn=smooth((y-68.28)/6)*smooth((81.74-y)/3.8)*smooth((1.56-a)/.42);
  const q=a-.415*turn*smooth((a-.354)/.72);
  const x1=(Math.sin(q)-Math.sin(a))*width*Math.sign(x)-x*.117*fall;
  const z1=(Math.cos(q)-Math.cos(a))*depth*Math.sign(z)-z*.058*fall;
  const u=Math.abs(x)/b.build,neck=76.52+.97*u;
  const scoop=(2.63+1.36*Math.min(1,u/2.6))*smooth(z/3.8)*bell(y-neck,4.27);
  const drop=scoop*smooth((4.31-u)/2.3);
  // The lowered rim lands over the full depth of the pec. Carry that
  // change back up the strap so no part of its piping dips into skin.
  const neckRise=.39*smooth((y-74.58)/6)+.57*smooth((y-78.19)/2.96);
  const strap=.163*smooth((u-1.9)/1.24)*bell(y-78.71,1.48);
  const roll=drop*(neckRise+strap+.043*bell(y-77.4,1.4)-.089);
  const facing=.68*smooth((y-79.89)/1.76)*bell(u-3.52,.73)*smooth(z/1.7);
  return [x1,-5.61*fall-drop,z1+roll+facing];
}
