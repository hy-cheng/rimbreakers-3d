import type { MatchState } from '../../sim/types';

// Six poses per second. Rise together, hold through the landing, then settle.
const cheerFrames = [.46, .82, 1, 1, 1, 1, .95, .88, .76, .59, .38, .17];

export class FanReactions {
  private lastStep = -1;
  private frame = 0;
  private home = 0;
  private away = 0;
  private homeDunks = 0;
  private awayDunks = 0;
  private started = -Infinity;
  private strength = 0;
  private excitement = 0;
  private slump = 0;

  get tick() { return this.frame; }
  get cheer() { return this.excitement; }
  get disappointment() { return this.slump; }
  get event() { return this.homeDunks + this.awayDunks; }

  update(s: MatchState): boolean {
    if (s.paused && this.lastStep >= 0) return false;
    // Round the WASM float to a simulation step before grouping by tens.
    const step = Math.max(0, Math.round(s.live * 60));
    const tick = Math.floor(step / 10);
    const home = s.score[0], away = s.score[1];
    const scored = home !== this.home || away !== this.away;
    // Live skips old frames when catching up by more than 12 simulation steps.
    const reset = this.lastStep < 0 || step < this.lastStep || home < this.home || away < this.away ||
      (scored && step - this.lastStep > 12);
    this.lastStep = step;
    // A shot at the horn can score after the live clock has stopped.
    const horn = scored && s.time === 0;
    if (!reset && !horn && tick === this.frame) return false;

    if (reset || scored) {
      // Basket() credits the scorer and changes the score in the same step.
      // Possession may already have flipped, even for a poster or alley-oop.
      let homeDunks = 0, awayDunks = 0;
      for (let i = 0; i < s.players.length; i++) {
        const p = s.players[i];
        if (p.team === 0) homeDunks += p.dunks;
        else awayDunks += p.dunks;
      }
      const homeSlam = home > this.home && homeDunks > this.homeDunks;
      const awaySlam = away > this.away && awayDunks > this.awayDunks;
      if (reset) this.started = -Infinity;
      else if (homeSlam || awaySlam) {
        this.started = tick - (horn ? 2 : 0);
        this.strength = homeSlam ? 1 : .54;
      }
      this.homeDunks = homeDunks;
      this.awayDunks = awayDunks;
      this.home = home;
      this.away = away;
    }

    const age = tick - this.started;
    this.excitement = age < cheerFrames.length ? this.strength * cheerFrames[age] : 0;
    const target = away > home ? Math.min(.84, .24 + .075 * (away - home)) : 0;
    const change = reset || horn ? 1 : .13 * (tick - this.frame);
    this.slump += Math.max(-change, Math.min(change, target - this.slump));
    this.frame = tick;
    return true;
  }
}
