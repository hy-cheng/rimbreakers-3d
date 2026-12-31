import {
  BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type Object3D, Vector3,
} from 'three';
import { addFan, addSilhouette, fanBank, type FanSheet } from './arenaFans';

type Guest = [sheet: FanSheet, index: number, along: number, back: number, height: number];

// A private party in small groups. Bleachers guests sit in the armchairs below
// and share the animated seated, rising and standing poses of the bowl crowd.
// Leave the stanchions, corner sconces and both elevator approaches open.
const parties: { axis: 'x' | 'z'; offset: number; guests: Guest[] }[] = [
  { axis: 'z', offset: -9.6, guests: [
    ['park-crowd',3,-11.5,.1,1.84], ['block-crowd',1,-10.75,-.12,1.71],
    ['bleachers',0,-8.9,0,1.34], ['bleachers',1,-7.2,.04,1.31],
    ['block-crowd',5,-5.5,.12,1.8], ['park-crowd',6,-4.75,-.1,1.7],
    ['bleachers',2,-2.7,.02,1.35], ['bleachers',4,-1,0,1.3], ['bleachers',3,.7,.05,1.34],
    ['block-crowd',3,2.5,-.08,1.69], ['park-crowd',5,3.25,.12,1.83],
    ['bleachers',1,5.2,.03,1.31], ['bleachers',0,6.9,0,1.35],
    ['park-crowd',9,8.75,.1,1.68], ['block-crowd',2,9.5,-.1,1.82], ['park-crowd',1,10.3,.08,1.71],
  ] },
  { axis: 'z', offset: 9.4, guests: [
    ['block-crowd',7,-7.2,.05,1.81], ['park-crowd',4,-6.4,-.1,1.67],
    ['bleachers',3,-4.6,0,1.34], ['bleachers',4,-2.9,.03,1.3],
    ['park-crowd',0,-.4,.08,1.77], ['block-crowd',9,.4,-.08,1.7],
    ['bleachers',2,2.9,.02,1.35], ['bleachers',1,4.6,0,1.31],
    ['block-crowd',6,6.4,-.08,1.7], ['park-crowd',7,7.2,.08,1.85],
  ] },
  // The baselines are standing room only. Keep both ends clear of furniture.
  { axis: 'x', offset: -14.65, guests: [
    ['block-crowd',8,-6.3,.05,1.82], ['park-crowd',1,-5.55,-.1,1.7],
    ['park-crowd',2,5.6,-.08,1.86], ['block-crowd',5,6.35,.08,1.79],
  ] },
  { axis: 'x', offset: 14.65, guests: [
    ['park-crowd',5,-6.35,.08,1.82], ['block-crowd',3,-5.6,-.08,1.7],
    ['block-crowd',2,5.55,-.1,1.84], ['park-crowd',9,6.3,.06,1.69],
  ] },
];

// The seat pose keeps its shoes on the spot and its hips .28 m behind them.
// Bring those shoes forward so each chair stays on the original party line.
const step = .55;
const leather = 0x33353c, cushion = 0x3b3e47, gold = 0xc99b3f;

// One low club chair facing +Z, with its origin between the sitter's shoes.
// The cushion meets the painted thighs and nothing crosses the shins.
function armchair() {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new Color(), normal = new Vector3(), edge = new Vector3(), centre = new Vector3();

  function facet(corners: Vector3[], outward: Vector3, color: number) {
    normal.subVectors(corners[1],corners[0]).cross(edge.subVectors(corners[2],corners[0])).normalize();
    if (normal.dot(outward) < 0) {
      corners.reverse();
      normal.negate();
    }
    // Baked light from above and the court, with a sheen along rolled edges.
    const rolled = Math.max(Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)) < .99;
    const light = (.72 + .7*Math.max(0,normal.y) + .4*Math.min(0,normal.y) + .2*normal.z + .08*normal.x)
      * (rolled && normal.y > .1 ? 1.75 : 1);
    tint.setHex(color).multiplyScalar(light);
    const base = points.length / 3;
    for (const p of corners) {
      points.push(p.x,p.y,p.z);
      colors.push(tint.r,tint.g,tint.b);
    }
    for (let i = 2; i < corners.length; i++) indices.push(base,base+i-1,base+i);
  }

  // Bounds with a bevel on every edge and corner. A zero bevel is a plain bar.
  function block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, bevel = 0) {
    const half = [(x1-x0)/2,(y1-y0)/2,(z1-z0)/2];
    centre.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    // A point on the face across one axis, inset by the bevel on the others.
    const corner = (axis: number, signs: number[]) => new Vector3(
      ...signs.map((s,i) => s*(half[i] - (i === axis ? 0 : bevel))) as [number,number,number]).add(centre);
    const signs = (a: number, sa: number, b: number, sb: number, c: number, sc: number) => {
      const out = [0,0,0];
      out[a] = sa; out[b] = sb; out[c] = sc;
      return out;
    };
    for (let a = 0; a < 3; a++) {
      const b = (a+1)%3, c = (a+2)%3;
      for (const sa of [-1,1]) {
        facet([[-1,-1],[1,-1],[1,1],[-1,1]].map(([sb,sc]) => corner(a,signs(a,sa,b,sb,c,sc))),
          new Vector3(...signs(a,sa,b,0,c,0)),color);
        if (!bevel) continue;
        for (const sb of [-1,1]) {
          const low = signs(a,sa,b,sb,c,-1), high = signs(a,sa,b,sb,c,1);
          facet([corner(a,low),corner(a,high),corner(b,high),corner(b,low)],new Vector3(...signs(a,sa,b,sb,c,0)),color);
        }
      }
    }
    if (bevel) for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
      const s = [x,y,z];
      facet([corner(0,s),corner(1,s),corner(2,s)],new Vector3(x,y,z),color);
    }
  }

  block(-.32,.32,.05,.21,-.65,-.14,leather,.015);
  block(-.31,.31,.2,.345,-.63,-.11,cushion,.035);
  block(-.48,.48,.05,.74,-.82,-.6,leather,.045);
  for (const s of [-1,1]) {
    const arm = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, color: number, bevel = 0) =>
      block(Math.min(s*a,s*b),Math.max(s*a,s*b),y0,y1,z0,z1,color,bevel);
    arm(.31,.48,.05,.52,-.63,-.1,leather,.04);
    // Piping frames the front, side and rear panels, standing just proud.
    const pipe = .018, proud = .008;
    arm(.45,.45-pipe,.09,.46,-.11,-.1+proud,gold);
    arm(.34,.34+pipe,.09,.46,-.11,-.1+proud,gold);
    arm(.34,.45,.46-pipe,.46,-.11,-.1+proud,gold);
    arm(.47,.48+proud,.09,.09+pipe,-.77,-.14,gold);
    arm(.47,.48+proud,.44,.44+pipe,-.77,-.14,gold);
    arm(.47,.48+proud,.09,.458,-.14-pipe,-.14,gold);
    arm(.47,.48+proud,.09,.458,-.77,-.77+pipe,gold);
    arm(.43,.43-pipe,.09,.67,-.82-proud,-.81,gold);
    for (const z of [-.75,-.16]) arm(.38,.45,0,.055,z-.035,z+.035,gold);
  }
  block(-.34,.34,.09,.108,-.15,-.132,gold);
  block(-.43,.43,.09,.108,-.828,-.81,gold);
  block(-.43,.43,.652,.67,-.828,-.81,gold);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  return geometry;
}

