import { reflect } from '../../../toon/heads/mane';
import { tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, lock, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { cheerBow } from './bow';
import { lengths } from './lengths';
import { sides } from './trims';

const jet:Hair={
  base:'#251D26',light:'#3D3038',return:'#18121D',edge:'#0D0A14',
  tip:'#57454B',glint:'#A4817D',gloss:.19,
};
const truffle:Hair={...jet,base:'#35262E',light:'#4E3A40',return:'#241822'};
const black:Hair={...jet,base:'#1E1821',light:'#34282F',return:'#130E17'};

function ponytail(part:Sculpt){
  const at=lengths(part,black,[
    [-.73,7.66,-5.47,1.31,1.04,.09],[-.91,8.74,-8.34,3.61,2.79,.29],
    [-1.06,6.76,-10.41,5.63,4.11,.39],[-1.21,3.21,-11.99,6.39,4.63,.46],
    [-1.14,-.69,-13.01,6.87,4.88,.71],[-.94,-4.86,-13.91,6.96,5.03,.87],
    [-.86,-8.63,-14.76,6.67,4.57,.76],[-.76,-11.74,-15.31,6.11,4.31,.69],
    [-.64,-14.54,-15.61,4.51,3.61,.51],[-.51,-15.94,-15.79,2.41,1.91,.31],
    [-.43,-16.74,-15.73,.04,.04,.01],
  ]);
  for(let i=0;i<21;i++){
    const a=tau*(i+.17*Math.cos(i*3.19))/21,x=Math.sin(a),z=-Math.cos(a);
    const k=Math.cos(i*1.89-.47),j=Math.sin(i*2.63+.71);
    const axis:Point=[x,.63,z];
    const curl=(t:number,dx:number,dy:number,dz:number,w:number,d:number):Knot=>{
      const p=at(a,t);
      return [p[0]+dx*z+dz*x,p[1]+dy,p[2]-dx*x+dz*z,w,d];
    };
    // The centreline winds in two directions. Roll changes between
    // adjacent locks and the tapered hook turns back toward its own root.
    const path:Knot[]=[curl(.01,0,0,-.46,.23,.16),curl(.09,-.39*k,.26*j,.07,.97,.73),
      curl(.17,.36*j,.39*j,.46,1.24,1.04)];
    const phase=i*1.731,bend=1.09+.41*j;
    for(let q=0;q<13;q++){
      const v=q/12,t=.226+.561*v,h=phase+(2.56+.31*k)*tau*v;
      const kick=.73+.27*Math.sin(v*Math.PI);
      const w=1.27+.16*Math.sin(h*.57+.74)+.09*k;
      path.push(curl(t,Math.sin(h)*bend*kick,.47*Math.sin(h*.66)+.97*v*j,
        .57+.77*Math.cos(h)*kick,w,.81*w));
    }
    const end=phase+(2.56+.31*k)*tau,dir=j<0?-1:1;
    const fall=4.47-1.31*j-1.17*k,spread=.86+.39*k;
    // Each end opens beyond the mass at a different height. Let a few
    // tips kick up and let the rest trail along the back in loose waves.
    const tip=(t:number,h:number,r:number,w:number,up=0):Knot=>
      curl(.791+.046*t,dir*h*spread,-t*fall+.89*j+up,r,w,w*.78);
    path.push(tip(.13,.79*Math.sin(end+.74)*dir,.91,1.13),
      tip(.29,-.47,1.07,.96),tip(.46,-1.07,1.33,.81),
      tip(.63,-.81,1.43,.63),tip(.79,.17,1.26,.51),
      tip(.91,1.06,1.01,.37),tip(1,1.57,.89,.26),
      tip(1.09,1.63,.77,.13,i%3===0?.71:0),
      tip(1.17,1.23,.67,.008,i%3===0?1.91:-.29*k));
    lock(part,path,i%4===0?black:i%3===1?truffle:jet,
      {axis,light:[.34+.093*j,.067,.021],gleam:[.56],twist:.59*k,thin:i%4!==1});
    if(i%3!==1)continue;
    const ridge:Knot[]=path.slice(2,16).map(([px,py,pz],n)=>{
      const t=n/13,f=Math.sin(Math.PI*t),h=phase+4.37*Math.PI*t;
      const r=.009+.29*f;
      return [px+f*(1.21*x+.73*z*Math.cos(h)),py+.69*f*j,
        pz+f*(1.21*z-.73*x*Math.cos(h)),r,r*.73];
    });
    lock(part,ridge,truffle,{axis,thin:true,light:[.49,.091],twist:.63*j,gleam:[.49]});
  }
  for(const s of sides){
    lock(part,reflect([[1.91,6.84,-7.03,.19],[4.43,8.36,-8.74,.71,.61],
      [6.41,8.47,-10.63,.61,.51],[7.36,7.39,-11.03,.51,.41],
      [7.33,5.71,-10.81,.41,.31],[6.77,4.31,-10.14,.31,.24],
      [7.19,3.03,-9.67,.21,.16],[8.44,2.89,-9.54,.13,.09],
      [9.17,3.56,-9.91,.007]],s),truffle,
      {axis:[.67*s,.41,1],light:[.37,.093],thin:true,twist:.51*s});
    lock(part,reflect([[5.74,-1.59,-12.14,.09],[7.51,-2.49,-11.71,.73,.49],
      [8.47,-3.94,-11.26,.79,.54],[8.11,-5.64,-10.67,.57,.41],
      [8.33,-6.77,-10.23,.49,.33],[9.47,-7.63,-10.46,.41,.29],
      [9.79,-8.89,-11.19,.34,.23],[9.16,-10.07,-11.89,.26,.17],
      [8.46,-10.43,-11.69,.16,.11],[7.89,-9.81,-11.11,.009]],s),jet,
      {axis:[.74*s,.23,1],light:[.38,.092],thin:true,twist:.41*s});
  }
}

export const bree:Style=({head,loose})=>{
  roots(head,jet,(c,a)=>-1.37+(c>0?4.83*c**.87:3.09*c)-.41*Math.exp(-51*(a-.16)**2),.57);
  hoops(head,.73,1.39);
  cheerBow(loose('crest'));
  ponytail(loose('pony'));
  for(const s of sides){
    // Curved gathers climb from the nape and temples into one high tie.
    for(let i=0;i<=10;i++){
      const a=i*.294,x=Math.sin(a),z=Math.cos(a),j=Math.sin(i*2.63+.41*s);
      const start=-1.39+(z>0?4.91*z:3.06*z);
      const u=Math.sqrt(1-(start/7.11)**2);
      const axis:Point=[s*x,.31,z];
      const path:Knot[]=[[4.69*u*x*s,start,5.71*u*z-.46,.113],
        [5.14*u*x*s,start+1.09,6.27*u*z-.61,1.01,.54],
        [5.17*x*s,start*.69+2.34,5.81*z-1.14,1.31+.14*j,.71],
        [4.87*x*s-.16,start*.39+3.51+.37*j,5.04*z-2.03,1.26,.69],
        [4.16*x*s-.36,start*.16+4.73+.26*j,3.47*z-3.29,1.09,.61],
        [2.69*x*s-.61,5.76+.57*z,1.96*z-4.21,.84,.46],
        [1.14*x*s-.87,6.57,.73*z-5.33,.34,.21]];
      if(i===0&&s===1)continue;
      lock(head,path,i%3===1?truffle:jet,{axis,light:[.317+.026*j,.087,.037],
        gleam:[.54],twist:.34*s,thin:i%3!==1});
    }
    lock(head,reflect([[.21,3.16,4.41,.079],[.78,4.29,4.51,.91,.64],
      [1.26,5.81,3.76,1.11,.71],[1.41,6.71,2.06,1.21,.69],
      [1.33,7.14,-.47,1.36,.79],[1.13,6.91,-3.31,1.01,.57],
      [.64,6.46,-5.07,.13]],s),jet,{axis:[.29*s,.41,1],light:[.43,.09],gleam:[.51]});
    lock(head,reflect([[2.47,2.73,3.61,.11],[3.36,3.81,3.16,.94,.68],
      [3.74,4.93,1.47,1.03,.64],[3.41,5.81,-.53,1.09,.67],
      [2.71,6.29,-2.56,.93,.57],[1.67,6.47,-4.11,.61,.37],
      [.63,6.39,-5.13,.09]],s),truffle,{axis:[.57*s,.23,1],light:[.37,.091],thin:true});
  }
  lock(head,[[-3.21,4.81,2.31,.14],[-2.33,5.76,2.88,.87,.61],
    [-.79,6.13,3.19,1.01,.76],[.73,5.73,3.47,.96,.71],
    [1.07,4.67,4.01,.69,.44],[.67,3.31,4.36,.027]],jet,
    {axis:[-.19,.49,1],light:[.439,.093],twist:.19});
  // The return over the forehead is parted just to her left. Her short
  // right tendril and longer double curl on the left move independently.
  const fringe=loose('fringe');
  const wave=(path:Knot[],tone:Hair,axis:Point,light:number,twist:number,thin=false)=>
    lock(fringe,path,tone,{axis,light:[light,.086,.031],gleam:[.66],twist,thin});
  wave([[.64,3.11,4.73,.13],[-.17,4.77,5.06,.89,.67],[-1.51,5.17,4.54,1.07,.81],
    [-2.69,4.39,4.17,1.09,.74],[-3.16,3.03,3.94,1.01,.61],
    [-3.93,1.84,3.57,.84,.54],[-4.74,.87,3.06,.67,.44],
    [-4.84,-.37,2.87,.57,.39],[-4.21,-1.49,3.17,.46,.31],
    [-4.04,-2.26,3.51,.37,.28],[-4.49,-3.11,3.64,.29,.19],
    [-4.64,-3.89,3.44,.21,.14],[-4.17,-4.36,3.27,.009]],truffle,[-.21,.31,1],.39,-.37);
  wave([[.14,3.67,4.76,.11],[-1.27,4.46,4.99,.41,.33],
    [-2.36,3.89,4.61,.39,.31],[-3.11,2.61,4.21,.34,.26],
    [-4.37,1.46,3.73,.26,.19],[-4.99,.49,3.26,.19,.13],
    [-4.83,-.69,3.01,.007]],jet,[-.39,.18,1],.51,.26,true);
  wave([[.64,3.09,4.79,.13],[1.69,4.43,4.91,.87,.71],
    [3.07,4.41,4.31,1.09,.79],[3.96,3.49,3.46,.91,.64],
    [4.36,1.96,2.84,.77,.57],[4.93,.71,2.26,.69,.51],
    [5.41,-.34,1.63,.61,.46],[5.64,-1.41,.89,.53,.39],
    [5.46,-2.47,-.04,.49,.31],[5.69,-3.44,-.83,.37,.24],
    [6.13,-3.93,-1.41,.29,.19],[6.49,-4.76,-1.86,.21,.14],
    [6.06,-5.47,-2.41,.13,.09],[5.41,-5.53,-2.69,.007]],jet,[.23,.29,1],.36,.67);
  wave([[2.37,4.01,3.47,.19],[3.37,4.97,3.41,.59,.49],
    [4.66,4.79,3.07,.79,.57],[5.21,3.67,2.51,.81,.61],
    [5.43,2.36,1.93,.71,.53],[6.57,1.67,1.33,.77,.51],
    [7.71,.97,.74,.74,.51],[8.09,-.31,.04,.66,.47],
    [7.47,-1.49,-.67,.53,.39],[7.09,-2.51,-.99,.47,.34],
    [7.61,-3.39,-1.64,.41,.29],[8.66,-3.97,-2.34,.33,.23],
    [9.06,-4.91,-2.96,.27,.17],[8.71,-5.93,-3.44,.21,.13],
    [8.81,-6.77,-3.96,.13,.083],[9.53,-7.13,-4.43,.008]],truffle,[.31,.14,1],.34,-.83);
};
