import { lock, reflect, type Fasten } from '../mane';
import { mix, tau, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, section, smooth, type Sculpt } from '../sculpt';

const aubergine={
  base:'#40204B',light:'#653065',return:'#251431',edge:'#170D24',
  tip:'#884482',glint:'#F888F0',gloss:.144
};
const dusk={...aubergine,base:'#321937',light:'#502452',return:'#1D102C'};
const wine={...aubergine,base:'#51244E',light:'#84387B',glint:'#FFA0FA'};
const rear:Point=[0,0,-1];

function sweep(m:Sculpt,path:Knot[],axis:Point,shine=0,shade=aubergine,thin=false,tilt=.067){
  lock(m,path,shade,{axis,thin,part:.48,edge:.83,
    light:shine?[shine,.155,tilt]:undefined,gleam:[.93,-.82,.68]});
}

// The rear is pulled into a low V. The outer lock doubles back over the
// smaller folds, framing the ear before it disappears under the bow.
function gather(m:Sculpt){
  // Follow the broader front quarter of the actual skull all the way to
  // the swept hairline. A circular cap left a pale triangle in the part.
  const form=faceForm(false);
  m.grid(104,36,(u,t)=>{
    const a=tau*u,s=Math.sin(a),c=Math.cos(a);
    const start=c>0?-.97+4.29*c**1.05-.44*s:-.97+3.84*c;
    const y=mix(start,6.614,t),[,w,f,b]=section(form.cuts,y);
    const out=.31+.15*smooth(1.3,4.8,y)-.36*smooth(.059,0,t);
    const z=c>0?form.z(s*w,y):.5*(b+f+c*(f-b));
    const taper=smooth(6.62,6.21,y);
    return {p:[(w+out*taper)*s,y+.54*smooth(3.6,6.61,y),z+out*c*taper],
      c:dye(dusk.return,aubergine.base,.34+.31*Math.cos(a*11+3*t)),art:[.32,0,.086]};
  },true);
  // A continuous turned-under edge behind the ears. Tuck the last
  // course inside the moving gather so neither side of the bow is open.
  m.grid(54,18,(u,t)=>{
    const a=mix(1.69,4.59,u),s=Math.sin(a),c=Math.cos(a);
    const w=mix(1.51,5.47,1-(1-t)**4.48);
    const y=mix(-5.87+.21*c,-.68,t);
    return {p:[s*w,y,-4.82+3.8*Math.sin(t*Math.PI*.5)+c*(1.27+4.07*t)],c:dusk.return,art:[.33,0,.068]};
  });
  sweep(m,[[-1.31,7.21,1.57,.31,.23],[1.41,6.67,2.11,1.29,.61],
    [3.38,5.13,2.69,1.48,.73],[4.76,3.26,2.41,1.32,.67],
    [5.62,1.22,1.17,.96,.51],[5.49,-.14,.37,.019]],[.37,.84,.79],.358);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const a=.193+i*.406,x=Math.sin(a),z=-Math.cos(a);
      const arc=(r:number,y:number,w:number,d:number,k=1):Knot=>
        [x*r*k*s,y,-.48+z*r-(1-k)*4.98,w,d];
      const path:Knot[]=[
        [-.96+.76*x*s,7.09,.15,.21,.17],arc(3.3,6.37,1.05,.56),
        arc(5.22,4.64,1.38,.77),arc(6.05,1.99,1.58,.87),
        arc(6.15,-.44-.63*x,1.67,.86,.91),arc(5.99,-2.62-.36*x,1.29,.78,.69),
        arc(5.53,-4.23,.93,.56,.39),[.38*s,-5.69,-5.98,.08,.061]
      ];
      sweep(m,path,[x*s,.54,z],i===0?.39:i%2?.29:0,i===3?dusk:aubergine,i===4,-.086*s);
    }
    sweep(m,reflect([[1.23,6.71,.8,.36,.25],[3.83,5.39,.45,1.39,.7],
      [5.42,3.12,-1.51,1.22,.61],[5.64,1.08,-3.28,1.17,.64],
      [4.39,-.69,-5.14,.99,.5],[2.07,-2.28,-6.66,.7,.41],
      [.94,-3.51,-6.71,.34,.22],[.46,-5.01,-6.03,.014]],s),[s,.65,-.55],.32);
    sweep(m,reflect([[4.61,3.41,1.01,.37,.22],[5.95,1.18,.08,.73,.53],
      [6.16,-1.95,-1.09,.89,.57],[5.67,-3.61,-2.31,.7,.36],[4.23,-4.73,-3.63,.37,.23],
      [2.1,-5.31,-5.11,.022]],s),[s,.11,.32],.39,dusk);
    sweep(m,reflect([[4.96,.03,-1.22,.39,.31],[5.29,-2.08,-1.99,1.01,.69],
      [4.96,-3.65,-2.95,.99,.61],[4.01,-4.73,-3.99,.86,.49],
      [2.39,-5.33,-5.16,.58,.34],[1.06,-5.68,-5.73,.013]],s),[.89*s,.07,-.58],0,dusk);
    sweep(m,reflect([[4.13,4.11,1.17,.18],[6.43,1.03,.27,.21,.15],
      [6.91,-1.61,-.4,.13,.085],[6.11,-3.78,-.91,.085,.053],
      [4.56,-4.57,-1.29,.009]],s),[s,.22,.61],0,wine,true);
  }
}

