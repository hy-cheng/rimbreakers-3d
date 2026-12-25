import type { Leg } from './body';

const pi = Math.PI;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
  const f = clamp(x);
  return f*f*(3-2*f);
}

// 35_17 right 79 to left 124 covers 1.21 m. 127_08 left 84 to
// right 124 covers 1.67 m. A taller leg earns distance at the same
// speed. Pace limits court speed in the simulation, never foot size.
function strideLength(speed: number, size: number) {
  const reach = .18 + .82 * Math.max(.72, size / 1.0675);
  const length = (.49 + .223*speed - .003*speed*speed + .055*smooth((speed - 2.8)/1.5)) * reach;
  return Math.max(.42, length, speed/4.15);
}
export function runRate(speed: number, _stiff = false, size = 1) {
  return pi * speed/strideLength(speed,size);
}

type Footfall = {
  x: number; reach: number; lift: number; error: number; along: number; release: number;
};
type Pressure = {
  time: number; hip: number; screen: number; direction: number;
  start: number; left?: Footfall; right?: Footfall;
};
export type StrideClock = {
  strideX?: number; strideY?: number; strideDistance?: number; pressure?: Pressure;
};
export type GroundRun = { clock: StrideClock; time: number; dir: number };

// Normalize displacement by the expected travel in this interval. A
// pinned runner keeps the same load. A passive shove or a correction
// of the root alone cannot create an alternating step or arm swing.
export function strideInterval(m: StrideClock,
    x: number, y: number, vx: number, vy: number, pace: number, dt: number) {
  const dx = x - (m.strideX ?? x), dy = y - (m.strideY ?? y);
  m.strideX = x;
  m.strideY = y;
  const speed = Math.hypot(vx, vy);
  m.strideDistance = 0;
  if (dt <= 0 || speed < .001 || pace < .001) return 0;
  const along = (dx*vx + dy*vy)/speed;
  // A glancing screen retains the tangential part of the actual step.
  const distance = Math.hypot(dx,dy);
  const travelled = distance * smooth(along / Math.max(.0001, .45 * distance));
  m.strideDistance = Math.min(dt * Math.min(1.25*pace, speed + .05*pace), travelled);
  return m.strideDistance / pace;
}

export function runSupport(speed: number, size: number, _stiff: boolean, burst: number) {
  const run = smooth((speed - 1.3)/3.8);
  const step = 42 * strideLength(speed,size) / size;
  const press = 1 - .44*smooth((speed-.62)/2.55) - .10*run;
  const support = Math.min(press, (28.5 + 1.5*burst) / Math.max(1, step));
  return { step, support };
}

function bridge(t:number, from:number, to:number, up:number, down:number) {
  return from + t * (up + t * (3*(to-from) - 2*up - down + t * (2*(from-to) + up + down)));
}

// At release the shoe is still moving backward against the body. The toe
// then folds, passes beneath the knee and reaches out before coming back
// to meet the court at its own speed. Tangents join both sides of stance.
function runArc(t:number, step:number, support:number, lead:number, run:number, burst:number) {
  const ground = step * support, sweep = step * (2-support);
  const back = lead - ground;
  const trail = back - Math.min(sweep*.095, 4.4 + 3.7*run + 1.2*burst);
  const reach = lead + Math.min(sweep*.078, 3.5 + 4*run);
  const through = .64, pace = (reach-trail)*2.5;
  if (t < .19) return bridge(t/.19, back, trail, -.19*sweep, 0);
  if (t < through) return bridge((t-.19)/.45, trail, 0, 0, .45*pace);
  if (t < .86) return bridge((t-through)/.22, 0, reach, .22*pace, 0);
  // Reserve the last part of the swing for a rolling arrival. The shoe
  // already matches the ground as the last centimetres of lift come off.
  const catchAt = Math.min(.052, .58 * (reach-lead)/Math.max(.001,sweep));
  const settle = .14 - catchAt;
  if (1-t <= catchAt) return lead + sweep*(1-t);
  return bridge((t-.86)/settle, reach, lead + sweep*catchAt, 0, -settle*sweep);
}

