import { lock, reflect, type Fasten } from '../mane';
import { add, dot, mix, scale, sub, tau, unit, type Knot, type Point } from '../mesh';
import { dye, gold, loft, Sculpt, smooth } from '../sculpt';

const orange = {
  base:'#E94E13', light:'#FF842D', return:'#942C1D', edge:'#4B1721',
  tip:'#FF7726', glint:'#FFEFDC', gloss:.22
};
const copper = {...orange,base:'#C34319',light:'#F66B23',return:'#6E211F',glint:'#FFBC78'};
const shade = {...copper,base:'#90301C',light:'#C64A1E',return:'#531B20',edge:'#341722'};
const sides = [-1,1] as const;
const tie:Point = [.56,6.33,-5.49];
const up:Point = [.068,.766,-.639];

// Pull each root along the skull towards the tilted elastic. The hair
// starts inside the skin, rises at the hairline and narrows into the knot.
function root(a:number,t:number,depth=0):Point {
  const s=Math.sin(a), c=Math.cos(a);
  const y=(-1.29+(c>0?4.57:4.65)*c+.17*Math.sin(3*a+.29))/7.36;
  const r=Math.sqrt(1-y*y), start:Point=[s*r,y,c*r];
  const d=dot(start,up), angle=Math.acos(d)*(1-t);
  const radial=unit(sub(start,scale(up,d)));
  const [x,h,z]=add(scale(up,Math.cos(angle)),scale(radial,Math.sin(angle)));
  const gather=smooth(.62,1,t);
  const out=depth+1.42*gather-.76*smooth(.044,0,t);
  return [(5.41+out)*x,(7.36+out)*h,-.53+(6.57+out)*z];
}

function pulled(head:Sculpt) {
  head.grid(112,35,(u,t)=>{
    const a=u*tau, grain=.5+.5*Math.cos(13*a+.75*Math.cos(5*a)+1.72*t);
    const base=dye(shade.return,copper.base,.33*grain+.63*smooth(.03,.49,t));
    const c=dye(base,orange.light,.28*grain*smooth(.4,.8,t));
    return {p:root(a,t,.08*grain*(1-t)),c,art:[.24,0,.12]};
  },true);
  for(const side of sides) {
    for(const [i,a] of [.32,.93,1.54,2.21,2.87].entries()) {
      const path:Knot[]=Array.from({length:8},(_,j)=>{
        const t=.014+j*.129, fan=Math.sin(t*Math.PI);
        const b=(a+.19*Math.sin(4.71*t+i*.57)+.056*side)*side;
        const p=root(b,t,-.12+.27*fan);
        return [...p,.08+fan*(1.42+.28*Math.sin(a*3)),.05+.44*fan];
      });
      lock(head,path,i>2?copper:orange,{
        axis:[side*Math.sin(a),.15,Math.cos(a)],thin:i%2===1,
        light:i===1||i===3?[.51,.079,-.024]:undefined,gleam:[.69,-.81,.62]
      });
    }
    lock(head,reflect([[3.15,2.1,-4.48,.27,.19],[3.91,-.39,-5.17,1.26,.54],
      [3.71,-3.15,-4.55,1.27,.68],[3.53,-5.39,-3.92,.75,.38],
      [3.04,-6.27,-3.19,.29,.18],[2.37,-6.85,-2.13,.012]],side),
      shade,{axis:[.76*side,.32,-1],thin:true});
    lock(head,reflect([[4.59,1.91,-1.92,.21,.16],[5.22,-.34,-2.11,.87,.51],
      [4.93,-2.59,-2.31,.96,.64],[4.44,-4.32,-2.34,.59,.33],
      [4.24,-5.46,-1.93,.25,.16],[3.65,-6.04,-1.36,.009]],side),
      copper,{axis:[side,.14,-.51],thin:true});
  }

  // The wide cloth collar and its two rolled edges surround a copper
  // plug. The moving plume can lean back without opening a hole at its root.
  const across=unit([1,-up[0]/up[1],0]), forward=unit([-.035,.639,.766]);
  head.oval(tie,[2.44,2.06,2.18],copper.base,[.18,0,.12]);
  head.grid(80,20,(u,t)=>{
    const a=u*tau,s=Math.sin(a),c=Math.cos(a);
    const edge=Math.min(t,1-t);
    const r=2.84-.63*t+.093*Math.sin(7*a+.54*t)+.16*Math.sin(Math.PI*t)
      +.085*smooth(.104,.036,Math.abs(edge-.14))-.68*smooth(.085,0,edge);
    const p=add(tie,add(scale(up,mix(-1.31,.55,t)+.08*Math.sin(3*a)),
      add(scale(across,r*1.095*s),scale(forward,r*c))));
    const sheen=.63*smooth(.026,.24,edge)*smooth(.59,.99,c)*(.59+.41*Math.sin(15*a+t));
    return {p,c:dye('#1A151F','#655863',sheen),art:[.32,0,.12]};
  },true);
}

