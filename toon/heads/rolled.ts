import { mix, tau, type Point } from './mesh';
import { Sculpt, dye, smooth, type Tint } from './sculpt';
import { chestnut, coffee, lock, reflect, type Finish } from './mane';

const shadow='#24151E',ink='#22141F',cola='#48242B';
const orange='#F56D2F';
const silk:Point=[.31,0,.19],crease:Point=[.47,0,.025];
const cocoa={...coffee,base:'#4F292B',light:'#743C3D',glint:'#C07566',gloss:.16,tip:'#CF4C24'};
const burnt={...chestnut,base:'#69332E',light:'#984635',glint:'#E6956B',gloss:.13,tip:orange};

export function rolls(bunch:Sculpt,side:number) {
  lower(bunch,side);
  top(bunch,side);
  loose(bunch,side);
}

// The broad low puff is one swept volume. Ten overlapping sections turn
// around a common pole. Each plane has a dark seam and one forked copper
// return, so the marks keep following the curl as it turns past the ear.
function lower(bunch:Sculpt,side:number) {
  const count=10;
  const spin=side<0?.217:-.14;
  const skin=(i:number,u:number,t:number,out=0):Point=>{
    const phi=(t-.5)*Math.PI, h=Math.cos(phi),y=Math.sin(phi);
    const f=(i+u)*tau/count;
    const lean=.5+.17*Math.cos(4*f);
    const angle=f+spin+1.29*(t-.53)+lean*Math.tanh((t-.38)*4.26)+.21*Math.sin(2*f+3*t+spin);
    const width=1+.025*Math.cos(3*f)+.034*Math.sin(5*f+side);
    const seam=Math.sin(Math.PI*u);
    const r=h*(width+.069*seam**.82+.009*Math.sin(4*Math.PI*u))+out;
    const dx=r*Math.sin(angle),dz=r*Math.cos(angle);
    return [side*(7.52+4.39*dx-.51*y+.23*h*Math.cos(angle)),
      -3.41+3.91*y+.34*dx+.31*dz+.116*side,
      -4.58+4.32*dz+.48*y+.13*side];
  };
  for(let i=0;i<count;i++){
    const offset=Math.sin(i*4.31+side*.69);
    const height=[.39,.529,.287,.494,.168,.393,.281,.43,.203,.476][i];
    const fork=[.146,.084,.17,.124,.06,.206,.201,.168,.236,.114][i];
    // Keep the copper stripe connected where the low roll meets
    // the far hook. The front gets a broader chestnut return.
    const depth=(u:number)=>{
      const back=smooth(.16,-.66,Math.cos((i+u)*tau/count));
      return height*mix(.81,1,back)+mix(.019,.027,back)*offset+
        fork*(1-u)**3-mix(.073,.084,back)*u**.5;
    };
    const returnTop=(u:number)=>.545+.068*offset+.078*(1-u)**1.2;
    const base=(u:number,t:number)=>{
      const groove=smooth(.023,.174,Math.sin(Math.PI*u));
      const light=smooth(.1,.76,t)*(1-smooth(.69,.95,t));
      const c=dye('#3A2027','#653839',.24+.65*light+.09*offset);
      const amount=smooth(depth(u)-.021,depth(u)+.007,t);
      const hot=dye('#9F3F2B','#F07134',.72-.14*offset+.18*Math.sin(t*8));
      const color=dye(hot,c,amount);
      return dye(color,shadow,.39*(1-groove)+.65*smooth(.75,1,t)+.77*smooth(.18,.01,t));
    };
    bunch.grid(16,48,(u,v)=>{
      const t=mix(.00001,.99999,v);
      return {p:skin(i,u,t),c:base(u,t),art:silk};
    },false,side<0);
    const dash=(start:number,end:number,a:number,b:number,w:number,c:Tint)=>{
      bunch.grid(2,21,(u,v)=>{
        const cross=mix(a,b,v)+(u-.5)*w*Math.sin(Math.PI*v);
        return {p:skin(i,cross,mix(start,end,v),.008),c,art:crease};
      },false,side<0);
    };
    dash(.21,.846,.83,.91,.085,'#3B1E27');
    dash(.49,.91,.127,.27,.12,'#6F3935');
    if(height>.23)dash(.115,height*.86+.034+.017*offset,.69,.41,.231,i%3===1?'#DF612A':'#B14A30');
    if(i===0||i===9||i===2) {
      const tip=(i===0?.216:i===9?.346:.301)+.035*side;
      dash(tip,.677,i===9?.69:.26,i===0?.45:.73,i===2?.21:.293,'#723635');
    }
    if(i%3===1)dash(.39,.72,.41,.56,.049,'#8F5044');
    if(i%4!==2) {
      const flick=[0,.28,.43,.92,.53,.24,.47,.35,.42,.19,0];
      bunch.grid(flick.length-1,3,(u,v,k)=>{
        const w=.109+.061*offset;
        const t=returnTop(.13+.73*u)+.045+w*flick[k]*(v-.5);
        const c=dye('#884238','#F89A70',.27+.48*Math.sin(Math.PI*u));
        return {p:skin(i,.13+.73*u,t,.014),c,art:[.49,0,.13]};
      },false,side<0);
    }
  }
  bunch.oval([7.55*side,-3.34+.116*side,-4.79+.13*side],[3.97,3.54,3.73],shadow,crease,40,28);
}

