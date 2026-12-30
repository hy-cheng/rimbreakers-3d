import type { Material } from 'three';
import { mensEyes, type EyeProfile } from '../../toon/atelier/eyes';
import { mix, type Point } from '../../toon/heads/mesh';
import { curve, dye, smooth, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { Form } from '../../toon/heads/portrait';
import type { LocalFaceId } from './faces';

type Fit={
  socket:EyeProfile;
  brow:[inner:number,peak:number,tail:number,width:number,lift:number];
  colour:[brow:string,iris:string,light:string];
};

const eyes:Record<LocalFaceId,Fit>={
  mimic:{socket:[2.34,-2.09,.46,.5,1.31,.96],
    brow:[-1.087,-.442,-.683,.134,.077],colour:['#96849B','#6C36AA','#D6B2FF']},
  specs:{socket:[2.25,-2.12,.035,-.68,.9,.78],
    brow:[.128,-.294,-.766,.183,.127],colour:['#341D1C','#773716','#FF9245']},
  kahuna:{socket:[2.19,-1.88,.295,.35,1.23,.91],
    brow:[-1.071,.106,-.376,.376,-.142],colour:['#2B1B1D','#71311A','#EB8C3D']},
  landlord:{socket:[2.12,-2.1,.335,.65,1.26,.89],
    brow:[-1.076,.047,-.373,.331,-.318],colour:['#241A1A','#64351E','#D07034']},

  'unc-brace':{socket:[2.32,-2.01,.475,.23,1.19,.84],
    brow:[-1.263,-.047,-.411,.391,.079],colour:['#F4ECE7','#63351F','#BD774A']},
  'unc-afro':{socket:[2.09,-2.13,.44,.13,1.15,.87],
    brow:[-1.286,-.163,-.596,.326,-.089],colour:['#F1EBE0','#713817','#EF9248']},
  'unc-towel':{socket:[2.29,-1.93,.34,.54,1.11,.83],
    brow:[-1.124,-.098,-.409,.304,.104],colour:['#48444B','#452A22','#CA7448']},
};

const ink='#190D18',skinInk:Point=[.83,1,0],orbit:Point=[1,0,-3];
const bell=(t:number)=>Math.exp(-t*t);

function eyebrow(head:Sculpt,form:Form,id:LocalFaceId,skin:string,s:number,ribbon:boolean){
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

export function expressionEyes(head:Sculpt,form:Form,id:LocalFaceId,skin:string,scale:number,material?:Material){
  for(const s of [-1,1])eyebrow(head,form,id,skin,s,id==='mimic');
  const {socket,colour}=eyes[id];
  mensEyes(head,form,skin,socket,colour,material,scale);
}
