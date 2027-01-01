import * as T from 'three';
import {paint} from './surface';

// Figure supplies the cut and graphic landmarks. Listening supplies the neckline;
// Rare shows the plain back. Depth is fitted to the standing body in model pixels.
const torso=[
  // y, body half-width, front, back, ease
  [575,58,37,36,4],[594,57,36,35,4],[604,58,37,35,9],
  [617,59,38,36,11],[641,63,41,37,6],[655,66,45,37,6],
  [668,70,50,38,6],[686,74,57,39,5],[701,73,54,40,5],
  [713,70,48,40,5],[730,76,45,38,5],[750,79,42,35,5],
  [768,70,36,32,6],[777,65,31,29,6]
];
const pi=Math.PI, sin=Math.sin, cos=Math.cos, v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));
const hill=(x:number,w:number)=>Math.exp(-((x/w)**2));
function fit(y:number){
  let i=1;
  while(i<torso.length-1&&torso[i][0]<y)i++;
  const a=torso[i-1],b=torso[i],u=clamp((y-a[0])/(b[0]-a[0]));
  return [1,2,3,4].map(j=>mix(a[j],b[j],u));
}
function shirt(t:number,y:number,lift=0){
  const [w,front,back,e]=fit(y),x=sin(t),z=cos(t);
  // Bias-cut gathers fan from the tucked side across the lower ribs.
  const q=y-612-13*x-7*sin(t*2);
  const d=e+lift+hill(y-617,29)*(sin(9*t+y*.042)*1.45+
    3.6*hill(q,4)-2.8*hill(q+6,3)+2.7*hill(q-16+11*x,6))+
    1.2*sin(11*t+.07*y)*hill(y-643,21)+
    1.7*hill(y-668-8*x,5)*Math.abs(x)+
    2.6*hill(y-597-5*x,4)-1.2*hill(y-602-5*x,2.4);
  return v((w+d)*x,y,((z>0?front:back)+d)*z);
}
const neck=.555, strap=.995;
function rim(t:number,back:boolean){
  if(t<neck)return back?759+15*(t/neck)**2:728+46*(t/neck)**1.23;
  if(t<strap)return 774-6*(t-neck)/(strap-neck);
  return 768-74*Math.sqrt(Math.max(0,1-((pi/2-t)/(pi/2-strap))**1.65));
}
function leg(side:number,back:boolean,u:number,y:number,raise=0){
  // A shared fly and rise above a separate fitted opening for each thigh.
  const a=u*pi/2,b=pi*u,waist=ease((y-532)/58),join=ease((y-474)/64);
  const w=107-waist*40+2*hill(y-511,22);
  const center=69-(y-441)*.097;
  const inner=0*ease((482-y)/34);
  const lowerX=inner+(center+46-inner)*(.5-.5*cos(b));
  const x=mix(lowerX,w*sin(a),join);
  const topZ=(back?69:78)-waist*15;
  const z=mix(mix((back?64:55)*sin(b),(back?84:66)*Math.pow(cos(a),.86),ease((y-426)/36)),topZ*cos(a),join);
  const crease=hill(y-548,30)*sin(u*27+side*1.6+(y-538)*.047)*1.5+
    hill(y-571,19)*(1.9*sin(43*u+.052*y)+.85*sin(31*u-.09*y))+
    hill(y-493,25)*(3*hill(y-480-64*u,6)-2.7*hill(y-489-64*u,4))+
    2.3*hill(y-449,22)*sin(13*u+.042*y+side);
  const edge=(crease+raise)*sin(a);
  return v(side*(x+edge*sin(a)),y,(back?-1:1)*(z+(crease+raise)*mix(sin(b),cos(a),join))+3*(1-join));
}
function bottom(u:number,back:boolean){
  return 429+8*u+(back?21:24)*Math.max(0,1-Math.abs(u-.75)/.145);
}

