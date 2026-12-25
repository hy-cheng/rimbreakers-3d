import { cap, lock, type Fasten } from '../mane';
import { mix, tau, type Knot, type Point } from '../mesh';
import { dye, gold, section, smooth, type Sculpt } from '../sculpt';

const violet={
  base:'#3B2B61', light:'#544080', return:'#221B41', edge:'#140F2C',
  tip:'#7460A2', glint:'#E6ACFF', gloss:.12
};

// The bell flares below the ears then rolls back in. The lower edge turns
// up behind the jaw, leaving a gap for the neck between the pointed ends.
const bell=[
  [-8.26,2.95,2.82],[-7.6,4.84,4.27],[-6.55,5.92,5.36],[-4.71,6.73,6.45],
  [-2.73,6.94,6.85],[-.4,6.46,6.87],[1.65,5.95,6.66],[3.37,5.37,6.02],
  [5.05,4.46,4.99],[6.29,3.3,3.72],[7.16,1.96,2.24],[7.51,.89,1.04],[7.6,.019,.023]
];
function seat(a:number,y:number,lift:number):Point {
  const [,rx,rz]=section(bell,y);
  const top=smooth(4.9,7.6,y);
  return [(.21*top)+(rx+lift)*Math.sin(a),y,-.43+.84*top+(rz+lift)*Math.cos(a)];
}

// Narrow flutes run from the part to the razor cut. Each carries just
// part of one curved lavender reflection, broken at the adjoining seams.
function flute(m:Sculpt,a:number,b:number,end:number,turn:number,blunt=false){
  const mid=(a+b)*.5,span=(b-a)*.5;
  const wave=Math.sin(mid*5.43),rear=Math.cos(mid)<0;
  const place=(h:number,d:number,y:number,push=0):Point=>{
    const bend=smooth(5.9,end,y),tip=smooth(end+3.26,end,y);
    const width=1.069-(blunt?.16:.967)*tip**2;
    const angle=mid+span*width*h+turn*bend*bend+.037*wave*Math.sin(4*bend);
    const swell=smooth(7.6,6.19,y)*smooth(end,end+(blunt?.21:1.73),y);
    const roll=swell*(.132+.32*d-.112*h*h+.061*wave);
    return seat(angle,y,roll+push);
  };
  m.grid(20,blunt?29:44,(u,t)=>{
    const h=Math.sin(tau*u),d=Math.cos(tau*u);
    const cut=end+(blunt?.08*h*h+.127*wave*h:.051*h);
    const y=mix(7.6,cut,1-Math.cos(t*Math.PI*.5));
    const ridge=.5+.5*Math.cos(3.66*h+wave+.63*t);
    const ink=smooth(.53,-.04,d),tip=smooth(blunt?.91:.59,1,t);
    const band=dye(violet.base,violet.light,.22+.36*ridge+.11*wave);
    const turn=dye(band,violet.return,.32*tip+.39*tip*(1-ridge)+.44*ink);
    const edge=smooth(.22,.01,Math.abs(d));
    return {p:place(h,d,y),c:dye(turn,violet.edge,.61*edge+.24*ink),art:[.26+.31*edge,0,.106]};
  },true,true);
  const shine=(lo:number,hi:number,scale:number)=>{
    m.grid(20,2,(u,v)=>{
      const h=mix(lo,hi,u),a=mid+span*h;
      const slit=smooth(.13,.014,Math.abs(u-.21-.084*wave));
      const edge=Math.sin(u*Math.PI)**.34;
      const flash=scale*(.22+.16*Math.sin(a)**2+.23*slit);
      const y=(rear?2.39:2.58)+1.06*Math.sin(a)**2+.23*Math.sin(2*a)+
        .053*wave+(v-.49)*flash*edge+.09*slit;
      return {p:place(h,Math.sqrt(1-h*h),y,.025),c:dye('#AF7DD1',violet.glint,.23+.57*edge),art:[.83,0,.064]};
    });
  };
  shine(-.88,wave>.26?.43:.875,1.16+.39*wave);
  if(wave>.26)shine(.57,.8,.74);
  if(end< -6 && Math.abs(Math.sin(mid))>.47){
    // The lower glint tapers back into the turn, well short of the tip.
    m.grid(2,21,(u,t)=>{
      const h=Math.sign(Math.sin(mid))*(.57+.14*Math.sin(4.3*t)+
        (u-.5)*.134*Math.sin(t*Math.PI));
      const y=mix(-2.13+.49*wave,end+.61,t);
      const light=smooth(0,.77,t)*smooth(1,.84,t);
      return {p:place(h,Math.sqrt(1-h*h),y,.019),c:dye(violet.base,'#DBA6FC',.53*light),art:[.72,0,.062]};
    },false,true);
  }
}

