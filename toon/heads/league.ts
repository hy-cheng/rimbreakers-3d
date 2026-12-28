import {cap,lock,reflect,type Fasten} from './mane';
import {Sculpt,dye,line,smooth} from './sculpt';
import {tau,type Knot,type Point} from './mesh';

type Ink=Parameters<typeof lock>[2];
type Player='soraia'|'camille'|'mina';
const shade:Record<Player,Ink>={
  mina:{base:'#F5D8C9',light:'#FFECDE',return:'#D6A38C',edge:'#83544F',tip:'#FFF5E8',glint:'#FFFFFF',gloss:.12},
  camille:{base:'#C9C5EA',light:'#E5E4FF',return:'#9186B8',edge:'#574F81',tip:'#E1DAFF',glint:'#FFFFFF',gloss:.18},
  soraia:{base:'#204EC7',light:'#3E7BF2',return:'#14276A',edge:'#0B1245',tip:'#5696FF',glint:'#CDF1FF',gloss:.22}
};
const back:Point=[0,0,-1],sides=[-1,1] as const;
function sweep(m:Sculpt,h:Ink,path:Knot[],axis:Point,lit=0,thin=false,part=.43){
  lock(m,path,h,{axis,thin,part,edge:.81,light:lit?[lit,.094,.022]:undefined,gleam:[.89,-.775,.796]});
}
function blade(m:Sculpt,h:Ink,path:Knot[],side:number,light=0,axis:Point=[.53,.08,1],thin=false){
  sweep(m,h,reflect(path,side),[axis[0]*side,axis[1],axis[2]],light,thin);
}

// A shaded scalp under the separately fastened locks. Its painted strokes
// sweep to the part, braid or tie. No spokes converge on the hairline.
function crown(m:Sculpt,h:Ink) {
  cap(m,false,h.return);
  const pony=h===shade.soraia,bob=h===shade.mina;
  m.grid(164,56,(u,t)=>{
    const a=tau*u,x=Math.sin(a),c=Math.cos(a);
    const start=pony?.21+1.33*c+.27*x:
      c>0?-1.17+3.2*c:-1.17+(bob?2.58:3.54)*c;
    const v=Math.asin(start/7.33);
    const b=v+(1.57-v)*t,r=Math.cos(b),s=Math.sin(b);
    const flow=a+(pony?1.12*x*(1-r):-.29*c*(1-r)+.075*Math.sin(4.4*t+a));
    const part=.5+.5*Math.cos(flow*(bob?8:7)+1.08*Math.cos(4*flow)+1.1);
    const edge=.076*(part-.5)*r;
    const under=smooth(0,.21,t);
    const base=dye(h.return,h.base,.57*under+.27*part);
    const tint=dye(base,h.light,.59*smooth(.25,.84,s)*(.6+.4*part));
    return {p:[(5.49+edge)*x*r,7.36*s,-.54+(6.58+edge)*r*c],c:tint,art:[.26,0,.111]};
  },true);
}


