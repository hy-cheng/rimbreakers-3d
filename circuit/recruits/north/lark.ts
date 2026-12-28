import type { Style } from '../style';
import { metal } from '../../heads/styles';
import { reflect } from '../../../toon/heads/mane';
import { add, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { curve, dye, line, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';

// Lark's platinum hair reads as one painted shape. Preserve the painted
// colour through the court lights, with just enough relief for the fringe
// to shade the brow. No specular ridges on the individual curls.
const matte:Point=[.91,0,.01];
const pearl='#F3E6E3', rose='#E7D1CF', ash='#BEA0A1';

function curl(head:Sculpt,path:Knot[],color:string,axis:Point,twist=0){
  const rows=(path.length-1)*7,frames=loft(path,axis,rows);
  const shade=color===pearl?'#D9BFC1':color===rose?'#C9AAAD':'#997B82';
  const side=Math.sign(path[1][0]);
  head.grid(28,rows,(u,t,_i,j)=>{
    const f=frames[j],a=tau*u,h=Math.sin(a),d=Math.cos(a);
    const turn=t*twist,co=Math.cos(turn),si=Math.sin(turn);
    const x=co*h-si*d,z=si*h+co*d;
    const p=add(f.p,add(scale(f.w,x*f.width),scale(f.n,z*f.depth)));
    const lip=side*h;
    const under=smooth(.58,.74,lip+.07*Math.cos(5*t));
    const fold=dye(color,shade,Math.max(under,1-smooth(-.34,.28,d)));
    const rim=smooth(.91,.998,Math.abs(lip));
    const paint=dye(fold,'#70535D',rim*(lip>0?.84:.58));
    return {p,c:paint,art:[matte[0]-.32*rim,0,matte[2]]};
  },true);
}

function part(head:Sculpt){
  head.grid(80,28,(u,v)=>{
    const a=(u-.5)*tau,c=Math.cos(a);
    const y=c>0?-1.18+4.48*c**.87-.26*Math.exp(-30*a*a):-1.18+3.361*c;
    const start=Math.asin(y/7.3),e=start+(Math.PI/2-start)*v;
    const r=Math.cos(e),roll=.9*smooth(.064,0,v);
    const p:Point=[Math.sin(a)*r*(5.47-roll),7.36*Math.sin(e),-.44+c*r*(6.58-roll)];
    return {p,c:dye('#8E6C71',ash,smooth(.04,.31,v)),art:matte};
  },true);
}

function earWire(head:Sculpt,s:number){
  const seat:Point=head.lobe?.(s)??[s*4.578,-3.917,.447];
  const hoop:Knot[]=Array.from({length:21},(_,i)=>{
    const a=tau*i/20,d=.607*(1-Math.cos(a));
    return [seat[0]+s*(.281*Math.sin(a)+.11*d),seat[1]-d,seat[2]-.311*Math.sin(a),.114,.074];
  });
  head.oval(seat,[.146,.176,.144],'#BBAEB8',metal,14,8);
  head.tube(hoop,'#564352',metal,undefined,2,8);
  head.tube(hoop.map(([x,y,z])=>[x,y,z+.056,.079,.065]),'#DAD9E2',metal,undefined,2,8);
  head.oval([seat[0],seat[1]+.039,seat[2]+.13],[.062,.079,.05],'#FFFFFF',line,8,6);
}

function centre(head:Sculpt,fringe:Sculpt){
  part(head);
  for(const s of [-1,1]){
    const h=s<0?.301:-.326;
    const short=s<0?.823:0;
    const edge=(path:Knot[],color:string,axis:Point)=>
      curl(fringe,reflect(path,s),color,axis,.32*s);
    edge([[.025,3.513,4.514,.126],[.714,5.771+h,4.916,.897,.684],
      [2.167,6.472+h,4.641,1.18,.814],[3.74,5.286+h,4.339,1.296,.966],
      [5.104,3.773+h,3.61,1.15,.887],[6.324-short*.31,3.117+h,3.317,.938,.693],
      [7.564-short*.47,3.161+h,2.927,.619,.397],[8.247-short*.73,4.166+h,2.341,.253,.173],
      [8.037-short,5.003+h,1.93,.009]],pearl,[.194*s,.53,1]);
    edge([[.006,3.186,5.473,.06],[.69,4.927+h,5.592,.62,.467],
      [2.026,5.443+h,5.566,1.051,.693],[3.303,4.027+h,5.48,1.136,.754],
      [4.113,2.313+h,5.089,1.066,.789],[5.279,1.17+h,4.561,.882,.57],
      [6.344,.833+h,4.467,.507,.341],[7.027,1.292+h,4.371,.213,.141],
      [7.317,1.736+h,4.128,.009]],pearl,[s*.147,.214,1]);
    edge([[1.629,4.447,4.364,.114],[2.668,3.029,5.291,.911,.621],
      [3.591,1.041-h,5.116,1.129,.792],[4.813,-.233-h,4.287,.972,.662],
      [5.979,-.476-h,3.671,.541,.399],[6.913,.249-h,3.409,.251,.176],
      [6.971,.912-h,3.191,.01]],rose,[.34*s,.13,1]);
    // A single turned-under section closes the temple behind the cheek curl.
    curl(head,reflect([[2.86,3.98,3.11,.23],[4.29,2.02,3.06,1.27,1.12],
      [4.69,.43,2.77,1.36,1.13],[4.688,-1.19,2.03,1.09,1.34],
      [4.66,-2.36,2.24,.44,.863],[4.81,-2.94,2.69,.05]],s),rose,[.71*s,.23,1]);
    edge([[2.246,3.076,4.247,.09],[3.818,1.42,4.359,.62,.419],
      [4.717,-.096,3.729,.794,.673],[4.555,-1.552,3.441,.692,.57],
      [4.099,-2.961,3.76,.405,.326],[3.539,-3.226,4.062,.231,.158],
      [2.962,-2.807,4.536,.011]],pearl,[.539*s,.14,1]);
    curl(head,reflect([[.109,4.182,4.366,.126],[.64,6.736+h,3.49,1.059,.893],
      [2.243,7.729+h,1.967,1.48,1.066],[4.238,6.993+h,1.219,1.484,.98],
      [5.489,5.407+h,.271,1.163,.771],[6.448,4.859+h,-.546,.837,.563],
      [7.423,5.388+h,-1.227,.376,.221],[7.691,6.483+h,-1.492,.017]],s),
      pearl,[.28*s,.536,1],s*.417);
  }
  curl(fringe,[[.016,3.386,4.659,.011],[.956,5.02,5.454,.516,.413],
    [1.963,4.63,5.97,.432,.311],[2.361,3.256,5.98,.221,.161],
    [2.246,2.363,5.85,.122,.086],[1.881,1.794,5.759,.008]],pearl,[0,0,1]);
}

function feather(bob:Sculpt){
  for(const s of [-1,1]){
    const h=s<0?.329:-.479,drop=s<0?.61:-.43;
    const fan=(path:Knot[],tone:string,axis:Point,twist:number)=>
      curl(bob,reflect(path,s),tone,axis,twist*s);
    fan([[.218,5.224,2.427,.229],[1.937,6.691,2.101,1.517,.965],
      [3.874,5.676,1.253,1.673,1.244],[5.398,3.798,.147,1.496,1.04],
      [6.783,2.147+h,-.561,1.078,.813],[8.066,1.723+h,-.619,.796,.487],
      [9.161,2.363+h,-.56,.408,.254],[9.544,3.56+h,-.494,.009]],
      pearl,[.394*s,.296,1],.268);
    fan([[2.708,4.233,2.082,.181],[4.272,3.437,2.464,1.31,.816],
      [5.642,1.418,2.07,1.262,.893],[6.823,.14,1.389,1.209,.911],
      [8.186+.502*drop,-.31-h,.16,.884,.536],[8.832+.926*drop,.367-h,-.819,.432,.288],
      [8.966+drop,1.174-h,-1.187,.007]],rose,[.387*s,.539,1],-.359);
    fan([[4.037,3.048,.47,.191],[5.16,1.387,.521,1.42,.954],
      [6.641,-.278,.59,1.29,.956],[7.953,-1.958,.57,1.047,.807],
      [8.427,-3.53+h,.077,.674,.416],[8.086,-4.842+h,-.451,.327,.24],
      [7.356,-5.268+h,-.93,.008]],pearl,[.673*s,.237,1],-.217);
    fan([[4.661,1.239,-.479,.383],[5.604,.439,-1.419,1.297,.833],
      [6.321,-1.169,-2.681,1.377,.976],[7.438-.327*drop,-2.483+h,-3.079,1.181,.904],
      [8.752-.864*drop,-2.73+h,-3.681,.763,.572],[9.449-drop,-2.129+h,-4.127,.379,.21],
      [9.317-drop,-.922+h,-4.716,.013]],rose,[.661*s,.157,1],.36);
    fan([[4.516,-1.248,-2.563,.124],[4.853,-2.823,-3.112,1.149,.96],
      [5.057,-4.846,-2.75,1.207,.876],[5.783,-6.001-h,-2.16,.873,.606],
      [6.834,-6.469-h,-2.12,.443,.369],[7.653,-5.937-h,-2.48,.013]],
      ash,[.44*s,.034,1],-.452);
    fan([[4.69,.62,-1.49,.24],[5.68,-.71,-.69,1.04,.829],
      [6.52,-2.44,-.42,1.16,.89],[6.35,-3.83,-.54,.958,.691],
      [5.86,-5.21+h,-.45,.647,.442],[5.93,-5.89+h,-.37,.297,.227],
      [6.58,-6.36+h,-.52,.023]],ash,[.59*s,.23,1],.27);
  }
  // One closed underlayer follows the same bob bones as the tips.
  // Behind the ears it falls in shadow. Across the back the light
  // breaks once, on a curved line through the lower third.
  const rings=[
    [7.93,.01,.01,-.77],[7.44,2.91,3.08,-1.06],[5.41,5.03,5.31,-1.38],
    [2.51,6.27,6.41,-1.68],[-.59,6.83,5.34,-2.41],[-3.01,6.91,4.45,-2.91],
    [-5.13,5.67,4.13,-3.36],[-6.22,3.71,2.85,-3.61],[-5.62,.01,.01,-3.39],
  ];
  const rows=56,sections=Array.from({length:rows+1},(_,j)=>curve(rings,j/rows));
  bob.grid(120,rows,(u,t,_i,j)=>{
    const [y,rx,rz,z]=sections[j],a=(u-.5)*tau,c=Math.cos(a);
    const wave=Math.cos(7*a+.76*Math.sin(6*t+a))+.26*Math.cos(4*a);
    const lift=smooth(.21,.9,t)*smooth(1,.84,t);
    const scoop=.57*wave*lift;
    const p:Point=[Math.sin(a)*(rx+scoop),y-.76*scoop,z-c*(rz+scoop)];
    const low=smooth(.54,.565,t-.035*wave+.035*Math.sin(4*a));
    const back=dye(rose,ash,low);
    return {p,c:dye(back,ash,smooth(.47,-.04,c)),art:matte};
  },true);
  for(const [x,y,dx] of [[-4.51,-5.35,-2.63],[-2.06,-6.98,-1.67],
    [.37,-6.32,2.09],[2.42,-5.22,2.81],[4.36,-4.73,2.71]]){
    const z=-8.32+.109*x*x;
    curl(bob,[
      [x*.13,7.2,-2.52,.18],[x*.43,5.1,z+1.81,1.29,1.04],
      [x*.87+.92,2.16,z+.36,1.59,.743],[x+.44,.18,z,1.78,.79],
      [x-.42*dx,.55*y,z-.029,1.48,.883],[x-.11*dx,y+.64,z+.153,.982,.746],
      [x+.54*dx,y,z+.607,.626,.472],[x+dx,y+.475,z+.84,.341,.21],
      [x+1.07*dx,y+1.28,z+1.18,.012],
    ],rose,[.08*x,.36,-1],-.29);
  }
}

export const lark:Style=({head,loose})=>{
  centre(head,loose('fringe'));
  feather(loose('bob'));
  for(const s of [-1,1])earWire(head,s);
};
