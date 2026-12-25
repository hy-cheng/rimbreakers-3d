import type { MatchState, PlayerState } from '../../../../src/sim/types';
import { Joint, ankleY, clamp, hipY, kneeY, legJoint, mix, smooth, v, wrap } from '../../../../src/render/toon/mesh';
import { along, place, reach, torso, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import type { Body } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';
import type { doubleSpinCue } from './doubleSpin';

type Cue = NonNullable<ReturnType<typeof doubleSpinCue>>;
const rad = Math.PI / 180, padZ = 7.35;

// Scalar Hermite curves come to rest at each change of direction.
function curve(keys: number[][]) {
  const slope = (i: number) => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
  const tangents = keys.map((_, i) => {
    if (!i || i === keys.length - 1) return 0;
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  return (frame: number) => {
    let i = 0;
    while (i < keys.length - 2 && frame > keys[i + 1][0]) ++i;
    const h = keys[i + 1][0] - keys[i][0], u = clamp((frame - keys[i][0]) / h);
    return mix(keys[i][1], keys[i + 1][1], smooth(u)) +
      h * u * (1 - u) * ((1 - u) * tangents[i] - u * tangents[i + 1]);
  };
}

// UL_Luana_v1, normal frames 0..78. Let the incoming catch and the free
// bounce finish. The belt follows the lead shoulder, checks, then reverses.
const turn = curve([[9.5,0],[12,-18],[15,-61],[17,-92],[22,-128],[26,-157],[28,-163],
  [30,-159],[33,-148],[38,-114],[42,-78],[45,-41],[48,1],[51,16],[54,18],[62,0],[68,-5],[76,0]]);
const height = curve([[9.5,50.6],[13,42],[17,44],[20,45],[28,39.6],[32,39],[37,40],
  [45,36.3],[48,38.4],[51,44.4],[54,51],[57,53],[62,53.4],[67,52.7],[71,50],[73,47],[75.3,43]]);
const shift = curve([[9.5,0],[13,-2],[17,-10],[24,0],[35,0],[42,3],[46,9],[49,1],[54,0]]);
const glance = curve([[9.5,0],[15,-18],[23,-17],[28,1],[33,16],[41,22],[46,14],
  [50,-6],[54,-17],[62,0],[68,5],[76,0]]);
const pitchLook = curve([[9.5,2],[14,7],[22,3],[28,0],[36,4],[45,7],[51,-5],[57,-14],
  [63,-14],[68,-15],[73,-13],[78,-9]]);

// Longitudinal spacing of the native foot plants, in metres. The shooter
// can retreat a fraction of the full distance to stay inside the arc.
const retreat = curve([[8,-.0025],[9,.0179],[10,.0618],[12,.2313],[14,.511],[15,.675],
  [17,.9787],[18,1.0848],[19,1.1562],[20,1.1895],[22,1.2094],[24,1.2371],
  [26,1.2522],[31,1.2469],[34,1.2543],[37,1.2861],[38,1.3131],[39,1.3657],
  [40,1.4497],[41,1.5683],[44,1.9053],[46,2.1559],[47,2.2575],[48,2.319],
  [49,2.3782],[50,2.45925],[51,2.5333],[52,2.5812],[53,2.61954],[54,2.6479],[56,2.8516],[59,3.1947]]);

// Reconstruct the scale from the actual court position, never p.vx/vy
// (zero during this ultimate). Facing remains the original shot axis.
function stride(s: MatchState, p: PlayerState, f: number, mirror: number) {
  const dx = (p.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset) - p.x;
  const range = dx * p.faceX - p.y * p.faceY;
  const across = -mirror * (dx * p.faceY + p.y * p.faceX);
  const deep = retreat(f), left = 3.602426 - deep, wide = .856571;
  const radius = s.threeRadius - .5, square = left * left + wide ** 2;
  let fit = clamp((Math.sqrt(Math.max(0, square * radius ** 2 - (wide * range) ** 2)) -
    left * range) / square);
  // The 3v3 FIBA corner is 6.60 m from centre. In the last few degrees
  // the straight segment can stop the same retreat before the circle.
  const corner = 6.6 - .5;
  const sideStep = wide * mirror * p.faceX - left * p.faceY;
  const y = -range * p.faceY + fit * sideStep;
  if (s.threeRadius === 6.75 && Math.abs(y) > corner && Math.abs(sideStep) > .0001)
    fit = Math.min(fit,clamp((Math.sign(y) * corner + range * p.faceY) / sideStep));
  return { fit, across, deep: deep * fit };
}

// Run on the final supported pose and before fitting the carried ball.
// All inputs except this actor's pose are read-only. No temporal cache.
export function helixBase(cue: Cue, p: PlayerState, b: Body, pose: Pose, s: MatchState) {
  const f = cue.phase * 78;
  if (f <= 9.5001 || f >= 77.9999) return;
  const mirror = -cue.side, face = Math.atan2(p.faceX, p.faceY);
  const step = (a:number,z:number) => smooth((f-a)/(z-a));
  const arc = (a:number,z:number) => Math.sin(Math.PI*clamp((f-a)/(z-a)));
  const enter = step(9.5,14.5), amount = enter * (1 - step(75,78));
  const belt = pose[Joint.Hip], ribs = pose[Joint.Chest], head = pose[Joint.Head];
  const axis = v(0,0,1).applyQuaternion(belt.rotation);
  // A catch turning against the spin can still be moving the shooting
  // foot. Let the other tread carry that step until the pocket closes.
  const incoming = wrap(Math.atan2(axis.x,axis.z)-face);
  const transfer = smooth((mirror*incoming-.05)/.06)*step(9.5,10)*(1-step(11,12));
  const angle = turn(f) * rad;
  const swivel = yawPitch(mirror * angle - amount * incoming);
  const pelvis = swivel.clone().multiply(belt.rotation);
  const chest = swivel.clone().multiply(ribs.rotation);
  const eyes = head.rotation.clone().slerp(yawPitch(face,pitchLook(f)*rad),amount)
    .premultiply(yawPitch(mirror*(angle + glance(f)*rad)));
  const old = ribs.at.clone();
  const facing = yawPitch(face);
  const {fit, across, deep} = stride(s,p,f,mirror);
  const jump = p.z / b.unit;
  const tip = step(12,17) * (1-step(46,52));
  const brace = step(40,46) * (1-step(46,50));
  const hip = v(-mirror*(2.4*tip+5*brace*(1-fit)), height(f)+jump, shift(f)*fit-.5)
    .applyQuaternion(facing).lerp(belt.at,1-amount);

  // Forefoot marks follow the real root displacement in metres. Across
  // each locked interval the ankle rolls around its own piece of tread.
  const post = (x:number,d:number,u:number,z:number) =>
    v(u + (x*fit-across)/b.unit,0,z + (deep-d*fit)/b.unit);
  const pivot = post(-.22,1.24,-9,4.5);
  const split = post(-.033,1.25,14,-6);
  const push = post(-.354,2.459,-14,-1);
  const set = post(-.354,2.405,11,7);
  const legs = [cue.side, cue.side === 1 ? -1 : 1] as const;
  for (const side of legs) {
    const primary = side === cue.side, leg = legJoint(side), shoe = pose[leg+2];
    const land = primary ? 74 : 73, liftOff = primary ? 53 : 52;
    const swing = primary ?
      (5.2*step(12,19.5)+.65*arc(12,16))*(1-step(19,26)) + 6.3*step(38,43)*(1-step(43,48)) :
      2.15*step(9.5,11.5)*(1-step(12,15)) + .72*step(13,15)*(1-step(15.5,17)) + 4.3*step(46,48)*(1-step(48,50));
    const roll = primary ? .23*arc(10,16)+.26*arc(34,42)+.31*arc(50,56) :
      .21*arc(42,50)+.19*arc(50,55);
    const air = step(53,57)*(1-step(68,land));
    const pitch = roll + .038*swing + air*(primary ? .29-.34*step(58,66) : .31);
    const yaw = angle + (primary ? -1 : 1)*(.13+.11*tip);
    const sweep = clamp((f-12)/5);
    const mark = primary ? v(-13,0,-19).lerp(split,step(17,26)).lerp(push,step(38,48)) :
      v(10,0,11).lerp(pivot,mix(smooth(sweep),sweep,.2)).lerp(set,mix(step(46,50),clamp((f-46)/4),.63));
    const pad = padZ*Math.cos(pitch)-ankleY*Math.sin(pitch);
    mark.x -= pad*Math.sin(yaw);
    mark.z -= pad*Math.cos(yaw);
    const extension = step(56,65)*(1-step(69,land));
    const airborne = v(primary ? -7 : 7,0,(primary ? 1 : -1)*(2+12*extension));
    mark.lerp(airborne,step(liftOff,57));
    mark.x *= mirror;
    mark.applyQuaternion(facing);
    const weight = enter * (1-step(68,land));
    const original = v(0,0,1).applyQuaternion(shoe.rotation);
    const oldPitch = -Math.asin(clamp(original.y,-1,1));
    const rotation = shoe.rotation.clone().slerp(yawPitch(face+mirror*yaw,pitch),weight);
    const forward = v(0,0,1).applyQuaternion(rotation);
    const floor = soleHeight(-Math.asin(clamp(forward.y,-1,1)));
    // The opening mark may be on a turning catch. Pivot the current
    // loaded shoe about its tread until the heel peels into the sweep.
    const here = shoe.at.clone();
    const opening = primary && f < 17;
    if (opening || transfer > 0) {
      here.add(v(0,-ankleY,padZ).applyQuaternion(shoe.rotation));
      if (opening) here.lerp(v(-mirror*11,0,21).applyQuaternion(facing),step(12,14));
      here.sub(v(0,-ankleY,padZ).applyQuaternion(rotation));
    }
    const progress = opening ? mix(smooth(sweep),sweep,.72) : weight*(1-transfer);
    mark.lerp(here,1-progress);
    if (f < 17) {
      const lateral = v(1).applyQuaternion(pelvis).setY(0).normalize();
      const outside = side * (mark.dot(lateral)-hip.dot(lateral));
      const margin = 6*step(9.5,12)*(1-step(14,17));
      if (outside < margin) {
        // Take weight through the hip while the shoe is loaded. Only the
        // free shoe can move outboard to clear the inside of the turn.
        const release = primary ? step(12,15.5)+transfer*step(10,10.75) : step(9.5,11.5)*(1-transfer);
        mark.addScaledVector(lateral,side*(margin-outside)*release);
        if (primary) hip.addScaledVector(lateral,-side*Math.min(6.5,(margin-outside)*(1-release))*.9);
      }
    }
    // First contact precedes both feet settling by one normal frame.
    // The root is still travelling over that planted forefoot.
    if (!primary && f > 69 && f < 74) {
      const travel = clamp(-across/1.376489)*step(69,73)*clamp(74-f)/b.unit;
      mark.addScaledVector(v(-mirror*.012662,0,-.027352).applyQuaternion(facing),travel);
    }
    // Settle the heel about the pad as the driver's toe-out returns.
    if (f > 69) {
      const drift = v(0,0,padZ).applyQuaternion(yawPitch(face+side*.13))
        .sub(v(0,-ankleY,padZ).applyQuaternion(shoe.rotation));
      mark.addScaledVector(drift,step(69,land)*(1-step(76,78)));
    }
    const lift = f < 52 ? swing : jump*step(liftOff,54)*(1-step(71,land)) +
      air*(primary ? 1+1.4*extension : .45);
    const clearance = mix(shoe.at.y-soleHeight(oldPitch),lift,step(9.5,11.1)*(1-step(74,76)));
    mark.y = floor+mix(clearance,primary ? 1.9*arc(10,11.5) : 0,transfer);
    const root = v(side*b.hip).applyQuaternion(pelvis);
    const dx = hip.x + root.x - mark.x, dz = hip.z + root.z - mark.z;
    hip.y = Math.min(hip.y,mark.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.1)**2-dx*dx-dz*dz)));
    place(pose,leg+2,mark,rotation);
  }
  torso(pose,hip,pelvis,chest,eyes);
  // Carry the existing arms, palms and all finger bones in rib space.
  for (let j=Joint.RArm;j<pose.length;++j) {
    if (j>=Joint.LThigh && j<=Joint.LFoot) continue;
    const node=pose[j];
    node.at.sub(old).applyQuaternion(swivel).add(ribs.at);
    node.rotation.premultiply(swivel);
  }
  for (const side of legs) {
    const j=legJoint(side),foot=pose[j+2];
    const pole=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
    const lateral=v(1).applyQuaternion(foot.rotation);
    const ankle=reach(pose,j,along(belt,side*b.hip,0),foot.at,pole,hipY-kneeY,kneeY-ankleY,lateral);
    foot.at.copy(ankle);
  }
}
