import type { Arm } from './body';

// Phase zero is the left foot's plant. The right elbow leads the wrist by
// a fraction of a step. Sweep about the rib cage rather than sliding the
// elbow sideways at one fixed height.
export function offBallArms(phase: number, speed: number, lateral: number,
  view: string, hip: number, lean: number, twist: number, burst = 0, stiff = false, cut = 0): {front: Arm; rear: Arm} {
  const stride = Math.min(1, Math.max(0, (speed - .65) / 4.6));
  // Preserve the relaxed proportions as the swing opens up at speed.
  const t = Math.min(1, Math.max(0, (speed - 1.6) / 3));
  const rest = (1 - t*t*(3-2*t)) * (1 - burst);
  const humerus = 14.8 - .4 * rest, forearm = 14 - rest;
  const profile = view === 'side';
  const across = Math.min(1, Math.abs(lateral));
  const weight = profile ? .92 + .08 * across : .10 * across;
  const travel = profile ? Math.max(-1, Math.min(1, lateral * 2)) : 1;
  const drive = Math.cos(phase + .10) * travel;
  const follow = Math.cos(phase - .18) * travel;
  const sin = Math.sin(lean), cos = Math.cos(lean);

  function arm(side: number): Arm {
    const socket = side * 8.6 * twist;
    const x = socket * cos + 22 * sin;
    const y = hip + socket * sin - 22 * cos;
    // Angles from the downward vertical. On the backswing, let the elbow
    // trail the waist and open the forearm. On the drive, bring the fist
    // past the ribs while keeping the shoulder out of the face.
    const swing = drive * side, pump = follow * side;
    const upperSide = -.30 - .14 * stride - .18 * burst + (.30 + .31 * stride + .31 * burst) * swing;
    // The far wrist trails farther on the return to clear the back of
    // the jersey before it swings through the hidden part of the arc.
    const trail = side > 0 ? .76 * stride * Math.max(0, -pump) : 0;
    const foreSide = .84 + .44 * stride + (.41 + .57 * stride + .24 * burst) * pump - trail;
    // Keep the elbows close in depth. Lift the advancing hand toward the
    // chest, with the other wrist running low outside the thigh. At the
    // crossover the hands pass through separate lanes beside the shorts.
    const upperEnd = side * (.38 - .11 * rest + .07 * stride - (.12 + .06 * burst) * swing);
    const foreEnd = -side * (.13 + .43 * (1 + pump) + (.87 + .38 * stride) * Math.max(0, pump));
    // Keep a big's elbows tucked in. In depth the leading forearm swings
    // up across the jersey while the opposite hand drops beside the thigh.
    const upper = stiff
      ? (profile ? -.36 + (.27 + .15 * stride) * swing : side * (.34 - .08 * swing))
      : upperEnd + (upperSide - upperEnd) * weight;
    const fore = stiff
      ? (profile ? .95 + (.34 + .15 * stride) * pump : -side * (1.11 + (.52 + .46 * stride) * pump))
      : foreEnd + (foreSide - foreEnd) * weight;
    if (cut > 0) {
      // Rotate each segment independently to preserve the bent arm silhouette.
      const up = upper + cut * (side * (.52 - .17 * swing) + lateral * (.46 * swing - .32) - upper);
      const down = fore + cut * (-side * (1.66 + .86 * pump) + lateral * .24 - fore);
      const ex = x + (humerus - 2 * cut) * Math.sin(up);
      const ey = y + (humerus - 2 * cut) * Math.cos(up);
      return [ex, ey, ex + (10 + 3 * cut) * Math.sin(down), ey + (forearm - 2 * cut) * Math.cos(down), 'fist', -down];
    }
    if (burst > .001) {
      // Drive the elbow back and up against the rising opposite knee.
      // Let the forearm trail the humerus, then fold high beside the ribs.
      const w = Math.min(1, burst * 1.16);
      const width = stiff ? .92 : 1;
      const up = -.80 + width * 1.19 * swing;
      const down = 1.035 + width * 1.59 * pump
        - .48 * side * Math.sin(phase) * (1 - pump * pump);
      const ax = x + 17 * Math.sin(up), ay = y + 17 * Math.cos(up);
      const wx = ax + 17 * Math.sin(down), wy = ay + 17 * Math.cos(down);
      const far = view === 'back';
      const elbowX = x + side * (7.6 - 3.8 * swing);
      const elbowY = y + 11.8 + 3.1 * swing;
      const wristX = elbowX - side * (4.7 + 7 * pump);
      const wristY = elbowY + 1 - 12.6 * pump;
      const depth = profile ? 1 : .48 * across;
      const nx = elbowX + (ax - elbowX) * depth;
      const ny = elbowY + (ay - elbowY) * depth;
      const tx = wristX + (wx - wristX) * depth;
      const ty = wristY + (wy - wristY) * depth;
      const ex = x + humerus * Math.sin(upper), ey = y + humerus * Math.cos(upper);
      const bx = ex + (profile ? forearm : stiff ? 12 : far ? 10 : 13) * Math.sin(fore);
      const by = ey + forearm * Math.cos(fore);
      return [ex + (nx - ex) * w, ey + (ny - ey) * w,
        bx + (tx - bx) * w, by + (ty - by) * w, 'fist', -fore + (fore - Math.atan2(tx - nx, ty - ny)) * w];
    }
    const ex = x + humerus * Math.sin(upper), ey = y + humerus * Math.cos(upper);
    if (!profile) {
      // A bent forearm points toward the viewer or away behind the body.
      const span = stiff ? 12 : view === 'back' ? 10 : 13;
      return [ex, ey, ex + span * Math.sin(fore), ey + forearm * Math.cos(fore), 'fist', -fore];
    }
    return [ex, ey, ex + forearm * Math.sin(fore), ey + forearm * Math.cos(fore), 'fist', -fore];
  }
  return {front: arm(-1), rear: arm(1)};
}
