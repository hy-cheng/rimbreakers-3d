import type { CourtCamera, ProjectedPoint } from '../../court';
import type { Pose } from '../../cartoonRig';
import { EWebAction as Action, PlayPhase, type PlayerState, type MatchState } from '../../../sim/types';
import { actorScale, ballScale, bindGrip, viewMotion } from '../ball';
import type { Arm, Joint, Point, Balance } from '../body';
import { smoothStep } from '../easing';
import { lateralSocket, armLane } from '../dribbleSocket';
import { motionHistory } from '../illustratedMotion';

type Approach = {
  mode: string; time: number; serial: number; from: number; started: number;
  x: number; y: number; bounce: boolean; received?: number; outgoing?: number; hand: number;
  paint?: object;
  incoming?: { at: number; x: number; y: number };
  flight?: { at: number; x: number; y: number; span: number; vx: number; vy: number };
  guide?: { at: number; across: number; depth: number };
};
const history = motionHistory<Approach>();
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// A caller and the real receiver can both point at the passer. Only start
// a catch on a released pass with matching endpoints. Remember the sender
// after this sample, since their next stride can start before possession.
export function receiveFlight(p: PlayerState, s: MatchState): PlayerState | undefined {
  if (s.phase !== PlayPhase.Pass || s.oop || s.stop || s.ultimate || s.blocked ||
      p.team !== s.team || p.index === s.owner || p.actionPartner !== s.owner) return;
  const passer = s.players[s.owner];
  if (passer && passer.index === s.owner && passer.team === p.team &&
      passer.actionPartner === p.index &&
      (passer.actionId === Action.PassChest || passer.actionId === Action.PassBounce)) return passer;
}

// Observe a named pass while the teammate runs out to meet it. Stationary
// targets, retreats, interceptions and off-ball cuts keep their own poses.
export function approach(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const catching = p.actionId === Action.CatchBall;
  const follow = p.actionId === Action.Dribble && s.owner === p.index;
  if ((!catching && !follow) || s.stop || s.ultimate || s.blocked || s.oop ||
      p.air || p.z > .04 || p.stun || p.down || p.team !== s.team || p.crossAge ||
      p.hold || p.lay || (s.phase !== PlayPhase.Pass && s.phase !== PlayPhase.Carry)) return;
  const slot = history(cam, p);
  const mode = cam.getCameraMode();
  let r = slot.value;
  if (r && (r.mode !== mode || s.live < r.time || s.live - r.time > .061 ||
      catching && p.actionSerial !== r.serial)) r = slot.value = undefined;
  if (s.phase === PlayPhase.Pass && catching && p.actionPartner === s.owner) {
    if (!r) {
      const passer = receiveFlight(p, s);
      if (!passer) return;
      const dx = passer.x - p.x, dy = passer.y - p.y;
      const distance = Math.hypot(dx, dy), speed = Math.hypot(p.vx, p.vy);
      if (speed < 2.75 || distance < 1 || p.faceX*p.vx + p.faceY*p.vy < .5*speed ||
          dx*p.vx + dy*p.vy < .08*speed*distance) return;
      r = slot.value = { mode, serial:p.actionSerial, from:passer.index, started:s.live,
        time:s.live, x:dx/distance, y:dy/distance, bounce:passer.actionId === Action.PassBounce, hand:0 };
    }
    if (r.from !== s.owner) return;
  } else {
    if (!r || s.phase !== PlayPhase.Carry || s.owner !== p.index ||
        (catching && p.actionPartner !== r.from)) return;
    // Dribble can start partway through its loop. Time the release from
    // the actual handoff so it survives a nonzero incoming action age.
    if (follow) {
      if (r.received == null || s.live-r.received > .45) return;
      r.outgoing ??= s.live;
      if (s.live-r.outgoing > .13) return;
    }
    r.received ??= s.live;
    const lane = lateralSocket(p, s);
    if (!r.hand && Math.abs(lane) > .08) r.hand = Math.sign(lane);
  }
  r.time = s.live;
  return r;
}

// The last segment of a pass and the first owned sample meet the same hands.
function pocket(cam: CourtCamera, r: Approach): Point {
  const face = viewMotion(cam, r.x, r.y);
  return [23*face.across, -55 + 9*face.depth + (r.bounce ? 3 : 0)];
}

