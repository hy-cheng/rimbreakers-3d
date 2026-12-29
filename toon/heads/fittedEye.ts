import { cast } from './cast';
import type { Extended } from './extended/portraits';
import { clamp, mix, type Point } from './mesh';
import type { Form } from './portrait';
import { dye, gold, skinTone, smooth, type Sculpt, type Tint } from './sculpt';

export type EyeId='dani'|'amara'|'mina'|'camille'|'soraia'|Extended;
type Fit=[inner:number,width:number,level:number,rise:number,height:number,
  radius:number,wing:number,blinkArc:number];
// Measured in the same model space as Val's atelier lids. Keep the low
// canthal tilt at rest, with higher smiling closures for the rounder eyes.
const fits:Record<EyeId,Fit>={
  dani:   [.994,2.40,-2.168,.082,1.130,.649,.390,.54],
  amara:  [1.04,2.48,-2.143,.169,.960,.603,.527,.06],
  mina:   [1.02,2.42,-2.157,.128,.975,.625,.474,.09],
  camille:[1.06,2.41,-2.144,.045,.888,.621,.452,.04],
  soraia: [.978,2.39,-2.163,.122,1.105,.638,.397,.41],
  freya:  [.986,2.46,-2.149,.135,.949,.613,.450,.10],
  jiyeon: [1.03,2.36,-2.154,.146,.906,.607,.462,.06],
  kira:   [1.09,2.35,-2.083,.009,.920,.610,.381,.02],
  luana:  [1.04,2.34,-2.118,.138,1.019,.634,.404,.58],
  nadege: [1.02,2.51,-2.196,.090,.881,.570,.483,.04],
  saran:  [.941,2.45,-2.151,.203,.968,.550,.513,.08],
  roxy:   [1.06,2.35,-2.106,.093,1.051,.636,.392,.57],
  ruby:   [1.03,2.43,-2.152,.159,1.002,.623,.489,.11],
  jade:   [.952,2.43,-2.146,.177,1.145,.664,.405,.26],
  tala:   [1.04,2.39,-2.171,.072,1.126,.667,.399,.09],
  defne:  [1.07,2.37,-2.119,.057,.893,.608,.474,.11],
  ish:    [1.01,2.36,-2.132,.167,.965,.620,.468,.07],
};
const pi=Math.PI,bell=(x:number)=>Math.exp(-x*x);
const eyeArt:Point=[1,0,-3];

