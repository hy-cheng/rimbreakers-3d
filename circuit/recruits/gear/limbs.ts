import { gold } from '../../../2d/ink';
import { mix, tau } from '../../../toon/mesh';
import { sides, type Side } from '../../../toon/roster';
import { Detail, frame, iron, leather, linen, metal, round, steel, steps } from './detail';
import { Surface, shift } from './surface';

function band(g:Detail,surface:Surface,h:number,w:number,lift:number,colors:string[]){
  g.grid(steps(colors.length,t=>round(36,a=>
    surface.wrap(a,h+w*(t-.5),.042+lift*Math.sin(t*Math.PI)**.55)
  )),(_,j)=>colors[j],leather,true);
}

export function toggles(g:Detail){
  for(const s of sides){
    const part=g.kit.garments.get((s>0?'Left':'Right')+' leg gear / tights')!;
    const band=new Surface([part.geometry],s*g.b.hip);
    const anchor=band.wrap(s*1.23,11.97,.15);
    const loop=steps(27,t=>shift(anchor,s*(2.21*Math.sin(t*Math.PI)+.71*Math.sin(t*tau)),-3.58*Math.sin(t*Math.PI),.71*t));
    g.line(loop,.177,iron,leather);
    g.line(loop.map(p=>shift(p,0,0,.1)),.126,'#C3E538');
    g.oval(frame(anchor),.46,.39,.4,'#58494B',leather);
  }
}

// The aperture, its return and both stays live on the right leg's own
// patella. In a deep bend, the upper and lower edges take different bones.
export function brace(g:Detail){
  const knee=new Surface([g.kit.skin.geometry],-g.b.hip);
  const mid=32.1,black='#16141D',face='#312E35',rim='#47424B';
  const opening=(y:number)=>.573*Math.sqrt(Math.max(0,1-((y-mid)/1.62)**2));
  g.grid(steps(30,t=>steps(48,u=>{
    const y=mid+8.47*(t-.5),gap=opening(y);
    return knee.wrap(mix(gap,tau-gap,u),y,.174);
  })),face,leather);
  const lip=steps(40,t=>knee.wrap(.573*Math.cos(t*tau),mid+1.62*Math.sin(t*tau),.187));
  g.line(lip,.294,black,leather,8);
  g.line(steps(24,t=>{
    const a=.23+2.62*t;
    return knee.wrap(.64*Math.cos(a),mid+1.92*Math.sin(a),.279);
  }),.093,rim);
  for(const s of sides){
    band(g,knee,mid+s*3.61,2.16,.348,[black,face,rim,face,face,face,black]);
    const a=1.23*s;
    const at=frame(knee.wrap(a,mid,.238),knee.wrap(a+.13,mid).sub(knee.wrap(a-.13,mid)));
    g.block(at,.716,1.847,.34,[black,black,rim,'#211F27']);
    g.block((x,y,z=0)=>at(x,y,z+.34),.316,.86,.095,[iron,iron,rim,black]);
    for(const d of sides){
      const y=mid+d*3.61;
      g.grid(steps(7,t=>steps(4,u=>knee.wrap(a+(u-.5)*.31,y+1.99*(t-.5),
        .35+.111*Math.sin(Math.PI*t)))),face,leather);
    }
  }
}

function wrist(g:Detail,s:Side){
  return new Surface([g.kit.skin.geometry],s*g.b.shoulder);
}

export function bangles(g:Detail,s:Side,n:number,silver=false){
  const skin=wrist(g,s);
  for(let i=0;i<n;i++){
    const y=51.63+.753*i, r=silver?.3:n===1?.247:.223;
    const roll=(t:number,lift:number)=>{
      const a=t*tau;
      return skin.wrap(a,y+.079*Math.sin(a*2+i*2.34),lift);
    };
    g.line(steps(30,t=>roll(t,r)),r+.087,silver?'#4C404E':'#6B331F',leather,8);
    g.line(steps(30,t=>roll(t,r+.118)),r,silver?steel:gold,metal,8);
    g.line(steps(8,t=>roll(.031+t*.137,r*2+.098)),.052,linen);
  }
}

export function watch(g:Detail,silver=false){
  const skin=wrist(g,1),centre=52.37,a=1.037;
  const dark=silver?'#534957':'#15141B',face=silver?steel:'#322C32';
  band(g,skin,centre,2.17,.277,[dark,face,face,face,face,face,dark]);
  if(silver){
    for(let i=0;i<18;i++){
      const angle=i*tau/18;
      g.line(steps(4,t=>skin.wrap(angle,centre+1.78*(t-.5),.308)),.047,dark);
    }
  }
  const at=frame(skin.wrap(a,centre,.237),skin.wrap(a+.09,centre).sub(skin.wrap(a-.09,centre)));
  const ring=(d:number,w:number,r:number,dye:string)=>
    g.line(steps(22,t=>at(w*Math.cos(t*tau),w*Math.sin(t*tau),d)),r,dye,metal,7);
  g.oval(at,1.39,1.39,.383,dark,leather,20);
  ring(.322,1.041,.211,silver?steel:'#4C4850');
  g.oval((x,y,z=0)=>at(x,y,z+.355),.939,.939,.185,silver?'#E8DFE2':'#1F1E26',metal,16);
  const ink=silver?iron:steel;
  g.line([at(-.356,.33,.525),at(0,0,.555),at(.21,.68,.537)],.069,ink);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    g.line([at(.697*Math.cos(a),.697*Math.sin(a),.5),at(.843*Math.cos(a),.843*Math.sin(a),.475)],.051,ink);
  }
}
