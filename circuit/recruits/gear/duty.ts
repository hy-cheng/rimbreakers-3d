import { gold } from '../../../2d/ink';
import { mix, smooth, tau } from '../../../toon/mesh';
import { belt } from './belts';
import { shirtCollar } from './cuts';
import { Detail, iron, leather, linen, metal, round, steel, steps, tilted } from './detail';
import { watch } from './limbs';
import { drape, shift } from './surface';

// The split vest hangs outside the belt. Join the printed reflective
// stripe on the shirt, then let each corner open over its own hip.
function vest(g:Detail){
  const y=[54.31,54.53,54.91,55.62,56.26,56.78,57.46,58.08,58.76,59.44,60.15,
    60.88,61.45,62.16,62.65,62.88,63.52,64.26,64.93,65.58,65.84,66.16];
  for(const side of [-1,1]){
    const rows=y.map(h=>steps(24,t=>{
      const across=side>0?t:1-t;
      const hang=smooth((65.93-h)/10.8);
      // Meet the printed opening at the last rib, above the tape.
      // The fronts ease apart over the belt and the two radio pouches.
      const a=side*mix(.593+.087*hang,1.98,across);
      const ripple=.18*Math.sin(13*across+.49*hang)*hang;
      const lift=.055+smooth((66.12-h)/3.97)*(.64+.44*hang+ripple);
      return g.cloth.wrap(a,h+hang*(.59*across-.22*Math.sin(4*across)),lift);
    }));
    drape(rows,2);
    g.grid(rows,(_,j)=>j===0?g.team?.deep??'#94351B':j===1?g.team?.shine??'#FFAC4A':
      j===3||j===6||j===15||j===18?gold:
      j===4||j===5||j===16||j===17?'#E4D9CE':g.team?.primary??'#FF8114');
    const inner=rows.map(row=>row[side>0?0:24]);
    g.line(inner,.118,g.team?.shadow??'#AE3F18');
    g.line(rows[1],.064,g.team?.shine??'#FFB97A');
  }
}

function shield(g:Detail){
  const at=g.mount(3.3*g.b.build,72.8,.116);
  const outline=[[0,1.98],[.68,1.58],[1.48,1.46],[1.31,-.16],[.97,-.92],
    [0,-1.83],[-.97,-.92],[-1.31,-.16],[-1.48,1.46],[-.68,1.58]];
  const bronze='#98521C';
  g.plate(at,outline,.283,[iron,bronze,linen,gold]);
  const edge=outline.map(([x,y])=>at(x*.737,y*.757,.324));
  g.line([...edge,edge[0]],.07,bronze,metal);
  const star=round(10,(a,i)=>{
    const r=i%2?.33:.71;
    return [r*Math.sin(a),r*Math.cos(a)];
  });
  g.plate((x,y,z=0)=>at(x,y+.087,z+.304),star,.135,[bronze,bronze,linen,gold]);
  g.line([at(-.746,.784,.38),at(0,1.023,.388),at(.75,.784,.38)],.084,linen,metal);
  g.stud((x,y,z=0)=>at(x,y+.068,z+.461),.184);
}

export function officer(g:Detail,id:string){
  const len=id==='len',s=len?1:-1;
  belt(g,'duty',len);
  shirtCollar(g,g.team?.fold??'#56527E',g.team?.primary??'#A8B9F2',g.team?.shine??'#DDE6FF',len?.83:1.01);
  shield(g);
  if(id==='chuck'){vest(g);watch(g);}
  // Len parks his microphone on his left, clear of the badge and catch.
  // Chuck and Vera wear theirs on the right, outside the breast pocket.
  const c=g.cloth,at=tilted(g.mount(s*g.b.shoulder*.551,78.79,.268),s*.138);
  const shade='#15131F',charcoal='#323039';
  g.block(at,1.229,1.782,.742,[shade,shade,'#615C61',charcoal]);
  g.block((x,y,z=0)=>at(x,y+.296,.728+z),1.024,1.158,.183,[shade,iron,'#757071','#4A4447']);
  for(let i=0;i<5;i++){
    const y=1.063-i*.373,w=i===0?.601:.769;
    g.line([at(-w,y,.974),at(-w*.43,y+.031,.966),at(w,y,.974)],.103,shade,leather);
  }
  g.line([at(-.74,1.455,.839),at(.12,1.474,.865)],.038,steel);
  g.block((x,y,z=0)=>at(x,y-1.782,z+.198),.393,.476,.454,[shade,shade,charcoal,iron]);
  const jack=at(0,-2.054,.473);
  const start=Math.atan2(jack.x,jack.z);
  const cable=steps(134,t=>{
    const spin=tau*23*t, flex=smooth(t*9)*smooth((1-t)*6);
    const socket=len?1.18:id==='chuck'?.79-.199*smooth((t-.52)/.42):1.32;
    const a=mix(start,s*socket,smooth(t*1.46));
    const y=mix(jack.y,id==='chuck'?60.61:61.89,t);
    const radius=.109*flex;
    const p=c.wrap(a+Math.cos(spin)*radius/7.6,y,.396+radius*Math.sin(spin)+.31*t**4-.413*t**28);
    if(t<.071)p.lerp(jack,1-t/.071);
    return p;
  });
  g.line(cable,.222,shade,leather,7);
  g.line(cable.slice(8,-6).map(p=>shift(p,.081*s,0,.167)),.073,'#504B54');
}