// Slim white cloth strip over the ears. Thin folded edges pick up the
// reflected blue instead of a uniform outline around the whole head.
function ribbon(m:Sculpt){
  m.grid(132,22,(u,t)=>{
    const a=tau*u,c=Math.cos(a),x=Math.sin(a);
    const y=1.44+(t-.5)*(2.116+.301*c)+1.32*(c-1)+x*(.62+.26*c);
    const edge=Math.min(t,1-t);
    const r=Math.sqrt(Math.max(.22,1-(y/8.29)**2));
    // Follow the brow under the sweep. Turn the bottom edge in under
    // the hairline so there is no daylight through the far temple.
    const brow=smooth(.32,.88,c)*smooth(.96,.02,t);
    const out=.09*smooth(0,.06,edge)-.69*smooth(.042,0,edge)
      -brow*(.73+.62*smooth(.084,0,t));
    const body=dye('#F1F1FF','#8687BA',.29*(1-c)+.31*smooth(.23,.05,t));
    return {p:[(5.84*r+out)*x,y,-.59+(6.98*r+out)*c],
      c:edge<.054?'#827DA9':body,art:[.64,0,.054]};
  },true);
}
// Plumes share a fitted core. The visible tails leave the nape at different
// depths and terminate independently so they remain legible on a turn.
// Bend, then point, in order around Camille's plait. The shorter wings
// clear the longer central locks. Keep the top layer outside the lining
// through the curl so the underside does not poke through the back.
const camilleEnds:Point[]=[
  [-.37,2.85,-35.88],[3.35,6.58,-33.13],[5.86,8.19,-29.12],
  [8.25,8.56,-26.03],[6.93,7.35,-27.94],[3.81,5.58,-30.73],
  [1.11,2.63,-31.87],[-1.72,.32,-30.15],[-4.02,-2.31,-31.46],
  [-5.89,-4.98,-28.31],[-7.68,-7.14,-25.97],[-7.27,-6.73,-29.26],
  [-5.44,-3.83,-32.79],[-3.18,-.88,-34.15]
];
function fall(part:Sculpt,h:Ink,pony:boolean){
  const spine:Knot[]=pony?
    [[.56,6.78,-5.38,1.67],[1.11,7.53,-8.76,3.02,2.51],[2.64,3.11,-10.52,4.15,3.59],
     [3.51,-5.17,-11.91,4.07,2.94],[2.04,-12.13,-13.55,3.61,2.7],[.91,-17.97,-14.45,2.46,1.86],[2.8,-22.1,-16.41,.04]]:
    [[0,2.84,-4.01,3.45,2],[0,-1.02,-4.02,4.55,1.65],[0,-6.68,-6.45,6.16,2.33],
     [-.17,-13.9,-9.26,6.8,2.87],[.35,-20.87,-11.97,5.86,2.86],[.16,-25.73,-13.51,3.99,1.86],[-.51,-29.21,-14.51,.01]];
  part.tube(spine.map(([x,y,z,r,d]):Knot=>[x,y,z,r*.89,(d??r)*.96]),h.return,[.24,0,.1],back,5,22);
  const n=pony?11:14;
  for(let j=0;j<n;j++){
    const phi=(j+.17)*tau/n,s=Math.sin(phi),c=Math.cos(phi);
    const path=spine.map(([x,y,z,w,d],k):Knot=>{
      const t=k/(spine.length-1),a=phi+.32*Math.sin(t*5.6+j*.87);
      return [x+w*.74*Math.sin(a)+t**2*(4.03*s+2.04*Math.cos(j*2))+t*t*Math.sin(5.34*t+j)*1.71,
        y+t**3*4.35*Math.sin(j*4.4),z-(d??w)*.79*Math.cos(a)+t**3*c*2,
        Math.max(.014,w*(pony?.47:.36)),Math.max(.011,(d??w)*.54)];
    });
    if(!pony){
      const [bend,x,y]=camilleEnds[j];
      const depth=-13.37-1.83*c;
      path[4][0]+=.26*(bend-path[4][0]);
      path[4][1]=Math.max(path[4][1],y*.8+2.63);
      path[5]=[bend,y*.8,depth,1.54,1.05];
      path[6]=[x,y,depth-1.48,.014,.011];
    }
    sweep(part,h,path,[s,0,-c],j%3===1?.306:0,j%3===0);
  }
}



