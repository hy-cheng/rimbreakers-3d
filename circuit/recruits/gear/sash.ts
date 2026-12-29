import { mix, smooth } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { band, facing, stand } from './cuts';
import { across, Detail, fabric, steps, tilted } from './detail';
import { drape, shift } from './surface';

type Weave=[dark:string,fold:string,dye:string,light:string];
const plum:Weave=['#491843','#902684','#C537BD','#ED64DF'];
const belts:Record<string,Weave>={
  jun:['#5B151C','#932126','#DA3425','#F35940'],
  mei:['#10251C','#133C26','#286039','#438346'],
  odette:['#140F1A','#241F25','#332D33','#51444C'],
};

function knot(g:Detail,x:number,y:number,colors:Weave,scale:number){
  const [dark,fold,dye,light]=colors, at=g.mount(x,y,.69);
  const base=tilted(at,-.18);
  g.oval(base,1.79*scale,1.26*scale,.85,dark,fabric);
  g.oval(base,1.72*scale,1.21*scale,.96,fold,fabric);
  const roll=tilted(at,.34);
  for(const s of sides){
    const strip=[dark,fold,dye,light,dye,dye,fold,dark];
    g.grid(steps(14,t=>steps(strip.length,u=>{
      const a=(t-.5)*3.39, ridge=Math.cos(a);
      const w=(.75+.41*ridge)*scale;
      return roll(s*.51*scale+(u-.5)*w,1.28*Math.sin(a)*scale,
        (.99+.23*Math.sin(Math.PI*u))*ridge+.06*s);
    })),across(strip));
  }
}

// A heavy cotton belt bridges the edge of the jacket. Borrow the actual
// joint weights there, but carry the cloth out past the hem in one curve.
function beltEnd(g:Detail,colors:Weave,s:number,span:number,length:number){
  const [dark,fold,dye,light]=colors;
  const web=[dark,fold,dye,dye,light,dye,dye,dye,dye,dye,fold,dark];
  const hem=g.cloth.front(s*span*.81,52.57).z+.82;
  const start=g.cloth.front(.79*s,61.51).z+1.02+.18*s;
  const rows=steps(36,t=>steps(web.length,u=>{
    const a=u*2-1;
    const arc=1-(1-t)**2.52;
    const mid=s*mix(.76,span,arc)+.131*Math.sin(4.61*t);
    const x=mid+a*(.651+.678*smooth(4*t));
    const y=61.51-length*t+.18*s*a*t*t;
    const pt=g.cloth.front(x,y);
    const z=mix(start,hem,1-Math.max(0,1-t*1.94)**3);
    const ridge=.173*(1-a*a)-.128*s*a+.063*Math.sin(6*u+3*t);
    return pt.setZ(z+ridge+.14*s*(1-t)+.228*t*t);
  })).reverse();
  drape(rows,7);
  g.grid(rows,across(web));
  for(const i of [0,web.length]){
    const edge=rows.map(row=>row[i]);
    g.grid(edge.map(p=>i?[p,shift(p,0,0,-.281)]:[shift(p,0,0,-.281),p]),fold);
  }
  g.grid([rows[0].map(p=>shift(p,0,0,-.281)),rows[0]],dark);
  g.line(rows[0],.071,dark);
  g.line(rows[2],.042,fold);
}

// Lighter ribbons can fan out from the knot. Keep the longest sweep
// between the thigh and the hand, with a separate depth for each layer.
function tail(g:Detail,x:number,end:number,length:number,w:number,free:number,cut:number,layer:number){
  const [dark,fold,dye,light]=plum;
  const web=[dark,fold,dye,light,dye,dye,dye,dye,fold,dark];
  const rows=steps(32,t=>steps(web.length,u=>{
    const a=2*u-1,spread=smooth(t*1.36),tip=t**4;
    const h=61.55-length*t+tip*(cut*a-.63*Math.abs(free)*a*a);
    const mid=mix(x,end,.46*t+.54*spread)+.14*Math.sin(4.63*t);
    const seat=mid+a*w*(.56+.44*smooth(t*4));
    const lift=mix(.54,layer,smooth(t*length/2.1))+.49*Math.sin(Math.PI*Math.min(t*3,1))+.38*tip
      +.14*Math.sin(u*5.35+2.03*t)+free*.14*Math.sin(6*t);
    const p=g.cloth.front(seat,h,lift);
    // The outer streamers ride the same leg as the inner ends. Lateral
    // displacement belongs to the ribbon, never to the rig or the leg.
    return shift(p,free*(2.21*spread+.64*tip+.43*Math.sin(t*7)),0,.41*Math.abs(free)*tip);
  })).reverse();
  drape(rows,3);
  g.grid(rows,across(web));
  g.line(rows[0],.066,dark);
}

