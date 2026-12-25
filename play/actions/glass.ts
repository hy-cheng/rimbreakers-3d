import type { Phrase, Phrases } from './score';

// The same .25 s sample is the ceiling of the attempt and the first
// possible secured key. Hands are open until the live catch takes over.
const meet = .25 / .79;
// The grip rotates with the chest. Leave the actual meeting point and
// last lift neutral. Turn around the loaded pocket between them.
const neutral = [0, 0, 0] as const;
const offer = [...neutral,
  [.89, [.29, .81, .51], [-.08, .96, .26]],
  [.86, [.44, .59, .68], [-.25, .93, .27]],
] as const;

// Empty 55 past the cap. Use (p.air - .25) / .25, including when a
// teammate controls the ball. Leave both elbows outside on the way down.
export const missedBoard = {
  lead: 'action',
  keys: [
    [0,      ...offer],
    [.13,   -.5, -1.0,  .95, [.94, [.34, .80, .49], [-.04, .97, .23]], [.91, [.57, .47, .67], [-.14, .91, .39]]],
    [.30,  -.75, -3.05, 2.7, [.96, [.48, .65, .59], [ .02, .94, .35]], [.96, [.74, .14, .65], [ .09, .80, .59]]],
    [.49,     .6, -4.6,  2.8, [.98, [.71, .32, .63], [ .14, .82, .55]], [.99, [.83,-.26, .49], [ .32, .56, .77]]],
    [.68,    2.8, -2.2,   .7, [1,   [.82,-.14, .55], [ .24, .66, .71]], [1,   [.77,-.56, .31], [ .38, .34, .86]]],
    [.85,    5.0,  1.4, -1.0, [1,   [.73,-.49, .47], [ .05, .57, .82]], [1,   [.60,-.75, .29], [ .18, .27, .95]]],
    [1,      6.3,  2.5, -1.5, [1,   [.57,-.69, .44], [-.12, .48, .87]], [1,   [.49,-.84, .23], [ .02, .13, .99]]],
  ],
} satisfies Phrase;

// Held poses leave both palms to the actual incoming ball. A moving
// ground pickup can enter at the secure key without an overhead lift.
export const groundBoard = {
  lead: 'hand',
  keys: [
    [0,     ...neutral],
    [.14,   ...neutral],
    [.30,   .34,  .87, 1.28],
    [.43,   .15,   .4,   .7],
    [.56,   ...neutral],
    [1,     ...neutral],
  ],
} satisfies Phrase;

// 55 -> 41 holds phase zero through the rest of the first jump and
// landing lock. Map catch, first floor and unlock to 0, .60 and 1.
export const putbackReload = {
  lead: 'hand',
  keys: [
    [0,     ...neutral],
    [.10,   ...neutral],
    [.26,   .18,  .58,  .77],
    [.43,   .25,   .8, 1.13],
    [.60,   .48, 1.18, 1.84],
    [.72,   .65,  1.7, 2.32],
    [.85,   .48, 1.38,  1.9],
    [1,     ...neutral],
  ],
} satisfies Phrase;

