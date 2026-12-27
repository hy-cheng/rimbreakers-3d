import { reflect } from '../../../toon/heads/mane';
import { add, cross, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, lock, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { star } from './hardware';
import { sides } from './trims';

const rose:Hair={
  base:'#F06985',light:'#FF96AB',return:'#AD365B',edge:'#73223E',
  tip:'#FFB2BA',glint:'#FFF0EE',gloss:.19,
};
const punch:Hair={...rose,base:'#D54971',light:'#F87590',return:'#892749',edge:'#5F1D39'};
const floss:Hair={...rose,light:'#FFABC2',base:'#FF85A3',return:'#CF4869'};

// A bank of short, soft hooks wraps around each puff. Local frames point
// away from its centre, so the rolling silhouette continues in rear view.
function puff(part:Sculpt,s:number){
  const centre:Point=[7.61*s,3.13+s*.31,-2.39];
  const around=(normal:Point,r:number):Point=>add(centre,
    [normal[0]*r,normal[1]*r*1.122,normal[2]*r*.953]);
  part.grid(40,26,(u,v)=>{
    const b=(v-.5)*3.141,a=u*tau,rad=Math.cos(b);
    const n:Point=[rad*Math.sin(a),Math.sin(b),rad*Math.cos(a)];
    return {p:around(n,4.68+.18*Math.sin(6*a+.42*b)*rad),c:dye(punch.return,rose.base,.34+.54*v),art:[.26,0,.1]};
  },true);
  const layers=[[-1.27,4],[-.75,7],[-.18,9],[.36,9],[.91,7],[1.37,3]];
  layers.forEach(([latitude,count],j)=>{
    for(let i=0;i<count;i++){
      const a=tau*(i+.33*(j%2))/count+.23*j+.113*s;
      const seed=Math.sin(1.387*i+2.791*j+.418*s),b=latitude+.098*seed;
      const n:Point=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
      if(n[0]*s<-.72&&Math.abs(n[1])<.48)continue;
      const t=unit([Math.cos(a),0,-Math.sin(a)]),v=cross(n,t);
      const sweep=seed<-.43?-1:1;
      const curl=(x:number,y:number,r:number,w:number,d:number):Knot=>{
        const p=add(around(n,r+.22*seed),add(scale(t,x*sweep),scale(v,y)));
        return [...p,w,d];
      };
      const tone=j<2?punch:j>3?floss:rose;
      lock(part,[curl(-1.31,-1.86,3.49,.26,.21),curl(-.68,-1.12,4.37,1.29,.84),
        curl(-.68,.07,4.74,1.63,1.12),curl(.05,1.07,4.65,1.41,1.07),
        curl(1.09,1.12,4.68,.95,.74),curl(1.69,.46,4.51,.51,.44),
        curl(1.39,-.08,4.69,.01,.01)],tone,
        {axis:n,thin:true,twist:seed*.42,light:[.47+seed*.06,.148,.045],gleam:[.65]});
      if(seed<.18)continue;
      // A second tip curls above the mass, then rolls back into it.
      lock(part,[curl(-.91,.18,4.89,.04,.04),curl(-.48,1.24,5.33,.34,.26),
        curl(.31,1.61,5.76,.37,.29),curl(1.05,1.52,5.94,.23,.19),
        curl(1.49,1.17,5.89,.134,.087),curl(1.42,.62,5.67,.008,.008)],tone,
        {axis:n,thin:true,light:[.4,.071]});
    }
  });
}

export const lux:Style=({head,loose})=>{
  roots(head,punch,(c,a)=>-1.57+(c>0?5.1*c**.94:3.06*c)-.38*Math.exp(-25*a*a),.54);
  hoops(head,.71,1.19);
  const fringe=loose('fringe');
  for(const s of sides){
    const pull=(path:Knot[],axis:Point,light:number)=>
      lock(head,reflect(path,s),rose,{axis,light:[light,.132,.038],gleam:[.71]});
    // The soft centre part winds towards the nape. Short flyaways overlap
    // the wider gathers and turn upwards as they enter each puff.
    for(const [i,a] of [0,.34,.69,.98,1.26,1.49,1.81,2.07,2.26].entries()){
      const k=Math.sin(3.78*i+1.31*s),w=1.17+.26*k;
      const angle=a+.039*s*Math.sin(2.17*i),y=Math.cos(angle),z=-Math.sin(angle);
      const start=.22*s*Math.sin(3*a)+.094*k;
      lock(head,reflect([[start,6.91*y,6.53*z-.43,.19,.11],
        [.69+start,6.96*y-.12*k,6.56*z-.48,.79*w,.31+.091*k],
        [1.94+.41*k,6.6*y+.46+.24*k,6.24*z-.71,w,.39+.079*k],
        [3.61,5.31*y+1.39+.34*k,5.34*z-1.26,.84*w,.34],
        [4.91,3.22*y+2.01,4.08*z-2.06,.57*w,.37],[5.97,3.09-.19*i,-3.41,.12,.09]],s),
        i%3?rose:punch,{axis:[.24*s,y,z],twist:.24*k,light:[.48+.097*k,.068,.027],thin:true});
      if(i%2===0||i<3)continue;
      lock(head,reflect([[.21+start,6.87*y-.37,6.6*z-.61,.021],
        [.88+start,6.83*y-.29,6.73*z-.91,.22,.127],
        [2.06+.13*k,6.5*y+.11+.27*k,6.51*z-.94,.31,.19],
        [3.39,5.33*y+.96+.46*k,5.52*z-1.39,.26,.16],
        [4.26,4.21*y+1.93+.22*k,4.56*z-1.77,.13,.087],
        [5.37,2.69-.19*i,-3.86,.006]],s),i===5?floss:rose,
        {axis:[.19*s,y,z],thin:true,twist:.23*k,light:[.51,.081]});
    }
    pull([[.06,5.83,2.88,.38],[1.23,6.38,2.22,1.24,.46],
      [2.97,5.86,1.14,1.39,.76],[4.69,4.36,.03,1.43,.71],
      [5.66,3.39,-2.33,.31]],[.26*s,1,.21],.42);
    pull([[3.61,-.91,2.26,.11],[4.94,-.67,1.33,1.06,.48],
      [5.27,.84,.19,1.41,.64],[5.23,2.51,-1.06,1.11,.59],
      [5.47,3.39,-2.36,.11]],[s,.11,.53],.48);
    pull([[1.13,3.21,4.53,.18],[2.38,4.64,4.02,1.04,.61],
      [3.98,4.01,2.92,1.63,.77],[4.95,2.62,1.54,1.29,.66],[5.62,2.61,-1.38,.19]],
      [s*.42,.38,1],.34);
    pull([[3.07,2.53,3.61,.17],[4.07,2.05,3.31,1.18,.61],
      [4.77,1.29,2.59,1.09,.59],[5.17,.24,1.38,.79,.44],
      [4.89,-1.69,.76,.078]],[s*.61,.17,1],.32);
    puff(loose('curl',s),s);
    // Each clip has a dark seat against the outer curls and five raised
    // points, canted in opposite directions.
    head.oval([s*5.39,4.48,2.51],[1.19,1.17,.97],punch.return,[.36,0,.11],18,9);
    star(head,(x,y,d)=>[s*5.39+x,4.51+y+.17*s,3.52+d-s*.349*x],5,1.89,-.25*s);

    lock(fringe,reflect([[.11,3.73,4.41,.14],[.86,4.71,4.48,.77,.44],
      [2.31,4.54,4.99,.97,.58],[3.57,3.09,4.5,.83,.54],[4.26,1.31,3.94,.63,.48],
      [4.73,.02,4.03,.46,.38],[4.48,-1.18,4.11,.37,.28],
      [4.05,-1.66,4.01,.014]],s),floss,{axis:[.31*s,.41,1],light:[.33,.163,-.037]});
    lock(fringe,reflect([[3.91,2.08,3.68,.027],[4.34,1.07,4.18,.41,.33],
      [4.71,-.11,4.43,.46,.37],[4.44,-1.37,4.71,.39,.33],[4.77,-2.29,4.59,.41,.34],
      [5.39,-2.98,4.01,.32,.26],[5.09,-3.86,3.69,.26,.21],[5.48,-4.76,3.41,.25,.21],
      [5.86,-5.54-.28*s,3.46,.17,.14],[5.51,-6.24-.29*s,3.81,.11,.09],
      [5.04,-5.94-.34*s,3.89,.006]],s),rose,{axis:[.23*s,.22,1],light:[.504,.092],twist:.21*s});
  }
};
