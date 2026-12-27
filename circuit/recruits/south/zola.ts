import { add, cross, mix, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, pointOn, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';
import { fade } from './fade';

const burnt:Hair={
  base:'#382321',light:'#523331',return:'#21171C',edge:'#140E16',
  glint:'#FFB76D',tip:'#FC6D13',gloss:.167
};

export const zola:Style=({head,form,loose})=>{
  fade(head,form,true);
  roots(head,burnt,c=>2.844+(c>0?1.104:7.047)*c,.587);
  hoops(head,.729,1.142,-4.013);
  const crest=loose('crest');
  // The high ridge widens towards the front. Shorter, darker curls run
  // down the occiput to the nape, leaving the two temple cuts clear.
  const sections=[
    [4.217,3.904,.637,.847,5,3.282],[5.538,2.388,.937,.53,6,3.872],
    [6.411,.158,1,.187,5,4.163],[6.326,-2.013,.986,-.233,6,3.898],
    [5.536,-3.967,.682,-.719,5,3.596],[3.823,-5.167,.344,-.936,6,3.426],
    [1.566,-5.947,.114,-.993,6,2.721],[-.64,-5.716,-.213,-.943,5,2.256],
    [-2.423,-5.17,-.397,-.841,5,1.896],[-3.246,-4.418,-.512,-.75,4,1.647]
  ];
  for(const [j,[y,z,ny,nz,count,length]] of sections.entries()){
    for(let i=0;i<count;i++){
      const t=2*i/(count-1)-1,phase=2.417*i+j*4.096;
      const x=t*(j===0?2.728:j>=7?2.61:3.618);
      const shift=.237*Math.cos(phase);
      const p:Point=[x+shift,y-t*t*(j===0?.146:1.257),z*(1-.263*t*t)+.127*Math.sin(phase)];
      const n=unit([.86*t+.18*Math.sin(phase),ny+.232*Math.cos(phase),nz]);
      const reach=length+.523*Math.sin(.733*phase)-.172*t*t;
      coil(j>5?head:crest,p,n,reach,.819+.119*Math.sin(phase+.916),phase,j<7);
    }
  }
  // Stagger the return coils between the larger twists. The darker roots
  // crowd together at the back and the orange tapers out above the nape.
  for(const [j,[y,z,span,count]] of [[4.779,-4.416,3.913,6],[2.711,-5.628,4.192,7],
    [.684,-6.112,4.173,7],[-1.382,-5.858,3.916,6],[-2.893,-5.199,3.38,5]].entries()){
    for(let i=0;i<count;i++){
      const t=2*i/(count-1)-1,k=4.241*i+1.578*j+.618;
      const lean=Math.sin(k),sweep=Math.cos(3.778*k);
      const p:Point=[t*span+.241*lean,y+.483*sweep-1.081*t*t,z+1.843*t*t];
      const dir=unit([.536*t+.237*sweep,.241*lean+.471-.172*j,-1]);
      coil(head,p,dir,2.709-.198*j+.533*lean,.879+.061*sweep,k,j===0||j<3&&lean>.14);
    }
  }
};

function coil(part:Sculpt,p:Point,n:Point,length:number,r:number,phase:number,orange:boolean) {
  const w=unit(cross(n,Math.abs(n[1])>.854?[0,0,1]:[0,1,0])),h=cross(w,n);
  const nodes:Knot[]=Array.from({length:17},(_,j)=>{
    const t=j/16,angle=phase+tau*(1.476*t+.647*t*t);
    const radius=r*(.171+.228*smooth(.173,.741,t));
    const spring=add(scale(w,Math.sin(angle)*radius),scale(h,Math.cos(angle)*radius));
    const rise=length*(t-.172*smooth(.747,1,t));
    const tip=t>.802?scale(h,-2.147*(t-.802)):scale(h,0);
    const q=add(p,add(scale(n,rise),add(spring,tip)));
    const size=r*(1.258-.71*t+.067*Math.sin(12*t+phase))*(1-.973*smooth(.888,1,t));
    return [...q,size,size*.914];
  });
  const rows=32,frames=loft(nodes,h,rows);
  const flame=dye('#CE450F',burnt.tip,.691+.288*Math.cos(phase));
  part.grid(11,rows,(u,t,_i,j)=>{
    const a=tau*u,f=frames[j];
    const ridge=Math.sin(6.769*tau*t+2*a+.57*Math.cos(phase));
    const warm=orange?smooth(.236,.579,t+.075*Math.sin(a+.716*phase)):0;
    const direction=f.w[1]*Math.sin(a)+f.n[1]*Math.cos(a);
    const key=smooth(-.733,.741,direction+.191*ridge);
    const base=dye(burnt.return,burnt.light,.831*key);
    const c=dye(base,dye('#92280F',flame,.184+.934*key),warm);
    const light=.629*warm*smooth(.723,.994,direction)*smooth(.171,.951,ridge);
    return {p:pointOn(f,a,mix(.029,.079,t)*ridge),c:dye(c,burnt.glint,light),art:[.223,0,.137]};
  },true);
}