export function gi(g:Detail,id:string){
  const colors=belts[id],[dark,fold,dye,light]=colors;
  const cotton=g.team?.primary??'#FFFAFF',edge=g.team?.deep??'#AEA1B5',rib=g.team?.fold??'#DCD4E1';
  const stitch=g.team?.shine??rib;
  const piping=[edge,stitch,cotton,cotton,rib,cotton,cotton,rib,cotton,cotton,stitch,edge];
  stand(g,79.86,82.49,[edge,rib,cotton,cotton,cotton,rib,cotton,cotton],.727,.29,.08);
  // The right facing tucks under the left. The double row of folded
  // cotton runs unbroken into the coloured wrap at the waist.
  facing(g,[[70.49,-.17,1.7],[73.22,-1.85,1.09],[77.45,-3.95,-1.22],
    [80.42,-4.71,-2.53],[82.27,-3.09,-2.12]],piping,.19,.11);
  facing(g,[[61.13,-4.98,-1.8],[65.43,-3.64,-.62],[71.86,-.98,1.83],
    [77.38,1.38,3.94],[80.47,2.58,4.7],[82.25,2.15,3.05]],piping,.376,.135);
  band(g,61.52,2.96,[dark,fold,dye,dye,dye,fold,dye,dye,light,dark],.53,
    a=>-.23*Math.cos(a)+.09*Math.sin(2*a));
  const length=id==='jun'?18.1:id==='mei'?16.71:16.07;
  const span=id==='jun'?4.76:4.29;
  g.panel('belt');
  for(const s of sides)beltEnd(g,colors,s,span,length+.29*s);
  g.panel('fixed');
  knot(g,.07,61.39,colors,1.14);
}

export function ninja(g:Detail,id:string){
  const sami=id==='sami',nico=id==='nico',side=sami?1:-1;
  const [dark,fold,dye,light]=plum;
  const web=[dark,fold,dye,dye,dye,dye,light,dye,fold,dark];
  stand(g,77.78,85.83,['#231323','#36203A','#452A48','#36203A','#29162F',
    '#38213E','#422847','#36203A','#2A172D','#36203A','#29162F']);
  // Sami wears a single lower sash from the left hip.
  // Nico wears both diagonals. Yori has just the high, over-shoulder one.
  for(const back of [false,true]){
    if(sami||nico){
      const rows=steps(36,t=>steps(web.length,u=>{
        const a=mix(-Math.PI/2,.92,t);
        const width=sami?mix(3.41,2.52,t):2.57;
        const h=mix(69.32,sami?62.24:61.82,t)+width*(u-.5);
        return g.cloth.wrap(back?Math.PI-a:a,h,.24+.087*Math.sin(u*Math.PI));
      }));
      g.grid(back?rows:rows.reverse(),across(web));
    }
    if(!sami){
      const rows=steps(34,t=>steps(web.length,u=>{
        const a=mix(-Math.PI/2,Math.PI/2,t);
        const h=mix(69.4,81.46,smooth(t))+(u-.5)*2.35;
        return g.cloth.wrap(back?Math.PI-a:a,h,.382+.101*Math.sin(u*Math.PI));
      }));
      g.grid(back?rows:rows.reverse(),across(web));
    }
  }
  const x=side*g.b.hip*(sami?.942:nico?.62:.86);
  band(g,61.25,3.05,[dark,fold,dye,dye,light,fold,dye,dye,light,dark],.47,
    (a,t)=>side*Math.sin(a)*((sami?1.49:.9)-.52*t)-.14*Math.cos(2*a));
  g.panel('ribbon');
  tail(g,x,.62*x,6.94,1.11,0,side*.38,1.52);
  tail(g,x,side*(sami?3.59:4.77),14.65,1.39,0,side*1.29,1.07);
  tail(g,x,side*(sami?5.87:5.43),sami?10.96:9.82,1.13,side*(sami?.76:.624),side*.81,.47);
  if(sami)tail(g,x,5.23,17.62,1.16,.441,.91,.668);
  g.panel('fixed');
  knot(g,x,sami?61.97:61.52,plum,1.03);
}
