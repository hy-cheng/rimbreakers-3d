import { lock, reflect, type Fasten } from '../mane';
import { mix, tau, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { curve, dye, gold, line, section, smooth, type Sculpt } from '../sculpt';

const pearl={base:'#F1DEDA',light:'#FFF5EF',return:'#BA9692',edge:'#745256',tip:'#FFF7F0',glint:'#FFFFFF',gloss:.135};
const ivory={...pearl,base:'#FBECE5',light:'#FFFCF6',return:'#D2ADA3'};
const taupe={...pearl,base:'#D7B9B0',light:'#F3DCD4',return:'#906E70'};
const blue='#1844C1',navy='#08194E',sky='#438AFF';
const sides=[-1,1] as const;

// Fine comb marks in the pulled hair lead from the widow's peak and
// temples to the high tie. Follow the full width of the upper cheek.
function swept(head:Sculpt) {
  const {cuts}=faceForm(false);
  head.grid(112,40,(u,t)=>{
    const a=u*tau,s=Math.sin(a),c=Math.cos(a);
    const peak=.58*smooth(.29,0,Math.abs(s));
    const rim=c>0?-1.45+4.27*c**.83-peak:-1.45+3.91*c;
    const y=mix(rim+.059*Math.cos(a*46),6.62,t);
    const [,w,f,b]=section(cuts,y);
    const groove=.5+.5*Math.sin(13*a+3.24*t*s+1.21*Math.sin(2*a));
    const r=1.062+.024*groove-.109*smooth(.052,0,t);
    const z=.5*(b+f+(f-b)*r*(c>0?c**.58:c));
    const base=dye(taupe.return,pearl.base,.34+.43*groove+.18*t);
    return {p:[w*s*r,y+.39*t,z],c:dye(pearl.edge,base,smooth(0,.08,t)),art:[.22,0,.115]};
  },true);
  for(const s of sides){
    const pull=(path:Knot[],axis:Point,shine=0)=>lock(head,reflect(path,s),pearl,
      {axis:[s*axis[0],axis[1],axis[2]],thin:true,part:.36,edge:.64,light:shine?[shine,.079]:undefined});
    pull([[.02,2.29,5.21,.09],[.45,4.26,4.36,.91,.44],[.83,6.22,2.29,1.05,.41],
      [1.09,6.98,-.71,1.11,.38],[1.28,6.19,-3.46,.89,.32],[.93,5.08,-5.16,.014]],[.05,.51,1],.43);
    pull([[1.31,2.61,4.95,.11],[2.47,4.16,3.81,1.04,.48],[3.14,5.51,1.76,1.14,.43],
      [2.98,5.97,-1.14,1.09,.48],[2.37,5.48,-3.84,.82,.41],[1.65,4.63,-5.16,.015]],[.37,.39,1],.36);
    pull([[3.27,1.66,3.98,.09],[4.24,2.69,2.41,.89,.42],[4.67,3.63,.03,1.18,.48],
      [4.21,4.26,-2.37,1.04,.45],[3.21,4.48,-4.54,.74,.34],[1.87,4.23,-5.31,.01]],[.84,.31,.53],.3);
    pull([[4.32,-.21,2.39,.08],[5.04,.76,1.06,.93,.39],[5.37,1.68,-1.09,1.17,.45],
      [4.85,2.71,-3.24,1.18,.48],[3.86,3.39,-4.56,.72,.31],[2.19,4.01,-5.39,.014]],[1,.25,.39]);
    pull([[4.76,-1.45,.44,.08],[5.19,-.93,-1.24,.74,.35],[4.96,.09,-3.17,1.05,.43],
      [4.23,1.51,-4.47,1.11,.42],[3.36,2.63,-5.39,.79,.36],[2.09,3.79,-5.61,.013]],[1,.12,.06]);
    pull([[3.87,-3.09,-1.06,.12],[4.58,-2.55,-2.51,.83,.41],[4.17,-1.44,-4.36,1.24,.54],
      [3.62,.48,-5.58,1.17,.43],[2.93,2.84,-5.71,.16,.09]],[1,.17,-.25]);
    pull([[.02,-5.32,-3.11,.06],[1.36,-4.26,-4.83,1.02,.39],[2.58,-2.76,-5.57,1.09,.44],
      [2.86,-.36,-6.13,1.05,.52],[2.08,1.82,-6.31,.69,.31],[1.51,3.28,-5.86,.015]],[.21,-.47,-1]);
    pull([[.02,-5.33,-3.08,.04],[.55,-4.07,-5.04,.74,.45],[.83,-2.23,-6.36,1.09,.47],
      [.98,-.33,-6.75,1.24,.49],[.66,1.61,-6.56,.81,.39],[.47,3.08,-6.17,.01]],[.08,-.39,-1]);
  }
}

// Each lock spirals through its own tilted plane. The inner end tucks
// behind the next curl. The large open hooks break the outside contour.
function puff(head:Sculpt) {
  head.grid(60,28,(u,t)=>{
    const a=u*tau,b=(t-.5)*3.141,r=Math.cos(b),s=Math.sin(b);
    const lobe=Math.cos(8*a+2.83*s+.4*Math.cos(4*a));
    const w=r*(1+.046*lobe);
    return {p:[5.84*Math.sin(a)*w,4.72+4.07*s,-7.48+3.54*Math.cos(a)*w],
      c:dye(taupe.return,taupe.base,.34+.24*lobe+.17*s),art:[.32,0,.07]};
  },true);
  const roll=(x:number,y:number,z:number,yaw:number,rx:number,ry:number,phase:number,
    turn:number,size:number,shade=pearl)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const path:Knot[]=Array.from({length:11},(_,j)=>{
      const t=j/10,a=phase+turn*t,bloom=Math.sin(t*Math.PI)**.69;
      const r=.71+.36*bloom-.42*smooth(.68,1,t);
      const across=rx*Math.sin(a)*r,up=ry*Math.cos(a)*r;
      const depth=.98*Math.sin(3.88*t-.54)+.57*(t-.5)+.16*Math.sin(2*a);
      const w=j===10?.009:size*(.22+.85*bloom);
      return [x+c*across+s*depth,y+up+.22*Math.sin(4*t+x),z-s*across+c*depth,w,.82*w];
    });
    lock(head,path,shade,{axis:[s,.24,c],part:.36,thin:true,edge:.61,twist:turn*.062,
      light:[.39+.087*Math.cos(x+y),.163,.038],gleam:[.97,-.84,.67]});
  };
  for(const s of sides){
    roll(2.51*s,7.05+.32*s,-6.32,.37*s,1.79,1.67,.51*s,5.72*s,1.14,ivory);
    roll(4.73*s,5.38-.24*s,-5.74,.55*s,1.71,1.84,2.67*s,-5.61*s,1.23);
    roll(5.52*s,2.33+.16*s,-5.58,.59*s,1.56,1.71,-.91*s,5.22*s,1.07,ivory);
    roll(5.61*s,1.28-.14*s,-7.71,1.31*s,1.61,1.37,1.51*s,5.63*s,1.04,taupe);
    roll(6.04*s,4.29+.24*s,-8.44,1.75*s,1.7,1.69,.42*s,5.32*s,1.17);
    roll(4.27*s,5.56+.21*s,-9.53,2.55*s,1.98,1.61,2.54*s,-5.71*s,1.15);
    roll(2.91*s,2.76-.21*s,-10.04,2.73*s,1.81,1.56,.83*s,5.36*s,1.15,taupe);
    roll(4.94*s,2.26+.22*s,-9.23,2.18*s,1.58,1.37,-1.31*s,5.17*s,.91);
    const hook=(path:Knot[],axis:Point)=>lock(head,reflect(path,s),ivory,
      {axis:[axis[0]*s,axis[1],axis[2]],thin:true,edge:.59,part:.52});
    hook([[4.09,6.12,-6.52,.28],[4.85,7.67,-6.61,.59,.48],[5.31,8.87,-7.12,.42,.34],
      [4.85,9.74,-7.73,.23,.19],[3.92,9.96,-8.03,.13,.1],[3.13,9.53,-8.14,.009]],[.31,.17,1]);
    hook([[5.33,4.45,-5.62,.43],[7.08,3.91,-5.56,.66,.56],[8.14,4.63,-5.98,.48,.37],
      [8.27,5.83,-6.63,.27,.22],[7.58,6.63,-6.97,.14,.09],[6.59,6.47,-6.88,.009]],[.16,.24,1]);
    hook([[5.87,1.44,-6.97,.29],[7.42,1.12,-6.77,.54,.44],[8.62,1.47,-6.62,.47,.35],
      [9.27,2.44,-6.74,.26,.21],[9.09,3.27,-7.19,.08,.06],[8.73,3.58,-7.42,.008]],[.19,-.05,1]);
    hook([[5.28,1.03,-7.31,.23],[6.59,.36,-6.29,.59,.47],[6.77,-.95,-6.34,.43,.36],
      [6.25,-1.99,-6.83,.28,.19],[5.29,-2.39,-7.44,.13,.09],[4.69,-2.12,-8.03,.009]],[1,.36,.34]);
    hook([[4.15,4.79,-9.27,.24],[5.98,5.71,-9.83,.39,.31],[7.43,5.36,-10.19,.29,.25],
      [8.57,4.01,-9.94,.18,.15],[8.73,2.56,-9.53,.09,.07],[8.22,1.92,-9.54,.01]],[.4,.22,-1]);
  }
  roll(-.46,7.89,-7.91,-.34,1.75,1.69,1.95,-5.88,1.06);
  roll(.66,7.27,-9.62,3.04,1.93,1.69,1.12,5.77,1.14,ivory);
  roll(-.67,3.14,-10.74,3.24,1.87,1.59,-.82,5.92,1.16);
  roll(.31,5.51,-11.38,3.12,1.93,1.83,1.62,-5.94,1.29,ivory);
}

