import { BackSide, BufferAttribute, Color, CylinderGeometry, Float32BufferAttribute, MathUtils, Matrix3, Mesh, MeshBasicMaterial, TorusGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { trackGoalMesh } from './goalDepth';
import { mountBackboardGlass } from './backboardGlass';
import { defaultRimHold, rimHeight as top, rimHinge as hinge, rimRadius as radius, rimPoint, rimPull } from './rimPull';

export interface GoalHit {
  age: number; dunk: boolean; poster: boolean; broken?: boolean; finish?: MatchState; landingDir?: number;
  action?: number; holdTicks?: number; atHorn?: boolean;
}

// A presentation can supply its own missed-shot spring angle. Score,
// poster and dunk state remain exclusively owned by the scoring effects.
export const rimDrop = new WeakMap<CourtCamera,{side:number; ball:Vector3; age:number}>();
export const missFlex = new WeakMap<CourtCamera,readonly [number,number]>();
export { rimHinge } from './rimPull';

export function rimTilt(hit?: GoalHit) {
  if (!hit?.dunk) return 0;
  const action = hit.action ?? hit.finish?.players[hit.finish.owner]?.actionId ?? 42;
  return rimPull(hit.age, action, hit.holdTicks, hit.poster);
}

const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;

function goalPeak(hit: GoalHit) {
  const action = hit.action ?? hit.finish?.players[hit.finish.owner]?.actionId ?? 42;
  const hold = Math.max(2, Math.min(18, hit.holdTicks ?? defaultRimHold(action)));
  return rimPull(hold / 60, action, hold, hit.poster);
}

// The upright rings like one struck post. Every swing is smaller than the
// last, and it stands still for the final ticks of the 1.05 s goal hit.
const ring = 22, damping = 3.2, still = .95;
const crest = Math.atan(ring / damping) / ring;
const unit = 1 / (Math.sin(ring * crest) * Math.exp(-damping * crest));

// The breakaway iron takes ordinary dunks. Only a power finish or
// poster also loads the upright. Return vertical displacement in metres.
// The first pull is the deepest, just under six inches on a poster.
export function goalShudder(hit: GoalHit | undefined) {
  if (!hit?.dunk || hit.age <= 0) return 0;
  const s = hit.finish;
  // The finish clip distinguishes a forceful pull from a finesse exchange.
  // Neither a full meter nor a long hang alone should rock the support.
  const special = s?.dunkClip === 'PartnerMonsterDunk' ||
    s?.dunkClip === 'ProtectedDunk' && s.players[s.owner]?.ultName === 'Dunk of Death';
  const hammer = s?.dunkClip === 'Power_Crowd_Hammer' || s?.dunkClip === 'Power_Drop_Step';
  if (!hit.poster && !special && !hammer) return 0;
  if (hit.age >= still) return 0;
  const load = hit.poster ? .15 : special ? .132 : .093;
  const fade = 1 - MathUtils.smoothstep(hit.age, .5, still);
  return -load * unit * fade * Math.sin(ring * hit.age) * Math.exp(-damping * hit.age) *
    (reducedMotion?.matches ? .3 : 1);
}

// Keep the footplate bolted down. The top of the post and the board move
// together while the short bracket hinges between the gripped iron and glass.
function mountShudder(node: Mesh, side: number) {
  const source = node.geometry.getAttribute('position'), count = source.count;
  const rest = new Float32Array(count * 3), bend = new Float32Array(count * 3);
  const p = new Vector3(), inverse = new Matrix3().setFromMatrix4(node.matrix).invert();
  const up = new Vector3(0,1,0).applyMatrix3(inverse);
  let flexible = false;
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(source, i).toArray(rest, i * 3);
    p.applyMatrix4(node.matrix);
    const arm = MathUtils.smoothstep(p.y, .55, 2.5);
    // Only the narrow plate from the pin to the board may lag. The pads,
    // trim and glass beside it must travel as one piece.
    const plate = Math.abs(p.z) < .1 && Math.abs(p.y-top) < .05;
    const flex = arm * (plate ? MathUtils.clamp((p.x-.226) / .158, 0, 1) : 1);
    bend[3*i] = up.x * flex;
    bend[3*i+1] = up.y * flex;
    bend[3*i+2] = up.z * flex;
    flexible ||= flex > 0;
  }
  if (!flexible) return;
  const geometry = node.geometry = node.geometry.clone();
  const pos = new BufferAttribute(rest.slice(), 3);
  geometry.setAttribute('position', pos);
  // Keep the moving parts from being culled at the edge of the frame.
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += .16;
  let previous = 0;
  return (cam: CourtCamera) => {
    const y = goalShudder(cam.goalHits[side]);
    if (previous === y) return;
    previous = y;
    for (let i = 0; i < rest.length; i++) pos.array[i] = rest[i] + y * bend[i];
    pos.needsUpdate = true;
  };
}

