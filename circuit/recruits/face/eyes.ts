import { ribbonEye } from '../../heads/ribbonEyes';
import { clamp, mix, type Point } from '../../../toon/heads/mesh';
import { catchlight, cornea, lashEdge, pupil } from '../../../toon/heads/iris';
import type { Form } from '../../../toon/heads/portrait';
import { curve, dye, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Portrait } from './portraits';

const ink='#1E101B',orbit:Point=[1,0,-3];
const bell=(t:number)=>Math.exp(-t*t);
type Pose='rest'|'focus'|'effort'|'shut';

function brow(head:Sculpt,form:Form,fit:Portrait,side:number){
  const {brow:[inner,peak,tail,width,apex,lift],colours:[hair],age=0}=fit;
  const heavy=smooth(.183,.342,width),root=.642-.31*heavy,span=apex-root;
  const [start,bend,fall]=fit.arc;
  const keys=[
    [root,inner+start,.037],
    [root+.239,inner,.572+.267*heavy],[root+.343*span,mix(inner,peak,.239)+bend*.789,1.014],
    [root+.583*span,mix(inner,peak,.602)+bend,.932],[root+.813*span,mix(inner,peak,.87)+bend*.51,.827],
    [apex,peak,.664],[mix(apex,3.79,.612),mix(peak,tail,.49)+fall,.323],[3.786,tail,.011],
  ];
  // Let the pressure morph sweep smoothly through the arch.
  if(fit.expressionBias!==undefined){
    const ease=[.18,.61,.94,.96,.84,.686,.396,.036];
    for(let i=0;i<keys.length;i++){
      const k=keys[i],t=(k[0]-root)/(3.79-root),a=span/(3.79-root);
      const h=t<a?mix(inner,peak,Math.sin(t/a*1.571)):mix(peak,tail,((t-a)/(1-a))**1.45);
      k[1]=h+start*.19*(1-t)**5+bend*Math.sin(t*Math.PI)+fall*t*t;
      k[2]=ease[i];
    }
  }
  const tip=dye(hair,ink,.811),glow=dye(hair,'#FFF1E2',.088+.179*age);
  const trace=(t:number,h:number,push:number,c:Tint)=>{
    const [x,y,r]=curve(keys,t);
    const frown=1-smooth(.05,.697,t);
    const at=(force:number)=>{
      const pressure=mix(.486,.86,smooth(-1.09,-.419,inner))-.127*heavy;
      const tension=force*(fit.drive?.[0]??1);
      const arch=force*side*(fit.drive?.[2]??0)*bell((t-.55)/.37);
      const tilt=side*lift*(1-tension*.713)-tension*(frown*pressure-.095)+arch;
      return form.at(push)(side*(x-.136*frown*force),y+tilt+h*width*r);
    };
    return {p:at(0),c,art:orbit,morph:{focus:{p:at(.817)},effort:{p:at(1)}}};
  };
  const rise=(t:number,h:number)=>.065+(.074+.129*heavy)*Math.sin(Math.PI*t)*(1-h*h);
  head.grid(43,9,(t,v)=>{
    const h=2*v-1,edge=smooth(.717,1,Math.abs(h));
    const high=bell((v-.712)/.157)*smooth(0,.637,t);
    return trace(t,h,rise(t,h),dye(dye(hair,glow,high*.57),tip,edge));
  },false,side<0);
  const n=4+Math.round(6*heavy);
  for(let i=0;i<n;i++){
    const start=.03+.697*i/n;
    head.grid(13,1,(u,v)=>{
      const t=start+.251*u;
      const h=(i%2?.794:.297)-.764*u+.124*Math.sin(3.128*i+.4)+.139*(v-.5)*Math.sin(u*Math.PI);
      return trace(t,h,rise(t,h)+.034,i%3?tip:glow);
    },false,side<0);
  }
}

