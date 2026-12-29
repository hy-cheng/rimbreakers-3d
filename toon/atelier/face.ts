import { clamp, mix, tau, type Point } from '../heads/mesh';
import { dye, gold, line, skinTone, smooth, type Sculpt, type Tint } from '../heads/sculpt';
import { valSurface } from './valSurface';
import type { WomanFit } from './women';

const bell=(x:number)=>Math.exp(-x*x);
const pi=Math.PI;
// These marks sit directly on the orbital rim. Occlusion comes from the
// geometry of the head, never from the camera angle.
const eyeArt:Point=[1,0,-4];
const sclera:Point=[1,0,-5];
const irisCenter=2.174;
const z=(x:number,y:number)=>valSurface().depth(x,y);
const at=(x:number,y:number,d:number):Point=>[x,y,z(x,y)+d];

export function atelierFace(head:Sculpt,skin:string,painted=false,fit?:WomanFit) {
  const {points,normals,index}=valSurface();
  head.surface(points,normals,index,([x,y,z],normal)=>{
    const a=Math.abs(x),front=smooth(1,3,z);
    const blush=.123*bell((a-2.56)/1.13)*bell((y+3.24)/.82)+.097*bell(a/.53)*bell((y+3.88)/.41);
    const hollow=.13*bell((a-2.16)/1.39)*bell((y+1.79)/.74)+.09*bell(a/.7)*bell((y+4.14)/.18);
    const ear=smooth(3.67,4.37,a)*smooth(1.34,.37,z)*smooth(-.77,-1.56,y);
    const tint=dye(skin,'#e66062',front*blush+.16*ear);
    return dye(tint,'#883944',front*hollow+.21*smooth(1.8,-.68,z)+ear*(.27-.22*normal[2]));
  },skinTone);
  head.stroke([[.018,-3.91,.001],[.058,-4.008,.022],[.145,-4.102,.003]],
    (x,y)=>at(x,y,.014),'#b05f59');
  for(const s of [-1,1]){
    if(!fit)hoop(head,s);
    eye(head,s,skin,painted,fit);
  }
  head.slide(z,()=>mouth(head,skin,fit));
}

function hoop(head:Sculpt,s:number) {
  const seat=4.01;
  head.oval([s*(seat+.25),-3.93,.29],[.126,.14,.122],gold,[.6,0,.91]);
  const end=head.pendant([s*(seat+.25),-4.013,.29]);
  head.grid(10,56,(u,v)=>{
    const t=v*tau,l=u*tau,r=.41+.055*Math.cos(l);
    const x=r*Math.sin(t),d=.055*Math.sin(l);
    return {p:[s*(seat+.35+.73*x+.68*d-.1*Math.cos(t)),-4.85+(.837+.055*Math.cos(l))*Math.cos(t),.29-.68*x+.73*d],
      c:dye('#a75319',gold,.64+.36*Math.cos(l-.87)),art:[.65,0,.91]};
  },true,s<0);
  end();
}

function eye(head:Sculpt,s:number,skin:string,painted:boolean,fit?:WomanFit) {
  // The inner corner sits low. Keep the outer lid relaxed in repose,
  // and reserve the sharper diagonal for the defensive stare.
  const x0=1.275,w=2.032;
  const {thickness=1,wing=1,lowerFlick=true}=fit?.lashes??{};
  const lash=fit?.lash??'#3E1424';
  const rim=fit?dye(lash,fit.brow,.31):'#892933';
  const pigment=s<0&&fit?.right?fit.right:fit;
  const lid=(t:number,k:number)=>{
    const a=Math.sin(t*pi),base=-1.86+.138*t;
    if(fit?.wink===s&&k!==2){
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
  // Each rim carries a rounded skin fold and a separate wet edge. The inner
  // seam of both folds follows the same two canthi throughout a blink.
  for(const part of ['white','top','bottom','lash'] as const){
    head.grid(48,part==='lash'?3:10,(u,v)=>{
      const a=Math.sin(pi*u),upper=part==='top';
      const pose=(k:number)=>{
        const [hi,lo]=lid(u,k);
        if(part==='white')return dome(u,mix(lo,hi,v),0);
        if(part==='lash')return dome(u,hi+(.425*v-.06)*thickness*(.08+.91*u+.455*a),.052+.018*v);
        const y=upper?hi+v*(.558+.56*(k===3?1:0))*a:lo-(1-v)*.188*a;
        const distance=upper?v:1-v;
        const p=dome(u,y,.035+.043*Math.sin(pi*distance)*a);
        p[2]=mix(p[2],z(p[0],y)-.012,distance**2);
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
  head.grid(42,5,(u,v)=>{
    const a=Math.sin(pi*u),x=.664+2.906*u;
    const pose=(k:number)=>at(s*x,-1.028+.183*u+.294*a+.169*(v-.51)*a**.61*(1.43-u)
      +[.059*s,-.23*(1-u),-.374*(1-u)][k],.024+.011*Math.sin(pi*v));
    return {p:pose(0),c:fit?dye(fit.brow,lash,.41*(1-v)):dye('#501722','#962438',v),art:line,morph:{focus:{p:pose(1)},effort:{p:pose(2)}}};
  });
}

function mouth(head:Sculpt,skin:string,fit?:WomanFit) {
  const grin=fit?.grin??0;
  const call=fit?.mood==='call',smirk=fit?.mood==='smirk';
  for(const part of ['inside','upper','lower'] as const){
    head.grid(56,12,(u,v)=>{
      const t=2*u-1,r=Math.abs(t),a=1-t*t;
      const pose=(k:number)=>{
        const x=t*[.92+.78*grin,.855,1.128][k];
        const mid=-5.151+[(.102+.41*grin)*t*t+(smirk?.139:.048)*t,.046*t*t+.025*t,-.119*t*t][k]-.016*bell(t/.152);
        const open=[grin?.24*grin+.43*grin**10:call?.193:.018,.028,.227][k]*a**.726;
        if(part==='inside')return at(x,mid+open*(2*v-1),.033);
        const top=part==='upper',h=top?v:1-v;
        const span=top?.106+.029*bell((r-.237)/.164):.15;
        return at(x,mid+(top?1:-1)*(open+span*a*h),.041*(1-h)+a*(.007+.019*Math.sin(pi*(.14+.86*h))));
      };
      const upper=part==='upper',h=upper?v:1-v;
      const color=fit?.lip?(upper?fit.lip:dye(fit.lip,skin,.39)):upper?'#c05b58':'#f59287';
      const tint=dye(color,skin,.95*h*h+.36*r**5);
      const c=part==='inside'?'#54212c':dye(tint,'#ffe7d9',upper?0:.46*bell((t+.145)/.27)*bell((v-.61)/.108));
      const tooth=part==='inside'&&grin>0&&v>.19+.26*grin**8&&r<.97;
      return {p:pose(0),c:tooth?'#FFF3E6':c,art:part==='inside'?line:skinTone,morph:{
        focus:{p:pose(1),c:tooth?c:undefined},effort:{p:pose(2),c:part==='inside'&&v>.58?'#ffead7':c}
      }};
    });
  }
}
