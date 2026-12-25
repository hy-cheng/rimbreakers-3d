import { lock, reflect, type Fasten } from '../mane';
import { add, dot, lerp, mix, scale, tau, tint, unit, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, gold, loft, section, smooth, type Sculpt } from '../sculpt';

const honey={base:tint('#EDA057',gold,.14),light:tint('#FFE2B4',gold,.09),return:'#884622',
  edge:'#4A251E',tip:'#FFE4AC',glint:'#FFF9EB',gloss:.14};
const flax={...honey,base:'#FFC47C',light:'#FFE3B2',return:'#A25E2F',tip:'#FFF0C6'};
const toast={...honey,base:'#AB5D2E',light:'#DF8E47',return:'#5B2F22',tip:'#F5B460',glint:'#FFE2B5'};
const root={...toast,base:'#45251F',light:'#76402A',return:'#301E21',edge:'#251821',tip:'#B45B2A'};

// The cloth slopes down behind the ears. Use the same vault for the dark
// roots and the inside of the wrap, leaving both lobes free for the hoops.
function wrap(head:Sculpt) {
  const form=faceForm(false);
  const middle=(a:number)=>-.35+2.34*Math.cos(a)-.24*Math.cos(a)**2+.11*Math.sin(a+.3);
  const surface=(a:number,h:number,d:number):Point=>{
    const s=Math.sin(a),c=Math.cos(a),[,w,f,b]=section(form.cuts,h);
    const z=c>0?form.z(s*w,h):(f+b+(f-b)*c)/2;
    const r=d*smooth(6.62,6.27,h),pole=smooth(6.62,6.54,h);
    return [(w+r)*s*pole,h+.62*smooth(3.63,6.62,h),mix(-.4,z+r*c,pole)];
  };
  const edge=[[0,2.08],[.71,1.39],[.97,.69],[1.19,-1.53],[1.31,-2.6],
    [1.47,-1.6],[1.68,-1.26],[1.87,-2.16],[2.25,-4.43],[Math.PI,-5.09]];
  head.grid(96,34,(u,v)=>{
    const a=(u-.5)*tau,h=mix(section(edge,Math.abs(a))[1],6.62,v);
    const fold=.5+.5*Math.cos(13*a+1.41*Math.sin(v*9.4)+.4*Math.sin(31*a));
    const d=.25+.16*fold+.49*smooth(2.3,5.6,h)-.53*smooth(.033,0,v);
    return {p:surface(a,h,d),c:dye(root.return,root.light,.63*fold),art:[.29,0,.07]};
  },true);
  // A closed, softly rolled cross section. The lower seam and two broken
  // diagonal folds belong to the band itself and turn with its surface.
  head.grid(128,26,(u,v)=>{
    const a=tau*(u-.5),t=v*tau;
    const h=Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**.69;
    const d=Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**.44;
    const y=middle(a)+h*(.83+.079*Math.cos(a)+.047*Math.cos(4*a));
    const wrinkle=h-.31*Math.sin(a*4+.53)-.09*Math.sin(8*a);
    const shadow=smooth(.39,.04,Math.abs(wrinkle+.26))*(.25+.24*Math.sin(a*5));
    const rim=.72*smooth(.87,1,Math.abs(h));
    const c=dye('#FFF9F7','#9E8F9D',rim+shadow+.21*(1-Math.cos(a))+.21*smooth(-.41,-.85,h));
    const thickness=.424+.255*d-.047*shadow;
    return {p:surface(a,y,thickness),c:dye(c,'#46323B',smooth(.02,-.46,d)),art:[.34,0,.06]};
  },true);
}