const drop = .575;
// The wrist and the iron share the same breakaway hinge, even during an orbit.
export function rimLip(cam: CourtCamera, s: MatchState, team: number, angle = 0) {
  const x = (team ? -1 : 1) * (s.courtLen / 2 - s.rimInset);
  const point = rimPoint(x, angle, rimTilt(cam.goalHits[team]));
  return cam.project(point.x, point.z, point.y);
}
const ink = new Color('#160f21'), shadow = new Color('#b92422'), iron = new Color('#ff4b1a');
const glint = new Color('#ffcf62'), white = new Color('#fffffb'), blue = new Color('#8fb8e2');

// Each band has its own vertices so the enamel and rope shadows stay sharp
// across lighting changes, without another draw per band or per cord.
function paint(geometry: BufferGeometry, net: boolean) {
  const g = geometry.toNonIndexed();
  geometry.dispose();
  const xyz = g.getAttribute('position'), normal = g.getAttribute('normal');
  const colors = new Float32BufferAttribute(new Float32Array(xyz.count * 3), 3);
  for (let i = 0; i < xyz.count; i += 3) {
    const up = (normal.getY(i) + normal.getY(i + 1) + normal.getY(i + 2)) / 3;
    const color = net ? (up < -.12 ? blue : white) :
      up < -.68 ? ink : up < -.22 ? shadow : up > .78 ? glint : iron;
    for (let j = i; j < i + 3; j++) colors.setXYZ(j, color.r, color.g, color.b);
  }
  return g.setAttribute('color', colors);
}

function netMesh() {
  // Larger open diamonds preserve holes at the far end of the court.
  const cords: CylinderGeometry[] = [];
  const up = new Vector3(0, 1, 0);
  const knot = (row: number, slot: number) => {
    const r = [radius, .212, .174, .152, .16][row];
    const angle = slot * Math.PI / 4;
    return new Vector3(r * Math.cos(angle), top - drop * row / 4, r * Math.sin(angle));
  };
  for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) {
    const slot = i + (row % 2) * .5;
    const a = knot(row, slot);
    for (const shift of [-.5, .5]) {
      const b = knot(row + 1, slot + shift);
      const cord = new CylinderGeometry(.014, .014, a.distanceTo(b) + .012, 5, 1, true);
      const mid = a.clone().lerp(b, .5);
      const axis = b.sub(a).normalize();
      cord.rotateZ(-Math.acos(axis.dot(up)));
      cord.rotateY(-Math.atan2(axis.z, axis.x));
      cord.translate(mid.x, mid.y, mid.z);
      cords.push(cord);
    }
  }
  const g = mergeGeometries(cords);
  for (const cord of cords) cord.dispose();
  return paint(g, true);
}