type Shadow = { x: number; z: number; rx: number; rz: number; yaw?: number; core?: number };

function contactShadows(group: Object3D, spots: Shadow[]) {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  const steps = 16;
  for (const { x, z, rx, rz, yaw = 0, core = 0 } of spots) {
    const base = points.length / 3, sin = Math.sin(yaw), cos = Math.cos(yaw);
    points.push(x,.007,z);
    colors.push(1,1,1,.66);
    // A core squares off the outline and stays dark out to the chair's edge.
    const rings = core ? [core,1] : [1];
    rings.forEach((size,ring) => {
      for (let i = 0; i < steps; i++) {
        const a = i / steps * Math.PI * 2;
        const round = (v: number) => core ? Math.sign(v) * Math.sqrt(Math.abs(v)) : v;
        const u = size * rx * round(Math.cos(a)), v = size * rz * round(Math.sin(a));
        points.push(x + u*cos + v*sin,.007,z - u*sin + v*cos);
        colors.push(1,1,1,ring === rings.length-1 ? 0 : .66);
        const here = base + 1 + ring*steps + i, next = base + 1 + ring*steps + (i+1) % steps;
        if (ring) indices.push(here-steps,next-steps,here,next-steps,next,here);
        else indices.push(base,next,here);
      }
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry,new MeshBasicMaterial({
    color: 0x060912, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mesh.name = 'Penthouse guest shadows';
  group.add(mesh);
}

export function penthouseFans(root: Object3D) {
  const chair = armchair();
  const upholstery = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const { axis, offset, guests } of parties) {
    // Cut the party and its gallery on the same frame during a possession change.
    const bank = axis + Math.sign(offset);
    const gallery = root.getObjectByName('Gallery ' + bank);
    const group = fanBank(root,axis,gallery?.position[axis] ?? offset);
    group.name = 'Penthouse guests ' + bank;
    const shadows: Shadow[] = [], chairs: Matrix4[] = [];
    for (const [sheet,index,along,back,height] of guests) {
      const seated = sheet === 'bleachers';
      const across = offset + Math.sign(offset) * (seated ? back - step : back);
      const x = axis === 'z' ? along : across, z = axis === 'z' ? across : along;
      // Aimed at centre court, which mountFans leaves unchanged, so the chair
      // and its sitter share a heading.
      const yaw = Math.atan2(-x,-z);
      if (!seated) {
        addFan(group,sheet,index,x,0,z,yaw,height,.86,along > 0,0xffffff,true);
        shadows.push({ x,z,rx: axis === 'z' ? .43 : .25,rz: axis === 'z' ? .25 : .43 });
        continue;
      }
      addSilhouette(group,sheet,index,x,0,z,yaw,height,1,along > 0);
      chairs.push(new Matrix4().makeRotationY(yaw).setPosition(x,0,z));
      shadows.push({ x,z,rx: .3,rz: .2,yaw },
        { x: x - .46*Math.sin(yaw),z: z - .46*Math.cos(yaw),rx: .59,rz: .46,yaw,core: .8 });
    }
    contactShadows(group,shadows);
    if (!chairs.length) continue;
    const seats = new InstancedMesh(chair,upholstery,chairs.length);
    seats.name = 'Penthouse armchairs';
    chairs.forEach((matrix,i) => seats.setMatrixAt(i,matrix));
    group.add(seats);
  }
}