// Each path starts in the darker roots. A raised centre plane and a
// narrowing return turn a lock in depth as well as around its curl.
function curl(m:Sculpt,path:Knot[],axis:Point,shade=honey,at=0,thin=true) {
  if(shade===root){
    lock(m,path,shade,{axis,thin,part:.32,edge:.75});
    return;
  }
  // A curl can bank through a half turn. Keep the blond plane on its
  // outside even when the original front of the loft turns underneath.
  const rows=(path.length-1)*(thin?3:5),frames=loft(path,axis,rows);
  const seed=path[1][0]*2.13+path[2][1]*1.53;
  const outward=frames.map(({p:[x,y,z]})=>unit([x,y-.45,z+.56]));
  const paint=(j:number,a:number,raise=0)=>{
    const f=frames[j],t=j/rows,h=Math.sin(a),d=Math.cos(a);
    const q=a+.42*Math.sin(4.97*t+seed)+.49*t;
    const flute=.5+.5*Math.cos(3*q+.49);
    const cut=.046*Math.sin(t*Math.PI)*(flute-.43);
    const p=add(f.p,add(scale(f.w,(f.width*(1+cut)+raise)*h),scale(f.n,(f.depth*(1+cut)+raise)*d)));
    return {p,q,flute,h,d};
  };
  m.grid(thin?14:18,rows,(u,t,_i,j)=>{
    const f=frames[j],{p,q,flute,h,d}=paint(j,tau*u);
    const n=add(scale(f.w,h),scale(f.n,d));
    const radial=dot(n,outward[j]);
    const high=.61*radial+.74*n[1]-.24*n[0]+.26*flute-.22;
    const mid=dye(shade.base,shade.light,.79*smooth(.31,.88,high));
    const base=dye(shade.return,mid,.08+.92*smooth(-.26,.17,high));
    const rim=.68*smooth(.84,1,Math.abs(Math.sin(q)))+.83*smooth(.46,.095,t)
      +.64*smooth(.39,.04,Math.abs(radial));
    const light=at+.043*Math.sin(3*q+seed)+.035*Math.cos(q);
    const shine=at?smooth(.063,.01,Math.abs(t-light))*smooth(.21,.74,high):0;
    const highlight=dye(base,shade.glint,.94*shine);
    const pigment=dye(highlight,shade.edge,rim*(1-.68*smooth(.46,.96,high)));
    return {p,c:pigment,art:[.24+.42*shine,0,shade.gloss]};
  },true);
  if(!at)return;
  // A broken brushstroke stays on the ridge as the ring turns under.
  const j=Math.round(at*rows),f=frames[j],lamp=add(outward[j],[-.26,.53,.04]);
  const centre=Math.atan2(dot(lamp,f.w),dot(lamp,f.n));
  const marks=[0,.27,.35,.89,.17,.31,.32,.58,.16,.07,0];
  m.grid(marks.length-1,1,(u,v,i)=>{
    const a=centre+1.31*(u-.52),w=marks[i];
    const h=rows*(at+.034*Math.sin(4.6*u+seed)+.104*(v-.42)*w);
    const lo=Math.floor(h);
    const p=lerp(paint(lo,a,.021).p,paint(lo+1,a,.021).p,h-lo);
    return {p,c:dye(shade.light,shade.glint,.79*Math.sin(u*Math.PI)),art:[.78,0,.09]};
  });
}

const hook:Knot[]=[
  [0,0,.03,.21,.16],[.77,.51,.58,.79,.63],[1.66,.32,1.16,1.01,.76],
  [2.06,-.61,1.52,.91,.73],[1.61,-1.58,1.76,.69,.57],
  [1.61,-2.41,1.87,.46,.37],[2.24,-2.77,1.96,.24,.17],[3.01,-2.32,2.07,.009,.008]
];
const lift:Knot[]=[
  [0,0,0,.26,.21],[.17,1.18,.54,.84,.61],[-.42,2.02,.84,.86,.66],
  [-1.46,2.47,1.04,.67,.53],[-2.13,3.11,1.22,.46,.34],
  [-1.97,3.78,1.27,.23,.16],[-1.24,4.01,1.34,.009,.007]
];
const flick:Knot[]=[
  [0,0,0,.23,.17],[.91,.37,.36,.66,.53],[1.82,.13,.74,.81,.59],
  [2.61,-.46,1.06,.65,.47],[3.42,-.38,1.29,.43,.32],
  [3.86,.24,1.47,.24,.18],[3.67,.97,1.51,.009,.008]
];
const wave:Knot[]=[
  [0,0,0,.25,.19],[.88,-.49,.66,.94,.69],[1.01,-1.73,1.24,.95,.7],
  [.19,-2.81,1.6,.88,.64],[.22,-3.84,1.86,.71,.56],
  [.94,-4.72,2.1,.56,.39],[1.01,-5.56,2.18,.34,.25],[.48,-6.13,2.3,.009,.008]
];

