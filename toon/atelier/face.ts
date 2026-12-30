import type { Vector2 } from 'three';
import { tau, type Point } from '../heads/mesh';
import { dye, gold, line, skinTone, smooth, type Sculpt } from '../heads/sculpt';
import { valEye } from './eyes';
import { valSurface } from './valSurface';
import type { WomanFit } from './women';

const bell=(x:number)=>Math.exp(-x*x);
const pi=Math.PI;
const z=(x:number,y:number)=>valSurface().depth(x,y);
const at=(x:number,y:number,d:number):Point=>[x,y,z(x,y)+d];

export function atelierFace(head:Sculpt,skin:string,painted=false,fit?:WomanFit,offset?:Vector2) {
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
    const dx=s*(offset?.x??0),dy=offset?.y??0;
    const liner=valEye(head,s,skin,painted,z,fit,(x,y,d)=>at(x+dx,y+dy,d));
    brow(head,s,dx,dy,liner,fit);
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

function brow(head:Sculpt,s:number,dx:number,dy:number,liner:ReturnType<typeof valEye>,fit?:WomanFit) {
  const lash=fit?.lash??'#3E1424';
  const rise=(fit?.socket[2]??.138)-.138;
  const [bend,weight,lift]=fit?.brows??[.294,.169,.059];
  const x=(u:number)=>s*(.664+2.906*u)+.59*dx;
  const y=(u:number,v:number,k:number)=>{
    const a=Math.sin(pi*u);
    const arch=.74*dy+.87*rise*(u-.48);
    return arch-1.028+.183*u+bend*a+weight*(v-.51)*a**.61*(1.43-u)
      +[lift*s,-.23*(1-u),-.374*(1-u)][k];
  };
  // Seat the whole brow above the lashes in each expression. Adjusting
  // individual vertices would flatten the arch as the player focuses.
  const clearance=[0,0,0];
  if(fit)for(let i=0;i<=42;i++){
    const u=i/42;
    for(let k=0;k<3;k++){
      const edge=dy+liner(Math.abs(x(u)-dx),k);
      clearance[k]=Math.max(clearance[k],edge+.12-y(u,0,k));
    }
  }
  head.grid(42,5,(u,v)=>{
    const pose=(k:number)=>at(x(u),y(u,v,k)+clearance[k],.024+.011*Math.sin(pi*v));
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
