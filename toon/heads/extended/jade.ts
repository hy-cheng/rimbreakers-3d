import { lock, reflect, type Fasten } from '../mane';
import { add, mix, scale, tau, unit, type Knot, type Point } from '../mesh';
import { curve, dye, line, Sculpt, smooth, type Brush } from '../sculpt';

const emerald={
  base:'#095443',light:'#127B59',return:'#0D322F',edge:'#071D22',
  tip:'#198266',glint:'#72FFBE',gloss:.17
};
const pine={...emerald,base:'#0D4037',light:'#14644F',return:'#0B2429',glint:'#43DBAC'};
const sides=[-1,1] as const;

// Half sections from the projecting lip, over the crown, to the rear
// seam. The hood narrows above the temples and kicks out over the collar.
// The lower quarters wrap behind the neck. Each section runs from
// the top seam to the back of the collar, leaving the throat open.
const sections:Point[][]=[
  [[0,4.03,7.39],[2.4,3.62,7.11],[4.42,2.59,6.31],[6.04,1.06,5.46],
    [7.11,-.94,4.64],[7.97,-3.03,3.92],[8.51,-4.67,3.58],[8.43,-5.28,3.24],
    [7.26,-6.39,2.73],[6.14,-7.29,.3],[4.69,-7.54,-2.07],[2.74,-7.94,-4.09],[0,-7.81,-4.8]],
  [[0,6.25,5.62],[2.36,5.87,5.26],[4.44,4.72,4.69],[5.91,2.72,3.75],
    [6.96,.26,2.72],[7.56,-2.67,1.88],[8.05,-4.68,1.26],[8.32,-5.47,.81],
    [7.32,-6.48,.32],[5.84,-7.36,-1.34],[4.29,-7.74,-2.89],[2.48,-8.18,-4.52],[0,-8.14,-5.11]],
  [[0,7.94,2.64],[2.49,7.49,2.47],[4.45,6.07,1.86],[5.82,4.21,.93],
    [6.72,1.53,.01],[7.22,-1.67,-.74],[8.12,-4.57,-1.31],[8.33,-5.61,-1.76],
    [7.54,-6.81,-2.36],[5.74,-7.75,-2.91],[3.91,-8.08,-3.62],[2.07,-8.24,-4.73],[0,-8.17,-5.42]],
  [[0,8.47,-.87],[2.47,8.01,-1.12],[4.36,6.63,-1.63],[5.66,4.43,-2.23],
    [6.46,1.61,-2.84],[7.19,-1.66,-3.33],[8.13,-4.57,-3.84],[8.38,-5.47,-4.18],
    [7.48,-6.74,-4.71],[5.98,-7.63,-4.99],[3.88,-8.09,-5.27],[1.81,-8.36,-5.68],[0,-8.48,-6.09]],
  [[0,7.14,-4.64],[2.28,6.74,-4.81],[4.11,5.51,-5.12],[5.31,3.59,-5.46],
    [6.08,.94,-5.72],[6.67,-1.91,-6.03],[7.52,-4.66,-6.29],[7.47,-5.64,-6.53],
    [6.49,-6.67,-6.73],[5.04,-7.39,-6.87],[3.37,-7.91,-6.96],[1.66,-8.27,-7.02],[0,-8.38,-7.08]],
  [[0,4.04,-7.44],[1.57,3.73,-7.55],[2.94,2.79,-7.62],[3.94,1.51,-7.74],
    [4.48,-.51,-7.89],[4.92,-2.22,-8.02],[5.28,-4.55,-8.09],[4.99,-5.21,-8.27],
    [4.19,-5.91,-8.46],[3.03,-6.51,-8.58],[2.13,-6.99,-8.71],[1.09,-7.23,-8.77],[0,-7.29,-8.8]]
];
const pole:Point=[0,-1.53,-9.27];
const mirror=([x,y,z]:Point):Point=>[-x,y,z];
const courses=sections.map(row=>[mirror(row[1]),...row,mirror(row[11])]);

// The lining recedes behind the piping. At the back it follows the same
// flare as the outside instead of closing the opening with a flat disc.
function panel(a:number,t:number,offset=0):Point {
  const rows=courses.map(row=>curve(row,(1+Math.abs(a))/14));
  const [w,y,z]=curve([...rows,pole],t/6);
  const x=w*Math.sign(a);
  const out=unit([x,y+1.73,(z+1.37)*mix(.29,1,smooth(0,1.76,t))]);
  return add([x,y,z],scale(out,offset));
}