export function meetFlight(cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  if (s.phase !== PlayPhase.Pass) return;
  const q = s.players.find(p => p.actionId === Action.CatchBall && p.team === s.team &&
    p.index !== s.owner && p.actionPartner === s.owner);
  if (!q) return;
  const r = approach(cam, q, s);
  if (!r || r.received != null) return;
  const left = Math.max(0, (s.playDuration ?? 0) - (s.playElapsed ?? 0));
  const pos = cam.project(q.x,q.y,q.z), scale = pos.scale * actorScale(q);
  const u = (b.x-pos.x)/scale, v = (b.y-pos.y)/scale;
  if (left > (r.bounce ? .084 : .162)) {
    r.incoming = {at:s.live,x:u,y:v};
    return;
  }
  // Carry the incoming tangent into the pocket in the runner's frame.
  // Camera motion and the ownership recenter are not release velocity.
  const [x,y] = pocket(cam,r);
  if (!r.flight) {
    const old = r.incoming;
    const span = Math.max(1/60,left), dt = old ? s.live-old.at : 0;
    const valid = old && dt > 0 && dt < .05 && !r.bounce;
    r.flight = {at:s.live,x:u,y:v,span,
      vx:valid ? (u-old.x)*span/dt : x-u, vy:valid ? (v-old.y)*span/dt : y-v};
  }
  const src = r.flight;
  const t = Math.min(1, (s.live-src.at)/src.span);
  const bend = (delta:number, velocity:number) =>
    Math.sign(delta)*Math.min(2.35*Math.abs(delta), Math.max(0,Math.sign(delta)*velocity));
  const curve = (a:number,z:number,speed:number) =>
    mix(a,z,t*t*(3-2*t)) + bend(z-a,speed)*t*(1-t)*(1-t);
  b.x = pos.x + scale * (r.bounce ? mix(src.x,x,t) : curve(src.x,x,src.vx));
  b.y = pos.y + scale * (r.bounce ? mix(src.y,y,t*(.78+.22*t)) : curve(src.y,y,src.vy));
}

function offer(arm: Arm, side: number, a: Pose, point: Point, weight: number, push: number,
    guide: number, guideX: number, trail: number, profile: number, roll: number, joint: Joint, balance: Balance): Arm {
  const [sx,sy] = joint(a, side*8.6, -22);
  const [x,y] = point;
  // Cushion below the equator, then roll the driving hand over the
  // ball as the guide peels away from its inner panel.
  // In profile the far hand meets the high panel and the near palm
  // cushions below it. A flat pair hides the whole far sleeve in the
  // leading forearm before either wrist even touches the ball.
  const arc = .32 - 1.82*push + profile*(side > 0 ? -1.36 : .49);
  const open = 1 - weight;
  const radius = 6.7 + 3*open;
  // Turn both hands around the ball in the same physical order even when
  // the back drawing takes over in the middle of a two-handed cushion.
  const palm = armLane(side,a)*a.dir;
  const axis = mix(-palm*Math.cos(roll),side,push);
  let wx = x + axis*radius*Math.cos(arc);
  let wy = y + (6.7 + 2*open)*Math.sin(arc) + palm*Math.sin(roll)*5.3*(1-push);
  wx = mix(wx, guideX, guide);
  wy = mix(wy, sy + 17 + 8*trail, guide);
  const span = Math.hypot(wx-sx, wy-sy);
  const reach = Math.min(1, 31 / Math.max(.01, span));
  wx = sx + (wx-sx)*reach;
  wy = sy + (wy-sy)*reach;
  const fold = 1 - smoothStep(10,30,span);
  const dx = wx-sx, dy = wy-sy;
  const reaching = smoothStep(-2,6,dx*side);
  const outside = mix(sx + .43*dx + side*(4+6*fold), sx + dx*.22, reaching);
  const down = sy + .49*dy + 2.4 + 5*fold + profile*(side > 0 ? -3.4 : 1.3);
  const ex = mix(mix(outside, sx+.28*dx, push), sx+.43*dx + side*3, guide);
  const ey = mix(mix(down, wy-8, push), sy+.48*dy, guide);
  const result: Arm = [mix(arm[0],ex,weight),mix(arm[1],ey,weight),
    mix(arm[2],wx,weight),mix(arm[3],wy,weight),'open',-.24*side];
  balance(result,sx,sy,result[2],result[3],17.5);
  return result;
}