// Wind the upper rolls more tightly, with a tilted axis, a broad outer
// copper stripe and a deep umber cap. The long edge is a spiral, so it
// keeps the same direction from three quarters through the rear view.
function top(bunch:Sculpt,side:number) {
  const skin=(u:number,t:number,out=0):Point=>{
    const a=tau*u;
    const bend=(.099*Math.sin(a-.31)+.035*Math.cos(2*a-.39))*Math.sin(t*Math.PI);
    const phi=(t-.5+bend)*Math.PI;
    const wave=.034*Math.cos(8.2*t*Math.PI)+.024*Math.sin(3*a+t*5.86);
    const r=Math.cos(phi)*(1+wave+out);
    const x=r*Math.sin(a),z=r*Math.cos(a),y=Math.sin(phi);
    return [side*(7.04+2.43*x+.24*y),
      2.06+.14*side+2.63*y-.54*z-.19*x,
      -2.31+2.99*z+.62*y+.14*side];
  };
  const layer=(t:number,u:number):Tint=>{
    const v=t+.029*Math.sin(2.81+u*tau*2)+.058*side*Math.cos(u*tau-.41);
    const warm=dye('#AA4028','#FA7430',.58+.19*Math.sin(t*8+tau*u));
    const dim=dye('#321925','#5E302D',smooth(.03,.18,v));
    const flare=dye(dim,warm,smooth(.162,.194,v));
    const base=dye(cola,'#74403A',smooth(.48,.81,t));
    const seam=1-smooth(.012,.038,Math.abs(v-.354));
    const tone=dye(flare,base,smooth(.5,.528,v));
    return dye(tone,ink,.36*seam+.43*smooth(.88,1,t));
  };
  bunch.grid(88,64,(u,t)=>({p:skin(u,.00001+t*.99998),c:layer(t,u),art:silk}),true,side<0);
  const ribbon=(start:number,end:number,base:number,lift:number,width:number,color:Tint)=>{
    bunch.grid(42,2,(u,v)=>{
      const t=base+u*lift+Math.sin(u*Math.PI)*((v-.5)*width-.037);
      return {p:skin(mix(start,end,u),t,.009),c:color,art:crease};
    },false,side<0);
  };
  ribbon(-.24,.17,.21,.231,.096,'#C4431E');
  ribbon(.29,.72,.31,.193,.068,'#EB6126');
  ribbon(-.14,.31,.363,.153,.029,'#6C302A');
  ribbon(.29,.649,.31,.004,.024,'#713124');
  ribbon(-.31,.22,.54,.27,.042,'#3B2025');
  ribbon(.24,.71,.569,.117,.041,'#3E2328');
  ribbon(-.19,.21,.651,.24,.026,'#9B5D52');
  ribbon(.33,.57,.657,-.21,.031,'#8B513F');
  ribbon(.69,.94,.72,.21,.019,'#AF6351');
  const flare=[0,.57,.26,.66,.89,.21,.72,.49,.55,.23,0];
  for(const q of [-.24,.164,.43,.71]){
    bunch.grid(10,3,(u,v,k)=>{
      const t=.671+.062*u+flare[k]*(v-.5)*.12;
      return {p:skin(q+.174*u,t,.017),c:dye('#9E5E52','#D79A83',.5*Math.sin(Math.PI*u)),art:crease};
    },false,side<0);
  }
}

