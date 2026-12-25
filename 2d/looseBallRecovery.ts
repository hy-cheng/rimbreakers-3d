import { ease } from './easing';
import { clamp } from './ink';
import { EWebAction as A, PlayPhase as Phase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import { actorScale, ballPoint, bindGrip } from './ball';
import { bodyView, dribblePlane } from './playerProjection';
import { pocketArm } from './moves/crossPlane';
import type { Arm, Leg } from './body';
import type { JointPose } from './poseBlend';

type Pose = JointPose & {
  x: number; y: number; scale: number; squish: number;
  ballX?: number; ballY?: number; grip?: [number, number];
  postDepth?: 'behind' | 'front';
  dribbleSide?: -1 | 1;
};
type Kind = 'tip' | 'fumble' | 'lane' | 'strip';
type Reach = { kind: Kind; id: number; dir: number; since: number; contestPick?: boolean };
type Recovery = Reach & { bx: number; by: number; speed: number; chase: boolean };
type Frame = Reach & { load: number; age?: number };
type Outlet = { id: number; serial: number; x: number; y: number; out?: number; release?: [number, number] };
type Trace = { hero: string; live: number; dir: number; poles: number[]; x: number[]; y: number[] };
const mix = (a: number, b: number, t: number) => a+(b-a)*t;
const distance = (p: PlayerState, s: MatchState) => Math.hypot(p.x-s.ballX, p.y-s.ballY);
// The player keeps the interception pose briefly while already carrying
// the ball in the dribble hand. Respect that hand as the shoulders turn.
function receivingHand(p: PlayerState, s: MatchState) {
  if(p.pose!=='Pass_Intercept' || p.actionId!==A.Idle || p.hold || p.lay) return;
  const lateral=(s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY;
  return Math.abs(lateral)>.2 ? Math.sign(lateral) : undefined;
}
const eligible = (p: PlayerState) => p.z < .05 && !p.down && !p.stun &&
  p.actionId !== A.Fumble && p.actionId !== A.Putback && p.actionId !== A.ReboundGrab &&
  p.actionId !== A.UltimateExec && p.actionId !== A.StealWhiff;

// Solve from the wrist or ankle, keeping the prior projected bend through a turn.
function solve(limb: Arm | Leg, x: number, y: number, tx: number, ty: number, len: number, pole: number) {
  const dx = tx-x, dy = ty-y, d = Math.hypot(dx,dy);
  const u = d > .001 ? dx/d : 0, v = d > .001 ? dy/d : 1;
  const span = Math.min(d,2*len-.05), h = Math.sqrt(len*len-span*span/4)*pole;
  limb[0] = x + u*span*.5 + v*h;
  limb[1] = y + v*span*.5 - u*h;
  limb[2] = x + u*span;
  limb[3] = y + v*span;
}

// Approximate the passing shoulder from the current lane, as in ReadRelease.
// The actual release and every flight sample still belong to the simulator.
function shoulder(cam: CourtCamera, s: MatchState, p: PlayerState) {
  const q = s.players[p.actionPartner], dx = q.x-p.x, dy = q.y-p.y;
  const len = Math.max(.01, Math.hypot(dx,dy)), sx = -dy/len, sy = dx/len;
  let crowd = 0;
  for (const d of s.players) {
    if (d.team === p.team || d.down || d.stun) continue;
    const x = d.x-p.x, y = d.y-p.y, gap = Math.hypot(x,y);
    if (gap <= 2.15) crowd += (x*sx+y*sy)/Math.max(gap,.1);
  }
  const offset = Math.abs(crowd) > .05 ? -.38*Math.sign(crowd) : 0;
  return cam.project(p.x+offset*sx, p.y+offset*sy, 1.24);
}

class LooseBallRecovery {
  private state?: MatchState;
  private ball?: ProjectedPoint;
  private loose?: 'fumble' | 'tip';
  private reach?: Reach;
  private pickup?: Recovery;
  private frame?: Frame;
  private pass?: Outlet;
  private marked?: Pose;
  private farSide?: Pose;
  private directions = new WeakMap<Pose, number>();
  private original = new WeakMap<Pose, number[]>();
  private caught?: { priorSteals?:number; id:number; serial:number; live:number; dir:number; x:number; y:number; front:Arm; rear:Arm };
  private traces = new Map<number, Trace>();
  constructor(private cam: CourtCamera) {}

  begin(s: MatchState) {
    const prev = this.state;
    if (prev === s) return;
    // A held 15 Hz drawing can outlive the catch or be interrupted mid-turn.
    if (this.farSide) {
      this.farSide.postDepth = undefined;
      this.farSide = undefined;
    }
    this.state = s;
    this.frame = undefined;
    const last = this.ball;
    this.ball = undefined;
    if (s.blocked || s.ultimate || s.rimHit || s.hasRebound || s.paused || s.freeze > 0 ||
        (s.phase !== Phase.Carry && s.phase !== Phase.Pass && s.phase !== Phase.Loose)) {
      this.clear();
      return;
    }
    const raw = this.ball = ballPoint(this.cam,s);
    if (!prev || !last || s.live < prev.live || s.live-prev.live > .09) {
      this.clear();
      return;
    }
    const p = s.players[s.owner];
    if (s.phase === Phase.Carry && s.team !== prev.team) {
      this.pickup = undefined;
      this.pass = undefined;
      if (p && eligible(p)) {
        let kind: Kind | undefined;
        if (prev.phase === Phase.Pass && p.pose === 'Pass_Intercept') kind = 'lane';
        if (prev.phase === Phase.Carry && p.pose === 'Steal_Lunge' &&
            p.steals > prev.players[p.index]?.steals) kind = 'strip';
        if (prev.phase === Phase.Loose && s.actor === p.index && s.message === 'RECOVERY') kind = this.loose;
        if (kind) {
          const r = this.cam.project(p.x,p.y);
          const dir = this.reach?.id === p.index ? this.reach.dir : Math.sign(raw.x-r.x);
          this.pickup = { kind, id: p.index, dir, since: s.live, bx: last.x-r.x, by: last.y-r.y,
            contestPick: kind === 'lane' && p.actionId === A.Contest,
            speed: Math.hypot(p.vx,p.vy), chase: kind === 'tip' && distance(p,s) > 1 && s.ballZ < .6 };
        }
      }
      this.reach = undefined;
    }
    if (s.phase !== Phase.Loose) this.loose = undefined;
    if (this.pickup || this.pass) {
      if (p && eligible(p) && this.outlet(s,p,last)) return;
      this.pass = undefined;
      const take = this.pickup;
      // Possession can change one sample before the contest action clears.
      const picking = take?.contestPick && p?.actionId === A.Contest && p.pose === 'Pass_Intercept';
      // The interception pose can outlast the pickup. Keep the wrist on
      // the ball through the turn without extending the recovery stance.
      const interval = s.live - prev.live;
      const sparseTurn = take?.contestPick && interval > .055 && Math.abs(last.x - raw.x) > 60;
      const turning = take?.kind === 'lane' && p?.pose === 'Pass_Intercept' &&
        p.actionId < A.Dribble && this.cam.getCameraMode?.() === '2k' &&
        interval > 0 && (interval < .04 || sparseTurn) && s.live - take.since < .269 &&
        Math.abs(last.x - raw.x) > 12;
      if (take && p?.index === take.id && eligible(p) && s.phase === Phase.Carry &&
          (s.live-take.since < .155 || turning) && (p.actionId <= A.Dribble || p.actionId === A.Swipe || picking)) {
        const age = s.live-take.since, t = ease((age+.014)/.153);
        const root = this.cam.project(p.x,p.y), right = this.cam.lens.matrixWorld.elements;
        const face = p.faceX*right[0]+p.faceY*right[2];
        const turn = take.chase && this.cam.getCameraMode?.() === '2k' ? clamp(Math.abs(face)*1.5) : 1;
        if (age > .05) take.dir = Math.sign(raw.x-root.x) || take.dir;
        const dx = take.contestPick ? raw.x-root.x : (take.dir || 1)*Math.abs(raw.x-root.x)*turn;
        const lane=take.kind==='lane' ? receivingHand(p,s) : undefined;
        const scale=actorScale(p), lens=lane && bodyView(this.cam,p,1,scale,0);
        const aim=lens && lane ? dribblePlane(lens,lane,1).x*root.scale*scale : dx;
        const target = root.x + mix(take.bx,aim,t);
        // Split a missed cross-body drawing over two samples. A late turn
        // has less recovery time left before the ordinary carry takes over.
        const splitStep = take.contestPick && p.pose === 'Pass_Intercept' &&
          this.cam.getCameraMode?.() === '2k' && p.actionId < A.Dribble &&
          interval > .055 && age > .11 && (last.x-root.x)*(target-root.x) < 0 &&
          Math.abs(target-last.x) > 42;
        const cap = splitStep ? (age > .155 ? 32 : 20) : take.contestPick ? 12*Math.max(1,60*interval) : 12;
        this.ball = { x: last.x+Math.max(-cap,Math.min(cap,target-last.x)),
          y: root.y+mix(take.chase ? Math.min(take.by,2) : take.by,raw.y-root.y,t), scale: raw.scale };
        this.frame = { ...take, age, load: 1-ease(age/(.12-.006*Math.min(5,take.speed))) };
        return;
      }
      this.pickup = undefined;
      return;
    }
    this.anticipate(s,prev);
  }

  private clear() {
    this.loose = this.reach = this.pickup = this.pass = this.marked = undefined;
    this.caught = undefined;
    this.traces.clear();
  }

  // Only a confirmed outlet can carry its shoulder position into free flight.
  // begin() drops the pass on interruption, rewind or an action serial change.
  hasReleasedOutlet() {
    return this.pass?.out !== undefined;
  }

  private outlet(s: MatchState, p: PlayerState, last: ProjectedPoint) {
    const pass = this.pass;
    if (pass && s.phase === Phase.Pass && pass.id === p.index && pass.serial === p.actionSerial &&
        (s.playElapsed ?? 1) < .075) {
      pass.out = s.playElapsed;
      return true;
    }
    const take = this.pickup;
    if (!take || take.id !== p.index || s.live-take.since >= .295 || s.phase !== Phase.Carry ||
        (p.actionId !== A.PassChest && p.actionId !== A.PassBounce) ||
        s.players[p.actionPartner]?.team !== p.team || p.actionAge <= 0 || p.actionAge >= .1 ||
        (pass && (pass.serial !== p.actionSerial || pass.out !== undefined))) return false;
    const root = this.cam.project(p.x,p.y), end = shoulder(this.cam,s,p);
    const start = this.pass ??= { id: p.index, serial: p.actionSerial, x: last.x-root.x, y: last.y-root.y };
    const u = Math.min(1,p.actionAge/.075);
    this.ball = { x: mix(root.x+start.x,end.x,u), y: mix(root.y+start.y,end.y,u), scale: root.scale };
    return true;
  }

  private anticipate(s: MatchState, prev: MatchState) {
    let kind: Kind | undefined, who: PlayerState | undefined;
    if (s.phase === Phase.Loose) {
      if (prev.phase !== Phase.Loose) {
        this.loose = prev.phase === Phase.Pass && s.players.some(p => p.pose === 'Swipe' && p.actionId === A.Swipe)
          ? 'tip' : prev.phase === Phase.Carry && s.players.some(p => p.actionId === A.Fumble) ? 'fumble' : undefined;
      } else if (!this.loose && s.message === 'PASS TIP') this.loose = 'tip';
      if (s.ballZ <= 1.45) kind = this.loose;
    } else if (s.phase === Phase.Pass && s.ballZ <= 1.85) kind = 'lane';
    else if (s.phase === Phase.Carry) kind = 'strip';
    if (kind) {
      let best = kind === 'lane' ? 1.68 : kind === 'strip' ? 1.25 : 1.58;
      for (const q of s.players) {
        if (!eligible(q)) continue;
        if (kind === 'strip' && (q.team === s.team || q.actionId !== A.Swipe || q.actionPartner !== s.owner)) continue;
        if (kind === 'lane' && (q.team === s.team || Math.hypot(q.vx,q.vy) <= 2)) continue;
        const d = distance(q,s), old = prev.players[q.index];
        if (d >= best || !old) continue;
        if (kind !== 'strip' && d > distance(old,prev)+(kind === 'lane' ? -.015 : .065)) continue;
        who = q;
        best = d;
      }
    }
    if (!kind || !who) { this.reach = undefined; return; }
    if (this.reach?.id !== who.index || this.reach.kind !== kind) {
      const r = this.cam.lens.matrixWorld.elements;
      const across = who.faceX*r[0]+who.faceY*r[2];
      const square = kind === 'lane' ? distance(who,s) < 1 && Math.abs(across) < .42 :
        this.cam.getCameraMode?.() === 'sideline' && Math.abs(across) < .55;
      const heading = kind === 'lane' ? who.vx*r[0]+who.vy*r[2] : across;
      const dir = square ? (who.team ? -1 : 1) : Math.sign(heading) || 1;
      this.reach = { kind, id: who.index, dir, since: s.live };
    }
    this.frame = { ...this.reach, load: kind === 'fumble' ? .9 : ease((s.live-this.reach.since+.02)/.14) };
  }

  // Called only when the 15 Hz rig authors a new drawing.
  body(a: Pose, p: PlayerState) {
    const f = this.frame, s = this.state!;
    if (!f || f.id !== p.index || (f.age ?? 0) >= .155) return;
    // A possible intercept can last a single sample while the pass is
    // crossing the lane. Let the hands reach, but keep the original stride
    // until the reach persists or possession is confirmed.
    if (f.kind === 'lane' && f.age === undefined && s.live - f.since < 1 / 120) return;
    const low = f.kind === 'fumble' || (f.kind === 'tip' && s.ballZ < .8);
    const tuck = low ? ease((.64-s.ballZ)/.34) : 0;
    // A defender can cross the projected pass for just one sample. The
    // reaching hand may change sides, but the runner still faces upcourt.
    const reachingAcross = f.kind === 'lane' && f.age === undefined && a.view !== 'side';
    if (f.dir && !reachingAcross) a.dir = f.dir;
    const height = low ? mix(-36,-26,tuck) : f.kind === 'strip' ? -40 : -39;
    a.hip = mix(a.hip,height,f.load);
    a.lean = mix(a.lean,low ? .38+.4*tuck : .15,f.load);
    a.tilt -= .2*f.load;
    const r = this.cam.lens.matrixWorld.elements, run = (p.vx*r[0]+p.vy*r[2])*a.dir;
    const beat = ease((f.age ?? 0)/.11), swing = clamp(Math.hypot(p.vx,p.vy)/4);
    const old = this.previous(p);
    for (const side of [-1,1]) {
      const i = side < 0 ? 2 : 3, leg = side < 0 ? a.left : a.right;
      const trail = side === (run < -.5 ? 1 : -1);
      const lift = trail ? (low ? 8 : 4)*swing*(1-beat)*(1-.6*tuck) : 0;
      const spread = low ? 11 : f.kind === 'strip' ? 15 : 13;
      const dx = side*(spread+(trail ? 5 : 0))+run*(.8-beat*2.4)+3;
      let ax = mix(leg[2],dx,f.load), ay = mix(leg[3],-5-lift,f.load);
      const flip = f.kind === 'lane' && old && old.dir !== a.dir;
      const foot = flip ? 5-i : i;
      if (old) {
        // During a turn keep the support on the same side of the screen.
        const before = old.x[foot]*old.dir*a.dir;
        const planted = old.y[foot] > -6.5 && ay > -6.5;
        const step = f.contestPick && (f.age ?? 0) < .08 ? (planted ? 4 : 8) : 16;
        ax = before+Math.max(-step,Math.min(step,ax-before));
      }
      if (f.contestPick) {
        // A change of action can redraw a fresh plant inside one pose tick.
        // Let the body travel over the lead shoe before the toe lifts.
        const dt = old ? s.live-old.live : 0;
        const braking = old && !flip && !trail && side*run > 3 && old.y[foot] > -6.5 &&
          f.age !== undefined && f.age > 0 && f.age < .04 && dt > 0 && dt < .025;
        if (braking) {
          const support = old.x[foot];
          ax = ay > -6.5 ? support-run*42*dt : support+Math.max(-1,Math.min(1,ax-support));
        }
        ax = side*Math.max(braking ? 3 : 5,side*ax);
      } else if (side*ax < 5 && trail) ay -= 7;
      const hx = side*5.4*a.twist, hy = a.hip+1;
      const pole = (old?.poles[foot] ?? 0)*(flip ? -1 : 1) || side;
      solve(leg,hx,hy,ax,ay,Math.min(21.4,Math.max(16,Math.hypot(ax-hx,ay-hy)*.53+1)),pole);
      leg[4] = mix(leg[4],trail ? .52*swing : .04,f.load);
    }
    this.directions.set(a,a.dir);
  }

  // The hand can move between drawings once possession is confirmed.
  hands(a: Pose, p: PlayerState) {
    const f = this.frame, pass = this.pass?.id === p.index ? this.pass : undefined;
    // Keep the intercepting palm on the descending ball until the other
    // hand meets it at the hip on an immediate behind-the-back dribble.
    const c = this.caught, s = this.state!;
    if (c && (c.priorSteals === undefined || p.steals > c.priorSteals) && this.ball && c.id === p.index && s.owner === p.index && s.phase === Phase.Carry &&
        s.live > c.live && s.live-c.live < .18 && ((p.actionSerial-c.serial)&65535) === 1 &&
        a.view === 'side' && c.dir === a.dir && this.cam.getCameraMode() === 'sideline' &&
        eligible(p) && (p.actionId === A.Crossover_L || p.actionId === A.Crossover_R) &&
        p.pose.startsWith('OB_Behind_') && p.actionSide*a.dir === -1 &&
        p.actionPhase < .24 && a.ballX !== undefined && a.ballY !== undefined) {
      const t = p.actionPhase, u = ease(t/.24), drop = ease(t/.21);
      const x = mix(c.x,a.ballX,drop), y = mix(c.y,a.ballY,drop);
      const release = ease((t-.17)/.07), angle = 2.25+1.9*u;
      const r = 11*this.ball.scale/a.scale;
      const front = a.front, rear = a.rear;
      front[0] = mix(c.front[0],front[0],u);
      if (c.priorSteals !== undefined) front[0] -= 4*(1-u);
      front[2] = mix(c.front[2],9,u);
      front[3] = mix(c.front[3],-42,u);
      front[1] = Math.min(mix(c.front[1],front[1],u),front[3]-10);
      rear[0] = mix(c.rear[0],rear[0],u);
      rear[1] = mix(c.rear[1],rear[1],u);
      rear[2] = mix(x+r*Math.cos(angle),rear[2],release);
      rear[3] = mix(y+r*Math.sin(angle),rear[3],release);
      a.ballX = x;
      a.ballY = y;
      bindGrip(this.cam,p,a,[x,y]);
      return true;
    }
    if ((!f || f.id !== p.index) && !pass) return false;
    const carry = f?.age !== undefined;
    if (!pass) {
      a.dir = this.directions.get(a) || a.dir;
      if (!carry && this.marked === a) return false;
      this.marked = a;
    }
    const b = this.ball!;
    let x = (b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish)), y = (b.y-a.y)/(a.scale*(1-a.squish));
    if (f?.contestPick) {
      // Receive on the far shoulder until the ball clears the torso.
      if (a.view === 'back' && Math.abs(x) < 22 && y < a.hip+6 && !a.postDepth) {
        a.postDepth = 'behind';
        this.farSide = a;
      }
      const sx = 8.6*a.twist*Math.cos(a.lean)+22*Math.sin(a.lean);
      const sy = a.hip-22*Math.cos(a.lean)+8.6*a.twist*Math.sin(a.lean);
      const reach = Math.hypot(x-sx,y-sy), limit = 34.7+11*b.scale/a.scale;
      if (reach > limit) {
        x = sx+(x-sx)*limit/reach;
        y = sy+(y-sy)*limit/reach;
      }
    }
    if (carry || (pass && pass.out === undefined)) {
      a.ballX = x;
      a.ballY = y;
      if (pass) a.grip = [x,y];
      bindGrip(this.cam,p,a,[x,y]);
    }
    if (pass && !this.original.has(a)) this.original.set(a,[a.front[2],a.front[3],a.rear[2],a.rear[3]]);
    const old = this.previous(p);
    const high = y < a.hip-24 && f?.kind === 'lane' && p.actionId === A.Contest;
    const lane=carry && f?.kind==='lane' && !pass ? receivingHand(p,s) : undefined;
    const facing=lane && bodyView(this.cam,p,a.dir,actorScale(p),22-a.hip);
    const sign=(a.view==='back'?1:-1)*a.dir;
    const w = f?.age !== undefined ? 1-ease((f.age-.055)/.077) : Math.max(high ? .55 : 0,f?.load ?? 0);
    for (const side of [-1,1]) {
      const i = side < 0 ? 0 : 1, arm = side < 0 ? a.front : a.rear;
      const sx = side*8.6*a.twist*Math.cos(a.lean)+22*Math.sin(a.lean);
      const sy = a.hip-22*Math.cos(a.lean)+side*8.6*a.twist*Math.sin(a.lean);
      let tx: number, ty: number;
      if (pass) {
        tx = x+side*7;
        ty = y-4;
        if (pass.out !== undefined) {
          const [rx,ry] = pass.release ??= [x,y];
          const ref = this.original.get(a)!, t = clamp((pass.out-.0167)/.042);
          tx = mix(rx+side*8,ref[i*2],t);
          ty = mix(ry,ref[i*2+1],t);
        }
      } else {
        const dx = x-sx, dy = y-sy, d = Math.max(1,Math.hypot(dx,dy));
        const inset = f?.contestPick ? 8 : 9;
        tx = mix(arm[2],side > 0 ? x-dx*inset/d : -26,w);
        ty = mix(arm[3],side > 0 ? y-dy*inset/d : a.hip+4,w);
        if (f?.kind==='lane' && p.pose==='Pass_Intercept' && side>0 && a.view==="front" &&
            (f.contestPick && (f.age??0)>.09 || (f.age??0)>=.155) && Math.abs(x-arm[2])>7) {
          tx = x - Math.max(-6, Math.min(6, x*.18));
          ty = y - 8;
        }
        // Meet the incoming edge nearest the previous wrist, then roll into the dribble.
        if (f?.contestPick && side > 0 && old && (f.age ?? 0) < .11) {
          const ox = old.x[i]*old.dir*a.dir-x, oy = old.y[i]-y;
          const k = inset/Math.max(.01,Math.hypot(ox,oy));
          if (Math.hypot(dx+ox*k,dy+oy*k) < 34.7) {
            tx = x+ox*k;
            ty = y+oy*k;
          }
        }
      }
      if (old && (pass || !carry || side < 0 || (w < .7 && !f?.contestPick))) {
        const px = old.x[i]*old.dir*a.dir, py = old.y[i];
        const t = clamp((pass ? 12.5 : 12)/Math.hypot(tx-px,ty-py));
        tx = mix(px,tx,t);
        ty = mix(py,ty,t);
      }
      const d = Math.hypot(tx-sx,ty-sy);
      const length = Math.min(17.45,Math.max(pass ? 12.5 : 12.7,d*.51+(pass ? 2.4 : 1.6)));
      const pole = pass ? side : old?.poles[i] || (side < 0 || f?.kind === 'strip' || f?.kind === 'lane' ? -1 : 1);
      solve(arm,sx,sy,tx,ty,length,pole);
      if (!pass) arm[5] = side > 0 ? .36 : -.3;
      if (facing && lane) {
        const open=ease(((f?.age ?? 0)-.01)/.057);
        const hand=pocketArm(facing,side*sign,lane,1,sx,sy,x,y,11*b.scale/a.scale);
        for (const k of [0,1,2,3] as const) arm[k]=mix(arm[k],hand[k],open);
        if (open>.5) {
          a.dribbleSide=lane*sign<0?-1:1;
          arm[4]='open';
          arm[5]=hand[5];
        }
      }
    }
    return true;
  }

  private previous(p: PlayerState) {
    const old = this.traces.get(p.index);
    return old?.hero === p.id && this.state!.live-old.live < .09 ? old : undefined;
  }

  remember(a: Pose, p: PlayerState) {
    const s = this.state!;
    if (this.ball === undefined) return;
    if (this.frame?.contestPick && s.owner === p.index && p.pose === 'Pass_Intercept' &&
        a.view === 'side' && this.cam.getCameraMode() === 'sideline' && a.ballX !== undefined &&
        a.ballY !== undefined && a.ballX > 24 && a.rear[2] > a.front[2]) {
      this.caught = { id:p.index, serial:p.actionSerial, live:s.live, dir:a.dir, x:a.ballX, y:a.ballY,
        front:[...a.front], rear:[...a.rear] };
    }
    // Sparse playback can jump from a reach straight to a wrap. Record
    // the approach only. Possession must be confirmed before using it.
    if (s.phase === Phase.Pass && p.pose === 'Pass_Intercept' && p.palm > 0 &&
        p.actionPartner === s.owner && a.view === 'side' && this.cam.getCameraMode() === 'sideline') {
      const x = (this.ball.x-a.x)*a.dir/a.scale;
      if (x > 24 && x < 72) this.caught = { priorSteals:p.steals, id:p.index, serial:p.actionSerial,
        live:s.live, dir:a.dir, x:Math.min(x,36,Math.max(26,a.rear[2]+18)), y:-48, front:[...a.front], rear:[...a.rear] };
    }
    let old = this.traces.get(p.index);
    if (!old) {
      old = { hero: p.id, live: s.live, dir: a.dir, poles: [], x: [], y: [] };
      this.traces.set(p.index,old);
    }
    old.live = s.live;
    old.dir = a.dir;
    old.hero = p.id;
    const cos = Math.cos(a.lean), sin = Math.sin(a.lean);
    for (let i=0; i<4; i++) {
      const side = i%2 ? 1 : -1;
      const limb = i === 0 ? a.front : i === 1 ? a.rear : i === 2 ? a.left : a.right;
      const hx = i < 2 ? side*8.6*a.twist*cos+22*sin : side*5.4*a.twist;
      const hy = i < 2 ? a.hip-22*cos+side*8.6*a.twist*sin : a.hip+1;
      old.x[i] = limb[2];
      old.y[i] = limb[3];
      old.poles[i] = Math.sign((limb[0]-hx)*(limb[3]-limb[1])-(limb[1]-hy)*(limb[2]-limb[0]));
    }
  }
}

const recovery = new WeakMap<CourtCamera, LooseBallRecovery>();
export function looseBallRecovery(cam: CourtCamera, s: MatchState) {
  let track = recovery.get(cam);
  if (!track) {
    track = new LooseBallRecovery(cam);
    recovery.set(cam,track);
  }
  track.begin(s);
  return track;
}