function shell(head:Sculpt) {
  for(const inner of [false,true]) {
    head.grid(120,42,(u,v)=>{
      const a=24*u-12,t=v*5.9997,h=Math.abs(a);
      const p=panel(a,t,inner?-.47:0);
      const tuck=smooth(4.81,6.3,h)*smooth(8.39,7.03,h);
      const fold=smooth(.18,.84,t)*smooth(2.53,1.21,t)*tuck;
      const upper=smooth(4.7,.87,h);
      const inside=dye('#666D92','#D6D7EC',.71*smooth(3.31,0,t)+.21*tuck-.24*fold);
      const outside=dye('#F7F7FF','#AAAFCF',.32*(1-upper)+.27*fold+.16*smooth(2.54,4.34,t));
      return {p,c:inner?inside:outside,art:inner?[.37,0,.03]:[.41,0,.055]};
    },true,inner);
  }
  head.grid(120,10,(u,v)=>{
    const a=24*u-12,edge=Math.min(v,1-v);
    const p=panel(a,0,.47*(v-1));
    p[2]+=.15*Math.sin(Math.PI*v);
    const trim=dye('#95CF39','#D9FF8C',.22+.71*v);
    const lip=dye(trim,'#F2F4FF',smooth(7.26,8.58,Math.abs(a)));
    return {p,c:dye('#384059',lip,smooth(0,.162,edge)),art:[.61,0,.047]};
  },true);

  // Fold darts sit on the cloth coordinates, with clean tapered ends.
  const crease=(path:Brush[],c:string,depth=.032)=>
    head.stroke(path,(a,t)=>panel(a,t,depth),c,[.49,0,.03],5);
  for(const side of sides) {
    const dart=(path:Brush[],c='#A8AFCF')=>
      crease(path.map(([a,t,w])=>[a*side,t,w]),c);
    dart([[.31,.15,0],[.94,.21,.046],[1.49,.11,0]]);
    dart([[2.89,1.09,0],[3.53,.81,.141],[4.36,.34,0]],'#C4C9E2');
    dart([[3.23,1.24,0],[4.31,1.05,.16],[5.81,.36,0]],'#B3B8D9');
    dart([[5.31,2.29,0],[6.03,1.27,.18],[6.21,.27,0]],'#989FC5');
    dart([[5.29,2.28,0],[5.91,1.24,.052],[6.05,.47,0]],'#F8F9FF');
    dart([[8.39,.13,0],[7.86,.74,.146],[7.01,2.28,0]],'#939ABB');
    dart([[8.13,.87,0],[7.69,1.96,.11],[6.44,3.55,0]],'#A4ABC9');
    dart([[2.81,4.07,0],[4.07,4.07,.26],[5.95,3.67,0]]);
    dart([[4.37,4.42,0],[5.93,4.16,.18],[6.72,3.82,0]],'#979DC3');
    dart([[6.08,4.21,0],[7.11,4.22,.19],[8.64,4.81,0]],'#A2A9CC');
    dart([[7.62,4.71,0],[9.13,4.92,.115],[11.89,5.03,0]],'#9299BC');
    dart([[9.29,5.18,0],[10.46,5.06,.08],[11.92,4.94,0]],'#A0A7C6');
    // Carry the piping across the side fold. The breaks are on the back.
    const hem=(part:Brush[])=>{
      const path=part.map(([a,t,w]):Knot=>[...panel(side*a,t,.027),w]);
      head.tube(path,'#98D846',[.58,0,.07],[side,0,-.47],4,8);
    };
    hem([[6.59,.07,.034],[6.71,.41,.149],[6.85,1.28,.148],[6.92,2.15,.133],
      [7.01,2.43,.147],[7.23,3.54,.151],[7.58,4.12,.14],
      [8.34,4.51,.141],[9.18,4.64,.029]]);
    hem([[9.68,4.7,.023],[9.93,4.72,.136],[11.09,4.79,.137],[12,4.82,.138]]);
  }
  // A vertical seam traverses the broad back panel. It breaks once at
  // the back of the crown and stops above the lower folded edge.
  const seam=(at:number,start:number,stop:number)=>{
    const path=Array.from({length:13},(_,i):Knot=>[
      ...panel(at,mix(start,stop,i/12),.023),i===0||i===12?.017:.046]);
    head.tube(path,'#747C99',line,[1,0,0],2,7);
  };
  seam(0,2.71,5.11);
  seam(0,5.15,6);
  seam(12,6,5.07);
}

