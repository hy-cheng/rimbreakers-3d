import { BufferGeometry, Mesh, Object3D } from 'three';
import type { MatchState } from '../../sim/types';

export const fibaRadius = 6.75;
export const fibaCorner = 6.60;

// The GLBs bake a 24 × 14 court, with the arc centred on each basket.
// Retain each venue's strip width and shader, including Sakura's wider ink.
function reshapeLines(geometry: BufferGeometry, width: number, radius: number, street: boolean) {
  const p = geometry.getAttribute('position');
  const sweep = Math.acos(-1.5 / 6);
  const join = Math.asin(fibaCorner / fibaRadius);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.abs(z) >= 6.96) {
      // Sidelines, apron, centre stripe and baseline ends only.
      const edge = Math.abs(z) + width / 2 - 7;
      // The street's asphalt apron ends where the driveway rises.
      p.setZ(i, Math.sign(z) * (street ? Math.min(edge, 7.60) : edge));
      continue;
    }
    if (radius !== fibaRadius) continue;
    const dx = 10.5 - Math.abs(x);
    const offset = Math.hypot(dx, z) - 6;
    if (Math.abs(Math.abs(offset) - .0325) > .0001 && Math.abs(Math.abs(offset) - .06) > .0001) continue;
    // Reserve the final segment at each end of the 128-segment arc
    // for a straight line from the circle intersection to the baseline.
    const step = Math.round(Math.atan2(z, dx) * 64 / sweep);
    const angle = step * join / 63;
    if (Math.abs(step) === 64) {
      p.setX(i, Math.sign(x) * 12);
      p.setZ(i, Math.sign(z) * (fibaCorner + offset));
    } else {
      const r = radius + offset;
      const lateral = Math.abs(step) === 63 ? Math.sign(z) * (fibaCorner + offset) : r * Math.sin(angle);
      p.setX(i, Math.sign(x) * (10.5 - Math.sqrt(Math.max(0, r*r - lateral*lateral))));
      p.setZ(i, lateral);
    }
  }
}

// Keep original positions for legacy replays. No geometry work on ordinary frames.
export function mountCourtLines(root: Object3D) {
  const patches: ((width: number, radius: number) => void)[] = [];
  const street = !!root.getObjectByName('StreetCourt');
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node.name === 'CourtBoundary') {
      patches.push(width => {
        node.scale.z = width / 14;
        node.updateMatrix();
        node.updateMatrixWorld(true);
      });
      return;
    }
    const lines = node.name.startsWith('CourtGraphics');
    const deck = node.name.startsWith('Deck');
    const ramp = street && node.name.startsWith('StreetCourt') && node.material.name === 'Pave';
    const inset = node.name.startsWith('Acrylic') || node.name === 'Hardwood_Boardwalk';
    if (!lines && !deck && !ramp && !inset) return;
    const geometry: BufferGeometry = node.geometry;
    const p = geometry.getAttribute('position');
    const saved = p.clone();
    patches.push((width, radius) => {
      for (let i = 0; i < p.count; i++) p.setXYZ(i, saved.getX(i), saved.getY(i), saved.getZ(i));
      if (lines) reshapeLines(geometry, width, radius, street);
      else if (ramp) {
        // Only the two driveways alongside play project past the new line.
        // Keep their upper edges, kerbs and sidewalk joins in place.
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i);
          if (Math.abs(x) < 14 && Math.abs(z) > 7.4 && Math.abs(z) < 7.45) {
            p.setZ(i, z + Math.sign(z) * Math.max(0, width / 2 - 7.32));
          }
        }
      }
      else {
        // Rooftop has flush tiles beside the playing surface. Move their
        // inner edge with the acrylic so they cannot overlap the floor.
        for (let i = 0; i < p.count; i++) {
          const z = p.getZ(i);
          if (!deck || Math.abs(Math.abs(z) - 7) < .01) p.setZ(i, z + Math.sign(z) * (width / 2 - 7));
        }
      }
      p.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    });
  });
  let width = 14, radius = 6;
  return (state: MatchState) => {
    const w = state.courtWid || 14, r = state.threeRadius || 6;
    if (width === w && radius === r) return;
    width = w;
    radius = r;
    for (const patch of patches) patch(width, radius);
  };
}
