import { mix, type Point } from '../mesh';
import type { Form } from '../portrait';
import { curve, dye, ink, line, smooth, type Sample, type Sculpt, type Tint } from '../sculpt';
import { beardTone } from './details';
import type { Man } from './portraits';

type Lip=[half:number,y:number,opening:number,lift:number,tilt:number];
export type Mouth={smile:Lip;effort:Lip;call:boolean};

export function mouth(head:Sculpt,id:Man,skin:string,form:Form,{smile,effort,call}:Mouth) {
  const quiet=smile[2]<.14,trim=id==='malik';
  const focus:Lip=[smile[0]*.744,-5.118,.091,-.058,smile[4]*.164];
  const position=(key:Lip,t:number,v:number,push:number)=>{
    const [half,y,h,lift,tilt]=key,active=key===effort,bite=active&&!call;
    const grin=key===smile&&!quiet,wide=id==='kai'||id==='zane'||id==='malik';
    const x=t*half+(1-t*t)*tilt*.497;
    const taper=bite?Math.max(0,1-t**6)**.449:grin?
      Math.max(0,1-Math.abs(t)**(wide?3.021:2.417))**.599:Math.max(0,1-t*t)**.689;
    const edge=bite?.481*h*(1-taper):active?.25*t**8:grin?.174*h*t**8:0;
    const top=y+lift*t*t+tilt*t-edge;
    return form.at(push)(x,top-v*(.024+h*taper));
  };
  function painted(at:(key:Lip)=>Point,c:Tint,pressed:Tint,open:Tint,art:Point=line):Sample {
    return {p:at(smile),c,art,morph:{focus:{p:at(focus),c:pressed},effort:{p:at(effort),c:open}}};
  }
  // The enamel, shadow on the lower lip and moustache travel along the
  // same convex skin as the oral opening between the three expression keys.
  head.slide(form.z,()=>{
    head.grid(44,16,(u,v)=>{
      const t=u*2-1;
      const tongue=dye('#AF3D52','#FF9285',v);
      const throat=dye('#2E1523','#832739',smooth(.282,.637,v));
      const inner=dye(throat,tongue,smooth(.512,.573,v-.175*t*t+.029*Math.sin(15*u)));
      const rim=Math.max(smooth(.876,.967,Math.abs(t)),smooth(.887,.974,v));
      const rest=quiet?ink:dye(ink,'#8D5246',.623*smooth(.628,.922,v)*(1-t**4));
      return painted(key=>position(key,t,v,.026),rest,'#4D2026',call?dye(inner,ink,rim):ink);
    },false,true);
    head.grid(42,10,(u,v)=>{
      const t=(u*2-1)*.921,side=Math.abs(t);
      const crease=Math.abs(v-.52+.032*Math.sin(22*u)+.028*t);
      const shade=.69*smooth(.705,.941,side)+.489*smooth(.266,.01,v);
      const enamel=dye('#FFFDF9','#8A8495',shade);
      const notch=smooth(.139,.009,crease)*(.111+.815*smooth(.247,.779,side));
      const bite=dye(enamel,'#6E4955',notch);
      const grin=dye(enamel,'#755E66',notch*(id==='kai'||id==='zane'?.991:.562));
      return painted(key=>{
        const row=key===focus?.451:key===effort&&call?.077+(.139+.113*side**4)*v:
          .116+(.758+.034*Math.sin(7.7*u))*v;
        return position(key,t,row,.042);
      },quiet?ink:grin,quiet?ink:grin,call?enamel:bite,[1,0,-1]);
    },false,true);
    head.grid(22,3,(u,v)=>{
      const c=dye(dye(skin,'#681F26',.665),skin,v*.597);
      return painted(key=>{
        const [x,y]=position(key,.711*(u-.5),1,0);
        return form.at(.041)(x,y-.112-(.016+v*.128)*Math.sin(Math.PI*u));
      },c,c,c,[.812,1,0]);
    },false,true);
    if(id!=='ari'&&id!=='teo'&&!trim)return;
    const dense=id==='teo',thickness=trim?.113:dense?.237:.176;
    for(const s of [-1,1]){
      // The corner travels with the lip, then tapers into the beard.
      // Match both the pigment and the light response along the return.
      const sweep=(key:Lip)=>{
        const half=key[0],height=(t:number)=>position(key,s*t,0,0)[1];
        const crest=(t:number,w:number)=>{
          const x=t*half,y=height(t)+.082+.059*Math.sin(3.49*t);
          return [x,y,x+.018,y+w*thickness];
        };
        const y=height(.933),peak=height(.726);
        const root=dense?1.313:trim?1.505:1.424;
        return [crest(.016,.177),crest(.171,.917),crest(.43,1.061),crest(.688,1.116),
          [half*.854,y+.068,half*.889,peak+thickness+.109],
          [half*.962,y+.014,half+.109,y+thickness*.809],
          [half-.056,y-.238,half+.119,y-.155],
          [half*.886,y-.575,half*.914+.281,y-.512],
          [root-.253,-5.953,root+.24,-5.923],
          [root-.16,-6.297,root+.149,-6.21],
          [root+.053,-6.499,root+.106,-6.501]];
      };
      const paths=new Map([smile,focus,effort].map(key=>[key,sweep(key)]));
      head.grid(49,5,(u,v)=>{
        const grain=.019*Math.cos(106*u+2.57*v+s)+.011*Math.sin(147*u-1.79*v+s);
        const turn=smooth(.512,.789,u);
        const hair=dye('#20151D',dense?'#4F302B':'#45302B',.117+.536*v+grain*8);
        const c=dye(hair,beardTone(id,.768-.328*smooth(.815,1,u)+grain*6),turn);
        return painted(key=>{
          const [x,y,ox,oy]=curve(paths.get(key)!,u);
          const bend=smooth(.488,.779,u);
          return form.at(.045)(s*(mix(x,ox,v)+bend*grain),mix(y,oy,v)+(1-bend)*grain);
        },c,c,c,[1-.557*turn,0,.048*turn]);
      },false,s<0);
    }
  });
}
