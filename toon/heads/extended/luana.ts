import { lock, reflect, type Fasten } from '../mane';
import { add, mix, scale, tau, type Knot, type Point } from '../mesh';
import { dye, loft, smooth, type Sculpt } from '../sculpt';

const plum={base:'#5B253D',light:'#843C57',return:'#35192F',edge:'#1E1125',tip:'#77314A',glint:'#FFA1C5',gloss:.18};
const rose={...plum,base:'#77324B',light:'#9B4861',glint:'#FFC1D7'};
const violet={...plum,base:'#39203C',light:'#583253',return:'#24182E',glint:'#CD729C',gloss:.11};
const mint='#B5E8BB',fold='#609774',hem='#29483F';
const back:Point=[0,.12,-1];
const sides=[-1,1] as const;
function wave(m:Sculpt,path:Knot[],axis:Point,hue=plum,shine=0,thin=false,twist=0){
  lock(m,path,hue,{axis,thin,twist,edge:.74,part:.29,
    light:shine?[shine,thin?.11:.153,-.069]:undefined,gleam:[.85,-.79,.65]});
}

function part(head:Sculpt){
  // Scalloped banks above the part. Carry the lining under the band
  // behind each ear. Ease into the shorter plum lock on the left.
  head.grid(100,36,(u,t)=>{
    const a=u*tau,c=Math.cos(a),s=Math.sin(a);
    const nape=smooth(.16,-.18,c)*smooth(.18,0,t),left=smooth(.11,.62,s);
    const tuck=(3.4-1.71*left+.19*Math.cos(13*a))*nape;
    const b=mix(Math.asin((.27+1.82*c-tuck)/7.35),1.5706,t);
    const r=Math.cos(b),groove=Math.cos(12*a+.59*Math.sin(3*a)+.57*Math.sin(5*t));
    const lip=.09*r*groove;
    const roots=(.57+.37*groove)*left*nape;
    const shade=dye(violet.return,plum.base,roots+(.76+.16*groove)*smooth(.012,.42,t));
    return {p:[(5.56+lip)*s*r,7.34*Math.sin(b),-.57+(6.54+lip)*c*r],c:shade,art:[.28,0,.1]};
  },true);
  for(const s of sides){
    const lay=(path:Knot[],axis:Point,light=0,thin=false)=>
      wave(head,reflect(path,s),[s*axis[0],axis[1],axis[2]],plum,light,thin);
    lay([[.04,6.81,1.49,.12],[1.52,7.3,.98,1.18,.64],[3.43,5.96,.46,1.64,.79],
      [4.77,3.72,-.33,1.49,.69],[5.36,1.82,-1.08,1.09,.41],[5.01,.24,-1.77,.17,.11]],
      [.39,.68,.63],.48);
    lay([[.02,6.68,-2.12,.23],[1.38,7.06,-2.91,1.01,.57],[3.63,5.38,-3.58,1.46,.81],
      [4.71,3.09,-3.51,1.28,.61],[4.68,1.04,-3.57,.84,.37],[4.05,-.71,-4.09,.15,.1]],
      [.36,.48,-.83],.42);
    lay([[.04,6.56,-2.93,.16],[.87,5.48,-4.78,1.3,.62],[1.62,3.49,-6.19,1.53,.63],
      [1.73,1.33,-6.57,1.34,.42],[1.48,-.43,-6.79,1.06,.29],[1.31,-1.57,-6.31,.1,.11]],
      [.18,.68,-1],.43);
    lay([[.04,6.17,-3.48,.16],[1.66,6.42,-4.29,1.04,.61],[3.36,4.79,-4.92,1.17,.69],
      [3.96,2.91,-5.27,1.07,.61],[3.8,1.02,-5.58,.81,.41],[3.15,-.94,-5.37,.027]],
      [.48,.54,-1],.4,true);
    // An uneven little lifted return at the top of each bank.
    lay([[.06,7.06,.37,.067],[1.19,7.97+s*.11,.67,.21,.14],[2.71,7.48,.31,.18,.12],
      [4.29,5.9,-.07,.08,.06],[5.12,4.1,-.61,.01]],[.17,.49,1],.25,true);
  }
  wave(head,[[.12,6.26,-2.79,.13],[.04,4.89,-5.42,.98,.59],[-.06,2.32,-6.79,1.11,.58],
    [.06,.53,-6.98,.86,.32],[0,-1.46,-6.69,.021]],back);
}

