import { mix, type Knot, type Point } from '../../../toon/heads/mesh';
import { curve, dye, line, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';

const jet:Hair={
  base:'#28222E',light:'#423747',return:'#17141E',edge:'#100D15',
  glint:'#B99ED0',tip:'#BC1730',gloss:.242
};
const silk:Hair={...jet,base:'#322831',light:'#4A404F',glint:'#A28BB8',tip:'#E32640'};
const crimson:Hair={...jet,base:'#AA132D',light:'#D81C32',return:'#681326',
  edge:'#301019',tip:'#F02941',glint:'#FE6071'};

export const reina:Style=({head,loose})=>{
  roots(head,jet,c=>-1.49+(c>0?3.628:3.071)*c,.671);
  const bangs=loose('fringe'),sides=loose('bob'),lengths=loose('drape');
  // Seat the blunt edges over one dark continuous fringe. Narrow dark
  // creases between panels stay intact when the fringe moves on a turn.
  const cuts=[-.872,-.694,-.437,-.162,.144,.36,.699,.873];
  bangs.grid(48,21,(u,t)=>{
    const a=mix(-.867,.867,u),r=Math.sin(t*1.557);
    return {p:[5.338*r*Math.sin(a),7.58*Math.cos(t*1.557)+.142*a*a,
      .744-1.054*r+6.309*r*Math.cos(a)],c:jet.return,art:[.28,0,.108]};
  },false,true);
  for(let i=0;i<cuts.length-1;i++){
    blade(bangs,cuts[i]-.013,cuts[i+1]+.013,i);
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const a=.817+j*.177;
      blade(sides,s*a,s*(a+.208),8+j,true);
    }
  }
  // Taper the crown along the slope of the long black locks. Neighbouring
  // points tuck under at different heights, leaving the ear panels in place.
  const fall=[-1.62,2.86,-3.11,.78,4.62,-2.26,1.93,-.91,2.27];
  for(let i=-6;i<=6;i++){
    const a=i*.284,x=Math.sin(a),z=-Math.cos(a),tilt=Math.sin(i*3.944+.63);
    const axis:Point=[x,.236,z];
    const nearEar=smooth(.8,1,Math.abs(x))*(x>0?1:.69);
    const rear=Math.abs(i)<=4,drop=fall[i+4]??0,drift=drop*(.121+.068*x);
    lock(sides,[
      [.09*x,7.419,.761,.208],[x*2.583,6.494,z*3.183+.178,.972,.508],
      [x*4.611,4.499,z*5.255-.427,1.381,.582],
      [x*5.184,1.783,z*6.273-.699-.273*nearEar,1.401,.58],
      [x*(5.288-.441*nearEar),-1.33,z*6.43-.907-2.133*nearEar,1.246,.517],
      [x*4.944,-4.124-.21*drop,z*5.766-2.611-2.102*nearEar-.126*drop,1.214,.542],
      [x*5.097+.49*drift,-7.834-.65*drop,z*4.67-5.009-1.79*nearEar-.298*drop,rear?.961:1.203,.571],
      [x*4.87+.336+drift,-9.842+.96*tilt-drop,
        z*2.948-6.883-1.01*nearEar-.404*drop+(rear?.28*tilt-.409:0),rear?.43:.773,rear?.314:.416],
      [x*4.488+.629+1.51*drift,-12.123+1.34*tilt-drop,
        z*1.697-7.838-.419*drop+(rear?.38*tilt-.93:0),.013]
    ],i%3?jet:silk,{axis,light:[.283+.023*tilt,.102,-.017],gleam:[.784],edge:.529});
  }
  // The crimson lining is its own layer. It follows the same drape skin
  // as the black outer locks, even at the slits between their ends.
  const trail=[
    [0,1.418,-3.97,3.72,1.951],[0,-4.271,-5.994,4.81,1.978],
    [.179,-9.769,-7.477,5.747,1.994],[.992,-16.143,-9.871,6.074,1.913],
    [2.307,-22.877,-12.09,6.527,1.754],[2.739,-27.684,-14.047,5.886,1.323],
    [1.603,-31.918,-15.04,3.817,.442]
  ];
  for(let i=-4;i<=4;i++){
    const side=i/4,ripple=Math.cos(2.162*i+.641),length=2.243*Math.sin(3.618*i+.51);
    const path=(back:boolean):Knot[]=>trail.map(([x,y,z,w,d],j)=>{
      const t=j/6,flare=t*t;
      const toss=side*(back?1.07:.96)+.047*ripple*Math.sin(t*5.192);
      const angle=.82*toss;
      const h=back?-1:1;
      const offset=flare*(1.564*ripple+.936*h+2.09*side);
      const spread=j===6?.009:j===5?.821+.147*ripple:j===0?1.024:1.523+.08*ripple;
      return [x+w*toss+offset,y+flare*(length+(back?.867:-.781)+.631*side),
        z+h*d*Math.cos(angle)+2.218*angle*angle+.837*ripple*flare,spread,spread*(back?.538:.631)];
    });
    lock(lengths,path(false),crimson,{axis:[side*.46,.086,1],twist:.257*ripple,
      edge:.69,fire:.804+.048*ripple,light:[.604+.136*ripple,.059,.026],gleam:[.481]});
    lock(lengths,path(true),i%2?jet:silk,{axis:[side*.417,.081,-1],twist:-.399*side,
      edge:.58,fire:(t,h)=>smooth(.711+.107*ripple,.865+.106*ripple,t+.047*h),
      light:[.314+.11*ripple,.107,-.059],gleam:[.396]});
  }
  for(const s of [-1,1]){
    lock(lengths,[[s*4.539,.816,-2.994,.127],[s*5.284,-4.414,-4.313,.476,.354],
      [s*6.198,-10.714,-6.717,.759,.437],[s*7.296+.98,-17.696,-9.639,.628,.366],
      [s*8.996+1.663,-22.118,-11.994,.476,.299],
      [s*9.524+1.884,-26.342,-13.49,.218,.171],[s*8.166+1.317,-29.018,-14.432,.012]],
    silk,{axis:[s,.15,.52],fire:.671,light:[.296,.058]});
  }
};

