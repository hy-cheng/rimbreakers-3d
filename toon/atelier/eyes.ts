import { Color, ShaderMaterial, Vector2, type Material } from 'three';
import { clamp, mix, type Point } from '../heads/mesh';
import type { Form } from '../heads/portrait';
import { dye, skinTone, smooth, type Expression, type Sculpt, type Tint } from '../heads/sculpt';

type Iris={iris:string;light:string};
// Half the centre spacing, level, outer corner rise, taper and liner weight.
// Position and rise use Val's head units. Positive taper narrows the corners.
export type EyeProfile=[x:number,y:number,rise:number,taper:number,ink:number,irisScale?:number];
export type EyeFit=Iris & {
  socket:EyeProfile;
  brow:string;
  lash?:string;
  lashes?:{thickness?:number;wing?:number;lowerFlick?:boolean};
  right?:Iris;
  star?:boolean;
  wink?:1|-1;
  laugh?:boolean;
};

const pi=Math.PI,bell=(x:number)=>Math.exp(-x*x);
const eyeArt:Point=[1,0,-4],sclera:Point=[1,0,-5];
const innerCorner=1.275,eyeWidth=2.032,irisCenter=2.174;
const midX=innerCorner+eyeWidth/2,midY=-1.9905;
const mensHeight=.75;

export function eyeOffset([x,y]:EyeProfile,headScale=1,height=1){
  return new Vector2(x*headScale-midX,y*headScale-midY*height);
}

export function paintEyes(material:Material|undefined,fit:EyeFit,size:number,offset:Vector2){
  const {iris,light,right}=fit;
  const painted=material instanceof ShaderMaterial&&!!material.uniforms.portraitMask;
  if(painted){
    material.defines.AMBER_EYES=1;
    material.defines.CAST_EYES=1;
    Object.assign(material.uniforms,{
      gaze:{value:new Vector2()},eyeSize:{value:size},eyeOffset:{value:offset},starLight:{value:fit.star?1:0},
      irisScale:{value:fit.socket[5]??1},
      leftDye:{value:new Color(iris)},leftLight:{value:new Color(light)},
      rightDye:{value:new Color(right?.iris??iris)},rightLight:{value:new Color(right?.light??light)},
    });
  }
  return painted;
}

export function aimEyes(material:Material,acting:Expression){
  if(material instanceof ShaderMaterial){
    material.uniforms.gaze?.value.set(clamp(acting.gazeX??0,-1,1),clamp(acting.gazeY??0,-1,1));
  }
}

// Eye placement is measured on the original face. Undo any enlargement
// of the entire head so the two big bosses keep the same eye dimensions.
export function mensEyes(head:Sculpt,form:Form,skin:string,socket:EyeProfile,
  [brow,iris,light]:[string,string,string],material?:Material,headScale=1,laugh=false){
  const fit:EyeFit={socket,brow,iris,light,lash:'#26131D',laugh,
    lashes:{wing:.32,thickness:.55,lowerFlick:false}};
  const offset=eyeOffset(socket,headScale,mensHeight);
  const painted=paintEyes(material,fit,1/headScale,offset);
  if(painted&&material instanceof ShaderMaterial)material.defines.MENS_EYE_HEIGHT=mensHeight;
  for(const s of [-1,1]){
    const place=(x:number,y:number,d:number):Point=>{
      const u=(x+s*offset.x)/headScale,v=(y*mensHeight+offset.y)/headScale;
      return [u,v,form.z(u,v)+d+.043];
    };
    valEye(head,s,skin,painted,form.z,fit,place);
  }
}

