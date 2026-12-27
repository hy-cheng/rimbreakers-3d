import { Mesh, type Object3D } from 'three';
import type { BowlId } from './bowlArtFloor';
import { layoutBowlCorners } from './bowlCorners';

// Run before the cutaway pass caches the original instance transforms.
export function layoutGallery(root:Object3D,id:BowlId) {
  layoutBowlCorners(root,id);
  if (id==='solstice') return;
  // The export bakes signs, poles and handheld flags in front of the
  // original crowd. Keep the phones, truss lights and floor confetti.
  const show = root.getObjectByName(id==='finals' ? 'Finals' : 'Gametime');
  show?.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const name = node.material.name;
    if (['Badge','SA_Ink','SA_Ice','SA_Steel','Flag'].includes(name)) {
      node.visible = false;
      return;
    }
    // Light bars and confetti share their respective batches with
    // handheld signs, the old trophy, its lettering and lit plinth.
    const lamp = name==='SA_Lamp';
    if (!lamp && !['Glow','Gold','SA_Ivory'].includes(name)) return;
    const g = node.geometry;
    const index = g.index;
    if (!index) return;
    const pos = g.getAttribute('position');
    const indices:number[] = [];
    for (let i=0; i<index.count; i+=3) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
      if (lamp ? y>7 : y<.04) indices.push(a,b,c);
    }
    if (!indices.length) node.visible = false;
    else if (indices.length!==index.count) g.setIndex(indices);
  });
}
