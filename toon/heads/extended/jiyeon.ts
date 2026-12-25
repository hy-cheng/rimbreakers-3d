import { cap, lock, reflect, type Fasten } from '../mane';
import { add, dot, scale, tau, type Knot, type Point } from '../mesh';
import { curve, dye, loft, pointOn, smooth, type Sculpt } from '../sculpt';

const midnight={base:'#291E45',light:'#4B2C63',return:'#19112D',edge:'#100C21',tip:'#EE155F',glint:'#FF8ECD',gloss:.18};
const plum={...midnight,base:'#492251',light:'#7D356D',return:'#221430'};
const rose='#F41A66',pink='#FC68B2';

// The broken reflection in the painted turns spans several panels. Cut a
// scallop out of it at each seam and angle the red streak down the blade.
function panel(m:Sculpt,path:Knot[],axis:Point,streak=1.3) {
  const rows=(path.length-1)*7,frames=loft(path,axis,rows);
  m.grid(24,rows,(u,t,_i,j)=>{
    const a=tau*u,h=Math.sin(a),d=Math.cos(a),p=pointOn(frames[j],a);
    const ridge=.47+.37*Math.cos(4.2*h+.76*Math.cos(t*4.5));
    const face=smooth(-.03,.57,d),edge=smooth(.26,.04,Math.abs(d));
    const base=dye(midnight.base,midnight.light,ridge*face);
    const fold=dye(base,midnight.return,.48*(1-face)+.72*smooth(.21,0,t));
    const stroke=streak+.18*h*h+.076*h-.07*smooth(.56,.72,h);
    const c=dye(fold,rose,smooth(stroke-.018,stroke+.047,t)*(.27+.73*face));
    const y=p[1]-2.97-.056*p[0]**2+.18*h;
    const split=.46+.11*Math.cos(h*4)+.41*smooth(.16,.04,Math.abs(h-.43));
    const band=smooth(split+.15,split-.08,Math.abs(y))*face*smooth(.95,.73,Math.abs(h));
    const wash=dye(c,pink,band*(.68+.21*Math.cos(4*h)));
    return {p,c:dye(wash,midnight.edge,.84*edge),art:[.21+.38*edge,0,.16]};
  },true);
}

function gather(head:Sculpt,s:number) {
  // Behind each ear the long planes close into the first plait crossover.
  // Start either side of the centre part so it reads as a shallow valley.
  const rake=(path:Knot[],z:number,streak?:number)=>
    panel(head,reflect(path,s),[.44*s,1,z],streak);
  rake([[.04,6.91,.48,.17],[.93,6.93,-2.55,1.25,.69],
    [1.66,5.21,-4.97,1.73,.81],[1.48,2.18,-6.57,1.72,.87],
    [1.22,-.72,-6.85,1.56,.89],[1.77,-3.31,-6.34,1.39,.84],
    [2.96,-5.54,-5.67,.89,.54],[3.98,-6.96,-5.36,.012]],-.52,.752);
  rake([[.12,6.93,.74,.21],[2.49,6.67,-1.01,1.52,.78],
    [3.86,4.69,-3.79,1.84,.85],[4.2,1.77,-4.97,1.73,.94],
    [3.58,-.79,-5.97,1.67,.94],[3.12,-3.66,-6.12,1.44,.87],
    [3.54,-5.39,-5.96,.82,.54],[4.09,-6.91,-5.56,.009]],-.4,.746);
  rake([[-.06,6.81,1.12,.15],[2.04,7.01,.79,1.12,.58],
    [4.17,5.37,-.71,1.72,.83],[5.26,2.79,-2.17,1.76,.96],
    [5.54,-.06,-2.99,1.71,1],[5.65,-2.78,-3.77,1.53,.93],
    [5.23,-4.7,-4.49,1.13,.71],[4.15,-6.31,-5.32,.19,.13],[4.01,-6.86,-5.4,.01]],.27,.67);
  // The high temple is flatter than the cap. Bridge from part to ear
  // behind the moving wing, continuing the pink reflection across it.
  rake([[.03,6.76,1.24,.17],[2.11,6.51,1.63,1.13,.61],
    [3.87,4.86,1.43,1.47,.74],[4.96,2.66,1.13,1.52,.74],
    [5.41,.81,.45,1.24,.6],[5.23,-.73,-.49,.71,.39],
    [4.93,-1.33,-1.63,.012]],.18);
  panel(head,reflect([[3.69,4.11,.84,.18],[4.93,2.03,-.23,1.08,.62],
    [5.65,.06,-1.29,1.16,.64],[5.81,-2.22,-1.77,1.01,.71],
    [5.14,-4.46,-2.38,.92,.54],[4.21,-6.33,-3.19,.011]],s),[s,.24,.45],.696);
  lock(head,reflect([[3.26,5.97,.86,.11],[5.26,3.92,.26,.59,.36],
    [5.91,1.42,-1.67,.58,.34],[5.82,-.46,-3.18,.4,.24],
    [5.32,-1.76,-4.72,.28,.16],[4.69,-3.32,-5.56,.01]],s),midnight,
    {axis:[s,.47,.02],thin:true,fire:.46,light:[.24,.056]});
}

