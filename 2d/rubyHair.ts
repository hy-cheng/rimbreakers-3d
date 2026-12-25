import { poseHz } from './poseBlend';

// Offsets in drawing units, independent of the direction the head faces.
type Spring = { x: number; v: number };
export type RubyHair = {
  stride: number; energy: number;
  tick: number; camera: string; vx: number; z: number; vz: number;
  fan: Spring; curl: Spring; lock: Spring; rise: Spring; tip: Spring;
};

const limit = (x: number, bound: number) => Math.max(-bound, Math.min(bound, x));
const spring = (x: number): Spring => ({ x, v: 0 });
function step(s: Spring, rest: number, frequency: number, damping: number, bound: number, dt: number) {
  s.v += ((rest - s.x) * frequency * frequency - 2 * damping * frequency * s.v) * dt;
  const next = s.x + s.v * dt;
  s.x = limit(next, bound);
  if (s.x !== next) s.v = 0;
}

export function rubyHair(old: RubyHair | undefined, tick: number, camera: string, across: number, z: number,
  stride = 0, pace = 0): RubyHair {
  const drive = Math.max(0, Math.min(1, (pace - .45) / 4.3));
  const vx = limit(across, 8), wind = -vx * .95;
  if (!old || old.camera !== camera || tick < old.tick || tick > old.tick + 3) {
    return { tick, camera, vx, z, vz: 0, stride, energy: drive, fan: spring(.52 * wind), curl: spring(wind),
      lock: spring(1.2 * wind), rise: spring(Math.abs(vx) * .35), tip: spring(0) };
  }
  if (tick === old.tick) return old;
  const elapsed = (tick - old.tick) / poseHz;
  const energy = drive + (old.energy - drive) * Math.exp(-elapsed * (drive > old.energy ? 15 : 9));
  const vz = limit((z - old.z) / elapsed, 7);
  const fan = { ...old.fan }, curl = { ...old.curl }, lock = { ...old.lock }, rise = { ...old.rise };
  // The dense upper mass leads the lower curls. A stop throws the ends
  // forward and the lighter outer lock continues past the main wave.
  const kick = limit(old.vx - vx, 10);
  fan.v += 4 * kick;
  curl.v += 6 * kick;
  lock.v += 7 * kick;
  const tip = { ...old.tip };
  rise.v += 5.2 * (old.vz - vz);
  tip.v += 2.2 * (old.vz - vz);
  const steps = Math.round(elapsed * 60);
  for (let i = 0; i < steps; ++i) {
    const dt = elapsed / steps;
    step(fan, .52 * wind, 16, .78, 5.5, dt);
    step(curl, .55 * wind + .86 * fan.x, 12, .61, 10, dt);
    step(lock, .52 * wind + .68 * curl.x, 10, .53, 13, dt);
    step(rise, .35 * Math.abs(vx) + .25 * Math.abs(curl.x) - .48 * vz, 14, .55, 6, dt);
    step(tip, -.18 * vz, 10, .46, 2.5, dt);
  }
  return { tick, camera, vx, z, vz, stride, energy, fan, curl, lock, rise, tip };
}

// Two footfalls per stride. The wave travels from the crown to the tips,
// with the free lock trailing the heavier plume.
export function runningCurls(m: RubyHair, side: number) {
  const { stride, energy } = m;
  const beat = 2 * stride - 1.1;
  const sway = Math.sin(stride - 1.2);
  return {
    fan: energy * (side * (2 + 2.1 * Math.cos(beat - .4)) + 1.5 * sway),
    curl: energy * (side * (4 + 4.3 * Math.cos(beat - 1.45)) + 3.5 * sway),
    lock: energy * (side * (6.5 + 4.5 * Math.cos(beat - 2.3)) + 4 * Math.sin(stride - 1.9)),
    lift: energy * (2 + 6.1 * Math.cos(beat - 1.1)),
    end: energy * (2 + 6.8 * Math.cos(beat - 2.1)),
  };
}