// The part sits slightly left of centre. The lime barrette gathers the
// shorter side above the ear and the opposite fringe falls out of the bob.
function mina(m:Sculpt,bangs:Sculpt,fasten:Fasten){
  const h=shade.mina,bob=fasten([0,2.2,-1.3],.18,0,'bob');
  const reverse:Point=[0,.25,-1];
  for(let i=0;i<12;i++){
    const a=1.71+(tau-3.42)*i/11,s=Math.sin(a),c=Math.cos(a);
    const y=-4.81-.91*Math.sin(i*2.31)-1.08*Math.abs(s),lean=.71+1.67*Math.sin(i*2.61);
    const arc=(r:number,y:number,w:number,d:number,k=0):Knot=>[s*r+c*k,y,c*r-.6-s*k,w,d];
    sweep(bob,h,[arc(.56,7.32,.17,.21),arc(3.79,5.84,1.34,.67,.56),arc(5.73,3.46,1.54,.83,.31),
      arc(6.54,.18,1.41,.78,-.13),arc(6.85,y+2.1,1.24,.63,.19),
      arc(6.61,y+1.1,.71,.36,.35*lean),arc(6.36,y+.21,.24,.15,.72*lean),arc(5.75,y-.14,.012,.008,lean)],
      [s,.27,c],i%3===2?0:.42+.03*Math.cos(a*2.36),i%3===0);
  }
  for(const side of sides){
    blade(m,h,[[.06,7.21,.09,.21,.18],[2.84,6.27,-.79,1.11,.59],
      [4.6,4.07,-2.43,1.52,.78],[5.51,.63,-2.88,1.26,.86],
      [5.81,-2.21,-3.46,.99,.69],[6.35,-4.13,-3.41,.024]],side,.43,[.41,.74,-.49]);
    blade(bob,h,[[3.46,4.67,1.34,.36,.27],[5.64,2.32,.12,1.28,.68],[6.15,.56,-1.26,1.32,.83],
      [6.72,-2.76,-2.16,1.19,.59],[6.12,-4.85,-1.85,.71,.43],[5.57,-5.64,-1.56,.27,.155],[4.82,-6.43,-1.43,.009]],side,.285,[.84,.16,.58]);
    blade(bob,h,[[4.23,3.7,.91,.31,.27],[5.56,1.85,-.16,.66,.57],[6.35,-.14,-1.12,.63,.51],
      [7.43,-1.68,-1.72,.49,.34],[7.72,-3.47,-2.44,.17,.16],[7.05,-4.02,-2.64,.008]],side,.36,[.46,.03,1],true);
    blade(bob,h,[[4.81,2.7,-2.02,.21,.14],[6.36,1.37,-2.31,.5,.28],[7.61,-.45,-2.83,.39,.23],
      [8.18,-1.08,-3.26,.14,.13],[8.72,-1.15,-3.43,.01]],side,0,[.47,.05,-1],true);
  }
  sweep(m,h,[[-.47,7.09,1.26,.23,.15],[.24,7.23,-1.12,1.37,.49],[.65,5.81,-4.41,1.77,.51],
    [.51,3.28,-6.31,1.26,.63],[-.32,.42,-7.16,.93,.43],[-.05,-1.98,-7.54,.53,.26],[.11,-3.76,-7.11,.01]],reverse,.48);

  // Cut an irregular edge into the bangs. Broad planes carry the main
  // light. Fine tips break across the brow independently of the bob.
  const brush=(path:Knot[],light=.42,thin=false)=>sweep(bangs,h,path,[0,.62,1],light,thin);
  brush([[-.24,7.18,1.41,.21,.11],[-.06,6.32,3.83,1.41,.63],
    [.47,4.02,5.29,1.53,.64],[.84,1.45,6.02,1.36,.43],[1.11,.09,5.94,.86,.25],
    [1.57,-.52,5.82,.34,.11],[2.01,-.68,5.63,.019]]);
  brush([[-.14,7.18,1.51,.14,.16],[-1.02,6.24,3.82,1.05,.5],[-1.56,3.91,5.22,1.34,.59],
    [-1.82,1.23,5.72,1.16,.49],[-1.71,-.02,5.73,.77,.32],[-1.41,-.54,5.8,.19,.11],[-1.21,-.62,5.82,.01]],.47);
  brush([[.72,6.96,1.46,.27,.18],[1.76,5.38,4.11,1.13,.6],[2.73,2.36,5.02,1.17,.55],
    [2.68,.38,5.52,.85,.28],[2.39,-.64,5.59,.09,.05],[2.18,-.85,5.52,.01]],.31);
  brush([[-.2,7.22,1.14,.21,.11],[-.46,5.35,4.65,.65,.43],[-.55,2.53,5.97,.84,.41],
    [-.59,.83,6.19,.65,.31],[-.41,-.1,6.06,.42,.16],[.22,-.71,5.96,.019]],.52);
  brush([[-1.18,6.74,1.43,.18,.13],[-2.28,5.14,3.69,.98,.54],[-2.98,2.01,4.93,.86,.57],
    [-2.81,.37,5.37,.76,.31],[-2.47,-.3,5.33,.11,.12],[-2.47,-.67,5.33,.011]],.39);
  for(const s of sides){
    const long=s>0;
    blade(bangs,h,[[.08,7.35,.88,.18,.11],[2.56,6.34,2.13,1.28,.57],
      [4.11,4.11,2.92,1.38,.69],[4.64,.97,3.53,1.13,.61],[4.57,-1.41,3.04,.75,.51],
      [4.25,-3.41,2.81,.77,.42],[4.11,-5.53,2.92,.64,.33],
      [3.64,long?-6.96:-6.21,3.11,.41,.22],[long?2.49:2.83,long?-8.16:-7.34,2.96,.011]],s,.34,[.65,.4,1]);
    blade(bangs,h,[[3.61,4.41,2.78,.17,.085],[4.36,1.15,3.85,.55,.4],[4.46,-1.62,3.47,.42,.23],
      [3.91,-3.62,3.54,.26,.18],[2.85,-5.11,3.51,.011]],s,.31,[.63,0,1],true);
    blade(m,h,[[1.21,6.79,-.21,.16,.21],[3.9,5.22,1.39,1.48,.82],[5.16,2.38,1.81,1.19,.68],
      [5.51,.39,1.37,1.04,.71],[5.57,-.94,-.22,.53,.33],[5.11,-1.52,-1.52,.01]],s,.45,[.45,.53,1]);
  }
  // A beveled green triangular pin. Both rings follow the temple slope.
  const clip:Knot[]=[[-4.15,.12,4.26,.207],[-5.71,2.51,3.13,.207],
    [-3.88,1.98,4.47,.207],[-4.15,.12,4.26,.207]];
  for(let i=0;i<3;i++){
    const section=clip.slice(i,i+2);
    bangs.tube(section,'#45572A',line,[-.4,.04,1],1,10);
    bangs.tube(section.map(([x,y,z])=>[x-.091,y+.017,z+.122,.144]),'#C2F05B',line,[-.4,.04,1],1,10);
  }
}