// An open, beveled crescent on the player's left. Two offset circles
// meet at the horns. The back and the glints follow the same temple curve.
function crescent(m:Sculpt){
  const start=.48,dx=.407;
  const radius=Math.hypot(Math.cos(start)-dx,Math.sin(start));
  const inner=Math.atan2(Math.sin(start),Math.cos(start)-dx);
  const point=(t:number,v:number,r:number)=>{
    const a=mix(start,tau-start,t),b=mix(inner,tau-inner,t);
    const x=mix(Math.cos(a),dx+radius*Math.cos(b),v);
    const y=mix(Math.sin(a),radius*Math.sin(b),v);
    return seat(.794+.298*(x-.26*y),1.49+1.435*(y+.26*x),r);
  };
  const bevel=[[0,.41],[0,.57],[.105,.677],[.36,.705],[.85,.703],[1,.629],[1,.42],[.72,.33],[.13,.33]];
  m.grid(bevel.length,54,(_u,t,i)=>{
    const [v,r]=bevel[i];
    const color=i===0||i>=6?'#491F37':i===1||i===5?dye('#76301F',gold,.56):gold;
    return {p:point(.001+.998*t,v,r),c:color,art:[.86,0,.21]};
  },true,true);
  for(const [a,b,w] of [[.351,.403,.13],[.415,.454,.07]]){
    m.grid(9,2,(u,v)=>{
      const t=mix(a,b,u),span=Math.sin(u*Math.PI)**.55;
      return {p:point(t,.46+(v-.5)*(.46+w)*span,.73),c:'#FFFAEA',art:[1,0,0]};
    });
  }
}

export function hair(head:Sculpt,fasten:Fasten){
  const bangs=fasten([-1.28,5.91,3.41],.09,0,'fringe');
  const bob=fasten([0,2.2,-1.3],.18,0,'bob');
  cap(head,false,violet.return);
  // Back the narrow splits above the brow. The lining moves with the
  // fringe and rises into the open part on the crescent side.
  bangs.grid(36,12,(u,t)=>{
    const a=mix(-.95,.41,u);
    const y=mix(.23+.72*smooth(-.53,-.84,a)+1.84*smooth(.16,.41,a),4.22,t);
    return {p:seat(a,y,-.39),c:dye(violet.return,violet.base,.26*t),art:[.47,0,.07]};
  });
  // Wide, blunt centre and short broken outer fringe. A raised, swept
  // temple on the pin side exposes that ear even on a deep turn.
  for(const [a,b,y,drift] of [
    [-.737,-.525,-.55,.016],[-.525,-.351,-.72,-.02],[-.351,-.196,-.89,-.046],
    [-.196,.002,-1.085,-.013],[.002,.197,-1.034,-.022],[.197,.367,-.64,-.058]
  ])flute(bangs,a,b,y,drift,true);
  flute(head,.332,.723,-.92,.19);
  flute(head,.717,1.182,-1.51,.304);
  flute(head,1.138,1.556,-1.38,.14);
  crescent(head);

  // Deep violet return behind the ear. Roll the rear points in towards
  // the nape, with longer blades either side of the central V.
  bob.grid(66,29,(u,t)=>{
    const a=mix(1.31+.14*smooth(.05,.22,t),5.21,u);
    const hem=-7.28+.38*smooth(-.54,-.95,Math.cos(a))+.072*Math.cos(7*a);
    const y=mix(hem,6.46,t);
    return {p:seat(a,y,-.32),c:dye(violet.edge,violet.return,.78*t+.14),art:[.33,0,.084]};
  });
  const cuts=[1.42,1.78,2.15,2.52,2.894,3.378,3.761,4.131,4.533,4.919,5.245,5.576];
  const ends=[-7.49,-8.07,-7.45,-7.41,-7.04,-7.53,-7.93,-7.56,-7.86,-7.62,-8.03];
  for(let i=0;i<ends.length;i++){
    const a=cuts[i],b=cuts[i+1];
    flute(bob,a,b,ends[i],a>4.72?-.074:.23*Math.sin(a)+.053*Math.cos(i*3.84));
  }
  const wisp=(m:Sculpt,path:Knot[],axis:Point,light=0)=>
    lock(m,path,violet,{axis,thin:true,light:light?[light,.134,.025]:undefined});
  wisp(head,[[.18,7.45,.56,.127,.06],[-1.12,7.82,.29,.096,.071],
    [-3.42,6.83,1.26,.072,.052],[-5.09,4.62,1.83,.015]],[-.33,.88,.23]);
  wisp(bangs,[[4.27,1.92,4.17,.22,.21],[4.57,.17,3.71,.57,.34],[4.39,-1.69,2.76,.4,.29],
    [3.99,-3.38,2.86,.29,.18],[3.17,-4.77,3.39,.156,.105],[2.01,-5.34,4.04,.012]],[.65,.16,1]);
  for(const s of [-1,1]){
    wisp(bob,[[4.85*s,3.54,1.49,.12],[6.29*s,.61,1.29,.53,.38],[7.51*s,-2.74,.96,.53,.36],
      [7.41*s,-5.26,.96,.42,.22],[6.37*s,-6.91,1.57,.25,.13],[4.83*s,-7.75,1.67,.014]],
      [.68*s,.24,1],.683);
    wisp(bob,[[5.14*s,3.38,-1.39,.08],[6.98*s,.09,-1.23,.091,.065],
      [8.12*s,-3.47,-1.08,.1,.057],[7.69*s,-5.06,-.44,.073,.042],
      [6.37*s,-6.15,.11,.009]],[.65*s,.1,.81]);
    wisp(bob,[[4.74*s,-.06,-2.92,.54,.48],[5.7*s,-3.93,-2.04,1.17,.83],
      [4.98*s,-6.03,-.46,1.02,.71],[3.52*s,-7.1,.53,.72,.36],[2.07*s,-7.24,.59,.016]],
      [.29*s,.05,1]);
  }
}
