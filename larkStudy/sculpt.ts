import * as T from 'three';
import {surface,ball,line} from './shape';
import {paint} from './surface';
import {eyes,complexion} from './portrait';

// HeadSheet.png, front x=330, chin row 472. 0.30 units per pixel.
// Height from chin, half width, front depth, rear depth. Side uses ear as datum.
const cuts=[
 [0,.1,68,67.9],[.9,5,72,59],[5,13,74,44],[12,24,75,21],
 [16,27,75.5,13],[24,30,76,3],[32,33,76,-6],[43,36,76,-15],
 [53,36.8,74,-20],[64,37.6,76,-22],[76,38,76,-21],
 [90,36,70,-14],[103,23,53,0],[107,12,38,14],[109,.1,26,25.9]
];
function section(h:number){
 let i=1;
 while(i<cuts.length-1&&h>cuts[i][0])i++;
 const a=cuts[Math.max(0,i-2)],b=cuts[i-1],c=cuts[i],d=cuts[Math.min(i+1,cuts.length-1)];
 const span=c[0]-b[0],t=T.MathUtils.clamp((h-b[0])/span,0,1);
 return [1,2,3].map(j=>T.MathUtils.lerp(b[j],c[j],t*t*(3-2*t))+
   t*(1-t)*span*((1-t)*(c[j]-a[j])/(c[0]-a[0])-t*(d[j]-b[j])/(d[0]-b[0])));
}
const bell=(u:number)=>Math.exp(-u*u);
function relief(x:number,h:number){
 const nose=Math.max(0,Math.min((h-34)/7,(54-h)/13,1));
 return 6.2*nose*bell(x/3.9)+1.1*bell((h-28)/1.65)*bell(x/7)
  +.84*bell((h-23)/1.65)*bell(x/6);
}
function faceZ(x:number,y:number){
 const h=y-813,[w,f,r]=section(h);
 return (f+r+(f-r)*Math.pow(Math.max(0,1-(x/w)**2),.35))/2+relief(x,h);
}
export function likeness(root:T.Group,hair:T.Group){
 const skull=new T.Group();skull.name='Lark head';
 const face=surface(skull,complexion(),'Portrait',192,164,(t,a)=>{
  const h=109*(1-t),[w,f,r]=section(h),x=w*Math.cos(a),z=Math.sin(a);
  return [x,813+h,(f+r+(f-r)*(z>0?z**.7:z))/2+(z>0?relief(x,h)*Math.min(1,z*3):0)];
 });
 face.geometry.setAttribute('rest',face.geometry.attributes.position.clone());
 const neck=paint('#ffcbad','#be7359',.53);

 for(const s of [-1,1]){
  ball(skull,neck,[s*36,845,36],[7,10,6]);
  ball(skull,paint('#cf7b60','#9b5143',.38),[s*39,846,40],[3.7,6.2,2.4]);
  line(skull,paint('#8a4131','#592528',0),.56,[s*35,842,42],[s*39,842,43],[s*41,848,42],[s*38,851,42],[s*36,849,42]);
  line(skull,neck,.92,[s*36,844,43],[s*39,845,43],[s*37,849,43]);
  const hoop=new T.Mesh(new T.TorusGeometry(4,.82,10,40),paint('#f3f2fa','#8c7a80',.49));
  hoop.position.set(s*37,832,40);hoop.rotation.y=s*.95;hoop.scale.y=1.34;skull.add(hoop);
 }
 skull.add(hair,eyes(faceZ));
 const pivot=new T.Vector3(0,849,27);
 skull.rotation.set(-.167,0,.025);
 skull.position.copy(pivot).sub(pivot.clone().applyQuaternion(skull.quaternion));
 root.add(skull);
}
