import { cast } from '../cast';
import { actFace } from '../expression';
import { clamp, mix, type Point } from '../mesh';
import { faceForm, sculptFace, type Form } from '../portrait';
import { Sculpt, dye, gold, ink, line, section, smooth, type Sample, type Tint } from '../sculpt';

export type Extended = 'freya'|'jiyeon'|'kira'|'luana'|'nadege'|'saran'|
  'roxy'|'ruby'|'jade'|'tala'|'defne'|'ish';

type Mouth = [half:number, top:number, opening:number, lift:number, slant:number];
type Fit = {
  cut:[cheek:number, jaw:number, chinY:number, chinZ:number, ridge:number];
  eye:[inner:number, outer:number, level:number, height:number, rake:number, blinkArc:number];
  brow:[inner:number, outer:number, arch:number, weight:number];
  smile:Mouth;
  effort:Mouth;
  action:'grin'|'shout'|'bite'|'firm';
};

// Reference space is the front drawing, +X on the athlete's left. The
// angle paintings determine the depth of the chin and the cheek turn.
const fits:Record<Extended,Fit>={
  freya:{
    cut:[.014,-.069,-.176,.087,.013], eye:[.779,3.742,-2.134,.856,.684,.046],
    brow:[-.115,.004,.061,.65], smile:[1.263,-5.067,.504,.053,.143],
    effort:[1.014,-5.157,.142,-.061,-.024], action:'firm'
  },
  jiyeon:{
    cut:[-.012,-.065,-.157,-.044,-.011], eye:[.81,3.645,-2.137,.793,.731,.008],
    brow:[-.199,-.025,.038,.98], smile:[1.101,-5.214,.096,.192,.094],
    effort:[1.478,-5.011,.819,.184,.041], action:'grin'
  },
  kira:{
    cut:[.023,.005,.013,.243,.039], eye:[.919,3.728,-2.016,.808,.016,-.039],
    brow:[.303,-.117,.218,1.62], smile:[1.014,-5.047,.112,-.251,.029],
    effort:[1.251,-5.095,.438,.216,.098], action:'grin'
  },
  luana:{
    cut:[.046,-.011,.105,-.066,-.026], eye:[.844,3.669,-2.087,.851,.748,.738],
    brow:[-.127,.087,.126,1.17], smile:[1.512,-4.945,.871,.102,.092],
    effort:[1.302,-4.558,1.91,-.113,.036], action:'shout'
  },
  nadege:{
    cut:[.049,.017,-.271,.107,.109], eye:[.793,3.803,-2.188,.776,.438,-.029],
    brow:[-.574,-.159,.052,1.33], smile:[.839,-5.13,.108,-.153,-.024],
    effort:[1.167,-4.61,2.022,-.207,-.018], action:'shout'
  },
  saran:{
    cut:[.015,-.042,-.207,.171,.067], eye:[.705,3.676,-2.138,.931,.965,.054],
    brow:[-.537,.056,-.06,1.21], smile:[1.137,-5.199,.084,.055,.167],
    effort:[1.323,-4.91,.912,-.036,.147], action:'bite'
  },
  roxy:{
    cut:[.012,-.051,-.086,-.014,.018], eye:[.875,3.703,-2.059,.988,.604,.731],
    brow:[-.038,.029,.141,1.11], smile:[1.524,-4.948,.892,.031,-.046],
    effort:[1.436,-4.535,1.946,.047,-.073], action:'shout'
  },
  ruby:{
    cut:[.038,.007,-.128,.095,.052], eye:[.827,3.74,-2.13,.954,.779,.104],
    brow:[-.228,.048,.027,1.23], smile:[1.321,-5.111,.152,.127,-.037],
    effort:[1.363,-4.586,1.954,.059,.026], action:'shout'
  },
  jade:{
    cut:[.054,-.001,.203,-.123,-.099], eye:[.741,3.691,-2.128,1.203,.917,.21],
    brow:[-.172,.028,.005,1.14], smile:[1.398,-5.063,.653,.252,.129],
    effort:[1.496,-5.036,.707,.201,.058], action:'grin'
  },
  tala:{
    cut:[.049,-.038,.162,-.067,-.082], eye:[.841,3.739,-2.158,1.143,.48,.054],
    brow:[.014,-.024,.117,.86], smile:[1.028,-5.134,.114,.136,.174],
    effort:[.836,-5.139,.085,-.058,-.024], action:'firm'
  },
  defne:{
    cut:[-.019,-.073,-.266,.025,.038], eye:[.873,3.728,-2.081,.786,.433,.09],
    brow:[-.053,-.084,.19,.9], smile:[1.162,-5.155,.135,.121,.142],
    effort:[1.461,-5.053,.626,.197,.084], action:'grin'
  },
  ish:{
    cut:[-.006,-.059,-.086,-.062,-.036], eye:[.788,3.648,-2.116,.895,.844,.023],
    brow:[-.24,.04,.024,1.05], smile:[1.284,-5.106,.383,.161,.113],
    effort:[1.24,-4.996,.556,-.074,.036], action:'bite'
  }
};

