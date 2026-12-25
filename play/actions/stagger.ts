import { EWebAction as A, PlayPhase, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import type { Side } from '../../../../src/render/toon/roster';
import type { Phrase, Phrases } from './score';

// The primary shoulder travels with the shove. Catch the weight on that
// side, let the far arm check it, then lower both hands into the guard.
// Keep the original Stun extremes at .37 and .68.
const upright: Phrase = { lead: 'action', keys: [
  [0,     0,    0,    0],
  [.11,  -1.8, -2.3, -.9, [.55, [.59,-.80, .08], [ .17, .31,.94]], [.47, [.63,-.77, .06], [ .38, .01,.93]]],
  [.23,  -3.7, -6.4,-3.8, [.85, [.69,-.70,-.16], [ .45,-.04,.89]], [.82, [.78,-.54, .29], [ .35, .34,.87]]],
  [.37,  -2.8, -8.5,-6.9, [.94, [.77,-.55,-.32], [ .59,-.38,.71]], [.95, [.96,-.23, .16], [ .65, .46,.60]]],
  [.49,    .8, -6.5,-6.1, [.93, [.76,-.57,-.31], [ .54,-.58,.61]], [.94, [.96,-.28, .02], [ .70, .25,.67]]],
  [.60,   4.1, -2.9,-4.6, [.88, [.68,-.71,-.18], [ .44,-.62,.65]], [.91, [.89,-.45,-.08], [ .66,-.10,.74]]],
  [.68,   5.6,   .4,-3.1, [.86, [.63,-.77,-.04], [ .37,-.57,.73]], [.86, [.78,-.62,-.10], [ .53,-.42,.74]]],
  [.79,   4.1,  2.3, -.8, [.76, [.57,-.79, .21], [ .23,-.16,.96]], [.73, [.69,-.71,-.14], [ .44,-.44,.78]]],
  // Recover the bent guard before the next step or challenge. Fading to
  // a straight elbow here forced the next action to fold it in one tick.
  [.90,   1.4,  1.2,  .4, [.80, [.60,-.76, .24], [ .19, .13,.97]], [.80, [.66,-.74, .08], [ .36,-.02,.93]]],
  [1,     0,    0,    0,  [.79, [.64,-.75, .16], [ .24, .13,.96]], [.79, [.68,-.72, .13], [ .34, .13,.93]]],
] };

// A back fall begins in the interrupted high read. Open one arm towards
// the brace before the other comes down. Keep the wrist targets outboard
// in the reclining chest frame. The floor solver owns every contact.
const floor = .60 / 1.95, rise = .75 / 1.95;
const fall: Phrase = { lead: 'action', keys: [
  [0,     0,    0,    0,  [.82, [.60, .48,.64], [ .16, .42,.89]], [.84, [.52, .55,.65], [ .16, .39,.91]]],
  [.043, -2.4, -2.8,-1.7, [.86, [.71, .45,.54], [ .29, .52,.80]], [.88, [.59, .64,.49], [ .16, .59,.79]]],
  [.089, -3.1, -5.3,-3.9, [.89, [.93, .15,.33], [ .60, .15,.79]], [.92, [.77, .49,.41], [ .33, .62,.71]]],
  [.139, -1.5, -6.6,-5.1, [.96, [.92,-.39,.01], [ .67,-.44,.60]], [.92, [.89, .17,.42], [ .51, .26,.82]]],
  [.202,   .4, -4.4,-4.3, [.98, [.69,-.61,-.39],[ .39,-.88,.27]], [.87, [.88,-.34,.32], [ .51,-.17,.84]]],
  [.257,  1.7, -2.2,-2.6, [.97, [.59,-.62,-.52],[ .38,-.92,.06]], [.84, [.79,-.57,.21], [ .46,-.49,.74]]],
  [floor,  .4, -1.6,-1.7, [.96, [.59,-.59,-.55],[ .36,-.93,-.04]], [.90, [.76,-.58,-.29], [ .46,-.74,.49]]],
  [rise,   .4, -1.6,-1.7, [.96, [.59,-.59,-.55],[ .36,-.93,-.04]], [.90, [.76,-.58,-.29], [ .46,-.74,.49]]],
  [.52,   2.6,  1.8,-2.4, [.91, [.62,-.55,-.56],[ .33,-.94,.08]], [.86, [.69,-.71,.14], [ .18,-.34,.92]]],
  [.65,   5.8,  4.6,-1.6, [.88, [.68,-.54,-.49],[ .37,-.89,.27]], [.91, [.61,-.64,.46], [-.05, .01,1  ]]],
  [.77,   6.4,  4.1,  .8, [.77, [.70,-.65,-.30],[ .43,-.64,.64]], [.84, [.68,-.57,.46], [ .23, .11,.97]]],
  [.89,   3.1,  1.9, 1.3, [.73, [.65,-.76,-.04],[ .28,-.28,.92]], [.76, [.65,-.73,.22], [ .23,-.12,.97]]],
  // The actor can still be reclined on the last Down sample. Release
  // to locomotion on the action change, never through the court.
  [1,     0,    0,    0,  [.68, [.57,-.82, .08],[ .27,-.46,.85]], [.70, [.61,-.78,.13], [ .21,-.35,.91]]],
] };

// No observed side on a square knockdown. Keep the high-to-low sweep
// bilateral and leave the choice of a support hand to the contact solver.
const squareFall: Phrase = { keys: fall.keys.map(([t,lean,,,arm]) =>
  [t,lean,0,0,arm,arm] as const) };

// A released handle is an empty reach, never a two-hand pickup. A quick
// steal can already be over at .066. The elbow folds after the ball escapes.
const spill: Phrase = { lead: 'action', keys: [
  [0,     0,    0,    0],
  [.066,  1.3,  1.2,-1.0, [.22, [.43,-.86,.28], [ .11,-.51,.85]], [.24, [.68,-.64,-.35], [ .45,-.24,.86]]],
  [.155,  4.4,  5.8,-3.4, [.63, [.47,-.73,.50], [ .16,-.43,.89]], [.54, [.80,-.48,-.36], [ .59,-.34,.73]]],
  [.235,  7.2,  8.9,-5.9, [.92, [.48,-.68,.56], [ .21,-.18,.96]], [.83, [.87,-.36,-.34], [ .69,-.47,.55]]],
  [.328,  7.7,  9.7,-5.1, [.94, [.55,-.75,.36], [ .14, .07,.99]], [.89, [.90,-.35,-.26], [ .67,-.52,.53]]],
  [.441,  5.3,  6.9,-2.2, [.91, [.59,-.79,.15], [ .04, .23,.97]], [.85, [.84,-.48,-.25], [ .50,-.56,.66]]],
  [.552,  3.5,  3.8,  .6, [.86, [.61,-.79,-.08],[ .06, .24,.97]], [.80, [.74,-.67,-.07], [ .35,-.34,.87]]],
  [.683,  4.5,  1.1, 1.2, [.77, [.65,-.74,-.17],[ .23,-.09,.97]], [.72, [.64,-.74, .21], [ .24,-.05,.97]]],
  [.815,  2.4, -1.5,  .3, [.52, [.60,-.78,-.16],[ .29,-.45,.84]], [.47, [.55,-.80, .24], [ .17,-.15,.97]]],
  // Loose can outlive the lock while the actor turns. End the reach
  // in an open guard so neither hand trails through the turning thigh.
  [.94,    .3,  -.2,   0, [.535,[.64,-.76,-.09],[ .24,-.03,.91]], [.525,[.70,-.73, .21], [ .31, .16,.91]]],
  [1,     0,    0,     0, [.48, [.64,-.76,.065],[ .24, .14,.91]], [.48, [.685,-.74,.14], [ .32, .10,.91]]],
] };

export default { 13: upright, 14: fall, 29: spill } satisfies Phrases;

type Cue = { phrase: Phrase; phase: number; side: Side };

// One reader per athlete, called on every sample, before replacing the
// prior root. The returned side is already anatomical (+1 left).
export function createStaggerCue() {
  let x = 0, y = 0, time = -Infinity, serial = -1, prior = -1;
  let side: Side | undefined, stopped = false;
  return (s: MatchState, p: PlayerState, init: boolean, braceSide?: Side): Cue | undefined => {
    const dt = s.live - time;
    const fresh = init || dt < 0 || dt > .08;
    const lateral = fresh ? 0 : (p.x - x)*p.faceY - (p.y - y)*p.faceX;
    x = p.x; y = p.y; time = s.live;
    const start = fresh || serial !== p.actionSerial || prior !== p.actionId;
    if (start) {
      serial = p.actionSerial;
      prior = p.actionId;
      side = undefined;
      stopped = false;
    }
    const a = p.actionId, phase = p.actionPhase, flags = p.actionFlags;
    if (a !== A.Stun && a !== A.Down && a !== A.Fumble) return;
    if (s.stop?.victim === p.index) stopped = true;
    if (stopped || p.z > .01 || p.air || flags & (F.Airborne | F.ContactActive | F.Ultimate)) return;

    if (a === A.Fumble) {
      if (s.phase !== PlayPhase.Loose || !(flags & F.ReleasePassed) || p.stun || p.down) return;
      if (!side && p.actionSide) side = p.actionSide < 0 ? 1 : -1;
      if (side) return { phrase: spill, phase, side };
      return;
    }

    const other = s.players[p.actionPartner];
    if (a === A.Stun) {
      // Failed lobs also emit 13 and can restart in flight. A true shove
      // moves the root even at zero reported velocity, sometimes back
      // toward the opponent when the court boundary reverses the push.
      if (!other || other.team === p.team || !p.stun || p.down) return;
      if (!side && phase < .37 && Math.abs(lateral) > .004) side = lateral > 0 ? 1 : -1;
      if (side) return { phrase: upright, phase, side };
      return;
    }

    // Do not start on the preceding Block or on a frozen gather. Match
    // the Web poster's .55 s fall, four seconds on court and .45 s rise.
    const poster = !!(flags & F.Poster);
    if (!p.down || (poster ? Math.abs(p.actionSpan-5) : Math.abs(p.actionSpan-1.95)) > .001) return;
    if (start) {
      side = braceSide;
      if (!side && phase < .05 && Math.abs(lateral) > .012) side = lateral > 0 ? 1 : -1;
      if (!side && other && other.team !== p.team && phase < .05) {
        const gap = (other.x-p.x)*p.faceY - (other.y-p.y)*p.faceX;
        if (Math.abs(gap) > .08) side = gap > 0 ? -1 : 1;
      }
    }
    const t = !poster ? phase : phase < .11 ? floor*phase/.11 :
      phase <= .91 ? floor : rise + (1-rise)*(phase-.91)/.09;
    return { phrase: side ? fall : squareFall, phase: t, side: side ?? 1 };
  };
}
