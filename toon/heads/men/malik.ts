import type { Fasten } from '../mane';
import { add, dot, lerp, mix, scale, sub, tau, unit, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, loft, section, smooth, type Sculpt } from '../sculpt';

const coal='#180F17',bark='#39262A',warm='#65483F';
const knot:Point=[0,4.49,-5.82];
const along:Point=[0,.51,-.86],across:Point=[0,.86,.51];
const seat=(x:number,h:number,d:number):Point=>add(knot,add([x,0,0],add(scale(across,h),scale(along,d))));

function undercut(head:Sculpt){
  const form=faceForm(false);
  const rim=[[0,2.19],[.34,2.45],[.7,2.64],[.83,2.58],[.91,1.16],[1.09,.45],
    [1.19,-.06],[1.282,-2.69],[1.39,-2.12],[1.58,-1.06],[1.85,-1.51],
    [2.15,-3.29],[2.58,-4.18],[Math.PI,-4.67]];
  head.grid(152,42,(u,t,i,j)=>{
    const a=(u-.5)*tau,c=Math.cos(a),s=Math.sin(a);
    const edge=section(rim,Math.abs(a))[1];
    const y=mix(edge,6.62,t),[,w,f,b]=section(form.cuts,y);
    const z=c>0?form.z(w*s,y):(b+f+(f-b)*c)*.5;
    const grow=smooth(.12,4.32,y);
    const pad=(.147+.155*grow+.204*s*s*smooth(-1.18,-3.12,y)-.49*smooth(.034,0,t))*smooth(6.62,6.19,y);
    const grain=Math.cos(673.47*i+324.31*j)*Math.sin(43.5*i-53.481*j);
    const h=y-.86*c+.152*grain;
    const close=dye('#A4593D','#492829',smooth(-3.51,.49,h));
    const c0=dye(close,coal,smooth(-.12,1.95,h));
    return {p:[(w+pad)*s,y+.22*grow,z+c*pad],c:c0,art:[.68,0,.05]};
  },true);
}

// Seat the narrow, squared sideburn immediately in front of the tragus.
// Follow the fitted cheek into the beard, turning under at the lower edge.
function sideburns(head:Sculpt) {
  const cuts=[[-5.81,3.37,2.49,2.72,1.04,.18],[-5.29,3.764,1.65,3.57,1.3,.44],
    [-4.956,3.876,1.186,4.032,1.41,.498],[-4.17,3.932,.339,4.797,1.42,.425],
    [-3.3,4.235,-.07,5.24,1.52,.362],[-2.18,4.342,-.395,5.565,1.67,.334],
    [-1.2,4.5,-.47,5.69,1.75,.494]];
  for(const s of [-1,1])head.grid(12,44,(u,t,_i,j)=>{
    const y=mix(-1.41,-5.77,t),[,w,center,r,z0,half]=section(cuts,y);
    const edge=.055*Math.sin(18.39*j)+.031*Math.cos(2.17*j);
    const z=z0+(2*u-1)*(half+edge);
    const q=(z-center)/r,c=q>0?q**1.53:q;
    const pad=.109+.099*smooth(-2.58,-1.73,y)-.142*(2*u-1)**8-.235*smooth(-5.15,-5.61,y);
    const x=w*Math.sqrt(1-c*c)+pad;
    const tone=dye('#93604A','#33232A',smooth(-1.41,-2.79,y)+.053*Math.sin(7.34*j+2*u));
    return {p:[x*s,y,z],c:tone,art:[.53,0,.047]};
  },false,s<0);
}

