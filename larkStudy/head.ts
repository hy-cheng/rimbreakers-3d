import * as T from 'three';
import {paint} from './surface';

type P=[number,number,number];
type Row=[number,number,number,number];
// Listening portrait. 91px from eye to chin, 36px mouth, 48px eye.
// y, half-width, anterior z, posterior z. Profile depths inferred.
const face:Row[]=[
 [0,1,26,24],[1.2,6.1,29,17],[4,11.6,32,7],[10,21.5,35,-9],
 [18,30,37,-21],[27,36,38,-33],[37,40,40,-40],[46,40.6,39.4,-43],
 [56,41,41,-44],[67,40,41,-43],[77,37,37,-40],[88,30,29,-31],
 [97,16,15,-18],[100,.1,-1,-1.1]
];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function section(rows:Row[],y:number){
 let j=1;
 while(j<rows.length-1&&y>rows[j][0])j++;
 const a=rows[Math.max(0,j-2)],b=rows[j-1],c=rows[j],d=rows[Math.min(rows.length-1,j+1)];
 const span=c[0]-b[0],t=T.MathUtils.clamp((y-b[0])/span,0,1);
 const val=(k:number)=>b[k]+(c[k]-b[k])*t*t*(3-2*t)+t*(1-t)*span*
   ((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]));
 return [val(1),val(2),val(3)];
}
function feature(x:number,y:number){
 const g=(a:number,b:number)=>Math.exp(-a*a-b*b);
 return 4.6*g(x/3.25,(y-34)/3.1)+1.9*g(x/3.1,(y-40)/9)+
 .7*g(x/10,(y-21)/5)-.75*g((Math.abs(x)-17)/12,(y-46)/6);
}
function skinZ(x:number,y:number){
 const [w,f,r]=section(face,y);
 return (f+r)/2+(f-r)/2*Math.pow(Math.max(0,1-(x/w)**2),.36)+feature(x,y);
}
export function makeHead(){
 const head=new T.Group();head.name='Lark portrait';
 const skin=paint('#ffc6a6','#dc896e',.64,'#ffe0c6');
 const bone=paint('#fffbf8','#d4bebe',.48,'#ffffff');
 const silk=paint('#f3e3de','#b39496',.52,'#fffdfa');
 const satin=paint('#e7ceca','#997d82',.56,'#fff9ef');
 const shadow=paint('#ba9a99','#745b62',.59,'#e0c3c1');
 const flat=(color:string)=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
 const ink=flat('#25171e'),liner=flat('#351924'),fold=flat('#a24b3e');
 const soft=flat('#70464a'),glow=flat('#fffef9'),blush=flat('#df8a72');
 const mesh=(g:T.BufferGeometry,m:T.Material,name:string)=>{
   const obj=new T.Mesh(g,m);obj.name=name;head.add(obj);return obj;
 };
 const surface=(name:string,m:T.Material,n:number,l:number,p:(u:number,v:number)=>T.Vector3,reverse=false)=>{
   const xyz:number[]=[],tri:number[]=[];
   for(let j=0;j<=l;j++)for(let i=0;i<=n;i++){
     xyz.push(...p(i/n,j/l).toArray());
     const k=i+j*(n+1);
     if(i<n&&j<l)tri.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setIndex(reverse?tri.reverse():tri);g.computeVertexNormals();
   return mesh(g,m,name);
 };
 function oval(name:string,m:T.Material,x:number,y:number,z:number,w:number,h:number,b:number){
   const o=mesh(new T.SphereGeometry(1,32,20),m,name);
   o.position.set(x,y,z);o.scale.set(w,h,b);return o;
 }
 function shell(rows:Row[],name:string,m:T.Material){
   surface(name,m,152,100,(u,v)=>{
     const edge=rows===face?0:70+5*Math.sin(u*2*Math.PI*4)**2;
     const y=T.MathUtils.lerp(edge,rows[rows.length-1][0],v);
     const [w,f,r]=section(rows,y),a=(u-.5)*Math.PI*2,x=w*Math.sin(a),c=Math.cos(a);
     const z=(f+r)/2+(f-r)/2*(c>0?c**.72:c);
     return V(x,y,z+(rows===face&&c>0?feature(x,y):0));
   });
 }
 shell(face,'Cheek to jaw',skin);
 function stripe(name:string,m:T.Material,z:number,points:P[]){
   const c=new T.CatmullRomCurve3(points.map(p=>V(...p)));
   surface(name,m,Math.max(20,points.length*6),2,(t,v)=>{
     const p=c.getPoint(t),dir=c.getTangent(t),w=p.z*(v-.5);
     const x=p.x-w*dir.y,y=p.y+w*dir.x;
     return V(x,y,skinZ(x,y)+z);
   });
 }
 const dot=(name:string,m:T.Material,x:number,y:number,w:number,h:number,z:number)=>{
   surface(name,m,16,12,(u,v)=>{
     const a=x+(u*2-1)*w,b=y+(v*2-1)*h*Math.sqrt(4*u*(1-u));
     return V(a,b,skinZ(a,b)+z);
   });
 };
 for(const s of [-1,1]){
   const draw=(m:T.Material,z:number,p:P[],n='Eye detail')=>stripe(n,m,z,p.map(([x,y,w])=>[s*x,y,w]));
   const top=(t:number)=>46.2+3.3*t+2.35*Math.sin(Math.PI*t);
   const low=(t:number)=>46.2+3.3*t-5.35*Math.sin(Math.PI*t)**.84;
   const x=(t:number)=>6.6+23*t;
   function eyes(name:string,m:T.Material,z:number,start=0,end=1,h=0,cy=46.9){
     surface(name,m,36,6,(u,v)=>{
       const t=start+u*(end-start),q=x(t)*s;
       const y0=low(t),y1=top(t);
       let y=y0+(y1-y0)*v;
       if(h)y=T.MathUtils.clamp(cy+(v*2-1)*h*Math.sqrt(4*u*(1-u)),y0,y1);
       return V(q,y,skinZ(q,y)+z);
     },s<0);
   }
   eyes('Porcelain sclera',flat('#fff5ee'),.12);
   const iris=(name:string,m:T.Material,z:number,w:number,h:number,y:number)=>{
     const center=17.15;
     eyes(name,m,z,(center-w-6.6)/23,(center+w-6.6)/23,h,y);
   };
   iris('Limbal ring',flat('#172239'),.23,4.85,5.2,47.65);
   iris('Icy blue',flat('#5897c9'),.32,4.1,4.85,47.4);
   iris('Iris glint',flat('#a2e1fa'),.40,3.57,2.25,44.85);
   iris('Pupil',flat('#182844'),.48,1.98,2.95,47.48);
   dot('Window',glow,s*17.15-1.95,48.15,1.18,1.07,.61);
   dot('Secondary glint',glow,s*17.15+2.28,45.15,.53,.51,.61);
   draw(ink,.72,[[6.3,46,.05],[9,47.97,.95],[15,49.92,1.8],[22,50.62,2.45],[28,50.3,3.55],[32.5,51.5,1.5],[35,53,.01]]);
   draw(ink,.69,[[25.6,49.6,2],[29.5,49,2.8],[32,48.85,.02]]);
   draw(ink,.69,[[27.5,50.4,1.75],[30.5,52.1,1.05],[31.25,53.65,.02]]);
   draw(liner,.56,[[9,44.9,.01],[15.5,42.6,.42],[22,43.7,.68],[27.4,47,1.18],[29.8,49.1,1.8]]);
   draw(fold,.24,[[8,49.5,.02],[13,52,.64],[22,53,.39],[26,52.75,.01]]);
   draw(blush,.18,[[18,40,.01],[23,40.5,.63],[26.8,42,.02]]);
   draw(ink,.23,[[6,56.9,.01],[10,59.45,2.71],[19,61.03,3.14],[25.5,60.76,2.08],[32,58.25,.05]],'Brow silhouette');
   draw(flat('#735f5f'),.36,[[6.3,57,.01],[10,59.39,2.15],[19,60.86,2.47],[25.5,60.62,1.59],[31,58.5,.01]]);
   draw(soft,.48,[[2.1,31.6,.01],[2.93,31.75,.55],[3.8,31.76,.04]],'Nostril');
   oval('Ear',skin,s*40,28,1,6.8,10,4.72).rotation.z=-s*.30;
   oval('Concha',paint('#e6997b','#af563d',.25),s*41.6,29,4.1,4.1,6.48,1.9).rotation.z=-s*.30;
   oval('Ear fold',skin,s*40,27.1,5.2,2.2,4.63,1.4);
   const ring=mesh(new T.TorusGeometry(4.6,.82,12,48),paint('#ece8e8','#75677d',.47,'#ffffff'),'Silver hoop');
   ring.position.set(s*41.8,14.5,2);ring.rotation.y=s*.86;ring.scale.y=1.31;
 }
 stripe('Nose plane',fold,.47,[[.2,37.4,.01],[1.66,35.2,.55],[1.58,33.4,.61],[.86,31.73,.03]]);
 dot('Nose glint',flat('#ffebd4'),-1.3,35.3,.91,.65,.47);
 stripe('Lower lip',blush,.28,[[-5,19.4,.01],[.2,18.64,1.35],[5.5,18.99,.04]]);
 stripe('Lip light',flat('#ffebdb'),.43,[[-3.8,20,.01],[-1,20,.74],[2.4,20.1,.01]]);
 stripe('Smile',liner,.48,[[-10.8,25.28,.11],[-9.34,24.82,1.02],[-5.7,23.24,.79],[-.79,22.58,.32],[3,22.78,.68],[7,22.44,.73],[9.4,22.39,.01]]);
 dot('Dimple',liner,-10.3,25.12,.83,.63,.51);
 // Elliptical tapered locks, with two accent ribbons on the actual surface.
 function lock(mat:T.Material,points:Row[],guide:P=[0,0,1],depth=.68,shine=false){
   const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(x,y,z)));
   const steps=(points.length-1)*7;
   const lanes=Array.from({length:steps+1},(_,i)=>{
     const t=i/steps,p=curve.getPoint(t),d=curve.getTangent(t);
     const a=V(...guide),side=d.clone().cross(a).normalize(),normal=side.clone().cross(d);
     const b=t*(points.length-1),j=Math.min(points.length-2,Math.floor(b));
     const w=points.map(k=>k[3]);
     const minimum=.02;
     const u=b-j,prev=w[Math.max(0,j-1)],next=w[Math.min(w.length-1,j+2)];
     const width=Math.max(minimum,w[j]+(w[j+1]-w[j])*u*u*(3-2*u)+u*(1-u)*.5*((1-u)*(w[j+1]-prev)-u*(next-w[j])));
     return (theta:number,e=0)=>p.clone().addScaledVector(normal,Math.cos(theta)*(depth*width+e))
       .addScaledVector(side,Math.sin(theta)*(width+e));
   });
   surface('Sculpted lock',mat,18,steps,(u,v)=>lanes[Math.round(v*steps)]((u-.5)*Math.PI*2));
   function ribbon(m:T.Material,first:number,last:number,theta:number,size:number){
     const start=Math.round(first*steps),end=Math.round(last*steps);
     surface('Strand',m,2,end-start,(u,v)=>{
       const a=theta+.35*(v-.5)+size*(u-.5)*Math.sin(Math.PI*v);
       return lanes[start+Math.round(v*(end-start))](a,.22);
     });
   }
   if(shine){
     ribbon(soft,.16,.92,-.88,.064);
     ribbon(glow,.15,.47,.29,.44);
     ribbon(glow,.26,.41,.62,.17);
   }
 }
 shell([[69,40,39,-45],[74,44,40,-47],[85,43,39,-46],
   [96,36,31,-40],[103,25,21,-29],[107,14,10,-17],[109,.1,-3,-3.1]],'Silver crown',silk);
 oval('Underlayer',shadow,0,50,-25,47,53,31);
 oval('Nape',shadow,0,24,-32,36,29,18);
 // Graduated waves move out of the nape and turn up toward the ears.
 for(let i=-4;i<=4;i++){
   const a=i*.35,b=Math.sin(a),c=Math.cos(a),h=Math.cos(i*2.74)*5;
   const pt=(r:number,y:number,w:number,shift=0):Row=>[r*b+c*shift,y,-13-r*c+b*shift,w];
   lock(i%2?satin:shadow,[pt(22,80,5),pt(34,61,12),pt(42,40,14),pt(46,20,11,6),
      pt(39,3,9,3),pt(35,-12+h,6,7),pt(38,-11+h,.03,18)],[b,.03,-c],.8,true);
   lock(i%2?silk:satin,[pt(6,106,4),pt(20,99,9),pt(36,82,13),pt(47,61,13),
     pt(49,48+h,9,4),pt(54,40+h,5,12),pt(55,48+h,.02,20)],[b,.03,-c],.75,true);
 }
 for(const s of [-1,1]){
   const low=s<0?-4:4.5;
   const fan=(m:T.Material,k:Row[],dep=.68,shine=true,n:P=[.28*s,0,1])=>{
     lock(m,k.map(([x,y,z,w])=>[s*x*(1-s*.063),y+low*Math.min(1,x/48)+s*2.6*Math.sin(.17*y),z,w]),n,dep,shine);
   };
   fan(shadow,[[34,58,-10,8],[45,40,-15,13],[44,24,-19,11],[52,9,-14,8],[50,0,-10,6],[38,-7,-2,2],[33,-3,-1,.02]],.85,false);
   fan(shadow,[[23,44,-15,10],[35,24,-22,9],[33,8,-19,7],[29,-7,-16,5],[20,-15,-22,2],[17,-9,-23,.02]],.75,false);
   fan(satin,[[35,54,-17,7],[41,31,-15,11],[47,21,-15,9],[56,14,-14,7],[64,13,-13,4],[71,21,-17,.01]],.78,true);
   fan(silk,[[36,63,-4,7],[49,45,-8,11],[55,32,-6,9],[66,26,-4,6],[74,28,0,3],[78,37,1,.01]]);
   fan(satin,[[24,94,-10,6],[40,83,-6,12],[50,66,-8,13],[62,53,-10,10],[73,49,-7,5],[82,59,-2,.01]],.89);
   fan(silk,[[14,103,2,5],[35,92,6,12],[48,73,3,13],[58,65,6,9],[69,65,10,5],[76,74,9,.01]]);
   fan(satin,[[29,76,20,6],[39,60,22,12],[47,56,19,11],[55,48,18,8],[58,38,16,4],[53,30,14,.01]],.95);
   fan(bone,[[24,88,12,6],[34,74,22,10],[46,62,22,11],[57,55,21,7],[67,56,18,4],[73,63,14,.01]]);
   fan(silk,[[2,97,20,3],[13,102,24,8],[28,96,21,11],[43,84,19,11],[55,79,17,8],[61,80,18,4],[66,89,20,.01]]);
   fan(shadow,[[0,71,41,.05],[6,76,41,3],[13,78,40,4.8],[21,74,37,5.2],[29,69,30,.02]],.51,false);
   fan(satin,[[3,74,38,2],[10,82,40,6],[20,80,36,8],[33,66,30,7],[39,48,26,6],[37,36,29,4],[30,31,31,2],[24,33,34,.02]]);
   fan(silk,[[0,73,41,.8],[8,88,41,6],[19,88,38,8],[28,74,35,9],[36,61,33,7],[46,53,31,5],[56,55,27,.01]]);
   fan(bone,[[0,77,41,1.3],[7,92,41,5],[17,94,40,8],[27,84,40,8],[35,73,37,8],[44,66,36,6],[54,65,35,3],[60,72,30,.02]]);
   fan(silk,[[1,88,37,1],[8,99,35,5],[19,100,35,6],[34,90,32,7],[45,82,29,6],[56,80,29,4],[64,87,26,.01]]);
 }
 lock(bone,[[-.6,78,42,1],[-3,98,37,2.8],[-12,110,27,2.2],[-23,112,20,1.1],[-34,105,11,.02]]);
 lock(bone,[[-19,90,39,2],[-27,78,42,5],[-38,68,41,4.4],[-47,68,40,2.3],[-52,75,37,.01]]);
 lock(silk,[[24,80,40,1],[32,69,38,5],[42,61,39,4.4],[51,58,38,2],[59,60,36,.01]]);
 return head;
}