// The knot, loops and forked ribbon ends are on the same chain as the
// gathered length. A folded cloth return keeps the silhouette from
// flattening when the camera passes behind the athlete.
function bow(m:Sculpt){
  const navy='#192346',blue='#385596',rim='#6F91D8';
  m.oval([0,-5.91,-6.37],[1.39,.57,1.29],navy,[.28,0,.087]);
  for(const s of [-1,1]){
    m.grid(16,17,(u,t)=>{
      const a=tau*u,h=Math.sin(a),d=Math.cos(a);
      const ridge=Math.sin(3.63*h+.69*t);
      const y=-5.96-.31*t+.146*Math.sin(t*Math.PI);
      const x=.09+t*1.84-.14*t*t*h;
      const fold=smooth(.79,1,t);
      const out=(.26-.258*fold)*d+.052*ridge-.18*fold;
      const paint=dye(navy,blue,smooth(-.55,.8,d)*(.72+.36*ridge));
      return {p:[s*x,y+(.216+.32*t)*h,-7.59+.24*t-out],
        c:dye(paint,rim,.43*smooth(.23,.95,h)*smooth(-.1,.42,d)),art:[.37,0,.097]};
    },true,s<0);
    m.grid(12,12,(u,t)=>{
      const h=u*2-1,v=t*(1-.18*(1-Math.abs(h))*t*t);
      const light=.53+.36*Math.sin(3.72*h+.69*t)-.32*smooth(.69,1,Math.abs(h));
      return {p:[s*(.21+1.16*v+.31*h),-6.07-1.63*v+.215*h,
        -7.58-.53*v+.11*h*h-.34*Math.sin(2.7*v)],c:dye(navy,blue,light),art:[.37,0,.041]};
    },false,s<0);
  }
  m.oval([0,-5.98,-7.78],[.334,.385,.256],blue,[.38,0,.09],18,11);
  m.tube([[-.19,-6.26,-7.92,.008],[-.17,-5.97,-8.01,.052],[-.12,-5.64,-7.91,.007]],
    rim,[.61,0,.072],rear,4,6);
}

function ponytail(m:Sculpt){
  // Carry the upper gather inside the fixed hair through the first bend.
  // Both outside panels taper under the cloth before the tail flares.
  m.tube([[0,.95,-4.51,3.19,1.49],[0,-2.03,-5.13,3.87,1.63],
    [0,-4.21,-5.43,2.98,1.41],[0,-5.93,-6.27,1.17,1.07],
    [.16,-7.11,-6.93,1.24,1.02]],dusk.return,[.32,0,.08],rear,6,22);
  for(const s of [-1,1]){
    sweep(m,reflect([[3.53,.21,-3.69,.27],[3.93,-2.13,-4.41,1.28,.76],
      [2.83,-3.9,-5.51,1.23,.67],[1.04,-5.17,-6.47,.94,.48],
      [.24,-6.01,-6.86,.033]],s),[s*.41,.33,-1],.47,dusk);
  }
  bow(m);
  const spine:Knot[]=[[0,-5.86,-6.28,.87,.77],[.19,-7.6,-7.13,1.46,1.25],
    [1.72,-11.96,-9.29,2.51,1.94],[4.13,-17.62,-11.56,3.35,2.29],
    [4.64,-22.76,-12.93,3.53,2.43],[2.36,-27.96,-14.13,3.12,2.16],
    [-.39,-32.24,-14.82,2.34,1.51],[-.97,-36.67,-14.62,1.01,.74],[.29,-39.49,-14.14,.014,.01]];
  m.tube(spine.map(([x,y,z,w,d])=>[x,y,z,.91*w,.86*(d??w)]),dusk.return,[.31,0,.09],rear,5,22);
  for(let j=0;j<9;j++){
    const a=(j+.16)*tau/9,s=Math.sin(a),c=Math.cos(a);
    const path=spine.map(([x,y,z,w,d],i):Knot=>{
      const t=i/8,b=a+.59*Math.sin(5.42*t-.43);
      const fork=smooth(.54,1,t);
      return [x+.79*w*Math.sin(b)+fork*(s*1.91+.94*Math.sin(3*a)),
        y+fork*(.73+1.64*Math.cos(2*a)),z-.74*(d??w)*Math.cos(b)-fork*1.13*c,
        .519*w,.51*(d??w)];
    });
    sweep(m,path,[s,.08,-c],j%3===1?.36:j%3===0?.621:0,
      j%4===3?dusk:aubergine,j%3===2,.074*Math.cos(a));
  }
  // Split the far curve before the main tip, with a thin outside return.
  sweep(m,[[3.94,-15.36,-11.3,.29,.22],[6.93,-21.45,-13.04,1.3,.56],
    [5.96,-26.72,-14.03,1.14,.76],[2.89,-30.68,-15.02,.94,.53],
    [2.24,-34.21,-15.49,.71,.46],[3.79,-36.96,-15.07,.31,.17],
    [5.32,-37.4,-14.4,.014]],[.73,.04,-1],.456,wine);
  sweep(m,[[1.9,-10.4,-8.27,.051],[5.7,-14.87,-10.2,.108,.077],
    [8.67,-20.56,-12.13,.11,.075],[8.83,-24.13,-13.29,.076,.048],
    [6.42,-27.44,-13.88,.01]],[.53,.05,-1],0,wine,true);
}

