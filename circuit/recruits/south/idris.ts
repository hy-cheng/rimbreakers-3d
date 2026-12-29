import { add, cross, mix, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, pointOn, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import type { Style } from '../style';
import { fade } from './fade';

const ivory='#F5EBE3',cream='#FFF9F2',warm='#D8C7BE',shade='#9E8D8A';

export const idris:Style=({head,form,loose})=>{
  fade(head,form,false);
  // The bleached crop has a crisp transition to the natural dark stubble.
  // A continuous, dimpled bed keeps the smallest coils joined at the root.
  const crown=(a:number,t:number,offset:number):Point=>{
    const c=Math.cos(a),s=Math.sin(a);
    const base=Math.asin((2.663+1.371*c+.221*Math.max(0,c)**4)/7.18);
    const theta=mix(base,1.5704,t),r=Math.cos(theta);
    return [(5.129+offset)*s*r,(7.183+offset)*Math.sin(theta),-.442+(6.247+offset)*c*r];
  };
  head.grid(96,40,(u,t)=>{
    const a=tau*u,[x,y,z]=crown(a,t,0);
    const pock=.129*Math.sin(5.94*x+3.04*y)*Math.cos(6.45*z+3.484*x)+.064*Math.sin(14*y+8*z);
    const c=dye(shade,warm,.411+.159*t+1.74*pock);
    return {p:crown(a,t,.147+.631*pock-.191*smooth(.061,0,t)),c,art:[.276,0,.111]};
  },true);
  const tips=loose('crop');
  for(const [j,count] of [29,27,24,21,16,11,6,1].entries()){
    for(let i=0;i<count;i++){
      const phase=2.479*i+3.851*j,d=Math.sin(phase),w=Math.cos(.814*phase-.118);
      const a=tau*(i+.519*(j%2)+.114*d)/count,t=(j+.191+.111*w)/7.532;
      const p=crown(a,t,.076);
      const n=unit([p[0],.779*p[1],.853*(p[2]+.44)]);
      const radial:Point=[Math.cos(a),0,-Math.sin(a)];
      turn(tips,p,n,radial,.561+.064*d+.127*(1-t)+.062*w,phase);
    }
  }
};

function turn(head:Sculpt,p:Point,n:Point,w:Point,r:number,phase:number) {
  const up=unit(cross(n,w));
  const nodes:Knot[]=Array.from({length:10},(_,i)=>{
    const t=i/9,a=phase+t*6.198;
    const roll=(.734-.361*t)*r;
    const ring=add(scale(w,roll*Math.sin(a)),scale(up,roll*Math.cos(a)));
    const center=add(p,add(ring,scale(n,r*(-.633+1.416*t))));
    const width=r*(.67+.081*Math.sin(a*2.443))*(1-.945*smooth(.761,1,t));
    return [...center,width,width*.903];
  });
  const frames=loft(nodes,n,18);
  head.grid(9,18,(u,t,_i,j)=>{
    const a=tau*u,f=frames[j],turn=Math.cos(a);
    const light=smooth(-.36,.827,turn+.443*Math.cos(a*2+phase)+.18*Math.sin(t*6.28));
    const tint=dye(warm,ivory,smooth(.078,.657,t)+.138*Math.sin(phase));
    const c=dye(dye(shade,tint,.433+.681*light),cream,.913*smooth(.821,.997,light));
    return {p:pointOn(f,a),c,art:[.352,0,.076]};
  },true);
}
