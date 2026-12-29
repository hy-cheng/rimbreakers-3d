import { cast } from '../cast';
import { catchlight, cornea, lashEdge, pupil } from '../iris';
import { clamp, mix, type Point } from '../mesh';
import type { Form } from '../portrait';
import { curve, dye, line, smooth, type Sample, type Sculpt, type Tint } from '../sculpt';
import type { Man } from './portraits';

export type Eyes = {
  lid:[inner:number,outer:number,height:number,rake:number,opening:number,radius:number];
  brow:[inner:number,peak:number,tail:number,bend:number,weight:number,slant:number];
};

const dark='#21131D',orbit:Point=[1,0,-3];

function brow(head:Sculpt,id:Man,side:number,skin:string,form:Form,fit:Eyes) {
  const [inner,peak,tail,bend,weight,slant]=fit.brow;
  const arch=[[.49,inner+.114,.021],[.702,inner,.821],[1.094,inner+.067,1.04],
    [1.586,mix(inner,peak,.417),.994],[3.69*bend,peak,.712],[3.125,mix(peak,tail,.32),.4],[3.676,tail,.004]];
  const paint=(t:number,v:number,offset:number):Sample=>{
    const [x,y,r]=curve(arch,t);
    const k=1-smooth(.064,.761,t);
    const p=(press:number)=>{
      const dy=slant*side*(1-press)+(.126-.343*k)*press;
      return form.at(offset)(side*(x-.115*k*press),y+dy+r*weight*v);
    };
    return {p:p(0),c:cast[id].brow,art:orbit,morph:{focus:{p:p(.715)},effort:{p:p(1)}}};
  };
  head.grid(32,4,(t,v)=>{
    const q=paint(t,2*v-1,.057);
    // Rio keeps his dark brows under the bleached curls.
    const streak=id==='rio'?cast[id].low:cast[id].base;
    q.c=dye(cast[id].brow,streak,.53*Math.sin(v*Math.PI)*smooth(.012,.587,t));
    return q;
  },false,side<0);
  if(id==='kenzo' && side<0)for(const t of [.66,.709]) {
    // Two narrow silver cuffs travel with his physical right eyebrow.
    head.grid(5,8,(u,v)=>{
      const q=paint(t+.023*(u-.5)-.026*(v-.5),2.58*v-1.29,.083+.024*Math.sin(Math.PI*u));
      q.c=dye('#6A4B48','#FFF9EF',Math.sin(Math.PI*u));
      return q;
    },false,side<0);
  }
  const strong=id==='bo'||id==='teo'||id==='malik';
  head.grid(1,12,(u,v)=>{
    const t=Math.sin(Math.PI*v),x=side*(.316+.116*v+.152*(1-v)**4);
    const p=(press:number)=>form.at(.044)(x+(u-.5)*t*(.024+.048*press)-side*.102*press*v,
      inner-.125+v*(strong?.732:.558)-.224*press*(1-v));
    const c=dye(skin,dark,strong?.433:.248);
    return {p:p(0),c,art:line,morph:{focus:{p:p(.807),c:dye(c,dark,.265)},effort:{p:p(1),c:dye(c,dark,.47)}}};
  });
}