export function meetPass(cam: CourtCamera, p: PlayerState, s: MatchState, src: Pose, joint: Joint, balance: Balance, bounce: Pose) {
  if (!src.illustrated || src.action !== 'catch' && src.action !== 'dribble') return;
  const r = approach(cam,p,s);
  if (!r) return;
  const held = r.received != null;
  const follow = p.actionId === Action.Dribble;
  const dt = held ? s.live-r.received! : 0;
  const load = smoothStep(0,.13,s.live-r.started+.012);
  const exit = r.outgoing == null ? 0 : s.live-r.outgoing;
  const weight = load * (1-smoothStep(0,.13,exit));
  if (!weight) return;
  const face = viewMotion(cam,p.faceX,p.faceY);
  const feed = viewMotion(cam,r.x,r.y);
  const turn = smoothStep(0,.154,dt);
  const push = smoothStep(.074,.195,dt);
  const x = mix(feed.across,face.across,turn);
  const lean = mix(src.lean, (.19+.18*push)*x*src.dir, weight);
  const hip = mix(src.hip, -37.8 + 3.3*smoothStep(-.016,.12,dt) - 1.1*push, weight);
  const a: Pose = {...src, lean, hip, tilt:src.tilt-.34*(lean-src.lean),
    density:0, runCatch:push, transfer:held || src.transfer,
    receiveLook:{across:face.across, depth:face.depth, frame:Math.round(s.live*60), weight,
      history:r.paint ??= {}}};
  const [px,py] = pocket(cam,r);
  const side = r.hand || Math.sign(lateralSocket(p,s)) || 1;
  const facing = mix(feed.depth,face.depth,turn);
  // The path passes through a small pocket in front of the ribs. As the
  // chest turns, an outside hand on the same side can cross screen centre.
  const cushion = smoothStep(0,.123,dt);
  const away = smoothStep(0,.82,-face.depth);
  const lane = mix(10,18+6*away,push)*side;
  const forward = mix(11,23-10*away,push);
  const bx = mix(px,forward*face.across - lane*face.depth,cushion);
  const by = mix(py, -49 + 4*facing + 9*push,cushion);
  const ball: Point = [bx*a.dir/(1+.6*a.squish), by/(1-a.squish)];
  const falling = push*smoothStep(.92,.44,s.ballZ);
  if (falling) {
    // A fast first bounce can already be below the belt at the end of
    // CatchBall. Follow the live bounce height down toward its floor ray.
    const low = cam.project(s.ballX,s.ballY);
    const y = (low.y-a.y-11*ballScale*low.scale)/a.scale - 32*(s.ballZ-.12)/.9;
    ball[1] = mix(ball[1], y, falling);
  }
  if (follow && src.ballX != null && src.ballY != null) {
    // The dribble clock sets the floor. Join its descending limb before
    // the first low, without holding the hands on the ball through flight.
    ball[0] = mix(ball[0],bounce.ballX ?? src.ballX,smoothStep(0,.098,exit));
    ball[1] = mix(ball[1],bounce.ballY ?? src.ballY,smoothStep(-.014,.044,exit));
  }
  // Follow the off hand in court space. Exchanging the front and back
  // paint slots must not fling it to the other side of the waist.
  // The guide peels down alongside the hip during the press. In profile,
  // keeping it ahead of the ribs puts the cuff back over the falling ball.
  // The released arm trails the shoulder once it has cleared the ribs.
  // Stay in camera space through the swap of the two drawing slots.
  const last = r.guide;
  const lag = last ? smoothStep(.58,1,push)*Math.exp(-32*(s.live-last.at)) : 0;
  const across = mix(face.across,last?.across ?? face.across,lag);
  const depth = mix(face.depth,last?.depth ?? face.depth,lag);
  r.guide = {at:s.live,across,depth};
  const clear = smoothStep(.45,.93,Math.abs(across));
  const guideX = ((8-12*clear)*across + 18*side*depth)*a.dir + 13*a.lean;
  const profile = smoothStep(.55,.93,Math.abs(feed.across)) * (1-smoothStep(.006,.101,dt));
  const roll = Math.PI*smoothStep(.35,-.55,facing);
  const changed = follow && lateralSocket(p,s)*side < -.001;
  const point = (slot: number, arm: Arm) => {
    const control = armLane(slot,a) === side;
    const release = control && follow ? 1-smoothStep(.005,.067,exit) : weight;
    const contact = control ? release*(1-.9*falling) : weight;
    if (changed) return arm;
    return offer(arm,slot,a,ball,contact,control ? push : 0,control ? 0 : push,guideX,clear,profile,roll,joint,balance);
  };
  a.front = point(-1,src.front);
  a.rear = point(1,src.rear);
  if (held) {
    [a.ballX,a.ballY] = ball;
    if (push > .48 && !changed) {
      a.dribbleSide = armLane(1,a) === side ? 1 : -1;
      a.ballHand = side > 0 ? 'right' : 'left';
    }
    bindGrip(cam,p,a,ball);
  }
  return a;
}