export function fittedEye(head:Sculpt,id:EyeId,s:number,form:Form,skin:string) {
  const [x0,w,level,rise,height,radius,wing,blinkArc]=fits[id];
  const {z}=form,at=(x:number,y:number,d:number)=>form.at(d)(x,y);
  const color=id==='ish'&&s<0?{iris:'#AA185B',sparkle:'#FF48AC'}:cast[id];
  const light=id==='roxy'?dye(color.sparkle,gold,.46):color.sparkle;
  const limbal=dye('#2f1729',color.iris,.17),glint=dye(light,'#fff5d9',.68);
  const lid=(t:number,k:number)=>{
    const a=Math.sin(t*pi),base=level+rise*(t-.5);
    const arch=a**.63*(.415+.084*t)+.018*smooth(.2,.64,t)*a;
    const hi=base+height*arch,lo=base-height*(.369+.085*t)*a**.98;
    const tilt=(t-.58)*.294;
    if(k===1)return [hi+tilt-.092*a,lo+tilt+.053*a];
    if(k===2)return [hi+tilt+.054*a,lo+tilt-.051*a];
    if(k===3)return [lo+blinkArc*a,lo+blinkArc*a];
    return [hi,lo];
  };
  const dome=(t:number,y:number,d:number)=>at(s*(x0+w*t),y,d+.026+.196*Math.sin(pi*t)*bell((y+2.1)/.93));
  // Each rim carries a rounded skin fold and a separate wet edge. The inner
  // seam of both folds follows the same two canthi throughout a blink.
  for(const part of ['white','top','bottom','lash'] as const){
    head.grid(48,part==='lash'?3:10,(u,v)=>{
      const a=Math.sin(pi*u),upper=part==='top';
      const pose=(k:number)=>{
        const [hi,lo]=lid(u,k);
        if(part==='white')return dome(u,mix(lo,hi,v),0);
        if(part==='lash')return dome(u,hi+(.289*v-.05)*(.13+.84*u+.39*a),.118+.034*v);
        const y=upper?hi+v*(.386+.46*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.063+.069*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],z(p[0],y)-.012,distance**2);
        return p;
      };
      const c=part==='white'?dye('#fffaf3','#906e80',.54*smooth(.55,1,v)+.19*(1-a))
        :part==='lash'?dye('#311A29','#72323A',.52*v+.21*bell((u-.79)/.17)):dye(skin,'#aa5148',upper?.27+.39*bell((v-.83)/.09):.34*v*v);
      return {p:pose(0),c,art:part==='white'||part==='lash'?eyeArt:skinTone,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
      }};
    },false,s<0);
  }
  // Taper the liner beyond the outer corner. Its root follows the lid
  // through the blink and its tip stays pinned to the temple.
  head.grid(22,4,(u,v)=>{
    const pose=(k:number)=>{
      const t=.956+.044*Math.min(1,u*3);
      const y=lid(t,k)[0]+(.306*v-.048)*(1-u)+.124*u+.162*u*u;
      return at(s*(x0+w*.956+wing*u),y,.18-.128*u);
    };
    return {p:pose(0),c:'#281319',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // A short second lash at the turn, rooted in the animated liner.
  head.grid(10,2,(u,v)=>{
    const pose=(k:number)=>{
      const t=.863+.087*u;
      return at(s*(x0+w*t+.17*u),lid(t,k)[0]+.124+.257*u+.093*v*(1-u),.189-.087*u);
    };
    return {p:pose(0),c:'#552231',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  head.grid(28,2,(u,v)=>{
    const t=.57+.43*u;
    const pose=(k:number)=>dome(t,lid(t,k)[1]+(v-.5)*.036*Math.sin(pi*u),.102);
    return {p:pose(0),c:'#854840',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // Vertical chords keep the iris and both catchlights beneath the same lid.
  function iris(dx:number,dy:number,rx:number,ry:number,d:number,paint:(a:number,b:number)=>Tint) {
    head.grid(rx>.3?54:16,rx>.3?32:8,(u,v)=>{
      const a=-Math.cos(pi*u),b=(2*v-1)*Math.sin(pi*u);
      const pose=(k:number,h=0,j=0)=>{
        const t=clamp((.467*w+rx*a+dx+.31*h*s)/w),[hi,lo]=lid(t,k);
        return dome(t,clamp(level+.055+ry*b+dy+.194*j,lo,hi),d);
      };
      return {p:pose(0),c:paint(a,b),art:eyeArt,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)},
        gazeX:{p:pose(0,1)},left:{p:pose(0,-1)},gazeY:{p:pose(0,0,1)},down:{p:pose(0,0,-1)}
      }};
    },false,s<0);
  }
  iris(0,0,radius,radius+.023,.033,(a,b)=>{
    const r=Math.hypot(a,b),theta=Math.atan2(b,a);
    const fibers=.068*Math.sin(31*theta+3*r)+.039*Math.cos(53*theta-6*r);
    const honey=dye(color.iris,light,smooth(.28,-.55,b)+fibers);
    const glow=dye(honey,glint,.85*bell((r-.71)/.147)*smooth(-.21,-.65,b));
    const pool=dye(glow,limbal,smooth(.832,.984,r)+smooth(.401,.302,r)+.93*smooth(-.14,.46,b));
    // Tala's four-point light is part of the iris and follows every gaze.
    if(id==='tala'){
      const star=Math.sqrt(Math.abs(a))+.81*Math.sqrt(Math.abs(b));
      return dye(pool,'#fff9ff',smooth(.61,.44,star));
    }
    return pool;
  });
  iris(-.276*s,.057,.111,.082,.063,()=>'#fffdf5');
  iris(.315*s,-.215,.059,.042,.061,()=>'#fff6dc');
}
