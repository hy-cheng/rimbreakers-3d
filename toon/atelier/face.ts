import { clamp, mix, tau, type Point } from '../heads/mesh';
import { faceForm } from '../heads/portrait';
import { dye, gold, line, section, skinTone, smooth, type Sculpt, type Tint } from '../heads/sculpt';

const bell=(x:number)=>Math.exp(-x*x);
const pi=Math.PI;
const eyeArt:Point=[1,0,-3];
const cuts=faceForm(false).cuts.map(([y,w,f,b])=>[
  y,w*(1+.32*bell((y+6.98)/.66)+.032*bell((y+5.72)/.83)),f+.135*bell((y+6.48)/.36),b
]);

// Keep Val's cap and neck seats. The nasal bridge, ala, cheekbone, socket
// and chin are continuous with the skull so the profile can take real light.
function depth(x:number,y:number,c:number,f:number,b:number) {
  const a=Math.abs(x);
  const g=(x0:number,y0:number,w:number,h:number)=>bell((a-x0)/w)*bell((y-y0)/h);
  const orbit=-.33*g(2.11,-2.04,1.44,1.06)+.12*g(1.75,-1.06,1.47,.4);
  const cheek=.122*g(2.42,-3.18,1.41,.88)-.061*g(2.64,-4.35,1.07,.92);
  const bridge=.57*g(0,-3.1,.415,1.3)+.684*g(0,-3.845,.463,.402);
  const nose=.23*g(.48,-4.01,.248,.243)-.093*g(.314,-4.102,.162,.074);
  const lip=.064*g(.16,-4.596,.108,.31)-.104*g(1.21,-5.18,.42,.35)-.095*g(0,-5.906,.86,.224);
  const round=c<=0?c:c**(.71-.235*bell((y+2.13)/1.29)*smooth(.18,.58,c));
  return (f+b+(f-b)*round)/2+smooth(.06,.47,c)*(orbit+cheek+bridge+nose+lip);
}
function z(x:number,y:number) {
  const [,w,f,b]=section(cuts,y);
  return depth(x,y,Math.sqrt(Math.max(0,1-(x/w)**2)),f,b);
}
const at=(x:number,y:number,d:number):Point=>[x,y,z(x,y)+d];

export function atelierFace(head:Sculpt,skin:string) {
  head.grid(176,144,(u,v)=>{
    const y=v<.8?mix(cuts[0][0],.55,v/.8):mix(.55,cuts[cuts.length-1][0],(v-.8)/.2);
    const [,w,f,b]=section(cuts,y),t=(u-.5)*tau,r=t-.6*Math.sin(t);
    const x=w*Math.sin(r),a=Math.abs(x),c=Math.cos(r);
    const blush=.115*bell((a-2.78)/1.07)*bell((y+3.43)/.85)+.13*bell(a/.68)*bell((y+3.98)/.41);
    const hollow=.29*bell((a-2.16)/1.39)*bell((y+1.79)/.74)+.19*bell(a/.7)*bell((y+4.18)/.18);
    const tint=dye(skin,'#e66062',smooth(.12,.55,c)*blush);
    return {p:[x,y,depth(x,y,c,f,b)],c:dye(tint,'#883944',smooth(.1,.51,c)*hollow+.21*smooth(.3,-.64,c)),art:skinTone};
  },true);
  for(const side of [-1,1]){
    head.grid(20,4,(u,v)=>{
      const x=side*(.195+.304*u),y=-4.133+.038*u+.049*Math.sin(pi*u)+(v-.5)*.073*Math.sin(pi*u);
      return {p:at(x,y,.02),c:dye('#763336','#af5950',v),art:line};
    },false,side<0);
    ear(head,side,skin);
  }
  for(const side of [-1,1])eye(head,side,skin);
  head.slide(z,()=>mouth(head,skin));
}

function ear(head:Sculpt,s:number,skin:string) {
  head.grid(52,34,(u,v)=>{
    const r=Math.sin(v*pi),x=r*Math.sin(tau*u),y=r*Math.cos(tau*u);
    const bowl=bell((x+.15)/.42)*bell((y+.08)/.5);
    const d=v>.5?.34*Math.cos(v*pi):.32*Math.cos(v*pi)+.15*bell((r-.81)/.115)
      -.21*bowl+.077*bell((r-.48)/.11)*smooth(-.35,.3,x);
    const a=x*(.88+.18*y)+.2*y;
    return {p:[s*(4.39+.75*a+.83*d),-2.83+1.403*y,.09-.94*a+.58*d],
      c:dye(skin,'#a13d39',.19+.43*bowl-.16*bell((r-.82)/.11)),art:skinTone};
  },true,s<0);
  head.oval([s*4.64,-3.973,.29],[.126,.14,.122],gold,[.6,0,.91]);
  head.grid(10,56,(u,v)=>{
    const t=v*tau,l=u*tau,r=.41+.055*Math.cos(l);
    const x=r*Math.sin(t),d=.055*Math.sin(l);
    return {p:[s*(4.74+.73*x+.68*d-.1*Math.cos(t)),-4.85+(.837+.055*Math.cos(l))*Math.cos(t),.29-.68*x+.73*d],
      c:dye('#a75319',gold,.64+.36*Math.cos(l-.87)),art:[.65,0,.91]};
  },true,s<0);
}

