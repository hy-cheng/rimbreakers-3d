import { gold } from '../../../2d/ink';
import { mix, smooth, tau } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { band, facing, stand } from './cuts';
import { across, Detail, iron, leather, linen, metal, steel, steps } from './detail';
import { shift, tauten } from './surface';

// The plaid collar folds out across the shoulder. Its tips sit below
// the high fold and disappear into the placket inside each black strap.
function plaidCollar(g:Detail){
  const edge=g.team?.deep??'#441421',shadow=g.team?.shadow??'#6C1621';
  const red=g.team?.primary??'#B92C29',light=g.team?.shine??'#DF3D32';
  stand(g,79.69,83.48,[edge,shadow,shadow,red,red,red,red,light],.93,.36,.52,.67);
  for(const s of sides){
    const flap=steps(16,t=>steps(12,u=>{
      const a=s<0?1-u:u;
      const x=mix(2.62+.613*(1-t),5.06+.063*t,a);
      const angle=mix(.871-.234*a,2.18-.247*a,t);
      const lift=.47+.41*Math.sin(Math.PI*a)+.18*Math.sin(Math.PI*t);
      return g.cloth.shoulder(x*s*g.b.build,angle,lift);
    }));
    g.grid(flap,(a,j)=>{
      const column=Math.floor(a*13/tau);
      if(j===0||column===0||column===11)return edge;
      if(j===1)return light;
      if(column>=5&&column<=7)return j>8?edge:shadow;
      return j>=7&&j<12?shadow:red;
    });
    const lip=flap[0];
    g.grid([lip.map(p=>shift(p,0,-.254,-.423)),lip],shadow);
    g.line(lip,.087,edge);
  }
}

// Webbing runs continuously from the trouser fastener over each shoulder.
// The red fire straps have a leather reinforcement below the steel slide.
export function suspenders(g:Detail,id:string){
  const fire=id==='chief'||id==='cruz'||id==='ember',mack=id==='mack',goro=id==='goro';
  const {b,cloth:c}=g;
  const edge=fire?'#641929':'#110F18',web=fire?'#E12931':goro?'#303047':'#28252D';
  const light=fire?'#FD6559':goro?'#54516B':'#49414A',shadow=fire?'#9F1A28':'#1C1923';
  const half=(fire?.88:goro?.73:1.02)*(1+.44*(b.build-1));
  const width=(y:number)=>mix((goro?1.16:.99)*b.hip,(fire?.526:goro?.596:.558)*b.shoulder,smooth((y-61)/12.7));
  const stop=fire?64.62:61.93;
  if(fire){
    band(g,60.83,2.24,['#19151D','#322C30','#433B3C','#433B3C','#3D3437','#5A4F4C','#211C24'],
      .29,a=>-.38*Math.cos(a)**3,leather);
    for(const s of sides){
      g.stud(g.mount(s*.56*b.hip,60.69,.36),.38);
      g.stud(g.mount(s*1.27*b.hip,60.98,.33),.217);
    }
  }else if(!goro){
    plaidCollar(g);
    if(!mack)g.stud(g.mount(0,60.91,.124),.31,'#968076');
  }

  for(const s of sides){
    const fill=[edge,shadow,light,web,web,web,web,web,shadow,edge];
    const panel=(u:number)=>half*(2*u-1);
    const bias=(u:number)=>.218+.116*Math.sin(Math.PI*u);
    const front=steps(26,t=>steps(fill.length,u=>{
      const y=mix(stop,74,t);
      return c.front(s*width(y)+panel(u),y,bias(u)+.1*smooth((65-y)/3));
    }));
    const shoulder=steps(34,t=>steps(fill.length,u=>
      c.shoulder(s*width(74)+panel(u),t*Math.PI,bias(u))));
    const rear=steps(26,t=>steps(fill.length,u=>{
      const y=mix(74,60.79,t);
      return c.front(s*width(y)+panel(u),y,bias(u)+.22*t**4,true);
    }));
    tauten(front,4,.136);
    tauten(rear,3,.114,true);
    g.grid([...front,...shoulder.slice(1),...rear.slice(1)],across(fill),leather);
    const w=width(stop)*s,tab=half*(fire?.95:.51);
    if(fire){
      facing(g,[[58.79,w-tab*.74,w+tab*.74,.21],[59.14,w-tab,w+tab,.52],
        [61.84,w-tab,w+tab,.59],[64.79,w-tab*.93,w+tab*.93,.39]],
        [iron,'#584F53','#302D32','#302D32','#302D32',iron],.41,.08,leather);
      facing(g,[[60.75,w-.39,w+.39,.62],[61.1,w-.58,w+.58,.72],[62.5,w-.5,w+.5,.72]],
        [iron,'#91898A',steel,steel,'#706B73',iron],.71,.06,metal);
      g.stud(g.mount(w,61.33,.84),.34);
    }else{
      const at=g.mount(w,61.93,goro?.7:.611,1.62);
      g.buckle(at,half*.91,.48,goro?steel:gold,false,.119);
      facing(g,[[59.6,w-.17,w+.17,.34],[59.95,w-tab,w+tab,.55],
        [61.64,w-tab,w+tab,.62],[61.95,w-tab*.85,w+tab*.85,.59]],
        goro?[iron,steel,'#9C8171','#9C8171','#9C8171',iron]:
          ['#6E381D',linen,gold,gold,gold,'#733719'],.48,.093,metal);
      g.stud(g.mount(w,60.39,.71),.292);
    }
    if(goro){
      for(const y of [65.74,73.11])g.block(g.mount(s*width(y),y,.39),
        half+.061,.316,.226,[iron,'#50464B',linen,steel],metal);
      continue;
    }
    const slides=fire?[64.76,71.98]:mack?[65.33]:id==='koa'?[64.89,73.44]:[73.17];
    for(const y of slides){
      const at=g.mount(s*width(y),y,.513,1.33);
      g.buckle(at,half+.077,y>70?.641:.51,fire?steel:gold,false,.126);
      if(fire)g.line([at(-half*.52,.98,-.02),at(half*.53,.98,-.02)],.063,'#FF9A80');
    }
  }
}