type UV=(s:number,t:number)=>T.Vector3;
export function makeKit():T.Group{
  const root=new T.Group();root.name='Lark | feather uniform';
  const knit=paint('#bf1029','#790a20',.92,'#dd2037');
  const piping=paint('#480e22','#230c19',0);
  const cream=paint('#ffefda','#c99979',0,'#fff9ed');
  const gilt=paint('#f7ce8d','#c58a55',0);
  const quill=paint('#551021','#320f1c',0);
  const scarlet=paint('#9f1025','#63091e',0);
  const seam=paint('#831226','#4f0d21',0);
  function sheet(name:string,m:T.Material,n:number,h:number,p:UV,flip=false){
    const xyz:number[]=[],index:number[]=[];
    for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
      const pt=p(i/n,j/h);
      const up=ease((pt.y-586)/174);
      const belt=ease((pt.y-510)/64)*(1-ease((pt.y-598)/90));
      pt.y-=4*ease((pt.y-756)/19)*ease(pt.z/20);
      pt.x*=1+.21*belt-.09*hill(pt.y-537,25)+.235*ease((pt.y-600)/45);
      pt.z=pt.z*(1.1+.26*belt+.52*ease((pt.y-600)/55)-.16*up)
        +16+12*belt-6*up+9*hill(pt.y-691,36)+18*hill(pt.y-591,20)*ease(pt.z/30)-22*hill(pt.y-552,33)*ease(pt.z/48);
      xyz.push(pt.x,pt.y,pt.z);
      if(i===n||j===h)continue;
      const a=j*(n+1)+i,b=a+n+1;
      if(flip)index.push(a,b,a+1,b,b+1,a+1);
      else index.push(a,a+1,b,b,a+1,b+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(index);g.computeVertexNormals();
    const mesh=new T.Mesh(g,m);mesh.name=name;root.add(mesh);
  }
  for(const side of [-1,1]){
    for(const back of [false,true]){
      const angle=(a:number)=>side*(back?pi-a:a),flip=(side<0)!==back;
      sheet('knit',knit,56,53,(s,t)=>{
        const a=s*pi/2;return shirt(angle(a),mix(589,rim(a,back),t));
      },flip);
      for(const [start,end,m] of [[0,2.3,piping],[2.3,8.8,cream],[8.8,10.4,piping]] as const){
        sheet('neck binding',m,26,3,(s,t)=>{
          const a=neck*s,offset=mix(end,start,t);
          return shirt(angle(a+offset*.0097*s),rim(a,back)-offset*(back?1:1.18)*(1-s**4),1.05);
        },flip);
        sheet('armhole binding',m,40,3,(s,t)=>{
          const u=s*s,a=mix(strap,pi/2,u);
          const offset=mix(end,start,t);
          return shirt(angle(a-.017*offset*(1-u*u)),rim(a,back)-offset*u,1.15);
        },flip);
      }
      sheet('side insert',cream,5,24,(s,t)=>shirt(angle(pi/2-.09*s),mix(599,692,t),.94),!flip);
      sheet('side piping',piping,2,24,(s,t)=>shirt(angle(pi/2-.09-.018*s),mix(599,692,t),.94),!flip);
      for(const [lo,hi,m] of [[0,2,piping],[2,11,cream],[11,13,piping],[13,16,knit],[16,161,knit]] as const){
        sheet('shorts',m,48,hi===161?42:4,(u,t)=>{
          const y=bottom(u,back),z=hi===161?mix(y+16,589,t):y+mix(lo,hi,t);
          return leg(side,back,u,z,hi===161?0:.5);
        },(side<0)!==back);
      }
      sheet('waist gathers',scarlet,62,7,(s,t)=>{
        const a=s*pi/2;
        const r=1.2*sin(30*a)*sin(pi*t);
        return v(side*(66+r)*sin(a),573+20*t-3*cos(a),(back?-1:1)*(51+r)*cos(a));
      },flip);
      sheet('waist piping',seam,45,2,(s,t)=>{
        const a=s*pi/2;return v(side*66*sin(a),572+2*t-3*cos(a),(back?-1:1)*46*cos(a));
      },flip);
      sheet('hem stitch',seam,48,1,(s,t)=>leg(side,back,s,bottom(s,back)+16+t*.82,1.05),flip);
    }
    for(const [lo,hi,m] of [[neck,neck+.025,piping],[neck+.025,neck+.086,cream],[neck+.086,neck+.101,piping],[neck+.101,strap-.16,knit],[strap-.16,strap-.14,piping],[strap-.14,strap-.04,cream],[strap-.04,strap,piping]] as const){
      sheet('shoulder',m,12,20,(s,t)=>{
        const a=mix(lo,hi,s),y=rim(a,false),p=shirt(side*a,y),q=shirt(side*(pi-a),y);
        const pt=p.lerp(q,(1-cos(t*pi))*.5);
        pt.y+=sin(t*pi)*(8-2*smoothSlope(a));
        return pt;
      },side<0);
    }
  }
  function smoothSlope(a:number){return clamp((a-neck)/(strap-neck))}
  // Labels follow the finished curved fabric, including the waist folds.
  const number=[[0,8],[7,0],[34,0],[42,8],[42,26],[16,44],[16,49],[42,49],[42,62],[0,62],[0,38],[26,19],[26,13],[16,13],[16,21],[0,21]];
  const corners=number.map(([x,y])=>new T.Vector2(x,y));
  // Offset each edge independently to retain constant keyline width inside the 2.
  const normal=corners.map((p,i)=>{
    const edge=corners[(i+1)%corners.length].clone().sub(p).normalize();
    return new T.Vector2(edge.y,-edge.x);
  });
  for(const [width,lift,m] of [[2.7,.85,piping],[1.52,1.55,gilt],[0,2.24,cream]] as const){
    const contour=corners.map((p,i)=>{
      const a=normal[(i+corners.length-1)%corners.length],b=normal[i];
      return p.clone().addScaledVector(a.clone().add(b),width/(1+a.dot(b)));
    });
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(contour,[]))sheet('two',m,14,16,(s,t)=>{
      const p=contour[i].clone().lerp(contour[j],s).lerp(contour[k],t);
      const y=680-(p.y-31)*.93,x=(p.x-21)*.94;
      const [w,,,e]=fit(y);
      return shirt(Math.asin(x/(w+e)),y,lift);
    },true);
  }
  function feather(map:(s:number,w:number,h:number)=>T.Vector3){
    for(const sign of [-1,1])for(let i=0;i<6;i++){
      const bounds=sign>0?[0,.15,.29,.46,.59,.77,1]:[0,.13,.27,.43,.56,.74,1];
      for(const [inset,height,m] of [[0,1.62,gilt],[.011,2.04,quill]] as const){
        sheet('feather vane',m,12,6,(s,t)=>{
          const a=bounds[i],b=bounds[i+1];
          const u=mix(a+(i===0?0:inset*s),b-inset*s,t);
          const g=u+.19*s*sin(pi*u);
          const w=(.14-.028*sign)*Math.pow(Math.max(0,sin(pi*g)),.76);
          const notch=1-(i===0?0:.48)*(1-t)**3;
          return map(g,sign*s*Math.max(.001,w-inset)*notch,height+.02*i);
        },sign<0);
      }
    }
    sheet('rachis',cream,2,48,(s,t)=>map(t,(s-.5)*.027*(1-t),2.95));
  }
  feather((t,w,h)=>shirt(-1.39+.96*t-w*1.43,599+94*t+w*50,h));
  feather((t,w,h)=>leg(-1,false,.971-.60*t+w*.79,462+105*t+w*70,h));
  feather((t,w,h)=>leg(-1,true,.31+.54*t-w*1.23,456+102*t+w*104,h));
  return root;
}