// Both baskets share the exported geometry. Give each its own writable
// positions, keeping the immutable rest pose for exact recovery after a hit.
export function mountGoals(root: Object3D) {
  const meshes = new Map<boolean, BufferGeometry>();
  const parts: ((cam: CourtCamera, state?: MatchState) => void)[] = [];
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const side = node.matrixWorld.elements[12] < 0 ? 1 : 0;
    if (node.parent?.name.startsWith('Goal_placed')) {
      const shudder = mountShudder(node, side);
      if (shudder) parts.push(shudder);
    }
    if (!node.name.startsWith('RimNet')) return;
    const net = node.material.name !== 'RimOrange';
    let source = meshes.get(net);
    if (!source) meshes.set(net, source = net ? netMesh() : paint(node.geometry.clone(), false));
    // Keep the exported iron. Only the rear faces of this slightly larger
    // shell show through at its silhouette (~0.5 px per edge in 2K).
    const outline = net ? undefined : new Mesh(
      new TorusGeometry(radius, .042, 12, 48).rotateX(Math.PI / 2).translate(-hinge, 0, 0),
      new MeshBasicMaterial({ color: 0x070911, side: BackSide, toneMapped: false }),
    );
    if (outline) {
      outline.position.set(hinge, top, 0);
      node.add(outline);
      outline.updateMatrixWorld(true);
    }
    const geo = node.geometry = source.clone();
    node.material = new MeshBasicMaterial({ name: node.material.name, vertexColors: true, toneMapped: false });
    const rest = source.getAttribute('position');
    const pos = geo.getAttribute('position');
    node.frustumCulled = false;
    let moving = false;
    parts.push((cam, state) => {
      trackGoalMesh(cam, side, net, node);
      const hit = cam.goalHits[side];
      const flex = hit ? 0 : missFlex.get(cam)?.[side] ?? 0;
      if (!moving && !hit && !flex) return;
      const dropPose = hit && !hit.dunk ? rimDrop.get(cam) : undefined;
      const contact = dropPose?.side === side ? dropPose : undefined;
      const t = contact?.age ?? hit?.age ?? 0;
      const tilt = flex || rimTilt(hit);
      if (outline) {
        outline.rotation.z = tilt;
        outline.updateMatrixWorld(true);
      }
      const cos = Math.cos(tilt), sin = Math.sin(tilt);
      // The mesh's local +X points toward the bracket at either end.
      const snap = Math.sin(18*t) * Math.exp(-5*t);
      const sway = Math.sin(14*t) * Math.exp(-4*t);
      const spread = .46 * snap + .32 * Math.max(0, sin);
      // Once the ball is through, a slam throws the hem toward the board.
      // It whips back below the knots, kicks up and settles before the hit ends.
      const whip = net && hit?.dunk ? MathUtils.smoothstep(t, .09, .22) * (1 - MathUtils.smoothstep(t, .8, 1)) *
        Math.exp(-3.4*t) * Math.min(1.25, .55 + .9 * goalPeak(hit)) * (reducedMotion?.matches ? .4 : 1) : 0;
      // On ordinary makes the ball drifts toward the board. Keep the lower
      // diamonds open around its actual descent, even on a late TV frame.
      let wrap = 0, across = 0, along = 0;
      if (net && hit && !hit.dunk && state) {
        const dir = side ? -1 : 1;
        const below = top - (contact?.ball.y ?? state.ballZ);
        across = dir * ((contact?.ball.x ?? state.ballX) - node.matrixWorld.elements[12]);
        along = dir * (contact?.ball.z ?? state.ballY);
        if (across * across + along * along < radius * radius) {
          wrap = MathUtils.smoothstep(below, 0, .26) *
            (1 - MathUtils.smoothstep(below, drop + .04, drop + .29));
        }
      }
      const opening = .94 * snap + wrap * Math.max(0, .35 - .94 * snap);
      const freeSway = sway * (1 - wrap);
      for (let i = 0; i < rest.count; i++) {
        const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i);
        if (!net || flex) {
          // The tube and outline rotate about the very same pin. The top
          // knots follow it, while the lower net hangs under the centre.
          const hang = net ? Math.min(1, Math.max(0, (top - y - .03) / (drop - .03))) : 0;
          const lever = hinge - x * (1 - hang), lift = (y - top) * (1 - hang);
          pos.setXYZ(i, x + lever * (1 - cos) - lift * sin,
            y - lever * sin + lift * (cos - 1), z);
          continue;
        }
        if (!hit) { pos.setXYZ(i,x,y,z); continue; }
        if (hit.dunk) {
          // Weld the top knots to the iron. The strands hang under load,
          // flare around the ball and snap straight back through the lane.
          const hang = Math.min(1, Math.max(0, (top - y - .03) / (drop - .03)));
          const follow = 1 - hang, lift = Math.max(y - top, -.03);
          // Let the middle open around a centred ball, even when the
          // loaded front lip has swung back towards the board.
          const flare = 1 + hang * spread;
          const phase = 15.5*t - 2.2*hang, loose = hang * hang * whip;
          const swing = .22 * loose * Math.sin(phase), turn = .55 * loose * Math.sin(phase - .7);
          const kick = .13 * loose * Math.max(0, Math.sin(phase - 1.1));
          pos.setXYZ(i, x * flare + swing - z * turn + follow * follow * ((hinge - x) * (1 - cos) - lift * sin),
            y - (hinge - x * follow) * sin + follow * lift * (cos - 1) - hang * snap * .19 + kick,
            z * flare + x * turn + .3 * swing);
          continue;
        }
        const depth = Math.max(0,(top-y)/drop);
        const flare = 1 + depth * opening;
        const follow = wrap * Math.min(1, depth * 1.65);
        pos.setXYZ(i, x*flare + depth*freeSway*.27 + follow*across,
          y - depth*snap*.54, z*flare + depth*freeSway*.17 + follow*along);
      }
      pos.needsUpdate = true;
      moving = !!hit || !!flex;
    });
  });
  // Mount after traversal so each goal has its own writable trim and pane.
  const glass = mountBackboardGlass(root);
  return (cam: CourtCamera, state?: MatchState) => {
    for (const update of parts) update(cam, state);
    glass(cam, state, !!reducedMotion?.matches);
  };
}
