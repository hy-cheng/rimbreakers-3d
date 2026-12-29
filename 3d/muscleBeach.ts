import { Box3, Frustum, Group, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import type { CourtCamera } from '../court';
import type { Artwork } from './arenaFans';
import { dryConcrete } from './coastConcrete';
import { wireMap } from './beachDetail';
import { oceanWalk } from './beachWalk';
import { weightYard } from './beachGym';
import { coastline } from './beachCoast';
import { BeachPeople } from './beachPeople';
import { recreation } from './beachRec';
import { park } from './beachPark';
import { beachSun } from './beachSun';

// A single batch may stretch for a whole block. Three's bounding sphere
// keeps that entire street in the draw list, even from the other baseline.
// Trim the two ends of each static index buffer without splitting the draw.
function promenadeView(root:Object3D) {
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

// The shore runs parallel to the long axis. Broadcast looks inland over the
// weight pen. The two Action views look along the promenade in opposite directions.
export function buildVenue(scene:Object3D,art:Artwork) {
  const root=new Group();
  root.name='Iron Tide';
  scene.add(root);
  const finish=dryConcrete(),links=wireMap(),people=new BeachPeople('musclebeach-locals');
  const lifters=new BeachPeople('musclebeach-lifters');
  oceanWalk(root,art,finish,people);
  weightYard(root,finish,links,people,lifters);
  recreation(root,finish,links,people);
  park(root,finish,people);
  coastline(root,people);
  beachSun(root);
  people.mount(art);
  lifters.mount(art);
  return promenadeView(root);
}
