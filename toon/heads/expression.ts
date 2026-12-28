import {features} from './features';
import { cast, type Portrait } from './cast';
import { clamp, mix, type Point } from './mesh';
import { Sculpt, curve, dye, gold, ink, line, smooth, type Brush, type Sample, type Tint } from './sculpt';
import { catchlight, cornea, lashEdge, pupil } from './iris';
import type { Form } from './portrait';

const lash='#1F1018';
const lashTop='#46202A';
// Apply the profile occlusion to the lids, sclera, iris and glints together.
const eyeLine:Point=[1,0,-3];
type Line=(x:number,y:number,push:number)=>Sample;

// A tapered calligraphic mark raised just above the curved face or eyelid.
function pen(head:Sculpt,path:Brush[],draw:Line,pigment:Tint,push=0,reverse=false,upper=false) {
  const rows=(path.length-1)*5;
  const strokes=Array.from({length:rows+1},(_,i)=>curve(path,i/rows));
  head.grid(1,rows,(u,_v,_i,j)=>{
    const [x,y,r]=strokes[j],a=strokes[Math.max(0,j-1)],b=strokes[Math.min(rows,j+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1], k=(2*u-1)*Math.max(.001,r)/Math.max(.0001,Math.hypot(dx,dy));
    return {...draw(x+k*dy,y-k*dx,push),c:upper?lashEdge(pigment,j/rows,1-u):pigment};
  },false,reverse);
}

export function actFace(head:Sculpt,dani:boolean,form:Form,style?:Portrait) {
  for (const side of [-1,1]) {
    brow(head,side,dani,form,style);
    eye(head,side,dani,form,style);
  }
  head.slide(form.z,()=>mouth(head,dani,form,style));
}

function brow(head:Sculpt,side:number,dani:boolean,form:Form,style?:Portrait) {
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

function eye(head:Sculpt,side:number,dani:boolean,form:Form,style?:Portrait) {
  const regal=style===cast.amara;
  const f=features(style);
  const [a,b]=f?.corners??(dani?[.84,3.58]:[.83,3.68]);
  const at=(x:number)=>clamp((x-a)/(b-a));
  // Endpoints meet at the canthi. Their unequal heights give the drawn
  // eye its rake without rotating a spherical eyeball through the lid.
  const opening=f?.lids??(regal?
      [[-2.297,-2.297],[-1.963,-2.482],[-1.747,-2.56],[-1.635,-2.532],[-1.55,-2.36],[-1.56,-1.56]] : dani?
      [[-2.39,-2.39],[-1.72,-2.61],[-1.46,-2.68],[-1.382,-2.65],[-1.53,-2.51],[-1.983,-1.983]]
    : [[-2.246,-2.246],[-1.815,-2.563],[-1.614,-2.681],[-1.527,-2.643],[-1.511,-2.51],[-1.646,-1.646]]);
  const lids=(x:number)=>{
    const pair=curve(opening,at(x));
    if(!f&&style?.smile==='quiet'){
      const wave=Math.sin(Math.PI*at(x));
      pair[0]-=.243*wave;pair[1]+=.146*wave;
    }
    return pair;
  };
  const arch=(x:number,y:number)=>{
    const h=(x-2.1)/1.77, v=(y+2.15)/1.27;
    return .025+.058*Math.max(0,1-h*h-.72*v*v);
  };
  const closedLid=(x:number)=>dani?-2.36+.26*at(x)+.506*Math.sin(at(x)*Math.PI)
    :-2.47+.44*at(x)**2-.115*Math.sin(at(x)*Math.PI);
  const onEye=(x:number,y:number,push:number,closed:number):Point=>{
    const shut=closedLid(x);
    const cy=mix(y,shut,closed*.997);
    return form.at(arch(x,cy)+.78*push)(side*x,cy);
  };
  const shape=(x:number,y:number,push:number)=>{
    const u=at(x),r=y+2.174-.293*(u-.5),wave=Math.sin(u*Math.PI);
    const tilt=(f?.tilt??(regal?.177:dani?.256:.218))*(u*1.67-1);
    return {
      attention:{p:onEye(x,y+tilt-r*.117*wave,push,0)},
      exert:{p:onEye(x,y+.855*tilt+r*(dani?.182:.191)*wave,push,0)}
    };
  };
  const eyeSurface:Line=(x,y,push)=>({
    p:onEye(x,y,push,0), c:lash, art:eyeLine, morph:{...shape(x,y,push),blink:{p:onEye(x,y,push,1)}}});
  head.grid(32,10,(u,v)=>{
    const x=mix(a,b,u),[hi,lo]=lids(x);
    const t=dani?smooth(.66,.83,v)+.23*smooth(.73,1,u)
      :.94*smooth(.545,.639,v+.03*Math.cos(4.1*u))+.24*smooth(.68,.96,u);
    return {...eyeSurface(x,mix(lo,hi,v),0),c:dye('#FFFCF8','#9A99A9',t)};
  },false,side<0);
  const cx=f?.iris[0]??(dani?2.001:2.092),cy=f?.iris[1]??(dani?-2.051:-1.989);
  // Clipped vertical iris chords keep every gaze under both lids. Each
  // target has its own depth projection; no planar texture turns with it.
  function iris(rx:number,ry:number,ox:number,oy:number,push:number,
      pigment:(u:number,v:number)=>Tint,cols=22,rows=9,skew=0) {
    head.grid(cols,rows,(u,v)=>{
      const p=(hx:number,hy:number,blink=0,size=1)=>{
        const dx=-Math.cos(Math.PI*u),x=cx+size*(rx*dx+ox)+hx*.462*side;
        const y=cy+size*(oy+dx*skew)+hy*.25,r=ry*size*Math.sin(Math.PI*u);
        const [hi,lo]=lids(x),minimum=lo+.018,maximum=hi-.016;
        return onEye(x,clamp(y+(v*2-1)*r,minimum,maximum),push,blink);
      };
      // In the wide effort key the whites open around the iris. Apply
      // that stretch only to the eyelid so the pupil stays in proportion.
      const neutral=p(0,0),tense=dani?neutral:p(0,0,0,.84);
      const {attention}=shape(Math.abs(neutral[0]),neutral[1],push);
      const {exert}=shape(Math.abs(tense[0]),tense[1],push);
      return {p:neutral,c:pigment(u,v),art:eyeLine,morph:{
        attention,exert,
        gazeX:{p:p(1,0)},left:{p:p(-1,0)},gazeY:{p:p(0,1)},down:{p:p(0,-1)},blink:{p:p(0,0,1)}
      }};
    },false,side<0);
  }
  const radius=f?.iris[2]??(regal?.556:dani?.615:.621),high=f?.iris[3]??(dani?.764:.698);
  iris(radius,high,0,0,.021,()=>lash);
  iris(radius-(dani?.067:.077),high-(dani?.067:.055),0,0,.038,cornea(side,(u,v)=>{
    if(regal){
      const pool=dye('#A52C33','#FF9264',smooth(.58,.142,v));
      const edge=smooth(.525,.873,v)+.67*(Math.abs(u-.5)*2)**3;
      return dye(dye(pool,'#FFF3D6',.6*smooth(.235,0,v)),lash,edge);
    }
    if(style){
      if(f){
        const shine=.14+.19*Math.cos(13*u)+.053*Math.sin(27*u);
        const pool=dye(style.iris,style.sparkle,.925*smooth(.713,.054,v));
        const chip=dye(pool,'#FFF7F8',.53*smooth(.285+.071*shine,.01,v)*(1-.7*Math.abs(u-.56)));
        return dye(chip,lash,smooth(.51,.94,v)+.52*Math.abs(2*u-1)**4);
      }
      const tone=dye(style.iris,style.sparkle,smooth(.57,.08,v));
      return dye(tone,lash,smooth(.44,.95,v)+.59*(Math.abs(u-.5)*2)**4);
    }
    const low=dani?dye('#A53814','#F57927',smooth(.57,.06,v)):dye('#FF913A',gold,.89*smooth(.57,.06,v));
    const colour=dye(low,dani?'#5E2721':'#8C260D',smooth(.21,.61,v));
    if(dani)return dye(colour,lash,smooth(.54,.92,v)+.69*(Math.abs(.5-u)*2)**5);
    const radial=.018+.04*Math.cos(21*Math.PI*u);
    const pool=dye(colour,'#FFF3D8',.705*smooth(.325+radial,0,v)*(1-.75*Math.abs(u-.5)));
    return dye(pool,lash,smooth(.592,.91,v)+.57*(Math.abs(.5-u)*2)**4);
  }),32,12);
  iris(f ? .192 : dani?.244:.132,f ? .342 : dani?.377:.303,0,.058,.053,pupil,14,5);
  iris(dani?.27:.17,dani?.082:.042,-.012,-high*.68,.052,()=>dye(style?.sparkle??gold,'#FFF6EB',dani?.54:.84),12,4);
  iris(f ? .16 : dani?.154:.209,f ? .11 : dani?.165:.091,(f?-.32:dani?-.279:-.433)*side,.098+(f ? .042 : dani?.097:0),.075,catchlight,16,4,dani?0:.028);
  iris(.076,.04,.36*side,-.081,.068,()=>'#FFFEF4',10,3);
  iris(.034,.047,.234*side,-.29,.073,()=>'#FFF7EF',8,3);

  const trace:Line=(x,y,push)=>{
    const [hi]=lids(x);
    return {p:onEye(x,y,.104+push,0),c:lash,art:eyeLine,morph:{
      ...shape(x,y,.104+push),
      blink:{p:onEye(x,y-(hi+.02)*.996+closedLid(x),.104+push,0)}
    }};
  };
  const upper:Brush[]=[];
  const lower:Brush[]=[];
  for(let i=0;i<=10;i++){
    const u=i/10,x=mix(a,b,u),[hi,lo]=lids(x);
    const r=f ? .013+f.lash*smooth(.02,.704,u)-.016*smooth(.86,1,u) : regal?.013+.174*smooth(.03,.61,u)+.024*smooth(.82,1,u):dani?.012+.15*smooth(-.034,.75,u)-.046*smooth(.87,1,u)
      :.013+.172*smooth(-.052,.66,u)-.013*smooth(.81,1,u);
    upper.push([x,hi+r*.44,r]);
    if(!dani||i>=6)lower.push([x,lo+.01,dani?.025*smooth(.6,.94,u):.002+.021*Math.sin(Math.PI*u)+.071*u**7]);
  }
  const outer=lids(b)[0];
  // Val's grin has a shallower return at the outer corner. The alert and
  // exertion controls can still pull the upper lid up from the inner corner.
  if(f)upper.push([b+.148,outer+.083,.1],[b+.32,outer+.139,.052],[b+f.tail[0],outer+f.tail[1],.001]);
  else if(regal)upper.push([b+.173,outer+.097,.132],[b+.437,outer+.23,.059],[b+.665,outer+.346,.001]);
  else if(dani)upper.push([b+.174,outer+.089,.109],[b+.461,outer+.187,.001]);
  else upper.push([b+.119,outer+.098,.095],[b+.342,outer+.213,.001]);
  pen(head,upper,trace,lash,0,side<0,true);
  const lowerMark:Line=(x,y,push)=>{
    const [,lo]=lids(x);
    return {p:onEye(x,y,.09+push,0),c:lash,art:eyeLine,morph:{
      ...shape(x,y,.09+push),
      blink:{p:onEye(x,y-lo+closedLid(x),.09+push,0)}
    }};
  };
  pen(head,lower,lowerMark,'#502323',0,side<0);
  const corner:Line=(x,y,push)=>{
    const q=trace(x,y,push);
    q.morph!.blink!.p=onEye(x,closedLid(x),.104+push,0);
    return q;
  };
  pen(head,[[a-.23,regal?-2.28:-2.41,.003],[a+.18,-2.03,.022],[1.96,regal?-1.596:dani?-1.46:-1.39,.027],
    [2.63,dani?-1.31:-1.14,.005]],corner,f?.lidTint??'#944334',0,side<0);
  pen(head,[[a-.21,-2.68,.002],[a+.28,-2.17,.046],[1.94,lids(1.94)[0]+.02,.008]],
    corner,lashTop,.011,side<0);
  for (let i=0;i<3;i++) {
    const x=2.66+i*.302,y=lids(x)[0];
    if(i!==1 || !dani)pen(head,[[x-.18,y+.11,.021],[x,y+.2,.05],[x+.134+.048*i,y+.313+.037*i,.002]],
      trace,lash,.011,side<0);
    const sx=2.77+i*.222,sy=lids(sx)[1];
    if(!dani||i!==1)pen(head,[[sx-.081,sy+.021,.003],[sx,sy,dani?.031:.041],[sx+.108,sy-(dani?.093:.121),.002]],
      lowerMark,lash,.001,side<0);
  }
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
