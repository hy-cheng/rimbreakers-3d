import { lock, reflect, type Fasten } from '../mane';
import { mix, tau, type Knot, type Point } from '../mesh';
import { dye, line, Sculpt, smooth } from '../sculpt';

const chestnut={
  base:'#4A2631',light:'#7E4044',return:'#2B1728',edge:'#1D1220',
  tip:'#99484B',glint:'#FFA99A',gloss:.18
};
const dark={...chestnut,base:'#351D2D',light:'#60313A',return:'#211526',glint:'#E5857C'};
const rose={...chestnut,base:'#602C39',light:'#984847',return:'#361D2A',glint:'#FFC2AE'};
const red={base:'#CE1732',light:'#FC3F47',return:'#81132A',edge:'#461221',
  tip:'#EB2438',glint:'#FFD2C4',gloss:.08};
const sides=[-1,1] as const;
const back:Point=[0,0,-1];

// The wrap crosses high on the crown and drops below the occiput.
// The hem, its recessed return and the net follow the same curved surface.
function cloth(a:number,v:number,push=0):Point {
  const c=Math.cos(a),s=Math.sin(a),edge=Math.min(v,1-v);
  const y=1.46+4.43*c+.09*Math.sin(3*a+.4)+(v-.5)*(2.52+.25*c+.09*Math.cos(4*a));
  const r=Math.sqrt(1-(y/8.11)**2);
  const fold=.083*Math.sin(8*a+3*v)+.087*Math.sin(3.14*v)-.76*smooth(.076,0,edge);
  return [s*((5.96+push)*r+fold),y*(1+push/8.11),-.52+c*((7.12+push)*r+fold)];
}

function scarf(head:Sculpt) {
  head.grid(168,26,(u,v)=>{
    const a=tau*u,edge=Math.min(v,1-v);
    const hue=dye(red.base,red.light,.23+.19*Math.cos(a)+.16*Math.cos(8*a+3*v)+.14*v);
    const shade=dye(red.return,hue,.72+.25*Math.cos(a));
    const piping=dye(red.edge,'#FF7070',smooth(.05,.088,edge));
    return {p:cloth(a,v),c:dye(piping,shade,smooth(.081,.14,edge)),art:[.49,0,.05]};
  },true);
  // Three zigzags joined by short staggered stitches make the irregular
  // six-sided pattern. Use strips to retain the thin ivory lines at turns.
  const count=44;
  const node=(i:number,j:number)=>{
    const a=tau*i/count;
    const x=a+.016*Math.cos(11*a+3.1*j)+.045*Math.sin(3*a+.7*j);
    const y=.19+.31*j+(.103+.012*Math.sin(7*a+j))*((i+j)%2?1:-1);
    return [x,y];
  };
  function stitch(i:number,j:number,di:number,dj:number) {
    const [a,v]=node(i,j),[b,t]=node(i+di,j+dj);
    const dx=(b-a)*5.4,dy=(t-v)*2.51,len=Math.hypot(dx,dy);
    head.grid(1,di?5:2,(u,h)=>{
      const w=(u-.5)*(.054+.032*Math.abs(2*h-1))/len;
      const k=h*1.044-.022;
      return {p:cloth(mix(a,b,k)+dy*w/5.4,mix(v,t,k)-dx*w/2.51,.044),c:'#FFE4DA',art:line};
    });
  }
  for(let i=0;i<count;i++)for(let j=0;j<3;j++) {
    stitch(i,j,1,0);
    if(j<2 && (i+j)%2)stitch(i,j,0,1);
  }
  // Pinch the cloth into the knot and release two tapered, creased ends.
  for(const s of sides) {
    lock(head,reflect([[.08,-3.13,-7.15,.27,.14],[.74,-3.77,-7.19,.47,.24],
      [1.49,-4.38,-7.04,.55,.19],[2.12,-4.92,-6.75,.34,.14],
      [2.67,-5.37,-6.43,.012]],s),red,{axis:back,edge:.78,twist:s*.43});
  }
  head.tube([[0,-2.49,-7.04,.43,.29],[0,-2.64,-7.19,.82,.45],
    [0,-3.22,-7.23,.74,.52],[0,-3.84,-7.07,.59,.39],
    [0,-3.97,-6.91,.18,.21]],red.base,[.47,0,.025],back,4,16);
  head.tube([[-.61,-2.83,-7.54,.011],[-.38,-2.73,-7.65,.094],
    [.12,-2.69,-7.66,.065],[.53,-2.78,-7.58,.011]],'#FF8979',line,back,3,7);
}