function bangs(fringe:Sculpt) {
  const rake=(path:Knot[],lit:number,axis:Point=[0,.32,1],thin=false)=>
    lock(fringe,path,orange,{axis,thin,light:lit?[lit,.087,.032]:undefined,gleam:[.97,-.85,.81]});
  // One folded, off-centre peak. The narrow underside frames a triangle
  // of forehead and the long blade cuts across the opposite brow.
  rake([[-1.94,5.68,3.08,.28,.17],[-1.24,6.96,4.31,.84,.53],
    [.14,5.37,5.65,1.48,.76],[1.51,3.05,6.12,1.52,.68],
    [2.01,1.05,5.88,1.14,.47],[2.11,-.19,5.65,.47,.24],[2.48,-.91,5.29,.012]],.417);
  rake([[-1.29,7.33,4.12,.09,.16],[-1.26,6.33,5.13,.42,.35],
    [-.93,4.53,6.03,.67,.39],[-.43,2.38,6.53,.61,.35],
    [.28,.25,6.15,.33,.19],[.74,-1.23,5.74,.01]],.361,[.04,.06,1]);
  rake([[-1.27,7.12,3.87,.18,.14],[.89,6.2,4.34,1.2,.58],
    [2.71,4.47,4.84,1.21,.57],[3.76,2.31,4.74,.86,.41],
    [4.53,.64,4.03,.41,.23],[4.56,-.28,3.65,.01]],.43,[.5,.49,1]);
  rake([[-1.28,5.87,3.65,.27,.11],[-2.64,5.04,4.37,1.02,.63],
    [-3.51,3.18,4.94,1.16,.56],[-3.81,1.67,4.68,.68,.32],
    [-3.91,.08,4.08,.34,.17],[-3.59,-.87,3.94,.01]],.449,[-.57,.32,1]);
  rake([[-1.17,5.23,4.47,.08],[-2.08,3.61,5.38,.32,.18],
    [-2.84,1.98,5.55,.24,.12],[-3.13,.42,5.09,.01]],0,[-.6,.18,1],true);

  for(const s of sides) {
    const wing=(path:Knot[],lit:number,thin=false)=>rake(reflect(path,s),lit,[s*.48,.36,1],thin);
    const lift=s>0?.46:0;
    wing([[1.35,6.23,2.29,.21,.15],[3.32,5.03,3.28,1.28,.63],
      [4.59,2.71,3.49,1.39,.71],[4.74,.04,3.23,1.12,.55],
      [4.71,-1.92,2.97,.92,.54],[4.18,-3.33,3.15,.61,.34],
      [3.44,-3.91+lift,3.62,.26,.16],[2.69,-4.12+lift,3.86,.012]],.34);
    wing([[2.74,4.46,3.38,.27,.12],[4.14,2.34+lift,3.87,1.16,.59],
      [5.58,1.46+lift,3.09,.89,.45],[6.66,1.51+lift,2.14,.45,.26],
      [7.61,2.31+lift,1.31,.01]],.4);
    wing([[3.21,3.37,2.42,.32,.17],[4.71,1.38,2.28,1.07,.65],
      [5.72,.15,1.67,.97,.46],[6.94,-.19+lift,.67,.53,.32],
      [8.12,.41+lift,-.14,.01]],.39);
    wing([[4.29,1.93,1.66,.26,.14],[5.19,.15,1.16,.71,.49],
      [5.89,-1.19,.62,.64,.37],[6.94,-1.68,-.11,.29,.17],
      [7.61,-1.54,-.49,.011]],0,true);
    wing([[4.41,.61,2.02,.19,.16],[5.47,-.65,1.21,.76,.48],
      [5.92,-2.02,.41,.73,.45],[6.16,-3.18+lift,-.31,.32,.18],
      [5.84,-4.36+lift,-.69,.014]],.318,true);
  }
  rake([[.18,6.45,2.47,.31,.14],[1.75,6.88,2.74,.68,.45],
    [3.16,5.59,2.97,.58,.31],[4.26,5.04,2.48,.31,.19],[5.11,5.24,1.79,.011]],.31,[.32,.47,1],true);
}

