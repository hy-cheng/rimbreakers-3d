import {complexion,eyes} from './portrait';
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
 if(!bare)g.add(eyes());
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