function swirl(head:Sculpt) {
  head.grid(96,36,(u,t)=>{
    const a=tau*u,c=Math.cos(a);
    const h=mix(Math.asin((-2.09+(c>0?5.51:3.94)*c)/7.53),1.57,t);
    const r=Math.cos(h),flow=.5+.5*Math.cos(8*a+7.71*t+Math.sin(4*a));
    const volume=.087*r*flow-.65*smooth(.041,0,t);
    const tint=dye(dark.return,chestnut.base,.57*flow+.35*t);
    return {p:[(5.43+volume)*r*Math.sin(a),7.53*Math.sin(h),-.54+(6.47+volume)*c*r],
      c:tint,art:[.21,0,.105]};
  },true);
  // Flat lapping waves spiral into the high gathering. The bottom ends
  // of these paths are recessed under the coloured wrap.
  for(let i=0;i<7;i++) {
    const a=1.06+i*.658, path:Knot[]=[];
    for(let j=0;j<=7;j++) {
      const k=j/7,b=a+.92*Math.sin(k*2.39)+.13*Math.cos(3.12*k+i);
      const start=Math.asin((1.47+4.43*Math.cos(b))/7.46);
      const h=mix(start,1.51,k),r=Math.cos(h),rise=Math.sin(k*Math.PI);
      path.push([5.41*Math.sin(b)*r,7.42*Math.sin(h),-.56+6.56*Math.cos(b)*r,
        .16+1.48*rise,.09+.59*rise]);
    }
    lock(head,path,i%3===2?dark:chestnut,{axis:[Math.sin(a),.22,Math.cos(a)],satin:true,
      thin:i%3===1,light:i%2===0?[.46,.083,.027]:undefined,gleam:[.87,-.82,.68]});
  }
  for(const s of sides) {
    for(let j=0;j<3;j++) {
      // Pull the shadow roots inside the scarf. The exposed tips keep
      // their original spread below the knot.
      const a=1.94+.49*j,tuck=.07+.29*j;
      lock(head,reflect([[3.22,1.53,-3.57,.21,.13],
        [(5.01-tuck)*Math.sin(a),-.92,(6.31-tuck)*Math.cos(a)-.48,1.29,.71],
        [(5.12-tuck)*Math.sin(a),-3.78,(6.03-tuck)*Math.cos(a)-.41,1.47,.72],
        [4.83*Math.sin(a),-5.32,5.46*Math.cos(a)-.52,1.11,.57],
        [4.19*Math.sin(a),-6.38-.19*j,5.26*Math.cos(a)-.54,.59,.28],
        [3.72*Math.sin(a)-.8,-6.94-.28*j,4.83*Math.cos(a)-.37,.01]],s),
        dark,{axis:[s*Math.sin(a),0,Math.cos(a)],thin:true});
    }
  }
  lock(head,[[.02,-1.46,-5.13,.16],[.19,-3.73,-5.89,1.48,.82],
    [.21,-5.51,-5.76,1.31,.67],[.07,-6.99,-5.14,.71,.31],[-.06,-7.97,-4.21,.011]],
    dark,{axis:back});
}

