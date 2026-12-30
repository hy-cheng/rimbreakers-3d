import type { Material } from 'three';
import type { MensHero } from '../../roster';
import { faceForm, type Form } from '../portrait';
import { clamp, mix, tau, type Point } from '../mesh';
import { dye, rgb, section, skinTone, smooth, type Sculpt } from '../sculpt';
import { details, whiskers } from './details';
import { eyes, type Eyes } from './eyes';
import { mouth, type Mouth } from './mouth';

export type Man = MensHero;
export type Fit = {
  cut:[cheek:number,jaw:number,chin:number,floor:number,projection:number];
  nose:[tip:number,length:number,width:number];
  crownScale?:number;
  eyes:Eyes;
  mouth:Mouth;
};

// Read +X as the athlete's left, including the brow hardware and the high
// corner of a grin. Keep the shared vault, ear seat and band line at rest.
const fits:Record<Man,Fit>={
  ari:{
    cut:[4.16,3.51,1.425,-7.39,5.285],nose:[-3.75,1.06,.45],
    eyes:{socket:[2.16,-1.98,.205,.29,1.07,.92],brow:[-1.15,-.48,-.79,.71,.224,-.072]},
    mouth:{smile:[1.718,-4.868,.911,.24,-.087],effort:[1.535,-4.88,.98,-.021,.045],call:false}
  },
  teo:{
    cut:[4.26,3.84,1.72,-7.57,5.374],nose:[-3.82,1.19,.56],
    eyes:{socket:[2.43,-2.03,.055,.48,1.11,.94],brow:[-1.22,-.44,-.72,.74,.273,-.042]},
    mouth:{smile:[1.658,-5.025,.329,.195,-.078],effort:[1.489,-4.75,1.48,-.162,-.036],call:true}
  },
  dante:{
    cut:[4.05,3.26,1.09,-7.32,4.98],nose:[-3.82,1.125,.34],
    eyes:{socket:[2.27,-1.94,.02,.53,.96,.99],brow:[-.879,-.621,-.973,.593,.178,.068]},
    mouth:{smile:[1.172,-5.132,.079,.127,.071],effort:[1.31,-5.007,.569,.026,-.045],call:false}
  },
  kai:{
    cut:[4.04,3.19,.885,-7.135,4.85],nose:[-3.67,.941,.305],
    eyes:{socket:[2.11,-2.22,.385,.18,1.16,.91],brow:[-1.325,-.44,-.82,.722,.174,.095]},
    mouth:{smile:[1.791,-4.872,.922,.099,.172],effort:[1.496,-4.568,1.835,-.255,.026],call:true}
  },
  malik:{
    cut:[4.235,3.764,1.595,-7.51,5.367],nose:[-3.85,1.09,.528],
    eyes:{socket:[2.38,-2.09,.18,.43,1.08,.94],brow:[-1.25,-.47,-.873,.662,.236,.036]},
    mouth:{smile:[1.736,-4.911,.936,.181,-.116],effort:[1.431,-4.698,1.629,-.132,.028],call:true}
  },
  rio:{
    cut:[4.103,3.236,.97,-7.205,4.91],nose:[-3.72,1.027,.421],
    eyes:{socket:[2.33,-2.24,.34,.34,1.17,.89],brow:[-1.313,-.35,-.89,.718,.202,.095]},
    mouth:{smile:[1.72,-4.859,1.058,.238,.125],effort:[1.535,-4.653,1.587,-.106,.076],call:true}
  },
  bo:{
    cut:[4.219,3.71,1.41,-7.282,5.16],nose:[-3.817,1.176,.371],
    eyes:{socket:[2.09,-2.04,.115,.56,1.13,.95],brow:[-1.292,-.432,-.816,.676,.247,-.084]},
    mouth:{smile:[1.318,-5.149,.091,.132,-.159],effort:[1.23,-5.071,.455,-.102,.061],call:false}
  },
  kenzo:{
    cut:[4.035,3.205,1.046,-7.337,4.935],nose:[-3.784,1.11,.409],
    eyes:{socket:[2.22,-2.09,.365,.31,1,.91],brow:[-1.189,-.602,-.922,.764,.188,-.047]},
    mouth:{smile:[1.415,-4.989,.526,.172,-.129],effort:[1.328,-4.914,.683,-.033,.067],call:false}
  },
  zane:{
    cut:[4.078,3.35,.982,-7.181,4.94],nose:[-3.744,1.033,.349],
    eyes:{socket:[2.23,-2.18,.365,.04,.96,.88],brow:[-1.275,-.378,-.814,.713,.207,.096]},
    mouth:{smile:[1.631,-4.873,.891,.21,.128],effort:[1.507,-4.817,1.027,.146,.107],call:false}
  }
};

const bell=(x:number)=>Math.exp(-x*x);
const vault=faceForm(false).cuts.filter(([y])=>y>=-1.2);
function turn(c:number,y:number) {
  if(c<=0)return c;
  const orbit=bell((y+2.09)/1.215)*smooth(.13,.46,c);
  return c**(.653-.296*orbit);
}

