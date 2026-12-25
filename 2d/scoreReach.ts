import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { clamp } from './ink';

interface Reach {
  index: number; time: number; mode: string; serial: number; owner?: number;
  source?: Pose; pose?: Pose;
}
const lifted = new WeakMap<CourtCamera, Reach>();

// A make can interrupt Mina's second reach while both hands are still high.
// Require the raised drawing itself, since slower sampling can skip it.
export function scoreReach(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  joint: (pose: Pose, x: number, y: number) => Point) {
  if (p.id !== 'mina_takahashi') return;
  const prior = lifted.get(cam);
  lifted.delete(cam);
  if (!a || p.stun || p.down || s.paused || s.freeze || s.ultimate || !p.air || a.dir !== 1) return;
  const mode = cam.getCameraMode();
  if (p.actionId === EWebAction.Block && s.phase === PlayPhase.Shot && s.owner === p.index &&
      p.z > .45 && a.action === 'release' && a.front[3] < a.hip-32) {
    lifted.set(cam, {index:p.index, time:s.live, mode, serial:p.actionSerial});
    return;
  }
  if (!prior || prior.index !== p.index || prior.mode !== mode || s.live < prior.time ||
      s.live-prior.time > .083 || ((p.actionSerial-prior.serial)&0xffff) !== 1 ||
      p.actionId !== EWebAction.CelebrateScore || s.phase !== PlayPhase.Inbound ||
      s.team === p.team || p.actionAge >= .25 || a.action !== 'block' ||
      (prior.owner !== undefined && s.owner !== prior.owner)) return;
  prior.time = s.live;
  prior.owner = s.owner;
  lifted.set(cam,prior);
  if (prior.source === a && prior.pose) {
    Object.assign(prior.pose, {x:a.x,y:a.y,scale:a.scale});
    return prior.pose;
  }

  // Sweep the bare hand out around the elbow rather than through it.
  // Keep the sleeved arm up until the celebration takes over.
  const t = p.actionAge/.25;
  const [x,y] = joint(a,-8.6,-22), [u,v] = joint(a,8.6,-22);
  const front: Arm = [...a.front], rear: Arm = [...a.rear];
  const w = clamp((t-.7)/.30);
  const upper = -.87+t*1.65, lower = -1.95+t*3.18+.16*Math.sin(Math.PI*t);
  front[0] += (x-12*Math.cos(upper)-front[0])*(1-w);
  front[1] += (y+12*Math.sin(upper)-front[1])*(1-w);
  front[2] += (front[0]-10.8*Math.cos(lower)-front[2])*(1-w);
  front[3] += (front[1]+10.8*Math.sin(lower)-front[3])*(1-w);
  const guide = [u+12,v-12+t*7,u+19,v-27+t*11];
  for (const i of [0,1,2,3] as const) rear[i] += (guide[i]-rear[i])*(1-t*t);
  prior.source = a;
  prior.pose = {...a,front,rear};
  return prior.pose;
}
