import {bell,mix} from '../../../toon/mesh';
import {sides} from '../../../toon/roster';
import {Detail,frame,iron,linen,steps,seam} from './detail';
import {shift,Surface} from './surface';
import {band} from './cuts';

function shorts(g:Detail,side:number){
  const body=g.kit.garments.get('Jersey and shorts / shorts')!;
  return new Surface([body.geometry],side*g.b.hip);
}

// Bellows pockets sit on the outer thigh and carry the leg's own weights.
// The flap overhangs the gusset, with the press stud sunk into its centre.
export function fieldPockets(g:Detail){
  const dye=g.team?.primary??'#F5AC28',light=g.team?.shine??'#FFD967';
  const seamDye=g.team?.shadow??'#844822',dark=g.team?.deep??'#4D2922';
  for(const s of sides){
    const leg=shorts(g,s);
    const panel=(u:number,y:number,depth:number)=>leg.wrap(1.12*s+(u-.5)*1.76,y,depth);
    const shell=steps(14,t=>steps(20,u=>{
      const face=Math.sin(Math.PI*u)**.34;
      const pleat=.19*bell(u-.49,.042)-.24*bell(u-.56,.036);
      return panel(u,43.14+7.91*t+.18*Math.sin(4*u),.12+face*(.72+pleat)*Math.sin(Math.PI*t)**.28);
    }));
    g.grid(shell,a=>Math.sin(a*.5)<.23?seamDye:dye);
    for(const i of [1,10,19])g.line(shell.map(row=>row[i]),.063,i===10?seamDye:light);
    const flap=steps(8,t=>steps(22,u=>panel(u*1.05-.025,48.87+t*2.55-.56*Math.sin(Math.PI*u)*(1-t),
      .19+(.81-.67*t)*Math.sin(u*Math.PI)**.26)));
    g.grid(flap,(_,j)=>j===0?dark:j===1?light:dye);
    g.line(flap[0],.098,seamDye);
    const at=flap[3][11];
    g.stud(frame(at,flap[3][12].clone().sub(flap[3][10])),.37,'#E6C582');
  }
}

// The pouch has a sewn horizontal crest and a rolled undercut at each
// diagonal opening. Giving the lip its own thickness keeps it legible below
// the ball when the waist folds into a low stance.
export function fleece(g:Detail){
  const face=g.team?.primary??'#254338',turn=g.team?.shadow??'#122920';
  const high=g.team?.shine??'#47634F';
  const pouch=steps(14,t=>steps(26,u=>{
    const x=(u*2-1)*mix(7.07,3.67,t**1.45);
    const y=62.38+t*6.1+.24*Math.cos(3*u+t);
    const puff=.44*Math.sin(Math.PI*t)**.62+.19*bell(t-.28-.11*u,.16);
    return g.cloth.front(x,y,.16+puff);
  }));
  g.grid(pouch,(_,j)=>j===0||j===13?turn:face);
  for(const i of [0,26]){
    const lip=pouch.map(row=>row[i]);
    g.line(lip,.24,turn);
    g.line(lip.map(p=>shift(p,0,0,.12)),.16,high);
    g.line(pouch.map(row=>row[i===0?1:25]),.056,turn);
  }
  g.line(pouch[13],.08,high);
  band(g,62.07,1.78,[turn,face,face,face,face,high,turn],.26);
}

export function bindings(g:Detail,id:string){
  const cue=id==='cue',drew=id==='drew';
  const edge=cue?'#188F99':drew?linen:g.team?.shadow??'#AB6723';
  const dark=g.team?.deep??iron;
  const hem=drew?39.7:cue?47.7:39.3;
  for(const s of sides){
    const leg=shorts(g,s);
    // The hand-sewn binding turns at the side vent. Its ends dive
    // back into the panel before reaching the split between the legs.
    const tape=steps(42,t=>{
      const a=.37+2.47*t;
      const height=hem+1.22+(cue?1.66:drew?3.35:.48)*bell(a-1.31,.27);
      const end=Math.min(1,t*9,(1-t)*9);
      return leg.wrap(a*s,height,mix(-.41,.13,end));
    });
    g.line(tape,cue?.145:.125,edge,seam);
    if(!drew)continue;
    g.line(tape.map(p=>shift(p,0,.39)),.081,dark,seam);
    const braid=steps(32,t=>leg.wrap(s*(1.31-.43*t),hem+4.39+t*14.72,.152));
    g.line(braid,.244,dark);g.line(braid.map(p=>shift(p,0,0,.125)),.179,linen);
  }
}

