import { mix, smooth, tau } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { belt } from './belts';
import { suspenders } from './braces';
import { facing, shirtCollar, type Cut } from './cuts';
import { Detail, fabric, iron, linen, metal, steel, steps, tilted } from './detail';
import { drape, shift, tauten } from './surface';

function lapels(g:Detail,brick:boolean){
  const outer=brick?7.77:5.92;
  for(const s of sides){
    const side:Cut[]=[
      [66.48,-.12,.14],[68.99,.52,1.96],[73.02,1.49,outer*.609],
      [77.92,2.92,outer],[78.58,3.17,outer*.733],
      [79.36,3.39,outer*.846],[81.12,3.63,4.05],
    ];
    const c=g.team;
    const swatch=c?[c.deep,c.shine,c.primary,c.primary,c.fold,c.fold,c.shine,c.deep]:
      ['#0E0E15','#493A40','#362D34','#352C32','#30282E','#30282E','#46393C','#130F18'];
    const rows=side.map(([y,l,r])=>[y,s>0?l:-r,s>0?r:-l] as Cut);
    const edge=facing(g,rows,s>0?swatch:swatch.reverse(),s>0?.35:.26,.18);
    g.line(edge.map(row=>row[s>0?0:row.length-1]),.071,'#17121C');
    const notch=steps(6,t=>g.cloth.front(s*mix(outer*.733,4.07,t),78.58+.41*t,.622));
    g.line(notch,.071,'#191621');
  }
}

function tie(g:Detail,id:string,guard:boolean){
  const short=id==='goro',loose=id==='kenji',tip=guard?66.45:short?63.21:58.31;
  const throat=guard?79.67:loose?77.47:77.92;
  const silk=guard?'#C72F2B':'#772D3C',dark=guard?'#5B161E':'#3C1726';
  const hi=guard?'#E84839':'#9D4956',fold=guard?'#922121':'#5B2435';
  const width=guard?(id==='brick'?1.44:1.18):short?1.947:2.12;
  const web=[dark,fold,silk,silk,hi,silk,silk,silk,silk,silk,silk,silk,fold,dark];
  // Cant the crosswise stripes in the weave itself. Keep each stripe on
  // the same convex tie surface, even when the chest rolls over the belt.
  const rows=steps(56,t=>steps(web.length,u=>{
    const w=mix(width,loose?.86:.68,t**1.57)*Math.min(1,.027+t*9.81);
    const x=(2*u-1)*w,lean=guard?0:.78*x*smooth(t*4.3)*smooth((1-t)*5);
    const y=mix(tip,throat,t)+lean;
    const lift=(guard?.23:.334)+(loose?.39:.21)*Math.sin(u*Math.PI)+.077*Math.sin(t*5.33);
    const hem=short?.56*(1-t):guard?0:1.68*smooth((72-y)/13.6);
    const sway=loose?.171+.724*Math.sin(t*4.01+.32):short?.54*Math.sin(t*4.07):.1;
    const p=g.cloth.front(x+sway,y,lift+hem);
    if(loose){
      // Carry the wide blade over the buckle. A rolled edge and central
      // dimple leave the silk visibly loose in profile and on a twist.
      const roll=.108*Math.sin(8.51*u+3*t)-.18*Math.sin(u*Math.PI)**16*t**5;
      p.z+=roll-.132*x*(1-t);
    }
    return p;
  }));
  if(!guard){
    tauten(rows,6,.32);
    drape(rows,3);
  }
  g.grid(rows,(a,j)=>{
    const i=Math.floor(a*(web.length+1)/tau);
    if(!guard&&j%9===4&&i>0&&i<web.length-1)return '#F7C2BB';
    return web[i];
  },[0,.013,.29,.47]);
  if(!guard){
    const back=rows.map(row=>row.map(p=>shift(p,0,0,-.184)));
    g.grid(back.map(row=>row.slice().reverse()),fold);
    for(const i of [0,web.length]){
      const lip=rows.map((row,j)=>i?[row[i],back[j][i]]:[back[j][i],row[i]]);
      g.grid(lip,dark);
    }
    for(const s of sides){
      g.grid(steps(10,t=>steps(4,v=>{
        const u=s>0?1-v:v;
        const p=t*2.72+.32;
        return g.cloth.front(s*p,throat-.21+2.77*t+u*1.26,.57+.11*Math.sin(Math.PI*u)-.22*t**3);
      })),(_,j)=>j===4?'#FAC6BC':silk);
    }
  }
  const knot:Cut[]=[
    [throat-1.05,-.53,.57,.58],[throat-.81,-.86,.84,.68],
    [throat+.73,-1.44,1.36,.74],[throat+1.06,-1.04,1.08,.56],
  ];
  facing(g,knot,[dark,fold,hi,silk,silk,silk,fold,dark],.6,.41,[0,.02,.23,.53]);
  g.line(steps(9,t=>g.cloth.front(-.09-.29*t,throat-1.04-1.53*t,.694-.168*t)),.068,fold);
  if(!guard)g.line(steps(8,t=>g.cloth.front(-1.02+t*1.87,throat+.53-.55*t,
    .831+.364*Math.sin(t*Math.PI))),.077,'#EBB5AD');
}

function pens(g:Detail){
  const at=tilted(g.mount(3.7*g.b.build,73,.213),.154);
  for(const s of sides){
    const x=s*.376,dye=s<0?'#28283B':'#A02338',top=s<0?1.67:1.32;
    g.line([at(x,.012),at(x,top)],.203,iron,fabric);
    g.line([at(x,.014,.079),at(x,top,.079)],.158,dye,metal);
    g.oval((u,y,z=0)=>at(x+u,top+y,z+.03),.193,.163,.173,dye,metal,8);
    g.line([at(x-.11,top-.119,.19),at(x-.108,top*.61,.219)],.037,linen);
    g.line([at(x+.058,.498,.198),at(x+.121,.148,.25),at(x+.103,-.681,.245)],.064,steel,metal);
  }
}

export function formal(g:Detail,id:string){
  const guard=id==='brick'||id==='slim';
  if(guard)lapels(g,id==='brick');
  else belt(g,'office');
  if(id==='goro'){
    suspenders(g,id);
    pens(g);
  }
  const c=guard?undefined:g.team;
  shirtCollar(g,c?.shadow??'#A493A1',c?.primary??'#FFF5F6',c?.shine??linen,
    id==='slim'?.82:id==='brick'?1.06:.99,guard?.93:0);
  // Toshi's striped tie is already knotted around his head.
  if(id!=='toshi'){
    if(!guard)g.panel('tie');
    tie(g,id,guard);
    if(!guard)g.panel('fixed');
  }
}