function bow(head:Sculpt) {
  // A raised fabric wrap around the base of the puff. Its underside
  // returns behind the skull, directly into the two folded bow loops.
  head.grid(88,18,(u,v)=>{
    const a=u*tau,b=v*tau,r=4.11+.37*Math.cos(b),w=.98*Math.sin(b);
    const k=.36+.45*Math.cos(b)+.15*Math.sin(7*a+2*b);
    const seam=smooth(.19,.03,Math.abs(w-.27-.14*Math.sin(4*a)));
    const tint=dye(navy,blue,k-.43*seam);
    return {p:[r*Math.sin(a),4.35+.81*r*Math.cos(a)-.585*w,-3.44+.585*r*Math.cos(a)+.81*w],
      c:dye(tint,sky,.32*smooth(.63,.97,Math.cos(3*a+b))*k),art:[.44,0,.21]};
  },true,true);
  for(const s of sides){
    head.grid(36,16,(u,v)=>{
      const spread=Math.sin(Math.PI*u)**.69,h=2*v-1;
      const fold=Math.sin(4.31*h+.74*Math.cos(u*tau));
      const x=.38+(3.25-.18*h*h)*spread;
      const y=-.32+h*(.49+.83*spread)-.09*spread+.12*s*spread;
      const z=-7.41-(.35+.41*spread)*Math.cos(Math.PI*u)+.47*spread**2+.21*fold;
      const light=smooth(.51,.43,u)*(.58+.28*fold+.19*spread);
      const cloth=dye(navy,blue,light);
      const flash=.47*smooth(.094,.021,Math.abs(h-.22+.57*u))*smooth(.47,.21,u);
      return {p:[x*s,y,z],c:dye(cloth,sky,flash),art:[.41,0,.18]};
    },false,s>0);
  }
  head.tube([[0,-1.26,-7.32,.38,.34],[0,-1.09,-7.43,.77,.71],
    [0,-.35,-7.44,.72,.75],[0,.4,-7.41,.82,.69],[0,.61,-7.33,.37,.26]],blue,[.42,0,.19],[0,0,-1],4,24);
}

