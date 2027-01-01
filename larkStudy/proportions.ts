import * as T from 'three';

const smooth=T.MathUtils.smoothstep;
export const extraHeight=110;

// Place the added length on the shafts, clear of the ankle, patella and hip.
function elongate(y:number,start:number,end:number){
 const t=T.MathUtils.clamp((y-start)/(end-start),0,1);
 return t+.42*t*(1-t)*(2*t-1);
}
function reshape(mesh:T.Mesh){
 const p=mesh.geometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const height=56*elongate(y,88,247)+(extraHeight-56)*elongate(y,275,404);
  const blend=(1-smooth(Math.abs(x),125,166))*smooth(y,99,175)*(1-smooth(y,402,571));
  const thigh=smooth(y,245,367);
  const axis=96-20*smooth(y,90,265)-20*thigh;
  const depth=15+15*smooth(y,150,275);
  // Reduce girth about each leg's axis, blending into a shared pelvic section.
  const inset=(.145-.024*thigh)*blend;
  const center=Math.sign(x)*axis*(1-smooth(y,306,394));
  p.setXYZ(i,x-(x-center)*inset,y+height,z-(z-depth)*inset);
 }
 mesh.geometry.computeVertexNormals();
}

export function lengthen(root:T.Group){
 for(const child of root.children){
  if(child.name==='Footwear')continue;
  if(child.name==='Anatomy'||child.name==='Lark | feather uniform'){
   child.traverse(o=>{if(o instanceof T.Mesh)reshape(o)});
  }else child.position.y+=extraHeight;
 }
}
