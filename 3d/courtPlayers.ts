import { createCast, type CastAppearance } from '../play/cast';
import type { MatchState } from '../../sim/types';

// Each timeline owns its own player, ball and foot-contact history.
export class CourtPlayers {
  private cast?: ReturnType<typeof createCast>;
  private roster = '';
  private readonly appearance?: CastAppearance;

  constructor(appearance?: CastAppearance) {
    this.appearance = appearance;
  }

  get(state: MatchState) {
    const roster = state.players.map(p => p.id).join('/');
    if (!this.cast || this.roster !== roster) {
      this.dispose();
      this.cast = createCast(state, this.appearance);
      this.roster = roster;
    }
    return this.cast;
  }

  reset() { this.cast?.reset(); }

  // Material colours are baked into each model. Release the old WebGL
  // context when kits or lineups change, including between Live fixtures.
  dispose() {
    this.cast?.dispose();
    this.cast?.renderer.forceContextLoss();
    this.cast = undefined;
  }
}
