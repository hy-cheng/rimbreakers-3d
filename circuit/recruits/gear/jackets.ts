import { gold } from '../../../2d/ink';
import { bell, mix, tau } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { belt } from './belts';
import { facing, stand, type Cut } from './cuts';
import { Detail, fabric, iron, linen, metal, steel, steps, tilted } from './detail';
import { whistle } from './jewelry';
import { shift } from './surface';

const navy='#233889',green='#1B4636',teal='#174454',orange='#FF7822';

function pull(g:Detail,x:number,y:number,dye:string,lift=.41,angle=0){
  const at=tilted(g.mount(x,y,lift),angle);
  g.block(at,.372,.398,.234,[iron,iron,linen,dye],metal);
  g.block((x,y,z=0)=>at(x,y-.47,.214+z),.309,.527,.135,[iron,iron,linen,dye],metal);
  g.buckle((x,y,z=0)=>at(x,y-1.09,z+.32),.244,.289,dye,false,.078);
}

// Stiff racing collars turn up away from the neck. Fit the lower seam
// to the suit and sweep its free edge forward at the two zipper stops.
function pitCollar(g:Detail){
  const trim='#102636',lining='#286375',scale=mix(1,g.b.build,.56);
  const rings=steps(13,t=>steps(52,u=>{
    const a=mix(.684,tau-.684,u),f=Math.max(0,Math.cos(a)),rear=Math.max(0,-Math.cos(a));
    const foot=81.48-2.87*f*f-3.26*rear**2.31;
    const crest=83.94+.29*f+.361*bell(Math.min(u,1-u),.087);
    const y=mix(foot,crest,t);
    const seam=g.cloth.wrap(a,foot,.246);
    const p=g.cloth.wrap(a,y);
    const angle=mix(.48,tau-.48,u),flare=scale*(5.74-.56*rear);
    const roll=.169*Math.sin(Math.PI*t);
    p.x=mix(seam.x,Math.sin(angle)*flare,t)-roll*Math.sin(a);
    p.z=mix(seam.z,Math.cos(angle)*(4.27+.98*f)*scale,t)+.16*f*Math.sin(Math.PI*t);
    return p;
  }));
  g.grid(rings,(a,j)=>{
    const i=Math.floor(a*53/tau);
    if(j===12)return gold;
    if(j===11||j===0||i===0||i===51)return trim;
    if(i<7||i>44)return i===6||i===45?'#347787':lining;
    return teal;
  });
  const lip=rings.at(-1)!;
  const inset=lip.map(p=>shift(p,-.083*p.x,-.085,-.083*p.z));
  g.grid([lip,inset],gold);
  g.grid([inset,inset.map(p=>shift(p,-.048*p.x,-.736,-.048*p.z))],trim);
  return rings;
}

// The teeth terminate at a real slider. Match the white insert between
// the two folded edges, leaving the chest numbers on their own side.
export function zipJacket(g:Detail,id:string){
  const kat=id==='kat',ren=id==='ren',pip=id==='pip',pit=id==='dash'||id==='riggs';
  const material=pit?teal:g.team?.primary??(kat?'#B73030':pip?green:'#273E96');
  const edge=kat?linen:pip?gold:ren?orange:steel;
  const stop=kat?72.74:ren?84.73:pip?78.42:74.66;
  const base=kat?66.78:ren?70.31:pip?62.72:61.68;
  if(ren){
    stand(g,78.61,85.47,['#152469',material,material,material,material,material,material,'#192F7D']);
  }else{
    const top=kat?84.29:84.74;
    const rings=pit?pitCollar(g):stand(g,78.83,top,[iron,material,material,material,material,material,material,
      kat?linen:gold],.747,kat?.54:1.02);
    for(const s of sides){
      const anchor=rings[0][s<0?rings[0].length-1:0];
      const x=Math.abs(anchor.x),y=anchor.y;
      const shape:Cut[]=[
        [stop-.2,.027,.327],[mix(stop,y,.54),x*.42,x*.42+(pit?1.19:.87)],[y,x,x+(pit?1.48:1.08)],
      ];
      const colors=[iron,edge,material,material,material,material];
      const cuts=shape.map(([y,l,r])=>[y,s>0?l:-r,s>0?r:-l] as Cut);
      facing(g,cuts,s>0?colors:colors.reverse(),.263,.098);
      const lip=rings.map(row=>row[s<0?row.length-1:0]);
      g.line(lip,.117,edge);
    }
  }
  if(pit)belt(g,'pit');
  const w=ren?.298:.216;
  const track:Cut[]=ren?[
    [base,-w,w],[77.36,-w,w],[78.62,-w,w,.384],[81.57,-w,w,.51],[stop,-w,w,.422],
  ]:[[base,-w,w],[stop,-w,w]];
  facing(g,track,[iron,edge,edge,edge,iron],.177,.112);
  pull(g,0,stop-.14,edge,ren?.54:.373,.083);
  if(pip)whistle(g);
}