function band(head:Sculpt){
  // Wide over the brow, drawn down to a narrower gathered return at the
  // back. The two tapered creases pinch into the keeper at the same spot.
  head.grid(144,24,(u,t)=>{
    const a=tau*u,c=Math.cos(a),s=Math.sin(a),edge=Math.min(t,1-t);
    const y=.27+1.82*c+.099*s+(t-.5)*(2.01+.59*c);
    const r=Math.sqrt(1-(y/8.3)**2);
    const gather=smooth(.77,.03,Math.abs(s))*smooth(-.54,-.92,c);
    const crease=Math.abs(t-.51-.24*s*s)-.18*(1-gather);
    const press=smooth(.135,.014,Math.abs(crease))*gather;
    const brow=smooth(.35,.86,c)*smooth(.95,.02,t);
    const rim=.104*smooth(.032,.095,edge)-.93*smooth(.071,0,edge)-.09*press
      -brow*(.79+.69*smooth(.095,0,t));
    const cloth=dye(mint,fold,.35*(1-c)*.5+.44*press+.31*smooth(.26,.065,t));
    const shine=dye(cloth,'#F1FFF0',.41*smooth(.059,.006,Math.abs(t-.855-.054*s))+.09*t);
    return {p:[(6.01*r+rim)*s,y,-.59+(7.17*r+rim)*c],
      c:dye(hem,shine,smooth(.036,.085,edge)),art:[.57,0,.08]};
  },true);
  head.grid(28,14,(u,t)=>{
    const a=u*tau,r=.91+.09*Math.sin(t*Math.PI);
    const rounded=(v:number)=>Math.sign(v)*Math.abs(v)**.59;
    const x=rounded(Math.sin(a)),z=rounded(Math.cos(a));
    const shade=dye(mint,fold,.39*(1-t)+.34*Math.abs(x)**3);
    return {p:[.79*x*r,-2.35+1.59*t,-7.54+.63*r*z],
      c:dye(shade,hem,.8*smooth(.11,0,Math.min(t,1-t))),art:[.52,0,.067]};
  },true);
}

function ribbons(m:Sculpt){
  // Thin cloth, with a distinct dark underside where each end twists.
  // Drive the pair from the short rear chain so the knot stays seated.
  const flutter=(path:Knot[],phase:number)=>{
    const rows=8*(path.length-1),frames=loft(path,[0,0,-1],rows);
    m.grid(16,rows,(u,t,_i,j)=>{
      const f=frames[j],a=tau*u,h=Math.sin(a),d=Math.cos(a);
      const roll=.83*Math.sin(8.64*t+phase)-.34;
      const w=f.width*h,b=.09*d+.083*(1-h*h);
      const p=add(f.p,add(scale(f.w,w*Math.cos(roll)-b*Math.sin(roll)),
        scale(f.n,w*Math.sin(roll)+b*Math.cos(roll))));
      const ridge=smooth(.24,.1,Math.abs(h+.69-.31*Math.sin(5.6*t+phase)));
      const light=dye(mint,'#F7FFF1',.81*ridge);
      const shade=dye(fold,light,smooth(-.34,.17,d*Math.cos(roll)+.67*Math.sin(9.2*t+phase)-h*.45));
      return {p,c:Math.abs(d)<.13?hem:shade,art:[.49,0,.069]};
    },true);
  };
  flutter([[.14,-1.46,-7.66,.19],[-1.63,-.91,-8.25,.49],[-4.51,-.47,-9.28,.61],
    [-7.36,-.95,-10.56,.72],[-10.37,.82,-11.48,.78],[-12.84,1.17,-11.38,.62],
    [-14.72,.04,-11.13,.36],[-15.97,.26,-10.86,.01]],.1);
  flutter([[.23,-1.74,-7.56,.23],[-1.81,-1.95,-8.37,.33],[-5.21,-3.07,-9.32,.52],
    [-8.38,-2.82,-10.38,.58],[-11.28,-1.99,-10.04,.51],[-13.36,-2.55,-10.08,.37],
    [-14.84,-3.77,-10.44,.008]],2.45);
}

