import type { Material } from 'three';
import { sculptWoman, type WomanFit } from '../../toon/atelier/women';
import { blush } from '../recruits/face/details';
import { cheekStrokes, complexion } from './complexion';
import { expressionEyes } from './eyes';
import { expressionLips, type Lips } from './lips';
import { mix, type Point } from '../../toon/heads/mesh';
import { faceForm, type Form } from '../../toon/heads/portrait';
import { Sculpt, dye, line, section, smooth, type Brush } from '../../toon/heads/sculpt';
import type { OpponentId } from '../lineup';

type Jaw=[cheek:number,jaw:number,chin:number,floor:number,depth:number,nose:number];
type Fit=Lips&{jaw:Jaw};
// The sisters share a face and eye colour. Rin wears the asymmetric grin.
const twin:WomanFit={
  size:.99,socket:[2.21,-1.94,.395,.49,1.12,.93],brows:[.29,.184,.057],brow:'#20151B',iris:'#AB4610',light:'#FF9326',lash:'#311A29',lip:'#B4503C',
};
const women={
  ren:twin,
  rin:{...twin,socket:[2.21,-1.94,.35,.42,1.08,.93],brows:[.31,.181,-.077],mood:'smirk'},
  streamer:{size:.975,socket:[2.38,-2.12,.36,.18,1.26,.96],brows:[.34,.205,.138],brow:'#9C244B',iris:'#A90E52',light:'#FF61AC',lash:'#311A29',lip:'#AC4546',mood:'call'},
  blackout:{size:1.025,socket:[2.32,-1.84,.485,.64,1.21],brows:[.19,.25,-.078],brow:'#24181C',iris:'#02BBD9',light:'#67FFFF',lash:'#311A29',lip:'#9E333F'},
} satisfies Partial<Record<OpponentId,WomanFit>>;
export const blackoutEyes=women.blackout;
export const isWoman=(id:OpponentId):id is keyof typeof women=>Object.hasOwn(women,id);
export type LocalFaceId=Exclude<OpponentId,keyof typeof women>;

// +X is the athlete's left. The asymmetric grins use that same sign in
// both cameras.
const faces:Record<LocalFaceId,Fit>={
  kahuna:{
    jaw:[4.651,4.334,2.391,-7.321,5.261,.571],
    smile:[2.19,-4.773,1.09,.38,-.195],effort:[1.773,-4.66,1.552,.077,-.096],
  },
  mimic:{
    jaw:[3.83,2.8,.53,-7.34,4.86,-.04],
    smile:[1.586,-5.042,.733,.347,.148],effort:[1.42,-4.96,.77,.136,.153],
  },
  landlord:{
    jaw:[4.752,4.531,2.496,-7.574,5.341,.775],
    smile:[1.914,-5.07,.112,.397,-.268],effort:[1.541,-4.872,.764,.023,-.101],
  },
  specs:{
    jaw:[3.91,3.024,.755,-7.176,4.75,.047],
    smile:[1.796,-4.816,1.131,.248,-.045],effort:[1.46,-4.568,1.86,-.195,.063],
  },
  'unc-brace':{
    jaw:[4.438,4.191,1.926,-7.471,5.162,.853],
    smile:[1.397,-5.532,.128,-.371,-.024],effort:[1.561,-5.39,.41,-.14,.021],
  },
  'unc-afro':{
    jaw:[4.136,3.586,1.44,-7.491,5.145,.686],
    smile:[1.536,-5.311,.124,-.407,.02],effort:[1.416,-5.139,.692,-.301,-.027],
  },
  'unc-towel':{
    jaw:[4.412,4.251,2.434,-7.477,5.331,.747],
    smile:[1.588,-5.045,.122,-.468,.004],effort:[1.529,-4.889,.668,-.153,.027],
  },
};

