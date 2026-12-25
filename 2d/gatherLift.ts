import type { ContactLayers, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';
import { ordinaryJumper } from './ordinaryJumper';

interface PickupLayer {
  pose: Pose;
  contact: ContactLayers;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  cam: CourtCamera;
  last: number;
  serial: number;
  owner: number;
  id: PlayerState['id'];
  socket: Point;
}
const pocket = new WeakMap<Pose, PickupLayer>();

// Only lift through a held pocket when the shot's set point falls on the
// next body drawing. A pass or a shot can follow the very same pickup.
export function gatherLift(
  a: Pose | undefined, tick: number, hz: number, cam: CourtCamera, p: PlayerState, s: MatchState,
  joint: (a: Pose, x: number, y: number) => Point,
  balanceJoint: (l: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void,
) {
  if (!a) return;
  let layer = pocket.get(a);
  const mode = cam.getCameraMode();
  // An active dribble pocket already carries both arms at game rate.
  // Interpolate only a held drawing in the short, uncued pickup.
  if (!a.grip || a.liveGather || a.shotPocket || p.shotCue || p.index !== s.owner || s.phase !== PlayPhase.Carry ||
      s.ultimate || s.oop || s.dunkCatch || s.dunkPoster || s.stop || s.blocked || p.stun || p.down || p.z || p.air ||
      p.actionId !== EWebAction.ShotGather || p.lay || p.crossAge || p.actionPhase >= .55 ||
      Math.abs(p.actionSpan - .15) > .001 || a.serial !== p.actionSerial ||
      (layer && (layer.cam !== cam || layer.mode !== mode || layer.owner !== p.index || layer.id !== p.id ||
       layer.serial !== p.actionSerial || s.live < layer.last))) {
    if (layer) pocket.delete(a);
    return;
  }
  if (!layer && (Math.abs(p.actionPhase - 1 / 9) > .02 || Math.abs(s.live * hz - tick) > .05)) return;
  if (layer && layer.last === s.live) {
    layer.pose.x = a.x; layer.pose.y = a.y; layer.pose.scale = a.scale;
    bindGrip(cam, p, layer.pose, layer.socket);
    return { pose: layer.pose, contact: layer.contact, wristMoved: false };
  }
  const target = ordinaryJumper({ ...p, actionPhase: 5 / 9 }, s, a.view, undefined, a.dir);
  if (!target?.grip || !target.front || !target.rear) return;
  if (!layer) {
    layer = { pose: { ...a, sprite: undefined, density: 0, outletArms: true }, contact: {},
      mode, cam, last: s.live, serial: p.actionSerial, owner: p.index, id: p.id, socket: a.grip };
    pocket.set(a, layer);
  }
  const b = layer.pose;
  b.x = a.x; b.y = a.y; b.scale = a.scale;
  const u = p.actionPhase < .13 ? 0 : (p.actionPhase - 1 / 9) * 2.25;
  // A cold waist pickup has farther to travel. Leave space for the elbow
  // to open when the first low bounce was skipped.
  const t = a.grip[1] > -40 ? u * .8 : u;
  const mix = (x: number, y: number) => x + (y - x) * t;
  b.grip = [mix(a.grip[0], target.grip[0]), mix(a.grip[1], target.grip[1])];
  for (const k of ['front', 'rear'] as const) {
    const l: Arm = [...a[k]];
    const end = k === 'front' ? target.front : target.rear;
    for (const i of [0,1,2,3] as const) l[i] = mix(a[k][i], end[i]);
    const [x,y] = joint(a, k === 'front' ? -8.6 : 8.6, -22);
    const bend = Math.sin(Math.PI * t);
    if (a.view === 'side') {
      l[0] += (k === 'rear' ? -4 : 4) * bend;
      l[1] += (k === 'rear' ? 8 : 10) * bend;
    } else {
      l[0] += (k === 'rear' ? 3 : -3) * bend;
      l[1] += 6 * bend;
    }
    balanceJoint(l, x, y, l[2], l[3], 17);
    b[k] = l;
  }
  layer.last = s.live;
  layer.socket = b.grip;
  bindGrip(cam, p, b, b.grip);
  return { pose: b, contact: layer.contact, wristMoved: true };
}