// The flat waistband on the jeans uses the hip surface, separate from
// the loose legs. Each keeper returns under both edges of the belt.
export function denim(g:Detail,stone:boolean){
  const thread=stone?'#E4DDCF':'#DDAF79',wash=stone?'#AEB2B6':'#6E5A54';
  const shade=stone?'#535467':'#423035';
  band(g,61.07,2.45,[shade,thread,wash,wash,wash,wash,thread,shade],.16);
  for(const s of sides){
    for(const angle of [.63,1.54,2.69]){
      const keep=steps(11,t=>steps(5,u=>g.cloth.wrap(s*angle+.15*(u-.5)+s*.023*t,
        59.25+t*3.34,.085+.41*Math.sin(t*Math.PI)**.5)));
      g.grid(keep,a=>Math.sin(a*.5)<.32?shade:wash);
      g.line(keep.map(row=>row[1]),.047,thread);
    }
    const pocket=steps(21,t=>g.cloth.wrap(s*(.52+.95*t),59.66-3.69*Math.sin(t*Math.PI*.5),.09));
    g.line(pocket,.131,shade);
    g.line(pocket.map(p=>shift(p,0,.13)),.059,thread);
    g.stud(g.mount(s*4.26,59.13,.19),.218,'#B8884D');
  }
  if(!stone){
    g.stud(g.mount(0,61,.38),.48,'#CF9D6A');
    const fly=steps(18,t=>g.cloth.front(1.14*(1-t**4),59.92-6.34*t,.09));
    g.line(fly,.127,shade);g.line(fly.map(p=>shift(p,-.133,0,.089)),.052,thread);
    for(const s of sides){
      const leg=shorts(g,s);
      for(let i=0;i<32;i++){
        const angle=i*Math.PI/16;
        const anchor=leg.wrap(angle,35.48,.095);
        const length=.46+Math.sin(i*1.81+s)**4*1.22;
        g.line([anchor,shift(anchor,.12,-.62,.018),shift(anchor,.18*Math.cos(i),-.55-length,.13)],.062,
          i%3?thread:shade,seam,4);
      }
    }
  }
}

// Rest the narrow underlayer straps over the shoulder surface. On the
// dropped side the ends tuck inside the folded sweatshirt neckline.
export function underlayer(g:Detail,id:string){
  const halter=id==='kitt',indy=id==='indy',bly=id==='bly';
  const piping=halter?'#CCE74B':indy?'#F49030':bly?'#6E438E':'#FFCE4B';
  const width=halter?.119:bly?.36:.211;
  for(const s of sides){
    if((indy&&s<0)||(bly&&s>0))continue;
    const strap=steps(31,t=>{
      const x=halter?mix(3.19,2.47,Math.sin(t*Math.PI)):bly?4.36:3.76;
      const start=halter?.29:indy?.49:.16;
      const angle=mix(start,halter?1.59:Math.PI-.24,t);
      const tuck=Math.min(1,t*20,(1-t)*20);
      return g.cloth.shoulder(x*s,angle,mix(-.32,.066,tuck));
    });
    if(!halter){
      // Continue below the shoulder chart to bury both ends in the
      // underlayer. Use the local garment weights through the chest.
      for(const back of [false,true]){
        const edge=strap[back?strap.length-1:0];
        const end=indy?(back?74.02:74.72):bly?72.86:back?(s<0?73.14:72.29):s<0?74.25:73.75;
        const tail=steps(10,t=>g.cloth.front(
          edge.x*(1-(bly?.15:indy?.22:back?.08:.31)*t*t),mix(edge.y,end,t),
          .085-.8*Math.max(0,(t-.65)/.35),back));
        if(back)strap.splice(strap.length-1,1,...tail);
        else strap.splice(0,1,...tail.reverse());
      }
    }
    g.line(strap,width+.035,halter?'#756223':bly?'#50376F':'#9C582C',seam);
    g.line(strap.map((p,i)=>shift(p,0,.082*Math.sin(i*Math.PI/(strap.length-1)),.08*Math.cos(i*Math.PI/(strap.length-1)))),width,piping,seam);
  }
}
