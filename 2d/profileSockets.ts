import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { soraiaShoulderTurn } from './soraiaKit';


export function profileInset(a: { view: string; profile: boolean; boardTurn?: string; quarter?: string }) {
  if (a.quarter && !a.boardTurn) return .35;
  return a.view === 'side' && a.profile && !a.boardTurn ? 1 : 0;
}

// Both shoulders approach the breastbone in a true profile. Keep the hand
// socket exact, especially while the far arm carries a live dribble.
export function profileArm(a: Pose, pose: Arm, side: number,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (l: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void) {
  // The chest can open above a side-on pelvis. Move the two sleeve
  // sockets with the same turn as the printed panel, leaving hips alone.
  let inset = profileInset(a) * (1 - (a.receiveLook?.weight ?? 0));
  if (a.turnLook && !a.receiveLook) {
    const {weight, reach} = a.turnLook;
    inset += weight * (8.6 / 6 * (1 - reach) - inset);
  }
  if (a.illustrated === 'soraia_vance') {
    if (a.shirtYaw != null) {
      const broad = Math.max(0, 2 * Math.abs(a.shirtYaw) - 1);
      inset = 1 - .65 * soraiaShoulderTurn(a) - .35 * broad;
    } else if (inset === 1) inset -= .65 * soraiaShoulderTurn(a);
  }
  // Carry the two-hand lift through the same bearing as the jersey.
  // A change of sleeve tile alone cannot move the clavicles.
  if (a.paintTurn && a.shotPocket && (a.modifier === 'pumpfake' || a.liveGather) &&
      !a.boardTurn && !a.receiveLook && !a.turnLook) {
    const depth = Math.sin(a.paintTurn.body) * (a.view === 'back' ? -1 : 1);
    const weight = Math.min(1, Math.max(0, (.77 - Math.abs(depth)) / .34));
    inset += (a.liftSocket ?? 1) * weight * (2 - weight) * (8.6 / 6 * (1 - depth / Math.max(.2, a.twist)) - inset);
  }
  if (a.hookDepth != null) return;
  if (!inset || !a.illustrated) return;
  const shoulder = joint(a, side*8.6, -22), center = joint(a, side*(8.6 - 6*inset), -22);
  // The reaching clavicle glides up under the jaw as the guard lowers.
  // Move the cap with the same lift as the yoke, not the wrist.
  if (a.driveBrace) {
    const reach = side * Math.sign(a.lean);
    const amount = a.driveBrace * (reach > 0 ? 2.8 : .7);
    center[1] -= amount;
    center[0] += side * 1.25 * a.driveBrace;
  }
  const dx = center[0]-shoulder[0], dy = center[1]-shoulder[1];
  // Use the full inset when it brings the sleeve closer to the hand.
  // Otherwise stop the socket at the reach circle.
  const x = shoulder[0]-pose[2], y = shoulder[1]-pose[3];
  const d = dx*dx+dy*dy, dot = x*dx+y*dy;
  const room = Math.max(0, 35.5**2-x*x-y*y);
  const scale = d < .001 ? 1 : Math.min(1, (Math.sqrt(dot*dot+d*room)-dot)/d);
  shoulder[0] += dx*scale;
  shoulder[1] += dy*scale;
  const arm: Arm = Object.assign([...pose] as Arm, pose);
  arm[0] += dx*scale*.57;
  arm[1] += dy*scale*.57;
  if (a.paintTurn && a.shotPocket && (a.modifier === 'pumpfake' || a.liveGather) &&
      !a.boardTurn && !a.turnLook && !a.receiveLook) {
    const face = Math.cos(a.paintTurn.body) * a.dir;
    const near = side * (a.view === 'back' ? 1 : -1);
    if (face * near > 0) {
      const pocket = a.shotPocket[0] * near;
      const rear = Math.min(1, Math.max(0, (-Math.sin(a.paintTurn.body) - .09) / .27));
      const turn = Math.min(1, Math.max(0, (Math.abs(face) - .50) / .24));
      const close = Math.min(1, Math.max(0, (27 - pocket) / 37));
      const lift = (a.liftSocket ?? 1) * Math.min(1, Math.max(0, (a.shotPocket[1] - a.hip + 27) / 13));
      const roll = rear * turn * close * lift;
      // The free elbow reaches around the flank while the ball
      // crosses below the chest. Keep the forearm off the waistband.
      const edge = joint(a, near * 12.8, -9);
      arm[0] += (edge[0] - arm[0]) * roll;
      const tuck = 1 - Math.min(1, Math.abs(arm[3] - arm[1]) / 9);
      arm[1] += (edge[1] - arm[1]) * roll + .55 * tuck * lift * turn * Math.min(1, rear*1.6);
      // Lift the hinge clear of the heel when the forearm
      // points along the camera ray on entry.
      const crossed = Math.max(0, 1 - Math.hypot(arm[2]-arm[0],arm[3]-arm[1]) / 6);
      arm[1] -= 1.2 * crossed * rear * lift * turn;
    }
  }
  balance(arm, shoulder[0], shoulder[1], arm[2], arm[3], 18);
  return { shoulder, arm };
}