function bangs(m:Sculpt){
  for(const s of sides){
    const wing=s<0;
    const brush=(path:Knot[],axis:Point,light=0,thin=false,hue=plum)=>
      wave(m,reflect(path,s),[s*axis[0],axis[1],axis[2]],hue,light,thin);
    // Twin peaks separate over the mint panel. The longer right bank
    // kicks away from the cheek while the other tucks over the ear.
    const tip:Knot[]=wing?
      [[5.02,.47,4.61,1.09,.63],[6.71,-.19,3.89,.73,.43],[7.98,-1.11,2.56,.31,.23],
        [8.02,-2.31,1.73,.13,.09],[7.27,-2.91,1.27,.01]]:
      [[4.42,.21,4.13,.87,.51],[4.89,-.74,3.12,.55,.39],[4.86,-1.46,2.36,.22,.16],[4.61,-1.96,2.13,.01]];
    brush([[.02,3.54,5.06,.11,.08],[.56,5.23,4.94,.59,.42],[1.28,6.45,4.31,.91,.58],
      [2.38,5.23,4.95,1.06,.7],[3.17,2.87,5.56,1.15,.61],[3.88,1.42,5.19,1.03,.54],
      ...tip],[.13,.28,1],wing?.49:.55,false,rose);
    brush([[.03,5.12,3.26,.19],[1.19,7.32,2.46,1.04,.73],[2.81,6.59,2.59,1.29,.79],
      [4.51,4.29,2.79,1.51,.88],[5.43,1.87,2.69,1.17,.69],[6.07,.02,2.47,.82,.48],
      [wing?7.03:6.68,-1.64,1.87,.48,.31],[wing?7.21:6.37,-3.31,.92,.01]],
      [.54,.27,1],.38);
    brush([[1.04,6.03,4.11,.13],[2.24,4.68,5.17,.51,.31],[2.73,2.46,5.89,.4,.22],
      [2.99,1.03,5.9,.26,.14],[3.42,.18,5.56,.15,.096],[3.84,-.36,5.07,.01]],[.41,.03,1],.43,true);
    brush([[4.49,.48,3.11,.19],[4.51,-1.42,2.43,.58,.43],[4.29,-2.72,2.61,.49,.29],
      [3.53,-3.63,3.36,.29,.17],[2.83,-3.84,3.8,.11,.09],[2.49,-3.68,3.86,.01]],[.71,.04,1],.59,true);
    brush([[3.96,4.17,2.34,.18],[5.58,2.08,1.81,1.07,.66],[6.51,-.36,1.43,1.21,.76],
      [6.88,-3.26,1.14,1.11,.67],[6.16,-5.68,.84,.81,.58],[4.85,-6.61,1.29,.59,.32],
      [wing?3.52:2.97,wing?-6.17:-6.84,1.66,.011]],[.89,.19,.94],.52);
    brush([[4.09,4.76,1.43,.13],[5.6,2.32,1.14,.58,.44],[6.64,.01,.26,.62,.39],
      [7.57,-2.06,-.7,.46,.26],[7.31,-4.13,-1.44,.23,.19],[6.72,-4.91,-1.51,.011]],
      [.56,.06,.87],.44,true,rose);
  }
  wave(m,[[-2.31,3.82,4.99,.07],[-3.71,1.17,5.47,.58,.29],[-4.89,-.73,4.26,.5,.34],
    [-6.14,-1.47,3.36,.33,.24],[-6.99,-1.41,2.61,.14,.09],[-7.32,-1.04,2.38,.012]],
    [-.37,.17,1],rose,.44,true);
}