function eye(head:Sculpt,form:Form,fit:Portrait,skin:string,s:number){
  const {lid:[a,b,level,slope,height,radius,lash,arch],colours:[,iris,reflection],finish:[,,,gloss]}=fit;
  const span=b-a,wing=lash>.149,round=arch>.679;
  const squint=fit.squint==='both'||fit.squint===s;
  const [inside,outside,lowerTurn,upperTurn]=fit.corner;
  // The inner and outer corners meet at each pose. Arch controls how
  // much of the opening is carried by the upper lid, independent of rake.
  const edge=(x:number,key:Pose)=>{
    const t=clamp((x-a)/span),wave=Math.sin(t*Math.PI);
    const centre=level+slope*(t-.5);
    if(key==='shut'){
      const shut=centre-.062+wave*(squint?.337:round?.266:wing?-.209:-.127);
      return [shut,shut];
    }
    const turn=(key==='focus'?.274:key==='effort'?.309:0)*(t-.5);
    // The play driver holds ordinary movement near .34 attention and
    // reaches .76 on ball. Open a laughing eye earlier in that range.
    const effortScale=fit.drive?.[1]??1;
    const aperture=key==='rest'?1:key==='focus'?mix(1,effortScale,.7):effortScale;
    const open=height*aperture*(1+s*(fit.expressionBias??0)*(key==='rest'?1:.28))*(key==='focus'?(squint?1.194:.866):key==='effort'?1.116:1);
    const h=wave**mix(inside,outside,t);
    const mid=.414+.238*arch+.297*(.476-t)-.093*t*t;
    const upper=mid+upperTurn*(1-wave);
    const lower=1-mid+.092*t*(t-.5)-lowerTurn*(1-wave);
    return [centre+turn+open*h*upper,centre+turn-open*h*lower];
  };
  const xy=(x:number,y:number,push:number)=>{
    const convex=.092*bell((x-2.14)/1.1)*bell((y-level)/.844);
    return form.at(.059+convex+push)(s*x,y);
  };
  const paint=(draw:(k:Pose)=>Point,c:Tint)=>({
    p:draw(squint?'shut':'rest'),c,art:orbit,morph:{
      attention:{p:draw('focus')},exert:{p:draw('effort')},blink:{p:draw('shut')},
    }
  });
  head.grid(37,11,(u,v)=>{
    const x=mix(a,b,u);
    const shade=.727*smooth(.61,.836,v)+.477*(2*u-1)**6;
    return paint(k=>{
      const [hi,lo]=edge(x,k);
      return xy(x,mix(lo,hi,v),0);
    },dye('#FFFCF9','#87788B',shade));
  },false,s<0);

  // Every gaze chord is trimmed by the same moving eyelids as the
  // sclera. Limit vertical travel by the clearance at both side looks.
  const centre=a+span*(wing?.447:.472);
  function chord(rx:number,ry:number,ox:number,oy:number,depth:number,
    pigment:(u:number,v:number)=>Tint,n=22,m=8){
    const columns=Array.from({length:n+1},(_,i)=>{
      const q=Math.PI*i/n,x=centre+ox-rx*Math.cos(q);
      const bound=(x:number)=>{
        const [hi,lo]=edge(x,'rest'),[fh,fl]=edge(x,'focus');
        const turn=.274*((x-a)/span-.5);
        return {x,hi:Math.min(hi,fh-turn)-.013,lo:Math.max(lo,fl-turn)+.009};
      };
      return {mid:bound(x),left:bound(x-.437*s),right:bound(x+.437*s),dy:ry*Math.sin(q)};
    });
    head.grid(n,m,(u,v,i)=>{
      const {mid,left,right,dy}=columns[i];
      const y=level+height*(.194*arch-.143)+oy+dy*(2*v-1);
      const limit=({x,hi,lo}:typeof mid)=>clamp(y+slope*(x-centre)/span,lo,hi);
      const h=limit(mid),l=limit(left),r=limit(right);
      const up=Math.min(height*.191,mid.hi-h,left.hi-l,right.hi-r);
      const down=Math.min(height*.196,h-mid.lo,l-left.lo,r-right.lo);
      const at=(y:number,x=mid.x)=>({p:xy(x,y,depth)});
      const t=(mid.x-a)/span-.5;
      if(squint){
        // Match the laughing crescent or wink at rest. As attention
        // rises, the lids part to show the full iris and side glances.
        const shut=edge(mid.x,'shut')[0];
        const glance=(x:number)=>at(edge(x,'shut')[0],x);
        return {p:xy(mid.x,shut,depth),c:pigment(u,v),art:orbit,morph:{
          gazeX:glance(right.x),left:glance(left.x),
          gazeY:at(shut+Math.min(.049,up)),down:at(shut-Math.min(.049,down)),
          attention:at(h+.274*t+.143*(h-level)),exert:at(h+.309*t),
        }};
      }
      return {p:xy(mid.x,h,depth),c:pigment(u,v),art:orbit,morph:{
        gazeX:at(r,right.x),left:at(l,left.x),gazeY:at(h+up),down:at(h-down),
        attention:at(h+.274*t),exert:at(h+.309*t),blink:at(edge(mid.x,'shut')[0]),
      }};
    },false,s<0);
  }
  const half=Math.min(height*(wing?.682:.571),radius*1.308);
  chord(radius,half,0,0,.023,()=>ink);
  chord(radius-.068,half-.047,0,0,.045,cornea(s,(u,v)=>{
    const grain=Math.cos(44*u+1.38*Math.sin(6*u));
    const pool=dye(iris,reflection,smooth(.636,.133,v)+.173*grain*(1-v));
    const sheen=dye(pool,'#FFF9EB',.424*bell((v-.177)/.114)*(1-(2*u-1)**2));
    if(fit.expressionBias!==undefined){
      // Cool upper-lid shadow, warm lower crescent and dark limbal ring.
      const x=Math.cos(u*Math.PI),y=(2*v-1)*Math.sin(u*Math.PI);
      const rim=smooth(.71,.98,Math.hypot(x,y));
      const hue=dye(iris,reflection,.78*smooth(.02,-.68,y)+.112*grain);
      const silver=dye(hue,'#FFF4D7',.54*bell((y+.64)/.12)*smooth(.81,.24,Math.abs(x)));
      return dye(silver,ink,Math.max(rim*.88,.83*smooth(.14,.47,y)));
    }
    return dye(sheen,ink,.899*smooth(.479,.972,v)+.497*(2*u-1)**4);
  }),28,12);
  chord(radius*(round?.41:.354),half*.553,0,.059,.066,pupil,16,8);
  chord(radius*.291,height*.103,-s*radius*.403,.156*height,.091,catchlight,14,5);
  chord(radius*.12,height*.05,s*radius*.471,-.078*height,.094,()=>'#FFF7EA',9,4);
  chord(radius*.35,height*.039,0,-height*.293,.081,()=>dye(reflection,'#FFF0ED',.483),13,3);

  const fold=dye(skin,'#571422',.659),liner=dye(ink,fit.finish[1],gloss*.069);
  for(const part of ['crease','lower','lash'] as const){
    const top=part==='lash',crease=part==='crease';
    head.grid(47,3,(u,v)=>{
      const t=top?u*(wing?1.149:1.019):crease?.041+.827*u:u;
      const x=a+span*t,wave=Math.sin(Math.PI*u);
      const weight=top?(wing?.019+lash*smooth(.015,.682,u):.026+lash*wave**.71)*smooth(1,.832,u)
        :crease?(wing?.033:.061)*wave:(wing?.023:.041)*wave+.059*u**9;
      return paint(k=>{
        const [hi,lo]=edge(x,k);
        const y=crease?hi+.11+.157*wave:top?hi+Math.max(t-1,0)*(wing?2.271:.621):lo;
        const dy=weight*(2*v-(top?.491:1));
        return xy(x,y+dy,crease?.086:.12);
      },crease?fold:top?lashEdge(liner,u,v):dye(ink,skin,.059));
    },false,s<0);
  }
  if(!wing)return;
  for(let i=0;i<4;i++){
    const root=a+span*(.605+.111*i);
    for(const upper of [true,false]){
      if(!upper&&(!i||lash<.17))continue;
      head.grid(12,1,(u,v)=>{
        const x=root+u*(upper?.186+.048*i:.108);
        return paint(k=>{
          const [hi,lo]=edge(root,k);
          const y=upper?hi+.072+u*(.226+.052*i):lo-.109*u;
          return xy(x,y+(2*v-1)*(upper?.067:.04)*(1-u),.134);
        },liner);
      },false,s<0);
    }
  }
}

export function expressionEyes(head:Sculpt,form:Form,fit:Portrait,skin:string,ribbon:boolean){
  const [inner,peak,tail,width,apex,lift]=fit.brow;
  const relaxed:Portrait=ribbon?{...fit,brow:[
    mix(inner,-1.028,.45),mix(peak,-.62,.52),mix(tail,-.845,.47),width*.71,apex,lift
  ]}:fit;
  for(const s of [-1,1]){
    brow(head,form,relaxed,s);
    if(ribbon)ribbonEye(head,form,s,skin,fit);
    else eye(head,form,fit,skin,s);
  }
}