function fringe(m:Sculpt) {
  // The short side opens on her right. The long wing splits into two
  // hot-pink points on her left (+X), just beyond the upswept outer lash.
  panel(m,[[-.51,6.73,1.78,.13],[-.94,5.88,4,.77,.49],
    [-1.08,3.42,5.68,.81,.55],[-.76,1.32,6.1,.75,.4],
    [-.2,-.27,5.98,.51,.29],[.54,-1.26,5.71,.27,.16],[1.21,-1.65,5.42,.009]],[-.28,.57,1]);
  panel(m,[[-.54,6.81,1.67,.18],[.41,6.11,3.89,1.12,.65],
    [.65,4.02,5.58,1.14,.71],[.97,2.09,6.08,1.06,.52],
    [1.72,.58,5.83,.78,.42],[2.91,-.31,5.14,.31,.18],[3.79,-.61,4.56,.014]],[0,.61,1]);
  panel(m,[[-.41,6.72,2.04,.15],[.99,6.12,4.02,1.12,.56],
    [2.13,4.15,5.38,1.64,.88],[3.72,2.01,5.16,1.52,.76],
    [5.34,.16,4.29,1.19,.6],[6.56,-1.73,3.14,.91,.49],
    [6.95,-3.11,2.27,.43,.26],[6.66,-4.04,1.77,.009]],[.22,.55,1],.443);
  panel(m,[[-.44,6.79,1.31,.18],[1.86,6.52,2.61,1.14,.66],
    [3.89,4.63,3.46,1.53,.85],[5.11,2.17,3.21,1.44,.78],
    [6.54,.15,2.49,1.15,.58],[7.93,-1.97,1.64,.94,.55],
    [8.37,-3.64,.86,.54,.32],[8.21,-4.83,.21,.22,.13],[7.59,-5.56,.06,.011]],[.21,.84,1],.584);
  panel(m,[[-.47,6.83,1.53,.16],[-2.19,6.26,2.79,1.13,.66],
    [-3.69,4.26,3.57,1.23,.79],[-4.76,1.79,3.46,1.23,.67],
    [-6.04,-.66,2.47,1.06,.56],[-6.97,-2.73,1.36,.72,.41],
    [-7.18,-4.14,.47,.42,.24],[-6.57,-5.43,.11,.011]],[-.41,.72,1],.663);
  panel(m,[[-1.08,6.17,2.29,.12],[-2.92,4.41,3.91,1.06,.58],
    [-3.96,1.94,4.01,1.07,.62],[-4.33,-.63,3.58,.77,.43],
    [-4.17,-2.39,3.21,.53,.31],[-3.63,-3.25,3.62,.31,.18],
    [-2.61,-3.83,4.45,.008]],[-.42,.33,1],.672);
  for(const s of [-1,1]){
    const h=s>0?.46:0;
    lock(m,reflect([[3.62,3.7,3.22,.18],[4.28,1.51,3.23,.64,.31],
      [4.56,-.39,2.72,.6,.33],[4.37,-2.36,2.28,.47,.24],
      [3.75,-3.51,2.58,.32,.17],[3.05,-4.14+h,3.42,.012]],s),midnight,
      {axis:[s*.62,.22,1],thin:true,fire:s>0?1.2:.75});
    lock(m,reflect([[1.13,6.63,1.49,.073],[3.88,5.62,2.21,.38,.2],
      [5.57,3.15,2.06,.37,.21],[7.61,.88+h,1.22,.28,.14],
      [8.79,-1.22+h,.71,.15,.083],[8.95,-2.48+h,.28,.082,.054],
      [8.49,-3.08+h,.07,.009]],s),plum,{axis:[.4*s,.91,1],thin:true,light:[.26,.18,.01],fire:.52});
    lock(m,reflect([[.83,7.05,.78,.12],[3.58,6.05,-.37,.19,.11],
      [5.79,4.4,-1.42,.15,.11],[7.08,2.33,-1.47,.106,.069],
      [7.34,.57,-1.51,.083,.056],[6.69,-.42,-1.86,.008]],s),plum,
      {axis:[s*.3,1,.32],thin:true,light:[.36,.17]});
  }
}

