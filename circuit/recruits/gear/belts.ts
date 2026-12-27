import { gold } from '../../../2d/ink';
import { sides } from '../../../toon/roster';
import { band, facing } from './cuts';
import { across, Detail, frame, iron, leather, metal, steel, steps } from './detail';

const seam='#17151C',glint='#544950',body='#322E32';

function pouch(g:Detail,a:number,small:boolean){
  const c=g.cloth,y=60.73;
  const at=frame(c.wrap(a,y,.22),c.wrap(a+.12,y).sub(c.wrap(a-.12,y)));
  const w=small?1.05:1.26,h=small?1.86:2.19;
  g.block(at,w,h,.89,[seam,seam,'#474042','#332D32']);
  const flap=[[-w,h*.96],[w,h*.96],[w,.26],[w*.78,-.12],[0,-.48],[-w*.78,-.12],[-w,.26]];
  g.plate((x,y,z=0)=>at(x,y,.845+z),flap,.263,[seam,seam,'#534A4A','#40393A'],leather);
  g.stud((x,y,z=0)=>at(x,y+.14,1.13+z),.226);
}

export function belt(g:Detail,kind:'duty'|'office'|'pit'|'varsity'|'lift',extraPouches=false){
  const lift=kind==='lift',duty=kind==='duty',pink=kind==='varsity',pit=kind==='pit';
  const y=60.95,h=lift?3.82:pink?1.87:duty?2.87:pit?2.38:1.98;
  const face=pink?'#CE1746':kind==='office'?'#28232F':body;
  const edge=pink?'#6E1036':seam,hi=pink?'#FD4475':glint;
  const strip=lift?[edge,gold,hi,face,face,face,face,face,face,glint,gold,edge]:
    [edge,hi,face,face,face,face,hi,edge];
  band(g,y,h,strip,.34,a=>-.096*Math.cos(2*a),leather);
  const keeper=pit?'#225264':pink?'#B01145':lift?body:kind==='office'?'#3E394C':'#25222A';
  for(const a of lift?[.48,2.71,-2.71]:[.54,-.54,1.64,-1.64,2.57,-2.57]){
    const swatch=[edge,hi,keeper,keeper,keeper,edge],width=lift?.082:.094;
    g.grid(steps(9,t=>steps(swatch.length,u=>{
      const lift=.49+.086*Math.sin(t*Math.PI)-.31*(2*t-1)**8;
      return g.cloth.wrap(a+width*(2*u-1),y+(t-.5)*(h+.46),lift);
    })),across(swatch),leather);
  }
  if(lift){
    for(const x of [-5.07,-3.89,-2.71]){
      for(const v of [-.54,.54]){
        const at=g.mount(x,y+v,.471);
        g.oval(at,.171,.18,.07,'#945D2E',metal,8);
        g.oval((x,y,z=0)=>at(x,y,.049+z),.106,.113,.076,'#100F15',leather,8);
      }
    }
    facing(g,[[y-1.57,1,3.68],[y-1.12,1,4.22],[y+1.12,1,4.22],[y+1.57,1,3.68]],
      [iron,body,body,body,glint,iron],.422,.074,leather);
  }
  const at=g.mount(0,y-.069,lift?.727:.579);
  g.buckle(at,lift?1.76:pit?1.44:duty?1.23:1.35,h*(lift?.486:.47),
    duty||pink||lift?gold:steel,!duty,lift?.232:.153,lift?.748:.24);
  if(lift){
    // The strap crosses the far roller and doubles back under a keeper.
    // The near roller and short prong remain exposed in front.
    g.block((x,y,z=0)=>at(x+1.83,y,z+.111),.469,1.64,.264,[seam,seam,glint,body]);
    for(const s of sides){
      g.oval((x,y,z=0)=>at(x+.584,y+s*.532,z-.088),.144,.14,.091,seam,leather,8);
    }
  }
  if(duty){
    for(const s of sides){
      pouch(g,(g.b.mens?.57:.69)*s,false);
      if(extraPouches)pouch(g,1.21*s,true);
    }
  }
}