function ribbons(m:Sculpt) {
  for(const s of sides){
    const path=[[.44,.04,-6.74,.48],[1.24,-2.33,-7.91,.88],[2.69,-5.56,-8.67,.97],
      [4.64,-8.02,-9.96,1.07],[5.61,-10.96,-11.57,1.18],
      [4.93,-13.6,-12.71,1.21],[5.72,-16.43+s*.82,-13.94,1.31]];
    // Twist around the longitudinal fold. The fork is a real V in the
    // lower hem, shared by both faces of the satin, including the shadow.
    m.grid(16,44,(u,t)=>{
      const q=2*u-1,[x,y,z,w]=curve(path,t);
      const a=.88*Math.sin(t*7.41+.39*s)-.23;
      const roll=.194*Math.cos(q*2.42+1.1*Math.sin(9*t));
      const cut=1.51*(1-Math.abs(q))*smooth(.77,1,t);
      const line=.64*Math.sin(t*9.18+s*.6),edge=smooth(.86,1,Math.abs(q));
      const shine=smooth(.27,.01,Math.abs(q-line))*smooth(-.44,.64,Math.sin(13*t));
      const cloth=dye(navy,blue,.68+.31*Math.cos(a*2+q*2)-.62*edge);
      return {p:[s*(x+w*q*Math.cos(a)+.64*s*t*t),y+cut+.26*q*Math.sin(7*t),
        z+w*q*Math.sin(a)+roll],c:dye(cloth,sky,shine*.82),art:[.36,0,.17]};
    },false,s<0);
  }
}