// Orient each ringlet in its own radial plane, then bank the plane about
// its normal. The pitch and handedness vary between neighbouring curls.
function turn(m:Sculpt,shape:Knot[],p:Point,angle:number,size:number,hand:number,
  bank:number,shade=honey,at=0) {
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),co=Math.cos(bank),si=Math.sin(bank);
  const [x,y,z]=p;
  const path=shape.map(([u,v,r,w,d]):Knot=>{
    const across=(hand*u*co-v*si)*size,up=(v*co+hand*u*si)*size;
    return [x+across*c+r*size*s,y+up,z-across*s+r*size*c,w*size,(d??w)*size];
  });
  curl(m,path,[s,.17,c],shade,at);
}

function brow(head:Sculpt,fringe:Sculpt) {
  // The roots radiate out of the part above the white band. Two short
  // curls turn back over the top hem without reaching the brow.
  for(const s of [-1,1]){
    curl(head,reflect([[.08,2.2,5.03,.26],[.58,3.51,5.2,.93,.68],
      [1.73,4.18,4.72,1.06,.76],[2.94,4.31,3.91,.84,.6],
      [3.84,3.74,3.28,.35,.24],[4.26,3.11,2.66,.01]],s),[.26*s,.39,1],root);
    curl(head,reflect([[1.47,2.19,4.64,.21],[2.59,3.48,4.49,.87,.57],
      [3.89,3.31,3.7,1.14,.67],[4.61,2.01,2.56,.76,.54],
      [4.76,.77,1.99,.21,.17],[4.62,.03,1.65,.012]],s),[.58*s,.12,1],root);
    curl(head,reflect([[4.11,.29,2.04,.27],[4.55,-.98,1.82,.59,.41],
      [4.38,-1.91,1.61,.48,.32],[4.46,-2.55,1.84,.28,.19],
      [4.72,-2.76,2.39,.01]],s),[s,.06,.45],root);
    curl(head,reflect([[4.01,.16,3.35,.17],[4.37,-.68,2.97,.36,.27],
      [4.51,-1.39,2.81,.31,.21],[4.26,-1.98,2.72,.16,.12],
      [4.31,-2.36,3.02,.008]],s),[s,.14,.61],toast);
  }
  curl(fringe,[[-.34,3.29,4.83,.23],[-1.33,4.29,4.96,.62,.48],
    [-2.53,4.23,5.16,.78,.56],[-3.21,3.32,5.16,.66,.49],
    [-3.23,2.45,5.38,.47,.32],[-2.83,2.04,5.61,.26,.19],
    [-2.32,2.13,5.73,.14,.09],[-2.24,2.52,5.79,.008]],[-.29,.33,1],flax,.39,false);
  curl(fringe,[[.36,3.21,4.84,.23],[1.46,4.43,4.77,.79,.61],
    [2.81,4.04,4.99,.81,.61],[3.17,2.89,5.09,.58,.45],
    [2.64,2.26,5.57,.43,.34],[2.48,1.69,5.91,.31,.24],
    [2.87,1.37,5.99,.2,.13],[3.29,1.67,5.81,.01]],[.28,.18,1],honey,.38,false);
}

