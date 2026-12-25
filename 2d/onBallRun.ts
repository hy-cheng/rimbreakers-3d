import { ease } from './easing';
import type { Arm, Leg } from './body';
import { offBallRun } from './offBallRun';

// Same contact clock as offBallRun. The ball bounces on its own clock,
// so the player can hesitate over planted feet without marching in place.
export function onBallRun(phase: number, speed: number, lateral: number, depth: number,
  sprint: boolean | number, impulse: number, size: number, ballZ: number, crossAge: number, burst = 0, stiff = false,
  retreatSpeed?: number, dt = 0) {
  const gait = offBallRun(phase, speed, lateral, depth, sprint, impulse, size, burst, stiff);
  // Keep a base through a slow reversal before folding into a running step.
  const move = ease(speed / 2.45);
  const run = ease((speed - 1.25) / 3.5);
  const drive = Math.max(0, impulse), brake = Math.max(0, -impulse);
  const dip = 1 - ease((ballZ - .12) / .9);
  // Follow the fallback transfer in ballPoint. Load as the ball crosses
  // centre, then let the hips rise on the receiving side.
  const cross = ease(crossAge / .10);
  const hand = Math.cos(crossAge * 13);
  const plant = cross * (1 - hand * hand);
  const low = (1 - run) * (1 - .65 * brake);
  // Retreat hips first while keeping the chest over the ball. Project the
  // forward pitch onto the camera plane, independent of the running direction.
  const retreat = ease(((retreatSpeed ?? 0) - 1) / 2.2) * (1 - cross);
  // When sliding across a defender, keep the feet on separate tracks.
  // Only ordinary live carries supply velocity relative to the chest.
  const shuffle = retreatSpeed === undefined ? 0 : ease((speed - 1.65) / 1.5)
    * ease((Math.abs(lateral) - .45) / .4)
    * ease((.9 - Math.abs(retreatSpeed) / Math.max(.35, speed)) / .4);
  const hip = -40.4 + move * (gait.hip + 40.4) + 1.35 * dip * low + 3.2 * retreat
    + 3.7 * plant + 1.6 * cross + .9 * drive - 1.4 * brake;
  const runningLean = gait.lean * move + (.17 - .09 * move + .084 * dip) * low
    + .065 * run + .12 * drive * (1 - burst) - .07 * brake
    + cross * (.26 * hand - .125 * low);
  const lean = runningLean + (.23 * Math.abs(lateral) + .025 * Math.cos(phase) - runningLean) * retreat;
  const twist = .90 + move * (gait.twist - .9) - .055 * dip * low + .07 * plant;
  const tilt = -.53 * lean - .025 * dip + burst * (.18 * lean + .31 * lateral);

  function leg(side: number, step: Leg): Leg {
    // The trailing foot pushes and recovers close to the floor. Keep the
    // ground phase unchanged even when dribbling faster than the stride.
    const root = side * 5.4 * twist;
    // Stay near shoulder width while probing. A deliberate change of hand
    // or a hard stop still needs a wider outside plant.
    const spread = (1 - move) * (6 + 3 * brake) + (1 - run) * 1.5 + cross * (6 - run * 4);
    const stride = (step[2] - side * 5.4 * gait.twist) * move + side * spread;
    // Let the lead foot take the weight until toe-off. Open the stance
    // again in the air so the next shoe can land under its own hip.
    const airborne = ease((-5 - step[3]) / 10);
    const travel = Math.max(-1, Math.min(17, 14 + side * stride));
    const track = travel + airborne * (8 - .86 * travel);
    const dx = stride + shuffle * (side * track - stride);
    // Delay lead toe contact on short steps. Preserve support on sparse draws.
    const clearance = side * lateral > 0 ? ease((travel - 14) / 3) * shuffle
      * (1 - airborne) * (1 - ease((dt - .034) / .014)) : 0;
    const lift = 2.4 * clearance + (-5 - step[3]) * move * (.55 + .28 * run + .08 * burst) * (1 - .38 * plant);
    const ankleY = -5 - lift;
    const dy = ankleY - hip - 1;
    const span = Math.hypot(dx, dy);
    const bend = Math.sqrt(Math.max(0, 484 - span * span / 4)) / span;
    // Open both knees towards the toes in a stationary face-up stance,
    // and fold forward in profile. In depth the bend is foreshortened.
    const profile = Math.abs(lateral) * move * (1 - .45 * cross) * (1 - .8 * shuffle);
    const outward = .40 * (1 - move) + .14 * depth * move + .30 * cross + .32 * shuffle;
    // On recovery the shin tracks slightly in depth as the foot passes
    // under the body. Avoid driving the knee up to the waistband.
    const k = bend * (profile + side * outward) * (1 - .22 * ease(lift / 8) * ease(dx / 10));
    return [root + dx * .5 + dy * k, hip + 1 + dy * .5 - dx * k,
      root + dx, ankleY, step[4] * move * (.72 + .28 * run)];
  }

  const sin = Math.sin(lean), cos = Math.cos(lean);
  const span = 8.6 * twist;
  const sx = 22 * sin - span * cos, sy = hip - 22 * cos - span * sin;
  // The off arm guards the pocket while probing. Swing it opposite the
  // near knee during acceleration, keeping the hand below the face.
  // A hard stop can zero velocity in one tick. Keep the elbow flexed
  // through the stop and let the arm settle as the braking impulse fades.
  // Fade the signed pump before a slow reversal can flip its direction.
  const swing = ease(speed / 3.5);
  const pump = -Math.cos(phase + .12) * lateral * swing * (stiff ? .48 : 1);
  const brace = brake * (1 - swing);
  const upper = -.53 + .10 * swing + (.24 + .35 * run + .24 * burst) * pump - .16 * plant + .08 * brace;
  const fore = .71 + .34 * swing + (.37 + .32 * run) * pump + .23 * drive
    - .18 * dip * low - .28 * cross + .21 * brace;
  const ex = sx + 17 * Math.sin(upper), ey = sy + 17 * Math.cos(upper);
  const front: Arm = [ex, ey, ex + 17 * Math.sin(fore), ey + 17 * Math.cos(fore), 'open', -fore];
  // Seed the pose blend only. reachBall/handleArms owns the live socket.
  const rear: Arm = [22 * sin + span * cos, hip - 6, 26, hip + 4 - 10 * (1 - dip), 'flick', .4];
  return { travel:gait.travel, hip, lean, twist, tilt, left: leg(-1, gait.left), right: leg(1, gait.right), front, rear };
}
