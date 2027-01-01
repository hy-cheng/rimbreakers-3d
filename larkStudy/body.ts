import {complexion} from './portrait';
import * as T from 'three';
import data from './anatomy.json';
import {ball,add,loft} from './shape';
import {footwear} from './footwear';
import {paint} from './surface';

export function body(bare=false){
 const g=new T.Group();
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(data.points,3));
 geo.setIndex(data.indices);geo.computeVertexNormals();
 const clay=new T.MeshStandardMaterial({color:0x8298b0,roughness:1});
 // Socks and shoes cover the feet. Keep their geometry intact for comparison.
 geo.setAttribute('rest',geo.attributes.position.clone());
 if(!bare){
  // Keep the original source buffer for the base-mesh comparison.
  const faces=data.indices,visible=[];
  for(let i=0;i<faces.length;i+=3){
   if(Math.max(...faces.slice(i,i+3).map(k=>data.points[3*k+1]))<808)visible.push(faces[i],faces[i+1],faces[i+2]);
  }
  geo.setIndex(visible);
  // Continue the existing neck rings up into the new jaw, with a single surface.
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
   const y=p.getY(i);
   if(y<780||y>808)continue;
   const t=T.MathUtils.smoothstep(y,780,806);
   p.setXYZ(i,p.getX(i)*(1-.12*t),y+43*t,p.getZ(i)+3*t);
  }
  geo.computeVertexNormals();
  geo.setAttribute('rest',p.clone());
 }
 add(g,geo,bare?clay:complexion(),'Anatomy');
 for(const s of [-1,1]){
  if(bare)ball(g,clay,[16.7*s,868,65.5],[7.6,7.6,7.6]);
  const kit=new T.Group();kit.name='Footwear';g.add(kit);
  kit.position.set(s*15,-7,32);kit.scale.set(1.25,.94,1.31);
  footwear(kit,s);
  for(const [y,end,col] of [[125,54,'#fff2e6'],[118,110,'#77142c'],[105,98,'#77142c']] as const){
   const r=end===54?24:24.7;
   loft(kit,paint(col),'Sock',[[66*s,y,-12,r,r*.91],[67*s,end,-11,r,r*.91]]);
  }
 }
 return g;
}
