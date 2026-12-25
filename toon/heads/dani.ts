import { clamp, mix, type Knot, type Point } from './mesh';
import { cap, chestnut, coffee, lock, reflect, type Fasten, type Finish } from './mane';
import { type Form } from './portrait';
import { Sculpt, dye, line, smooth, type Tint } from './sculpt';
import { rolls } from './rolled';

const orange='#FF6A0A',dark='#24383D',edge='#261820';
const chalk='#FFF0DC';
const weave:Point=[.25,0,.17];
const piping:Point=[.58,0,.22];

export function daniHair(head:Sculpt,anchor:Fasten,form:Form) {
  cap(head,true,'#421F1C');
  visor(head,form);
  gathered(head);
  bangs(anchor([0,2.71,4.83],0,0,'fringe'));
  for(const side of [-1,1]) {
    const bunch=anchor([4.68*side,.83,-3.91],.43,side,'curl');
    rolls(bunch,side);
  }
}

// Sewn crown in front, open at the back. The bill is a second bent solid
// with a deep teal return and narrow ivory welt along its outside edge.
function visor(head:Sculpt,form:Form){
  const shape=(s:number,k:number,push=0):Point=>{
    const r=Math.sqrt(Math.max(0,1-s*s)),a=k*Math.PI*.481;
    const x=s*(5.53+.213*Math.sin(k*Math.PI));
    const y0=1.16+2.39*r**1.49-.151*s,y1=1.96+5.67*r**.94-.23*s;
    const z0=1.11+5.83*r,z1=-1.36+1.46*r;
    return [x+push*s,mix(y0,y1,Math.sin(a))+push*Math.sin(a)*r,
      mix(z1,z0,Math.cos(a))+push*Math.cos(a)*r];
  };
  const arc=(u:number)=>Math.sin(Math.PI*(u-.5));
  // The smoked upper panel folds into a dark sewn edge. All three paint
  // strokes follow its bend right around to the sides of the head.
  const seam=(s:number)=>.263-.056*s*s;
  const crest=(s:number)=>.69-.034*s-.223*s*s-.245*Math.max(0,s)**5;
  const reflection=(s:number)=>smooth(-.833,-.777,s)*(1-smooth(-.426,-.399,s));
  head.grid(92,32,(u,v)=>{
    const s=arc(u),k=mix(seam(s),1,v),t=smooth(0,.54,v);
    const c=dye('#D64008','#681207',.83*t+.3*smooth(.6,1,Math.abs(s)));
    return {p:shape(s,k),c,art:[.61,0,.05]};
  });
  head.grid(92,12,(u,v)=>{
    const s=arc(u);
    const c=dye(orange,'#FFB264',.72*(1-smooth(-.62,.34,s))+.11*v);
    return {p:shape(s,seam(s)*v),c,art:[.55,0,.07]};
  });
  head.grid(64,22,(u,v)=>({p:shape(arc(u),v,-.153),c:dark,art:weave}),false,true);
  const trim=(start:number,end:number,push:number,base:Tint,light:Tint,rows:number)=>{
    head.grid(104,rows,(u,v)=>{
      const s=arc(u),t=mix(start,end,v);
      const c=dye(base,light,reflection(s-.235+.017*t));
      return {p:shape(s,mix(crest(s),1,t),push),c,art:[.81,0,.035]};
    });
  };
  trim(0,1,.105,'#201425','#201425',9);
  trim(.145,.808,.13,'#39374E','#DFDCEE',8);
  trim(.6,.717,.14,'#545165','#F4EDF5',3);
  head.grid(92,2,(u,v)=>({p:shape(arc(u),1,mix(-.16,.071,v)),c:edge,art:weave}),false,true);
  head.grid(92,2,(u,v)=>({p:shape(arc(u),0,mix(-.16,.044,v)),c:dark,art:weave}));
  for(const s of [-1,1]){
    head.grid(7,26,(u,v)=>({p:shape(s,v,mix(-.57,.034,u)),c:dark,art:weave}),false,s<0);
  }
  const stripe=(start:number,end:number,push:number,c:Tint)=>{
    head.grid(16,26,(u,v)=>{
      const s=mix(start,end,u)+.144*v-.028*Math.sin(v*Math.PI);
      return {p:shape(s,.862*v,push),c,art:piping};
    });
  };
  stripe(-.787,-.411,.022,'#8C300E');
  stripe(-.779,-.42,.035,'#FFFAEA');
  head.grid(12,30,(u,v)=>{
    const s=mix(.704-.149*v,.868+.026*v,u),t=mix(.139+.065*u,crest(s)+.025,v);
    return {p:shape(s,t,.026),c:dye('#FFB062','#FF9D5C',v),art:piping};
  });
  head.grid(45,5,(u,v)=>{
    const s=mix(.526,.815,u)+.039*v,k=.014+.285*u+.17*u*u;
    return {p:shape(s,k-.057*v*Math.sin(u*Math.PI)**.32,.046),c:'#FFFDEF',art:line};
  });
  head.grid(92,2,(u,v)=>{
    const s=arc(u),c=dye('#FFECDA','#D75A0F',reflection(s));
    return {p:shape(s,seam(s)-.006+.011*v,.059),c,art:line};
  });

  const bill=(s:number,k:number,d:number):Point=>{
    const p=shape(s,0),r=Math.sqrt(clamp(1-s*s));
    return [p[0]+s*(.07+.19*k)*r,p[1]-.44*k-.07*Math.sin(Math.PI*k)+.21*k*s*s+d,
      p[2]+(2.18*r+.15)*k-.065];
  };
  for(const side of [-1,1]) {
    head.grid(92,12,(u,v)=>{
      const s=arc(u),c=side>0?dye('#173139','#315357',v):'#13252A';
      return {p:bill(s,v,side*.077),c,art:weave};
    },false,side>0);
  }
  head.grid(92,6,(u,v)=>{
    const s=arc(u);
    const gleam=reflection(s-.06+.037*v)+.64*(1-smooth(.032,.079,Math.abs(s-.545+.049*v)));
    const c=v<.18||v>.84?edge:dye('#3C394E','#EBE8FA',gleam);
    return {p:bill(s,1+.013*Math.sin(v*Math.PI),.294*(v-.5)),c,art:[.75,0,.12]};
  });
  head.grid(96,3,(u,v)=>{
    const s=arc(u),c=dye('#474559','#E4DBF5',reflection(s-.06+.052*v));
    return {p:bill(s,.925+v*.075,.101),c,art:piping};
  },false,true);

  // Small orange plaster, with an embossed square pad. It lies flush on
  // the forehead and shares the same curved surface as the face.
  const patch=(w:number,h:number,push:number,c:Tint)=>{
    head.grid(12,8,(u,v)=>{
      const x=.67+w*(u-.5),y=1.06+h*(v-.5);
      return {p:form.at(push)(x-.062*y,y+.048*x),c,art:[.24,.17,0]};
    });
  };
  patch(1.88,1.87,.053,'#6D301E');
  patch(1.691,1.694,.068,'#F06214');
  patch(1.438,1.416,.077,'#993515');
  patch(1.329,1.334,.088,'#E9560C');
  const stamp=(x:number,y:number)=>form.at(.113)(x-.062*y,y+.048*x);
  head.grid(40,2,(u,v)=>{
    const r=.343+.055*v,a=Math.PI*2*u;
    return {p:stamp(.67+r*Math.cos(a),1.06+r*Math.sin(a)),c:chalk,art:line};
  },true,true);
  for(let i=0;i<8;i++){
    const a=i*.785;
    const mark=(r:number,w:number):[number,number,number]=>[.67+r*Math.sin(a),1.06+r*Math.cos(a),w];
    head.stroke([mark(.33,.039),mark(.47,.068),mark(i%2?.806:.653,.026)],stamp,chalk,line);
  }
}

