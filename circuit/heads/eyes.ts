import { ribbonEye } from './ribbonEyes';
import { clamp, mix, type Point } from '../../toon/heads/mesh';
import { catchlight, cornea, lashEdge, pupil } from '../../toon/heads/iris';
import { curve, dye, smooth, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { Form } from '../../toon/heads/portrait';
import type { OpponentId } from '../lineup';

type Fit={
  lid:[inner:number,outer:number,y:number,slope:number,height:number,iris:number,lash:number];
  brow:[inner:number,peak:number,tail:number,width:number,lift:number];
  colour:[brow:string,iris:string,light:string];
};
const twin:Fit={
  lid:[.865,3.574,-1.94,.788,.878,.552,.209],
  brow:[-1.069,-.264,-.559,.164,.092],colour:['#20151B','#AB4610','#FF9326']
};

// The width of the exposed iris and the span of the outer lash are
// distinct from the rise of the upper lid. A watchful squint keeps the
// entire glint on one side of the pupil through a hard diagonal look.
const eyes:Record<OpponentId,Fit>={
  ren:twin,rin:twin,
  mimic:{lid:[.811,3.713,-1.99,.657,.917,.563,.164],
    brow:[-1.087,-.442,-.683,.134,.077],colour:['#96849B','#6C36AA','#D6B2FF']},
  streamer:{lid:[.776,3.727,-1.981,.701,.944,.543,.239],
    brow:[-.939,-.214,-.396,.151,-.054],colour:['#9C244B','#A90E52','#FF61AC']},
  blackout:{lid:[.816,3.728,-1.979,.479,.736,.512,.229],
    brow:[-1.069,-.458,-.598,.17,-.091],colour:['#24181C','#02BBD9','#67FFFF']},
  specs:{lid:[.968,3.484,-1.93,.047,1.609,.531,.116],
    brow:[.128,-.294,-.766,.183,.127],colour:['#341D1C','#773716','#FF9245']},
  kahuna:{lid:[.932,3.539,-1.914,.368,.659,.401,.124],
    brow:[-1.071,.106,-.376,.376,-.142],colour:['#2B1B1D','#71311A','#EB8C3D']},
  landlord:{lid:[.934,3.521,-2.029,.214,.548,.353,.11],
    brow:[-1.076,.047,-.373,.331,-.318],colour:['#241A1A','#64351E','#D07034']},

  'unc-brace':{lid:[1.032,3.546,-2.018,.24,.713,.399,.121],
    brow:[-1.263,-.047,-.411,.391,.079],colour:['#F4ECE7','#63351F','#BD774A']},
  'unc-afro':{lid:[.826,3.436,-2.031,.349,.714,.404,.145],
    brow:[-1.286,-.163,-.596,.326,-.089],colour:['#F1EBE0','#713817','#EF9248']},
  'unc-towel':{lid:[.913,3.511,-1.989,.383,.674,.384,.128],
    brow:[-1.124,-.098,-.409,.304,.104],colour:['#48444B','#452A22','#CA7448']},
};

const ink='#190D18',skinInk:Point=[.83,1,0],orbit:Point=[1,0,-3];
const bell=(t:number)=>Math.exp(-t*t);

function eyebrow(head:Sculpt,form:Form,id:OpponentId,skin:string,s:number,ribbon:boolean){
  const {brow:[root,crest,end,weight,lift],colour:[hair]}=eyes[id];
  const inner=ribbon?mix(root,-1.028,.45):root,peak=ribbon?mix(crest,-.62,.52):crest;
  const tail=ribbon?mix(end,-.845,.47):end,width=ribbon?weight*.71:weight;
  const silver=id==='unc-brace'||id==='unc-afro',older=id.startsWith('unc-');
  const dense=width>.24,arch=id==='landlord'||id==='unc-afro';
  const knots=[
    [dense?.32:.563,inner+(arch?.367:.183),.04],
    [.683,inner,.872],[1.091,inner+.104,1.058],
    [1.721,mix(inner,peak,.48),.987],[2.342,mix(inner,peak,.892),.823],
    [2.827,peak,.609],[3.444,mix(peak,tail,.519),.267],[3.79,tail,.009]
  ];
  const trace=(t:number,v:number,out:number,c:Tint)=>{
    const [x,y,r]=curve(knots,t);
    const press=1-smooth(.113,.716,t);
    const place=(focus:number)=>{
      const roll=s*lift*(1-focus*.617)-(dense?.193:0)-focus*(press*.337-.127);
      const tx=x-.137*press*focus;
      return form.at(out)(s*tx,y+roll+v*r*width);
    };
    return {p:place(0),c,art:orbit,morph:{focus:{p:place(.781)},effort:{p:place(1)}}};
  };

  const dark=silver?'#4B3540':dye(hair,ink,.817);
  // Sculpt the arched ridge with a fine shaded bevel beneath the hairs.
  head.grid(42,10,(t,v)=>{
    const a=2*v-1,edge=smooth(.662,1,Math.abs(a));
    const depth=.056+(dense?.162:.078)*Math.sin(Math.PI*t)*(1-a*a);
    const pool=dye(hair,silver?'#FFFFFB':older?'#D6C7C2':'#85464B',
      (.028+.089*bell((v-.713)/.164))*smooth(.05,.572,t));
    return trace(t,a,depth,dye(pool,dark,edge));
  },false,s<0);
  for(let i=0;i<(dense?9:4);i++){
    const at=.032+.694*i/(dense?9:4);
    head.grid(13,1,(u,v)=>{
      const t=at+.247*u,offset=Math.sin(Math.PI*u)*(v-.5);
      const y=(i%2?.872:.156)-.838*u+.148*Math.sin(3.147*i+.4);
      const c=dye(hair,i%3===1?'#FFF5DE':dark,silver?.641:i%3===1?.096:.612);
      return trace(t,y+.093*offset,.091+(dense?.176:.081)*Math.sin(Math.PI*t)*(1-y*y),c);
    },false,s<0);
  }
  if(dense){
    head.grid(2,16,(u,v)=>{
      const x=.239+.329*v**2+(u-.5)*Math.sin(Math.PI*v)*.147;
      const at=(f:number)=>form.at(.094)(s*x,inner-.127+(1.149+.243*f)*v-.339*f);
      const c=dye(skin,ink,.776);
      return {p:at(0),c,art:skinInk,morph:{focus:{p:at(.731)},effort:{p:at(1)}}};
    },false,s<0);
  }
}

type Pose='rest'|'focus'|'effort'|'shut';
type Draw=(pose:Pose)=>Point;

function eye(head:Sculpt,form:Form,id:OpponentId,skin:string,s:number){
  const {lid:[inner,outer,level,slope,height,radius,lash],colour:[,iris,spark]}=eyes[id];
  const wing=lash>.153,wide=id==='specs',heavy=lash<.13;
  const span=outer-inner;
  const edge=(x:number,k:Pose)=>{
    const t=clamp((x-inner)/span),mid=level+slope*(t-.5);
    const arch=Math.sin(Math.PI*t);
    if(k==='shut'){
      const line=mid-.052+arch*(wide?.267:wing?-.221:-.157);
      return [line,line];
    }

    const rise=(k==='focus'?.212:k==='effort'?.268:0)*(t-.5);
    const open=height*(k==='focus'?.874:k==='effort'?1.178:1);
    const h=arch**(wide?.744:heavy?.829:.787);
    const high=.536+.286*(.413-t)-.097*t*t;
    const low=.497+.169*(t-.37)+.131*t*t;
    return [mid+rise+open*h*high,mid+rise-open*h*low];
  };
  const xy=(x:number,y:number,push:number)=>{
    const lens=.143*bell((x-2.16)/1.106)*bell((y-level)/.912);
    return form.at(.052+lens+push)(s*x,y);
  };
  const paint=(draw:Draw,c:Tint,art=orbit)=>({
    p:draw('rest'),c,art,morph:{
      attention:{p:draw('focus')},exert:{p:draw('effort')},blink:{p:draw('shut')}
    }
  });
  const warm=dye(skin,'#581C23',.661);
  head.grid(36,10,(u,v)=>{
    const x=mix(inner,outer,u);
    const shadow=.686*smooth(.593,.819,v)+.412*(2*u-1)**6;
    return paint(k=>{
      const [hi,lo]=edge(x,k);
      return xy(x,mix(lo,hi,v),0);
    },dye('#FFFEFC','#817488',shadow));
  },false,s<0);

  // Clip every chord at both gaze extremes. Store the common vertical
  // travel so adding a diagonal look cannot lift an iris above its lid.
  const centre=inner+span*(heavy?.48:.453);
  function chord(rx:number,ry:number,ox:number,oy:number,depth:number,
    pigment:(u:number,v:number)=>Tint,n=22,m=8) {
    const columns=Array.from({length:n+1},(_,i)=>{
      const q=Math.PI*i/n;
      const x=centre+ox-rx*Math.cos(q);
      const bound=(x:number)=>{
        const [hi,lo]=edge(x,'rest'),[fh,fl]=edge(x,'focus');
        const angle=.212*((x-inner)/span-.5);
        return {x,hi:Math.min(hi,fh-angle)-.021,lo:Math.max(lo,fl-angle)+.014};
      };
      return {mid:bound(x),left:bound(x-.437*s),right:bound(x+.437*s),dy:ry*Math.sin(q)};
    });

    head.grid(n,m,(u,v,i)=>{
      const {mid,left,right,dy}=columns[i];
      const y=level+oy+dy*(2*v-1)-.062;
      const limit=({x,hi,lo}:typeof mid)=>clamp(y+slope*(x-centre)/span,lo,hi);
      const h=limit(mid),l=limit(left),r=limit(right);
      const up=Math.min(height*.18,mid.hi-h,left.hi-l,right.hi-r);
      const down=Math.min(height*.18,h-mid.lo,l-left.lo,r-right.lo);
      const at=(y:number,x=mid.x)=>({p:xy(x,y,depth)});
      const t=(mid.x-inner)/span-.5;
      return {p:xy(mid.x,h,depth),c:pigment(u,v),art:orbit,morph:{
        gazeX:at(r,right.x),left:at(l,left.x),gazeY:at(h+up),down:at(h-down),
        attention:at(h+.212*t),exert:at(h+.268*t),blink:at(edge(mid.x,'shut')[0])
      }};
    },false,s<0);
  }
  const half=height*(heavy?.569:.633);
  chord(radius,half,0,0,.022,()=>ink);
  chord(radius-.068,half-.049,0,0,.042,cornea(s,(u,v)=>{
    const fibre=Math.cos(42*u+1.537*Math.sin(6*u));
    const pool=dye(iris,spark,smooth(.68,.139,v)+.229*fibre*(1-v));
    const depth=id==='blackout'?.463:.914;
    const sheen=dye(pool,'#FFF8EB',.461*bell((v-.17)/.117)*(1-(2*u-1)**2));
    return dye(sheen,ink,depth*smooth(.457,.983,v)+.374*(2*u-1)**4);
  }),26,12);
  chord(radius*(wide?.493:.386),half*.594,0,.065,.067,pupil,16,8);
  chord(radius*.291,height*.092,-s*radius*.409,.149,.087,catchlight,14,5);
  chord(radius*.116,height*.06,s*radius*.463,-.056,.089,()=>'#FFF7EE',9,4);
  chord(radius*.379,height*.037,0,-height*.298,.077,()=>dye(spark,'#FFF0ED',.524),13,3);

  // A deep upper lash, one soft crease and a thin lower lid all close
  // toward the same shut arc. The outer wing stays attached on a blink.
  for(const part of ['crease','lower','lash'] as const){
    const top=part==='lash',fold=part==='crease';
    head.grid(44,3,(u,v)=>{
      const t=top?u*(wing?1.136:1.031):fold?.048+.821*u:u;
      const x=inner+span*t,arch=Math.sin(Math.PI*u);
      const stroke=top?(.025+lash*smooth(.022,.653,u))*smooth(1,.838,u)
        :fold?(heavy?.073:.042)*arch:(heavy?.047:.027)*arch+.067*u**9;
      return paint(k=>{
        const [hi,lo]=edge(x,k);
        const y=fold?hi+.114+.173*arch:top?hi+Math.max(t-1,0)*(wing?2.72:1.66):lo;
        const dy=stroke*(2*v-(top?.49:1));
        return xy(x,y+dy,fold?.085:.119);
      },fold?warm:top?lashEdge(ink,u,v):dye(ink,skin,.064));
    },false,s<0);
  }
  if(wing)for(let i=0;i<4;i++){
    const a=2.588+i*.287;
    head.grid(14,1,(u,v)=>{
      const x=a+u*(.183+.045*i);
      return paint(k=>{
        const y=edge(a,k)[0]+.083+u*(.237+.051*i)+(2*v-1)*.069*(1-u);
        return xy(x,y,.131);
      },ink);
    },false,s<0);
  }
}

export function expressionEyes(head:Sculpt,form:Form,id:OpponentId,skin:string){
  const ribbon=id==='ren'||id==='rin'||id==='streamer'||id==='blackout'||id==='mimic';
  const {lid,colour}=eyes[id];
  for(const s of [-1,1]){
    eyebrow(head,form,id,skin,s,ribbon);
    if(ribbon)ribbonEye(head,form,s,skin,{
      lid:[...lid,eyes[id]===twin ? .297 : .5],colours:colour,shadow:id==='blackout' ? .463 : .93,
      corner:eyes[id]===twin?[.875,.761,.024,.058]:[.75,.65,0,0],
    });
    else eye(head,form,id,skin,s);
  }
}