function panda(head:Sculpt) {
  // All three appliqués hug the arched face of the hood. The shorter
  // centre patch rises into a little padded nose with a single reflection.
  for(const side of [-1,0,1]) {
    head.grid(48,10,(u,v)=>{
      const r=.001+.999*v,h=r*Math.sin(tau*u),k=r*Math.cos(tau*u);
      const a=side?side*(1.72+.993*h):.297*h;
      const t=side?1.09+.397*k-.27*h:.551+.139*k;
      const p=panel(a,t,side?.052+.042*(1-r*r):.055+.26*(1-r*r));
      const patch=side?dye('#292A41','#46485F',.42+.28*k):dye('#19182A','#414457',.28+.54*k);
      const flash=side?0:smooth(.17,.04,Math.abs(k-.4+.29*h))*smooth(.52,.24,Math.abs(h+.31));
      const c=dye(dye(patch,'#121321',smooth(.88,.98,r)),'#F7F7FF',flash);
      return {p,c,art:[.56,0,.065]};
    },true,side<0);
  }
  for(const side of sides) {
    head.grid(40,24,(u,v)=>{
      const a=u*tau,b=(v-.5)*Math.PI*.9998;
      const h=Math.sin(b),x=Math.sin(a)*Math.cos(b),z=Math.cos(a)*Math.cos(b);
      const seam=.071*smooth(.29,.031,Math.abs(z));
      const outside=side*x;
      const rim=smooth(.51,.63,h+.16*outside+.04*z);
      const light=smooth(.11,.017,Math.abs(h+.21*outside-.83))*smooth(.71,.17,Math.abs(x));
      const shade=dye('#191B2B','#46485E',.19+.16*h+.52*rim);
      const c=dye(shade,'#B7B8E2',.79*light+.11*rim);
      return {p:[5.05*side+(2.25+seam)*x+.34*side*h,6.22+(2.43+seam)*h-.15*outside,
        -1.12+1.49*z-.39*outside],c,art:[.35,0,.09]};
    },true);
  }
}

function fringe(head:Sculpt,bangs:Sculpt) {
  head.grid(52,16,(u,t)=>{
    // Ease the lining over the left temple where the cheek lock lifts.
    // Keep the hairline above the exposed brow and the other temple.
    const s=Math.sin(u*tau),c=Math.cos(u*tau);
    const temple=smooth(.32,.58,s)*smooth(.44,.69,c);
    const h=mix(Math.asin((-2.39+4.1*c-.1*temple)/7.11),1.57,t);
    const r=Math.cos(h);
    return {p:[5.17*r*s,7.11*Math.sin(h),-.54+6.33*r*c+.255*temple*smooth(.33,.14,t)],
      c:pine.return,art:[.19,0,.05]};
  },true);
  const blade=(path:Knot[],axis:Point,light=0,thin=false,h=emerald)=>
    lock(bangs,path,h,{axis,thin,part:.42,light:light?[light,.11,.027]:undefined,gleam:[.91,-.84,.79]});
  // A narrow, broken V over the nose leaves both angled upper lids open.
  blade([[-.19,5.71,3.08,.22,.16],[.29,4.14,5.13,1.62,.67],
    [.61,2.25,5.91,1.58,.69],[.48,.46,6.11,1.01,.48],
    [.14,-.81,5.84,.41,.27],[-.47,-1.38,5.53,.011]],[.11,.29,1],.454);
  blade([[-.48,5.46,3.64,.21,.17],[-1.12,3.72,5.48,.81,.44],
    [-1.27,1.86,6.04,.75,.36],[-.91,-.12,6,.43,.23],
    [-.29,-1.34,5.69,.014]],[-.27,.39,1],.474);
  blade([[1.04,5.17,3.68,.18,.15],[1.79,3.23,5.31,.89,.42],
    [1.69,1.63,5.92,.59,.29],[1.26,-.16,5.86,.27,.16],
    [.73,-1.22,5.61,.01]],[.42,.2,1],.39,true);
  blade([[-1.31,5.03,3.38,.27,.14],[-2.45,3.21,4.99,1.06,.55],
    [-2.69,1.44,5.49,.81,.41],[-2.31,.13,5.39,.34,.16],
    [-1.96,-.61,5.29,.01]],[-.38,.27,1],.45);
  for(const s of sides) {
    const near=s<0;
    const cheek=(path:Knot[],lit=0,thin=false,h=emerald)=>
      blade(reflect(path,s),[s*.64,.26,1],lit,thin,h);
    cheek([[1.61,4.76,3.28,.26,.16],[3.47,3.12,4.34,near?1.42:.91,.59],
      [4.53,.69,3.84,near?1.31:.87,.62],[4.87,-1.54,3.13,1.03,.58],
      [4.14,-3.04,3.24,.81,.46],[3.15,-3.77,3.8,.43,.24],
      [2.14,-3.72,4.12,.01]],near?.313:.37);
    cheek([[3.18,3.46,2.87,.26,.18],[4.89,1.22,2.31,1.16,.68],
      [5.63,-.86,1.81,.88,.57],[5.95,-2.93,1.43,.64,.34],
      [5.62,-4.43,1.28,.29,.17],[4.94,-5.01,1.47,.011]],.33,true,pine);
    cheek([[4.11,1.48,1.97,.12],[5.15,-.66,1.37,.92,.61],
      [5.66,-2.84,.93,1.02,.63],[5.32,-4.62,.87,.83,.49],
      [4.63,-6.64,1.51,.48,.27],[3.96,-7.6,1.98,.012]],0,false,pine);
    lock(head,reflect([[3,2.36,-1.09,.36],[4.49,-1.21,-1.28,1.27,.89],
      [4.94,-4.62,-1.54,1.23,.71],[4.18,-6.11,-.78,.58,.32],
      [3.25,-7.16,-.19,.012]],s),pine,{axis:[s,.1,.37],thin:true});
  }
  // Join the two central blades on their dark underside. The bridge
  // rides the fringe joint and stops short of both painted points.
  bangs.tube([[-.64,1.33,6,.08,.05],[-.51,.54,6.04,.25,.09],
    [-.4,-.21,5.91,.26,.095],[-.32,-.77,5.78,.21,.08],[-.34,-1.19,5.69,.04,.023]],
    pine.return,[.19,0,.05],[0,.2,1],4,10);

  // A short, dark underlayer stays at each ear when the loose curls
  // swing away from the cheek. Tuck the ends above the collar.
  for(const s of sides) {
    lock(head,reflect([[4.46,-1.67,.83,.53,.11],[4.69,-2.61,1.05,1.12,.17],
      [4.63,-3.4,1.18,1.22,.201],[4.31,-4.34,1.04,1.14,.19],
      [4.04,-5.1,1.02,1.05,.17],[3.91,-5.52,1.16,.64,.11],
      [3.86,-5.88,1.21,.014,.01]],s),pine,{axis:[s,.05,.08],thin:true});
  }
}

