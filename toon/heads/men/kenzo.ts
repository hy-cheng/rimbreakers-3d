import { reflect, type Fasten } from '../mane';
import { add, cross, dot, mix, scale, sub, tau, unit, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, loft, section, smooth, type Sculpt } from '../sculpt';

const black='#120F19',ink='#241F2D',light='#483C4A';
const knot:Point=[0,-2.48,-6.34];
const rear:Point=[0,.1,-1];

// Leave a warm part between actual woven ridges. A dark taper sits ahead
// of the ear, low enough to meet the temple arm of the lime frames.
function lining(head:Sculpt){
  const form=faceForm(false);
  const edge=[[0,2.14],[.41,2.38],[.68,2.29],[.84,1.84],[.96,.92],[1.08,.57],
    [1.16,-.27],[1.25,-2.14],[1.33,-2.62],[1.49,-1.27],[1.7,-1.02],
    [1.91,-1.92],[2.19,-3.89],[2.48,-4.7],[Math.PI,-5.04]];
  head.grid(132,37,(u,t)=>{
    const a=(u-.5)*tau,c=Math.cos(a),s=Math.sin(a);
    const root=section(edge,Math.abs(a))[1],y=mix(root,6.62,t);
    const [,w,f,b]=section(form.cuts,y),z=c>0?form.z(w*s,y):(b+f+(f-b)*c)*.5;
    const pad=(.128+.035*s*s*smooth(-1.2,-3,y)-.29*smooth(.036,0,t))*smooth(6.62,6.25,y);
    const shade=smooth(.26,-1.24,y)+.33*smooth(-.17,-.94,c);
    const tint=dye('#AB5D3E','#603325',shade);
    const dark=smooth(-.19,-1.43,y)+smooth(1.19,1.54,Math.abs(a))*smooth(.53,-.53,y);
    return {p:[(w+pad)*s,y+.12*smooth(2,6.62,y),z+c*pad],c:dye(tint,ink,dark*smooth(-5.1,-3.25,y)),art:[.59,0,.04]};
  },true);
}

// Three plies cross in alternating depth. The root plane follows the vault
// through the bend over the crown. A hanging plait transports its own frame.
function braid(m:Sculpt,path:Knot[],turns:number,phase:number,free=false){
  const pitch=turns*(free?1.084:1.27);
  const rows=Math.ceil(pitch*17),frames=loft(path,rear,rows);
  if(!free)frames.forEach((f,i)=>{
    const tangent=unit(sub(frames[Math.min(i+1,rows)].p,frames[Math.max(0,i-1)].p));
    const outward:Point=[f.p[0],.84*(f.p[1]-.31),.73*(f.p[2]+.46)];
    f.w=unit(cross(tangent,outward));
    f.n=unit(cross(f.w,tangent));
    f.width*=.947+.203*smooth(2.3,4.59,Math.abs(f.p[0]))+.042*smooth(.2,.67,f.p[2]);
    f.p=add(f.p,scale(f.n,.041-.116*smooth(.092,0,i/rows)));
  });
  if(!free){
    // The pulled-in base meets the tip on the hairline. It fills the
    // trough under the crossings without painting over the part.
    m.grid(8,rows,(u,t,_i,j)=>{
      const f=frames[j],v=tau*u;
      const h=(f.width*(.951+.55*smooth(.16,.02,t))+.035*smooth(.16,.02,t))*Math.sin(v);
      const d=(.74*f.depth+.041)*Math.cos(v)-.063;
      return {p:add(f.p,add(scale(f.w,h),scale(f.n,d))),c:black,art:[.79,0,.043]};
    },true);
  }
  for(let strand=0;strand<3;strand++){
    m.grid(8,rows,(u,t,_i,j)=>{
      const f=frames[j],a=tau*u,q=tau*(t*pitch+strand/3)+phase;
      const s=Math.sin(a),c=Math.cos(a),swing=Math.sin(q),rise=-Math.sin(2*q);
      const side=f.width*((free?.42:.472)*swing+(free?.631:.555)*s),depth=f.depth*(.43*rise+.604*c);
      const p=add(f.p,add(scale(f.w,side),scale(f.n,depth)));
      const n=add(scale(f.w,s),scale(f.n,c));
      const over=.64*s*swing+.85*c*rise;
      const top=dot(n,[-.28,.78,free?-.51:.24])+.25*rise+.12*c;
      const base=dye(black,ink,smooth(-.56,.11,over));
      const washed=dye(base,light,smooth(-.24,.82,top)*smooth(-.38,.28,over));
      const glint=smooth(.72,.985,Math.sin(2*q+3.45+.45*s))*smooth(.21,.85,top)*smooth(.09,.5,over);
      return {p,n,c:dye(washed,'#B5A1A7',glint*.23),art:[.65,0,.097]};
    },true);
  }
}

