import { reflect } from '../../../toon/heads/mane';
import { type Knot, type Point } from '../../../toon/heads/mesh';
import { gold, line, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import { earring, type Style } from '../style';
import { star } from './hardware';
import { lengths, napeSweep } from './lengths';
import { sides } from './trims';

const petal:Hair={
  base:'#F87FAC',light:'#FFA8C1',return:'#C84D7D',edge:'#802851',
  tip:'#FFBECD',glint:'#FFF4FC',gloss:.19,
};
const berry:Hair={...petal,base:'#E86193',light:'#FB86AE',return:'#A83365',edge:'#752140'};
const blush:Hair={...petal,base:'#FF96B4',light:'#FFBCD2',return:'#E0628A'};

function earrings(head:Sculpt){
  for(const s of sides)earring(head,[s*4.69,-4.09,.36],()=>{
    head.oval([s*4.69,-4.09,.36],[.23,.24,.19],'#74341D',metal,12,7);
    head.oval([s*4.69,-4.07,.47],[.178,.18,.146],gold,metal,12,7);
    head.oval([s*4.64,-4.01,.61],[.062,.062,.051],'#FFF4CD',line,10,6);
    head.tube(reflect([[4.68,-4.11,.42,.093],[4.77,-4.53,.46,.092],
      [4.88,-4.87,.52,.088],[4.92,-5.11,.58,.094]],s),gold,metal);
    star(head,(x,y,d)=>[s*4.94+x+.29*s*d,-5.81+y,.52-.41*s*x+d],5,.99,-.13*s);
  });
}

function train(part:Sculpt){
  // The part starts to her right. The longer sweep rejoins the rest
  // behind her left ear and gives the hem its asymmetric return.
  const at=lengths(part,berry,[
    [-.46,3.47,-3.71,3.63,1.21,1.47],[-.14,.07,-4.49,5.11,2.09,1.69],
    [.08,-4.17,-5.83,6.01,2.66,2.59],[.37,-8.54,-7.93,6.76,2.61,2.57],
    [.59,-13.89,-9.47,8.26,2.63,2.31],[.31,-19.66,-10.58,9.79,2.69,2.11],
    [-.58,-24.87,-11.63,10.78,2.59,2.27],[-1.01,-28.27,-12.58,10.42,2.61,2.51],
    [-.71,-30.29,-12.91,9.13,2.23,2.21],[-.03,-31.66,-12.71,7.02,1.19,1.52],
    [.81,-32.17,-12.36,.03,.03,.01],
  ]);
  for(let i=-6;i<=6;i++){
    const a=i*.239,j=Math.sin(i*2.71+.76),v=Math.cos(i*1.66-.91);
    const x=Math.sin(a),z=-Math.cos(a);
    const wave=(t:number,h:number,r:number,w:number,d:number,y=0):Knot=>{
      const p=at(a+h,t,r);
      return [p[0],p[1]+y,p[2],w,d];
    };
    const b=.079*j,weight=1.81+.44*v;
    const curl=.61*j-.83*x*x+.43*v,drop=1.37+.94*v+.63*j-.93*x*x;
    const end=(t:number,y:number,dx:number,dz:number,w:number,d:number):Knot=>{
      const p=at(a+.049*j,t);
      const lateral=at(a+.049*j,Math.min(.895,t));
      return [lateral[0]+dx,p[1]-y,lateral[2]+dz,w,d];
    };
    const path=[wave(.01,-.11,.14,.27,.13),wave(.129+.04*v,-.09,.08+.27*j,.89,.63),
      wave(.238+.051*v,b,.19+.34*j,1.32+.32*v,.84),wave(.368+.046*v,b+.021,.34,1.63+.34*v,.94),
      wave(.536,-.034*v,.49,weight,1.09),wave(.682,-b,.36,weight+.22,1.11),
      wave(.763,-b-.018,.38,weight+.16,1.06,-.26*drop),
      end(.824,.63*drop,-.47+.53*curl,-.81,weight,.91),
      end(.886,.86*drop,.11+.47*curl,-1.07,1.37,.81),
      end(.922,drop,.61+.58*curl,-.96,.87,.59),
      end(.949,.71+drop,1.33+.81*curl,-.81,.41,.27),
      end(.956,.93+drop,2.34+1.26*curl,-.41,.009,.008)];
    lock(part,path,i%3===1?berry:petal,{axis:[x,.21,z],twist:-.19*x,
      light:[.316+.074*v,.061,.019],gleam:[i%3===0?.56:.21],edge:.68,thin:i%3===0});
  }
  napeSweep(part,at,petal,-1.19,-.12,.72,.04,-.47);
  napeSweep(part,at,blush,-.82,-.21,1.14,.24,.41);
  napeSweep(part,at,petal,-.39,.14,.53,.13,-.36);
  napeSweep(part,at,petal,.09,.31,1.24,.21,.33);
  napeSweep(part,at,blush,.55,.22,.69,.06,-.49);
  napeSweep(part,at,petal,1.01,.18,.94,.28,.42);
  for(const s of sides){
    for(let i=0;i<5;i++){
      const a=1.69+i*.294,angle=a*s,x=Math.sin(angle),z=-Math.cos(angle),j=Math.sin(i*2.91+.57*s);
      const wave=(t:number,h:number,r:number,w:number,d:number,y=0):Knot=>{
        const p=at(angle+h*s,t,r);
        return [p[0],p[1]+y,p[2],w,d];
      };
      lock(part,[wave(.023,.08,-.39,.31,.19),wave(.123,-.09,.07,1.23,.69),
        wave(.251,-.08,.21,1.37,.79),wave(.381,-.03,.31,1.56,.93),
        wave(.531,.013,.37,1.82,.91),wave(.68,.034,.31,1.88,.94),
        wave(.781,.026,.29,1.87,.97),wave(.86,.067,.31,1.39,.84,.47*j-.61),
        wave(.918,.11,.27,.71,.43,.94*j-.71),wave(.94,.18,-.67,.009,.007,1.19*j-1.19)],
        i<2?petal:berry,{axis:[x,.03,z],thin:i>2,twist:.31*s,
          light:[.56+.058*j,.087],gleam:[.53],edge:.71});
    }
    // Air between these tips and the body of the hair is deliberate.
    lock(part,reflect([[5.17,1.74,-.54,.21],[5.61,-1.37,-1.51,.79,.53],
      [6.24,-5.71,-3.59,.67,.42],[7.84,-10.11,-5.51,.48,.31],
      [9.51,-13.44,-6.74,.37,.24],[10.29,-16.68,-7.22,.26,.18],
      [10.09,-20.76,-7.64,.19,.14],[9.34,-25.74,-8.89,.01]],s),blush,
      {axis:[.61*s,.09,1],light:[.31,.096],thin:true});
    lock(part,reflect([[6.07,-5.41,-3.69,.21],[7.27,-9.63,-5.36,.51,.37],
      [9.33,-14.04,-6.91,.47,.27],[10.94,-19.31,-7.43,.38,.21],
      [11.96,-24.43,-8.54,.28,.17],[11.57,-28.95,-9.12,.21,.14],
      [9.91,-32.21,-9.43,.12,.08],[7.01,-33.23,-9.09,.006]],s),petal,
      {axis:[.47*s,.06,1],light:[.39,.074],thin:true});
    lock(part,reflect([[9.09,-14.89,-7.69,.07],[10.37,-19.34,-8.41,.47,.31],
      [11.31,-24.01,-9.13,.77,.49],[11.69,-27.69,-9.86,.89,.53],
      [11.14,-30.24,-10.07,.73,.49],[9.63,-32.14+s*.49,-10.29,.54,.31],
      [8.33,-33.37+s*.71,-10.73,.28,.17],[6.14,-34.04+s*.96,-11.11,.009]],s),petal,
      {axis:[.69*s,.06,.87],light:[.36,.087],twist:.27*s});
  }
}

export const hana:Style=({head,loose})=>{
  roots(head,berry,(c,a)=>-1.46+(c>0?5.12:3.33)*c-.42*Math.sin(2.63*a),.74);
  earrings(head);
  train(loose('drape'));
  for(const [i,a] of [-1.56,-1.29,-.92,-.71,-.33,-.08,.31,.54,.91,1.23,1.56].entries()){
    const x=Math.sin(a),z=-Math.cos(a),k=Math.sin(i*1.917-.42);
    const w=1.71+.36*Math.cos(i*2.41);
    const axis:Point=[x,.69,z];
    lock(head,[[-1.81+.31*x,7.03,.93,.23],[-1.69+2.32*x,7.14+.37*x,2.86*z+.61,.97,.74],
      [-.47+4.56*x,5.77+.19*x,5.33*z-.08,1.39,.89],
      [5.58*x,3.29,6.68*z-.61,w,1.04],[5.91*x,.42,6.51*z-1.63,w+.04,.94],
      [6.04*x+.24*k,-2.17+.39*k,5.79*z-3.06,w-.18,.81],
      [6.33*x+.53*k,-4.73+1.14*k,5.01*z-4.72+.19*k,w*.73,.63],
      [6.51*x+.74*k,-7.57+1.81*k+.71*x*x,4.61*z-6.41+.39*k,w*.46,.41],
      [6.79*x+.79*k,-10.12+2.47*k+1.51*x*x,4.16*z-7.9+.63*k,.31,.18],
      [7.04*x+.53*k,-12.59+2.91*k+2.46*x*x,3.73*z-8.61+.77*k,.009]],i%3===1?blush:petal,
      {axis,light:[.32+.027*k,.113,.031],satin:true,twist:.21*x,edge:.76});
  }
  const fringe=loose('fringe');
  const petalLock=(path:Knot[],axis:Point,tone:Hair,light:number,twist=0)=>
    lock(fringe,path,tone,{axis,light:[light,.157,.046],satin:true,edge:.78,twist});
  // The small wave on her right ends at the ear, exposing the star.
  petalLock([[-1.73,6.73,1.97,.29],[-2.97,6.76,2.31,1.31,.71],
    [-4.64,5.08,1.94,1.47,.96],[-5.42,2.11,1.1,1.31,.84],
    [-5.57,-.63,-.14,1.09,.69],[-5.53,-2.89,-1.94,.84,.54],
    [-5.86,-5.76,-3.51,.51,.37],[-7.44,-10.67,-5.91,.008]],[-.84,.41,.51],petal,.419);
  petalLock([[-1.98,6.23,2.92,.14],[-3.36,5.77,3.51,1.03,.69],
    [-4.36,4.19,3.33,1.17,.91],[-4.86,1.64,3.14,1.12,.74],
    [-4.96,-.52,2.86,.91,.53],[-4.64,-2.17,2.68,.63,.48],
    [-3.83,-3.03,3.11,.31,.23],[-3.28,-3.22,3.66,.007]],[-.46,.33,1],petal,.369,-.34);
  petalLock([[-1.81,5.49,3.29,.13],[-2.61,5.06,4.14,.57,.43],
    [-3.56,3.56,4.13,.64,.51],[-3.94,1.04,3.71,.48,.34],
    [-3.86,-.98,3.46,.27,.19],[-3.41,-2.33,3.41,.011]],[-.31,.21,1],blush,.423);
  // Overlapping curved bangs pass above the left eye and sweep back
  // in front of the longer lengths. Keep the cheek free at a turn.
  petalLock([[-1.78,7.04,1.69,.33],[-.06,7.34,1.84,1.31,.83],
    [2.79,6.66,1.83,1.59,1.01],[4.64,4.77,1.33,1.71,1.11],
    [5.52,2.04,.63,1.29,.86],[5.98,-.61,-.31,1.16,.67],
    [5.94,-3.91,-2.42,.92,.59],[6.89,-8.17,-4.89,.017]],[.06,.81,.71],petal,.439,.41);
  petalLock([[-2.06,6.76,2.53,.19],[-.41,6.68,3.38,1.14,.73],
    [2.16,5.42,3.74,1.48,.94],[4.21,3.56,3.06,1.33,.85],
    [5.34,1.22,1.81,1.18,.71],[5.71,-.84,.61,.73,.51],
    [5.62,-2.61,-1.39,.47,.29],[6.31,-5.69,-2.83,.01]],[.14,.57,1],petal,.451,.39);
  petalLock([[-1.89,5.84,3.27,.09],[-.43,5.57,4.41,1.04,.63],
    [1.28,4.23,5.1,1.41,.89],[2.84,2.48,4.98,1.23,.71],
    [4.19,1.16,3.91,.96,.69],[5.19,.17,2.66,.51,.38],
    [5.71,-1.54,1.37,.013]],[.19,.27,1],blush,.482,.24);
  petalLock([[-1.93,5.21,3.83,.12],[-1.18,4.61,4.96,.61,.51],
    [-.21,3.14,5.66,1.04,.76],[1.08,1.56,5.86,.94,.57],
    [2.27,.74,5.54,.54,.37],[3.47,.42,4.89,.017]],[.04,.11,1],petal,.418,-.22);
  petalLock([[-1.92,4.76,4.04,.06],[-1.68,3.69,5.11,.45,.39],
    [-.99,2.21,5.84,.59,.44],[.04,1.07,6.02,.47,.29],
    [1.31,.29,5.96,.23,.17],[2.24,.13,5.67,.009]],[.14,.14,1],blush,.39);
  lock(fringe,[[-1.36,3.99,4.69,.09],[-.88,2.58,5.63,.24,.18],
    [.19,1.17,6.27,.21,.13],[1.73,.51,6.04,.14,.091],
    [3.31,.69,5.37,.007]],petal,{thin:true,light:[.47,.084]});
};
