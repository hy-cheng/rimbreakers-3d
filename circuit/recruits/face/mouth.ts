import type { Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { dye, line, smooth, type Sample, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Mouth, Portrait } from './portraits';
import { moustache } from './whiskers';

const dark='#33131E',enamel:Point=[1,0,-1];

// The dipped cupid's bow, chin shadow and broken glint travel along the
// same underlying surface as the tooth line and its expression targets.
export function lips(head:Sculpt,form:Form,fit:Portrait,skin:string){
  const {smile,effort,call,laugh,set,clench=0,rouge=0,finish:[,tint,volume,gloss]}=fit;
  const focus:Mouth=[set[0],Math.min(-5.177,smile[1]-.043),.084,set[1],fit.drive?effort[4]*.63:smile[4]*.25];
  const quiet=smile[2]<.195;
  const position=(key:Mouth,t:number,edge:number,rise=0,push=0):Point=>{
    const [half,y,h,lift,tilt]=key;
    const x=half*t+.567*tilt*(1-t*t);
    const grin=key===smile&&!quiet;
    const bite=key===effort&&!call&&(!fit.drive||h>.24);
    const width=bite?(fit.drive?2.4+2.9*smooth(.32,.94,h):5.3):grin?2.938+2.362*clench:2.254;
    const shape=Math.max(0,1-Math.abs(t)**width)**(bite?.512:grin?.684-.172*clench:.684);
    const returnAtCorner=(grin?.167+.149*clench:bite?.316:.211)*h*t**8;
    const base=y+lift*t*t+tilt*t-returnAtCorner;
    const bow=(.021+.043*gloss)*Math.exp(-85*(Math.abs(t)-.171)**2);
    return form.at(push)(x,base+.53*bow-(.022+h*shape)*edge+rise);
  };
  function vertex(at:(key:Mouth)=>Point,c:Tint,pressed:Tint=c,open:Tint=c,art:Point=line):Sample{
    return {p:at(smile),c,art,morph:{focus:{p:at(focus),c:pressed},effort:{p:at(effort),c:open}}};
  }
  const peach=dye(skin,tint,.41+.374*gloss+.351*rouge);
  const rose=dye(peach,skin,.24-.189*gloss-.107*rouge);
  const deep=dye(peach,dark,.393+.246*gloss);
  const draw=()=>{
    head.grid(48,16,(u,v)=>{
      const t=2*u-1;
      const throat=dye('#280F1D','#A83649',.649*smooth(.219,.696,v));
      const tongue=dye('#C94A5C','#FC9285',smooth(.571,.94,v));
      const light=smooth(.569,.697,v-.272*t*t+.028*Math.sin(17*u));
      const rim=Math.max(smooth(.894,.972,v),smooth(.778,.976,Math.abs(t)));
      const voice=dye(dye(throat,tongue,light),dark,rim);
      return vertex(k=>position(k,t,v,0,.056),laugh?voice:dark,dark,call?voice:dark);
    },false,true);
    head.grid(42,10,(u,v)=>{
      const t=(2*u-1)*.922,a=Math.abs(t);
      const shade=.573*smooth(.661,.965,a)+.469*smooth(.336,0,v);
      const tooth=fit.expressionBias===undefined?dye('#FFFEFD','#826878',shade):
        dye('#FFF7E8','#986162',.72*smooth(.61,.945,a)+.46*smooth(.42,.09,v));
      const gnash=.123+.632*smooth(.248,.752,a);
      const bite=dye(tooth,'#806177',gnash*smooth(.148,.017,Math.abs(v-.562+.024*Math.sin(u*21))));
      // Collapse the enamel strip as the lips close. Retain enough
      // enamel colour to keep the teeth bright halfway into a call.
      const inside=dye(tooth,dark,.347);
      return vertex(k=>{
        const speaking=k===smile?laugh:k===effort&&call;
        const closed=k===focus||k===smile&&quiet||k===effort&&fit.drive&&effort[2]<.24;
        const canine=fit.lowerTeeth?.119*Math.exp(-234*(a-.664)**2):0;
        const edge=closed?.44:speaking?.074+.203*v+(.084*t**4+canine)*v:.104+.746*v+.044*Math.sin(11*u)*v;
        return position(k,t,edge,0,.083);
      },quiet?inside:laugh?tooth:bite,inside,call?tooth:bite,enamel);
    },false,true);
    if(fit.lowerTeeth){
      head.grid(29,4,(u,v)=>{
        const t=1.424*(u-.5),rim=Math.sin(u*Math.PI);
        const tooth=dye('#FFFDF6','#805A63',.647*(1-rim)+.235*v);
        return vertex(k=>{
          const edge=k===focus?.547:.938-.122*(1-v)*rim+.042*t*t;
          return position(k,t,edge,0,.092);
        },tooth,dark,tooth,enamel);
      },false,true);
    }
    for(const lower of [false,true]){
      head.grid(42,7,(u,v)=>{
        const t=u*2-1,wide=Math.sin(u*Math.PI);
        const peak=Math.exp(-63*(Math.abs(t)-.237)**2);
        const h=volume*wide*(lower?1.297:.576+.333*peak+rouge*.241);
        const glow=Math.sin(Math.PI*v);
        const c=lower?dye(rose,skin,v*(.891-.627*rouge)):dye(deep,skin,v*(.442-.291*rouge));
        const shade=dye(c,dark,(lower?.21:.381)*smooth(.307,0,v));
        return vertex(k=>{
          const dy=h*(v-.037)*(lower?-1:1);
          const dz=.069+wide*(lower?.132:.103)*glow;
          return position(k,t,+lower,dy,dz);
        },shade,shade,shade,[.639,1,0]);
      },false,lower);
    }
    head.grid(23,2,(u,v)=>{
      const t=(u-.579)*(.6+.23*gloss),h=volume*(1.378+.357*v*Math.sin(Math.PI*u));
      return vertex(k=>position(k,t,1,-h,.057),dye(deep,skin,.277));
    },false,true);
    if(gloss>.12)for(const [x,w] of [[-.137,.208],[.141,.048]]){
      head.grid(16,2,(u,v)=>{
        const t=x+w*(2*u-1),h=volume*(.646+.19*(v-.5)*Math.sin(Math.PI*u));
        return vertex(k=>position(k,t,1,-h,.219),dye(rose,'#FFF7ED',.117+.679*gloss));
      },false,true);
    }
  };
  // The shared slide lookup spans 3.75 units. Wider grins keep their
  // analytically projected corner targets throughout the transition.
  if(Math.max(smile[0],effort[0],set[0])<=1.875)head.slide(form.z,draw);
  else draw();
  if(fit.beard)moustache(head,form,fit,[smile,focus,effort],position);
}
