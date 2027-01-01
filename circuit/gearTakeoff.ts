import { PlayPhase, type MatchState } from '../../sim/types';
import { setTakeoffs, type Takeoff } from '../3d/takeoffWave';
import type { CourtCamera } from '../court';
import { clamp, Joint, v } from '../toon/mesh';
import { soleHeight } from '../toon/shoes';
import type { GearActor, GearCue } from './gearTypes';

// Rocket Soles borrow the arena's signature takeoff. This only finds the
// shoe and keeps the clock. Lengths are metres and ages are 60 Hz ticks.
const shoes = [Joint.LFoot, Joint.RFoot];
// Outlast the dust, so a play sharing this jump never falls back to its own force.
const planted = .045, recent = 9, life = 42;
const memory = () => ({ seen: -1, waiting: -1, support: -Infinity, plant: v(), front: undefined as Takeoff | undefined });

export function createGearTakeoff() {
  const slots = Array.from({ length: 6 }, memory);
  const ahead = v(), at = v(), sole = v();
  let last: MatchState | undefined, view: CourtCamera | undefined, now = 0;

  function reset() {
    if (view) setTakeoffs(view);
    last = view = undefined; now = 0;
    for (const m of slots) { m.seen = m.waiting = -1; m.support = -Infinity; m.front = undefined; }
  }

  // The lower sole of the drawn athlete, as the signature clock finds it.
  function lowest(actor: GearActor) {
    const { frame: f, b: { unit } } = actor;
    sole.y = Infinity;
    for (const joint of shoes) {
      const foot = f!.pose[joint];
      const pitch = -Math.asin(clamp(ahead.set(0, 0, 1).applyQuaternion(foot.rotation).y, -1, 1));
      at.copy(foot.at).add(f!.origin);
      at.y -= soleHeight(pitch);
      if (at.multiplyScalar(unit).y < sole.y) sole.copy(at);
    }
    return sole;
  }

  function sample(cam: CourtCamera, s: MatchState, actors: readonly GearActor[], cues: readonly GearCue[], reduced: boolean) {
    if (view && view !== cam || last && (s.live < last.live - .0001 || s.live - last.live > .12 || s.ot !== last.ot)) reset();
    if (s === last || last && s.paused) return;
    const joined = !last;
    let dt = last ? Math.round((s.live - last.live) * 60) : 0;
    // The clock stops at the horn while the athletes are still landing.
    if (last && s.phase === PlayPhase.Final) dt = Math.max(1, dt);
    last = s; view = cam; now += dt;
    const fronts: Takeoff[] = [];
    for (let slot = 0; slot < slots.length; slot++) {
      const m = slots[slot], actor = actors[slot];
      if (m.front) { m.front.age += dt; m.front.reduced = reduced; }
      if (m.front && m.front.age >= life) m.front = undefined;
      const cue = cues.find(c => c.slot === slot && c.id === 'overdrive' && c.phase === 'launch' &&
        c.age >= 0 && c.age < c.duration);
      if (actor?.frame) {
        const foot = lowest(actor), up = foot.y >= planted;
        if (!up) { m.plant.copy(foot).setY(0); m.support = now; }
        if (!cue) m.waiting = -1;
        else {
          const fresh = cue.serial !== m.seen;
          m.seen = cue.serial;
          // Joining in midair is not a takeoff.
          if (fresh) m.waiting = joined && cue.age > 0 ? -1 : cue.serial;
          if (up && m.waiting === cue.serial) {
            m.waiting = -1;
            // Some finishes rise before the cue. Blast under the shoe, where
            // the jets light, instead of a print the athlete left behind.
            const launch = now - m.support <= recent ? m.plant.clone() : foot.clone().setY(0);
            m.front = { slot, at: launch, age: fresh ? Math.min(cue.age, recent) : 0, reduced };
          }
        }
      }
      if (m.front) fronts.push(m.front);
    }
    setTakeoffs(cam, fronts.length ? { live: s.live, fronts } : undefined);
  }
  return { sample, reset, dispose: reset };
}