function camille(m:Sculpt,bangs:Sculpt,fasten:Fasten){
  const h=shade.camille;
  const light={...h,base:'#DAD5F7',light:'#F0EBFF'};
  const depth={...h,base:'#A6A0D5',light:'#CFCAF0',return:'#7775A6'};
  const long=fasten([0,1,-5.03],.55,0,'fall');
  fall(long,h,false);
  for(const s of sides){
    // Overlap narrow ends at the nape, leaving the ear and outer lash open.
    blade(m,h,[[1.11,6.85,.91,.39,.18],[2.28,6.62,-1.92,1.48,.53],
      [3.99,4.61,-4.03,1.46,.61],[4.06,1.73,-4.97,1.32,.49],
      [3.28,-1.81,-5.96,.92,.51],[2.25,-4.52,-5.98,.011]],s,.44,[.17,1,-.37]);
    blade(m,light,[[.71,7.26,.11,.28,.18],[1.36,6.67,-2.74,1.02,.63],
      [2.06,4.71,-5.14,1.46,.61],[2.38,1.84,-6.51,1.31,.44],
      [1.67,-2.09,-6.61,.73,.32],[.47,-4.35,-6.31,.01]],s,.39,[.15,.94,-.44]);
    blade(m,h,[[1.51,6.74,1.92,.36,.18],[3.36,5.84,1.04,1.49,.67],
      [4.67,3.11,-1.12,1.51,.75],[5.31,.41,-2.24,1.22,.61],
      [5.08,-2.43,-3.73,1.42,.87],[5.22,-4.97,-4.08,.89,.57],[5.31,-6.22,-4.01,.43,.25],[5.66,-7.38,-3.71,.012]],s,.46,[.71,.73,.13]);

    // The braid tucks behind this strand. The loose edge tapers over
    // the shoulder so the high rear edge has a continuous silhouette.
    blade(m,light,[[3.68,3.44,-2.41,.18,.12],[4.62,1.14,-3.74,1.21,.73],
      [5.18,-1.97,-4.08,1.39,.82],[5.52,-4.13,-4.44,1.21,.64],
      [5.79,-6.31,-4.67,.77,.48],[5.91,-7.97,-4.81,.27,.16],[5.43,-8.92,-4.86,.012]],s,.23,[.84,.23,-.51]);
    blade(long,depth,[[4.04,1.86,-2.71,.3,.18],[4.77,-.61,-3.53,1.23,.61],
      [4.82,-5.28,-4.66,1.49,.87],[4.01,-12.6,-6.91,1.64,.93],
      [5.38,-20.14,-9.46,1.71,.88],[6.9,-27.15,-12.46,.83,.51],
      [6.46,-30.57,-13.31,.019]],s,.32,[.86,.06,.52]);
    blade(long,light,[[3.73,-.73,-2.42,.17,.13],[4.68,-4.93,-4.74,.97,.69],
      [5.62,-9.44,-5.97,1.22,.65],[6.83,-16.03,-9.24,1.09,.51],
      [7.18,-22.83,-11.71,.49,.31],[8.77,-27.19,-12.3,.01]],s,.34,[.62,.39,.84]);
    // Three interleaved strands change sides in depth on alternate lobes.
    // A single profile always reveals one overpass and an underpass.
    for(let k=0;k<3;k++){
      const path:Knot[]=[];
      for(let i=0;i<=26;i++){
        const u=i/26,a=1.22+u*1.927,phase=14.42*u+k*tau/3;
        const swell=Math.sin(u*Math.PI)**.58;
        const weave=.68*swell*Math.sin(phase);
        const z=.378*Math.sin(phase*2+.63)*swell;
        path.push([(5.59+z)*Math.sin(a),2.46-3.56*u-.57*Math.sin(u*Math.PI)+weave,
          -.51+(6.78+z)*Math.cos(a),.161+.46*swell,.17+.361*swell]);
      }
      blade(m,k===1?light:h,path,s,k?0:.34,[1,.088,.04],true);
    }

    // Cheek locks bow out below the ear. Keep the widest part below the
    // lash in profile, catching a little of the nose-side reflected light.
    blade(bangs,h,[[1.41,6.88,2.06,.17,.09],[3.65,4.31,3.77,1.17,.69],
      [4.55,.73,3.32,.99,.53],[4.51,-1.79,2.48,.65,.47],[4.52,-4.24,2.56,.86,.55],
      [4.98,-7.28,3.21,.77,.43],[4.67,-9.4,3.03,.47,.29],[3.81,-10.24,2.33,.013]],s,.386,[.75,.51,1]);
    blade(bangs,light,[[4.14,3.28,3.27,.21,.12],[4.97,.01,3.11,.51,.29],
      [4.62,-3.27,2.79,.37,.23],[4.12,-4.14,3.23,.19,.12],[3.47,-4.83,3.74,.005]],s,0,[.45,0,1],true);
  }
  sweep(m,light,[[-1.34,-.31,-7.52,.22,.21],[-.68,-1.51,-7.61,.77,.48],[.14,-1.18,-7.81,.78,.49],
    [.68,-.73,-7.61,.54,.37],[1.49,-.63,-7.23,.026]],back,.53);
  // Two broad blades divide over the forehead. The longer one turns
  // in front of the brow. Silver grips hold the other temple.
  const sweepFringe=(path:Knot[],c:Ink,light:number)=>sweep(bangs,c,path,[-.14,.52,1],light);
  sweepFringe([[.6,7.15,.83,.21,.12],[.5,6.28,3.7,1.17,.63],
    [.11,3.62,5.72,1.28,.63],[-.28,1.47,6.13,1.03,.51],
    [-.68,-.13,5.94,.73,.38],[-1.52,-1.15,5.63,.32,.21],[-2.52,-1.37,5.12,.012]],light,.435);

  sweepFringe([[.47,7.41,.42,.13,.11],[-.76,6.84,2.04,1.06,.71],
    [-1.83,5.01,4.57,1.35,.67],[-2.81,2.34,5.13,1.18,.58],[-3.47,.41,4.85,.77,.39],
    [-3.71,-.79,4.24,.21,.14],[-4.12,-1.13,3.71,.012]],h,.38);
  sweepFringe([[1.04,6.94,1.11,.28,.13],[1.98,5.44,4.12,1.07,.51],
    [2.71,3.44,5.31,1.02,.57],[3.89,1.26,4.71,.84,.45],
    [4.96,.07,3.27,.43,.25],[5.07,-.86,2.56,.04,.02],[5.05,-1.12,2.37,.009]],h,.45);
  sweepFringe([[.36,7.28,1.03,.17,.11],[-.27,5.42,4.73,.37,.25],[-.84,3.63,6.03,.46,.24],
    [-1.67,1.85,6.16,.34,.23],[-2.96,-.61,5.16,.013]],h,.39);
  for(const y of [1.27,1.98]){
    const bar:Knot[]=[[3.31,y,5.72,.17],[4.46,y+.37,4.97,.168],[5.43,y+.62,3.98,.151]];
    bangs.tube(bar,'#524979',line);
    bangs.tube(bar.map(([x,y,z])=>[x+.089,y+.046,z+.082,.103]),'#F8F5FF',line);
  }
}