function loose(bunch:Sculpt,side:number) {
  const sweep=(path:Parameters<typeof lock>[1],finish:Finish={},tint=cocoa)=>{
    const axis=finish.axis??[0,0,1];
    lock(bunch,reflect(path,side),tint,{...finish,axis:[side*axis[0],axis[1],axis[2]]});
  };
  // Joins below the elastic. Keep a warm narrow hook on the outside and
  // dark tapered points at each temple and at the back of the neck.
  sweep([[4.27,.73,-2.97,.38,.37],[5.15,.29,-2.48,1.54,1.09],
    [6.33,-1.06,-1.02,1.56,1.03],[6.69,-3.11,-.39,1.25,.77],
    [6.15,-4.61,-.66,.71,.46],[5.09,-5.17,-1.61,.009]],{fire:.624,light:[.502,.046]});
  sweep([[6.83,.13,-1.23,.18],[7.87,-1.04,-.11,.911,.53],
    [8.44,-2.31,.23,.96,.66],[8.24,-4,.19,.65,.41],
    [7.53,-5.23,-.4,.39,.26],[5.69,-6.09,-1.4,.009]],{fire:.529,light:[.36,.062]},burnt);
  sweep([[6.38,-1.12,-1.41,.13,.09],[5.04,-3.61,-1.65,.87,.64],
    [5.11,-5.08,-2.04,1.01,.73],[5.86,-5.98,-2.96,.73,.48],
    [7.3,-6.74,-3.74,.44,.28],[8.91,-6.47,-4.04,.009]],{fire:.52});
  sweep([[7.97,.83,-2.83,.14],[9.43,.69,-2.83,.67,.57],[10.38,-.31,-2.37,.73,.54],
    [11.13,-1.76,-2.58,.43,.28],[11.15,-2.92,-2.86,.008]],{light:[.44,.057,.021]});
  sweep([[7.39,.05,-3.71,.22],[9.41,1.41,-4.58,.77,.61],[10.77,.9,-4.59,.67,.51],
    [11.69,-.68,-4.88,.29,.16],[11.47,-1.87,-5.09,.011]],{axis:[1,.34,-.23],light:[.372,.047]});
  sweep([[7.08,-.21,-4.59,.13],[9.36,1.32,-4.28,.23],[10.87,1.44,-4.39,.22],
    [11.89,.56,-4.83,.181],[12.06,-1.17,-5.14,.012]],{thin:true,axis:[.51,1,-.17]});
  sweep([[7.32,-.87,-6.04,.17],[8.31,.42,-6.47,.59,.39],[9.88,.49,-6.74,.71,.57],
    [11.08,-.61,-6.86,.53,.41],[11.24,-1.82,-6.99,.21,.13],
    [10.77,-2.89,-7.36,.014]],{axis:[.43,.47,-1],light:[.379,.061]});
  sweep([[8.49,-.61,-6.03,.161,.103],[9.72,.91,-6.27,.31,.26],
    [11.31,1.23,-6.49,.37,.34],[12.34,.37,-6.84,.26,.157],
    [12.57,-.79,-6.34,.127,.067],[12.07,-1.81,-5.81,.012]],{thin:true,axis:[.34,.32,-1]});
  // The returns are asymmetrical. A raised outer loop faces the
  // camera end-on in right profile, so let the right puff itself
  // carry its copper stroke. The opposite hook follows the back seam.
  if(side>0){
    const hook=(t:number,h:number)=>{
      const stripe=.47+(t-.37)*2.63;
      const crest=1-smooth(.055,.325,Math.abs(h-stripe));
      return .09+.56*crest*smooth(.092,.26,t)*smooth(.86,.57,t);
    };
    sweep([[7.24,-4.33,-8.19,.017,.014],[8.28,-4.92,-8.14,.191,.112],[9.6,-4.86,-7.95,.588,.378],
      [10.59,-4.34,-7.33,.56,.45],[10.84,-3.09,-7.33,.41,.26],[10.39,-2.21,-7.52,.01]],
      {fire:hook,axis:[.44,-.13,-1]},{...cocoa,tip:'#E06D39',gloss:.034});
  }
  const dip=side<0?.19:-.28;
  sweep([[10.08,-2.64,-5.01,.16],[11.56,-3.82,-3.84,.64,.46],
    [11.09,-4.85,-2.89,.72,.57],[10.33,-5.74,-2.03,.57,.43],
    [8.88,-6.41+dip,-1.61,.236,.17],[7.41,-6.76+dip,-1.31,.009]],
    {axis:[1,-.39,.17],fire:side<0?.39:.481},burnt);
  sweep([[3.91,.47,-3.97,.26],[4.68,-.73,-5.61,1.15,.98],[4.63,-2.84,-7.49,1.27,1.01],
    [4.87,-4.18,-7.98,.92,.74],[5.88,-5.64,-7.54,.67,.48],[7.71,-6.11,-6.91,.008]],
    {axis:[.09,.16,-1],fire:.76,light:[.419,.068,.046]});
  sweep([[5.76,.29,-5.17,.14],[4.21,-1.49,-6.38,.68,.44],
    [3.2,-3.63,-6.97,.74,.52],[3.13,-5.61,-6.76,.67,.51],
    [3.66,-7.24,-6.21,.48,.31],[4.84,-7.78,-5.56,.011]],{axis:[-.11,0,-1]});
  sweep([[3.83,-2.37,-6.23,.26],[4.17,-4.97,-7.04,.87,.71],
    [5.18,-6.22,-7.08,.83,.68],[6.94,-6.89,-6.47,.71,.59],
    [8.16,-6.69,-5.97,.34,.24],[9.4,-5.79,-5.24,.012]],{axis:[0,-.44,-1],fire:.41},burnt);
}