function bob(fringe:Sculpt) {
  const petal=(path:Knot[],axis:Point,shine=0,thin=false,h=chestnut)=>
    lock(fringe,path,h,{axis,thin,satin:true,light:shine?[shine,.105,.021]:undefined,gleam:[.92,-.79,.78]});
  // Front and returning blade overlap low between the brows. Keep the
  // iris openings on either side of the small crossover.
  petal([[-.22,5.59,3.87,.23,.14],[-.63,4.79,5.1,1.28,.64],
    [-.68,2.77,5.98,1.36,.76],[-.56,.78,6.07,1.02,.54],
    [.05,-.67,5.73,.49,.22],[.84,-1.53,5.39,.014]],[0,.35,1],.375);
  petal([[.07,5.61,4.17,.24,.11],[.74,4.45,5.28,1.12,.72],
    [.94,2.48,6.23,1.23,.72],[.77,.57,6.37,.83,.51],
    [.39,-.62,5.94,.54,.31],[-.14,-1.18,5.63,.26,.16],
    [-.87,-1.59,5.36,.012]],[.14,.26,1],.34);
  petal([[-.09,5.49,4.12,.13,.11],[-1.58,4.13,5.12,.62,.34],
    [-1.74,2.07,5.68,.46,.24],[-1.49,.34,5.61,.27,.16],
    [-.87,-1.16,5.5,.01]],[-.24,.5,1],.41,true);
  for(const s of sides) {
    const cheek=(path:Knot[],lit=0,thin=false,h=chestnut)=>
      petal(reflect(path,s),[s*.71,.35,1],lit,thin,h);
    cheek([[.37,5.27,3.96,.19,.12],[1.86,4.57,4.87,1.17,.59],
      [3.28,2.67,4.96,1.33,.59],[4.11,.35,4.11,1.09,.59],
      [4.39,-1.61,3.44,.91,.54],[3.91,-2.86,3.57,.72,.33],
      [3.09,-3.48,3.94,.36,.22],[2.28,-3.56,4.13,.012]],.317);
    cheek([[1.83,4.49,3.58,.12,.12],[3.63,2.98,3.8,1.26,.74],
      [4.69,.21,3.09,1.39,.77],[4.97,-2.16,2.23,1.22,.64],
      [4.32,-3.67,2.62,.86,.53],[3.14,-4.33,3.41,.45,.26],
      [2.15,-4.36,3.79,.013]],.32,false,dark);
    cheek([[3.06,3.02,2.69,.19,.11],[4.97,.63,1.88,.99,.58],
      [5.42,-2.32,1.03,1.11,.74],[5.29,-4.74,.72,1.04,.67],
      [4.58,-6.54,1.21,.73,.42],[3.61,-7.39,1.76,.36,.21],
      [2.64,-7.97+.36*s,1.98,.012]],.473);
    cheek([[3.31,2.42,2.71,.31,.18],[5.19,.71,1.27,1.03,.66],
      [6.13,-1.92,.32,.82,.46],[6.52,-3.91,-.26,.52,.29],
      [6.22,-5.69,-.39,.26,.13],[5.57,-6.42,-.21,.012]],.35,true);
    cheek([[4.73,1.43,-.31,.17,.12],[5.34,-.28,-.86,.71,.43],
      [6.27,-1.37,-1.17,.53,.31],[7.37,-1.57,-1.57,.17,.1],
      [7.83,-1.28,-1.91,.011]],0,true,dark);
  }
  petal([[-.64,5.21,4.19,.19,.09],[-2.54,4.21,4.86,.98,.52],
    [-4.29,2.22,4.32,.92,.49],[-5.62,1.05,3.37,.56,.33],
    [-6.71,.89,2.18,.31,.16],[-7.42,1.34,1.42,.009]],[-.6,.37,1],.4,false,rose);
  petal([[1.06,5.11,3.78,.16,.09],[3.79,3.29,3.84,.71,.36],
    [5.74,.89,2.94,.62,.41],[6.81,-1.5,2.04,.47,.27],
    [7.12,-3.26,1.58,.21,.15],[6.77,-4.62,1.16,.011]],[.57,.57,1],.38,true);
}