function eye(head:Sculpt,s:number,skin:string) {
  const x0=.89,w=2.58;
  const lid=(t:number,k:number)=>{
    const a=Math.sin(t*pi),base=-2.31+.45*t;
    const hi=base+(.455+.142*t)*a**.83,lo=base-(.31+.118*t)*a**.84;
    const tilt=(t-.58)*.178;
    if(k===1)return [hi+tilt-.092*a,lo+tilt+.053*a];
    if(k===2)return [hi+tilt+.054*a,lo+tilt-.051*a];
    if(k===3)return [lo+.074*a,lo+.074*a];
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
        if(part==='lash')return dome(u,hi+(.216*v-.052)*(.09+u*.88+.33*a),.118+.034*v);
        const y=upper?hi+v*(.386+.46*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.063+.069*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],z(p[0],y)-.012,distance**2);
        return p;
      };
      const c=part==='white'?dye('#fffaf3','#906e80',.54*smooth(.55,1,v)+.19*(1-a))
        :part==='lash'?'#281319':dye(skin,'#aa5148',upper?.27+.39*bell((v-.83)/.09):.34*v*v);
      return {p:pose(0),c,art:part==='white'||part==='lash'?eyeArt:skinTone,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
      }};
    },false,s<0);
  }
  // Vertical chords keep the iris and both catchlights beneath the same lid.
  function iris(dx:number,dy:number,rx:number,ry:number,d:number,color:(a:number,b:number)=>Tint) {
    head.grid(rx>.3?54:16,rx>.3?32:8,(u,v)=>{
      const a=-Math.cos(pi*u),b=(2*v-1)*Math.sin(pi*u);
      const pose=(k:number,h=0,j=0)=>{
        const t=clamp((2.085+rx*a+dx+.38*h*s-x0)/w),[hi,lo]=lid(t,k);
        return dome(t,clamp(-2.023+ry*b+dy+.208*j,lo,hi),d);
      };
      return {p:pose(0),c:color(a,b),art:eyeArt,morph:{
        attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)},
        gazeX:{p:pose(0,1)},left:{p:pose(0,-1)},gazeY:{p:pose(0,0,1)},down:{p:pose(0,0,-1)}
      }};
    },false,s<0);
  }
  iris(0,0,.567,.621,.033,(a,b)=>{
    const r=Math.hypot(a,b),theta=Math.atan2(b,a);
    const fibers=.068*Math.sin(31*theta+3*r)+.039*Math.cos(53*theta-6*r);
    const honey=dye('#9a3015','#ffb12e',smooth(.28,-.55,b)+fibers);
    const glow=dye(honey,'#fff5b0',.85*bell((r-.71)/.147)*smooth(-.21,-.65,b));
    return dye(glow,'#29151e',smooth(.8,.979,r)+smooth(.44,.29,r)+.92*smooth(.03,.67,b));
  });
  iris(-.234*s,.162,.112,.087,.063,()=>'#fffdf5');
  iris(.257*s,-.188,.047,.038,.061,()=>'#fff6dc');
  head.grid(42,5,(u,v)=>{
    const a=Math.sin(pi*u),x=.664+2.906*u;
    const pose=(k:number)=>at(s*x,-1.213+.579*u+.286*a+.22*(v-.51)*a**.61*(1.43-u)
      +[.059*s,-.23*(1-u),-.374*(1-u)][k],.04+.023*Math.sin(pi*v));
    return {p:pose(0),c:dye('#501722','#962438',v),art:line,morph:{focus:{p:pose(1)},effort:{p:pose(2)}}};
  });
}

function mouth(head:Sculpt,skin:string) {
  for(const part of ['inside','upper','lower'] as const){
    head.grid(56,12,(u,v)=>{
      const t=2*u-1,r=Math.abs(t),a=1-t*t;
      const pose=(k:number)=>{
        const x=t*[1.194,1.043,1.128][k];
        const mid=-5.233+[.209*t*t+.068*t,-.044*t*t,-.119*t*t][k]-.031*bell(t/.152);
        const open=[.018,.028,.227][k]*a**.726;
        if(part==='inside')return at(x,mid+open*(2*v-1),.057);
        const top=part==='upper',h=top?v:1-v;
        const span=top?.185+.067*bell((r-.237)/.164):.227;
        return at(x,mid+(top?1:-1)*(open+span*a*h),.064*(1-h)+a*(.026+.085*Math.sin(pi*(.14+.86*h))));
      };
      const upper=part==='upper',h=upper?v:1-v;
      const tint=dye(upper?'#b24d51':'#e07b76',skin,.95*h*h+.36*r**5);
      const c=part==='inside'?'#54212c':dye(tint,'#ffe7d9',upper?0:.46*bell((t+.145)/.27)*bell((v-.61)/.108));
      return {p:pose(0),c,art:part==='inside'?line:skinTone,morph:{
        focus:{p:pose(1)},effort:{p:pose(2),c:part==='inside'&&v>.58?'#ffead7':c}
      }};
    });
  }
}
