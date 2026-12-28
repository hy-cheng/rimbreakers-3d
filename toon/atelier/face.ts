import { clamp, mix, tau, type Point } from '../heads/mesh';
import { faceForm } from '../heads/portrait';
import { dye, gold, line, section, skinTone, smooth, type Sculpt, type Tint } from '../heads/sculpt';

const bell=(x:number)=>Math.exp(-x*x);
const pi=Math.PI;
const eyeArt:Point=[1,0,-3];
const irisCenter=2.174;
// Height, half-width, facial plane, underside of the jaw or back of
// the skull. Separate the chin's turn under the lip from its front taper.
const form=faceForm(false);
const cuts=[
  [-6.89,.009,4.68,4.64],[-6.8,.204,4.906,4.15],[-6.63,.454,5.025,3.42],
  [-6.27,1.035,5.089,2.22],[-5.935,1.575,5.096,1.375],[-5.618,2.013,5.189,.43],
  [-5.37,2.272,5.327,-.39],[-5.22,2.447,5.377,-.884],[-4.94,2.656,5.397,-1.734],
  [-4.68,2.807,5.366,-2.57],[-4.15,3.082,5.155,-3.92],[-3.3,3.515,5.063,-5.31],
  [-2.18,3.89,4.986,-5.96],[-1.2,4.065,5.232,-6.16],[.23,4.408,5.36,-6.23],
  ...form.cuts.filter(([y])=>y>=1.62)
];
function depth(x:number,y:number,c:number,f:number,b:number) {
  const eye=bell((y+2.09)/1.24)*smooth(.12,.44,c);
  const round=c<=0?c:c**(.68-.385*eye);
  const a=Math.abs(x);
  const d=form.planes(x,y);
  const soften=bell(x/.52)*bell((y+3.88)/.61);
  const tip=(form.planes(x,y-.16)+form.planes(x,y+.16)+d)/3;
  const skull=(f+b+(f-b)*round)/2+.89*mix(d,.95*tip,soften)*smooth(.06,.4,c);
  // Give the eye a continuous curve of its own. Following the nose
  // bridge and cheekbone directly bends the pupil sideways in profile.
  const orbital=smooth(.54,1.26,a)*smooth(3.83,3.34,a)*smooth(.08,.38,c)
    *smooth(-3.36,-2.69,y)*smooth(.46,-1.07,y);
  const dx=irisCenter-a;
  const brow=.57*smooth(-1.58,-.23,y);
  return mix(skull,3.855+.55*dx-.116*dx*dx-.074*(y+1.98)**2+brow,orbital);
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
    const hollow=.18*bell((a-2.16)/1.39)*bell((y+1.79)/.74)+.1*bell(a/.7)*bell((y+4.18)/.18);
    const tint=dye(skin,'#e66062',smooth(.12,.55,c)*blush);
    const z=depth(x,y,c,f,b);
    // Roll the underside into the throat without pulling down the chin.
    const throat=smooth(-.45,-.98,c)*smooth(-4.25,-5.68,y)*
      (.49*bell((z-.84)/1.46)+.32*bell((z+1.27)/1.52));
    return {p:[x,y-throat,z],c:dye(tint,'#883944',smooth(.1,.51,c)*hollow+.21*smooth(.3,-.64,c)),art:skinTone};
  },true);
  head.stroke([[.018,-3.88,.001],[.051,-4.01,.029],[.16,-4.14,.003]],
    (x,y)=>at(x,y,.034),'#AC5050');
  for(const side of [-1,1])ear(head,side,skin);
  for(const side of [-1,1])eye(head,side,skin);
  head.slide(z,()=>mouth(head,skin));
}

function ear(head:Sculpt,s:number,skin:string) {
  const seat=4.01;
  head.grid(52,34,(u,v)=>{
    const r=Math.sin(v*pi),x=r*Math.sin(tau*u),y=r*Math.cos(tau*u);
    const bowl=bell((x+.15)/.42)*bell((y+.08)/.5);
    const d=v>.5?.34*Math.cos(v*pi):.32*Math.cos(v*pi)+.15*bell((r-.81)/.115)
      -.21*bowl+.077*bell((r-.48)/.11)*smooth(-.35,.3,x);
    const a=x*(.88+.18*y)+.2*y;
    return {p:[s*(seat+.75*a+.83*d),-2.83+1.403*y,.09-.94*a+.58*d],
      c:dye(skin,'#a13d39',.19+.43*bowl-.16*bell((r-.82)/.11)),art:skinTone};
  },true,s<0);
  head.oval([s*(seat+.25),-3.973,.29],[.126,.14,.122],gold,[.6,0,.91]);
  const end=head.pendant([s*(seat+.25),-4.013,.29]);
  head.grid(10,56,(u,v)=>{
    const t=v*tau,l=u*tau,r=.41+.055*Math.cos(l);
    const x=r*Math.sin(t),d=.055*Math.sin(l);
    return {p:[s*(seat+.35+.73*x+.68*d-.1*Math.cos(t)),-4.85+(.837+.055*Math.cos(l))*Math.cos(t),.29-.68*x+.73*d],
      c:dye('#a75319',gold,.64+.36*Math.cos(l-.87)),art:[.65,0,.91]};
  },true,s<0);
  end();
}