export function hair(head:Sculpt,fasten:Fasten){
  const fringe=fasten([-1.28,5.91,3.41],.096,0,'fringe');
  gather(head);
  ponytail(fasten([0,1,-5.03],.56,0,'drape'));
  // The crest rises out of the part on the right, then reverses over
  // the left brow. The fine inside cut finishes beside the bridge.
  sweep(head,[[-1.79,7.46,1.91,.25,.12],[.22,6.81,3.15,1.35,.78],
    [2.43,5.32,4.29,1.52,.84],[4.23,3.56,3.91,1.36,.73],
    [5.81,1.67,2.39,1.21,.59],[6.83,.42,1.13,.64,.34],
    [7.22,-.91,.84,.012]],[.22,.79,.88],.366);
  sweep(fringe,[[-1.96,8.36,2.65,.035,.02],[-1.61,6.96,4.25,1.36,.79],
    [-.28,4.72,5.82,1.96,.91],[1.92,2.36,6.24,1.83,.83],
    [4.31,.97,5.42,1.47,.7],[6.53,1.04,4.34,.89,.44],
    [7.64,1.96,3.71,.38,.21],[7.85,3.08,3.22,.013]],[.053,.42,1],.346,aubergine,false,-.067);
  sweep(fringe,[[-1.97,8.29,2.71,.042],[-2.14,6.37,4.79,.48,.31],
    [-1.62,3.83,6.02,.57,.36],[-.74,1.43,6.44,.36,.22],
    [.46,-.31,6.01,.19,.11],[1.37,-1.12,5.57,.012]],[-.38,.32,1],.42);
  sweep(fringe,[[-1.97,8.31,2.75,.013],[-.89,7.61,3.76,.18,.11],
    [1.04,5.36,5.59,.26,.12],[2.97,3.08,6.24,.16,.1],
    [5.23,1.84,5.51,.013]],[.17,.52,1],.48,wine,true);
  sweep(fringe,[[-1.69,6.27,3.93,.18],[-3.06,6.04,4.33,1.09,.67],
    [-4.32,4.45,3.86,1.24,.79],[-5.12,1.69,3.41,1.14,.69],
    [-5.29,-.9,2.83,.89,.53],[-4.97,-2.58,2.63,.47,.33],[-4.47,-3.43,2.81,.011]],
    [-.52,.83,1],.345,wine);
  for(const s of [-1,1]){
    const temple=fasten([4.45*s,-2.65,2.33],-.28,s,'temple');
    sweep(temple,reflect([[4.51,.46,2.08,.19],[4.71,-1.61,2.94,.63,.39],
      [4.39,-4.21,2.93,.47,.31],[4.11,-7.44,2.98,.39,.24],
      [4.15,-9.32,3.24,.24,.15],[4.48,s<0?-11.12:-10.63,3.29,.013]],s),
      [.46*s,.12,1],.56);
    for(const k of [0,1]){
      const cut=reflect([[3.81,3.99,3.22,.17],[4.69,1.38,3.74,1.04,.61],
        [4.78,-1.28,3.49,.75,.47],[4.19,-2.81-.49*k,3.71,.54-.14*k,.33],
        [3.23,-3.64-.44*k,4.27,.31-.09*k,.18],[2.1-.31*k,-3.61-.49*k,4.89,.01]],s);
      sweep(fringe,cut,[.72*s,.17,1],k?0:.298,k?dusk:aubergine,k===1);
    }
  }
}
