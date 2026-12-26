import { actFace } from '../../toon/heads/expression';
import { eyes, type Eyes } from '../../toon/heads/men/eyes';
import { mouth, type Mouth } from '../../toon/heads/men/mouth';
import { mix, type Point } from '../../toon/heads/mesh';
import { faceForm, sculptFace, type Form } from '../../toon/heads/portrait';
import { Sculpt, dye, line, section, smooth, type Brush } from '../../toon/heads/sculpt';
import type { OpponentId } from '../lineup';

type Jaw=[cheek:number,jaw:number,chin:number,floor:number,depth:number,nose:number];
type Liner={iris:string;glint:string;brow:string;opening:number;rake:number;arch:number};
type Fit={jaw:Jaw;eyes:Eyes|Liner;smile:Mouth['smile'];effort:Mouth['effort']};
const twin:Fit={
  jaw:[4,2.97,.69,-7.23,4.86,.03],
  eyes:{iris:'#A54D1A',glint:'#FF9324',brow:'#21151D',opening:.765,rake:.833,arch:-.079},
  smile:[1.126,-5.206,.084,-.028,.021],effort:[1.331,-5.015,.59,.066,-.046],
};

// +X is the athlete's left. The asymmetric grins use that same sign in
// both cameras. The twins have the same bone structure and eye colour.
const faces:Record<OpponentId,Fit>={
  ren:twin, rin:{...twin,smile:[1.302,-5.069,.529,.26,-.127]},
  kahuna:{
    jaw:[4.61,4.29,2.136,-7.237,5.21,.64],
    eyes:{lid:[.94,3.68,-2.13,.34,.646,.354],brow:[-1.21,-.21,-.66,.677,.327,-.211]},
    smile:[2.19,-4.773,1.09,.38,-.195],effort:[1.773,-4.66,1.552,.077,-.096],
  },
  mimic:{
    jaw:[3.83,2.8,.53,-7.34,4.86,-.04],
    eyes:{iris:'#723F9A',glint:'#E7A5FF',brow:'#746279',opening:.713,rake:.704,arch:-.24},
    smile:[1.586,-5.042,.733,.347,.148],effort:[1.42,-4.96,.77,.136,.153],
  },
  streamer:{
    jaw:[4.07,3.01,.738,-7.194,4.82,.084],
    eyes:{iris:'#425080',glint:'#48FFFF',brow:'#9F214F',opening:.904,rake:.612,arch:.148},
    smile:[1.684,-4.72,1.417,.197,.097],effort:[1.481,-4.49,1.903,-.072,.021],
  },
  blackout:{
    jaw:[3.98,3.181,.889,-7.267,5.012,.177],
    eyes:{iris:'#03B8E4',glint:'#75FFFF',brow:'#1C111B',opening:.711,rake:.697,arch:-.016},
    smile:[1.197,-5.136,.109,.119,-.101],effort:[1.31,-4.952,.731,.137,-.095],
  },
  landlord:{
    jaw:[4.659,4.405,2.234,-7.574,5.231,.762],
    eyes:{lid:[.91,3.671,-2.104,.176,.589,.329],brow:[-1.237,-.112,-.663,.623,.318,-.341]},
    smile:[1.914,-5.07,.112,.397,-.268],effort:[1.541,-4.872,.764,.023,-.101],
  },
  specs:{
    jaw:[3.91,3.024,.755,-7.176,4.75,.047],
    eyes:{lid:[.862,3.576,-2.114,.098,1.559,.53],brow:[.014,-.431,-.966,.597,.192,.121]},
    smile:[1.796,-4.816,1.131,.248,-.045],effort:[1.46,-4.568,1.86,-.195,.063],
  },
  'unc-brace':{
    jaw:[4.438,4.191,1.926,-7.471,5.162,.853],
    eyes:{lid:[.803,3.597,-2.087,.404,.747,.392],brow:[-1.253,-.113,-.586,.637,.302,.057]},
    smile:[1.397,-5.532,.128,-.371,-.024],effort:[1.561,-5.39,.41,-.14,.021],
  },
  'unc-afro':{
    jaw:[4.136,3.586,1.44,-7.491,5.145,.686],
    eyes:{lid:[.737,3.571,-2.17,.291,.695,.353],brow:[-1.405,-.423,-.843,.624,.237,-.06]},
    smile:[1.536,-5.311,.124,-.407,.02],effort:[1.416,-5.139,.692,-.301,-.027],
  },
  'unc-towel':{
    jaw:[4.412,4.251,2.434,-7.477,5.331,.747],
    eyes:{lid:[.776,3.543,-2.145,.491,.735,.361],brow:[-1.354,-.382,-.73,.634,.265,.104]},
    smile:[1.588,-5.045,.122,-.468,.004],effort:[1.529,-4.889,.668,-.153,.027],
  },
};