function earrings(head:Sculpt) {
  for(const s of sides)head.offset(head.lobe?.(s)??[4.69*s,-3.92,.27],()=>{
    head.oval([0,0,0],[.253,.327,.236],gold,[.56,0,.54],14,10);
    const end=head.pendant([.02*s,-.15,0]);
    // A hollow drop. Tilt its plane away from the cheek so the opening
    // remains visible from the sideline as well as the front.
    head.grid(12,48,(u,v)=>{
      const a=v*tau,b=u*tau,h=Math.sin(a),k=Math.cos(a);
      const radius=.161+.078*(1-k),w=(.72-.117*k)*h+radius*h*Math.cos(b);
      const z=radius*Math.sin(b);
      const p:Point=[s*(.02+.13*(1-k)+.83*w+.558*z),-1.42+(1.27+radius*Math.cos(b))*k,
        -.558*w+.83*z];
      const low=dye('#7D351D',gold,.55+.44*Math.cos(b-.81)+.14*k);
      const flash=smooth(.73,.98,Math.cos(a*2+.51))*smooth(.1,.98,Math.sin(b));
      return {p,c:dye(low,'#FFF9E9',flash),art:[.61,0,.66]};
    },true,s<0);
    end();
  });
}

function tail(pony:Sculpt) {
  // A narrow upstroke clears the elastic. At shoulder height the locks
  // cross over one another, with air between the lower hooks.
  const spine:Knot[]=[
    [.56,6.16,-5.32,1.42,1.34],[.22,7.63,-7.12,1.98,1.79],
    [-1.52,8.02,-9.61,2.68,1.99],[-3.39,5.56,-11.82,3.48,2.64],
    [-4.58,.57,-13.83,4.15,3.34],[-3.38,-5.06,-12.18,3.98,3.08],
    [-4.21,-10.57,-11.66,3.83,2.53],[-5.89,-14.82,-14.14,3.74,2.71],
    [-4.43,-19.42,-16.8,2.92,1.92],[-4.97,-22.16,-16.14,1.51,1.03],
    [-6.8,-23.76,-13.64,.015]
  ];
  const normal:Point=[0,.79,.62];
  pony.tube(spine.map(([x,y,z,w,d])=>[x,y,z,w*.8,(d??w)*.86]),shade.base,[.23,0,.08],normal,4,18);
  const frames=loft(spine,normal,spine.length-1);
  for(let i=0;i<10;i++) {
    const a=tau*(i+.22)/10,s=Math.sin(a),c=Math.cos(a);
    const path:Knot[]=frames.map(({p,w,n,width,depth},j)=>{
      const t=j/(frames.length-1),curl=smooth(.36,1,t),wave=2.49*i;
      const b=a+.572*Math.sin(8.97*t+.82*Math.sin(wave))-.17*t;
      const [x,y,z]=add(p,add(scale(w,.81*width*Math.sin(b)),scale(n,.79*depth*Math.cos(b))));
      return [x+curl*(3.16*s+1.85*Math.cos(wave+6*t)),y+curl*(2.87*Math.cos(wave)-.5),
        z-2.59*curl*c,Math.max(.012,width*(.46+.067*Math.cos(wave))),Math.max(.009,depth*.51)];
    });
    lock(pony,path,i%4===2?shade:i%3===0?copper:orange,{
      axis:[s,c*.79,c*.62],part:.26+.32*s,thin:i%3===1,
      light:i%3===2?undefined:[.26+.063*Math.cos(2*a),.069,.024],gleam:[.94,-.71,.83],
      fire:i%4===2?1.4:.91
    });
  }
  // The outside S is a separate ribbon with its own inside return.
  const curl=(path:Knot[],axis:Point,lit=0,thin=false)=>
    lock(pony,path,orange,{axis,thin,light:lit?[lit,.083,-.031]:undefined,fire:.88});
  curl([[.36,6.93,-6.34,.57,.3],[-1.12,9.52,-8.21,1.07,.59],
    [-3.73,10.04,-10.23,1.28,.63],[-6.03,8.66,-11.18,.51,.3],
    [-7.69,6.31,-11.24,.012]],[0,.63,.89],.39);
  // The two outside arcs leave the mass high above the shoulders. Their
  // open counters read in profile before the smaller ends start to fan.
  curl([[.84,7.61,-7.66,.37,.26],[.29,5.26,-11.74,1.56,.82],
    [-.34,1.46,-15.9,1.69,.94],[.09,-2.72,-18.83,1.35,.8],
    [-.83,-6.76,-18.37,1.07,.71],[-2.04,-10.58,-15.87,1.66,.84],
    [-1.33,-14.47,-13.63,1.45,.82],[.61,-18.03,-15.32,.91,.5],
    [1.18,-19.87,-18.25,.47,.3],[.72,-19.21,-19.97,.01]],[1,.21,.19],.29);
  curl([[-4.91,5.37,-12.17,.26,.17],[-6.81,2.35,-15.11,.93,.54],
    [-7.3,.41,-18.44,.91,.51],[-7.65,-2.86,-19.73,.56,.32],
    [-7.31,-5.32,-18.64,.35,.21],[-6.18,-6.48,-16.82,.011]],[-1,.21,-.1],.31,true);
  curl([[-1.19,7.05,-8.91,.25,.12],[-4.82,6.62,-9.73,1.09,.73],
    [-7.06,3.18,-10.13,1.38,.74],[-8.65,.52,-11.37,.98,.53],
    [-10.33,-1.8,-12.84,.59,.3],[-10.8,-4.18,-13.64,.26,.16],
    [-9.39,-5.51,-14.49,.012]],[-.49,.69,.87],.33);
  curl([[-5.98,-2.39,-11.74,.34,.18],[-7.94,-5.63,-11.94,1.16,.72],
    [-10.02,-8.93,-13.07,.75,.42],[-11.19,-9.01,-14.17,.44,.21],
    [-11.79,-7.85,-15.28,.18,.12],[-11.21,-6.64,-15.69,.013]],[-.73,0,1],0,true);
  curl([[-2.01,-4.16,-10.37,.41,.26],[-3.43,-9.48,-9.09,1.84,.86],
    [-6.51,-12.72,-10.34,1.77,.79],[-9.55,-15.42,-11.75,1.12,.62],
    [-10.88,-18.63,-13.59,.72,.41],[-10.17,-21.04,-15.17,.36,.17],
    [-8.04,-21.84,-15.16,.014]],[0,.13,1],.375);
  curl([[-4.22,-13.92,-13.39,.26,.17],[-6.31,-17.72,-16.77,1.36,.73],
    [-6.06,-21.63,-17.58,1.33,.72],[-7.92,-24.38,-17.41,.89,.49],
    [-10.44,-24.23,-16.82,.46,.23],[-11.42,-22.79,-15.73,.011]],[-.56,.27,-1],.31);
  curl([[-2.78,-7.44,-14.69,.61,.41],[.04,-10.27,-15.32,1.28,.9],
    [1.51,-13.07,-14.63,1.18,.67],[1.21,-16.32,-13.61,.64,.42],
    [-1.15,-17.8,-12.89,.26,.14],[-2.63,-17.42,-12.61,.012]],[.63,.23,-1],.34);
}

export function hair(head:Sculpt,fasten:Fasten) {
  pulled(head);
  earrings(head);
  bangs(fasten([-1.28,5.91,3.41],.09,0,'fringe'));
  tail(fasten(tie,.52,0,'pony'));
}
