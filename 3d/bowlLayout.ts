import { InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import type { BowlId } from './bowlArtFloor';

// The exported lower bowl has eight .8 m treads, each with a 5.4 m
// section of seating and a front rail. The new rooms replace whole bays,
// including risers and every material pass on the chairs. Run before
// camera cutaways cache the original transforms.
export function layoutGallery(root:Object3D,id:BowlId) {
  const stands = root.getObjectByName('Stands');
  const m = new Matrix4();
  stands?.traverse(node => {
    if (!(node instanceof InstancedMesh)) return;
    if (!node.name.startsWith('Seats') && !node.name.startsWith('Rail') &&
        !(node.parent===stands && node.material.name==='SA_Cast')) return;
    let count = 0;
    for (let i=0; i<node.count; i++) {
      node.getMatrixAt(i,m);
      const x = m.elements[12], y = m.elements[13], z = m.elements[14];
      if (y<4.2) {
        if (Math.abs(Math.abs(x)-2.7)<.01 && z< -10.79) continue;
        if (id!=='solstice' && Math.abs(x)>16.19 && Math.abs(z+Math.sign(x)*8.1)<.01) continue;
      }
      if (count!==i) node.setMatrixAt(count,m);
      count++;
    }
    node.count = count;
    node.instanceMatrix.needsUpdate = true;
    node.boundingBox = node.boundingSphere = null;
  });

  if (id==='solstice') return;
  // Flat boards, poles and foam fingers in the export share batches with
  // the trophy base, confetti, arena uplights and upper-tier spectators.
  const show = root.getObjectByName(id==='finals' ? 'Finals' : 'Gametime');
  show?.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const name = node.material.name;
    if (name==='Badge' || name==='SA_Ice' || (id==='gametime' && name==='SA_Ink')) {
      node.visible = false;
      return;
    }
    const g = node.geometry;
    const index = g.index;
    if (!index || !['SA_Ink','Glow','Flag','Phone','SA_Ivory','SA_Steel','SA_Lamp','Gold'].includes(name)) return;
    const pos = g.getAttribute('position');
    const indices:number[] = [];
    for (let i=0; i<index.count; i+=3) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      const x=Math.abs(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
      const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
      if (name==='SA_Ink' && x>1.4) continue;
      if (name==='Glow' && z< -10.14 && y<1.5 && (id==='gametime' || x>1.45)) continue;
      if (name==='Gold' && x<.48 && y>1 && z< -9.44) continue;
      if (x<5.64 && z< -11.22 && y<5.4) continue;
      indices.push(a,b,c);
    }
    if (indices.length!==index.count) g.setIndex(indices);
  });
}
