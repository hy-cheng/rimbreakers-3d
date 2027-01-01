import * as T from 'three';
import {paint} from './surface';
import sections from './sections.json';

const pi=Math.PI,sin=Math.sin,cos=Math.cos,v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));
const hill=(x:number,w:number)=>Math.exp(-((x/w)**2));

function cubic(values:number[],t:number){
 const [a,b,c,d]=values;
 return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}
// Interpolate the fabric envelope. Only the garment receives ease and fold offsets.
function cloth(t:number,y:number,d:number){
 const u=Math.abs(t)*48/pi,r=(y-390)/5,i=Math.floor(u),j=Math.floor(r);
 const sample=(axis:number)=>cubic([-1,0,1,2].map(k=>{
  const row=sections[Math.max(0,Math.min(78,j+k))];
  return cubic([-1,0,1,2].map(n=>{
   const q=i+n;
   return row[q<0?-q:q>48?96-q:q][axis]*(axis===0&&(q<0||q>48)?-1:1);
  }),u-i);
 }),r-j);
 return v(Math.sign(t)*sample(0)+sin(t)*d,y,sample(1)+cos(t)*d);
}
function shirt(t:number,y:number,lift=0){
 const x=sin(t),q=y-609-12*x-4*sin(2*t);
 const gather=hill(y-615,27)*(.65*sin(9*t+.044*y)+
  2.1*hill(q,4)-.8*hill(q+5,3)+1.6*hill(q-13+9*x,5));
 const d=3.8+lift+1.34*gather+1.8*hill(y-599-5*x,4)+1.6*hill(y-661,17)+3.6*hill(y-677,12)*Math.max(0,cos(t));
 const p=cloth(t,y,d);
 p.x=mix(p.x,94*sin(t),ease((y-742)/31));
 return p;
}
const neck=.49,strap=.995;
function rim(t:number,back:boolean){
 if(t<neck)return back?757+17*(t/neck)**2:722+52*(t/neck)**1.23;
 if(t<strap)return 774-6*(t-neck)/(strap-neck);
 return 768-74*Math.sqrt(Math.max(0,1-((pi/2-t)/(pi/2-strap))**1.65));
}
function leg(side:number,back:boolean,u:number,y:number,raise=0){
 const a=u*pi/2,b=pi*u,join=ease((y-404)/29);
 const tension=hill(y-469,42)*hill(u-.18,.25)*
   (3.1*hill(y-461-64*u,6)-1.7*hill(y-454-64*u,4)+2.3*hill(y-448+36*u,5));
 const wrinkle=(back?.28:1)*tension+hill(y-566,22)*sin(u*29+side+.04*y)*.95+
   hill(y-471,31)*(1.6*hill(y-449-59*u,5)-.7*hill(y-456-59*u,4));
 const theta=mix(Math.asin(.5-.5*cos(b)),a,ease((y-418)/62));
 const p=cloth(side*(back?pi-theta:theta),y,4.5+wrinkle+raise);
 const hem=v(side*(56-(55.8+raise)*cos(b)),y,24+(back?-1:1)*((back?68:55)+raise)*sin(b));
 return hem.lerp(p,join);
}
function bottom(u:number,back:boolean){
 return 397+27*u+(back?21:27)*Math.max(0,1-Math.abs(u-.75)/.145);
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
        return cloth(angle(a),572+23*t-3*cos(a),5.1+.42*r);
      },flip);
      sheet('waist piping',seam,45,2,(s,t)=>{
        const a=s*pi/2;return cloth(angle(a),572+2*t-3*cos(a),5.9);
      },flip);
      sheet('hem stitch',seam,48,1,(s,t)=>leg(side,back,s,bottom(s,back)+16+t*.82,1.05),flip);
    }
    for(const [lo,hi,m] of [[neck,neck+.025,piping],[neck+.025,neck+.086,cream],[neck+.086,neck+.101,piping],[neck+.101,strap-.16,knit],[strap-.16,strap-.14,piping],[strap-.14,strap-.04,cream],[strap-.04,strap,piping]] as const){
      sheet('shoulder',m,12,20,(s,t)=>{
        const a=mix(lo,hi,s),y=rim(a,false),p=shirt(side*a,y),q=shirt(side*(pi-a),y);
        const pt=p.lerp(q,(1-cos(t*pi))*.5);
        pt.y+=sin(t*pi)*(5-2*smoothSlope(a));
        return pt;
      },side<0);
    }
  }
  // Flatlock rise and hip seams follow the stretched panels.
  for(const back of [false,true]){
   sheet('rise',seam,3,56,(s,t)=>{
    const p=leg(1,back,0,mix(416,571,t),1.05);
    p.x=(s-.5)*(back?1.1:1.65);
    return p;
   },back);
  }
  for(const side of [-1,1]){
   sheet('hip seam',seam,3,40,(s,t)=>leg(side,false,.965+.013*s,435+135*t,.84),side<0);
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
      const w=shirt(pi/2,y).x;
      return shirt(Math.asin(x/w),y,lift);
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
  feather((t,w,h)=>leg(-1,false,.953-.69*t+w*.79,457+106*t+w*70,h));
  feather((t,w,h)=>leg(-1,true,.31+.54*t-w*1.23,438+119*t+w*104,h));
  return root;
}