// The arm shapes describe free motion. The grip, incoming reach, guide
// release and follow-through wrist all have priority over these targets.
export default {
  55: { lead: 'action', keys: [
    // D08's staggered offer. Fold from outside the incoming lane before
    // closing the two hands. The active reach takes priority as it arrives.
    [0,     0,    0,    0,  [.63, [.42,-.77, .48], [-.06, .15, .99]], [.65, [.54,-.69, .48], [ .01, .11, .99]]],
    [.046,   .9,  3.1,  -.5, [.79, [.52,-.64, .58], [.03, .52, .85]], [.76, [.58,-.56, .59], [.05, .61, .78]]],
    [.095,  -.5,  4.6,   .8, [.92, [.73,-.25, .64], [.11, .89, .47]], [.85, [.77,-.31, .57], [.14, .92, .37]]],
    [.154, -2.4,  2.2,  2.3, [.97, [.74, .38, .59], [.04, .99, .09]], [.95, [.78, .30, .55], [.08, .99, .03]]],
    [.221, -1.9, -.75, 1.86, [.97, [.61, .75, .22], [.07, .99,-.13]], [.95, [.69, .69, .23], [.08, .98,-.15]]],
    [.274, -.64, -.44,  .61, [.96, [.33, .87, .41], [-.12, .98, .14]], [.90, [.52, .71, .48], [-.32, .94, .16]]],
    [meet, ...offer],
    // Only a secure advances this clock. Catch first, then draw the
    // elbows in. Give the outlet read room before the bouncing hand leaves.
    [.368,    0,    0,    0, [.45, [.40, .59, .70], [-.21, .94, .27]], [.38, [.48, .39, .79], [-.29, .91, .30]]],
    [.456,  .12,  .45,  .46, [0,   [.50, .06, .86], [-.34, .90, .27]], [0,   [.50,-.06, .86], [-.38, .86, .35]]],
    [.582,   .4, 1.25, 1.65],
    [.701,  .67,  1.3, 2.09],
    [.809,  .32,  .86, 1.26],
    [.917,  .08,  .11,  .17],
    [1,     ...neutral],
  ] },

  41: { lead: 'hand', keys: [
    // GroundBoard into PutRelease. Retain the loaded pocket as the
    // shoulders start up. The second lift starts on the .208 sample.
    [0,     ...neutral],
    [.065,  .18,  .37,  .65],
    [.132,   .4,  .58, 1.12],
    [.189,  .29,  .65,  .87],
    [.208,  .18,  .44,  .47, [0,   [.32,-.56, .76], [-.21, .93, .30]], [0,   [.49,-.46, .74], [-.46, .81, .36]]],
    // The guide can peel here. The live grip rotates the carrying arm
    // and the release solver retains its wrist into the first free pose.
    [.264,    0,    0,    0, [.30, [.32,-.23, .92], [-.19, .95, .25]], [.39, [.52,-.14, .84], [-.42, .86, .31]]],
    [.326,    0,    0,    0, [.65, [.30, .21, .93], [-.15, .97, .19]], [.75, [.58, .05, .81], [-.29, .90, .33]]],
    [.379,    0,    0,    0, [.89, [.27, .48, .83], [-.11, .96, .26]], [.93, [.65, .15, .74], [-.12, .91, .40]]],
    // Last held .4167, first independent ball .4340. The shooting arm
    // finishes opening after separation while the other elbow softens.
    [.417,    0,    0,    0, [.97, [.23, .67, .71], [-.10, .95, .30]], [.96, [.67, .21, .71], [ .02, .90, .44]]],
    [.434,    0,    0,    0, [1,   [.21, .73, .65], [-.09, .95, .31]], [.97, [.68, .22, .70], [ .08, .89, .45]]],
    [.504, -1.6, -1.9,  2.6, [1,   [.18, .84, .51], [-.08, .94, .34]], [.99, [.70, .16, .70], [ .20, .85, .49]]],
    [.597, -1.5, -2.0,  5.1, [.98, [.21, .86, .47], [-.12, .95, .29]], [.98, [.72,-.11, .69], [ .20, .73, .65]]],
    [.704,   .5,   .3,  2.9, [.98, [.33, .71, .62], [-.23, .94, .25]], [.94, [.67,-.44, .60], [ .09, .54, .84]]],
    [.784,  2.7,  1.9,  1.1, [.95, [.49, .36, .79], [-.26, .93, .26]], [.92, [.55,-.71, .44], [-.06, .26, .96]]],
    [.830,  4.4,  2.5,  -.2, [.92, [.57, .02, .82], [-.25, .88, .41]], [.86, [.49,-.81, .33], [-.11, .04, .99]]],
    [.888,  5.8,  1.6, -1.4, [.85, [.54,-.43, .72], [-.21, .72, .66]], [.74, [.42,-.90, .10], [-.03,-.25, .97]]],
    [.948,  3.0,  -.4,  -.6, [.67, [.45,-.73, .51], [-.13, .38, .92]], [.53, [.36,-.93,-.09], [ .08,-.46, .88]]],
    [1,     0,    0,    0,  [.35, [.39,-.88, .27], [ .02,-.07, .99]], [.33, [.34,-.93,-.12], [ .11,-.57, .81]]],
  ] },
} satisfies Phrases;