function crown(head:Sculpt,tuft:Sculpt) {
  turn(tuft,lift,[-.61,4.29,3.56],-9,1.08,1,-.13,flax,.51);
  turn(tuft,lift,[.41,4.04,3.86],11,.94,-1,.12,honey,.43);
  turn(tuft,lift,[-1.92,4.18,2.89],-28,.97,1,.39,honey,.45);
  turn(tuft,lift,[2.08,4.33,2.23],32,1,-1,-.47,flax,.46);
  turn(head,hook,[-.81,5.49,2.74],-24,1.1,-1,.09,honey,.4);
  turn(head,hook,[1.03,5.73,2.52],23,1.15,1,-.09,honey,.43);
  turn(head,lift,[1.37,5.61,-.24],77,.89,1,.23,honey,.38);
  turn(head,lift,[-1.67,5.39,-.71],-73,.96,1,-.34,flax,.38);
  turn(head,lift,[.41,5.16,-2.62],174,.99,-1,-.27,honey,.41);
  turn(head,lift,[1.12,5.16,-2.48],132,.87,1,.29,flax,.46);
  turn(head,lift,[-1.43,4.94,-2.88],-146,.96,-1,-.11,honey,.41);
  turn(head,hook,[.31,6.37,-.31],178,1.16,-1,-.52,honey,.45);
  turn(head,hook,[-.27,6.39,.52],3,1.06,1,.57,honey,.42);
  turn(head,hook,[.04,6.41,-1.83],46,.94,-1,-1.36,honey,.34);
  turn(head,hook,[-1.24,6.14,-.23],-67,.93,1,1.07,flax,.48);
  turn(head,flick,[-.13,5.89,-3.01],151,1.09,1,.26,flax,.42);
  turn(head,flick,[.04,5.73,-3.26],-152,.87,-1,-.26,honey,.47);
  turn(head,flick,[.44,4.44,3.89],27,.94,1,.32,honey,.44);
  turn(head,flick,[-.38,4.74,4.06],-21,.87,-1,-.36,flax,.4);
}

function sides(head:Sculpt,bob:Sculpt,s:number) {
  const curlAt=(m:Sculpt,shape:Knot[],x:number,y:number,z:number,a:number,size:number,
    hand:number,bank:number,shade=honey,at=0)=>
    turn(m,shape,[x*s,y,z],s*a,size,hand*s,bank*s,shade,at);
  const liftY=s>0?.28:-.26;
  curlAt(head,lift,3.98,3.31+liftY,1.82,45,.95,-1,-.53,honey,.43);
  curlAt(head,hook,3.53,4.64,.78,52,1.11,1,-.39,flax,.44);
  curlAt(head,hook,4.01,3.59+liftY,2.08,74,.93,-1,.46,honey,.37);
  curlAt(head,hook,3.32,4.86,-1.77,84,1.14,1,.42,honey,.39);
  curlAt(head,lift,4.17,2.82,-1.39,105,.96,1,.48,flax,.51);
  curlAt(head,hook,3.47,4.49,-3.34,116,1.11,-1,-.34,honey,.47);
  curlAt(head,hook,4.42,2.17,.37,73,.93,1,.24,honey,.41);
  curlAt(head,flick,3.41,3.91+liftY,2.67,51,1.12,1,.33,flax,.39);
  curlAt(bob,flick,4.21,2.51-liftY,1.27,-8,.98,1,-.28,honey,.48);
  curlAt(bob,flick,4.61,.49+liftY,1.37,49,.87,1,-.17,honey,.42);
  curlAt(bob,hook,4.39,2.42+liftY,-1.87,117,1.15,1,.34,flax,.38);
  curlAt(bob,hook,4.12,1.05,-2.29,102,.93,-1,.46,honey,.48);
  curlAt(bob,hook,3.91,.96+liftY,-3.29,126,1.07,1,.11,honey,.44);
  curlAt(bob,hook,3.82,-1.64,-2.36,104,.83,1,-.19,toast);
  curlAt(bob,hook,3.22,-2.71,-2.19,116,.72,1,-.14,honey,.37);
  curlAt(head,flick,3.13,3.8-liftY,-3.61,134,1.13,-1,-.13,honey,.38);
  curlAt(bob,flick,4.06,1.44+liftY,-2.93,193,1.04,-1,.09,flax,.43);
  curlAt(bob,flick,3.87,-.13+liftY,-2.69,143,.86,-1,.19,honey,.4);
  curl(head,reflect([[3.02,4.33,.27,.31],[4.13,5.61,-.84,.91,.71],
    [4.77,6.81,-.48,.86,.69],[5.22,7.12,.51,.81,.67],
    [5.62,6.73,1.52,.52,.39],[5.96,6.44,2.41,.34,.22],
    [6.04,6.57,3.03,.17,.11],[5.93,7.11,3.39,.01]],s),[s,.36,.28],honey,.47);
  curl(bob,reflect([[3.19,-2.33,-2.06,.21],[4.03,-2.19,-3.06,.61,.44],
    [4.47,-2.74,-3.81,.66,.53],[4.46,-3.48,-3.92,.55,.41],
    [4.37,-4.03,-3.4,.38,.29],[4.41,-4.45,-2.81,.19,.14],
    [4.55,-4.91,-2.63,.01]],s),[s,-.11,-.28],honey,.4);
}