// The lid, liner and iris are drawn in Val's socket coordinates. Only
// the projection onto the sculpt changes between the two head families.
export function valEye(head:Sculpt,s:number,skin:string,painted:boolean,z:Form['z'],fit?:EyeFit,
  at=(x:number,y:number,d:number):Point=>[x,y,z(x,y)+d]){
  const x0=innerCorner,w=eyeWidth;
  const rise=fit?.socket[2]??.138,taper=fit?.socket[3]??0;
  const thickness=(fit?.lashes?.thickness??1)*(fit?.socket[4]??1);
  const {wing=1,lowerFlick=true}=fit?.lashes??{};
  const lash=fit?.lash??'#3E1424';
  const rim=fit?dye(lash,fit.brow,.31):'#892933';
  const pigment=s<0&&fit?.right?fit.right:fit;
  const lid=(u:number,k:number)=>{
    // Keep the corners and the centre sample fixed. Vary the turn into the
    // corners without rescaling the opening, iris or gaze. Both lids follow
    // the same rise, including the closed arc.
    const t=u+taper*(2*u-1)*u*(1-u);
    const a=Math.sin(t*pi),base=-1.86+.138*t+(rise-.138)*(u-.5);
    // A laughing squint opens as the player concentrates on the ball.
    if((fit?.wink===s&&k!==2)||(fit?.laugh&&(k===0||k===3))){
      const closed=base-.062+.337*a+(k===1?(t-.58)*.294:0);
      return [closed,closed];
    }
    // A short inner return rather than a pointed wedge of sclera.
    // Ease into the original curve by the inner edge of the iris.
    const inner=1-smooth(.04,.38,t);
    const arch=a**(.56-.27*inner)*(.324+.068*t);
    const hi=base+arch,lo=base-(.641+.232*t)*a**(.55-.23*inner);
    const tilt=(t-.58)*.294;
    if(k===1)return [hi+tilt-.092*a,lo+tilt+.053*a];
    if(k===2)return [hi+tilt+.054*a,lo+tilt-.051*a];
    if(k===3){
      // Let the lid close in one arc without tracing the tear duct.
      const shut=base-(.56+.23*t)*a**.68;
      return [shut,shut];
    }
    return [hi,lo];
  };
  const dome=(t:number,y:number,d:number)=>at(s*(x0+w*t),y,d+.019+.039*Math.sin(pi*t)*bell((y+1.913)/.93));
  const liner=(u:number,v:number)=>(.425*v-.06)*thickness*(.08+.91*u+.455*Math.sin(pi*u));
  // Each rim carries a rounded skin fold and a separate wet edge. The inner
  // seam of both folds follows the same two canthi throughout a blink.
  for(const part of ['white','top','bottom','lash'] as const){
    head.grid(48,part==='lash'?3:10,(u,v)=>{
      const a=Math.sin(pi*u),upper=part==='top';
      const pose=(k:number)=>{
        const [hi,lo]=lid(u,k);
        if(part==='white')return dome(u,mix(lo,hi,v),0);
        if(part==='lash')return dome(u,hi+liner(u,v),.052+.018*v);
        const y=upper?hi+v*(.558+.56*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.035+.043*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],z(p[0],p[1])-.012,distance**2);
        return p;
      };
      const c=part==='white'?dye('#fffaf3','#906e80',.54*smooth(.55,1,v)+.19*(1-a))
        :part==='lash'?dye(lash,rim,.47*v+.24*bell((u-.79)/.17)):dye(skin,'#aa5148',upper?.27+.39*bell((v-.83)/.09):.34*v*v);
      return {p:pose(0),c,art:part==='white'&&painted?sclera:part==='white'||part==='lash'?eyeArt:skinTone,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
      }};
    },false,s<0);
  }
  // Taper the liner beyond the outer corner. Its root follows the lid
  // through the blink and its tip stays pinned to the temple.
  if(wing>0)head.grid(22,4,(u,v)=>{
    const pose=(k:number)=>{
      const t=.956+.044*Math.min(1,u*3);
      const y=lid(t,k)[0]+(.443*v-.094)*thickness*(1-u)+wing*(.175*u+.085*u*u);
      return at(s*(x0+w*.956+.481*u*wing),y,.094-.071*u);
    };
    return {p:pose(0),c:fit?lash:'#281319',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // A short second lash at the turn, rooted in the animated liner.
  if(lowerFlick)head.grid(10,2,(u,v)=>{
    const pose=(k:number)=>{
      const t=.863+.087*u;
      return at(s*(x0+w*t+.17*u),lid(t,k)[0]+thickness*(.193+.245*u+.113*v*(1-u)),.098-.063*u);
    };
    return {p:pose(0),c:fit?rim:'#552231',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  head.grid(28,2,(u,v)=>{
    const t=.718+.282*u;
    const pose=(k:number)=>dome(t,lid(t,k)[1]+(v-.5)*thickness*(.097+.169*u*u)*Math.sin(pi*u)**.55,.064);
    return {p:pose(0),c:fit?rim:'#632532',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // The unlit modelling path also works with a plain vertex-colour material.
  if(!painted){
    const scale=fit?.socket[5]??1;
    function iris(dx:number,dy:number,rx:number,ry:number,d:number,color:(a:number,b:number)=>Tint) {
      head.grid(rx>.3?54:16,rx>.3?32:8,(u,v)=>{
        const a=-Math.cos(pi*u),b=(2*v-1)*Math.sin(pi*u);
        const pose=(k:number,h=0,j=0)=>{
          const t=clamp((irisCenter+(rx*a+dx)*scale+.31*h*s-x0)/w),[hi,lo]=lid(t,k);
          return dome(t,clamp(-1.919+(ry*b+dy)*scale+.194*j,lo,hi),d);
        };
        return {p:pose(0),c:color(a,b),art:eyeArt,morph:{
          attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)},
          gazeX:{p:pose(0,1)},left:{p:pose(0,-1)},gazeY:{p:pose(0,0,1)},down:{p:pose(0,0,-1)}
        }};
      },false,s<0);
    }
    iris(0,0,.646,.718,.033,(a,b)=>{
      const r=Math.hypot(a,b),theta=Math.atan2(b,a);
      // A warm suspended pupil, with a crescent of transmitted gold below
      // it. Keep the upper iris in the same red-brown shadow as the lashes.
      const light=smooth(.12,-.53,b)+.029*Math.cos(17*theta+3*r);
      if(pigment){
        const dark=dye(pigment.iris,'#09051a',.78);
        const dyed=dye(pigment.iris,pigment.light,light);
        const bright=dye(dyed,'#fff8ce',.42*bell((r-.68)/.22)*smooth(-.16,-.57,b));
        const ring=dye(bright,dark,smooth(.82,.98,r));
        const pupil=dye(dark,pigment.iris,.61*smooth(.19,-.36,b));
        return dye(dye(ring,pupil,smooth(.449,.364,r)),dark,.92*smooth(.042,.53,b));
      }
      const honey=dye('#6C2012','#FFC933',light);
      const glow=dye(honey,'#FFED76',bell((r-.68)/.22)*smooth(-.16,-.57,b));
      const rim=dye(glow,'#63301D',smooth(.82,.98,r));
      const pupil=dye('#74220F','#B65114',smooth(.19,-.36,b));
      const amber=dye(rim,pupil,smooth(.449,.364,r));
      return dye(amber,'#47131C',.92*smooth(.042,.53,b));
    });
    iris(-.477*s,.136,.125,.073,.063,()=>'#fffdf5');
    iris(.356*s,-.284,.041,.047,.061,()=>'#fff1c3');
    if(fit?.star){
      iris(-.477*s,.136,.037,.176,.066,()=>'#fffdf5');
      iris(-.477*s,.136,.178,.028,.069,()=>'#fffdf5');
    }
  }
  // The brow is fitted once, in the same local coordinates as the liner.
  return (x:number,k:number)=>{
    const u=(x-x0)/w;
    return u<0||u>1?-Infinity:lid(u,k)[0]+liner(u,1);
  };
}
