import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { hasDoubleHelix } from '../../../../src/render/abilities';
import type { Side } from '../../../../src/render/toon/roster';
import type { Phrase } from './score';

// UL_Luana_v1 at 30 Hz. Keep this variant out of the shared action table.
// The primary arm carries and shoots. Read the side from doubleSpinCue.
const ready = 78;
export const doubleSpinFade: Phrase = {
  keys: [
    // Press outside the knee. The same hand reaches over the free bounce.
    [0,        0,    0,    0,   [0,   [.34,-.91,.22], [-.11,-.35,.93]], [0,   [.43,-.88,-.19], [.10,-.53,.84]]],
    [2/ready,  2.8,  4.6, -2.1, [.33, [.34,-.91,.21], [-.16,-.42,.89]], [.27, [.48,-.83,-.28], [.14,-.62,.77]]],
    [6/ready,  6.5,  9.3, -4.6, [.94, [.30,-.82,.49], [-.08,-.69,.72]], [.72, [.53,-.77,-.36], [.21,-.57,.80]]],
    [9/ready,  8.2, 11.1, -4.1, [.97, [.32,-.55,.77], [-.06,-.41,.91]], [.79, [.54,-.76,-.38], [.15,-.44,.88]]],
    [12/ready, 8.7, 10.3, -2.8, [.96, [.44,-.32,.84], [-.07,-.36,.93]], [.80, [.49,-.79,-.37], [.06,-.28,.96]]],

    // Pull against the ribs over the opposite support. Keep the guide
    // off the pocket through the split and let it close on the reversal.
    [17/ready, 7.4, 12.5,  2.4, [.94, [.68,-.53,.50], [-.68, .25,.69]], [.77, [.43,-.87,-.24], [-.09,-.36,.93]]],
    [21/ready, 5.2, 11.8,  3.7, [.95, [.57,-.77,.29], [-.60, .32,.74]], [.79, [.45,-.89,-.09], [-.13,-.31,.94]]],
    [26/ready, 1.2,  9.8,  2.1, [.94, [.42,-.90,.12], [-.41, .12,.90]], [.81, [.50,-.85, .15], [-.20,-.06,.98]]],
    [28/ready,-1.6,  8.6,   .7, [.94, [.36,-.92,.16], [-.39, .06,.92]], [.84, [.46,-.86, .22], [-.29, .11,.95]]],
    [30/ready,-1.1,  5.7,  -.8, [.95, [.34,-.91,.23], [-.45, .04,.89]], [.89, [.41,-.86, .30], [-.41, .17,.89]]],
    [33/ready,  .8,   .1, -2.4, [.95, [.32,-.90,.30], [-.52, .04,.85]], [.95, [.34,-.87, .36], [-.51, .10,.85]]],

    // Counterturn. Compress again before the replant and raise the ball
    // only as the base opens. The opposite shoulder now leads the hips.
    [38/ready, 4.6, -4.4, -3.2, [.95, [.38,-.91,.16], [-.54, .13,.83]], [.95, [.32,-.89, .31], [-.52, .08,.85]]],
    [42/ready, 7.3, -7.6, -1.5, [.96, [.40,-.90,.16], [-.55, .18,.82]], [.96, [.36,-.89, .27], [-.49, .16,.86]]],
    [45/ready, 8.6,-10.4,   .8, [.96, [.39,-.87,.30], [-.53, .02,.85]], [.96, [.37,-.83, .42], [-.50, .04,.86]]],
    [48/ready, 6.9, -9.3,  2.6, [.97, [.39,-.83,.40], [-.52, .32,.79]], [.97, [.40,-.79, .47], [-.49, .37,.79]]],
    [50/ready, 3.7,-11.2,  3.8, [.98, [.38,-.77,.51], [-.44, .71,.55]], [.98, [.44,-.69, .58], [-.49, .69,.53]]],
    [53/ready,-2.4,-10.3,  4.3, [.99, [.30,-.24,.92], [-.40, .91,.09]], [.98, [.42,-.10, .90], [-.40, .91,.12]]],

    // Lean away, open the guide and release before the apex. The guide
    // stays high and empty as the strong wrist folds over the shot.
    [56/ready,-6.9, -7.5,  5.0, [1,   [.24,-.04,.97], [-.34, .93,.13]], [.99, [.38, .12, .92], [-.37, .92,.14]]],
    [58/ready,-8.1, -5.4,  5.6, [1,   [.22, .10,.97], [-.28, .95,.15]], [1,   [.34, .19, .92], [-.31, .94,.14]]],
    [60/ready,-8.6, -5.0,  5.8, [1,   [.18, .28,.94], [-.23, .95,.21]], [1,   [.32, .34, .88], [-.26, .95,.18]]],
    [62/ready,-8.3, -4.6,  5.3, [1,   [.14, .61,.78], [-.10, .86,.50]], [1,   [.30, .48, .83], [-.18, .93,.32]]],
    [64/ready,-7.4, -3.5,  4.7, [1,   [.13, .73,.67], [-.04, .84,.54]], [1,   [.33, .57, .75], [-.12, .91,.40]]],
    [68/ready,-5.6, -1.9,  3.8, [.99, [.17, .69,.70], [-.08, .84,.54]], [.97, [.36, .56, .75], [-.14, .92,.36]]],

    // Let both elbows yield before the rear shoe takes the landing.
    [71/ready,-2.4, -1.1,  2.4, [.95, [.22, .50,.84], [-.16, .90,.41]], [.92, [.39, .39, .83], [-.21, .94,.27]]],
    [73/ready, 1.7,   .5,  1.1, [.88, [.28, .06,.96], [-.24, .96,.16]], [.84, [.42,-.04, .91], [-.30, .95,.11]]],
    [75/ready, 4.6,  2.3,  -.9, [.60, [.34,-.51,.79], [-.32, .93,.17]], [.55, [.44,-.63, .64], [-.34, .91,.23]]],
    [76.5/ready,2.8, 1.4,  -.6, [.27, [.36,-.81,.46], [-.31, .68,.66]], [.24, [.42,-.83, .37], [-.30, .57,.76]]],
    [78/ready, 0,    0,    0,   [0,   [.36,-.89,.28], [-.18, .29,.94]], [0,   [.42,-.90, .04], [-.20, .24,.95]]],
  ],
};

