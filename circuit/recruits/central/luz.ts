import { reflect } from '../../../toon/heads/mane';
import { tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { type Sculpt } from '../../../toon/heads/sculpt';
import { lock, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { goldHoops } from './hardware';
import { sides } from './trims';

const cocoa:Hair={
  base:'#693522',light:'#9C5432',return:'#472120',edge:'#27151C',
  tip:'#D47A3F',glint:'#FFC584',gloss:.17,
};
const caramel:Hair={...cocoa,base:'#AE5A2F',light:'#DF8B48',return:'#71361F',edge:'#45201A'};
const amber:Hair={...caramel,base:'#D77B3E',light:'#F4A85C',return:'#934425',glint:'#FFE6BA'};

// A spiral follows a displaced centreline, losing both mass and radius
// towards the free end. The changing depth is visible beside the hoops.
function spiral(part:Sculpt,s:number,path:Knot[],turns:number,phase:number,amplitude:number,tone:Hair){
  const coil:Knot[]=path.map(([x,y,z,w,d],i)=>{
    const t=i/(path.length-1),a=phase+tau*turns*t;
    const r=amplitude*(.69+.41*Math.sin(Math.PI*t)-.16*t);
    return [s*(x+r*Math.sin(a)),y+.069*Math.sin(2*a),z+r*Math.cos(a),w,d];
  });
  lock(part,coil,tone,{axis:[.41*s,.07,1],light:[.346,.073,.039],twist:1.71*s,gleam:[.71],thin:true});
}

function ringlets(part:Sculpt,s:number){
  const cx=8.26,cy=4.56+.34*s,cz=-2.37;
  part.oval([s*cx,cy,cz],[4.07,4.01,3.81],cocoa.base,[.31,0,.13],32,20);
  // The loops crest above their roots and spiral back through a second
  // plane. The small openings between them describe the rim of the puff.
  for(const f of sides){
    const count=f===1?9:8;
    for(let i=0;i<count;i++){
      const k=Math.sin(2.34*i+.43*s+.91*f),j=Math.cos(1.63*i+.74*s);
      const a=tau*(i+.19*j)/count+.16*f;
      const x=Math.sin(a),y=Math.cos(a),roll=k<-.41?-1:1;
      if(x<-.84)continue;
      const radial=(h:number,r:number,z:number,w:number,d:number):Knot=>{
        const u=roll*h,v=r+.37*j+.14*k;
        return [s*(cx+v*x+u*y),cy+v*y-u*x,cz+f*(z+.39*k),w,d];
      };
      const axis:Point=[s*x*.51,y*.51,f];
      const tone=y>.57?amber:y<-.24?cocoa:caramel;
      lock(part,[radial(-1.41,.81,.31,.14,.11),radial(-1.23,2.31,.87,.94,.73),
        radial(-.97,3.76,1.23,1.34,1.04),radial(.11,4.53,1.47,1.19,.91),
        radial(1.46,4.31,1.94,.97,.71),radial(1.94,3.31,2.54,.74,.54),
        radial(1.46,2.44,2.91,.47,.31),radial(.51,2.37,2.97,.23,.17),
        radial(.17,3.11,2.89,.011,.01)],tone,{axis,thin:true,twist:.57*roll,light:[.36,.089]});
      if((x<-.53&&y<.34)||i%3===0&&f===-1)continue;
      lock(part,[radial(-1.69,3.07,.49,.07,.04),radial(-1.44,4.71,.77,.44,.31),
        radial(-.97,5.73+.38*k,.49,.46,.31),radial(.21,6.19+.44*k,.13,.41,.29),
        radial(1.46,5.84+.47*k,-.19,.33,.24),radial(1.98,4.83,-.36,.21,.14),
        radial(1.71,3.71,-.51,.008,.007)],tone,{axis,thin:true,light:[.39,.081],twist:.31});
    }
    const hook=(path:Knot[],tone:Hair,where:number,twist:number,thin=false)=>{
      const shift=f<0?-.46+.23*s:.09-.17*s;
      const p=path.map(([x,y,z,w,d]):Knot=>[
        s*(cx+x+shift*y+.13*s),cy+y-.33*shift*x,cz+z*f,w,d,
      ]);
      lock(part,p,tone,{axis:[.21*s,.31,f],light:[where,.121,.029],
        twist:s*twist,thin:thin||f<0,gleam:[.78]});
    };
    hook([[-3.31,-.47,.87,.21],[-2.89,1.26,2.33,1.09,.89],
      [-2.13,3.16,2.61,1.17,.94],[-.61,4.06,2.98,1.33,1.03],
      [.97,3.87,3.27,1.19,.94],[1.96,3.14,3.41,.94,.71],
      [2.01,2.19,3.74,.62,.41],[1.39,1.76,3.97,.34,.19],
      [.74,2.04,4.11,.009]],amber,.43,-.63);
    hook([[1.79,-2.11,1.91,.11],[3.34,-.94,2.41,.94,.81],
      [3.39,.67,2.94,1.09,.91],[2.62,1.67,3.61,1.17,.94],
      [1.19,1.43,4.26,1.03,.81],[.67,.43,4.59,.89,.69],
      [1.21,-.69,4.76,.61,.43],[2.39,-.81,4.71,.34,.26],
      [2.94,-.04,4.44,.008]],caramel,.39,.51,true);
    hook([[-2.91,-1.14,1.44,.17],[-1.84,-2.21,2.79,1.01,.84],
      [-.36,-2.94,3.33,1.29,1.03],[1.07,-2.81,3.56,1.14,.94],
      [1.73,-1.91,3.91,.91,.69],[1.29,-1.11,4.07,.63,.49],
      [.46,-1.13,4.27,.41,.27],[.17,-1.84,4.47,.19,.13],
      [.64,-2.33,4.36,.007]],cocoa,.37,-.49,true);
    hook([[-3.91,-1.19,1.11,.21],[-3.43,.33,2.29,.96,.76],
      [-2.81,1.67,3.36,1.21,1.03],[-1.41,2.71,3.91,1.39,1.17],
      [-.11,2.31,4.47,1.43,1.16],[.46,1.14,4.94,1.29,1.03],
      [.03,-.07,5.21,1.01,.84],[-.97,-.87,5.16,.77,.59],
      [-1.06,-1.81,5.03,.56,.41],[-.36,-2.34,4.86,.41,.29],
      [.51,-2.21,4.63,.24,.14],[.93,-1.67,4.21,.008]],caramel,.386,.61);
    hook([[-2.86,.79,3.19,.09],[-2.07,2.19,4.19,.57,.39],
      [-.69,2.74,4.97,.54,.39],[.42,1.97,5.41,.41,.29],
      [.76,.73,5.47,.26,.17],[.14,-.36,5.51,.008]],amber,.53,.41,true);
  }
  for(const [i,a] of [-.61,.14,1.03,1.86,2.61,3.66].entries()){
    const x=Math.sin(a),y=Math.cos(a),j=Math.sin(i*2.61+s);
    const p=(h:number,r:number,z:number,w:number,d:number):Knot=>
      [s*(cx+r*x+h*y),cy+r*y-h*x,cz+z+.29*j,w,d];
    lock(part,[p(-1.49,2.61,1.53,.11,.07),p(-1.26,3.87,1.87,.93,.69),
      p(-.36,4.94,1.24,1.04,.81),p(.86,5.41,.41,1.06,.74),
      p(1.46,5.36,-.86,.87,.67),p(.89,5.26,-2.19,.67,.49),
      p(-.31,5.09,-2.79,.51,.37),p(-1.21,4.81,-2.21,.41,.29),
      p(-1.39,4.56,-1.21,.21,.13),p(-.61,4.29,-.57,.008,.006)],
      y>.27?caramel:cocoa,{axis:[s*x,y,.11],thin:true,light:[.42,.11],twist:.59*j});
  }
  // A loose ring falling down the outside and a finer curl behind it.
  for(let i=0;i<(s<0?2:1);i++){
    const fall=i===0?9.41+1.27*s:6.96;
    const path=Array.from({length:24},(_,n):Knot=>{
      const t=n/23,w=n===23?.009:.59*(1-.79*t*t);
      return [cx+.24+2.41*i+.37*Math.sin(t*4.76),1.06-fall*t,cz+.79+1.31*t-i*1.59,w,w*.81];
    });
    spiral(part,s,path,i===0?1.81:1.43,.66*s+i*1.23,.69,i===0?caramel:cocoa);
  }
}

export const luz:Style=({head,loose})=>{
  roots(head,cocoa,(c,a)=>-1.34+(c>0?4.21*c**.83:3.46*c)-.37*Math.exp(-43*a*a),.62);
  goldHoops(head,.69,1.19,.214);
  const fringe=loose('fringe');
  for(const s of sides){
    const axis:Point=[.46*s,.41,1];
    const pull=(path:Knot[],tone:Hair,normal:Point,shine:number)=>
      lock(head,reflect(path,s),tone,{axis:normal,light:[shine,.104,.029],twist:.26*s,gleam:[.67],thin:true});
    for(const [i,b] of [0,.24,.56,.81,1.03,1.32,1.57,1.76,2.01,2.21].entries()){
      const k=Math.sin(2.41*i+.73*s),a=b+.057*s*k,x=Math.cos(a),z=-Math.sin(a);
      const part=.13*s*Math.sin(2.61*a),w=.93+.21*k;
      pull([[part,6.97*x,6.61*z-.34,.16],[.76+part,6.89*x,6.61*z-.56,.91*w,.37],
        [2.06,6.47*x+.61+.39*k,6.16*z-.83,1.21*w,.51],
        [3.41,5.27*x+1.67+.53*k,5.31*z-1.51,1.09*w,.46],
        [4.34,3.79*x+2.84,4.07*z-1.99,.91*w,.41],
        [5.51,4.11+.43*x,-2.76+.36*z,.21]],i%4===1?caramel:cocoa,[s*.21,x,z],.46+.06*k);
      if(i%3!==2)continue;
      pull([[.41,6.63*x,6.31*z-.31,.07],[1.06,6.87*x+.31,6.91*z-.61,.32,.19],
        [1.73,6.43*x+.81+.31*k,6.67*z-.91,.41,.23],[3.11,5.36*x+1.36+.51*k,5.91*z-1.49,.29,.17],
        [4.16,4.71*x+1.99,4.39*z-2.26,.17,.093],[5.07,3.41+.31*x,-3.41,.007]],
        caramel,[s*.21,x,z],.43);
    }
    pull([[.04,3.13,4.39,.13],[1.13,4.36,4.19,1.09,.69],
      [2.41,5.16,3.71,1.19,.89],[3.91,5.14,2.36,1.21,.79],
      [5.31,4.37,.06,1.13,.64],[6.13,4.34,-2.47,.039]],cocoa,axis,.43);
    pull([[.04,5.41,3.17,.26],[1.31,6.41,2.83,.97,.79],
      [2.96,6.29,1.97,1.29,.87],[4.37,5.29,.91,1.03,.67],
      [5.84,4.61,-1.47,.13]],caramel,[s*.26,.79,.74],.39);
    pull([[3.53,-1.17,1.71,.11],[4.73,-.94,1.69,.91,.61],
      [5.14,.14,1.57,1.19,.67],[5.23,1.56,.89,1.33,.73],
      [5.36,3.26,-.36,.94,.51],[5.67,4.31,-2.07,.019]],cocoa,[s,.19,.36],.46);
    pull([[2.69,2.66,3.67,.17],[3.97,2.49,3.06,.87,.57],
      [4.78,2.64,2.04,1.09,.61],[5.33,3.41,.61,1.03,.54],
      [5.91,4.44,-1.51,.13]],caramel,[s*.8,.41,1],.47);
    ringlets(loose('curl',s),s);
    const face=(path:Knot[],tone:Hair,where:number,twist:number)=>
      lock(fringe,reflect(path,s),tone,{axis,twist:s*twist,light:[where,.117,.026]});
    face([[.03,3.13,4.36,.01],[.41,4.79,4.63,.57,.39],
      [1.43,5.29,4.58,.89,.57],[2.59,4.39,4.66,.87,.63],
      [3.04,2.97,4.89,.91,.73],[3.91,2.24,4.01,.89,.64],
      [4.64,1.29,3.43,.69,.46],[4.53,.07,3.33,.59,.44],
      [4.07,-.74,3.69,.44,.31],[4.01,-1.61,3.91,.33,.23],
      [4.39,-2.34,3.73,.27,.17],[4.91,-2.49,3.43,.13,.093],
      [5.23,-2.11,3.21,.007]],caramel,.34,.83);
    face([[.47,4.37,4.19,.09],[1.79,5.26,4.43,.51,.43],
      [2.97,4.63,4.34,.57,.46],[3.46,3.19,4.49,.61,.44],
      [4.51,2.41,3.69,.53,.41],[5.14,1.49,3.16,.49,.36],
      [5.17,.23,3.37,.34,.27],[4.59,-.46,3.87,.21,.16],
      [4.41,-1.21,4.04,.007]],amber,.43,-.36);
    if(s===-1){
      const path=Array.from({length:29},(_,i):Knot=>{
        const t=i/28,w=i===28?.009:.46-.34*t*t;
        return [5.04+1.34*Math.sin(1.93*t),1.31-11.41*t,3.47-.91*t,w,w*.83];
      });
      spiral(loose('temple',s),s,path,2.04,.09,.66,caramel);
    }
  }
};