function plume(pony:Sculpt,loose:Sculpt) {
  // The gathered crown fans out sideways before cascading in two deep
  // waves. Keep the nape tie underneath and clear of the moving lengths.
  const core:Knot[]=[
    [.55,6.35,-5.22,1.51,1.31],[-.38,7.86,-8.72,3.42,2.63],
    [-2.41,6.81,-11.84,4.56,3.04],[-5.37,3.54,-13.05,5.73,3.49],
    [-6.39,-1.91,-12.39,5.91,3.46],[-4.03,-7.32,-13.39,5.61,3.22],
    [-4.66,-11.78,-16.61,5.29,3.02],[-7.25,-15.49,-15.11,4.71,2.42],
    [-7.67,-19.98,-12.76,3.16,1.94],[-5.89,-24.13,-14.02,2.01,1.31],
    [-6.74,-27.32,-16.43,1.16,.73],[-10.19,-28.03,-17.04,.013]
  ];
  const axis:Point=[0,.87,.49];
  pony.tube(core.map(([x,y,z,w,d])=>[x,y,z,w*.83,(d??w)*.81]),dark.base,[.19,0,.09],axis,4,18);
  // Broad overlapping return planes leave a continuous shadow behind
  // the narrow hooks. Rotate the top highlights over the arc of the tie.
  for(let i=0;i<9;i++) {
    const a=(i+.12)*tau/9,s=Math.sin(a),c=Math.cos(a);
    const path:Knot[]=core.map(([x,y,z,w,d],j)=>{
      const t=j/(core.length-1),h=d??w,flare=smooth(.26,.92,t);
      const b=a+.67*Math.sin(9.62*t+.61*Math.sin(3.27*i));
      const sweep=Math.sin(b),lift=Math.cos(b),tilt=mix(1.07,-.08,smooth(.03,.34,t));
      return [x+.8*w*sweep+flare*(s*2.76+.98*Math.sin(i*3.63+j)),
        y+.81*h*lift*Math.sin(tilt)+flare**2*(1.48+2.63*Math.cos(2.9*i)),
        z-.81*h*lift*Math.cos(tilt)-flare*(2.33*c+.92*Math.cos(i*1.8+j)),
        Math.max(.012,w*.53),Math.max(.009,h*.61)];
    });
    lock(pony,path,i%3===1?dark:i%4===0?rose:chestnut,{
      axis:[s,.88*c,.46*c],part:.09+.36*s,thin:i%3===1,
      light:i%3===1?undefined:[.24+.056*c,.06,-.034],gleam:[.71,-.81,.78]
    });
  }
  const wave=(path:Knot[],normal:Point,lit=0,thin=false,h=chestnut,part=pony)=>
    lock(part,path,h,{axis:normal,thin,light:lit?[lit,.069,.032]:undefined,gleam:[.86,-.83,.64]});
  wave([[.46,7.01,-5.86,.45,.29],[-1.71,10.06,-8.46,1.14,.68],
    [-5.52,11.29,-9.44,1.08,.61],[-8.33,10.51,-10.02,.66,.32],
    [-9.68,8.92,-10.14,.28,.16],[-9.11,7.76,-9.94,.01]],[-.26,.67,1],.42);
  wave([[.27,6.91,-6.63,.23,.17],[2.54,9.64,-8.56,1.52,.89],
    [4.99,9.27,-10.71,1.57,.83],[6.31,6.68,-11.79,.77,.42],
    [5.79,4.96,-12.06,.31,.19],[4.87,4.07,-11.96,.011]],[.23,.55,1],.34);
  wave([[.03,6.88,-6.44,.42,.26],[2.33,6.93,-9.62,2.11,1.37],
    [4.53,4.27,-10.24,1.97,1.04],[6.38,2.38,-10.84,1.34,.72],
    [8.04,2.73,-12.27,.81,.53],[8.59,4.73,-13.14,.32,.19],
    [7.74,6.21,-13.08,.011]],[.17,.86,.57],.31);
  wave([[-1.67,6.66,-9.82,.32,.17],[-5.13,7.37,-10.39,1.89,1.06],
    [-8.39,5.51,-10.74,1.96,1.15],[-10.58,2.12,-11.63,1.24,.81],
    [-12.82,1.46,-13.04,.83,.48],[-14.18,3.21,-14.16,.36,.19],
    [-13.52,4.94,-14.73,.012]],[-.23,.78,.83],.39);
  wave([[-5.87,1.21,-12.97,.57,.23],[-9.56,.68,-11.53,1.79,.98],
    [-12.71,-2.14,-11.61,1.41,.83],[-14.77,-2.88,-12.52,.74,.48],
    [-16.26,-1.92,-13.64,.31,.17],[-16.17,-.51,-14.23,.01]],[-.29,.44,1],.34,true);
  wave([[.77,6.41,-8.83,.44,.21],[1.28,3.51,-12.73,1.81,1.09],
    [.98,.65,-16.42,2.18,1.28],[-.55,-2.74,-18.49,1.48,.77],
    [-1.43,-6.04,-17.76,1.16,.64],[.84,-8.19,-15.13,.82,.48],
    [2.88,-7.66,-13.63,.36,.2],[3.54,-6.49,-13.47,.01]],[1,.19,-.03],.352);
  wave([[-4.39,4.06,-13.54,.21,.16],[-7.16,1.93,-15.81,1.91,.92],
    [-10.19,-2.06,-16.07,1.81,.95],[-9.48,-6.57,-17.89,1.67,.84],
    [-6.46,-8.51,-18.63,1.08,.54],[-3.39,-7.56,-18.73,.51,.31],
    [-2.41,-5.43,-18.29,.01]],[-.19,.26,-1],.29,false,rose);
  // The secondary curl starts deep in the upper plume. A lower mount
  // gives its narrow reverse bend a different response from the high tie.
  wave([[-6.33,1.59,-12.12,.43,.37],[-8.91,-1.81,-10.17,1.26,.82],
    [-9.47,-5.61,-9.73,1.84,1.12],[-6.52,-9.08,-10.59,2.13,1.07],
    [-3.13,-11.92,-11.88,2.17,1.23],[-1.73,-15.31,-13.83,1.62,.94],
    [-2.63,-18.79,-16.66,1.25,.76],[-4.38,-21.69,-16.93,.97,.61],
    [-3.52,-23.96,-15.83,.67,.42],[-1.31,-24.94,-14.07,.39,.21],
    [.52,-24.11,-12.78,.19,.11],[.91,-23.05,-12.56,.012]],[-.09,.54,1],.314,false,rose,loose);
  wave([[-6.52,.86,-12.44,.24,.16],[-10.18,-3.32,-11.83,1.11,.68],
    [-11.32,-7.66,-13.46,1.13,.61],[-13.17,-10.34,-15.93,.82,.48],
    [-14.56,-10.31,-17.58,.51,.31],[-15.11,-9.14,-18.74,.26,.14],
    [-14.53,-8.21,-18.83,.012]],[-1,.1,-.14],.34,true,chestnut,loose);
}

export function hair(head:Sculpt,fasten:Fasten) {
  swirl(head);
  scarf(head);
  bob(fasten([-1.28,5.91,3.41],.09,0,'fringe'));
  plume(fasten([.56,6.33,-5.49],.52,0,'pony'),fasten([0,1,-5.03],.55,0,'fall'));
}