function hood(g:Detail,remy:boolean,id=''){
  const c=g.cloth,shell=g.team?.primary??(remy?navy:id==='fader'?'#282437':id==='kitt'?'#362E38':id==='ro'?'#293A32':green);
  const dark=id==='fader'||id==='kitt';
  const fold=g.team?.shadow??(remy?'#172050':dark?'#191727':'#0D2B24');
  const lining=remy?orange:g.team?.shine??(dark?'#494050':'#346049');
  const width=remy?5.78:id?6:5.19;
  // A folded hood gathers behind the nape and settles on the back. The
  // opening has a separate lining and two shoulders anchored to the vest.
  const rows=steps(23,t=>steps(32,u=>{
    const side=2*u-1, span=1-.91*side*side;
    const y=79.3+span*mix(-8.38,1.61,t)+.171*Math.sin(side*4);
    const drape=(id?3.17:1.96)*Math.sin(t*Math.PI)**.73+.69*bell(t-.73+.18*side,.117);
    const tuck=.43*bell(t-.59-.171*side,.086);
    const p=c.front(-side*width,y,.097+span*(drape-tuck)+(remy?.24*t*t:0),true);
    return p;
  }));
  g.grid(rows,(_,j)=>j===0||j===22?fold:j>17?lining:shell);
  g.line(rows[17],.135,remy?'#EFE5DF':fold);
  g.line(rows[14].slice(3,-3),.097,fold);
  // The opening falls away at the sternum, leaving a visible neck.
  // The turned collar shows the inside of the hood all the way to the
  // neck. Meet the orange lining below the roll on the two shoulders.
  if(id){
    for(const side of sides){
      // Carry the folded hood from behind the neck over the shoulder
      // seam, returning under the drawcord at the collar bone.
      const roll=steps(24,t=>steps(10,u=>{
        const s=side>0?u:1-u;
        const x=(id==='kitt'?3.71:2.63)+1.39*t+(1.63+.67*t)*s;
        const angle=mix(.62+.13*s,2.47-.11*s,t);
        const radius=.14+Math.sin(s*Math.PI)**.64*(id==='kitt'?.53:.71+1.06*Math.sin(Math.PI*t));
        return c.shoulder(side*x,angle,radius);
      }));
      g.grid(roll,a=>{
        const i=Math.floor(a*11/tau);
        return i===0||i===9?fold:i===(side>0?2:7)?lining:shell;
      });
    }
  }
  if(id==='kitt')return;
  const inner=remy?lining:shell;
  stand(g,remy?78.63:76.77,82.66,[fold,inner,inner,inner,lining,lining,lining,fold],
    remy?.87:0,.66,remy?1.27:3.42,remy?.29:0);
  if(remy){
    for(const s of sides){
      const rows=steps(17,t=>steps(8,u=>{
        const a=s>0?u:1-u;
        const x=mix(2.38,2.94,t)+(1.27+.711*t)*a;
        return c.shoulder(s*x,mix(.766+.181*a,2.36,t),.261+.535*Math.sin(a*Math.PI));
      }));
      g.grid(rows,a=>{
        const i=Math.floor(a*9/tau),j=s>0?i:7-i;
        return j===0?fold:j<5?lining:j===5?linen:shell;
      });
    }
    return;
  }
  for(const s of sides){
    const cord=steps(25,t=>c.front(s*(3.28+.526*t+.19*Math.sin(t*4.61)),
      78.94-(8.91+s*.414)*t,.382+.328*(1-t)**5+.251*t));
    g.panel('cord');
    g.line(cord,id==='drew'?.319:.193,fold);
    g.line(cord.map(p=>shift(p,0,0,.136)),id==='drew'?.246:id==='ro'?.17:.144,id==='fader'?'#F23C80':'#FFEBCF');
    const tip=cord.at(-1)!;
    if(id==='ro')g.oval(g.mount(tip.x,tip.y,.82),.39,.36,.33,linen);
    g.line([tip,shift(tip,.032*s,-.731,.058)],.185,linen,metal);
    g.panel('fixed');
    g.stud(g.mount(cord[0].x,cord[0].y,.632),.267,linen);
  }
}