// A loc keeps its cross-section right up to the rolled end. The small
// irregular ridges and broken light follow the curve in head space.
function loc(head:Sculpt,path:Knot[],axis:Point,phase:number,free=false){
  const steps=(path.length-1)*(free?7:5),frames=loft(path,axis,steps);
  const end=frames[steps],dir=unit(sub(end.p,frames[steps-1].p));
  const source:Point=free?[-.42,.79,-.45]:[-.39,.84,.37];
  head.grid(14,steps+(free?4:0),(u,_t,_i,j)=>{
    const f=frames[Math.min(j,steps)],a=tau*u,t=j/steps;
    const turn=Math.max(0,j-steps)*.39265;
    const s=Math.sin(a),c=Math.cos(a),h=Math.cos(turn);
    const strand=add(scale(f.w,s),scale(f.n,c));
    const n=add(scale(strand,h),scale(dir,Math.sin(turn)));
    const ripple=Math.sin(t*53+phase+2*a)+.57*Math.cos(91*t-3*a+phase);
    const rough=1+.032*ripple+.026*Math.sin(3*a+11*t);
    const radial=add(scale(f.w,s*f.width),scale(f.n,c*f.depth));
    const p=add(add(f.p,scale(radial,h*rough)),scale(dir,Math.sin(turn)*f.width));
    const light=dot(source,n)+.09*ripple;
    const body=dye(coal,bark,smooth(-.62,.24,light));
    const plane=dye(body,warm,smooth(.27,.93,light)*(.63+.17*Math.sin(phase+4*t)));
    const hit=smooth(.82,.96,light)*smooth(.41,1.12,ripple)*(.51+.39*Math.cos(phase+16*t));
    return {p,n,c:dye(plane,'#B98B73',hit*.64),art:[.61,0,.093]};
  },true);
}

function rows(head:Sculpt){
  loc(head,[[0,2.13,4.86,.05],[.04,3.69,4.64,.61,.46],[.08,5.35,3.28,.69,.51],
    [.04,6.8,1.06,.76,.56],[-.09,6.96,-1.17,.74,.56],[-.08,6.41,-3.14,.71,.55],
    [...seat(0,1.29,-.16),.48]],[0,.4,1],.42);
  for(const s of [-1,1]){
    const bank=(p:Knot[],x:number,h:number,phase:number)=>{
      const pts=p.map(([x,y,z,w,d]):Knot=>[x*s,y,z,w,d]);
      pts.push([...seat(s*x,h,-.15),.41]);
      loc(head,pts,[.27*s,.35,1],phase+s*.51);
    };
    bank([[.86,2.26,4.83,.07],[1.16,3.57,4.55,.62,.45],[1.23,5.33,3.14,.69,.51],
      [1.3,6.52,1.15,.76,.61],[1.31,6.78,-1.07,.78,.6],[1.04,6.35,-3.39,.72,.54]],.76,1.09,1.2);
    bank([[1.79,2.31,4.61,.065],[2.31,3.45,4.08,.69,.53],[2.55,4.97,2.83,.73,.56],
      [2.69,6.02,.82,.81,.58],[2.48,6.32,-1.49,.76,.59],[2.15,5.76,-3.46,.71,.56]],1.18,.64,2.4);
    bank([[2.66,2.43,4.18,.069],[3.22,3.32,3.52,.64,.53],[3.74,4.43,2.07,.73,.59],
      [3.86,4.86,-.21,.77,.62],[3.63,5.08,-2.41,.78,.59],[2.57,4.82,-4.06,.62,.5]],1.42,.01,3.3);
    bank([[3.36,2.23,3.84,.051],[3.89,2.71,3.08,.58,.43],[4.51,3.35,1.45,.69,.55],
      [4.69,3.53,-.33,.71,.54],[4.31,3.63,-2.66,.75,.58],[2.85,3.76,-4.37,.59,.49]],1.22,-.58,4.8);
    bank([[3.9,1.53,3.29,.045],[4.34,1.95,2.76,.44,.36],[4.86,2.25,.96,.61,.46],
      [4.95,2.27,-1.17,.65,.49],[4.4,2.31,-3.32,.63,.52],[2.77,2.62,-4.71,.55,.46]],.86,-1.16,5.7);
  }
}