const bell=(t:number)=>Math.exp(-t*t);
function formFor({cut:[cheek,jaw,chinY,chinZ,ridge]}:Fit):Form {
  const base=faceForm(false);
  // Keep the cranial vault, hairline and ear sockets in the shared space.
  const cuts=base.cuts.map(([y,w,f,b])=>{
    const turn=smooth(-2.39,-6.38,y);
    const width=1+cheek*bell((y+3.54)/1.42)*smooth(-.61,-2.65,y)+jaw*turn;
    return [y+chinY*turn,w*width,f+chinZ*turn,b+chinZ*turn*turn];
  });
  const planes=(x:number,y:number)=>base.planes(x,y)+ridge*bell(x/.37)*bell((y+3.88)/.65)
    +.102*bell((Math.abs(x)-2.314)/1.507)*bell((y+2.139)/1.02);
  // Match the orbital cross section in sculptFace, including its shallow
  // outer corner. Project every key back onto the same skin as the neutral.
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    const eye=bell((y+2.09)/1.24)*smooth(.12,.44,c);
    return (b+f)*.5+(f-b)*.5*c**(.646-.372*eye)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

// Use the expression painter's clipped iris chords, lashes, whites, brows
// and signed gaze targets. Work on the drawing plane before projecting the
// complete stack, so the wing, tear duct and blink close on the same curve.
class PortraitInk extends Sculpt {
  constructor(private head:Sculpt, private id:Extended, private form:Form) { super(); }

  override grid(cols:number,rows:number,read:Parameters<Sculpt['grid']>[2],wrap=false,flip=false) {
    const {head,id,form}=this,fit=fits[id];
    const [a,b,level,height,rake,blink]=fit.eye;
    const [inner,outer,arch,weight]=fit.brow;
    const stern=id==='nadege'||id==='saran';
    const irisScale=id==='saran'?.726:id==='nadege'?.899:id==='jade'||id==='tala'?1.054:1;
    // The pupil is the single dark inset in the expression painter's
    // coloured chord stack. Discriminate it once per stroke, before dyeing.
    const center=read(.5,.5,Math.floor(cols/2),Math.floor(rows/2));
    const eye=!!center.morph?.blink,iris=!!center.morph?.gazeX;
    const pupil=iris && center.c==='#250F18';
    const pool=iris && Array.isArray(center.c) && center.c[0]<.72;
    const dot=pupil && id==='tala';
    head.grid(cols,rows,(u,v,i,j)=>{
      const mark=read(u,v,i,j),keys=mark.morph!;
      const side=Math.sign(mark.p[0]);
      const onFace=([x,y,depth]:Point,key?:string):Point=>{
        if(!eye){
          const hook=stern?smooth(.224,.006,v):0;
          const rise=mix(inner,outer,v)+Math.sin(Math.PI*v)*(arch+(1-2*u)*(weight-1)*.09)
            +.158*hook-(stern?.098*smooth(.54,.117,v):0);
          const drawIn=stern?.157*smooth(.564,.04,v):0;
          return form.at(depth)(x-side*drawIn,y+rise);
        }
        // Scale about each gaze target, preserving the signed excursion.
        // At closure all chord points return to the unmodified lash arc.
        if(iris && key!=='blink' && irisScale!==1){
          const cx=side*2.092+(key==='gazeX'?.462:key==='left'?-.462:0);
          const cy=-1.989+(key==='gazeY'?.25:key==='down'?-.25:0);
          x=mix(cx,x,irisScale);
          if(stern)y=mix(cy,y,irisScale);
        }
        // A steep lid otherwise clips the pupil on a diagonal look. Keep
        // the bottom edge seated and reserve some headroom for the glance.
        if(iris && key!=='blink' && (stern || id==='tala')){
          y-=(key==='gazeY'?.152:.062)*smooth(-2.546,-2.178,y);
        }
        const t=(Math.abs(x)-.83)/2.85,rel=clamp(t)-.5;
        let px=mix(a,b,t);
        const sharp=fit.action==='firm'||fit.action==='grin';
        const stretch=key==='exert' ? (sharp?.731:stern?.823:1) : 1;
        let py=level+(y+2.11-.6*rel)*height*stretch+rake*rel;
        if(key==='blink')py+=blink*Math.sin(Math.PI*clamp(t));
        if(key==='exert' && (sharp||stern))py+=(id==='kira'?.717:.186)*rel;
        if(pupil && key!=='blink'){
          // Tala's bright four-point pupil follows the same clipping and
          // gaze channels as the surrounding violet iris.
          const dx=Math.cos(Math.PI*u);
          px-=(dot?.151:stern?-.012:.024)*dx;
          if(dot){
            py-=.297*height*stretch*Math.sin(Math.PI*u)*(2*v-1)*Math.sqrt(Math.abs(dx));
          }
        }
        return form.at(depth)(side*px,py);
      };
      if(!eye && id==='kira')mark.c=mark.p[2]>.08?'#FFFDF9':'#E5CAC4';
      if(!eye && id==='freya' && mark.p[2]>.08)mark.c=dye(cast.freya.brow,cast.freya.base,.48);
      mark.p=onFace(mark.p);
      for(const [key,target] of Object.entries(keys))target.p=onFace(target.p,key);
      if(dot)mark.c='#FFF9FF';
      if(pool){
        // The red eye stays on Ish's physical right through either turn.
        const color=id==='ish' && side<0 ? {iris:'#AA185B',sparkle:'#FF48AC'} : cast[id];
        const light=id==='roxy'?dye(color.sparkle,gold,.46):color.sparkle;
        const tint=dye(color.iris,light,.94*smooth(.735,.04,v));
        const glint=smooth(.289+.032*Math.cos(u*24),.004,v)*(1-.52*Math.abs(2*u-1));
        mark.c=dye(dye(tint,'#FFF7F4',.59*glint),'#20111F',smooth(.505,.93,v)+.46*(2*u-1)**4);
      }
      return mark;
    },wrap,flip);
  }

  // actFace separates the mouth from the orbital ink with its surface
  // slide. Give that slide the athlete's own neutral, focus and effort cuts.
  override slide(surface:Form['z']) {
    this.head.slide(surface,()=>mouth(this.head,this.id,this.form));
  }
}

function mouth(head:Sculpt,id:Extended,form:Form) {
  const {smile,effort,action}=fits[id],shout=action==='shout';
  const neutralTeeth=cast[id].smile==='grin'||id==='ish';
  const focus:Mouth=[id==='saran'?.638:smile[0]*.821,-5.153,.098,id==='saran'?-.152:-.077,.019];
  const pose=(key:Mouth,s:number,v:number,push:number):Point=>{
    const [half,top,h,lift,slant]=key,k=Math.max(0,1-s*s);
    const bite=key===effort && action==='bite',cry=key===effort && shout;
    const x=half*s*(bite?1-.091*(v*2-1)**2:1)+slant*.464*k;
    const edge=bite?Math.max(0,1-s**6)**.41:cry?k**.648:k**.867;
    const bow=key===smile && id==='kira'?.042*bell((Math.abs(s)-.261)/.17):0;
    const corners=bite?.5*h*(1-edge):cry?.273*s**10:0;
    const y=top+lift*s*s+slant*s+bow-corners-v*(.021+h*edge);
    return form.at(push)(x,y);
  };
  const lip=(s:number,v:number,pressure:number,push:number,c:Tint,active:Tint,art:Point=line):Sample=>({
    p:pose(smile,s,v,push),c,art,morph:{
      focus:{p:pose(focus,s,v,push),c:'#55232C'},
      effort:{p:pose(effort,s,pressure,push),c:active}
    }
  });
  head.grid(44,20,(u,v)=>{
    const s=u*2-1;
    const gums=dye('#341525','#792935',smooth(.32,.597,v));
    const tongue=dye('#C34A59','#FF9A92',v);
    const inner=dye(gums,tongue,smooth(.492,.55,v-.154*s*s+.018*Math.cos(14*u)));
    const rim=Math.max(smooth(.903,.974,v),smooth(.865,.943,Math.abs(s)));
    const c=dye(ink,'#84413F',.68*smooth(.61,.91,v)*(1-s**4));
    return lip(s,v,v,.024,c,shout?dye(inner,ink,rim):ink);
  },false,true);
  // Keep the seam of the bite shaded, with a short hard upper row on
  // open calls. Ruby shows two pointed canines as she opens her mouth.
  head.grid(40,10,(u,v)=>{
    const s=(2*u-1)*.881,side=Math.abs(s);
    const rim=.71*smooth(.58,.88,side)+.61*smooth(.277,.011,v);
    const crease=Math.abs(v-.514+.025*s+.039*Math.sin(26*s));
    const enamel=dye('#FFFDF8','#938394',rim+.49*smooth(.109,.002,crease)*smooth(.244,.827,side));
    const seam=smooth(.138,.012,crease)*(.052+.53*smooth(.196,.80,side));
    const bite=dye(enamel,'#6E5968',seam);
    const canine=id==='ruby'?.209*Math.max(0,1-Math.abs(side-.611)*9.1):0;
    const worn=.117+(.741+.049*Math.cos(7.18*u))*v;
    const active=shout?.061+(.135+.113*side**4+canine)*v:worn;
    return lip(s,worn,active,.04,neutralTeeth?enamel:ink,
      action==='firm'?ink:action==='bite'?bite:enamel,[1,0,-1]);
  },false,true);
  head.grid(24,3,(u,v)=>{
    const edge=(key:Mouth)=>{
      const [x,y]=pose(key,.494*(u-.5),1,0);
      return form.at(.046)(x,y-.092-v*.075*Math.sin(Math.PI*u));
    };
    return {p:edge(smile),c:dye('#B96257','#FFF0DF',v),art:[.74,1,0],
      morph:{focus:{p:edge(focus)},effort:{p:edge(effort)}}};
  },false,true);
}

// The right brow hooks into a single fine fold on Nadège. Saran's two
// creases press down together, with a higher peak on her physical left.
function furrows(head:Sculpt,id:Extended,form:Form,skin:string) {
  if(id!=='nadege' && id!=='saran')return;
  for(const side of id==='nadege'?[-1]:[-1,1]){
    head.grid(1,13,(u,v)=>{
      const width=.033*Math.sin(Math.PI*v)*(2*u-1);
      const x=side*(.237+.217*(1-v)**5+.117*v*v)+width;
      const y=-1.771+v*(1.062+side*.114);
      const fold=(stress:number)=>form.at(.044)(x+side*stress*(v-.35)*.113,y-stress*(.523-.254*v));
      return {p:fold(0),c:dye(skin,ink,.59),art:[.71,1,0],
        morph:{focus:{p:fold(.669)},effort:{p:fold(1),c:dye(skin,ink,.78)}}};
    });
  }
}

export function portrait(id:Extended,head:Sculpt,skin:string) {
  const form=formFor(fits[id]);
  sculptFace(head,false,skin,form,true);
  if(id==='roxy')head.disc(-2.89,-3.166,.216,.213,form.at(.042),'#361926');
  if(id==='kira'){
    for(const side of [-1,1])for(const [x,y,r] of [
      [1.75,-3.021,.043],[2.041,-3.236,.06],[2.41,-3.114,.052],[2.66,-3.391,.074],
      [2.914,-3.035,.059],[3.12,-3.266,.036],[2.219,-3.564,.032],[3.27,-3.052,.036]
    ])head.disc(side*x,y+side*.045*Math.sin(6*x),r,r*.87,form.at(.039),'#FFDECE',[.87,1,0]);
  }
  furrows(head,id,form,skin);
  const flat:Form={...form,at:push=>(x,y)=>[x,y,push]};
  actFace(new PortraitInk(head,id,form),false,flat,{...cast[id],smile:'level'});
}
