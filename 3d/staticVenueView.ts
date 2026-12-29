import { Box3, Frustum, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import type { CourtCamera } from '../court';

// A single batch can span a city block or a grove. Three's bounding sphere
// keeps that entire batch in the draw list, even from the other baseline.
// Trim the two ends of each static index buffer without splitting the draw.
export function staticVenueView(root:Object3D) {
  const clip=new Matrix4(),frustum=new Frustum(),point=new Vector3();
  const rows:{mesh:Mesh;bounds:Box3[];count:number}[]=[];
  const chunk=6*96; // complete quads, kept in the artist's original order
  root.updateWorldMatrix(true,true);
  root.traverse(mesh=>{
    if(!(mesh instanceof Mesh)||!mesh.frustumCulled)return;
    const g=mesh.geometry,index=g.index;
    if(!index)return;
    const bounds:Box3[]=[];
    for(let start=0;start<index.count;start+=chunk){
      const box=new Box3(),end=Math.min(start+chunk,index.count);
      for(let i=start;i<end;i++)
        box.expandByPoint(point.fromBufferAttribute(g.attributes.position,index.getX(i)));
      if(g.attributes.across)box.expandByScalar(1.4);
      bounds.push(box.applyMatrix4(mesh.matrixWorld));
    }
    rows.push({mesh,bounds,count:index.count});
  });
  return ({lens}:CourtCamera)=>{
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));
    for(const {mesh,bounds,count} of rows){
      if(!mesh.parent?.visible)continue;
      let first=0,last=bounds.length-1;
      while(first<=last&&!frustum.intersectsBox(bounds[first]))first++;
      mesh.visible=first<=last;
      if(!mesh.visible)continue;
      while(last>first&&!frustum.intersectsBox(bounds[last]))last--;
      const offset=first*chunk;
      mesh.geometry.setDrawRange(offset,Math.min(count,(last+1)*chunk)-offset);
    }
  };
}