// Two turns of scarlet cloth. The ends curl inward to a dark seat under
// the fan, keeping a continuous red edge through profile and rear views.
function wrap(head:Sculpt){
  const cuts=[
    [-.71,.02,0],[-.68,1.81,.17],[-.54,2.06,.68],[-.38,2.19,.96],[-.15,2.17,.91],
    [-.06,2.09,.41],[.027,2.16,.93],[.25,2.2,1],[.46,2.08,.83],[.55,1.88,.63],[.58,1.59,.14],[.59,.02,0]
  ];
  head.grid(64,30,(u,t)=>{
    const a=tau*u,d=mix(-.71,.59,t),[,r,tone]=section(cuts,d);
    const x=Math.sin(a),y=Math.cos(a);
    const light=smooth(-.83,.71,y-.28*x);
    const crimson=dye('#790F24','#FA3542',.12+.82*light);
    const satin=smooth(.099,.01,Math.abs(d-.19+.071*x))*smooth(.25,.97,y-.14*x);
    const red=dye(crimson,'#FF9483',.64*satin);
    const p=seat(x*r*1.35,y*r*1.061,1.2*d+.086*Math.sin(2*a+.56));
    const fold=smooth(.05,1,y)*smooth(.04,2.05,r);
    p[2]-=fold*(1.24+.47*d);
    p[1]+=.09*fold;
    return {p,c:dye(coal,red,tone),art:[.52,0,.17]};
  },true);
}

function fan(tail:Sculpt){
  // Spread from a compressed socket. The lifted outer arcs and the
  // heavier hanging middle locks have different lengths and fall lines.
  const sweep=(x:number,h:number,r:number,p:Point,q:Point,b:Point,phase:number)=>{
    const lifted=h>.78;
    const root=seat(x,h,lifted?-.47:.09);
    const throat=lifted?seat(x*1.1,h+1.14,-.26):lerp(root,p,.34);
    loc(tail,[[...root,.291],[...throat,.39],[...p,r*.96],[...q,r],[...b,r*.91]],[0,.86,.51],phase,true);
  };
  for(const s of [-1,1]){
    const k=s<0?.21:-.18;
    const lane=(x:number,h:number,r:number,p:Point,q:Point,b:Point,i:number)=>{
      const spread=([x,y,z]:Point):Point=>[s*(x+k*Math.sin(i)),y+k*Math.cos(i*4),z-k*Math.sin(2.6*i)];
      sweep(x*s,h,r,spread(p),spread(q),spread(b),i+2.13*s);
    };
    lane(.49,1.19,.57,[1.28,7.81,-6.71],[2.18,8.87,-8.87],[3.63,9.06,-10.65],1);
    lane(1.04,.82,.59,[2.66,7.09,-6.93],[4.52,7.56,-9.67],[6.31,6.97,-12.18],2);
    lane(1.23,.24,.62,[3.54,5.35,-7.81],[6.19,5.28,-10.02],[7.87,3.33,-12.08],3);
    lane(1.25,-.36,.58,[3.36,4.51,-7.59],[5.94,3.04,-8.34],[7.73,-.11,-8.69],4);
    lane(1.01,-.91,.62,[2.82,3.56,-7.97],[4.67,1.07,-8.35],[5.95,-2.26,-8.03],5);
    lane(.54,-1.23,.59,[1.67,2.29,-7.26],[2.48,-1.16,-7.23],[3.18,-3.89,-7.11],6);
    lane(.37,.56,.59,[1.94,5.27,-9.59],[3.71,4.87,-12.45],[5.12,2.94,-14.37],7);
    lane(.73,-.12,.62,[2.44,4.72,-9.33],[4.16,2.21,-11.35],[4.68,-.75,-12.06],8);
    lane(.32,-.65,.62,[1.05,3.27,-9.23],[1.43,.36,-10.93],[1.68,-3.31+k*3,-10.52],9);
  }
  sweep(.02,.02,.625,[.13,4.56,-9.14],[-.31,3.12,-12.26],[-.46,-1.29,-13.32],.2);
  sweep(.03,-1.12,.61,[.11,2.27,-8.23],[-.11,-1.29,-9.22],[.27,-5.68,-9.56],2.84);
}

export function hair(head:Sculpt,fasten:Fasten){
  undercut(head);
  sideburns(head);
  rows(head);
  wrap(head);
  // The short-hair mount keeps the upper fan tight to the cloth and lets
  // the lower ends lag independently of the scalp on a change of heading.
  fan(fasten([0,2.2,-1.3],.19,0,'bob'));
}