function blade(part:Sculpt,a:number,b:number,i:number,cheek=false) {
  const d=Math.sin(i*5.319+.633),mirror=b<a;
  const surface=(u:number,t:number,push=0):Point=>{
    const release=smooth(.681,1,t);
    const lateral=mix(a,b,u),lift=smooth(.279,.751,t);
    const taper=cheek?(.817-Math.abs(lateral))*(a>0?.449:.228)*lift:0;
    const az=lateral+Math.sign(a)*taper+.011*d*Math.sin(t*Math.PI);
    const s=Math.sin(az),c=Math.cos(az);
    const arc=cheek?mix(0,1.409,Math.min(1,t/.539)):t*1.577;
    const skirt=smooth(.492,1,t);
    const r=Math.sin(arc),y=7.629*Math.cos(arc);
    const tip=cheek?-5.629+1.697*(Math.abs(az)-.813)+.063*d:.012+.197*az*az+.046*d;
    const w=.098*Math.sin(u*Math.PI)*Math.sin(t*2.74)+push;
    const sweep=cheek?.046*lift-.313*skirt:0;
    return [s*(5.46+w+sweep)*r,
      cheek?mix(y,tip,skirt):y+release*tip,
      .744-1.054*r+c*(6.446+w)*r+.116*release-.289*skirt*(cheek?1:0)];
  };
  const cols=12,rows=27;
  part.grid(cols,rows,(u,t)=>{
    const h=Math.sin(u*Math.PI);
    const c=dye(jet.base,silk.light,.18+.322*h+.066*d);
    const ink=Math.max(smooth(.16,0,h),smooth(.907,1,t));
    return {p:surface(u,t),c:dye(c,jet.edge,ink*.864),art:[.23,0,.244]};
  },false,!mirror);
  part.grid(cols,rows,(u,t)=>({p:surface(u,t,-.263),c:jet.return,art:[.28,0,.11]}),false,mirror);
  for(const edge of [0,1]){
    part.grid(2,rows,(u,t)=>({p:surface(edge,t,-.263*u),c:jet.edge,art:line}),false,mirror!==!!edge);
  }
  part.grid(cols,3,(u,v)=>({p:surface(u,1,-.263*v),c:jet.edge,art:line}),false,!mirror);
  // Broken lavender reflection follows a single arc across the dark fringe.
  const peak=[[0,.01],[.19,.047],[.26,.123],[.43,.038],[.641,.057],[.8,-.015],[1,.038]];
  part.grid(20,4,(u,v)=>{
    const sheen=curve(peak,u)[1];
    const f=cheek?.599:1;
    const t=(.483+.044*Math.abs(mix(a,b,u))+.021*d+.033*u+(sheen+.031)*v)*f;
    const c=dye(silk.light,jet.glint,(.426+.135*d)*Math.sin(Math.PI*u)**.24);
    return {p:surface(u,t,.026),c,art:[.56,0,.117]};
  },false,!mirror);
}