// A shallow upper plane and a long tapered lower return. Signed glances
// move both irises in world X before the iris chords are cut against the
// lids. Attention and exertion are multiplied by eye openness in Sculpt.
function eye(head:Sculpt,id:Man,s:number,skin:string,form:Form,fit:Eyes) {
  const [a,b,level,rake,h,radius]=fit.lid;
  const style=cast[id],span=b-a;
  const opening=[[0,0],[.317,-.238],[.452,-.424],[.472,-.528],[.323,-.498],[.152,-.318],[0,0]];
  const xy=(x:number,y:number,d:number):Point=>{
    const cover=.027+.045*Math.max(0,1-((x-2.146)/1.737)**2-((y+2.09)/1.295)**2);
    return form.at(cover+d)(s*x,y);
  };
  type Pose=0|1|2|3; // rest, focus, effort, blink
  const lid=(x:number,pose:Pose)=>{
    const u=clamp((x-a)/span),wave=Math.sin(Math.PI*u);
    const angle=pose===1?.194:pose===2?.247:0;
    const mid=level+(rake+angle)*(u-.5);
    if(pose===3){
      const blink=mid-.215+(id==='rio'||id==='kai'?.312:-.128)*wave;
      return [blink,blink];
    }
    const [hi,lo]=curve(opening,u),open=h*(pose===1?.884:pose===2?1.122:1);
    return [mid+open*hi,mid+open*lo];
  };
  const mark=(fn:(pose:Pose)=>Point,c:Tint):Sample=>({
    p:fn(0),c,art:orbit,morph:{attention:{p:fn(1)},exert:{p:fn(2)},blink:{p:fn(3)}}
  });
  head.grid(32,9,(u,v)=>{
    const x=mix(a,b,u),shade=.793*smooth(.595,.788,v+.045*Math.sin(4*u))+.19*u**4;
    return mark(pose=>{
      const [hi,lo]=lid(x,pose);
      return xy(x,mix(lo,hi,v),0);
    },dye('#FFFDF8','#9996A5',shade));
  },false,s<0);
  const center=a+.452*span;
  function chord(rx:number,ry:number,ox:number,oy:number,depth:number,
      tint:(u:number,v:number)=>Tint,cols=20,rows=8) {
    // The controls add signed deltas. Clip the vertical travel against
    // all three horizontal destinations and all three acting keys. A
    // separate clamp at each cardinal direction lets a diagonal escape.
    const lanes=Array.from({length:cols+1},(_,i)=>{
      const angle=Math.PI*i/cols,x0=center+ox-rx*Math.cos(angle);
      const k=(x0-a)/span-.5,focus=.194*k,effort=.247*k;
      const lane=(x:number)=>{
        const [hi,lo]=lid(x,0),[fh,fl]=lid(x,1),[eh,el]=lid(x,2);
        return {x,top:Math.min(hi,fh-focus,eh-effort)-.034,
          bottom:Math.max(lo,fl-focus,el-effort)+.021};
      };
      return {at:lane(x0),left:lane(x0-s*.429),right:lane(x0+s*.429),
        focus,effort,dy:ry*Math.sin(angle),shut:lid(x0,3)[0]};
    });
    head.grid(cols,rows,(u,v,i)=>{
      const {at,left,right,focus,effort,dy,shut}=lanes[i];
      const y=level-.047+oy+dy*(v*2-1);
      const value=({x,bottom,top}:typeof at)=>clamp(y+(x-center)*rake/span,bottom,top);
      const rest=value(at),l=value(left),r=value(right);
      const travel=.142*h;
      const up=Math.min(travel,at.top-rest,left.top-l,right.top-r);
      const down=Math.min(travel,rest-at.bottom,l-left.bottom,r-right.bottom);
      const vertical=(height:number)=>({p:xy(at.x,height,depth)});
      return {p:xy(at.x,rest,depth),c:tint(u,v),art:orbit,morph:{
        gazeX:{p:xy(right.x,r,depth)},left:{p:xy(left.x,l,depth)},
        gazeY:vertical(rest+up),down:vertical(rest-down),
        attention:vertical(rest+focus),exert:vertical(rest+effort),blink:vertical(shut)
      }};
    },false,s<0);
  }
  chord(radius,h*.588,0,0,.019,()=>dark);
  chord(radius-.048,h*.514,0,0,.037,cornea(s,(u,v)=>{
    const pool=dye(style.iris,style.sparkle,.921*smooth(.643,.082,v));
    const light=dye(pool,'#FFE8D5',.358*smooth(.295,.036,v)*(1-(2*u-1)**2));
    return dye(light,dark,smooth(.529,.932,v)+.499*(2*u-1)**4);
  }),24,10);
  chord(radius*.394,h*.326,0,.032,.051,pupil,14,6);
  chord(.11,.078,-s*radius*.46,.114,.063,catchlight,12,4);
  chord(.055,.032,s*radius*.43,-.111,.064,()=>'#FFF5E9',8,3);
  // One tapered upper line, a finer broken lower line and a warm fold.
  // Both rims meet on the lash curve even during a full focused blink.
  for(const part of ['upper','lower','fold'] as const){
    const upper=part==='upper',fold=part==='fold';
    const c=upper?dark:fold?dye(skin,'#451421',.526):dye('#3D1B22',skin,.109);
    head.grid(38,1,(u,v)=>{
      const t=upper?u*1.063:fold?.033+.741*u:u,wave=Math.sin(Math.PI*u),x=a+span*t;
      const r=upper?(.026+.049*smooth(.032,.568,u))*smooth(1,.899,u):fold?.023*wave:.024*wave**.51;
      return mark(pose=>{
        const [hi,lo]=lid(x,pose);
        const rise=fold?(.053+.168*wave)*(pose===3?.225:1):upper?.047+.635*Math.max(0,t-1):0;
        return xy(x,(fold||upper?hi:lo)+rise+(v*2-1)*r,.079);
      },upper?lashEdge(c,u,v):c);
    },false,s<0);
  }
}

export function eyes(head:Sculpt,id:Man,skin:string,form:Form,fit:Eyes) {
  for(const side of [-1,1]){
    brow(head,id,side,skin,form,fit);
    eye(head,id,side,skin,form,fit);
  }
}