function soraia(m:Sculpt,bangs:Sculpt,fasten:Fasten){
  const h=shade.soraia;
  ribbon(m);
  const cool={...h,base:'#163896',light:'#2557BC',return:'#0B225A',edge:'#071541'};
  // Hair converges on the high tie. The left and right temples are pulled
  // up off the ears, with two short locks returning beneath the band.
  for(const s of sides){
    for(let i=0;i<5;i++){
      const phase=.09+i*.62,x=Math.sin(phase),c=Math.cos(phase);
      const start=1.02+1.65*c+.64*x*s;
      const path:Knot[]=Array.from({length:8},(_,j)=>{
        const u=j/7,t=u*1.31+Math.asin(start/7.46);
        const angle=phase+.49*u;
        const w=Math.cos(t);
        const a=.71+.68*Math.sin(Math.PI*u);
        return [5.57*Math.sin(angle)*w,7.34*Math.sin(t),-.56+6.63*Math.cos(angle)*w,
          j===7?.08:a,j===7?.06:.28+.21*Math.sin(t*1.6)];
      });
      blade(m,i%3===0?cool:h,path,s,i%2?.4:0,[x,.27,c]);
    }
    // Tuck a soft temple lock beneath the band and behind the longer fringe.
    blade(m,cool,[[1.31,6.93,.29,.16,.11],[3.72,5.18,1.57,1.27,.72],
      [4.96,3.44,2.11,1.48,.87],[5.14,2.08,2.07,1.317,.54],
      [5.18,.77,1.92,.78,.34],[4.87,.19,2.01,.014]],s,.21,[.81,.41,.53]);
    blade(m,cool,[[1.47,-.41,-6.08,.31,.16],[2.83,-2.43,-5.49,1.88,.98],
      [2.81,-3.56,-4.85,1.87,.96],[2.87,-4.73,-4.11,1.38,.67],
      [3.04,-5.53,-3.29,.62,.31],[3.46,-5.97,-2.88,.011]],s,.43,[.53,.11,-.83]);
    blade(m,cool,[[3.36,2.03,-1.84,.32],[4.46,.11,-3.11,1.04,.67],
      [4.65,-2.41,-2.74,1.09,.62],[4.03,-4.89,-2.09,.81,.39],
      [4.15,-5.95,-1.56,.32,.19],[4.73,-6.31,-1.34,.012]],s,.49,[.77,0,-.56]);
    blade(m,h,[[4.09,1.2,-2.44,.18],[5.02,-.52,-2.35,.59,.48],
      [4.88,-3.04,-2.03,.54,.38],[4.37,-4.96,-1.29,.21,.15],[3.79,-5.6,-.69,.015]],s,.56,[.83,0,.47]);
  }
  // The broad signed swoop crosses the band diagonally. Keep the lashes
  // visible in profile by letting the face-framing pieces turn away early.
  const blue=(path:Knot[],lit:number,axis:Point=[.15,.42,1],thin=false)=>
    sweep(bangs,h,path,axis,lit,thin);
  blue([[-1.31,6.15,2.78,.49,.23],[-.85,6.97,4.73,1.03,.68],[1.06,5.45,6.22,1.54,.84],
    [3.43,3.26,5.55,1.59,.86],[4.93,1.37,3.86,1.13,.61],[5.41,.51,2.49,.54,.29],
    [5.55,.37,1.86,.22,.13],[5.67,.19,1.53,.011]],.34);
  blue([[-1.22,6.44,3.81,.31,.12],[-.61,5.33,5.92,.58,.36],[.88,3.37,6.77,.64,.39],
    [2.57,1.91,6.28,.39,.2],[3.59,.41,5.13,.22,.13],[3.78,-.71,4.57,.01]],.31,[0,.07,1]);
  blue([[-.94,6.64,3.94,.28,.21],[-.34,5.04,6.43,.32,.145],[.81,3.21,6.95,.21,.13],
    [2.46,1.74,6.13,.11,.08],[3.25,.29,5.24,.01]],.41,[0,0,1],true);

  blue([[-1.19,6.43,3.64,.37,.22],[-2.95,5.78,4.44,1.2,.57],
    [-4.66,3.13,4.23,1.4,.81],[-5.49,.22,3.24,1.17,.61],
    [-5.32,-2.34,2.82,1.18,.51],[-4.21,-3.61,3.05,.74,.34],[-2.93,-4.05,3.51,.018]],.417,[-.72,.14,1]);
  blue([[-2.07,6.23,3.31,.17,.14],[-4.11,4.39,4.15,.89,.57],
    [-5.92,1.26,3.31,.84,.46],[-6.46,-.68,2.68,.56,.34],
    [-6.02,-2.03,2.58,.38,.22],[-5.03,-3.17,2.84,.01]],.39,[-.63,.18,1]);
  blue([[2.09,4.95,4.13,.29,.14],[4.09,2.47,4.43,1.16,.55],[5.08,-.02,3.31,1.07,.57],
    [4.88,-2.41,2.83,.91,.53],[4.46,-3.33,2.91,.52,.31],[3.28,-3.98,3.58,.01]],.401,[.87,.31,1]);
  blue([[3.89,3.24,3.13,.29,.12],[5.5,1.23,2.53,.77,.56],
    [5.68,-1.14,2.2,.78,.44],[5.09,-2.78,2.23,.51,.31],
    [4.04,-3.33,2.86,.22,.14],[3.16,-3.78,3.57,.01]],.32,[.58,0,1],true);
  m.oval([.56,6.33,-5.49],[2.26,1.89,1.91],'#ACCCFF',[.38,0,.094]);
  const pony=fasten([.56,6.33,-5.49],.52,0,'pony');
  fall(pony,h,true);
  sweep(pony,h,[[.28,6.98,-5.49,.226,.13],[2.91,9.2,-7.91,1.03,.65],
    [5.12,7.45,-10.15,1.42,.79],[6.85,3.68,-11.28,1.29,.62],
    [7.41,-1.81,-12.38,1.09,.71],[7.53,-8.81,-13.6,.62,.45],
    [8.64,-12.28,-14.65,.21,.14],[8.84,-14.36,-14.37,.01]],[.33,.83,-.53],.28);
  sweep(pony,h,[[-.18,7.44,-5.31,.16,.11],[-1.31,8.84,-7.99,.51,.28],
    [-1.24,7.49,-10.73,.62,.39],[-.79,2.59,-13.69,.58,.31],
    [-1.99,-2.28,-14.66,.37,.21],[-1.48,-7.41,-14.27,.01]],[-.45,.76,-.73],.38,true);
}

export function leagueHair(id:Player,m:Sculpt,fasten:Fasten){
  const bangs=fasten([0,4.51,4.13],.09,0,'fringe');
  crown(m,shade[id]);
  ({mina,camille,soraia})[id](m,bangs,fasten);
}
