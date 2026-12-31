import type { MatchState } from '../../sim/types';
import { basketDelayTicks } from '../play/basketTiming.ts';

// The idle drawings loop every ten ticks. Ease the rise from the visible
// basket so a shot at the end of an idle beat still gets a full load.
const dunk = [.46, .82, 1, 1, 1, 1, .95, .88, .76, .59, .38, .17];
const three = [.22, .55, .88, 1, 1, .9, .66, .37, .14];
const clutch = [.24, .65, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, .94, .86, .73, .54, .35, .17];

// A tying buzzer-beater may already show the next overtime's clock.
export function clutchBasket(before: number, after: number, time: number, overtimeStarted: boolean) {
  return before !== after && before * after <= 0 && (time <= 10 || overtimeStarted);
}

export class FanReactions {
  private lastStep = -1;
  private frame = 0;
  private home = 0;
  private away = 0;
  private period = 0;
  private homeDunks = 0;
  private awayDunks = 0;
  private started = -Infinity;
  private poses = dunk;
  private strength = 0;
  private excitement = 0;
  private slump = 0;
  private presented = -1;
  private holding = false;
  private seed = 0;
  private previous?: MatchState;
  private pending = false;

  get tick() { return this.frame; }
  get cheer() { return this.excitement; }
  get disappointment() { return this.slump; }
  get event() { return this.homeDunks + this.awayDunks; }
  // Zero lets the existing dunk animation choose its own responders.
  get share() { return !this.excitement ? 0 : this.poses === three ? .2 : this.poses === clutch ? 1 : 0; }
  get selection() { return this.seed; }

  update(s: MatchState & { finishAge?: number }): boolean {
    if (s.paused && this.lastStep >= 0) return false;
    const beforeShot = this.previous;
    this.previous = s;
    const step = Math.max(0, Math.round(s.live * 60));
    const tail = Math.max(0, Math.floor((s.finishAge ?? 0) * 60 + 1e-5));
    const now = step + tail;
    const tick = Math.floor(now / 10);
    const [home, away] = s.score;
    const h = home - this.home, a = away - this.away;
    const scored = h !== 0 || a !== 0;
    // Live may skip old scores on catch-up. Never replay them on a new court.
    const reset = this.lastStep < 0 || step < this.lastStep || h < 0 || a < 0 ||
      (scored && (step - this.lastStep > 12 || h > 3 || a > 3 || h > 0 && a > 0));
    const overtime = s.ot > this.period;
    const holding = s.finishAge !== undefined;
    // On a return from the overtime break the match clock resumes where
    // it stopped. Do not replay the same cheer on the shorter live clock.
    const resumed = this.holding && !holding;
    this.lastStep = step;
    this.period = s.ot;
    this.holding = holding;
    if (!reset && !scored && !resumed && tick === this.frame &&
        (this.presented === now || (!this.pending && (!this.excitement || this.poses === dunk)) ||
          (this.pending && now < this.started))) return false;
    this.presented = now;
    if (resumed || reset || scored) {
      this.started = -Infinity;
      this.pending = false;
    }

    if (reset || scored) {
      // Read the scoring side even when the inbound already belongs to the other team.
      let homeDunks = 0, awayDunks = 0;
      for (const p of s.players) {
        if (p.team === 0) homeDunks += p.dunks;
        else awayDunks += p.dunks;
      }
      const slam = h > 0 ? homeDunks > this.homeDunks : awayDunks > this.awayDunks;
      const before = this.home - this.away, after = home - away;
      const big = clutchBasket(before, after, s.time, overtime);
      if (reset) {
        this.seed = 0;
      } else if (big || slam || h + a === 3) {
        const shattered = s.boardBreak?.side === (h > 0 ? 0 : 1);
        this.poses = big ? clutch : slam ? dunk : three;
        this.strength = big ? 1 : slam ? (h > 0 || shattered ? 1 : .54) : .30;
        const delay = beforeShot ? basketDelayTicks(beforeShot) : 0;
        this.started = delay ? step + delay : this.poses === dunk ? step - step % 10 : step;
        this.pending = now < this.started;
        this.seed = (home * .381966 + away * .754877) % 1;
      }
      this.homeDunks = homeDunks;
      this.awayDunks = awayDunks;
      this.home = home;
      this.away = away;
    }

    // The engine credits a make at rim height. On a rattler the visible
    // ball is still above the ring. Keep the entire bank quiet until clear.
    if (this.pending && now < this.started) {
      this.frame = tick;
      this.excitement = 0;
      return true;
    }
    this.pending = false;
    const age = (now - this.started) / 10;
    const index = Math.floor(age);
    const current = this.poses[index] ?? 0;
    const next = this.poses[index + 1] ?? 0;
    const blend = this.poses === dunk || !current ? 0 : age - index;
    this.excitement = this.strength * (current + (next - current) * blend);
    const target = away > home ? Math.min(.84, .24 + .075 * (away - home)) : 0;
    const change = reset || s.time === 0 ? 1 : Math.min(1, .13 * Math.max(0, tick - this.frame));
    this.slump += Math.max(-change, Math.min(change, target - this.slump));
    this.frame = tick;
    return true;
  }
}