function lengths(fasten:Fasten) {
  // Both roots are hidden under the cheek layers. The short temple fan
  // folds behind the ear on a turn, which would carry the entire long
  // right S through the back of the hood. Use the hanging bob chain
  // for that side and keep the close temple action on the short fork.
  for(const s of sides) {
    const silk=s<0?fasten([0,2.2,-1.3],.18,s,'bob'):fasten([4.45,-2.65,2.33],-.29,s,'temple');
    const draw=(path:Knot[],lit:number,thin=false)=>
      lock(silk,reflect(path,s),thin?pine:emerald,{axis:[.38*s,.14,1],thin,
        light:lit?[lit,.084,.023]:undefined,gleam:[.87,-.83,.74]});
    draw([[4.31,-1.13,1.47,.36,.24],[4.84,-3.42,2.27,1.08,.65],
      [4.61,-5.67,2.96,1.04,.54],[3.94,-7.13,3.67,.68,.34],
      [3.34,-8.21,3.84,.39,.23],[2.4,-8.81,3.78,.012]],.43);
    if(s<0) {
      draw([[4.36,-2.14,1.75,.41,.32],[4.93,-4.93,2.91,.91,.63],
        [4.53,-8.51,4.03,1.02,.68],[4.16,-11.42,5.31,1.08,.64],
        [3.91,-13.61,5.78,1.03,.59],[4.83,-16.24,5.99,.94,.49],
        [6.64,-18.42,6.31,.73,.38],[7.28,-20.31,6.23,.49,.29],
        [6.84,-21.94,6.13,.28,.17],[5.77,-23.27,5.76,.012]],.367);
      draw([[4.73,-4.53,2.12,.21,.13],[5.04,-8.53,3.42,.53,.34],
        [5.01,-11.59,4.82,.58,.31],[4.89,-14.31,5.16,.51,.29],
        [5.62,-17.13,5.5,.36,.21],[7.24,-19.87,5.53,.23,.12],
        [7.61,-21.16,5.39,.013]],.27,true);
    } else {
      draw([[4.49,-2.51,2.13,.38,.26],[5.09,-5.46,2.64,1.01,.66],
        [4.49,-8.54,3.85,.98,.67],[3.88,-10.94,5.46,.83,.46],
        [3.15,-12.57,5.94,.41,.28],[2.62,-13.97,6.09,.014]],.43);
      draw([[4.81,-3.83,1.95,.21,.14],[5.41,-6.84,2.81,.53,.34],
        [5.08,-9.22,3.81,.44,.28],[4.76,-10.46,4.73,.34,.19],
        [3.91,-11.94,5.46,.01]],0,true);
    }
  }
}

export function hair(head:Sculpt,fasten:Fasten) {
  shell(head);
  panda(head);
  fringe(head,fasten([-1.28,5.91,3.41],.09,0,'fringe'));
  lengths(fasten);
}
