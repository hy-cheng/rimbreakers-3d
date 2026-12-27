import { BackSide, Color, CylinderGeometry, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, TorusGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { trackGoalMesh } from './goalDepth';
import { rimHeight as top, rimHinge as hinge, rimRadius as radius, rimPoint, rimPull } from './rimPull';

export interface GoalHit {
  age: number; dunk: boolean; poster: boolean; finish?: MatchState; landingDir?: number;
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
    if (node.name.startsWith('Goal') && node.material.name === 'SA_Glass') {
      parts.push(cam => {
        const hit = cam.goalHits[side];
        node.visible = !(hit?.poster && hit.age < .88);
      });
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
          pos.setXYZ(i, x * flare + follow * follow * ((hinge - x) * (1 - cos) - lift * sin),
            y - (hinge - x * follow) * sin + follow * lift * (cos - 1) - hang * snap * .19,
            z * flare);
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
  return (cam: CourtCamera, state?: MatchState) => { for (const update of parts) update(cam, state); };
}

// Break a board-sized grid into triangular panes. Project each tumbling
// shard in court coordinates so the burst follows both cameras.
export function glassBurst(c: CanvasRenderingContext2D, cam: CourtCamera, side: number, age: number) {
  const sign = side ? -1 : 1, board = sign * (cam.courtLen/2 - 1.09);
  const inset = cam.goalHits[side]?.finish?.rimInset ?? 1.5;
  const rim = cam.project(sign * (cam.courtLen/2 - inset), 0, top);
  const metre = 42 * rim.scale;
  const t = Math.max(0,age-.045);
  const fade = Math.min(1, (1.05-age)*3);
  c.save();
  c.lineWidth = Math.max(1,cam.project(board,0,3.5).scale*1.25);
  c.strokeStyle = '#edffff';
  for (let i=0;i<48;i++) {
    const col = (i>>1)%6, row = Math.floor(i/12);
    const dir = i%2 ? -1 : 1;
    const u = (col-2.5)*.3, v = (row-1.5)*.2625;
    const spin = t*(6 + i%11)*dir;
    // Break outward past the post and to both sides of the backboard.
    // The old courtward spray swept across the release in Broadcast.
    const x = board + sign*t*(.7 + (i*17%13)*.16);
    const y = u*(1+2.7*t) + Math.sign(u)*t*(.95 + Math.sin(i*13)*.6);
    const z = 3.475 + v + t*(1.2 + v*4 + Math.cos(i*7)*1.75) - 6*t*t;
    if (z <= 0) continue;
    // Action Cam can project the far board right behind the shooter.
    // Fade whole panes near the rim and down the ball's exit path. A soft
    // margin leaves room for the spinning corners without a cutout edge.
    const pane = cam.project(x,y,z);
    const below = (pane.y-rim.y)/metre;
    const gap = Math.hypot((pane.x-rim.x)/metre, Math.min(0,below));
    // Widen below the rim for the face and the peeling hand.
    const margin = .56 + Math.min(.42, Math.max(0,below/3));
    const clear = Math.min(1,(gap-margin)/.21);
    if (clear <= 0) continue;
    c.globalAlpha = fade*clear*clear*(3-2*clear);
    c.fillStyle = ['#a9eeffac','#f4ffffd9','#649fd9a8','#d4f8ff94','#87cce6ce'][i%5];
    c.beginPath();
    for (let j=0;j<3;j++) {
      const a = (j===1 ? .15 : -.15)*dir, b = (j===2 ? .13125 : -.13125)*dir;
      const p = cam.project(x+a*Math.sin(spin),y+a*Math.cos(spin)-b*Math.sin(spin),
        z+b*Math.cos(spin)+a*Math.sin(spin));
      c.lineTo(p.x,p.y);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}