function eye(head:Sculpt,s:number,skin:string) {
  // The inner corner sits low. Keep the outer lid relaxed in repose,
  // and reserve the sharper diagonal for the defensive stare.
  const x0=1.275,w=2.032;
  const lid=(t:number,k:number)=>{
    const a=Math.sin(t*pi),base=-1.86+.138*t;
    // A short inner return rather than a pointed wedge of sclera.
    // Ease into the original curve by the inner edge of the iris.
    const inner=1-smooth(.04,.38,t);
    const arch=a**(.56-.29*inner)*(.324+.068*t);
    const hi=base+arch,lo=base-(.641+.232*t)*a**(.55-.31*inner);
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
  const dome=(t:number,y:number,d:number)=>at(s*(x0+w*t),y,d+.026+.065*Math.sin(pi*t)*bell((y+1.913)/.93));
  // Each rim carries a rounded skin fold and a separate wet edge. The inner
  // seam of both folds follows the same two canthi throughout a blink.
  for(const part of ['white','top','bottom','lash'] as const){
    head.grid(48,part==='lash'?3:10,(u,v)=>{
      const a=Math.sin(pi*u),upper=part==='top';
      const pose=(k:number)=>{
        const [hi,lo]=lid(u,k);
        if(part==='white')return dome(u,mix(lo,hi,v),0);
        if(part==='lash')return dome(u,hi+(.425*v-.06)*(.08+.91*u+.455*a),.118+.034*v);
        const y=upper?hi+v*(.558+.56*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.063+.069*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],z(p[0],y)-.012,distance**2);
        return p;
      };
      const c=part==='white'?dye('#fffaf3','#906e80',.54*smooth(.55,1,v)+.19*(1-a))
        :part==='lash'?dye('#3E1424','#892933',.47*v+.24*bell((u-.79)/.17)):dye(skin,'#aa5148',upper?.27+.39*bell((v-.83)/.09):.34*v*v);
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
      const y=lid(t,k)[0]+(.443*v-.094)*(1-u)+.175*u+.085*u*u;
      return at(s*(x0+w*.956+.481*u),y,.18-.128*u);
    };
    return {p:pose(0),c:'#281319',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // A short second lash at the turn, rooted in the animated liner.
  head.grid(10,2,(u,v)=>{
    const pose=(k:number)=>{
      const t=.863+.087*u;
      return at(s*(x0+w*t+.17*u),lid(t,k)[0]+.193+.245*u+.113*v*(1-u),.189-.087*u);
    };
    return {p:pose(0),c:'#552231',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  head.grid(28,2,(u,v)=>{
    const t=.718+.282*u;
    const pose=(k:number)=>dome(t,lid(t,k)[1]+(v-.5)*(.097+.169*u*u)*Math.sin(pi*u)**.55,.102);
    return {p:pose(0),c:'#632532',art:eyeArt,morph:{
      attention:{p:pose(1)},exert:{p:pose(2)},blink:{p:pose(3)}
    }};
  },false,s<0);
  // Vertical chords keep the iris and both catchlights beneath the same lid.
  function iris(dx:number,dy:number,rx:number,ry:number,d:number,color:(a:number,b:number)=>Tint) {
    head.grid(rx>.3?54:16,rx>.3?32:8,(u,v)=>{
      const a=-Math.cos(pi*u),b=(2*v-1)*Math.sin(pi*u);
      const pose=(k:number,h=0,j=0)=>{
        const t=clamp((irisCenter+rx*a+dx+.31*h*s-x0)/w),[hi,lo]=lid(t,k);
        return dome(t,clamp(-1.919+ry*b+dy+.194*j,lo,hi),d);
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
    const honey=dye('#6C2012','#FFC933',light);
    const glow=dye(honey,'#FFED76',bell((r-.68)/.22)*smooth(-.16,-.57,b));
    const rim=dye(glow,'#63301D',smooth(.82,.98,r));
    const pupil=dye('#74220F','#B65114',smooth(.19,-.36,b));
    const amber=dye(rim,pupil,smooth(.449,.364,r));
    return dye(amber,'#47131C',.92*smooth(.042,.53,b));
  });
  iris(-.477*s,.136,.125,.073,.063,()=>'#fffdf5');
  iris(.356*s,-.284,.041,.047,.061,()=>'#fff1c3');
  head.grid(42,5,(u,v)=>{
    const a=Math.sin(pi*u),x=.664+2.906*u;
    const pose=(k:number)=>at(s*x,-1.028+.183*u+.294*a+.169*(v-.51)*a**.61*(1.43-u)
      +[.059*s,-.23*(1-u),-.374*(1-u)][k],.04+.023*Math.sin(pi*v));
    return {p:pose(0),c:dye('#501722','#962438',v),art:line,morph:{focus:{p:pose(1)},effort:{p:pose(2)}}};
  });
}

function mouth(head:Sculpt,skin:string) {
  for(const part of ['inside','upper','lower'] as const){
    head.grid(56,12,(u,v)=>{
      const t=2*u-1,r=Math.abs(t),a=1-t*t;
      const pose=(k:number)=>{
        const x=t*[.92,.855,1.128][k];
        const mid=-5.151+[.102*t*t+.048*t,.046*t*t+.025*t,-.119*t*t][k]-.016*bell(t/.152);
        const open=[.018,.028,.227][k]*a**.726;
        if(part==='inside')return at(x,mid+open*(2*v-1),.057);
        const top=part==='upper',h=top?v:1-v;
        const span=top?.106+.029*bell((r-.237)/.164):.15;
        return at(x,mid+(top?1:-1)*(open+span*a*h),.064*(1-h)+a*(.019+.034*Math.sin(pi*(.14+.86*h))));
      };
      const upper=part==='upper',h=upper?v:1-v;
      const tint=dye(upper?'#c05b58':'#f59287',skin,.95*h*h+.36*r**5);
      const c=part==='inside'?'#54212c':dye(tint,'#ffe7d9',upper?0:.46*bell((t+.145)/.27)*bell((v-.61)/.108));
      return {p:pose(0),c,art:part==='inside'?line:skinTone,morph:{
        focus:{p:pose(1)},effort:{p:pose(2),c:part==='inside'&&v>.58?'#ffead7':c}
      }};
    });
  }
}