// The jaw turns under the mouth into the throat. Its broadest part is at
// the hinge, with a short lower plane leading into each fitted chin.
function formFor({crownScale=1,cut:[cheek,jaw,chin,floor,projection],nose:[tip,length,width]}:Fit):Form {
  const cuts=[
    [floor,.01,projection-.421,projection-.452],
    [floor+.076,chin*.676,projection-.176,projection-.968],
    [floor+.263,chin,projection-.018,projection-2.265],
    [-6.678,mix(chin,jaw,.354),projection+.033,1.644],
    [-6.232,mix(chin,jaw,.624),projection-.081,.592],
    [-5.814,jaw-.365,5.077+.31*(projection-4.87),-.633],
    [-5.292,jaw,5.218,-1.921],
    [-4.956,mix(jaw,cheek,.235),5.218,-2.846],
    [-4.17,mix(jaw,cheek,.643),5.136,-4.458],
    [-3.3,cheek,5.17,-5.31],
    [-2.18,4.21+.614*(cheek-4.02),5.17,-5.96],...vault.map(([y,...rest])=>[y>0?y*crownScale:y,...rest])
  ];
  const planes=(x:number,y:number)=>{
    const u=Math.abs(x),h=y-tip;
    const ridge=Math.max(0,1-Math.abs(h)/(h<0?.665:1.748));
    const bridge=length*ridge*Math.exp(-u/(width+.084*Math.max(0,h)))
      +.223*bell(u/.558)*bell((h-.218)/1.165);
    const wing=.125*bell((u-width*.92)/.277)*bell((h+.152)/.235);
    const socket=(.361*smooth(.098,1.221,u)+.487*smooth(2.58,4.02,u))*bell((y+2.06)/1.303);
    const brow=.115*bell((u-2.02)/1.31)*bell((y+.954)/.51);
    const bone=.154*bell((u-2.639)/1.27)*bell((y+3.421)/.732);
    // Wrap each lip around the dental arch. A flat mouth projects to a
    // sliver at a signed profile, even if the grin is wide from the front.
    const lip=(.145*bell((y+4.926)/.235)+.139*bell((y+5.689)/.263)
      +.169*bell((y+5.167)/.689)-.174*bell((y+6.074)/.221))*bell(u/1.194);
    const hollow=.795*smooth(.173,2.146,u)*bell((y+5.137)/1.064);
    return bridge+wing-socket+brow+bone+lip-hollow;
  };
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    return (b+f)*.5+(f-b)*.5*turn(c,y)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

function skinSurface(head:Sculpt,id:Man,skin:string,form:Form) {
  const root=rgb(skin),dark=dye(skin,'#5C1B24',.507);
  const lit=dye(root,'#FFEEDF',root[0]<.54?.022:.058);
  const shade=whiskers(id,form);
  // Keep the nose ridge on the centre column. Reserve most rings for the
  // lips, lids and lower edge of the beard, with fewer under the hair.
  const rows=108;
  const rings=Array.from({length:rows+1},(_,j)=>{
    const y=j<=84?mix(form.cuts[0][0],.5,j/84):mix(.5,form.cuts[form.cuts.length-1][0],(j-84)/(rows-84));
    return section(form.cuts,y);
  });
  head.grid(136,rows,(u,_v,i,j)=>{
    const [y,w,f,b]=rings[j],a=(u-.5)*tau;
    const angle=a-.453*Math.sin(a),c=Math.cos(angle),x=w*Math.sin(angle),ax=Math.abs(x);
    const z=(b+f)*.5+(f-b)*.5*turn(c,y)+form.planes(x,y)*smooth(.06,.4,c);
    const warmth=.245*bell((ax-2.58)/1.1)*bell((y+3.42)/.525);
    const brow=.483*bell((ax-1.94)/1.74)*bell((y+1.55)/.72);
    const cheek=.177*bell((ax-3.067)/.847)*bell((y+4.21)/.764);
    const shadow=(warmth+brow+cheek)*smooth(.13,.63,c)+.525*smooth(.34,-.71,c);
    const tone=dye(dye(root,lit,clamp(c)),dark,shadow);
    return shade([x,y,z],tone,i,j);
  },true);
}

function noseInk(head:Sculpt,form:Form,{nose:[y,,w]}:Fit,skin:string) {
  const fold=dye(skin,'#441421',.789),rim=dye(skin,'#631F20',.459);
  head.grid(9,14,(u,v)=>{
    const band=Math.sin(v*Math.PI),x=.021+band*(.025+u*w*1.23);
    return {p:form.at(.025)(x,y-.532+1.316*v),c:dye(rim,skin,u),art:skinTone};
  });
  for(const s of [-1,1]){
    head.stroke([[s*w*.38,y-.252,.002],[s*w*.78,y-.196,.039],
      [s*w*1.176,y-.227,.027],[s*w*1.39,y-.315,.001]],form.at(.037),fold);
  }
  head.stroke([[.016,y-.018,.001],[.036,y-.189,.026],[.093,y-.347,.011],[.142,y-.401,.002]],
    form.at(.046),fold);
  head.stroke([[-.061,y+.441,.002],[-.071,y+.19,.036],[-.102,y+.078,.028],[-.124,y+.06,.002]],
    form.at(.042),dye(skin,'#FFF4D7',.652));
}

export function portrait(id:Man,head:Sculpt,skin:string,material?:Material,fit:Fit=fits[id]) {
  const form=formFor(fit);
  skinSurface(head,id,skin,form);
  noseInk(head,form,fit,skin);
  details(head,id,skin,form);
  eyes(head,id,skin,form,fit.eyes,material);
  mouth(head,id,skin,form,fit.mouth);
  return form;
}
