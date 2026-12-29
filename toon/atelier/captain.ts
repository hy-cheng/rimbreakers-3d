import type { Vector3 } from 'three';
import { bell, smooth, tau, type Tailor } from '../mesh';
import { carbon, linen, merlot } from '../trim';

// Share the shell deformation with raised appliqu? and the embroidered patch.
export function shellFold(x:number,y:number,z:number,a:number){
  const side=Math.abs(Math.sin(a)),h=y-68;
  const tuck=(v:number,w:number)=>bell(v,w)-.49*bell(v+w*1.18,w*.66);
  const front=smooth(z/2);
  const clear=1-front*bell(side-.76+.022*h,.19);
  return smooth((y-66.45)/1.3)*smooth((76-y)/1.3)*clear*(
    .24*tuck(h-.25-.27*x+.05*x*x,.68)*bell(x-3,4.2)
    +.17*tuck(h-1.04+.43*x,.59)*bell(x+4,3.4)
    +.11*Math.cos(8*a+.46*h)*bell(h,1.57)
    +.14*tuck(h-3.12+.25*Math.abs(x),.72)*smooth(-z/2)
    +front*(.24*tuck(h-4.38+.82*x,.58)*bell(x-2,2.9)
      +.19*tuck(h-.36+.4*x,.4)*bell(x-2.88,2.2)));
}

type Edge=(angle:number)=>number;
export function captainTrim(m:Tailor,shirt:(t:number,a:number)=>Vector3,neck:Edge,hem:Edge,
  collar:Vector3[],opening:Vector3[]){
  const satin='#F2B64C';
  m.finishMask=[0,.04,.17,.54];
  // A nested facing follows the actual neckline, including the asymmetric
  // turn over the covered shoulder. The right armhole stays sleeveless.
  const bands=[1.12,.99,.72,.53,.23,.09];
  m.grid(bands.map(h=>collar.map((p,i)=>{
    // The facing turns over the shoulder, following the narrower back.
    const width=1-.39*smooth((Math.abs(i-12)-12)/16);
    if(i<=24){
      const a=(i/24-.5)*12*tau/128;
      const front=shirt(1-h/(neck(a)-hem(a)),a);
      front.z+=.135+.067*Math.sin(h*2.81);
      return front;
    }
    const out=p.clone().setY(0).normalize();
    const q=p.clone().addScaledVector(out,.187+.065*Math.sin(h*2.81));
    q.y-=h*width;
    const shoulder=i<48 ? i-24 : i>120 ? 144-i : 24;
    if(shoulder<12){
      const a=(i<48?1:-1)*(6*tau/128+.031*shoulder);
      const front=shirt(1-h/(neck(a)-hem(a)),a);
      front.z+=.135+.067*Math.sin(h*2.81);
      // Rise out of the chest panel and over the shoulder seam.
      front.y+=.115*shoulder;
      front.z+=.036*shoulder;
      return front.lerp(q,smooth(shoulder/12));
    }
    return q;
  })),(_,j)=>[carbon,linen,merlot,linen,carbon][j],false);
  opening.push(opening[0]);
  m.cord(opening,.126,merlot,8);
  m.cord(opening.map(p=>p.clone().addScaledVector(p.clone().setY(0).normalize(),.101)),.064,linen,7);

  // Unroll the same angular chart as the screen print. The raised edges
  // follow the cut and its skin weights rather than a rigid chest plane.
  const at=(u:number,y:number,d:number)=>{
    const a=u/7.42,p=shirt((y-hem(a))/(neck(a)-hem(a)),a);
    const angle=Math.atan2(p.x,p.z);
    const r=d+shellFold(p.x,p.y,p.z,angle);
    p.x+=Math.sin(angle)*r;p.z+=Math.cos(angle)*r;
    return p;
  };
  const flash=[[-1.84,75.14,.07],[.83,73.56,.185],[-.52,73.69,.135],[1.59,71.73,.113],[4.17,68.98,.083],[6.49,66.16,.025]];
  const path:Vector3[]=[],width:number[]=[];
  for(let j=1;j<flash.length;j++){
    const [x,y,w]=flash[j-1],[a,b,c]=flash[j];
    for(let k=0;k<10;k++){
      const t=k/10;
      path.push(at(x+(a-x)*t,y+(b-y)*t,.109));width.push(w+(c-w)*t);
    }
  }
  m.cord(path,width.map(w=>w+.049),carbon,7);
  m.cord(path.map(p=>p.clone().setZ(p.z+.081)),width,linen,8);

  const stamp=(x:number,y:number,d:number)=>at(-3.41+x,74.51+y,d);
  const rim=(r:number,d:number)=>Array.from({length:48},(_,i)=>
    stamp(r*Math.sin(i*tau/48),r*Math.cos(i*tau/48),d));
  m.finishMask=[0,.04,.11,.45];
  m.grid([rim(1.41,.058),rim(1.37,.186),rim(1.24,.201),rim(.63,.257),rim(.02,.265)],carbon,true,true);
  m.finishMask=[0,.02,.78,.25];
  m.grid([rim(1.33,.173),rim(1.29,.26),rim(1.18,.309),rim(1.08,.265),rim(1.06,.209)],
    (_,j)=>['#98512E',satin,'#FFE69D','#BC692D'][j]);
  for(const y of [-.52,.11]){
    const chevron=Array.from({length:13},(_,i)=>{
      const x=(i-6)*.133;
      return stamp(x,y+.47-.58*Math.abs(x),.34);
    });
    m.cord(chevron,.136,satin,8);
  }
}
