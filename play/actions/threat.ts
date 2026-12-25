import type { Phrases } from './score';

// A held ball has two constrained arms. Work through the shoulders until
// the guide really comes off. The ball hand stays on its own socket.
export default {
  // tt-7658221297922575634 F24–30. Keep the outside shoulder back,
  // eyes over the pocket. The .4 s read can loop at any phase.
  15: { lead: 'hand', keys: [
    [0,    6.1,  6.8, -2.1],
    [.27,  6.6,  7.4, -2.5],
    [.54,  7.0,  8.1, -2.8],
    [.82,  6.4,  7.2, -2.3],
    [1,    6.1,  6.8, -2.1],
  ] },

  // Left jab. Lift off the stepping thigh, then carry the chest across
  // and check there for the defender (B11). Both palms stay in the pocket.
  // Mirror the pocket with the grip. The stepping foot can jab away
  // from it, so the signed action side cannot identify this shoulder.
  16: { lead: 'hand', keys: [
    [0,     6.1,  6.8, -2.1],
    [.11,   4.9,  3.8,  -.7],
    [.235,  1.4, -4.6,  1.8],
    [.315,  2.9, -1.7,   .7],
    [.425,  10.5,  7.6, -5.9],
    [.50,   11.6,  9.6, -7.2],
    [.565,  7.0,  7.1, -4.7],
    [.66,   3.5,  0,   -1.6],
    [.735,  1.5, -3.2,   .1],
    [.87,   2.4, -1.5,  -.3],
    [1,     3.2, -3.2, -1.1],
  ] },

  // Right jab. B04 and C08 both bring the shoulders back before the toe.
  // The shot can interrupt on the load, before the foot comes in.
  17: { lead: 'hand', keys: [
    [0,     6.1,  6.8, -2.1],
    [.105,  4.9,  3.8,  -.7],
    [.22,   1.2,   .6,  1.4],
    [.30,   2.7,  1.7,   .2],
    [.405,  9.2,  8.3, -5.1],
    [.47,   10.9, 10.8, -6.2],
    [.54,   5.3,  8.4, -3.4],
    [.64,   3.5,  2.3, -1.5],
    [.72,   1.8, -2.9,  -.1],
    [.82,   2.5,  -.8,  -.5],
    [1,     3.2, -3.2, -1.1],
  ] },

  // F31–42. Stop the pull-up before takeoff and recover to the pocket.
  18: { lead: 'hand', keys: [
    [0,    6.1,  6.8, -2.1],
    [.15,  8.2,  3.4, -2.8],
    [.29,  4.9,   .4, -1.3],
    [.43,  -.8, -2.3,   .9],
    [.55, -3.7, -3.2,  1.8],
    [.69, -3.1, -2.7,  1.5],
    [.80,  -.5, -2.2,   .2],
    [.92,  4.6,  4.1, -1.3],
    [1,    6.1,  6.8, -2.1],
  ] },

  // Left rip. C06 F0-5 fits after the guide peels. Keep B09's closer
  // right guard as it opens. The next dribble owns the floor and return.
  19: { lead: 'hand', keys: [
    [0,    1.9,  1.6,  1.1],
    [.15,  1.3,  -.2,   .6],
    [.27,  1.7,  1.6,  -.9, undefined, [0,   [.37,-.85, .37], [-.15, .04,.99]]],
    [.36,  4.1,  2.1, -1.9, undefined, [.44, [.37,-.89, .27], [-.16,-.23,.96]]],
    [.51,  6.4,  2.4, -3.1, undefined, [.78, [.36,-.90, .25], [-.16,-.43,.89]]],
    [.65,  6.8,  2.0, -2.8, undefined, [.89, [.35,-.91, .22], [-.12,-.60,.79]]],
    [.80,  6.8,   .7, -2.3, undefined, [.94, [.35,-.94, .09], [-.03,-.75,.66]]],
    [.92,  6.3,  -.3, -1.8, undefined, [.93, [.37,-.93, .02], [ .04,-.82,.57]]],
    [1,    5.8,  -.5, -1.7, undefined, [.90, [.40,-.91,-.10], [ .11,-.85,.51]]],
  ] },

  // Right rip. Reflect the C06 push, with B08's wider left elbow.
  // Leave room for the early pass and the returning guide at .725.
  20: { lead: 'hand', keys: [
    [0,    1.7,  1.6,  1.1],
    [.15,  1.0,  -.4,   .7],
    [.27,   .9,   .5,  -.6, undefined, [0,   [.37,-.81, .45], [-.15, .04,.99]]],
    [.36,  3.6,  1.2, -1.6, undefined, [.41, [.37,-.86, .34], [-.13,-.17,.98]]],
    [.51,  6.2,  2.6, -2.9, undefined, [.82, [.36,-.85, .39], [-.08,-.28,.95]]],
    [.65,  6.5,  2.3, -2.5, undefined, [.95, [.38,-.86, .34], [-.04,-.40,.92]]],
    [.78,  6.5,   .8, -1.9, undefined, [.98, [.38,-.90, .23], [-.08,-.55,.83]]],
    [.91,  6.1,  -.2, -1.7, undefined, [.98, [.40,-.91, .06], [-.08,-.70,.71]]],
    [1,    5.7,  -.4, -1.4, undefined, [.94, [.44,-.89,-.11], [ .02,-.78,.62]]],
  ] },

  // Receive the high pump or low jab, then check the free elbow (C08).
  // Older retreats cross earlier. Let the bounce finish on either side.
  21: { lead: 'hand', keys: [
    [0,    0,    0,    0,  undefined, [0,   [.38,-.89, .24], [-.30, .21,.93]]],
    [.11,  1.7,   .7, -1.7, undefined, [.22, [.43,-.89, .10], [-.24, .03,.97]]],
    [.23,   .7,  3.8, -2.4, undefined, [.60, [.52,-.80,-.29], [-.05,-.24,.97]]],
    [.36, -2.6,  2.3, -1.6, undefined, [.78, [.46,-.77,-.44], [ .06,-.59,.81]]],
    [.49, -2.1, -1.3,   .4, undefined, [.71, [.37,-.86,-.36], [-.08,-.65,.76]]],
    [.59,   .4, -1.8,   .7, undefined, [.45, [.41,-.91,-.08], [-.20,-.38,.90]]],
    [.68,  2.3,  0,     0,  undefined, [0,   [.47,-.87, .17], [-.17,-.23,.96]]],
    [.84,  3.8,  0,     0],
    [.94,  3.3,  0,     0],
    [1,    2.5,  0,     0],
  ] },

  // Pickup fake. A direct entry has a short lift. A shot cancel already
  // arrives high at .26. Recover once and rest through a locked phase 1.
  69: { lead: 'hand', keys: [
    [0,    2.1,  1.5, -1.4],
    [.11,  -.4, -1.8,   .3],
    [.21, -2.6, -4.2,  1.1],
    [.28, -2.3, -4.0,  1.2],
    [.45,   .5, -1.2,   .2],
    [.66,  4.1,  1.0, -2.6],
    [.79,  5.1,  1.3, -3.2],
    [.93,  3.7, -2.0, -1.6],
    [1,    3.2, -3.2, -1.1],
  ] },
} satisfies Phrases;