export function trackLayers(g:Detail,id:string){
  if(id==='drew'||id==='ro'||id==='fader'||id==='kitt'){
    hood(g,false,id);
    if(id==='kitt'){
      for(const s of sides){
        // The zipper follows the curved edge of the open track jacket.
        const placket=steps(41,t=>steps(8,u=>{
          const a=s>0?u:1-u;
          const x=4.6+5*t-7.5*t*t+.16*Math.sin(t*6.24);
          const lip=.34*Math.sin(a*Math.PI)+.5*bell(t-.18,.21);
          return g.cloth.front(s*(x+a*(.96+.61*(1-t))),82-20*t-2*t*t,.118+lip);
        }));
        const shade=g.team?.shadow??'#211A28',face=g.team?.primary??'#4C3B47';
        g.grid(placket,a=>Math.sin(a*.5)<.48?shade:face);
        const points=placket.map(row=>row[s>0?0:8]);
        g.line(points,.29,iron);
        g.line(points.map(v=>shift(v,0,0,.135)),.109,steel,metal);
        for(const p of points.slice(4,-1)){
          g.line([shift(p,-.118,.05,.2),shift(p,.118,-.05,.2)],.061,linen,metal,4);
        }
        if(s<0)pull(g,-2.34,61.97,steel,.56,.22);
      }
    }
    return;
  }
  const dye=g.team?.primary??(id==='buzzer'?'#20382B':id==='nae'?'#951F32':'#71775F');
  const trim=id==='buzzer'?orange:steel;
  const top=id==='super'?81.71:84.21;
  stand(g,78.7,top,[iron,dye,dye,dye,dye,dye,dye,iron]);
  const w=id==='buzzer'?.29:.19,base=id==='nae'?73.1:61.35;
  facing(g,[[base,-w,w],[77,-w,w],[79,-w,w,.35],[top-.21,-w,w,.5]],[iron,trim,trim,trim,iron],.151,.12);
  pull(g,0,top-.65,trim,.64,.085);
}

function varsity(g:Detail){
  const edge='#161833',red='#CA244A',rib='#252446';
  stand(g,78.29,82.63,[edge,rib,linen,red,linen,rib],1.04,.24);
  // Turn the bands down into the plackets instead of ending them on
  // the neck. The outer navy rib meets the top press stud on each side.
  for(const s of sides){
    const rows=steps(18,t=>steps(9,u=>{
      const a=s>0?u:1-u;
      const x=mix(2.14+.36*a,2.66,t)+a*(2.07-.147*t);
      const angle=mix(.489+.137*a,1.922-.141*a,t);
      return g.cloth.shoulder(s*x,angle,.231+.271*Math.sin(Math.PI*a)+.08*t);
    }));
    g.grid(rows,a=>{
      const i=Math.floor(a*10/tau),j=s>0?i:8-i;
      return j===0||j===8?edge:j===1||j===7?rib:j<4||j>5?linen:red;
    });
    g.line(rows[0],.09,edge);
  }
  belt(g,'varsity');
}