const bell=(x:number)=>Math.exp(-x*x);
function features(id:LocalFaceId,[cheek,jaw,chin,floor,depth,nose]:Jaw):Form {
  const base=faceForm(false),broad=nose>.4;
  const square=id==='unc-towel',blunt=id==='unc-brace'||id==='landlord';
  const forehead=id==='unc-brace'?.785:id==='landlord'?.763:1;
  const dome=base.cuts.filter(([y])=>y>=-1.2).map(([y,w,f,b])=>[
    y>1.67?1.67+(y-1.67)*forehead:y,w,f,b,
  ]);
  // Keep the ear seats and cranial vault in the shared hair space. A
  // separate chin shelf can project forward below the lips on a turn.
  const cuts=[
    [floor,.009,depth-.259,depth-.294],
    [floor+.077,(square?.824:.615)*chin,depth-.08,depth-(broad?1.491:.841)],
    [floor+.245,chin,depth,depth-(broad?2.72:1.542)],
    [mix(floor,-5.38,.351),mix(chin,jaw,square?.461:.316),depth+.032,broad?.951:1.91],
    [mix(floor,-5.38,.611),mix(chin,jaw,broad?.813:.644),mix(depth,5.11,.4),broad?-.461:.28],
    [-5.71,mix(chin,jaw,.889),mix(depth,5.207,.74),-.76],
    [-5.38,jaw,5.193,-1.54],[-4.94,mix(jaw,cheek,.228),5.24,-2.89],
    [-4.15,mix(jaw,cheek,.637),5.149,-4.48],[-3.3,cheek,5.17,-5.31],
    [-2.18,mix(cheek,4.5,.494),5.17,-5.96],...dome
  ];
  const planes=(x:number,y:number)=>{
    const u=Math.abs(x);
    const h=y+3.88;
    if(!broad){
      const recess=.177*bell((u-1.52)/.58)*bell((y+5.24)/.49);
      return base.planes(x,y)+nose*bell(x/.562)*bell(h/.731)+recess;
    }
    // Replace the young face's needle ridge with a longer bridge, broad
    // alae and a distinct lower plane. The side view sets the tip depth.
    const old=.795*Math.max(0,1-Math.abs(h)/(h<0?.78:1.31))*Math.exp(-u/(.274+Math.max(0,h)*.12));
    const radius=id==='landlord'?1.238:blunt?.948:square?.736:.838;
    const tip=(blunt?1.311:square?.984:.943)*bell(u/radius)*bell((h-.137)/(blunt?.614:.503));
    const bridge=(.483+.197*nose)*bell(u/(radius*.728))*bell((h-.866)/1.137);
    const wing=.419*bell((u-radius*.924)/.41)*bell((h+.148)/.273);
    const brow=.467*bell((u-1.84)/1.51)*bell((y+1.047)/.478);
    const cheek=(id==='unc-afro'?.681:.512)*bell((u-2.59)/1.214)*bell((y+3.339)/.583);
    const hollow=(id==='unc-afro'?.598:.347)*bell((u-2.62)/.933)*bell((y+4.923)/.867);
    const chin=(square?.414:blunt?.247:.149)*bell(u/1.861)*bell((y+6.574)/.666);
    const fold=(square||id==='unc-afro'?.239:.136)*bell((u-1.347+.532*(y+4.361))/.258)*bell((y+4.913)/.871);
    return base.planes(x,y)-old+tip+bridge+wing+nose*(brow+cheek-hollow)+chin-fold;
  };
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    const orbit=bell((y+2.09)/1.24)*smooth(.12,.44,c);
    return (b+f)*.5+(f-b)*.5*c**(.646-.372*orbit)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

function age(id:LocalFaceId,head:Sculpt,form:Form,skin:string){
  const older=id.startsWith('unc-'),stern=older||id==='landlord';
  const deep=dye(skin,'#33101D',.897),soft=dye(skin,'#5A1920',.713);
  for(const s of [-1,1]){
    const stroke=(path:Brush[],shade=soft)=>head.stroke(path.map(([x,y,r])=>[s*x,y,1.237*r]),form.at(.052),shade,line);
    if(stern||id==='kahuna'){
      const wide=id==='landlord'?1.31:id==='unc-brace'?1.137:1;
      stroke([[.225,-4.204,.004],[.536*wide,-4.126,.081],[.827*wide,-4.171,.064],[.982*wide,-4.286,.002]],deep);
      stroke([[.979*wide,-3.807,.001],[1.115*wide,-4.12,.044],[.955*wide,-4.354,.002]]);
      stroke([[1.068,-2.827,.002],[2.133,-2.853,.028],[2.936,-2.591,.003]]);
      stroke([[3.179,-2.355,.002],[3.538,-2.331,.039],[3.811,-2.496,.003]]);
      if(id==='kahuna'||id==='landlord'){
        stroke([[1.71,-4.052,.001],[2.266,-4.317,.047],[2.452,-4.84,.013],[2.371,-5.082,.001]]);
      }
    }
    if(!stern)continue;
    stroke([[.09,-1.726,.001],[.263,-1.007,.052],[.529,-.586,.057],[.776,-.227,.002]],deep);
    stroke([[.367,-.418,.004],[.295,-.029,.029],[.528,.446,.001]]);
    stroke([[1.035,-4.31,.007],[1.716,-4.88,.055],[1.934,-5.821,.002]],deep);
    stroke([[1.168,-.13,.004],[1.683,.069,.04],[2.401,.27,.008]]);
    if(!older)continue;
    stroke([[.969,-5.997,.002],[.254,-6.124,.045],[.103,-6.076,.003]]);
    stroke([[3.321,-3.178,.004],[3.041,-3.312,.068],[2.628,-3.423,.001]]);
    stroke([[1.217,-2.51,.006],[1.664,-2.945,.034],[2.56,-3.121,.031],[3.193,-2.95,.002]]);
    stroke([[3.072,-2.663,.002],[3.458,-2.573,.043],[3.92,-2.941,.001]],deep);
    stroke([[3.385,-3.331,.004],[2.857,-3.832,.046],[2.637,-4.372,.001]]);
    stroke([[2.169,-5.673,.001],[2.472,-5.174,.038],[2.419,-4.697,.001]]);
  }
  if(stern)for(const y of [1.21,1.83]){
    head.stroke([[-2.762,y+.426,.002],[-1.36,y,.047],[0,y-.246,.041],
      [1.167,y-.106,.046],[2.802,y+.487,.001]],form.at(.039),soft);
  }
}

export function headScale(id:OpponentId){
  return id==='kahuna'?1.2:id==='landlord'?1.18:1;
}

export function portrait(id:OpponentId,head:Sculpt,skin:string,material?:Material):Form {
  if(isWoman(id)){
    const fit=women[id],form=sculptWoman(head,skin,fit,material);
    if(id==='streamer'){
      const tone=dye(skin,'#6B2626',.46);
      for(const s of [-1,1])cheekStrokes(head,form,s,tone,fit.size);
    }else if(id==='ren'||id==='rin'){
      // Match the hatching and highlight on Ren's signed portrait.
      const bright=dye(skin,'#FFEDDA',.396-.127*.209);
      for(const s of [-1,1])blush(head,form,skin,s,bright,fit.size);
    }
    return form;
  }
  const fit=faces[id],form=features(id,fit.jaw);
  complexion(id,head,form,skin);
  age(id,head,form,skin);
  expressionEyes(head,form,id,skin,headScale(id),material);
  expressionLips(head,id,skin,form,fit);
  return form;
}