function lengths(m:Sculpt){
  // Keep a dark interior above the shoulder blades. Below that the wave
  // opens into offset hooks, with the cooler underside shown on a turn.
  const base:Knot[]=[[0,1.11,-3.51,2.82,1.35],[0,-3.57,-4.19,4.22,1.78],
    [-.43,-7.21,-6.92,5.63,2.18],[-1.89,-12.63,-9.87,5.88,2.37],
    [-2.34,-17.37,-12.33,4.89,2.17],[-1.13,-22.57,-14.04,3.01,1.38]];
  m.tube([[0,.6,-3.45,1.24,.64],[0,-4.68,-4.31,3.27,1.33],[-.43,-7.21,-6.27,3.65,1.34],...base.slice(3,5),
    [-1.22,-20.39,-13.54,2.87,1.13],[.08,-23.42,-14.47,.014]],
    violet.return,[.21,0,.074],back,5,20);
  // The right pair starts inside the tie. Let the violet lock sweep out
  // across the plum wave and come to a point before it turns under.
  wave(m,[[-2.16,.41,-2.18,.14],[-3.19,-3.38,-2.61,.63,.48],[-5.51,-5.49,-4.44,1.31,.63],
    [-7.05,-7.36,-6.57,1.03,.55],[-8.37,-9.95,-8.68,.48,.29],[-4.11,-17.49,-11.46,.39,.21],
    [-4.42,-19.11,-11.94,.01]],[-.7,.09,.79],violet,.34);
  wave(m,[[-2.31,.35,-1.63,.13],[-3.51,-2.87,-2.04,.76,.53],[-5.42,-4.73,-2.65,.98,.66],
    [-6.28,-7.23,-4.04,.71,.45],[-5.67,-8.34,-5.41,.42,.29],[-4.68,-9.34,-5.61,.012]],
    [-1,.07,-.23],plum,.56);
  wave(m,[[2.73,.71,-2.63,.15],[4.06,-2.73,-3.19,1.39,.71],
    [5.53,-5.22,-4.44,1.63,.92],[5.84,-9.51,-6.82,1.44,.78],[5.24,-13.47,-9.67,1.09,.64],
    [4.11,-17.49,-11.46,.39,.21],[4.42,-19.11,-11.94,.01]],[.7,.09,.79],violet,.34);
  wave(m,[[3.01,.55,-1.82,.1],[4.48,-2.38,-2.23,1.32,.76],[5.96,-4.76,-3.39,1.22,.79],
    [6.1,-6.53,-4.56,.82,.5],[5.67,-8.34,-5.41,.42,.29],[4.68,-9.34,-5.61,.012]],
    [1,.07,-.23],plum,.56);
  // Alternate the plane of each turn. In profile the rear locks open
  // away from the back while the near bank rolls toward the shoulder.
  // The low points differ in height and the tips turn back into the gaps.
  const hooks=[
    [8.07,-6.42,1.18],[5.38,-4.57,-1.02],[8.76,-1.39,1.24],[6.42,2.48,-.87],
    [8.84,2.67,.91],[4.83,1.99,-1.38],[9.92,-1.26,.77],[6.92,-5.05,-1.21]
  ];
  // Gather the roots inside the band on each side. Separate the two broad
  // faces diagonally across the shoulder, then resume the open curls.
  const shoulder:Partial<Record<number,Knot[]>>={
    0:[[.52,1.11,-4.28,1.22,.78],[1.94,-3.87,-5.19,1.94,1]],
    1:[[2.17,1.11,-3.68,1.23,.75],[3.49,-3.83,-4.21,2.07,1.02]],
    5:[[-1.03,1.11,-2.78,.65,.8],[-1.74,-5,-3.07,1.47,.88],[-4.12,-7.45,-4.9,1.6,1.29],
      [-7.8,-13.16,-8.14,2.09,1.4],[-7.97,-18.32,-11.48,2.05,1.28]],
    6:[[-1.09,1.11,-3.36,.65,.8],[-2.92,-4.91,-3.56,1.47,.88],[-5.63,-7.73,-6.74,1.84,1.29],
      [-7.52,-12.39,-11.19,2.08,1.4],[-7.35,-16.94,-14.05,1.88,1.28]],
    7:[[-.52,.34,-3.14,.43,.47],[-2.31,-5.09,-4.89,1.83,1.1],[-3.81,-7.84,-8.4,2.93,1.29]],
  };
  for(const [i,[drop,bow,curl]] of hooks.entries()){
    const a=tau*(i+.27)/8,x=Math.sin(a),z=-Math.cos(a);
    const path=base.map(([cx,y,cz,w,d],j):Knot=>{
      const root=shoulder[i]?.[j];
      if(root)return root;
      const t=j/5,angle=a+.48*Math.sin(5.44*t+.54*i);
      return [cx+w*.87*Math.sin(angle)-2.24*t*t,y+1.49*t*t*Math.cos(i*1.91),
        cz-(d??w)*.83*Math.cos(angle)+bow*.35*t**5,w*.52,(d??w)*.59];
    });
    const [cx,y,cz]=path[5];
    path.push([cx+1.83*curl,y-drop*.36,cz+.48*bow-.52,1.29,.67],
      [cx+2.53*curl,y-drop*.71,cz+.69*bow-.87,.91,.48],
      [cx+1.16*curl,y-drop,cz+.41*bow-1.46,.46,.29],
      [cx-.64*curl,y-drop+.63,cz-.17*bow-1.87,.009]);
    wave(m,path,[x,.03,z],z<-.1?plum:violet,i%3===2?0:.35+.071*(i%4),i%3===1,.57*curl);
  }
  wave(m,[[.94,-1.71,-5.13,.23],[.56,-5.51,-7.74,1.81,.97],[-2.68,-9.42,-10.11,2.03,1.02],
    [-7.46,-12.85,-13.46,1.77,.89],[-10.38,-16.19,-17.43,1.06,.65],
    [-10.46,-19.46,-18.71,.54,.34],[-8.53,-21.46,-17.77,.21,.11],[-6.89,-21.37,-16.39,.01]],back,rose,.369);
  wave(m,[[2.29,-2.61,-5.82,.17],[3.83,-6.9,-8.63,1.49,.71],[3.63,-11.29,-11.79,1.93,.99],
    [.62,-16.78,-15.73,1.89,1.1],[-3.47,-21.03,-18.49,1.52,.94],[-4.17,-25.13,-17.91,1.33,.71],
    [-.69,-29.46,-15.71,1.1,.67],[.22,-32.64,-16.74,.81,.47],[-1.76,-35.12,-19.43,.41,.26],
    [-3.42,-34.71,-21.34,.011]],back,plum,.48,false,-.53);
  wave(m,[[-2.39,-4.19,-4.36,.12],[-4.78,-7.85,-7.57,.76,.42],[-8.34,-10.02,-9.34,.82,.47],
    [-9.79,-12.37,-11.41,.49,.26],[-9.69,-14.39,-12.68,.31,.19],[-8.09,-15.83,-13.57,.01]],
    [-.55,.1,-1],rose,.38,true);
  wave(m,[[3.62,-4.32,-4.09,.11],[5.31,-7.09,-6.19,.98,.63],[6.63,-10.53,-8.88,.86,.52],
    [6.17,-14.4,-10.98,.62,.39],[4.33,-16.93,-12.99,.35,.21],[2.69,-17.26,-13.45,.01]],
    [.68,.1,-1],plum,.46,true);
}

export function hair(head:Sculpt,fasten:Fasten){
  part(head);
  band(head);
  bangs(fasten([-1.28,5.91,3.41],.09,0,'fringe'));
  ribbons(fasten([0,2.2,-1.3],.18,-1,'bob'));
  lengths(fasten([0,1,-5.03],.55,0,'drape'));
}