function drops(head:Sculpt,s:number) {
  head.oval([0,0,0],[.207,.249,.201],gold,[.58,0,.36],16,10);
  head.oval([.04*s,.07,.167],[.079,.093,.057],'#FFFAEA',line,10,6);
  const end=head.pendant([0,-.04,0]);
  // A hollow drop thickens below the opening. Turn its plane partly
  // toward the profile, so the hollow remains legible on the near ear.
  head.grid(12,48,(u,v)=>{
    const a=tau*u,b=tau*v,c=Math.cos(b),h=Math.sin(b),d=Math.cos(a);
    const r=.106+.101*(1-c),x=(.59-.19*c+r*d)*h,z=.83*r*Math.sin(a);
    const highlight=.93*smooth(.73,.99,Math.sin(a-.63))*smooth(.39,.07,Math.abs(c+.43));
    const c0=dye(gold,'#924124',.55*smooth(.22,-.95,d)+.21*(1-Math.sin(a)));
    return {p:[s*(.09*(1-c)+.81*x+.586*z),-1.56+(1.52+r*d)*c,-.586*x+.81*z],
      c:dye(c0,'#FFFEF3',highlight),art:[.61,0,.49]};
  },true,s<0);
  end();
}

function spiral(fringe:Sculpt,s:number) {
  const lift=s>0?.24:-.14;
  const path:Knot[]=[[.01,2.17,5.49,.04],[1.38,3.94,5.12,.47,.32],
    [2.35,3.71,4.88,.74,.46],[3.23,1.87,4.97,.81,.54],[4.37,-.21,4.51,.77,.5],
    [5.45,-1.94,3.88,.71,.48],[5.64,-3.56,3.39,.76,.52],
    [4.61,-4.76,3.83,.72,.49],[3.62,-5.64,4.38,.56,.42],
    [3.61,-6.51,4.69,.54,.41],[4.97,-7.86+lift,4.03,.56,.38],
    [5.41,-8.96+lift,3.44,.49,.34],[4.76,-9.81+lift,3.47,.37,.25],
    [3.66,-10.61+lift,3.92,.28,.19],[3.53,-11.37+lift,4.34,.18,.127],
    [4.02,-11.81+lift,4.26,.081,.061],[4.42,-11.64+lift,4.09,.008]];
  lock(fringe,reflect(path,s),ivory,{axis:[s*.15,.17,1],twist:.44*s,part:.29,edge:.62,
    light:[.219,.062,.007],gleam:[.95,-.71,.74]});
  lock(fringe,reflect([[3.76,1.29,4.61,.103],[4.74,-.42,4.83,.21,.15],
    [6.08,-2.49,4.18,.19,.13],[6.42,-3.83,3.79,.13,.08],
    [6.18,-4.69,3.71,.078,.06],[5.63,-5.08,3.68,.009]],s),pearl,{axis:[.53*s,.06,1],thin:true});
  lock(fringe,reflect([[3.39,-6.01,4.62,.13],[4.38,-7.38+lift,4.63,.21,.13],
    [5.75,-8.34+lift,3.92,.19,.14],[5.99,-9.32+lift,3.66,.12,.074],
    [5.32,-9.91+lift,3.52,.073,.041],[4.74,-9.86+lift,3.61,.009]],s),pearl,
    {axis:[.32*s,.21,1],thin:true});
}

export function hair(head:Sculpt,fasten:Fasten) {
  swept(head);
  puff(head);
  bow(head);
  const fringe=fasten([-1.28,5.91,3.41],.09,0,'fringe');
  for(const s of sides){
    head.offset(head.lobe?.(s)??[4.57*s,-3.96,.49],()=>drops(head,s));
    spiral(fringe,s);
  }
  ribbons(fasten([0,0,-6.74],0,0,'ribbon'));
}
