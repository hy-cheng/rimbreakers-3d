import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose, Motion } from '../cartoonRig';
import { ballPoint, bindGrip } from './ball';
import type { Arm, Leg, Point } from './body';
import { blendArm } from './poseBlend';
import { elbow } from './dunks/mechanics.mjs';
import { ease } from './dunks/playback';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (t: number, a: number, b: number) => ease((t - a) / Math.max(.001, b - a));
const signed = (x: number) => Math.max(-1, Math.min(1, x));

export function noFlyZone(cam: CourtCamera, s: MatchState, p: PlayerState,
  a: Pose, joint: (pose: Pose, x: number, y: number) => Point,
  balance: (limb: Arm | Leg, x: number, y: number, wx: number, wy: number, limit: number) => void): Pose | undefined {
  const stop = s.stop;
  if (!stop || (p.index !== stop.actor && p.index !== stop.receiver) || p.down || p.stun) return;
  const { age, hit, duration, kind, release, receive } = stop;
  const receiver = p.index !== stop.actor;
  const relay = stop.receiver >= 0 && stop.receiver !== stop.actor && receive > release;
  if (receiver && (!relay || age < release - .12)) return;
  const high = !receiver && (kind === 'block' || kind === 'catch');
  const block = !receiver && kind === 'block';
  const dive = !receiver && kind === 'dive';
  const rip = !receiver && kind === 'rip';
  const dt = age - (receiver ? receive : hit);
  const enter = receiver ? ramp(age, release - .12, receive - .055) : ramp(age, 0, Math.min(.095, hit*.4));
  const weight = enter * (1 - ramp(age, duration - .135, duration));
  const reach = ramp(dt, receiver ? -.17 : -.20, 0);
  const load = ramp(age, 0, hit*.38) * (1-ramp(age, hit*.38, hit*.85));
  const land = ramp(dt, .14, .26) * (1-ramp(dt, .26, .405));
  const burst = ramp(age, hit*.17, hit*.87) * (1-ramp(dt, .012, .25));
  const send = !receiver && relay ? ramp(age, release-.145, release) : 0;
  const follow = send * (1-ramp(age, release+.045, release+.195));
  const floor = cam.project(p.x,p.y);
  const target = cam.project(stop.contactX,stop.contactY,stop.contactZ);
  const origin = cam.project(stop.fromX,stop.fromY,stop.fromZ);
  const sx = a.dir*a.scale*(1+.6*a.squish), sy = a.scale*(1-a.squish);
  const run = signed((target.x-origin.x)/sx/48);
  // Local +x is mirrored for a left-facing sprite. A front-facing
  // character's anatomical right shoulder is on the viewer's left.
  const lead = stop.side*a.dir*(a.view === 'back' ? 1 : -1) < 0 ? -1 : 1;
  const ball = ballPoint(cam,s);
  const bx = (ball.x-a.x)/sx;
  const across = signed((target.x-floor.x)/sx/19);
  const toward = receiver ? signed(bx/19) : mix(run,across,reach);

  // Lift against the projected ball height. The opposite knee drives
  // forward while the takeoff foot hangs behind the hips.
  const spring = high ? ramp(age, hit*.38, hit) * (1-ramp(dt,.018,.275)) : 0;
  const height = Math.max(6, Math.min(42,(a.y-target.y)/sy-(99-9*Math.abs(across))));
  const draw:Pose = { ...a, shutter:undefined, density:0, transfer:true, outletArms:true,
    action: high ? 'block' : receiver ? 'catch' : send > .5 ? 'pass' : 'swipe',
    grip:undefined, ballHand:undefined, ballX:undefined, ballY:undefined,
    guardRoll:undefined, spine:undefined };
  draw.y -= (height*spring + (dive ? 5.5*burst : 0))*sy;
  const by = (ball.y-draw.y)/sy;
  const tilt = receiver ? .17*toward*(1-ramp(dt,0,.12)) :
    high ? .32*load*run + spring*(.11*toward-.13*lead*(1-Math.abs(toward))) + .19*land*toward :
    (dive ? .92*run : .51*toward)*burst + .18*load*run;
  draw.lean = mix(a.lean, tilt + .25*follow*signed(bx/24), weight);
  draw.hip = mix(a.hip, receiver ? -37+3*ramp(dt,0,.08) :
    high ? -39+10*load-2*spring+9*land : -37+6*load+(rip ? 8 : 5)*burst, weight);

  for (const side of [-1,1]) {
    const key = side < 0 ? 'left' : 'right';
    const leg:Leg = [...a[key]];
    const hip = side*5.4*draw.twist;
    const stride = high ? spring : burst;
    const drive = side === -lead;
    const forward = signed(run*.75+toward*.4);
    const lateral = side*(1-Math.abs(forward)*.75);
    let ankleX = hip + lateral*(9 + 7*stride) + forward*(drive ? 1 : -1)*
      (high ? 9+stride*(drive ? 1 : 7) : 11+stride*(dive ? 16 : 9));
    if (dive) ankleX = mix(ankleX, hip + 9*lateral - forward*(drive ? 7 : 33),burst);
    const ankleY = -5 - (high ? spring*(drive ? 17 : 2) : dive ? burst*(drive ? 5 : 20) : 0);
    let kneeX = hip + lateral*(7+5*stride) + forward*(drive ? 12+7*stride : -4-5*stride);
    if (dive) kneeX = mix(kneeX, hip + lateral*8 + forward*(drive ? 8 : -14),burst);
    const kneeY = draw.hip+16 - (high && drive ? 13*spring : 0);
    const pose:Leg = [kneeX,kneeY,ankleX,ankleY,(drive ? .09 : .5)*stride];
    const k = receiver ? weight*.32 : weight;
    for (const j of [0,1,2,3,4] as const) leg[j]=mix(leg[j],pose[j],k);
    const dx=leg[2]-hip, dy=leg[3]-draw.hip-1;
    const reachLeg=Math.max(1,Math.hypot(dx,dy)/43);
    leg[2]=hip+dx/reachLeg;
    leg[3]=draw.hip+1+dy/reachLeg;
    balance(leg,hip,draw.hip+1,leg[2],leg[3],22);
    draw[key]=leg;
  }

  const radius = 11*ball.scale/a.scale;
  const swipe = block || rip || dive;
  const grip = receiver || !relay || age < release;
  const close = ramp(dt, block ? .055 : .008, block ? .20 : .116);
  for (const side of [-1,1]) {
    const key = side < 0 ? 'front' : 'rear';
    const shoulder = joint(draw,side*8.6,-22);
    const first = side === lead;
    const guide = swipe && !first;
    const anchor = guide ? close : reach;
    const baseX = guide ? -20*run + 12*side : 10*side + 10*toward;
    const baseY = guide ? -47 + 8*burst : high ? -69 + 20*load : -52 + 10*load;
    const spread = swipe && first ? mix(.32,.82,close) : .82;
    let wx = mix(baseX,bx+side*radius*spread,anchor);
    let wy = mix(baseY,by+radius*(block && first ? .79 : .42),anchor);
    if (!grip) {
      const flight = ramp(age,release,release+.07);
      wx = mix(wx,35*signed(bx/20)+side*5,flight);
      wy = mix(wy,-58+side*4,flight);
    }
    const pole = Math.atan2(high ? .65 : 1,side*(high ? 1.3 : .9));
    const [ex,ey,tx,ty] = elbow(shoulder,wx,wy,side,pole);
    const arm:Arm = [ex,ey,tx,ty,'open',Math.atan2(ty-ey,tx-ex)+Math.PI/2];
    const k = grip ? enter : weight*(1-ramp(age,release+.055,release+.20));
    blendArm(a[key],arm,k);
    balance(arm,...shoulder,arm[2],arm[3],18);
    draw[key] = arm;
  }
  if (grip && dt>=0) {
    draw.ballX=bx; draw.ballY=by;
    if (a.view === 'back' && Math.abs(bx)<21 && by > -83) draw.postDepth='behind';
    if (age >= duration-.08 && p.index===s.owner) {
      swatEnds.set(cam, {
        mode:cam.getCameraMode(),slot:p.index,id:p.id,serial:p.actionSerial,
        at:s.live+Math.max(0,duration-age),last:s.live,x:bx,y:by,
        dir:draw.dir,front:draw.front,rear:draw.rear,
      });
    }
  }
  return draw;
}
const swatEnds = new WeakMap<CourtCamera, { mode: string; serial: number; id: string; slot: number; at: number; last: number; x: number; y: number; front: Arm; rear: Arm; dir: number; interval?: number; repeat?: Motion }>();

