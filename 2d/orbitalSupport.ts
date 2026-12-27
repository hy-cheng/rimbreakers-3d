import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Leg } from './body';
import { hasOrbitalThree } from '../abilities';
import { clamp } from './ink';

interface Arrival {
  index: number; serial: number; time: number;
  x: number; y: number; lx: number; rx: number;
}
interface Plant {
  index: number; serial: number; last: number; start: number;
  rear: boolean; lead: boolean; lx: number; rx: number;
  drawing?: { source: Pose; pose: Pose; contact: ContactLayers };
}
const arrivals = new WeakMap<CourtCamera, Arrival>();
const plants = new WeakMap<CourtCamera, Plant>();
type Sole = (a: Pose, leg: Leg) => { x: number; lift: number };

// The last running drawing can arrive on either foot. Keep the loaded
// shoe over the same court point until the opposite foot has landed.
export function orbitalSupport(cam: CourtCamera, p: PlayerState, s: MatchState,
    a: Pose | undefined, sole: Sole) {
  if (s.owner !== p.index || !hasOrbitalThree(p.ultName)) return;
  const from = arrivals.get(cam);
  arrivals.delete(cam);
  let st = plants.get(cam);
  plants.delete(cam);
  if (!a?.illustrated || a.view !== 'side' || a.dir !== -1 || cam.getCameraMode() !== 'sideline' ||
      p.stun || p.down || p.air || p.z || s.blocked || s.oop || p.hold || p.lay ||
      !(a.scale > 0)) return;
  if (s.phase === PlayPhase.Carry && p.actionId === EWebAction.Dribble && p.vx < -2) {
    arrivals.set(cam, { index:p.index, serial:p.actionSerial, time:s.live, x:p.x, y:p.y,
      lx:sole(a,a.left).x, rx:sole(a,a.right).x });
    return;
  }
  if (s.caller !== p.index || p.faceX > -.85 || s.phase !== PlayPhase.Tell ||
      p.actionId !== EWebAction.UltimateTell) return;
  if (!st || st.index !== p.index || st.serial !== p.actionSerial || s.live < st.last || s.live-st.last > .09) {
    if (!from || from.index !== p.index || p.actionAge > .075) return;
    const elapsed = s.live-from.time;
    const delta = (p.actionSerial-from.serial) & 0xffff;
    // A 15 Hz sample can skip the last dribble immediately before the gather.
    if (elapsed < 0 || elapsed > .09 || (delta !== 1 && !(delta === 2 && elapsed > .06 && p.actionAge < .02))) return;
    const dx = (a.x-cam.project(from.x,from.y).x)/a.scale;
    st = { index:p.index, serial:p.actionSerial, start:p.actionAge, last:s.live,
      rear:sole(a,a.left).lift < .4, lead:sole(a,a.right).lift < .4,
      lx:clamp(from.lx+dx,-2,7), rx:clamp(from.rx+dx,-2,16.4) };
  }
  st.last = s.live;
  plants.set(cam,st);

  // Reuse the body drawing while the independent catch hands advance.
  if (st.drawing?.source === a) {
    const b = st.drawing.pose;
    b.front=a.front; b.rear=a.rear; b.x=a.x; b.y=a.y; b.scale=a.scale;
    b.ballX=a.ballX; b.ballY=a.ballY;
    return st.drawing;
  }
  const b: Pose = { ...a, density:0 };
  if (st.rear) {
    const u = clamp((p.actionAge-st.start)/(.105-st.start));
    const v = clamp((p.actionAge-.105)/.18);
    const step = v*v*(3-2*v), lift = Math.sin(Math.PI*step);
    const x = st.lx-(st.lx+15.6)*step;
    b.left = [6.5-12.5*step+st.lx*(1-step)*.58,-23.5+4.5*step-1.6*lift,x-3.4,-5-3.5*lift,0];
    b.right = [14.7+3.3*u,-21+u,-7+20*u,-5-7*(1-u),0];
  } else {
    b.left = [...a.left];
    b.right = [...a.right];
    if (st.lead) {
      const t = clamp((p.actionAge-.154)/.128);
      const x = st.rx+(16.4-st.rx)*t*t*(3-2*t);
      const lift = Math.sin(t*Math.PI)*Math.min(4,(16.4-st.rx)*.4);
      b.right = [Math.min(a.right[0],x*.55+10),a.right[1]-lift*.42,x-3.4,-5-lift,0];
    } else if (sole(a,a.right).lift < .4) {
      b.right = [a.right[0],a.right[1],13,-5,0];
    }
    if ((st.lead && p.actionAge > .14) || sole(a,a.left).lift < .4) {
      b.left = [a.left[0],a.left[1],-19,-5,0];
    }
    b.left[0] = Math.max(a.left[0],(b.left[2]+7)*.5);
    b.left[1] = Math.min(a.left[1],(a.hip+b.left[3]+5)*.5);
  }
  st.drawing = { source:a, pose:b, contact:{} };
  return st.drawing;
}
