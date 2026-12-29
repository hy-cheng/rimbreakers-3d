import { clamp, mix, type Point } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import { dye, skinTone, smooth, type Sculpt, type Tint } from '../../toon/heads/sculpt';

const pi=Math.PI,eyeArt:Point=[1,0,-3];
const bell=(x:number)=>Math.exp(-x*x);
type Features={
  lid:[number,number,number,number,number,number,number,number?];
  colours:[string,string,string];
  corner?:[number,number,number,number];
  squint?:'both'|1|-1;
  expressionBias?:number;
  drive?:[number,number,number];
  shadow?:number;
};

// Fit the captain's relaxed lid to each portrait's sockets. Retain the
// direction of the corners, and put the strongest rake in the active pose.
export function ribbonEye(head:Sculpt,form:Form,s:number,skin:string,fit:Features) {
  const {lid:[inner,outer,y,slope,height,r,lash,arch=.5],colours:[,colour,reflection],shadow=.93}=fit;
  const [inside,outside,lower,upper]=fit.corner??[.75,.65,0,0];
  const x0=1.046+.44*(inner-.82),w=2.35+.47*(outer-inner-2.82);
  const level=y-.074,tilt=.087+.32*(slope-.45);
  const radius=.617+.56*(r-.55),weight=1+2.3*(lash-.2);
  const wink=fit.squint==='both'||fit.squint===s;
  const lid=(t:number,k:number)=>{
    const a=Math.sin(t*pi),base=level+tilt*(t-.5);
    const fullness=mix(inside-.75,outside-.65,t);
    const shape=1+.66*(height-.9)+s*(fit.expressionBias??0)*(k===0?1:.28);
    const open=shape*(k===1||k===2?fit.drive?.[1]??1:1);
    const crest=.115*(arch-.5);
    const hi=base+open*a**(.63+.38*fullness)*(.415+.084*t+crest+upper*(1-a)+.018*smooth(.2,.64,t)*a);
    const lo=base-open*(.369+.085*t-crest-lower*(1-a))*a**(.98+.34*fullness);
    const pressure=(t-.58)*.294;
    // An ordinary attention blend otherwise cracks a wink just far
    // enough to show the white of the eye under the painted lash.
    if(wink&&k!==2){
      const closed=base-.062+.337*a+(k===1?pressure:0);
      return [closed,closed];
    }
    if(k===1)return [hi+pressure-.092*a,lo+pressure+.053*a];
    if(k===2)return [hi+pressure+.054*a,lo+pressure-.051*a];
    if(k===3){
      const closed=lo+.074*a;
      return [closed,closed];
    }
    return [hi,lo];
  };
  const dome=(t:number,y:number,d:number)=>form.at(d+.026+.196*Math.sin(pi*t)*bell((y-level)/.93))(s*(x0+w*t),y);
  // Each rim carries a rounded skin fold and a separate wet edge. The inner
  // seam of both folds follows the same two canthi throughout a blink.
  for(const part of ['white','top','bottom','lash'] as const){
    head.grid(48,part==='lash'?3:10,(u,v)=>{
      const a=Math.sin(pi*u),upper=part==='top';
      const pose=(k:number)=>{
        const [hi,lo]=lid(u,k);
        if(part==='white')return dome(u,mix(lo,hi,v),hi===lo?-.092:0);
        if(part==='lash')return dome(u,hi+(.289*v-.05)*weight*(.13+.84*u+.39*a),.118+.034*v);
        const y=upper?hi+v*(.386+.46*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.063+.069*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],form.z(p[0],y)-.012,distance**2);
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
      const y=lid(t,k)[0]+(.306*v-.048)*weight*(1-u)+.124*u+.162*u*u;
      return form.at(.18-.128*u)(s*(x0+w*.956+.43*u),y);
    };
    return {p:pose(0),c:'#281319',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // A short second lash at the turn, rooted in the animated liner.
  head.grid(10,2,(u,v)=>{
    const pose=(k:number)=>{
      const t=.863+.087*u;
      return form.at(.189-.087*u)(s*(x0+w*t+.17*u),lid(t,k)[0]+.124*weight+.257*u+.093*v*(1-u));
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
  function iris(dx:number,dy:number,rx:number,ry:number,d:number,color:(a:number,b:number)=>Tint) {
    head.grid(rx>.3?42:16,rx>.3?24:8,(u,v)=>{
      const a=-Math.cos(pi*u),b=(2*v-1)*Math.sin(pi*u);
      const pose=(k:number,h=0,j=0)=>{
        const t=clamp((w*.467+rx*a+dx+.31*h*s)/w),[hi,lo]=lid(t,k);
        return dome(t,clamp(level+.064+ry*b+dy+.194*j,lo,hi),hi===lo?-.078:d);
      };
      return {p:pose(0),c:color(a,b),art:eyeArt,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)},
        gazeX:{p:pose(0,1)},left:{p:pose(0,-1)},gazeY:{p:pose(0,0,1)},down:{p:pose(0,0,-1)}
      }};
    },false,s<0);
  }
  iris(0,0,radius,radius*1.037,.033,(a,b)=>{
    const r=Math.hypot(a,b),theta=Math.atan2(b,a);
    const fibers=.068*Math.sin(31*theta+3*r)+.039*Math.cos(53*theta-6*r);
    const honey=dye(colour,reflection,smooth(.28,-.55,b)+fibers);
    const glow=dye(honey,'#fff5b0',.85*bell((r-.71)/.147)*smooth(-.21,-.65,b));
    return dye(glow,'#472036',smooth(.832,.984,r)+smooth(.401,.302,r)+shadow*smooth(-.14,.46,b));
  });
  iris(-.447*radius*s,.057,.111,.082,.063,()=>'#fffdf5');
  iris(.51*radius*s,-.215,.059,.042,.061,()=>'#fff6dc');
}