const bell=(x:number)=>Math.exp(-x*x);
function features(id:OpponentId,[cheek,jaw,chin,floor,depth,nose]:Jaw):Form {
  const base=faceForm(false),broad=nose>.4;
  const square=id==='unc-towel',blunt=id==='unc-brace'||id==='landlord';
  const forehead=id==='unc-brace'?.785:id==='landlord'?.887:1;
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
    if(!broad)return base.planes(x,y)+nose*bell(x/.562)*bell(h/.731);
    // Replace the young face's needle ridge with a longer bridge, broad
    // alae and a distinct lower plane. The side view sets the tip depth.
    const old=.795*Math.max(0,1-Math.abs(h)/(h<0?.78:1.31))*Math.exp(-u/(.274+Math.max(0,h)*.12));
    const radius=id==='landlord'?1.064:blunt?.867:square?.669:.774;
    const tip=(blunt?1.148:square?.996:.937)*bell(u/radius)*bell((h-.137)/(blunt?.561:.462));
    const bridge=(.493+.207*nose)*bell(u/(radius*.728))*bell((h-.866)/1.137);
    const wing=.419*bell((u-radius*.924)/.41)*bell((h+.148)/.273);
    const brow=.467*bell((u-1.84)/1.51)*bell((y+1.047)/.478);
    const cheek=.44*bell((u-2.59)/1.214)*bell((y+3.339)/.583);
    const hollow=.271*bell((u-2.62)/.933)*bell((y+4.923)/.867);
    const chin=square?.31*bell(u/1.77)*bell((y+6.574)/.666):0;
    return base.planes(x,y)-old+tip+bridge+wing+nose*(brow+cheek-hollow)+chin;
  };
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    const orbit=bell((y+2.09)/1.24)*smooth(.12,.44,c);
    return (b+f)*.5+(f-b)*.5*c**(.646-.372*orbit)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

// Draw the shared clipped irises, lashes and expression keys on a flat
// plane. Project every key onto its own fitted lid before interpolation.
class Makeup extends Sculpt {
  constructor(private face:Sculpt,private form:Form,private style:Liner){super();}
  override grid(cols:number,rows:number,read:Parameters<Sculpt['grid']>[2],wrap=false,flip=false){
    const {form,style}=this;
    this.face.grid(cols,rows,(u,v,i,j)=>{
      const mark=read(u,v,i,j);
      const lid=!!mark.morph?.blink;
      const project=([x,y,push]:Point)=>{
        const t=(Math.abs(x)-.83)/2.85;
        const h=lid?-2.11+(y+2.11-.6*(t-.5))*style.opening+style.rake*(t-.5):
          y+style.arch+.101*Math.sin(Math.PI*t);
        return form.at(push)(x,h);
      };
      mark.p=project(mark.p);
      for(const target of Object.values(mark.morph!))target.p=project(target.p);
      return mark;
    },wrap,flip);
  }
  // The lip pass uses the independent expression cuts below.
  override slide(){}
}

class SilverBrow extends Sculpt {
  constructor(private face:Sculpt){super();}
  override grid(cols:number,rows:number,read:Parameters<Sculpt['grid']>[2],wrap=false,flip=false){
    this.face.grid(cols,rows,(u,v,i,j)=>{
      const mark=read(u,v,i,j);
      if(mark.morph?.focus&&mark.art?.[2]===-3){
        mark.c=dye('#634E51','#FFF9F0',smooth(0,.433,v));
        const press=smooth(2.316,.429,Math.abs(mark.p[0]));
        mark.morph.focus.p[1]-=.164*press;
        mark.morph.effort!.p[1]-=.21*press;
      }
      return mark;
    },wrap,flip);
  }
}

// The streamer is already speaking in the idle key. Keep that open arc
// as she looks around, then close it with the same focused breath key.
class OpenSmile extends Sculpt {
  constructor(private face:Sculpt,private form:Form){super();}
  override slide(surface:Form['z'],draw:()=>void){this.face.slide(surface,draw);}
  override grid(cols:number,rows:number,read:Parameters<Sculpt['grid']>[2],wrap=false,flip=false){
    this.face.grid(cols,rows,(u,v,i,j)=>{
      const mark=read(u,v,i,j),open=mark.morph!.effort!;
      mark.c=open.c!;
      if(mark.art?.[2]===-1){
        const [x,y]=mark.p;
        mark.p=this.form.at(.042)(x,mix(y,open.p[1],.84));
      }
      return mark;
    },wrap,flip);
  }
}

function age(id:OpponentId,head:Sculpt,form:Form,skin:string){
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

export function portrait(id:OpponentId,head:Sculpt,skin:string){
  const fit=faces[id],style=fit.eyes,form=features(id,fit.jaw);
  sculptFace(head,false,skin,form,true);
  age(id,head,form,skin);
  if('iris' in style){
    const flat:Form={...form,at:push=>(x,y)=>[x,y,push]};
    actFace(new Makeup(head,form,style),false,flat,{
      iris:style.iris,sparkle:style.glint,brow:style.brow,base:style.brow,low:style.brow,
      shine:style.glint,face:'angular',smile:'level'
    });
  }else{
    const silver=id==='unc-brace'||id==='unc-afro';
    eyes(silver?new SilverBrow(head):head,id==='specs'?'kai':'bo',skin,form,style);
  }
  const call=id==='streamer'||id==='specs'||id==='kahuna';
  const lip=id==='landlord'?'teo':id==='kahuna'||id==='specs'?'kai':'bo';
  mouth(id==='streamer'?new OpenSmile(head,form):head,lip,skin,form,{smile:fit.smile,effort:fit.effort,call});
  return form;
}