const rear:Point=[0,0,-1];
function gathered(head:Sculpt) {
  for (const side of [-1,1]) {
    const sweep=(path:Knot[],finish:Finish={},hot=false)=>
      lock(head,reflect(path,side),hot?chestnut:coffee,{axis:[0,1,-.16],...finish});
    sweep([[.04,6.04,-.17,.24,.14],[.76,6.59,-2.19,1.39,.58],[1.89,5.24,-4.53,1.79,.71],
      [3.37,3.34,-4.94,1.55,.92],[4.47,2.02,-3.89,.98,.54],[5.03,1.28,-2.62,.083]],
      {light:[.427,.071,.03]});
    sweep([[.11,6.46,-1.06,.21,.18],[.13,5.59,-4.11,.98,.67],[.61,3.44,-5.82,1.33,.73],
      [1.85,1.37,-6.41,1.43,.71],[3.43,.39,-5.37,.87,.51],[4.69,.54,-4.18,.017]],
      {light:[.459,.074,-.012]},true);
    sweep([[.042,4.63,-3.44,.37,.31],[.38,3.13,-5.37,1.07,.63],
      [1,.98,-6.51,1.26,.72],[1.1,-1.67,-6.06,1.23,.67],[1.81,-4.26,-5.89,.76,.42],
      [2.91,-5.42,-5.78,.013]],{axis:rear});
    sweep([[.21,-.15,-5.92,.29,.24],[.75,-1.73,-6.42,1.06,.71],
      [1.77,-3.29,-5.68,1.23,.82],[2.04,-5.17+side*.31,-6.62,.91,.65],[1.34,-6.49+side*.66,-7.07,.49,.35],
      [side<0?-.23:1.11,side<0?-7.49:-5.69,-7.34,.023]],{axis:rear,light:[.399,.06]});
    sweep([[1.3,-.13,-5.91,.36,.42],[2.83,-2.14,-5.93,1.41,.83],[3.88,-3.16,-4.84,1.53,.98],
      [3.73,-5.5,-5.89,1.12,.76],[2.68,-6.21,-6.41,.55,.37],[1.58,-6.02,-6.61,.012]],
      {axis:rear,fire:.69},true);
  }
  // Below the strap the hair converges on the middle of the nape, then
  // breaks into short points instead of exposing the neck through a hole.
  for(const s of [-1,1]){
    lock(head,reflect([[1.71,.48,-5.41,.16],[1.69,-1.46,-6.12,1.57,.88],
      [1.54,-3.29,-6.79,1.74,.97],[1.23,-5.21,-6.83,1.45,.88],
      [.75,-6.89,-7.01,.76,.48],[-.13,-7.94,-7.43,.011]],s),darkHair,
      {axis:rear,light:[.533,.051,.006]});
    lock(head,reflect([[.17,-.22,-6.07,.08],[.21,-1.78,-6.91,.98,.71],
      [.55,-3.98,-7.19,.91,.66],[1.11,-5.48,-7.34,.71,.53],
      [1.17,-6.97,-7.61,.49,.31],[.34,-8.11+.37*s,-7.43,.012]],s),mocha,
      {axis:rear,light:[.344,.037]});
  }
  const tape=(u:number,v:number,offset:number):Point=>{
    const a=(u-.5)*3.68,s=Math.sin(a),c=Math.cos(a);
    return [(5.673+offset)*s,.68*s*s+.88*(v-.5)-.18-.168*s,-.42-(7.21+offset)*c];
  };
  const web=(a:number,b:number,d:number,c:Tint)=>{
    head.grid(74,3,(u,v)=>({p:tape(u,mix(a,b,v),d),c,art:weave}),false,true);
  };
  web(0,1,0,'#211622');
  web(.101,.898,.028,'#303041');
  web(.299,.747,.048,orange);
  web(.677,.742,.057,'#FFAA62');
  for(const v of [0,1])head.grid(69,1,(u,t)=>({
    p:tape(u,v,-.52*t),c:edge,art:weave
  }),false,v===1);
  const buckle=(w:number,h:number,depth:number,c:Tint,x=0)=>{
    head.grid(12,5,(u,v)=>{
      const dx=w*(u-.5),dy=h*(v-.5);
      const s=1-.09*(2*v-1)**6;
      return {p:[x+dx*s,dy-.18,-7.68-depth+.079*dx*dx+.13*dy*dy],c,art:weave};
    },false,true);
  };
  buckle(1.74,1.23,.056,edge);
  buckle(1.6,1.1,.084,orange);
  for(let j=-1.5;j<=1.5;j++)buckle(.147,.624,.121,edge,j*.3);
}

