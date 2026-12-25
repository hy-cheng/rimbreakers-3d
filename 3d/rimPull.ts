// In metres, relative to the centre of the opening. Both arena goals
// have local +X toward the board and a fixed bracket at the back lip.
export const rimHinge = .24, rimRadius = .235, rimHeight = 3.05;

export function defaultRimHold(action: number): number {
  switch (action) {
    case 43: return 15; // two hands
    case 44: return 9;  // tomahawk
    case 46: return 7;  // alley-oop
    case 64: return 8;  // Ultimate finish
    default: return 5; // one hand, windmill
  }
}

// Zero is the first free-ball sample of a made dunk. Grip and hardware
// sample this same curve, including fractional frames in a TV replay.
export function rimPull(ageSeconds: number, action: number, holdTicks = defaultRimHold(action), poster = false): number {
  const tick = ageSeconds * 60;
  const hold = Math.max(2, Math.min(18, holdTicks));
  if (tick <= 0 || tick >= hold + 36) return 0;
  const power = action === 43 || action === 46 ? .065 : action === 44 ? .028 :
    action === 45 || action === 64 ? .082 : 0;
  const peak = Math.min(.65, (.055 + .0275 * hold + power) * (poster ? 1.2 : 1));
  if (tick <= hold) {
    const load = Math.min(1, tick / Math.min(hold, 6));
    return peak * load * load * (3 - 2 * load);
  }
  // Release from rest. The first recoil is about 15% of the pull.
  const t = (tick - hold) / 60;
  const spring = (Math.cos(20 * t) + .6 * Math.sin(20 * t)) * Math.exp(-12 * t);
  return peak * spring * Math.min(1, (.6 - t) * 10);
}

// THREE world coordinates. Angle zero is the front lip toward midcourt,
// with positive angles reaching toward world +Z at either end.
export function rimPoint(rimX: number, angle: number, tilt: number) {
  const arm = rimHinge + rimRadius * Math.cos(angle);
  return {
    x: rimX + Math.sign(rimX) * (rimHinge - arm * Math.cos(tilt)),
    y: rimHeight - arm * Math.sin(tilt),
    z: rimRadius * Math.sin(angle),
  };
}
