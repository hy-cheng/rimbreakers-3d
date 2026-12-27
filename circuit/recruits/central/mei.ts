import { reflect } from '../../../toon/heads/mane';
import { add, cross, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { ribbon, sides } from './trims';

const tea:Hair={
  base:'#593731',light:'#825344',return:'#331C21',edge:'#20131A',
  glint:'#EEAE8E',tip:'#7B473C',gloss:.16,
};
const cocoa:Hair={...tea,base:'#432829',light:'#68413C',return:'#281920'};
const saffron={face:gold,shade:'#B7560D',gleam:'#FFFADE',lining:'#74320D'};

// Each bun has its own forward-tilted coil. Interleaved scallops roll
// around a shorter inner knot. Both remain readable above the gold cord.
function knot(head:Sculpt,side:number){
  const centre:Point=[side*5.64,5.47+.17*side,-2.41];
  const n=unit([side*.77,.618,-.24]),across:Point=[side*.626,-.78,0];
  const up=unit(cross(n,across));
  const at=(a:number,r:number,h:number):Point=>add(centre,add(scale(n,h),
    add(scale(across,r*Math.cos(a)),scale(up,r*Math.sin(a)))));
  head.oval(centre,[2.86,2.91,3.04],cocoa.return,[.2,0,.08]);
  for(let layer=0;layer<2;layer++){
    const count=layer?6:9;
    for(let i=0;i<count;i++){
      const a=tau*(i+.22*layer)/count+.29*side;
      const shift=.19*Math.sin(i*2.31+.7*side);
      const ring=layer?1.56:2.44,h=layer?1.96:.02;
      const bead=(angle:number,r:number,lift:number,w:number,d:number):Knot=>
        [...at(a+angle,ring+r+shift,h+lift),w,d];
      const axis=unit(add(scale(n,-.82),add(scale(across,Math.cos(a)),scale(up,Math.sin(a)))));
      lock(head,[bead(-.59,-.95,-1.09,.14,.11),bead(-.32,-.21,-.94,.83,.61),
        bead(-.03,.12,-.44,1.17,.89),bead(.23,.16,.3,1.15,.83),
        bead(.39,-.26,.91,.81,.61),bead(.36,-1.14,1.39,.11,.1)],
        (i+layer)%3===2?cocoa:tea,{axis,twist:.33,thin:!!layer,light:[.52,.106,.044],gleam:[.46]});
    }
  }
  lock(head,[[...at(1,.78,1.77),.07],[...at(2,1.03,2.47),.82,.66],
    [...at(3.1,.93,2.83),.91,.57],[...at(4.36,.6,2.98),.76,.59],
    [...at(5.63,.48,2.91),.46,.34],[...at(6.7,.04,2.72),.01]],tea,
    {axis:n,light:[.38,.111],gleam:[.5]});
  // Counter-wound yellow strands turn over and under at the same radius.
  for(const sign of sides){
    const rope:Knot[]=Array.from({length:97},(_,i)=>{
      const a=i*tau/96,phase=8*a+side*.4;
      return [...at(a,3.08+sign*.179*Math.cos(phase),-1.43+sign*.225*Math.sin(phase)),.287];
    });
    head.tube(rope,'#62280F',[.4,0,.1],n,1,9);
    const bright=rope.map(([x,y,z],i):Knot=>{
      const a=i*tau/96;
      return [x+side*.048*Math.cos(a),y-.066*Math.cos(a),z-side*.083*Math.sin(a),.257];
    });
    head.tube(bright,gold,[.62,0,.22],n,1,9);
    for(let k=0;k<8;k++){
      const angle=(k+(sign<0?.5:0))*tau/8-side*.05;
      const mark=(q:number,w:number):Knot=>[...at(angle+q,3.525,-1.42+sign*.225*Math.sin(8*(angle+q)+side*.4)),w];
      head.tube([mark(-.078,.004),mark(-.014,.056),mark(.073,.003)],'#FFF2BE',line,n,2,6);
    }
  }
}

export const mei:Style=({head,loose})=>{
  roots(head,tea,(c,a)=>-1.46+(c>0?4.7*c**.78:3.72*c)-.49*Math.exp(-18*a*a),.55);
  const fringe=loose('fringe'),tails=loose('bob');
  for(const s of sides){
    // The part continues down the back to the nape. Sections gather
    // upwards from that seam and converge under the braided binding.
    const gather=(path:Knot[],axis:Point,light:number)=>
      lock(head,reflect(path,s),cocoa,{axis,light:[light,.098,.05],gleam:[.36]});
    gather([[.04,6.14,2.26,.1],[.79,6.96,1.69,1.28,.53],[2.3,6.52,.65,1.62,.63],
      [3.75,5.76,-.82,1.32,.66],[5.13,5.31,-2.12,.12]],[0,1,.38],.35);
    gather([[.06,6.58,-1.41,.12],[.73,6.52,-3.15,1.24,.63],[2.13,5.64,-4.21,1.61,.75],
      [3.34,5.02,-4.14,1.4,.71],[5.1,5.11,-2.63,.15]],[0,.81,-1],.48);
    for(let i=0;i<4;i++){
      const y=4.42-i*2.56;
      const arc=(x:number,h:number,w:number,d:number):Knot=>
        [x,h,-.46-6.48*Math.sqrt(Math.max(.02,1-(x/5.58)**2-(h/7.38)**2)),w,d];
      gather([arc(.02,y+.24,.7,.19),arc(.78,y,1.31,.52),
        arc(2.31,y+.27+.21*i,1.52,.61),arc(3.62,y+.87*i+.22,1.31,.59),
        arc(4.29,3.97-i*.64,1.13,.53),[5.34,5.57,-2.49,.27]],
        [s*.121,y*.15,-1],.38+.04*i);
    }
    gather([[3.23,-3.96,-3.13,.11],[4.15,-2.03,-3.38,1.2,.63],[4.97,.23,-2.93,1.41,.51],
      [5.18,2.41,-1.93,1.22,.45],[5.03,4.63,-1.43,.06]],[s,.11,-.43],.61);
    gather([[4.29,-1.67,1.15,.03],[4.97,-.19,1.56,1.27,.58],[5.18,1.22,.63,1.37,.51],
      [4.96,2.89,-.56,1.21,.46],[4.88,4.33,-1.23,.05]],[s,.19,.32],.39);
    gather([[2.3,3.41,3.14,.19],[3.56,4.26,3.12,1.19,.64],
      [4.54,4.02,1.92,1.31,.7],[5.13,3.48,.06,1.08,.49],[4.77,4.37,-1.56,.06]],
      [s*.66,.55,.53],.28);
    knot(head,s);
    const tie:Point=[s*6.22,2.52,-2.26];
    head.oval(tie,[.63,.58,.51],gold,[.41,0,.2],16,10);
    const trail=(path:Knot[],twist:number)=>ribbon(tails,reflect(path,s),saffron,s*twist);
    trail([[6.03,2.77,-2.16,.28],[7.02,1.92,-2.37,.48],
      [8.47,.63,-2.78,.64],[9.68,-1.03,-3.31,.78],[10.39,-2.56+.21*s,-3.13,.85]],-.48);
    trail([[6.08,2.59,-2.16,.27],[6.51,1.49,-2.34,.51],
      [7.48,.04,-3.16,.58],[8.14,-1.51,-3.78,.65],[8.83,-2.17,-3.91,.61]],1.01);
    trail([[6.17,2.71,-2.08,.21],[6.14,.98,-1.77,.43],[6.39,-1.42,-2.03,.49],
      [6.73,-3.1,-2.71,.58],[6.69,-4.89,-3.16,.41],[6.24,-6.1-.36*s,-3.06,.24]],1.54);
    // Supporting bangs tuck in above the ear. A much finer S sweeps
    // around the socket and down past the jaw on each side.
    const axis:Point=[.34*s,.17,1];
    lock(fringe,reflect([[.04,6.21,2.1,.22],[1.06,6.33,3.12,1.16,.79],
      [2.64,5.32,4.01,1.42,.87],[3.78,3.47,3.82,1.02,.64],
      [4.53,1.14,2.93,.86,.52],[4.69,-.73,2.04,.42,.3],[4.28,-2.71,1.86,.007]],s),
      tea,{axis,light:[.38,.154,-.034],gleam:[.46]});
    lock(fringe,reflect([[.23,5.73,2.92,.12],[.81,5.89,4.13,.85,.65],
      [2.18,4.44,5.16,1.25,.77],[3.27,2.5,5.01,.96,.71],
      [3.99,.42,4.03,.72,.55],[4.28,-1.62,3.31,.43,.29],
      [3.84,-3.27,3.28,.245,.17],[3.05,-4.02+.23*s,3.74,.01]],s),tea,
      {axis,light:[.357,.128,-.032],gleam:[.61]});
    lock(fringe,reflect([[.17,5.98,3.52,.08],[.35,5.12,4.95,.46,.29],
      [.91,3.52,5.62,.39,.29],[1.51,1.94,5.91,.3,.21],
      [1.63,.77,5.96,.14,.096],[1.44+s*.38,-.41+.42*s,5.83,.008]],s),tea,
      {axis:[.1*s,.12,1],thin:true,light:[.37,.091,.01],gleam:[.67]});
    lock(fringe,reflect([[3.84,2.14,3.28,.11],[4.43,.47,3.48,.4,.26],
      [4.83,-1.52,2.69,.31,.26],[5.17,-3.51,1.72,.26,.21],
      [5.43,-5.26,1.07,.19,.14],[5.18,-6.53+.29*s,.83,.12,.08],
      [4.61,-7.58+.51*s,.94,.008]],s),cocoa,{axis,thin:true,light:[.41,.07]});
    lock(tails,reflect([[3.81,-2.12,-2.01,.41,.31],[3.85,-3.94,-1.31,.32,.19],
      [3.71,-5.2,-1.48,.21,.14],[3.94,-6.09,-1.17,.08],[3.86,-6.64,-.75,.01]],s),
      {...tea,light:'#613B37'},{axis:[s,.04,.47],thin:true});
  }
  head.tube([[.04,6.84,1.2,.007],[.07,6.97,.04,.038],[.02,6.94,-1.83,.04],
    [-.04,6.38,-3.08,.004]],dye(cocoa.edge,tea.base,.23),line);
};