// The bridge reports UltimateExec in Tell and Shot. FinishAge advances
// across both, including the five frames after actionPhase saturates.
// A reflected input tape swaps anatomy once. Changing cameras does not.
export function doubleSpinCue(s: MatchState, p: PlayerState, reflectedTape = false) {
  if (p.actionId !== A.UltimateExec || !(p.actionFlags & F.Ultimate) ||
      s.owner !== p.index || s.caller !== p.index || !hasDoubleHelix(p.ultName) ||
      s.stop || s.blocked || s.rimHit || s.oop ||
      (s.phase !== P.Tell && !(s.phase === P.Shot && s.ultimate))) return;

  const frame = p.actionAge * 30;
  const epsilon = .0001; // Float32 age accumulates a small error at the authored marks.
  if (!Number.isFinite(frame) || frame < 0 || frame > ready + epsilon) return;
  // Native FadeSide mirrors the full take for Ari. actionSide records
  // the incoming hand and the ball changes lateral sign during the turn.
  const side: Side = (p.ultName === 'Mirage') !== reflectedTape ? 1 : -1;
  const released = frame >= 62 - epsilon;
  return {
    phrase: doubleSpinFade, side, phase: Math.min(1, frame / ready),
    held: !released && (frame <= 2 + epsilon || frame >= 9 - epsilon),
    both: frame >= 33 - epsilon && frame <= 58 + epsilon,
    released,
  };
}
