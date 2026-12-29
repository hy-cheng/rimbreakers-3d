import {features} from './features';
import { cast, type Portrait } from './cast';
import { clamp, type Point } from './mesh';
import { Sculpt, curve, dye, ink, line, smooth, type Brush, type Sample, type Tint } from './sculpt';
import { fittedEye, type EyeId } from './fittedEye';
import type { Form } from './portrait';

type Line=(x:number,y:number,push:number)=>Sample;

// A tapered calligraphic mark raised just above the curved face or eyelid.
function pen(head:Sculpt,path:Brush[],draw:Line,pigment:Tint,push=0,reverse=false) {
  const rows=(path.length-1)*5;
  const strokes=Array.from({length:rows+1},(_,i)=>curve(path,i/rows));
  head.grid(1,rows,(u,_v,_i,j)=>{
    const [x,y,r]=strokes[j],a=strokes[Math.max(0,j-1)],b=strokes[Math.min(rows,j+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1], k=(2*u-1)*Math.max(.001,r)/Math.max(.0001,Math.hypot(dx,dy));
    return {...draw(x+k*dy,y-k*dx,push),c:pigment};
  },false,reverse);
}

export function actFace(head:Sculpt,id:EyeId,form:Form,skin:string) {
  const dani=id==='dani'||id==='soraia';
  const style=id==='dani'?undefined:cast[id];
  for (const side of [-1,1]) {
    brow(head,side,dani,form,style);
    fittedEye(head,id,side,form,skin);
  }
  head.slide(form.z,()=>mouth(head,dani,form,style));
}

export function brow(head:Sculpt,side:number,dani:boolean,form:Form,style?:Portrait) {
  const regal=style===cast.amara;
  const lineUp:Brush[]=features(style)?.brow ?? (regal
    ? [[.61,-1.42,.001],[.92,-1.125,.121],[1.53,-.914,.14],[2.31,-.732,.099],[3.14,-.553,.057],[3.71,-.582,.001]] : dani
    ? [[.83,-1.01,.003],[1.13,-.69,.089],[1.74,-.46,.115],[2.39,-.39,.076],[3.13,-.49,.034],[3.57,-.66,0]]
    : [[.49,-1.12,.003],[.72,-1.149,.084],[1.45,-.872,.083],[2.22,-.611,.056],[3.16,-.456,.027],[3.65,-.523,0]]);
  const pose=(x:number,y:number,push:number):Sample=>{
    const rel=clamp((x-.57)/2.53),k=1-rel;
    const lift=regal?(.034*side-.055*k):(dani?.137:.077)*side*(.52+.48*rel)+.104*k;
    const p=(dy:number):Point=>form.at(.076+push)(side*x,y+dy);
    return {p:p(lift),c:ink,art:line,morph:{
      focus:{p:p(-.36*k+.045*rel)},
      effort:{p:p(-.56*k+.145*rel)},
    }};
  };
  const quiet=style?.smile==='quiet';
  const border=lineUp.map(([x,y,r]):Brush=>[x,y,r*(quiet?.82:1.15)+.007]);
  pen(head,border,pose,quiet?'#776B91':'#38151B',0,side<0);
  pen(head,lineUp.map(([x,y,r])=>[x,y+.015,r*.59]),pose,style?.brow??(dani?'#753B2A':'#B82836'),.015,side<0);
}

function mouth(head:Sculpt,dani:boolean,form:Form,style?:Portrait) {
  const closed=style!=null&&(style===cast.mina||style.smile!=='grin');
  // The two smiles have different corners, spacing and bite. The shut and
  // exertion shapes preserve the centre of the lower face through a turn.
  const pose=(u:number,v:number,push:number,key:number):Point=>{
    const s=u*2-1,k=Math.max(0,1-s*s);
    if(key===0&&style===cast.mina){
      const y=-5.132+.163*s*s-.062*s+.016*s**3;
      return form.at(.022+push)(s*1.189+.053*k,y-(.021+.08*k*(1+.149*s))*v);
    }
    if(key===0&&style===cast.camille){
      return form.at(.021+push)(s*.966,-5.212+.111*s+.078*s*s-(.018+.077*k)*v);
    }
    if(key===2&&features(style)){
      const size=style===cast.camille?.46:style===cast.mina?.779:1.12;
      return form.at(.026+push)(s*(style===cast.camille?.945:1.18),-5.195+(.47-v)*(.067+size*k**.81)+.035*s-.095*s*s);
    }
    if(key===0&&closed){
      const quiet=style.smile==='quiet',half=quiet?.93:1.23;
      const y=style===cast.amara?-5.104+.096*s*s-.031*s-.034*s**4:quiet?-5.19+.081*s*s+.07*s:-5.22+.19*s*s+.123*s;
      return form.at(.022+push)(s*half,y-(.025+(style===cast.amara?.048:.071)*k)*v);
    }
    if(key===2&&style===cast.amara) {
      // A compressed, nearly level jaw and the short shaded bite of the
      // generated charge frame, keeping the dark margin around both rows.
      const x=1.234*s+.063*k;
      const p=Math.max(0,1-s**6)**.466;
      return form.at(.017+push)(x,-5.299+.051*s+.031*s*s+(.5-v)*(.055+.887*p));
    }
    const half=key===1?(dani?.91:1.24):key===2?1.366:dani?1.397:1.517;
    const x=s*half+(dani?-.138:.092)*k;
    const hi=key===1?(dani?-5.34-.07*s*s+.016*s:-5.185-.113*s*s+.006*s**8+.028*s)
      : key===2?-4.57-.141*s*s-.43*s**12+.042*s
      : dani?-5.031+.022*s*s+.013*s+.021*s**3:-5.055+.317*s*s+.078*s+.047*s**3;
    const size=key===1?(dani?.068+.019*k:.016+.083*k**.48):key===2?.031+(dani?2.102:1.886)*k**.62
      : .051+(dani?.709:.665)*k*(1-(dani?.139:.065)*s);
    const y=hi-v*size;
    return form.at((dani?.023:.0165)+push)(x,y);
  };
  const point=(u:number,v:number,push:number,c:Tint,tense:Tint=c,breath:Tint=tense):Sample=>({
    p:pose(u,v,push,0),c,art:line,morph:{
      focus:{p:pose(u,v,push,1),c:tense},
      effort:{p:pose(u,v,push,2),c:breath}
    }});
  head.grid(42,19,(u,v)=>{
    const s=Math.abs(2*u-1),h=v-.163*s*s+.029*Math.cos(3.9*Math.PI*u);
    const gums=dye('#341726','#6F2530',smooth(.36,.63,v));
    const tongue=dye('#CC5B62','#FF9891',v);
    const mouth=dye(gums,tongue,smooth(.49,.538,h));
    const c=dye(style===cast.amara?ink:mouth,ink,Math.max(smooth(.924,.987,v),smooth(.885,.96,s)));
    const smile=dye(ink,dani?'#75483E':'#89504A',smooth(.67,.934,v)*(1-.76*s**4));
    return point(u,v,0,closed?ink:smile,'#672B2B',c);
  },false,true);
  head.grid(32,10,(t,v)=>{
    const u=.051+.895*t;
    const stain=.68*smooth(.296,.015,v)+.81*smooth(.24,.007,t)+.8*smooth(.786,1,t);
    const c=dye('#FFFDF9','#A5A0AA',stain);
    const edge=.77*smooth(.66,.942,Math.abs(u*2-1))+.62*smooth(.23,.057,v);
    const crease=smooth(.126,.007,Math.abs(v-.508+.031*t))*(.14+.51*smooth(.055,.685,Math.abs(t*2-1)));
    const pale=dye('#FFFDF6','#817885',edge+crease);
    const bite=style===cast.amara?
      {p:pose(u,.097+.798*v,.012,2),c:pale}:
      {p:pose(u,.061+(.14+.146*Math.abs(2*t-1)**6+(dani?0:.122)*Math.max(0,1-Math.abs(Math.abs(t-.5)-.39)*14))*v,.012,2),c};
    return {p:pose(u,.119+(.766+.064*(dani?.52:Math.cos(6.83*t)))*v,.012,0),c:closed?ink:c,art:[1,0,-1],morph:{
      focus:{p:pose(u,.23+.35*v,.012,1),c:'#642825'},
      effort:bite
    }};
  },false,true);
  for (const s of [-1,1]) {
    const edge=[[.023,.421],[.103,.568],[.145,.423],[.203,.584],[.257,.555],[.352,.544]];
    head.grid(12,1,(u,v)=>{
      const [a,b]=curve(edge,u);
      const c=dye(dani?'#767284':'#573E49','#FCF8F4',u*.994);
      const x=s<0?a:1-a;
      const q=point(x,b+(v-.5)*.074,.022,closed?ink:c,'#642825',ink);
      q.art=[1,0,-1];
      q.morph!.effort!.p=pose(x,.048,.022,2);
      return q;
    },false,s<0);
  }
  head.grid(28,2,(u,v)=>{
    const wave=Math.sin(Math.PI*u),t=.372+.272*u;
    const below=(key:number)=>{
      const [x,y]=pose(t,1,0,key);
      return form.at(.045)(x,y-.078-(.014+(dani?.051:.076)*v)*wave);
    };
    return {p:below(0),c:dye(dani?'#E1987A':'#D88675','#FFE1C4',v),art:[.79,1,0],morph:{
      focus:{p:below(1)},effort:{p:below(2)}
    }};
  },false,true);
  head.grid(22,1,(u,v)=>{
    const glow=(key:number)=>{
      const [x,y]=pose(.428+.108*u,1,0,key);
      return form.at(.063)(x,y-.092+.023*(v*2-1)*Math.sin(Math.PI*u));
    };
    return {p:glow(0),c:'#FFF1DF',art:line,morph:{focus:{p:glow(1)},effort:{p:glow(2)}}};
  });
}
