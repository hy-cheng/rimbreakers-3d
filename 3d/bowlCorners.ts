import { Color, InstancedMesh, Matrix4, Object3D } from 'three';
import type { BowlId } from './bowlArtFloor';

// The bowl export is made up of 5.4 m bays. Each lower tier has eight
// rows, rising .38 m per .8 m of depth. Solstice opens on the far
// corners. Gametime and Finals face the opposite sideline.
const halfEnd = 16.2, halfSide = 10.8, bay = 5.4;
const halfDoor = bay / 2, diagonal = halfDoor * Math.SQRT2;
const inset = 1.18;
export const gateX = halfEnd - inset * Math.SQRT1_2;
export const gateZ = halfSide - inset * Math.SQRT1_2;
// The service openings sit six rows back, below the continuous seating.
const mouth = -3.28;
const lowerRows = 8, shortened = Math.ceil(diagonal/.8);
const signs = [-1, 1] as const;

export function entranceSide(id: BowlId) {
  return id === 'solstice' ? -1 : 1;
}

function portal(end: number, side: number) {
  return new Matrix4().makeRotationY(-end * (side > 0 ? 3 : 1) * Math.PI / 4)
    .setPosition(end * gateX, 0, side * gateZ);
}

// Omit the short rows abutting a portal. These bays get individual
// full-size chairs in the triangular spaces outside the diagonal walls.
function interrupted(m: Matrix4, side: number) {
  const x = Math.abs(m.elements[12]), y = m.elements[13], z = side * m.elements[14];
  if (y >= .55 + shortened*.38 - .01) return false;
  return (Math.abs(x - (halfEnd - halfDoor)) < .01 && z > halfSide - .01)
    || (Math.abs(z - (halfSide - halfDoor)) < .01 && x > halfEnd - .01);
}

// Run before foregroundProps takes its snapshot. All material primitives
// need identical transforms, including the ones the orbit hides and restores.
export function layoutBowlCorners(root: Object3D, id: BowlId) {
  const side = entranceSide(id);
  const m = new Matrix4();
  // Both tunnels are exported together. Keep all their material passes
  // with their corner seats when Broadcast removes the near sideline.
  if (side > 0) {
    const tunnels = root.getObjectByName('Tunnel')?.parent;
    const cutaway = root.getObjectByName('BroadcastCutawayStands');
    if (tunnels && cutaway) cutaway.add(tunnels);
  }
  for (const name of ['Stands','BroadcastCutawayStands']) {
    const stands = root.getObjectByName(name);
    if (!stands) continue;
    const entryBank = (side > 0) === (name === 'BroadcastCutawayStands');
    stands.traverse(node => {
      if (!(node instanceof InstancedMesh)) return;
      if (node.name.startsWith('Tunnel')) {
        for (let i = 0; i < node.count; i++) {
          node.getMatrixAt(i, m);
          const gate = portal(Math.sign(m.elements[12]),side);
          if (id !== 'finals') {
            gate.multiply(new Matrix4().makeTranslation(0,0,mouth))
              .multiply(new Matrix4().makeScale(.72,.78,.75));
          }
          node.setMatrixAt(i, gate);
        }
      } else if (entryBank && node.name === 'Corner') {
        // Both banks share this geometry. Keep the other shell intact.
        const g = node.geometry.clone();
        const p = g.getAttribute('position'), index = g.index;
        if (!index) return;
        const upper: number[] = [];
        for (let i = 0; i < index.count; i += 3) {
          if (p.getY(index.getX(i)) > 3.6) upper.push(index.getX(i), index.getX(i+1), index.getX(i+2));
        }
        g.setIndex(upper);
        node.geometry = g;
      } else if (node.name.startsWith('Rail') || node.name.startsWith('Seats')
          || (node.parent === stands && node.material.name === 'SA_Cast')) {
        let count = 0;
        for (let i = 0; i < node.count; i++) {
          node.getMatrixAt(i, m);
          if (interrupted(m,side)) continue;
          if (i !== count) node.setMatrixAt(count, m);
          count++;
        }
        node.count = count;
      } else return;
      node.instanceMatrix.needsUpdate = true;
      node.boundingBox = node.boundingSphere = null;
    });
  }
}

