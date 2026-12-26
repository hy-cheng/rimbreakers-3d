import { mix, type Point } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import { curve, dye, line, smooth, type Sample, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { OpponentId } from '../lineup';

type Key=[radius:number,y:number,open:number,raise:number,tilt:number];
export type Lips={smile:Key;effort:Key};
const dark='#32141D',enamel:Point=[1,0,-1];

// Keep the cupid's bow, tooth line and corners on one moving surface.
// The tongue on an open call and the lower lip on a frown carry the
// expression when the pose is small or one side is turned away.
export function expressionLips(head:Sculpt,id:OpponentId,skin:string,form:Form,{smile,effort}:Lips){
  const call=id==='streamer'||id==='specs'||id==='kahuna';
  const talking=id==='streamer',stern=id.startsWith('unc-');
  const landlord=id==='landlord',gloss=talking||id==='blackout';
  const light=id==='ren'||id==='rin'||id==='mimic';
  const quiet=smile[2]<.14;
  const focus:Key=[smile[0]*(stern?.929:.783),stern?smile[1]-.074:-5.177,
    .104,stern?-.36:landlord?.114:-.095,smile[4]*.216];
  const position=(key:Key,t:number,edge:number,rise:number,push:number):Point=>{
    const [half,y,h,lift,tilt]=key;
    const x=half*t+.567*tilt*(1-t*t);
    const grin=key===smile&&!quiet;
    const bite=key===effort&&!call;
    const width=bite?5.3:grin?2.938:2.254;
    const shape=Math.max(0,1-Math.abs(t)**width)**(bite?.512:.684);
    const returnAtCorner=(grin?.167:bite?.316:.211)*h*t**8;
    const base=y+lift*t*t+tilt*t-returnAtCorner;
    const bow=(gloss?.064:light?.038:.018)*Math.exp(-85*(Math.abs(t)-.171)**2);
    return form.at(push)(x,base+.53*bow-(.022+h*shape)*edge+rise);
  };
  function vertex(at:(key:Key)=>Point,c:Tint,pressed:Tint=c,open:Tint=c,art:Point=line):Sample{
    return {p:at(smile),c,art,morph:{focus:{p:at(focus),c:pressed},effort:{p:at(effort),c:open}}};
  }
  const peach=dye(skin,'#A42642',gloss?.723:light?.436:.264);
  const rose=dye(peach,skin,.391);
  const deep=dye(peach,dark,gloss?.699:.417);
  head.slide(form.z,()=>{
    head.grid(48,16,(u,v)=>{
      const t=2*u-1;
      const throat=dye('#280F1D','#A83649',.649*smooth(.219,.696,v));
      const tongue=dye('#C94A5C','#FC9285',smooth(.571,.94,v));
      const light=smooth(.569,.697,v-.272*t*t+.028*Math.sin(17*u));
      const rim=Math.max(smooth(.894,.972,v),smooth(.778,.976,Math.abs(t)));
      const voice=dye(dye(throat,tongue,light),dark,rim);
      return vertex(k=>position(k,t,v,0,.056),talking?voice:dark,dark,call?voice:dark);
    },false,true);
    head.grid(42,10,(u,v)=>{
      const t=(2*u-1)*.922,a=Math.abs(t);
      const shade=.573*smooth(.661,.965,a)+.469*smooth(.336,0,v);
      const tooth=dye('#FFFEFD','#826878',shade);
      const gnash=.123+.632*smooth(.248,.752,a);
      const bite=dye(tooth,'#806177',gnash*smooth(.148,.017,Math.abs(v-.562+.024*Math.sin(u*21))));
      return vertex(k=>{
        const speaking=k===smile?talking:k===effort&&call;
        const edge=speaking?.074+.203*v+.084*v*t**4:k===focus?.44:.104+.746*v+.044*Math.sin(11*u)*v;
        return position(k,t,edge,0,.083);
      },quiet?dark:talking?tooth:bite,dark,call?tooth:bite,enamel);
    },false,true);
    const volume=gloss?.296:light?.237:landlord?.363:stern?.372:.199;
    for(const lower of [false,true]){
      head.grid(42,7,(u,v)=>{
        const t=u*2-1,wide=Math.sin(u*Math.PI);
        const peak=Math.exp(-63*(Math.abs(t)-.237)**2);
        const h=volume*wide*(lower?1.297:.576+.333*peak);
        const glow=Math.sin(Math.PI*v);
        const c=lower?dye(rose,skin,v*.891):dye(deep,skin,v*.442);
        const shade=dye(c,dark,(lower?.21:.381)*smooth(.307,0,v));
        return vertex(k=>{
          const dy=h*(v-.037)*(lower?-1:1);
          const dz=.069+wide*(lower?.132:.103)*glow;
          return position(k,t,+lower,dy,dz);
        },shade,shade,shade,[.639,1,0]);
      },false,lower);
    }
    if(id!=='unc-afro'){
      head.grid(23,2,(u,v)=>{
        const t=(u-.579)*(gloss?.777:.613),h=volume*(1.378+.357*v*Math.sin(Math.PI*u));
        return vertex(k=>position(k,t,1,-h,.057),deep);
      },false,true);
    }
    if(gloss||light||landlord)for(const [x,w] of [[-.137,.208],[.141,.048]]){
      head.grid(16,2,(u,v)=>{
        const t=x+w*(2*u-1),h=volume*(.646+.19*(v-.5)*Math.sin(Math.PI*u));
        return vertex(k=>position(k,t,1,-h,.219),dye(rose,'#FFF7ED',gloss?.586:.223));
      },false,true);
    }
    if(landlord)for(const side of [-1,1]){
      // Sweep a full, two-part moustache over the upper lip. The points
      // at each corner travel with his smirk and return into the beard.
      function whiskers(k:Key){
        const [x,y]=position(k,.956*side,0,0,0);
        const base=(a:number,r:number)=>{
          const [x,y]=position(k,a*side,0,0,0);
          return [x*side,y+.079,y+.079+r,0];
        };
        return [base(.003,.189),base(.294,.451),base(.646,.497),
          base(.879,.421),[x*side+.056,y+.041,y+.339,.262],
          [x*side+.024,y-.278,y-.209,.474],[x*side-.164,y-.599,y-.621,.519],
          [1.327,-5.778,-5.889,.503],[1.328,-6.25,-6.257,.441]];
      }
      const rows=new Map([smile,effort,focus].map(k=>[k,whiskers(k)]));
      head.grid(44,9,(u,v)=>{
        const root=.147*Math.sin(29*v-8*u+side)+.112*Math.cos(137*u+.612*v);
        const hair=dye('#1E151D','#4C3E3F',.167+.48*v+root);
        return vertex(k=>{
          const [x,y,top,out]=curve(rows.get(k)!,u);
          return form.at(.111+.156*Math.sin(Math.PI*v))(side*(x+out*v),mix(y,top,v)+root*.084);
        },hair,hair,hair,[.672,0,.076]);
      },false,side<0);
    }
  });
}
