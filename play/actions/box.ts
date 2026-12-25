import type { Phrases } from './score';

// Primary is the rival-side shoulder. Keep that side through the peel.
// The short seal clock reaches 1 before the paired clock starts at F8.
const seal = [2, 4, -1, [.97, [.12,-.95,.29], [-.18,.06,.94]],
                        [.58, [.79,-.56,-.24], [.70,.03,.71]]] as const;

// A block or a board can take over at peak compression. Let the elbow
// receive most of the load so the chest can rise on that very next tick.
const pin = [1.6, 1.5, -.8, [.91, [.32,-.82,-.47], [-.02,.14,.99]],
                            [.60, [.71,-.69,.12], [ .35,.32,.88]]] as const;
const folded = [2, 1.8, -1, [.96, [.29,-.86,-.40], [-.06,.27,.96]],
                            [.71, [.74,-.55,.39], [ .17,.56,.81]]] as const;

// Crossfade only on reciprocal, grounded contact. Normalize paired F8–11
// from age/span, then hold. The driver's moving brace still follows pressure.
export const boxContact = {
  54: { lead: 'action', keys: [
    [0, ...seal],
    [1/3,  1, 6, -2, [.945, [.21,-.97, .08], [-.15,.11,.94]], [.64, [.84,-.49,-.22], [.74,.12,.66]]],
    [2/3, -2, 8, -3, [.94,  [.18,-.98,-.09], [-.22,.34,.94]], [.72, [.89,-.41,-.20], [.72,.25,.65]]],
    [1,   -1, 6, -2, [.94,  [.20,-.97,-.02], [-.19,.21,.94]], [.65, [.83,-.52,-.19], [.61,.31,.73]]],
  ] },
  74: { lead: 'action', keys: [
    [0, ...pin],
    [1/3,   2, 1.9,   -1, [.95, [.32,-.84,-.43], [-.04,.16,.98]], [.65, [.65,-.71,.27], [.18,.52,.83]]],
    [2/3, 2.7, 2.6, -1.4, [.96, [.27,-.89,-.37], [-.07,.37,.92]], [.76, [.67,-.56,.49], [.09,.65,.75]]],
    [1, ...folded],
  ] },
} satisfies Phrases;

export default {
  // Take the lane over the running step. Bring the near wrist in front
  // of the ribs before turning. The far hand opens to balance the check.
  54: { lead: 'action', keys: [
    [0,     0,  0,  0],
    [.14,  .7,-.65,.4, [.51, [.29,-.92,.19], [ .09,-.32,.94]], [.08, [.57,-.81,-.17], [.41,-.38,.84]]],
    [.28,   2, -2,  1, [.65, [.29,-.92,.15], [-.15,-.28,.94]], [.16, [.66,-.73,-.19], [.44,-.31,.84]]],
    [.56,   4,  0,  0, [.88, [.22,-.92,.27], [-.30,-.17,.94]], [.37, [.78,-.57,-.26], [.65,-.25,.72]]],
    [.83,   3,  3, -1, [.94, [.14,-.92,.33], [-.26,-.03,.94]], [.51, [.81,-.50,-.29], [.74,-.11,.66]]],
    [1, ...seal],
  ] },

  // A fallback mark may still be running. A real pin normally enters at
  // phase 1. Keep the inside elbow short and the outside shoulder available.
  74: { lead: 'action', keys: [
    [0,    0, 0,  0],
    [.22,  2, 1, -1, [.24, [.49,-.85,.20], [.12, .07,.99]], [.13, [.65,-.71,-.27], [.40,-.25,.88]]],
    [.58, 2.4, 2, -1.2, [.52, [.55,-.71,.44], [.05, .30,.95]], [.41, [.74,-.67,-.05], [.49, .02,.87]]],
    [1, ...pin],
  ] },

  // Inherit the last folded pin at F8. The shoulder can clear before
  // the near forearm unfolds. A board can interrupt as early as F9.
  75: { lead: 'action', keys: [
    [0, ...folded],
    [8/35, ...folded],
    [9/35,  3,  1, -1, [.97, [.27,-.85,-.43], [-.21,-.26,.94]], [.73, [.74,-.52,.42], [.20,.55,.81]]],
    [11/35, 6, -2,  1, [.96, [.28,-.80,-.52], [-.15,-.34,.92]], [.72, [.83,-.55,.06], [.43,.37,.82]]],
    [13/35, 4, -7,  3, [.85, [.35,-.93, .08], [-.09, .07,.98]], [.69, [.86,-.44,-.26],[.60,.08,.79]]],
    [16/35, 1, -9,  4, [.66, [.78,-.38,.50], [ .38,.46,.80]], [.64, [.74,-.55,-.38],[.56,-.23,.79]]],
    [19/35, 2, -5,  2, [.55, [.72,-.55,.42], [ .26,.58,.77]], [.57, [.63,-.72,-.28],[.41,-.26,.87]]],
    [24/35, 3,  1, -1, [.36, [.57,-.81,.18], [ .12,.31,.94]], [.39, [.51,-.86,.02], [.17, .16,.97]]],
    [29/35, 1,  1,  0, [.12, [.51,-.85,-.11],[ .21,.01,.98]], [.14, [.52,-.76,.39], [.05, .41,.91]]],
    [1,     0,  0,  0],
  ] },
} satisfies Phrases;