type Seat = (m: Matrix4, x: number, y: number, z: number, yaw?: number) => void;
type Fittings = {
  place(m: Matrix4, x: number, y: number, z: number, width: number, height: number,
    depth: number, yaw: number, tint: Color, roll?: number): void;
};

// Share the existing fittings batch and the arena's real seat picker. The
// crowd keeps its regular lighting, mix of poses, reactions and empty seats.
export function dressBowlCorners(id: BowlId, near: boolean, f: Fittings, seat: Seat, steel: Color, pad: Color,
  chair: Color, warm: Color, cool: Color, trim: Color) {
  const bank = entranceSide(id);
  const stone = new Color(id === 'solstice' ? 0x514a70 : 0x3e4968);
  function chairAt(m: Matrix4, x: number, y: number, z: number, yaw: number) {
    f.place(m,x,y+.19,z,.158,.38,.189,yaw,pad);
    f.place(m,x,y+.419,z,.466,.104,.432,yaw,chair);
    f.place(m,x-.199*Math.sin(yaw),y+.67,z-.199*Math.cos(yaw),.464,.504,.088,yaw,pad);
    seat(m,x,y,z,yaw);
  }
  function rail(m: Matrix4, x: number, z: number, width: number, yaw: number, line?: Color) {
    f.place(m,x,.26,z,width,.56,.148,yaw,pad);
    if (line) f.place(m,x+.083*Math.sin(yaw),.415,z+.083*Math.cos(yaw),width,.041,.04,yaw,line);
    f.place(m,x,1.344,z,width,.046,.058,yaw,steel);
    f.place(m,x,.928,z,width,.035,.049,yaw,steel);
    for (const s of signs) {
      const t = s*(width*.5-.04);
      f.place(m,x+t*Math.cos(yaw),.943,z-t*Math.sin(yaw),.048,.814,.051,yaw,steel);
    }
  }
  function fillBaseline(end: number) {
    // Fill the old portal between the two existing bays. The shallow bow
    // rolls the rail and all eight rows out toward the court together.
    const center = new Matrix4().makeRotationY(-end*Math.PI/2).setPosition(end*halfEnd,0,-end*halfDoor);
    for (let i = 0; i < 10; ++i) {
      const x = (i-4.5)*.54, t = x/halfDoor;
      const bow = .24*(1-t*t), yaw = Math.atan(.48*t/halfDoor);
      if (i%2 === 0) {
        const u = (x+.27)/halfDoor;
        rail(center,x+.27,.24*(1-u*u),1.102,Math.atan(.48*u/halfDoor));
      }
      for (let row = 0; row < lowerRows; ++row) {
        const y = .55+row*.38, z = bow-.4-row*.8;
        f.place(center,x,y-.211,z,.557,.422,.819,yaw,stone);
        chairAt(center,x,y,z,yaw);
      }
    }
  }
  for (const end of signs) {
    if (!near) fillBaseline(end);
    if (near !== (bank > 0)) continue;
    const gate = portal(end,bank);
    for (const side of signs) {
      // The straight bays on the baseline and sideline meet the same
      // diagonal face. Local +x points toward one door jamb and away
      // from the other, with the order reversed across the two goals.
      const baseline = side === -end*bank;
      const corner = new Matrix4().makeRotationY(baseline ? -end*Math.PI/2 : bank > 0 ? Math.PI : 0)
        .setPosition(end*halfEnd,0,bank*halfSide);
      const width = bay-diagonal;
      rail(corner,side*(bay-width*.5),0,width,0,trim);
      for (let row = 0; row < shortened; ++row) {
        const length = width+row*.8;
        const y = .55+row*.38, z = -.4-row*.8;
        f.place(corner,side*(bay-length*.5),y-.212,z,length,.424,.802,0,stone);
        const count = Math.round(length/.54);
        for (let j = 0; j < count; ++j) {
          chairAt(corner,side*(bay-(j+.5)*length/count),y,z,0);
        }
      }
      // Low returns join the straight handrails to the inset portal.
      if (id !== 'finals') {
        // Two more seats on either side bring the bowl right up to the
        // passage. Each low wall follows the rise of the adjoining row.
        rail(gate,side*2.04,1.52,1.32,0);
        const rise = Math.atan2(.38,.8);
        f.place(gate,side*1.35,2.35,-.88,6*Math.hypot(.8,.38),.048,.048,Math.PI/2,steel,rise);
        for (let row=0; row<6; row++) {
          const z = 1.12-row*.8, y = .55+row*.38;
          f.place(gate,side*2.04,y/2,z,1.32,y,.804,0,stone);
          f.place(gate,side*1.35,(y+.29)/2,z,.16,y+.29,.808,0,pad);
          f.place(gate,side*1.35,y+.31,z,.179,.045,.812,0,steel);
          f.place(gate,side*1.35,y+.58,z,.041,.54,.041,0,steel);
          for (const x of [1.77,2.38]) chairAt(gate,side*x,y,z,0);
        }
      } else {
        const run = halfDoor-inset;
        rail(gate,side*halfDoor,run*.5,run+.052,-side*Math.PI/2,cool);
        f.place(gate,side*2.73,1.515,-2.87,.097,3.03,5.76,0,pad);
        f.place(gate,side*2.785,2.898,-1.09,.041,.054,2.23,0,trim);
        // Continue the illuminated jambs as recessed footlights on the
        // dark apron. Stop short of the press row and the scorer's board.
        f.place(gate,side*1.575,.005,.942,.17,.014,1.704,0,steel);
        for (let k = 0; k < 4; ++k) {
          f.place(gate,side*1.575,.016,.34+k*.408,.083,.01,.353-.049*k,
            0,k===0 ? warm : k===1 ? cool : trim);
        }
      }
      // Curve the remaining lower wedges into the cheek of the opening.
      // The upper ring above them is still the original quarter circle.
      for (let row = shortened; row < lowerRows; ++row) {
        const r = .4+row*.8, y = .55+row*.38;
        const arc = Math.PI/4-Math.asin(halfDoor/r);
        const count = Math.max(1,Math.round(arc*r/.57));
        for (let j = 0; j < count; ++j) {
          const a = side*(Math.PI/4-arc*(j+.5)/count);
          const x = r*Math.sin(a), z = -inset-r*Math.cos(a);
          f.place(gate,x,y-.29,z,(r+.42)*arc/count+.031,.58,.837,-a,stone);
          chairAt(gate,x,y,z,-a);
        }
      }
    }
    if (id !== 'finals') {
      // Keep the corridor floor continuous across the diagonal apron joint.
      f.place(gate,0,-.016,-.896,2.54,.04,4.8,0,new Color(id==='solstice' ? 0x211c37 : 0x151f34));
      // The risers bridge the entry. A plain guardrail sits in front
      // of the first row, with no illuminated header above the opening.
      for (let row=0; row<5; row++) {
        const y=2.95+row*.288, z=mouth-.4-row*.8;
        f.place(gate,0,(y+2.58)/2,z,5.4,y-2.58,.808,0,stone);
        for (let j=0; j<9; j++) chairAt(gate,(j-4)*.58,y,z,0);
      }
      for (const x of [-2.65,-1.32,0,1.32,2.65])
        f.place(gate,x,3.343,mouth,.05,.82,.05,0,steel);
      for (const y of [3.35,3.75]) f.place(gate,0,y,mouth,5.36,.048,.05,0,steel);
      continue;
    }
    // A stepped gallery on the roof of the players' entrance. Close the
    // narrowing gap between its flat deck and the curved upper tier.
    for (let row = 1; row <= 4; ++row) {
      const y = 3.57+row*.114, z = -1.05-row*.864;
      f.place(gate,0,(y+3.52)*.5,z,5.396,y-3.52,.877,0,stone);
      for (let i = 0; i < 9; ++i) seat(gate,(i-4)*.58,y,z);
    }
    f.place(gate,0,3.704,-6.184,5.398,.603,2.54,0,pad);
  }
}
