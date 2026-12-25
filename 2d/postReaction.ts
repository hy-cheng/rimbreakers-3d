import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';

// Metres behind the baseline, half-width and projected reach of the part
// of the runner that can hit each face. The shadow is never solid.
type Face = readonly [depth: number, halfWidth: number, reach: number];
const comic: Face[] = [[.08, .62, .16], [.35, .38, .24]]; // 3d/hoop.ts footplate, upright
const venue: Face[] = [[.855, .5, .22], [1.225, .29, .24]]; // GLB shin pad, upright
const span = .45; // 27 steps at 60 Hz, from the registered contact stumble.
interface Approach {
  id: string; team: number; end: number; faces: Face[];
  live: number; x: number; y: number; armed: boolean; hit?: number;
}
const arrivals = new WeakMap<CourtCamera, Approach[]>();

// Sweep the leading shoe or body against the finite padded face, including
// its rounded corners. Only an outward step can start the reaction.
function struck([front, half, radius]: Face, a: Approach, x: number, y: number) {
  if (a.x >= front || x < front-radius) return false;
  const dx = x-a.x, dy = y-a.y;
  const u = Math.min(1,(front-a.x)/dx);
  const v = Math.max(0,(front-radius-a.x)/dx);
  const y0 = a.y+dy*v, y1 = a.y+dy*u;
  if (Math.min(y0,y1) <= half && Math.max(y0,y1) >= -half) return true;
  for (const side of [-half, half]) {
    const f = ((front-a.x)*dx+(side-a.y)*dy)/(dx*dx+dy*dy);
    const t = Math.max(v,Math.min(u,f));
    if ((a.x+dx*t-front)**2+(a.y+dy*t-side)**2 <= radius*radius) return true;
  }
  return false;
}

function available(p: PlayerState, s: MatchState, held: boolean) {
  if (p.down || p.stun || p.air || p.z > .04 || p.hold || p.lay || s.ultimate || s.stop ||
      s.phase === PlayPhase.Final || (p.index === s.owner && (held || s.phase === PlayPhase.Inbound))) return false;
  // The shot can keep its owner and release label beyond the landing.
  const tail = p.actionId >= EWebAction.Layup_L && p.actionId <= EWebAction.ScoopLayup &&
    !!(p.actionFlags & WebActionFlags.ReleasePassed);
  return tail || p.actionId <= EWebAction.Sprint ||
    (p.actionId >= EWebAction.GuardStance && p.actionId <= EWebAction.Contest) ||
    p.actionId === EWebAction.Cut || p.actionId === EWebAction.DefenderRecover ||
    p.actionId === EWebAction.CelebrateScore || p.actionId === EWebAction.DenyStance;
}

// The camera owns presentation history. Use the simulation root even when
// the landing or contest code has already adjusted the drawing copy.
export function postReaction(cam: CourtCamera, p: PlayerState, s: MatchState, held: boolean): PlayerState {
  const body = s.players[p.index] ?? p;
  const end = Math.sign(body.x), x = Math.abs(body.x) - cam.courtLen*.5, y = body.y;
  const faces = cam.arenaVisible ? venue : comic;
  let all = arrivals.get(cam);
  if (!all) arrivals.set(cam, all = []);
  const a = all[p.index];
  if (x < -2 && a?.hit === undefined) {
    if (a) delete all[p.index];
    return p;
  }
  const clear = x < faces[0][0]-faces[0][2]-.06 || Math.abs(y) > faces[0][1]+faces[0][2]+.06;
  const t = s.live;
  if (!a || a.id !== p.id || a.team !== p.team || a.end !== end || a.faces !== faces ||
      t < a.live || t-a.live > .15 || Math.hypot(x-a.x,y-a.y) > .05 + 13*(t-a.live)) {
    all[p.index] = {id:p.id, team:p.team, end, faces, live:t, x, y, armed:clear};
    return p;
  }
  const free = available(body,s,held) && (p===body || available(p,s,held));
  if (t > a.live) {
    if (a.armed && x-a.x > .15*(t-a.live) && !s.paused && !s.freeze &&
        (struck(faces[0], a, x, y) || struck(faces[1], a, x, y))) {
      if (free) a.hit ??= t;
      a.armed = false;
    } else if (clear) a.armed = true;
    a.x = x; a.y = y; a.live = t;
  }
  if (a.hit === undefined) return p;
  const age = t-a.hit;
  if (!free || age >= span-1e-6) {
    a.hit = undefined;
    return p;
  }
  return { ...p, pose:'Stun', stun:span-age,
    actionId:EWebAction.Stun, actionSerial:-1, actionAge:age, actionSpan:span,
    actionPhase:age/span, actionFlags:0, actionPartner:-1, actionSide:0, actionMirror:false };
}