// Possession can begin with the last contest tick. The next drawing may
// also start a fresh dribble serial when the player picks a direction.
function firstControl(p: PlayerState, serial: number) {
  const step = (p.actionSerial - serial) & 65535;
  return (p.actionId === EWebAction.Dribble && (step === 1 || step === 2)) ||
    (step === 1 && p.actionId === EWebAction.Contest);
}

export function repeatedSwatExit(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const h = swatEnds.get(cam), a = h?.repeat?.pose;
  if (!h || !a || h.last !== s.live || h.slot !== p.index || p.index !== s.owner || p.id !== h.id ||
    h.mode !== cam.getCameraMode() || s.phase !== PlayPhase.Carry || !firstControl(p,h.serial) ||
    p.stun || p.down || p.air || p.crossAge || p.hold ||
    s.ultimate || s.oop || s.paused || s.freeze || s.ballZ < .85) return;
  bindGrip(cam, p, a, [a.ballX!, a.ballY!]);
  return h.repeat;
}
export function swatExit(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: (a: Pose, x: number, y: number) => Point, balance: (l: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void): Motion | undefined {
  if (p.index !== s.owner) return;
  const a = m.pose, h = swatEnds.get(cam);
  if (!h) return;
  // The stop can end partway through the last simulation tick.
  const age = Math.max(0, s.live - h.at);
  if (!a || p.index !== h.slot || p.id !== h.id || h.mode !== cam.getCameraMode() || s.live < h.last || s.live - h.last > .072 ||
    age >= .144 || !firstControl(p,h.serial) ||
    p.stun || p.down || p.air || p.z > .04 || s.phase !== PlayPhase.Carry || s.ultimate || s.oop || s.paused || s.freeze ||
    p.crossAge || p.hold || s.ballZ < .85) {
    if (p.actionId !== EWebAction.UltimateExec || p.index !== h.slot || p.id !== h.id || s.live < h.last || h.mode !== cam.getCameraMode()) swatEnds.delete(cam);
    return;
  }
  if (h.repeat?.pose && s.live === h.last) {
    bindGrip(cam, p, h.repeat.pose, [h.repeat.pose.ballX!, h.repeat.pose.ballY!]);
    return h.repeat;
  }
  // Sample the middle of a held drawing at low rates. Keep the initial
  // interval throughout the transfer so a rate change cannot reverse it.
  const interval = h.interval ??= s.live - h.last;
  const sparse = interval > .04;
  h.last = s.live;
  const b = ballPoint(cam, s), sx = a.scale * a.dir * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  const bx = (b.x - a.x) / sx, by = (b.y - a.y) / sy;
  // The first dribble can report a centred ball for one tick. Use the
  // signed hand to carry the transfer through the rear view.
  const pending = Math.abs(bx) < 8 && a.view === "back" && p.actionSide * a.dir < 0;
  const across = bx < -15 || pending;
  const u = across && sparse ? Math.min(1, (age + .5 * interval) / .20)
    : across ? Math.min(1, age / .116) : ramp(age, 0, .084);
  if (u >= 1 || Math.abs(sx) < .01 || sy < .01) {
    swatEnds.delete(cam);
    return;
  }
  // When 2K reverses, transform the last catch to the new local frame
  // before releasing it. Mirror the shoulder order at the same time.
  const mirror = h.dir * a.dir;
  const start = h.x * mirror;
  const x = mix(start, pending ? -Math.abs(start) : bx, u), y = mix(h.y, by, ramp(age, 0, .096));
  const result: Pose = { ...a, front: [...a.front], rear: [...a.rear], ballX: x, ballY: y, grip: [x, y], transfer: true, outletArms: true };
  if (a.view === "back" && Math.abs(x) < 27) result.postDepth = "behind";
  for (const sign of [-1, 1]) {
    const arm = sign < 0 ? result.front : result.rear;
    const prior = sign * mirror < 0 ? h.front : h.rear;
    for (const i of [0, 1, 2, 3, 5] as const) arm[i] = mix(prior[i]*(i===1 || i===3 ? 1 : mirror), arm[i], u);
    const k = across ? (sign > 0 ? 1 - ramp(u, .48, .91) : ramp(u, .08, .49)) : sign > 0 ? 1 : 0;
    const w = k * (1 - ramp(u, .77, 1));
    const [rx, ry] = joint(result, sign * 8.6, -22);
    arm[2] = mix(arm[2], x + sign * mix(-5, 6, Math.sin(Math.PI * u) * (across ? 1 : 0)), w);
    arm[3] = mix(arm[3], y - 6, w);
    const l = Math.max(1, Math.hypot(arm[2] - rx, arm[3] - ry) / 35);
    arm[2] = rx + (arm[2] - rx) / l;
    arm[3] = ry + (arm[3] - ry) / l;
    if (across) arm[1] += 9 * Math.sin(Math.PI * u) * w;
    if (across && sign > 0) arm[0] -= 5 * Math.sin(Math.PI * Math.min(1, u / .44));
    balance(arm, rx, ry, arm[2], arm[3], 18);
  }
  bindGrip(cam, p, result, [x, y]);
  return h.repeat = { ...m, pose: result, wristMoved: true };
}