function puffer(g:Detail){
  const shadow=g.team?.shadow??'#9C5211';
  const fold=steps(13,t=>steps(52,u=>{
    const a=mix(.716,tau-.716,u),f=Math.max(0,Math.cos(a));
    const y=mix(81.69-4.12*f*f-3.68*Math.max(0,-Math.cos(a))**2.49,83.72+.42*f,t);
    const puff=.3+.93*t+.77*Math.sin(Math.PI*t);
    return g.cloth.wrap(a,y,puff);
  }));
  g.grid(fold,(_,j)=>j===0||j===12?shadow:j===11?'#FFF2DF':g.team?.primary??gold,[0,.02,.34,.48]);
  for(const i of [0,52]){
    const path=fold.map(row=>row[i]);
    g.line(path,.124,shadow);
    g.line(path.map(p=>shift(p,0,0,.094)),.082,linen);
  }
}

export function outerwear(g:Detail,id:string){
  switch(id){
    case 'tess':hood(g,false);break;
    case 'remy':
      hood(g,true);
      for(const s of sides)pull(g,s*3.09*g.b.build,61.61,linen,.51,.16*s);
      break;
    case 'lux':
      puffer(g);
      pull(g,3.29*g.b.build,67.88,gold,.512,-.22);
      break;
    case 'hana':varsity(g);break;
  }
}

export function workSuit(g:Detail){
  const dark='#0D2636',light='#346B77',cream='#FCF6FB';
  stand(g,78.27,84.76,['#181722','#2D2C36','#302F39','#38363D','#302F39','#302F39','#181722']);
  // Open coveralls gathered around the hips. The back panel hangs
  // lower than the front knot and turns up over the outer thigh.
  const drape=steps(14,t=>steps(60,u=>{
    const a=mix(.049,tau-.049,u),hang=(1-Math.cos(a))*.5;
    const slant=.94*Math.sin(2.1*a)+.49*Math.sin(4*a);
    const y=mix(60.31-8.81*hang**.74,62.3+1.53*hang,t)-slant*Math.sin(Math.PI*t);
    const pleat=Math.sin(6*a+t*3.6-.64*Math.sin(a*2));
    const lift=.347+.76*Math.sin(Math.PI*t)+.21*pleat*hang+.15*Math.sin(5*a-3.1*t);
    return g.cloth.wrap(a,y,lift);
  }));
  g.grid(drape,(_,j)=>j===0?dark:j===1?light:j===7?'#103443':j===8?'#256075':teal);
  for(const s of sides){
    const wrap=steps(9,t=>steps(22,u=>{
      const a=s*mix(.03,1.99,s>0?u:1-u);
      const y=61.18-1.25*Math.abs(a)+(t-.5)*(2.45+1.762*Math.abs(a));
      return g.cloth.wrap(a,y,1.053+.379*Math.sin(t*Math.PI)+.152*Math.cos(9*t));
    }));
    g.grid(wrap,(a,j)=>{
      const i=Math.floor(a*23/tau);
      if(s<0&&i<11&&j>1&&j<6)return (Math.floor(i/2)+Math.floor(j/2))%2?cream:iron;
      return j===0?dark:j===6?light:j===7?cream:teal;
    });
    const cuff=steps(23,t=>steps(12,u=>{
      const x=s*(.39+2.77*t+.43*Math.sin(3.96*t)),a=u*2-1;
      const h=61.47-(10.27+s*.652)*t+.45*a*s*t;
      const p=g.cloth.front(x+a*(1.11+.48*t),h,.72+.66*(1-a*a)+.186*Math.sin(a*5+2*t));
      return p;
    })).reverse();
    g.grid(cuff,(a,j)=>{
      const k=Math.floor(a*13/tau);
      if(j===0||j===5)return cream;
      if(j<5)return (Math.floor(k/3)+Math.floor((j-1)/2))%2?cream:iron;
      return k===0||k===11?dark:k===1?cream:k===5?light:teal;
    });
    const lip=cuff[0],under=lip.map(p=>shift(p,0,-.319,-.876));
    g.grid([under,lip],dark);
    g.line(under,.082,cream);
    const at=tilted(g.mount(s*.62,61.23,1.15),-.42);
    g.oval(at,1.03,1.619,.92,s>0?light:teal,fabric);
  }
}
