import type { Fasten } from '../mane';
import { add, mix, scale, tau, unit, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, line, section, smooth, type Sculpt } from '../sculpt';

const coal='#191620',slate='#3F3846';
const vault=faceForm(false);
const edge=[[0,2.38],[.34,2.56],[.69,2.69],[.82,2.59],[.883,2.38],
  [.948,.72],[1.06,.14],[1.205,-.45],[1.275,-2.23],[1.348,-2.69],
  [1.44,-1.56],[1.57,-1.07],[1.77,-1.3],[2.03,-2.95],[2.34,-4.12],[Math.PI,-4.94]];

// Project the two razor cuts and the short crown tufts onto the same
// temple as the fade. The positive-Z half of the face has a flatter brow.
function scalp(a:number,h:number,push=0):Point {
  const s=Math.sin(a),c=Math.cos(a);
  const [,w,f,b]=section(vault.cuts,h);
  const z=c>0?vault.z(w*s,h):(b+f+(f-b)*c)*.5;
  const rise=smooth(2.18,6.55,h);
  const r=(.125+.28*rise+.21*s*s*smooth(-1.2,-3.1,h)+push)*smooth(6.62,6.16,h);
  return [(w+r)*s,h+.37*rise,z+r*c];
}

function fade(head:Sculpt) {
  head.grid(184,47,(u,t,i,j)=>{
    const a=tau*(u-.5),angle=Math.abs(a),c=Math.cos(a);
    const start=section(edge,angle)[1]+.055*Math.sin(55*a)*smooth(1,.6,angle);
    const h=mix(start,6.62,t);
    const grain=Math.sin(137.61*i+318.31*j)*Math.cos(37.03*i-87.53*j);
    const length=h-.25*c+1.88*smooth(1.91,3.26,angle)+.095*grain;
    const stubble=dye('#DE9E7A','#77544C',smooth(-4.32,-.57,length));
    const taper=dye(stubble,'#231B26',smooth(-1.68,1.89,length));
    const low=dye(taper,coal,smooth(.44,2.66,length));
    const point=smooth(2.01,3.18,angle)**2;
    const crop=smooth(.55,1.48,h+2.37*point+.125*Math.sin(45*a));
    const wash=dye(low,dye(coal,'#312D38',smooth(3,5.92,h)),crop);
    return {p:scalp(a,h,-.48*smooth(.034,0,t)),c:wash,art:[.61,0,.034]};
  },true);

  // Both shaved lines belong to Bo's right. Their front ends run into the
  // squared temple and their narrow tails turn away above the ear.
  for(const [a0,a1,h0,h1,r] of [[.875,1.968,1.82,.22,.158],[.918,2.014,1.04,-.83,.147]]) {
    const start=scalp(-a0,h0)[2],end=scalp(-a1,h1)[2];
    head.grid(56,4,(u,v)=>{
      const a=-mix(a0,a1,u);
      // Parameterize by distance along the side, through the change of
      // curvature where the flattened temple turns behind the cheek.
      const t=(scalp(a,mix(h0,h1,u))[2]-start)/(end-start);
      const h=mix(h0,h1,t)+.36*Math.sin(Math.PI*t);
      const w=Math.max(.002,r*(1-t**2.34)**.82);
      return {p:scalp(a,h+(2*v-1)*w,.051),c:dye('#FFCAA0','#B47155',.48*(1-v)**4+.2*u),art:line};
    },false,true);
  }
}

// Lay short, split points forward from a cowlick behind the apex. Tilt
// the fan in three dimensions so its tips clear the profile, then turn the
// lower row back into the fade. Every blade has a darker solid underside.
function crop(head:Sculpt) {
  for(const [layer,count] of [29,23,16].entries())for(let i=0;i<count;i++){
    const phase=i*2.47+layer*1.38,swing=Math.sin(phase),skip=Math.cos(1.64*phase);
    const a=tau*(i+.27*layer+.13*swing)/count,c=Math.cos(a);
    const reach=1.31+.132*c+.14*c**8+.102*skip;
    const begin=[.59,.265,.01][layer],end=reach*[1,.807,.553][layer];
    const drift=.154+.112*swing-.156*Math.sin(a),width=(1.09+.28*swing)*tau/count;
    // Shorter crown tufts turn through a tighter arc. Give the underside
    // more depth and take some curl out before the final point.
    const curl=.122-.02*layer,depth=.109+.039*layer;
    const bright=layer===0?'#3A3342':skip>.33?'#594E5F':'#453C49';
    head.grid(10,11,(u,t)=>{
      const w=Math.sin(tau*u),n=Math.cos(tau*u);
      const shape=(1-t**2.15)*(.79+.22*Math.sin(t*Math.PI))+.003;
      const angle=a+width*w*shape+drift*t+curl*Math.sin(t*3.73+phase);
      const arc=mix(begin,end,t),r=Math.sin(arc),y=Math.cos(arc),z=r*Math.cos(angle);
      const h=1.18+5.44*(.895*y+.446*z);
      const p=scalp(Math.atan2(r*Math.sin(angle),.895*z-.446*y),h);
      const axis=unit([p[0],p[1]-1.05,(p[2]+.45)*.77]);
      const lift=.085+layer*.044+.126*t**3+(.39+.12*swing)*t**9+.09*skip*t-.28*smooth(.185,0,t);
      const height=lift+(depth*n-.083*Math.abs(w))*shape;
      const point=add(p,scale(axis,height));
      point[1]+=(.056+.206*smooth(-.7,.8,c))*t**6;
      const light=smooth(.15,.75,n)*smooth(.95,-.48,w+.33*Math.sin(t*5+phase));
      const wash=dye(coal,slate,.49+.216*swing-.37*smooth(.47,.97,t));
      return {p:point,c:dye(wash,bright,light*(.48+.44*t)),art:[.54,0,.074]};
    },true,true);
  }
}

export function hair(head:Sculpt,fasten:Fasten) {
  fade(head);
  crop(fasten([0,1,-.6],0,0,'crop'));
}
