import * as T from 'three';

export type Pt=[number,number,number];
// x, y, z, lateral radius, front radius, optional rear radius
export type Ring=[number,number,number,number,number,number?];
export const vec=(p:Pt)=>new T.Vector3(...p);
export function add(g:T.Object3D,geo:T.BufferGeometry,m:T.Material,name='Detail'){
 const o=new T.Mesh(geo,m);o.name=name;g.add(o);return o;
}
export function line(g:T.Object3D,m:T.Material,r:number,...p:Pt[]){
 return add(g,new T.TubeGeometry(new T.CatmullRomCurve3(p.map(vec)),p.length*4,r,8),m);
}
export function ball(g:T.Object3D,m:T.Material,p:Pt,s:Pt){
 const o=add(g,new T.SphereGeometry(1,28,18),m);o.position.set(...p);o.scale.set(...s);return o;
}
export function surface(g:T.Object3D,m:T.Material,name:string,n:number,k:number,at:(t:number,a:number)=>Pt,flip=false){
 const points:number[]=[],tri:number[]=[];
 for(let i=0;i<=k;i++)for(let j=0;j<n;j++){
   points.push(...at(i/k,j*Math.PI*2/n));
   if(!i)continue;
   const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
   if(flip)tri.push(a,a+n,b,b,a+n,b+n);
   else tri.push(a,b,a+n,b,b+n,a+n);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(tri);geo.computeVertexNormals();
 return add(g,geo,m,name);
}
// Top to bottom. For bent limbs rotate the section about the screen-normal axis.
export function loft(g:T.Object3D,m:T.Material,name:string,rows:Ring[],bend=false){
 const xyz=new T.CatmullRomCurve3(rows.map(([x,y,z])=>new T.Vector3(x,y,z)),false,'catmullrom',.44);
 const radii=new T.CatmullRomCurve3(rows.map(([,,,x,z,r])=>new T.Vector3(x,z,r??z)),false,'catmullrom',.42);
 return surface(g,m,name,36,(rows.length-1)*5,(t,a)=>{
   const p=xyz.getPoint(t),r=radii.getPoint(t),axis=bend?xyz.getTangent(t):null;
   const phi=axis?Math.atan2(axis.x,-axis.y):0;
   const x=Math.max(.05,r.x)*Math.cos(a),z=Math.sin(a);
   return [p.x+x*Math.cos(phi),p.y+x*Math.sin(phi),p.z+z*Math.max(.05,z>0?r.y:r.z)];
 });
}