function cornrows(head:Sculpt){
  braid(head,[[0,2.04,5.05,.056,.034],[0,3.42,4.85,.56,.41],[0,5.49,2.97,.7,.5],
    [0,6.59,.73,.74,.54],[0,6.61,-1.68,.74,.54],[0,5.64,-3.96,.72,.52],
    [0,3.78,-5.62,.67,.51],[0,1.39,-6.37,.57,.47],[0,-.61,-6.49,.45,.39],
    [0,-2.47,-6.32,.25,.23]],3.62,.94);
  for(const s of [-1,1]){
    const row=(p:Knot[],turns:number,phase:number)=>braid(head,reflect(p,s),turns,phase+s*.17);
    row([[1.06,2.16,4.96,.037,.024],[1.27,3.5,4.59,.54,.39],[1.48,5.39,2.87,.63,.49],
      [1.62,6.4,.53,.69,.54],[1.63,6.35,-1.76,.7,.54],[1.62,5.37,-3.97,.68,.52],
      [1.47,3.55,-5.45,.63,.47],[1.19,1.25,-6.14,.54,.45],[.83,-.59,-6.35,.43,.39],
      [.29,-2.45,-6.32,.24,.23]],3.58,.48);
    row([[2.09,2.32,4.64,.034],[2.46,3.51,4.03,.52,.4],[2.85,4.88,2.54,.66,.49],
      [3.02,5.62,.31,.68,.51],[3.04,5.49,-1.78,.67,.52],[2.96,4.48,-3.82,.66,.46],
      [2.71,2.89,-5.04,.59,.42],[2.17,1.04,-5.83,.51,.39],[1.46,-.72,-6.15,.41,.38],
      [.51,-2.49,-6.34,.22]],3.28,1.16);
    row([[2.99,2.02,4.19,.041],[3.51,2.97,3.58,.49,.36],[3.94,3.98,2.03,.6,.44],
      [4.08,4.37,.17,.64,.46],[4.04,4.11,-1.97,.61,.48],[3.87,3.01,-3.63,.57,.44],
      [3.51,1.51,-4.65,.49,.41],[2.72,-.21,-5.37,.45,.38],[1.59,-1.48,-6.03,.37,.34],
      [.64,-2.51,-6.32,.2]],2.91,.33);
    row([[3.59,.99,3.86,.038],[4.12,1.83,3.06,.49,.36],[4.54,2.57,1.37,.55,.43],
      [4.77,2.75,-.41,.61,.45],[4.68,2.36,-2.16,.59,.46],[4.32,1.25,-3.44,.53,.42],
      [3.87,.01,-4.41,.51,.38],[2.97,-1.19,-5.21,.43,.34],[1.81,-1.94,-5.83,.34,.31],
      [.67,-2.55,-6.33,.19]],2.64,1.05);
    row([[3.95,-.06,3.21,.026],[4.48,.56,2.51,.427,.34],[4.87,1.02,.93,.527,.38],
      [4.97,.91,-.74,.56,.4],[4.76,.51,-2.24,.53,.39],[4.28,-.63,-3.49,.48,.37],
      [3.52,-1.53,-4.52,.44,.36],[2.28,-2.14,-5.39,.37,.33],[.68,-2.59,-6.21,.19]],2.37,.79);
    row([[4.13,-1.19,2.22,.04],[4.69,-.47,.94,.39,.31],[4.78,-.44,-.73,.48,.36],
      [4.48,-.88,-2.41,.46,.37],[3.83,-1.83,-3.69,.42,.34],[2.54,-2.57,-5.04,.39,.32],
      [.68,-2.63,-6.23,.18]],1.96,.57);
    row([[4.08,-2.19,-1.04,.041],[4.05,-2.04,-2.35,.4,.29],[3.37,-2.81,-3.74,.42,.33],
      [2.29,-3.14,-4.91,.36,.31],[.64,-2.79,-6.05,.17]],1.38,1.12);
    row([[3.49,-3.53,-1.95,.027],[3.04,-3.68,-3.21,.33,.29],[2.05,-3.88,-4.35,.34,.28],
      [.64,-3.03,-5.83,.17]],1.12,.38);
  }
}

function binding(m:Sculpt,where:Point,forward:Point,rx:number,ry:number,d:number){
  const side=unit(cross(forward,[0,1,0])),up=unit(cross(side,forward));
  m.grid(32,18,(u,v)=>{
    const a=tau*u,c=Math.cos(a),s=Math.sin(a);
    const ridge=.5+.5*Math.sin(v*17+.36*s),r=.003+(.9+.105*ridge)*smooth(0,.16,v)*smooth(1,.84,v);
    const p=add(where,add(add(scale(side,rx*s*r),scale(up,ry*c*r)),scale(forward,d*(2*v-1))));
    const tint=dye(black,light,(.43+.43*c)*ridge);
    return {p,c:tint,art:[.61,0,.143]};
  },true);
}

function tails(tail:Sculpt){
  for(const i of [-2,-1,0,1,2]){
    const u=i*.5,w=Math.abs(u),x=3.43*u;
    // Keep the three inner ends out over the high collar as the head
    // tilts back. The outer pair set the original width and fall line.
    const end:Point=[x,-6.29+.7*w*w+.17*u,-9.31-.9*w+.14*u];
    const mid:Point=[x*.73,-4.16+.92*w,-8.31-.64*w];
    const dir=unit(sub(end,mid));
    braid(tail,[[.31*i,-2.63,-6.36,.24],[.64*i,-3.03+.31*w,-7.34,.48],
      [...mid,.525],[...add(end,scale(dir,-1.15)),.459],[...end,.257]],1.4+.14*w,.71*i,true);
    binding(tail,end,dir,.319,.291,.218);
    const far=add(end,scale(dir,1.01));
    for(let j=-2;j<=2;j++){
      const p=add(far,[.191*j,.094*Math.abs(j),.156*Math.cos(4*j+i)]);
      tail.tube([[...end,.144],[...add(add(end,scale(dir,.58)),[.124*j,0,.06*Math.sin(j)]),.19],
        [...p,.137],[...add(p,scale(dir,.127+.087*Math.cos(j))),.017]],j%2?ink:'#382E3E',[.64,0,.074],rear,3,7);
    }
  }
}

export function hair(head:Sculpt,fasten:Fasten){
  lining(head);
  cornrows(head);
  binding(head,knot,[0,-.531,-.847],1.35,.92,.561);
  tails(fasten([0,2.2,-1.3],.18,0,'bob'));
}