const darkHair={...coffee,base:'#38202A',light:'#532C30',return:'#28141F',
  edge:'#1E111B',glint:'#A26359',gloss:.096};
const mocha={...darkHair,base:'#4B2C31',light:'#66393B',glint:'#CC8675',gloss:.143};

function bangs(head:Sculpt) {
  // The part is off-centre. A wide dark fringe carries under the visor to
  // the athlete's right ear. The other side stays swept behind the badge.
  for(const side of [-1,1]) {
    const sideburn=(path:Knot[],finish:Finish={},tint=darkHair)=>
      lock(head,reflect(path,side),tint,{axis:[.53*side,.12,1],...finish});
    sideburn([[1.19,3.94,3.35,.23,.18],[2.79,2.46,3.78,1.36,.77],
      [4.17,1.36,2.98,1.01,.81],[4.77,.03,2.29,.87,.72],
      [4.97,-1.49,1.39,.72,.53],[4.76,-2.96,.83,.009]]);
    sideburn([[2.33,3.44,2.43,.17,.15],[3.41,2.12,3.97,.68,.56],
      [4.18,.72,3.18,.91,.62],[4.46,-.93,2.71,.68,.46],
      [4.18,-2.31,2.37,.39,.21],[3.92,-3.02,2.69,.018]]);
    sideburn([[4.01,3.08,1.61,.29,.17],[4.93,1.19,1.51,.93,.64],
      [5.46,.18,.45,.98,.71],[5.79,-1.13,-.44,.69,.51],
      [6.53,-1.82,-.78,.016]],{},mocha);
    // The far eye needs an almost flat orbital plane through 47 degrees.
    // Arc this tendril around the outside of that plane before letting the
    // free end turn back under the cheekbone.
    sideburn([[4.18,.19,2.84,.18,.12],[4.61,-.88,3.02,.354,.212],
      [4.77,-1.93,3.52,.302,.197],[4.36,-2.79,3.74,.234,.16],
      [3.91,-3.58,3.81,.182,.143],[3.58,-4.47,3.48,.13,.121],
      [3.77,-5.26,2.93,.089,.053],[4.01,-5.66,2.36,.009]],
      {thin:true,axis:[side*.24,0,1]},mocha);
  }
  const fly=(path:Knot[],finish:Finish={},tint=darkHair)=>
    lock(head,path,tint,{axis:[-.12,.23,1],...finish});
  fly([[.71,3.59,4.16,.23,.16],[-.44,2.43,4.98,1.03,.68],
    [-1.51,1.22,5.12,1.28,.72],[-3.12,.22,4.48,1.37,.74],
    [-4.44,-.61,3.53,1.06,.77],[-5.83,-1.01,2.06,.51,.44],
    [-6.87,-.53,.83,.013]],{});
  fly([[.29,3.86,4.39,.16,.13],[-1.21,2.87,5.02,1.19,.74],
    [-2.21,1.49,5.07,1.31,.79],[-3.59,.39,4.71,1.07,.63],
    [-4.89,-.58,3.86,.72,.46],[-6.57,-.84,2.89,.26,.16],
    [-7.51,-.19,1.94,.009]],{light:[.392,.057,-.033]},mocha);
  fly([[-1.03,2.96,5.24,.16,.11],[-2.06,1.43,5.57,.71,.51],
    [-3.46,.17,5.09,.68,.48],[-4.76,-.63,4.14,.54,.39],
    [-6.41,-.91,3.41,.31,.27],[-7.31,-.51,3.07,.116,.098],
    [-7.64,.31,2.96,.017]],{light:[.398,.048,.019]},mocha);
  fly([[-.14,3.34,4.51,.09,.08],[-.41,2.19,5.44,.53,.38],
    [-.73,.93,5.77,.49,.32],[-.68,-.39,5.73,.281,.201],
    [-.31,-1.41,5.51,.183,.119],[.39,-1.96,5.28,.012]]);
  fly([[1.23,3.23,4.42,.127,.12],[2.43,2.36,4.77,.83,.544],
    [3.74,1.31,3.74,.88,.53],[4.46,.21,3.06,.55,.34],
    [5.77,-.33,1.44,.015]],{axis:[.49,.16,1]},darkHair);
}