// Phase zero is the left foot striking, with the right shoulder forward.
// Solve the knee in the plane of travel before shortening into camera depth.
export function offBallRun(phase: number, speed: number, lateral: number, depth: number,
  sprint: boolean | number, impulse: number, size = 1, burst = 0, stiff = false, cut = 0, motion?: GroundRun) {
  const beat = phase / pi;
  const run = smooth((speed - 1.3) / 3.8);
  const drive = Math.max(0, impulse), brake = Math.max(0, -impulse);
  const { step, support } = runSupport(speed, size, stiff, burst);
  const ground = support * step;
  const lead = ground * (.41 + .09 * brake - .065 * drive);
  const load = Math.cos(2*pi*(beat - support*.43));
  // 139_10 F519–605 and 104_56 F68–99. Sink through the push.
  // A braking leg reaches farther forward before the pitch comes off.
  const pump = Math.cos(phase - .12);
  const sink = 1.65 * drive * smooth((2.1-speed)/1.3);
  const cruiseHip = -42.2 + (.96 + .62*run)*load + 2.65*drive + 3*brake + sink;
  let hip = cruiseHip + burst * (-39.4 + 2.1 * load + 3.1 * drive + depth * 1.6 - cruiseHip);
  const cruise = lateral * (.10 + .14 * run + Number(sprint) * .055 * (1 - burst) + .21 * drive
    - .28 * brake + .034 * load) + depth * .075 * pump;
  const pitch = .53 + .15 * drive - .17 * brake + .046 * load;
  const lean = cruise + burst * (lateral * pitch + depth * .09 * pump - cruise);
  const twist = .96 - .24 * Math.abs(lateral) + .085 * pump * lateral;
  const tilt = -.43 * lean - .025 * load + burst * lateral * (.21 + .08 * drive);

  const travel: [number, number] = [0, 0];
  // Keep pressure through a changing step length. A plant follows actual
  // progress, even as the next landing moves forward under acceleration.
  const saved = motion?.clock.pressure;
  const last = motion && saved && motion.time >= saved.time && motion.time - saved.time <= .06 &&
    saved.direction === motion.dir && Math.abs(saved.screen-lateral) < .55 ? saved : undefined;
  const delta = 42 * (motion?.clock.strideDistance ?? 0) / size;
  const start = !last ? (speed < .6 ? beat : -Infinity) : last.start;
  if (last && motion) {
    // Absorb the last long load by sitting over the planted leg. Carry
    // the dip out through release so that a shortened step cannot make
    // the pelvis pop up as the original heel leaves the court.
    const relax = last.hip - 48*(motion.time - last.time);
    hip = Math.max(hip, relax);
    for (const side of [-1,1]) {
      const foot = side < 0 ? last.left : last.right;
      if (foot && foot.lift < 1 && speed < 2.1) {
        const dx = foot.x - delta*lateral - side*5.4*twist;
        const span = Math.sqrt(Math.max(26*26, 42.6**2 - dx**2));
        hip = Math.max(hip,-6-foot.lift-span);
      }
    }
  }
  const next: Pressure | undefined = motion && { time:motion.time, hip, screen:lateral, direction:motion.dir, start };
  function leg(side: number): Leg {
    const offset = beat + (side > 0 ? 1 : 0);
    const time = offset - 2 * Math.floor(offset / 2);
    let forward = lead - step * time;
    let lift = 0, angle = 0;
    if (time > support) {
      const t = (time - support) / (2 - support);
      forward = runArc(t, step, support, lead, run, burst);
      // The toe leaves the floor before the heel peaks by the shorts.
      // It descends through the pass instead of dangling at full height.
      const gather = smooth((speed-.15)/1.7);
      const peak = (4 + 4.8*gather + 6.4*run) * (1 - .1*brake) + burst*2.2;
      const fold = t < .34 ? Math.sin(pi*.5*t/.34) : 1-smooth((t-.34)/.66);
      const arrive = smooth((t-.65)/.21) * Math.min(1, (1-t)/.14);
      const walk = .56*smooth((speed-.04)/.44);
      lift = Math.min(1, Math.max(walk,2*gather)) * (peak * fold + 2.45*arrive);
      const toe = Math.sin(.5*pi*clamp(t/.31))*(1-smooth((t-.43)/.35));
      angle = Math.min(1, 2*gather) * lateral * (.73 + .24*run + burst*.1) * (toe - .09*arrive);
    }
    const root = side * 5.4 * twist;
    const y = hip + 1;
    // A waist seen in profile still has width on the drawing, but each
    // planted shoe follows the same court lane from one step to the next.
    const lane = root * smooth((Math.abs(lateral)-.4)/.58) * smooth((speed-.7)/1.7);
    const raw = Math.max(-1, Math.min(1,lateral)) * forward - lane;
    let dx = raw;
    if (next) {
      const key = side < 0 ? 'left' : 'right';
      const prior = last?.[key];
      // On the first departure the free shoe starts beside the planted
      // shoe, without first sweeping back through the bearing shin.
      const initial = Number.isFinite(start) ? start + (side>0 ? 1 : 0) : 0;
      const distance = Math.min(1, 2 - (initial - 2*Math.floor(initial/2)));
      const first = smooth((beat-start)/Math.max(.15,.72*distance));
      if (first < 1) {
        const release = smooth((time-support)/.4);
        const go = first + (1-first)*release*smooth(beat-start);
        dx *= go;
        forward *= go;
      }
      // The final free foot settles near its hip before the direction
      // vector loses length. Keep a distinct heel until it touches down.
      if (brake > 0 && speed < 1.85 && time > support) {
        const arrest = smooth((1.85-speed)/1.56);
        const catchUp = smooth((time-support)/.25) * smooth((2-time)/.46);
        const finish = arrest * catchUp;
        dx += (side*2.75-dx)*finish;
        forward *= 1-finish;
        angle *= 1-finish;
        lift = Math.max(lift*(1-finish), 4.2*Math.sin(pi*arrest)*catchUp);
      }
      // If braking leaves two loaded pads, none of the residual
      // half-step can create another kick. The standing pivot owns
      // the eventual adjustment of stance after the run is over.
      if (prior && brake > .035 && speed < .82 && prior.lift < .32) {
        lift = 0;
        angle = 0;
      }
      let error=0, along=0, release=0;
      if (last && prior) {
        let weight=1;
        const peeling = drive > .06 && prior.lift < .32 && lift <= 1;
        const arriving = speed < .85 && brake > 0 && lift < prior.lift && prior.lift < 1.4;
        if (Math.max(prior.lift,lift) < .32 || peeling || arriving) {
          const alongX = .5*(lateral + last.screen);
          error = prior.x - delta*alongX - root - dx;
          along = prior.reach - delta - forward;
        } else {
          // The outgoing foot sheds its old planting offset over time.
          // A change in heel velocity at the apex cannot toggle the hold.
          release = prior.release + next.time - last.time;
          error = prior.error;
          along = prior.along;
          weight = 1 - smooth(release/(.16 + .24*smooth((1.15-speed)/.78)*(1-smooth(brake/.16))));
          // At low speed the last gathering step can be shorter than a
          // normal swing. Clear its toes while the body crosses the pad.
          if (release < .16 && time < 1.5 && brake > 0 && speed < 2.4) {
            const peel = smooth((Math.abs(error)-1)/6)*smooth(brake/.22);
            lift = Math.max(lift, 3.8 * peel * Math.sin(pi*release/.16));
          }
        }
        dx += error*weight;
        forward += along*weight;
        if (release > 0 && speed < 1.25 && time < 1.5 && brake > 0) {
          // If the long trailing shoe is catching up to a short stop,
          // end behind the weight. Crossing under the lead shin would
          // require another step after the root has already stopped.
          const closing = smooth((Math.abs(error)-6)/5) * smooth((1.25-speed)/.55) * smooth(brake/.24);
          const sign = Math.sign(error);
          const gap = sign*(root+dx)-6;
          const adjust = closing * sign * .5 * (Math.sqrt(gap*gap+8)-gap);
          dx += adjust;
          forward += adjust*lateral;
        }
      }
      next[key] = { x:root+dx, reach:forward, lift, error, along, release };
    }
    travel[side < 0 ? 0 : 1] = forward;
    const along = forward + (dx - lateral*forward)*lateral;
    const dy = -5 - lift - y;
    // Retain the full sagittal bend in profile. Towards the lens the knee
    // travels in depth, with a small visible shift to the outside.
    const span = Math.hypot(along, dy);
    const bend = Math.sqrt(Math.max(0, 22*22 - span*span*.25))/span;
    // A runner can backpedal while watching the ball. Keep the bend
    // towards the toes even when the trailing ankle changes direction.
    const heading = smooth((speed-.04)/1.4);
    const profile = Math.abs(lateral)*heading;
    // Turn the bend toward travel without shifting the planted ankle.
    const turn = (lateral*heading - profile) * cut;
    const knee = root + dx*.5 + (profile + turn) * dy*bend + side * depth * heading * 1.6;
    const kneeY = y + dy*.5 - along*bend*(lateral*heading - turn + (1-profile)*.55);
    const clearance = Math.min(1, 2 * cut) * Math.max(0, 11.5 - .04 * (knee - root - dx) ** 2);
    const height = cut > 0 ? Math.min(kneeY, -5 - lift - clearance) : kneeY;
    return [knee, height, root + dx, -5 - lift, angle];
  }
  const left = leg(-1), right = leg(1);
  if (motion) motion.clock.pressure = next;
  return {hip, lean, twist, tilt, left, right, travel};
}
// When approaching the lens, the raised rear shoe projects towards the
// hem. Share that foreshortening across the thigh and folded shin. Keep
// the moving heel below the knee, without swinging either joint sideways.
export function incomingStride(leg: Leg, hip: number, floor: number, toward: number) {
  const lift = -5 - leg[3];
  if (lift <= 1 || floor >= 0 || toward <= .5) return;
  const weight = smooth((toward-.5)/.35) * smooth((lift-1)/5) * smooth(-floor/6);
  const height = leg[3] + floor - hip - 1;
  leg[3] += weight * Math.min(.45*lift, Math.max(0, 14-height));
  const ankle = leg[3]+floor;
  const folded = hip+1 + .48*(ankle-hip-1);
  leg[1] += weight * (Math.min(ankle-5.3,folded) - leg[1]);
}