function back(head:Sculpt,bob:Sculpt) {
  // One long reverse S interrupts the centre of the rear band. Leave
  // broad spans of white visible either side of the dark crossing.
  turn(head,hook,[.12,5.52,-3.19],146,1.18,-1,.29,flax,.43);
  turn(head,hook,[-.24,5.34,-3.72],-146,1.09,1,-.28,honey,.41);
  turn(head,hook,[2.91,4.26,-3.39],132,1.13,1,.32,honey,.37);
  turn(head,hook,[-3.02,4.14,-3.42],-134,1.07,-1,-.37,flax,.41);
  turn(head,hook,[.11,4.71,-4.47],165,1.21,-1,.72,honey,.45);
  turn(head,hook,[-.39,4.52,-4.48],-168,1.21,1,-.77,honey,.39);
  turn(bob,wave,[2.34,3.68,-4.55],154,.96,-1,.31,honey,.37);
  turn(bob,wave,[-2.38,3.39,-4.53],-156,.91,1,-.28,flax,.32);
  turn(bob,wave,[.36,3.65,-5.31],178,1.17,1,.18,honey,.39);
  turn(bob,wave,[-.93,3.96,-5.42],-164,.93,-1,.08,honey,.42);
  turn(bob,wave,[1.52,4.03,-5.26],166,1.03,1,-.07,flax,.38);
  turn(bob,hook,[.61,4.84,-5.11],174,1.25,-1,.37,honey,.4);
  turn(head,hook,[.67,5.26,-4.61],-176,1.14,1,-.48,flax,.38);
  turn(bob,wave,[-.26,4.62,-5.41],178,.99,1,-.11,flax,.39);
  for(const s of [-1,1]){
    turn(bob,hook,[2.49*s,-3.07,-3.39],146*s,.78,-s,.31*s,toast);
    turn(bob,hook,[1.47*s,-3.76,-4.62],159*s,.71,s,.11*s,honey,.4);
  }
  // Bank the nape curls around the neck. Each tip changes depth as it
  // turns, so the profile keeps the same hooks as the rear view.
  curl(bob,[[-1.22,-3.04,-4.01,.17],[-2.08,-3.42,-5.06,.57,.46],
    [-2.32,-4.28,-5.57,.64,.51],[-1.94,-5.17,-5.18,.54,.42],
    [-1.89,-5.82,-4.55,.38,.32],[-2.27,-6.17,-4.5,.22,.16],
    [-2.7,-6.18,-5.12,.009]],[-.71,-.15,-1],honey,.38);
  curl(bob,[[.58,-3.03,-4.21,.21],[1.32,-3.62,-5.44,.64,.51],
    [2.14,-4.37,-5.61,.76,.59],[2.09,-5.22,-5.03,.57,.45],
    [1.65,-5.48,-4.53,.4,.28],[1.7,-5.89,-4.04,.22,.15],
    [2.17,-6.34,-4.16,.01]],[.57,-.09,-1],toast);
  curl(bob,[[.86,-3.36,-4.92,.2],[-.15,-3.55,-6.11,.73,.56],
    [-.83,-4.49,-6.87,.78,.63],[-.52,-5.39,-6.62,.69,.49],
    [.19,-5.97,-6.06,.46,.34],[.52,-6.46,-6.34,.28,.19],
    [.34,-6.65,-6.95,.14,.1],[-.39,-6.48,-7.48,.009]],[.28,-.21,-1],honey,.34);
}

export function hair(head:Sculpt,fasten:Fasten) {
  wrap(head);
  brow(head,fasten([-1.28,5.91,3.41],0,0,'fringe'));
  crown(head,fasten([-1.34,6.61,2.36],0,0,'crest'));
  const bob=fasten([0,2.2,-1.3],0,0,'bob');
  for(const side of [-1,1])sides(head,bob,side);
  back(head,bob);
}