function plait(m:Sculpt,s:number) {
  const guide=[[3.48,-2.61,-3.23,1.32],[4.03,-5.72,-4.7,1.62],
    [4.81,-8.78,-6.76,1.56],[5.41,-11.96,-8.87,1.41],
    [5.87,-15.07,-10.36,1.28],[5.62,-18.23,-11.59,1.14],
    [5.49,-21.14,-12.43,.96],[5.74,-23.41,-12.96,.68]];
  const rows=126,spine=Array.from({length:rows+1},(_,i)=>curve(guide,i/rows));
  m.tube(guide.map(([x,y,z,r])=>[s*x,y,z,r*.58,r*.61]),midnight.return,[.21,0,.09],[0,0,-1],4,12);
  // Three interlaced lengths. The doubled depth frequency alternates
  // which strand crosses above the others, on both sides of the plait.
  for(let k=0;k<3;k++){
    const phase=(t:number)=>tau*(t*1.38+k/3)+.39;
    const path=spine.map(([x,y,z,r],j):Knot=>{
      const t=j/rows,a=phase(t),wrap=smooth(0,.056,t)*smooth(1,.936,t);
      const width=r*(.53+.14*wrap);
      return [s*(x+.65*r*wrap*Math.sin(a)),y,z+.54*r*wrap*Math.sin(2*a),width,.976*width];
    });
    const frames=loft(path,[0,0,-1],rows);
    m.grid(16,rows,(u,t,_i,j)=>{
      const f=frames[j],a=u*tau,b=phase(t);
      const n=add(scale(f.n,Math.cos(a)),scale(f.w,Math.sin(a)));
      const relief=dot(n,[s*Math.sin(b),.25,Math.sin(2*b)]);
      const lit=smooth(-.18,.68,relief);
      const edge=smooth(.18,.78,n[1]+.33*n[0]);
      const color=dye(midnight.edge,midnight.light,lit*(.47+.31*edge));
      const sheen=smooth(.89,.982,relief)*smooth(.29,.78,n[1])*.4;
      return {p:pointOn(f,a),c:dye(color,pink,sheen),art:[.28,0,.14]};
    },true);
    // Each crest carries one tapered slash, curling around the outer fold
    // before the next length crosses it. The marks are part of the skin.
    for(const face of [-1,1]){
      m.grid(4,rows,(u,t,_i,j)=>{
        const f=frames[j],b=phase(t),over=face*Math.sin(2*b);
        const pressure=smooth(-.19,.91,over);
        const arc=.32*s*Math.sin(b)+.19*Math.cos(2*b);
        const center=Math.atan2(face*f.w[2]+arc*f.w[0],face*f.n[2]+arc*f.n[0]);
        const width=.016+.51*pressure;
        const a=center+width*(2*u-1),lit=.89-.46*Math.abs(2*u-1);
        const out=add(scale(f.n,Math.cos(a)),scale(f.w,Math.sin(a)));
        const p=add(pointOn(f,a),scale(out,.023));
        const c=dye(midnight.base,rose,lit*pressure);
        return {p,c:dye(c,pink,.36*pressure*(1-u)),art:[.52,0,.15]};
      });
    }
  }
  // Two narrow red elastics and a loose, curved brush below the knot.
  for(const offset of [-.135,.135]){
    m.grid(20,8,(u,v)=>{
      const a=u*tau,w=Math.sin(Math.PI*v),r=.736+.087*w;
      const flash=.45*smooth(.71,.96,Math.cos(2*a-.3))*w;
      const c=dye('#641338','#EB194C',.21+.72*w);
      return {p:[5.74*s+r*Math.sin(a),-23.37+offset+(v-.5)*.278,-12.96+r*Math.cos(a)],
        c:dye(c,'#FF9DB1',flash),art:[.49,0,.31]};
    },true);
  }
  panel(m,reflect([[5.74,-23.31,-12.94,.53],[5.91,-24.29,-13.38,.99,.74],
    [6.19,-25.64,-13.62,1.04,.76],[6.02,-27.07,-13.92,.61,.41],
    [5.16,-28.36,-14.04,.01]],s),[.25*s,.11,-1]);
  lock(m,reflect([[5.63,-23.53,-13.21,.13],[5.56,-24.46,-14.04,.37,.22],
    [5.83,-25.62,-14.34,.32,.17],[5.74,-26.91,-14.41,.015]],s),
    {...plum,base:rose,light:'#FA4384'},{axis:[0,0,-1],thin:true});
  lock(m,reflect([[5.78,-23.56,-12.98,.16],[6.54,-24.79,-12.91,.51,.36],
    [7.16,-25.96,-13.09,.41,.26],[7.24,-27.07,-13.42,.24,.14],[6.91,-27.71,-13.62,.01]],s),
    midnight,{axis:[s,0,.5],thin:true,fire:.73});
}

export function hair(head:Sculpt,fasten:Fasten) {
  cap(head,false,midnight.base);
  const lengths=fasten([0,1,-5.03],.55,0,'drape');
  for(const s of [-1,1]){
    gather(head,s);
    plait(lengths,s);
  }
  fringe(fasten([-1.28,5.91,3.41],.09,0,'fringe'));
}
