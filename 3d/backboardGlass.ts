import {
  Box3, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh,
  ShaderMaterial, Vector2, Vector3, type MeshStandardMaterial, type Object3D,
} from 'three';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';

// Cut the exported pane into irregular cells. Every edge starts on its
// neighbour. Smaller chips cluster around the bracket where the load enters.
function fracture(bounds: Box3) {
  let seed = 7231;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const { min, max } = bounds;
  const point = (z: number, y: number) => new Vector2(z, y);
  const pane = [point(min.z,min.y), point(max.z,min.y), point(max.z,max.y), point(min.z,max.y)];
  const sites: Vector2[] = [];
  for (let row = 0; row < 8; row++) for (let col = 0; col < 14; col++) {
    sites.push(point(MathUtils.lerp(min.z,max.z,(col + random()) / 14),
      MathUtils.lerp(min.y,max.y,(row + random()) / 8)));
  }
  for (let i = 0; i < 28; i++) sites.push(point((random()-.5)*.65, min.y+random()*.32));

  const positions: number[] = [], pivots: number[] = [], velocity: number[] = [], spins: number[] = [];
  for (const site of sites) {
    let cell = pane;
    for (const other of sites) {
      if (site === other) continue;
      const normal = other.clone().sub(site);
      const mid = (other.lengthSq() - site.lengthSq()) * .5;
      // Disjoint neighbours do not clip this cell.
      if (cell.every(p => p.dot(normal) <= mid)) continue;
      const edge: Vector2[] = [];
      let a = cell[cell.length-1], da = mid - a.dot(normal);
      for (const b of cell) {
        const db = mid - b.dot(normal);
        if ((da > 0) !== (db > 0)) edge.push(a.clone().lerp(b,da/(da-db)));
        if (db > 0) edge.push(b);
        a = b; da = db;
      }
      cell = edge;
    }
    const center = cell.reduce((p,v) => p.add(v), new Vector2()).multiplyScalar(1 / cell.length);
    const z = center.x, y = center.y, depth = (min.x+max.x)/2;
    const speed = .6 + 2.9 * random();
    const spin = new Vector3(random()-.5,random()-.5,random()-.5).normalize();
    const rate = 6 + 15*random();
    const up = (y - 3.13)*2.2 + (random()-.43)*2.1;
    const across = Math.sign(z) * (.8 + 2.7*random()) * (.7 + .3*Math.abs(z));
    const delay = .028 * Math.hypot(z, y - 3.05);
    const tint = random();
    function corner(p: Vector2, inner: number) {
      positions.push(depth,p.y,p.x);
      pivots.push(y,z,inner,tint);
      velocity.push(speed,up,across,delay);
      spins.push(spin.x,spin.y,spin.z,rate);
    }
    for (let i = 0; i < cell.length; i++) {
      corner(center,1); corner(cell[i],0); corner(cell[(i+1)%cell.length],0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3));
  geometry.setAttribute('pivot', new Float32BufferAttribute(pivots,4));
  geometry.setAttribute('impulse', new Float32BufferAttribute(velocity,4));
  geometry.setAttribute('spin', new Float32BufferAttribute(spins,4));
  return geometry;
}

function pieces(geometry: BufferGeometry) {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
    uniforms: { age: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 pivot, impulse, spin;
      uniform float age;
      varying vec4 surface;
      varying float opacity;
      vec3 turn(vec3 p, float a) {
        return p*cos(a)+cross(spin.xyz,p)*sin(a)+spin.xyz*dot(spin.xyz,p)*(1.-cos(a));
      }
      void main() {
        float t = max(0.,age-impulse.w);
        vec3 c = vec3(position.x,pivot.xy);
        // Fly behind the iron, out to either side of the gripping hand.
        float angle = t*spin.w;
        vec3 p = c + turn(position-c,angle) + impulse.xyz*t;
        p.y -= 4.905*t*t;
        vec4 view = modelViewMatrix*vec4(p,1.);
        vec3 n = normalMatrix*turn(vec3(1.,0.,0.),angle);
        float face = dot(normalize(n),normalize(-view.xyz));
        surface = vec4(position.yz,pivot.z,face);
        opacity = (.65+.35*pivot.w)*(1.-smoothstep(.51+.22*pivot.w,.93,t));
        opacity *= smoothstep(.02,.36,p.y);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 surface;
      varying float opacity;
      void main() {
        float edge = 1.-smoothstep(0.,clamp(.55*fwidth(surface.z),.01,.54),surface.z);
        edge *= .48+.52*abs(surface.w);
        float grazing = pow(1.-abs(surface.w),2.);
        // The white target was painted on the glass. It falls with those cells.
        vec2 line = abs(surface.xy-vec2(3.275,0.))-vec2(.213,.295);
        float paint = 1.-smoothstep(.014,.024,abs(max(line.x,line.y)));
        float rim = max(paint,.64*edge);
        vec3 glass = mix(vec3(.23,.45,.62),vec3(.69,.87,.96),.5+.5*surface.w);
        gl_FragColor = vec4(mix(glass,vec3(.92,.98,1.),rim),
          opacity*mix(.38+.42*grazing,.92,rim));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(geometry,material);
  mesh.name = 'Broken glass';
  mesh.frustumCulled = mesh.visible = false;
  return mesh;
}

// The exported target and perimeter share a material. Keep the perimeter
// attached to the support while the painted rectangle comes away.
function target(parent: Object3D) {
  const trim = parent.children.find(n => n instanceof Mesh && n.material.name === 'SA_Ivory');
  if (!(trim instanceof Mesh)) return;
  const g: BufferGeometry = trim.geometry, index = g.index;
  if (!index) return;
  const outer: number[] = [], inner: number[] = [], pos = g.getAttribute('position');
  for (let i = 0; i < index.count; i+=3) {
    const a = index.getX(i);
    const dest = Math.abs(pos.getZ(a)) < .34 && pos.getY(a) < 3.55 ? inner : outer;
    dest.push(a,index.getX(i+1),index.getX(i+2));
  }
  g.setIndex(outer.concat(inner));
  // Fade the target with the replacement pane. During ordinary play both
  // trims remain a single draw. During repair reuse the moving vertices.
  const patch = new BufferGeometry();
  patch.setAttribute('position',pos);
  patch.setAttribute('normal',g.getAttribute('normal'));
  patch.setIndex(inner);
  const paint = trim.material.clone();
  paint.transparent = true;
  paint.depthWrite = false;
  const mark = new Mesh(patch,paint);
  mark.name = 'Replacement target';
  mark.visible = false;
  trim.add(mark);
  mark.updateMatrixWorld(true);
  return (amount: number) => {
    g.setDrawRange(0,amount === 1 ? index.count : outer.length);
    mark.visible = amount > 0 && amount < 1;
    paint.opacity = amount;
  };
}

type Pane = Mesh<BufferGeometry,MeshStandardMaterial>;
type Frame = MatchState & { finishAge?: number };

function mount(pane: Pane, geometry: BufferGeometry) {
  const parent = pane.parent!, side = pane.matrixWorld.elements[12] < 0 ? 1 : 0;
  const showTarget = target(parent);
  const chips = pieces(geometry);
  const group = new Group();
  group.add(chips);
  parent.add(group);
  group.updateMatrixWorld(true);
  // The two goals share one exported material. Only one can lose its pane.
  const glass = pane.material = pane.material.clone(), normal = glass.opacity;
  let active = false;
  return (cam: CourtCamera, state: Frame | undefined, reduced: boolean) => {
    const repair = state?.boardBreak;
    const hit = cam.goalHits[side];
    const broken = repair?.side === side && repair.remaining > 0;
    if (!broken && !active) return;
    active = broken;
    // A replay can join mid-repair. Never restart the burst on camera cuts.
    // The match clock stops on a buzzer beater. Live and TV keep drawing
    // that final state even after the goal spring has settled.
    const tail = state?.finishAge ?? (hit?.atHorn && hit.broken ? hit.age : 0);
    const age = broken ? Math.max(tail,1.8-repair.remaining) : Infinity;
    const restore = MathUtils.smoothstep(age,1.46,1.78);
    pane.visible = restore > 0;
    glass.opacity = normal * restore;
    showTarget?.(restore);
    chips.visible = !reduced && age < .98;
    if (chips.visible) chips.material.uniforms.age.value = age;
  };
}

export function mountBackboardGlass(root: Object3D) {
  const panes: Pane[] = [];
  root.traverse(n => {
    if (n instanceof Mesh && n.parent?.name.startsWith('Goal_placed') && n.material.name === 'SA_Glass') panes.push(n);
  });
  if (!panes.length) return () => {};
  // Both ends of each venue use the same board, rotated in goal space.
  const first = panes[0];
  first.geometry.computeBoundingBox();
  const geometry = fracture(first.geometry.boundingBox!.clone().applyMatrix4(first.matrix));
  const updates = panes.map(pane => mount(pane,geometry));
  return (cam: CourtCamera, state: Frame | undefined, reduced: boolean) => {
    for (const update of updates) update(cam,state,reduced);
  };
}
