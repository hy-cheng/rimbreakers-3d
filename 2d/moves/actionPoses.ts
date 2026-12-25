import { tripleFootwork } from '../tripleFootwork';
import { ballScale, lineupScale } from '../ballSize';
import { ease } from '../easing';
import { jumpHook } from './jumpHook';
import type { Arm, Leg } from '../body';
import type { Mood } from '../cast';

export interface WebActionPoseInput {
  actionId: WebActionKey;
  /** Normalized action clock, including the follow-through. */
  phase: number;
  /** Actor's left (-1) or right (+1). Explicit L/R actions take precedence. */
  side: -1 | 0 | 1;
  view: 'front' | 'side' | 'back';
  airborne: boolean;
  /** Height above the court in metres. The camera already translates the root. */
  z: number;
  /** The loose rebound clock stops at the apex even while jump time advances. */
  jumpTime?: number;
  secured?: boolean;
  actorHeight?: number;
  ballZ?: number;
}

export interface ActionPoseResult {
  hip: number;
  lean: number;
  twist: number;
  tilt: number;
  squish: number;
  mood: Mood;
  rear: Arm;
  front: Arm;
  left: Leg;
  right: Leg;
  /** Anatomical hand, before camera projection or the rig's final dir flip. */
  ballHand?: 'left' | 'right' | 'both';
  /** Local ball center as a two-hand carry opens into a dribble. */
  grip?: [number, number];
}

// Draw on the positive side, then mirror the entire skeleton, including sockets.
// Arm heights are relative to the hip. Legs use the rig's floor coordinates,
// so a planted ankle stays at -5 through a dip or a shoulder fake.
type Body = [hip: number, lean: number, twist: number, tilt: number, squish: number];
type Feet = [trail: Leg, lead: Leg, inFlight?: boolean];
interface Beat {
  at: number;
  body: Body;
  lead: Arm;
  off: Arm;
  feet: Feet;
  grip?: 'lead' | 'both';
  mood?: Mood;
  /** Forward extension in profile, foreshortened in the other two views. */
  reach?: [lead: number, off: number];
}

function beat(at: number, body: Body, lead: Arm, off: Arm, feet: Feet,
  details: Pick<Beat, 'grip' | 'mood' | 'reach'> = {}): Beat {
  return { at, body, lead, off, feet, ...details };
}

const wide: Feet = [[-18, -21, -25, -5, 0], [19, -22, 24, -5, 0]];
const pivot: Feet = [[-14, -21, -17, -5, 0], [19, -22, 18, -5, 0]];
const plant: Feet = [[-13, -23, -19, -5, 0], [15, -23, 14, -5, 0]];
const split: Feet = [[-10, -27, -28, -17, -.78], [23, -43, 16, -23, .56], true];
const float: Feet = [[-11, -26, -18, -10, -.42], [14, -29, 10, -11, .28], true];
const tuck: Feet = [[-17, -32, -26, -16, -.63], [19, -34, 24, -17, .48], true];
const swing: Feet = [[-8, -28, -26, -20, -.95], [14, -28, 2, -12, -.44], true];

const catchReset = beat(1, [-37, .16, .87, -.1, .035],
  [23, -12, 22, 2, 'open', -1.6], [-10, -10, 4, -3, 'open', 1.4], pivot,
  { grip: 'both', reach: [4, 8] });
const guard = beat(0, [-35, .12, .97, -.07, .04],
  [26, -16, 39, -9, 'open', 2.04], [-25, -15, -38, -9, 'open', -2.09], wide);
const lunge = beat(.56, [-43, .43, .8, -.24, -.015],
  [33, -31, 42, -47, 'open', .59], [-10, -11, -26, -5, 'open', -1.97],
  [[-8, -24, -25, -15, -.78], [24, -25, 30, -5, 0]], { mood: 'shock', reach: [12, -5] });
const overstep = beat(1, [-34, .46, .74, -.05, .06],
  [34, -21, 48, -30, 'open', 1], [-15, -19, -33, -20, 'open', -1.53],
  [[-8, -20, -20, -9, -.52], [25, -20, 34, -5, 0]], { mood: 'shock', reach: [12, -3] });

const post = beat(0, [-37, -.12, .83, .08, .034],
  [21, -14, 25, 1, 'open', 2.85], [-24, -17, -31, -30, 'open', -.69], wide,
  { grip: 'lead', reach: [8, -5] });
const gather = beat(0, [-39, .19, .85, -.15, .045],
  [19, -11, 19, -19, 'open', -1.1], [-12, -9, 0, -16, 'open', 1.21], plant,
  { grip: 'both', reach: [8, 12] });
const layup = [
  gather,
  beat(.34, [-45, .22, .77, -.17, -.012],
    [26, -19, 30, -35, 'open', .57], [-8, -11, 8, -23, 'open', .99],
    [[-9, -25, -20, -9, -.47], [23, -37, 16, -17, .39], true], { grip: 'lead', reach: [13, 14] }),
  beat(.73, [-49, .1, .79, -.21, -.038],
    [27, -39, 36, -56, 'open', .72], [-22, -16, -36, -20, 'open', -1.23], split,
    { grip: 'lead', reach: [16, -4] }),
  beat(1, [-47, .07, .85, -.16, -.01],
    [26, -39, 32, -55, 'flick', .17], [-22, -13, -29, 1, 'open', -2.55], swing,
    { grip: 'lead', reach: [15, -3] }),
];

const hammer = beat(.77, [-49, .17, .81, -.23, -.032],
  [22, -41, 24, -59, 'open', .43], [-22, -19, -36, -10, 'open', -2.19], split,
  { grip: 'lead', mood: 'roar', reach: [12, -4] });
const follow = beat(1, [-46, .28, .86, -.08, .021],
  [28, -33, 39, -43, 'fist', 1.42], [-16, -12, -27, 0, 'open', -2.45], swing,
  { grip: 'lead', mood: 'roar', reach: [16, -6] });
const twoUp = beat(.65, [-49, -.05, .93, -.17, -.034],
  [16, -42, 11, -60, 'open', -.52], [-14, -42, -9, -60, 'open', .52], tuck,
  { grip: 'both', mood: 'roar', reach: [9, 11] });
const flush = beat(.85, [-48, .2, .96, -.13, -.01],
  [23, -39, 22, -55, 'fist', .79], [-4, -40, 2, -55, 'fist', .92], swing,
  { grip: 'both', mood: 'roar', reach: [15, 17] });
const hang = beat(1, [-48, .08, .99, -.06, -.022],
  [18, -41, 17, -58, 'fist', .5], [-9, -42, -4, -58, 'fist', .62],
  [[-3, -27, -15, -12, -.48], [19, -30, 23, -11, .21], true],
  { grip: 'both', mood: 'roar', reach: [12, 14] });

const brace = beat(0, [-39, .05, .99, -.06, .036],
  [16, -12, -4, -22, 'fist', -1.07], [-15, -13, 5, -26, 'fist', .94], wide,
  { reach: [8, 10] });
const showHands = beat(0, [-43, .17, .94, -.09, .006],
  [23, -21, 26, -32, 'open', -.23], [-21, -19, -5, -31, 'open', .32], plant,
  { reach: [16, 22] });
const chin = beat(1, [-38, .13, .98, -.05, .056],
  [26, -15, 13, -25, 'open', -.9], [-22, -15, -6, -25, 'open', .9], wide,
  { grip: 'both', reach: [9, 11] });

const floorRecovery: Beat[] = [
  beat(.46, [-11, -1.49, .9, -.96, .08],
    [-10, -12, 6, -14, 'open', 1.5], [-42, 4, -60, 5, 'open', -1.5],
    [[17, -12, 39, -9, -1.1], [27, -8, 51, -7, -1.25]], { mood: 'dizzy' }),
  beat(.78, [-11, -1.49, .9, -.96, .04],
    [-10, -12, 6, -14, 'open', 1.5], [-42, 4, -60, 5, 'open', -1.5],
    [[17, -12, 39, -9, -1.1], [27, -8, 51, -7, -1.25]], { mood: 'dizzy' }),
  beat(.86, [-13, -.51, .92, .29, .04],
    [8, -24, 24, -18, 'open', 1.6], [-30, -9, -36, 7, 'open', -2.4],
    [[9, -28, 25, -6, 0], [26, -12, 47, -7, -.9]], { mood: 'dizzy' }),
  beat(.935, [-24, .52, .9, -.26, .11],
    [29, -12, 34, 6, 'open', 2.5], [-12, -7, -18, 17, 'open', -2.6],
    [[-12, -12, -26, -6, .2], [23, -23, 24, -5, 0]], { mood: 'dizzy' }),
  { ...guard, at: 1 },
];

const clips = {
  DefenderBite: [guard, lunge, overstep],
  DefenderRecover: [
    { ...overstep, at: 0 },
    beat(.42, [-32, -.22, .87, .16, .082],
      [21, -12, 36, -9, 'open', 1.9], [-28, -23, -39, -35, 'open', -.71],
      [[-22, -20, -28, -5, 0], [15, -24, 19, -12, .4]], { reach: [3, 7] }),
    { ...guard, at: 1 },
  ],

  // Keep the bar outside the hip. The other palm calls above the head.
  ElbowSeal: [
    beat(0, [-38, -.11, .85, .05, .031],
      [23, -24, 28, -40, 'open', .41], [-26, -14, -39, -22, 'open', -1.24], wide,
      { reach: [12, -7] }),
    beat(.55, [-35, -.2, .78, .12, .053],
      [21, -36, 28, -54, 'open', .25], [-31, -16, -43, -26, 'open', -1.07],
      [[-21, -21, -25, -5, 0], [17, -20, 24, -5, 0]], { reach: [14, -10] }),
    beat(1, [-37, -.16, .82, .09, .039],
      [24, -31, 24, -48, 'open', -.25], [-28, -14, -42, -23, 'open', -1.27], wide,
      { reach: [10, -8] }),
  ],
  PostBackDown: [
    post,
    beat(.24, [-35, .07, .79, -.13, .063],
      [26, -12, 32, 5, 'open', 2.92], [-20, -14, -28, -26, 'open', -.77], wide,
      { grip: 'lead', reach: [10, -4] }),
    beat(.52, [-33, -.33, .72, .19, .079],
      [19, -18, 25, -4, 'open', 2.6], [-33, -21, -39, -34, 'fist', -.57],
      [[-21, -20, -25, -5, 0], [13, -18, 24, -5, 0]], { grip: 'lead', reach: [8, -9] }),
    { ...post, at: 1 },
  ],
  PostDropStep: [
    post,
    beat(.38, [-33, -.19, .58, .2, .06],
      [12, -9, 3, -14, 'open', -1.21], [-24, -14, -16, -13, 'open', 1.27],
      [wide[0], [13, -25, 4, -14, -.57]], { grip: 'both', reach: [8, 11] }),
    beat(.71, [-35, .31, .73, -.19, .045],
      [30, -12, 30, -22, 'open', -.58], [-4, -11, 11, -18, 'open', 1.13],
      [[-11, -19, -25, -5, 0], [24, -21, 33, -5, 0]], { grip: 'both', reach: [10, 14] }),
    beat(1, [-42, .23, .92, -.14, .004],
      [26, -23, 23, -37, 'open', -.31], [-10, -18, 4, -32, 'open', .87],
      [[-9, -26, -14, -12, -.48], [22, -23, 33, -5, 0]], { grip: 'both', reach: [9, 13] }),
  ],
  Fadeaway: [
    gather,
    beat(.28, [-41, .08, .56, -.19, .024],
      [14, -18, 7, -33, 'open', -.44], [-19, -19, -12, -32, 'open', .53], pivot,
      { grip: 'both', reach: [11, 13] }),
    beat(.66, [-48, -.37, .84, .05, -.033],
      [12, -38, 15, -56, 'flick', .21], [-24, -32, -12, -46, 'open', .7],
      [[-16, -27, -26, -12, -.61], [23, -36, 38, -25, .72], true],
      { grip: 'lead', reach: [16, 12] }),
    beat(1, [-46, -.27, .94, .04, -.006],
      [14, -34, 24, -48, 'flick', .65], [-28, -19, -35, -29, 'open', -.58],
      [[-14, -26, -20, -9, -.36], [21, -29, 31, -14, .39], true],
      { grip: 'lead', reach: [19, -2] }),
  ],

  Layup_L: layup,
  Layup_R: layup,
  EuroStep: [
    gather,
    beat(.3, [-35, -.33, .81, .16, .052],
      [5, -12, -7, -21, 'open', -1.07], [-31, -16, -26, -24, 'open', .63],
      [[-24, -23, -32, -5, 0], [9, -27, 17, -15, .59]], { grip: 'both', reach: [11, 8] }),
    beat(.65, [-36, .36, .72, -.21, .038],
      [30, -20, 30, -34, 'open', -.31], [-2, -17, 11, -29, 'open', .83],
      [[-9, -23, -23, -14, -.6], [24, -21, 30, -5, 0]], { grip: 'both', reach: [9, 12] }),
    { ...layup[2], at: 1 },
  ],
  ScoopLayup: [
    gather,
    beat(.36, [-42, .33, .73, -.21, .018],
      [17, -8, 37, 4, 'open', 1.4], [-17, -21, -23, -32, 'open', -1.02], swing,
      { grip: 'lead', reach: [13, -6] }),
    beat(.68, [-46, .31, .77, -.19, -.01],
      [34, -16, 51, -22, 'open', .93], [-15, -17, -30, -18, 'open', -1.54], split,
      { grip: 'lead', reach: [19, -6] }),
    beat(1, [-47, .19, .84, -.22, -.016],
      [31, -29, 43, -42, 'flick', -.38], [-20, -14, -31, -4, 'open', -2.28], swing,
      { grip: 'lead', reach: [18, -6] }),
  ],
  Floater: [
    gather,
    beat(.41, [-46, .09, .88, -.19, -.012],
      [21, -28, 19, -44, 'open', .11], [-17, -16, -4, -29, 'open', .73], tuck,
      { grip: 'lead', reach: [12, 10] }),
    beat(.69, [-50, -.03, .91, -.2, -.043],
      [16, -43, 16, -62, 'flick', -.17], [-23, -15, -35, -13, 'open', -1.74], float,
      { grip: 'lead', reach: [9, -2] }),
    beat(1, [-47, .02, .94, -.13, -.009],
      [21, -38, 25, -53, 'flick', .64], [-21, -12, -29, 1, 'open', -2.4], float,
      { grip: 'lead', reach: [13, -2] }),
  ],
  Putback: [
    beat(0, [-41, .15, .88, -.24, .028],
      [24, -28, 32, -41, 'open', .23], [-15, -29, -1, -40, 'open', .75], plant,
      { reach: [12, 15] }),
    beat(.32, [-47, .29, .86, -.25, -.021],
      [30, -35, 38, -49, 'open', .15], [0, -40, 14, -53, 'open', .83], split,
      { grip: 'both', reach: [13, 18] }),
    { ...twoUp, at: .58 },
    { ...flush, at: .76 },
    beat(1, [-44, .31, .92, -.08, .025],
      [30, -24, 37, -34, 'open', 1.33], [-8, -23, 6, -32, 'open', 1.18], tuck,
      { mood: 'roar', reach: [14, 20] }),
  ],
  Dunk_OneHand: [
    gather,
    beat(.39, [-46, -.09, .78, -.17, -.021],
      [29, -29, 39, -44, 'open', .58], [-25, -20, -38, -26, 'open', -1.13], split,
      { grip: 'lead', mood: 'roar', reach: [7, -5] }),
    hammer, follow,
  ],
  Dunk_TwoHand: [
    gather,
    beat(.32, [-45, -.13, .93, -.09, -.01],
      [20, -28, 9, -42, 'open', -.64], [-22, -28, -11, -42, 'open', .64], tuck,
      { grip: 'both', reach: [6, 8] }),
    twoUp, flush, hang,
  ],
  Dunk_Tomahawk: [
    gather,
    beat(.26, [-45, -.13, .78, -.16, -.015],
      [23, -35, 17, -51, 'open', -.23], [-22, -20, -26, -34, 'open', -.21], split,
      { grip: 'lead', reach: [9, 4] }),
    beat(.55, [-49, -.36, .69, .07, -.041],
      [-8, -42, -26, -46, 'open', -1.22], [-13, -14, 3, -9, 'open', 1.91],
      [[-7, -28, -26, -24, -1.08], [23, -43, 19, -24, .49], true],
      { grip: 'lead', mood: 'roar', reach: [-16, 17] }),
    hammer, follow,
  ],
  Dunk_Windmill: [
    { ...hammer, at: 0, body: [-43, .12, .84, -.14, .015], feet: plant },
    beat(.43, [-47, -.16, .72, -.08, -.019],
      hammer.lead, [-26, -25, -38, -38, 'open', -.71], swing,
      { grip: 'lead', mood: 'roar', reach: [12, -6] }),
    hammer, follow,
  ],
  Dunk_AlleyOop: [
    beat(0, [-40, .26, .81, -.26, .028],
      [25, -18, 39, -25, 'open', 1], [-19, -11, -20, 2, 'open', -2.26], plant,
      { reach: [13, -4] }),
    beat(.34, [-48, .15, .84, -.26, -.032],
      [27, -38, 35, -55, 'open', -.09], [-6, -40, 7, -54, 'open', .75], split,
      { reach: [14, 17] }),
    beat(.5, [-46, -.16, .79, -.14, -.005],
      [20, -34, 15, -48, 'open', -.54], [-16, -35, -5, -48, 'open', .61], tuck,
      { grip: 'both', reach: [8, 10] }),
    { ...twoUp, at: .7 }, flush, hang,
  ],

  ScreenSet: [
    brace,
    beat(.5, [-36, .13, .96, -.1, .063],
      [18, -10, -3, -21, 'fist', -1.07], [-14, -12, 7, -23, 'fist', .95],
      [[-20, -20, -25, -5, 0], [21, -21, 24, -5, 0]], { reach: [9, 11] }),
    { ...brace, at: 1 },
  ],
  ScreenRoll: [
    brace,
    beat(.38, [-35, .24, .61, -.22, .056],
      [24, -13, 20, -23, 'fist', -.44], [-15, -13, -5, -17, 'fist', .98],
      [wide[0], [13, -26, 9, -13, -.53]], { reach: [8, 9] }),
    beat(.73, [-39, .37, .75, -.2, .015],
      [32, -21, 43, -33, 'open', .8], [-16, -14, -21, -2, 'fist', -2.37],
      [[-9, -21, -25, -5, 0], [23, -30, 25, -12, .29]], { reach: [16, -5] }),
    beat(1, [-42, .25, .86, -.12, .005],
      [26, -25, 34, -39, 'open', .47], [-9, -16, 4, -26, 'open', 1],
      [[-11, -25, -29, -16, -.8], [20, -24, 23, -5, 0]], { reach: [15, 20] }),
  ],
  ScreenPop: [
    brace,
    beat(.46, [-42, -.27, .78, .14, -.01],
      [19, -17, 31, -26, 'open', .98], [-26, -18, -37, -28, 'open', -.96],
      [[-22, -26, -31, -12, -.49], [11, -24, 24, -5, 0]], { reach: [8, 3] }),
    beat(.8, [-36, -.07, .98, .03, .051],
      [23, -19, 22, -34, 'open', -.17], [-23, -20, -17, -34, 'open', .36],
      [[-21, -21, -31, -5, 0], [12, -25, 11, -10, .31]], { reach: [14, 16] }),
    { ...showHands, at: 1 },
  ],
  // The shoulders hit first. The shoes take a moment to get the news.
  LaidOut: [
    guard,
    beat(.09, [-47, -.28, .98, .25, -.06],
      [16, -32, 26, -48, 'open', .6], [-26, -28, -38, -40, 'open', -.8],
      [[-9, -26, -12, -7, 0], [17, -25, 22, -8, -.3]], { mood: 'shock' }),
    beat(.21, [-27, -1.04, .93, -.47, 0],
      [-6, -32, 9, -40, 'open', .9], [-39, -16, -51, -28, 'open', -.8],
      [[14, -39, 31, -30, -.9], [22, -23, 43, -13, -.6]], { mood: 'shock' }),
    beat(.3, [-11, -1.49, .85, -.94, .15],
      [-12, -20, -18, -36, 'open', .2], [-43, 3, -62, 5, 'open', -1.6],
      [[-2, -33, -7, -55, -.3], [15, -32, 24, -52, .2]], { mood: 'shock' }),
    beat(.39, [-18, -1.36, .94, -.64, -.03],
      [-10, -20, 3, -29, 'open', 1], [-43, 1, -60, -7, 'open', -1.1],
      [[10, -37, 19, -56, -.6], [24, -27, 43, -37, -.9]], { mood: 'dizzy' }),
    ...floorRecovery,
  ],
  Posterized: [
    beat(0, [-45, -.14, .94, -.16, 0],
      [13, -42, 18, -60, 'open', .3], [-19, -40, -16, -57, 'open', -.3], plant, { mood: 'shock' }),
    beat(.13, [-42, -.68, .97, -.3, -.04],
      [8, -24, 22, -40, 'open', 1], [-34, -29, -51, -20, 'open', -1.8],
      [[-8, -20, -21, -8, .5], [21, -38, 34, -22, -.8]], { mood: 'shock' }),
    beat(.26, [-33, -1.14, .91, -.65, 0],
      [-18, -39, -31, -50, 'open', -.8], [-18, 5, 1, 10, 'open', 2.1],
      [[10, -50, 28, -59, -.6], [25, -30, 39, -15, -.9]], { mood: 'shock' }),
    beat(.39, [-12, -1.5, .91, -.94, .14],
      [-8, -17, 8, -26, 'open', 1.2], [-42, 3, -59, 6, 'open', -1.5],
      [[14, -24, 32, -17, -.6], [19, -31, 30, -49, -.2]], { mood: 'dizzy' }),
    ...floorRecovery,
  ],
  ScreenHit: [
    guard,
    beat(.26, [-39, -.45, .71, .32, .067],
      [16, -25, 31, -32, 'open', 1.12], [-34, -22, -46, -34, 'open', -.7],
      [[-13, -22, -23, -5, 0], [22, -28, 33, -15, .58]], { mood: 'shock', reach: [12, -4] }),
    beat(.6, [-30, -.3, .83, .21, .087],
      [20, -13, 33, -4, 'open', 2.2], [-31, -15, -45, -10, 'open', -1.97],
      [[-19, -16, -30, -5, 0], [19, -17, 28, -5, 0]], { mood: 'dizzy' }),
    { ...guard, at: 1 },
  ],
  // The bridge uses Stun for a contact stumble.
  Stun: [
    guard,
    beat(.37, [-32, .5, .76, .1, .072],
      [34, -11, 45, 3, 'open', 2.39], [-11, -25, -27, -33, 'open', -1.11],
      [[-10, -21, -26, -16, -.91], [17, -17, 14, -5, 0]], { mood: 'shock', reach: [12, -7] }),
    beat(.68, [-28, .35, .89, .25, .093],
      [31, -5, 38, 12, 'open', 2.96], [-17, -11, -29, 0, 'open', -2.46],
      [[-12, -16, -17, -5, 0], [21, -16, 32, -5, 0]], { mood: 'dizzy', reach: [11, 5] }),
    { ...guard, at: 1, mood: 'dizzy' },
  ],
  ReboundGrab: [
    beat(0, [-36, .21, .94, -.2, .035],
      [25,-18,22,-34,'open',.12], [-18,-11,-26,-25,'open',-.25], pivot),
    beat(.17, [-45, .11, .88, -.26, -.015],
      [22,-33,19,-50,'open',-.15], [-21,-26,-20,-42,'open',.17], float),
    beat(.32, [-48, .13, .92, -.3, -.025],
      [16,-37,17,-53,'open',-.1], [-16,-35,-9,-50,'open',.32],
      [[-8,-27,-16,-10,.35],[15,-30,9,-14,.56],true]),
    beat(.48, [-47, .07, .88, -.19, -.01],
      [18,-36,13,-51,'open',-.4], [-17,-36,-7,-49,'open',.45],
      [[-8,-26,-15,-10,.31],[16,-31,8,-14,.51],true], {grip:'both'}),
    beat(.68, [-42, .16, .82, -.18, .01],
      [24,-21,15,-34,'open',-.5], [-20,-19,-8,-31,'open',.6], float,
      {grip:'both',reach:[8,9]}),
    beat(.84, [-33, .24, .91, -.14, .055],
      [25,-16,15,-28,'open',-.6], [-19,-15,-7,-27,'open',.55], wide,
      {grip:'both',reach:[8,10]}),
    chin,
  ],
  CatchBall: [
    showHands,
    beat(.26, [-42, .24, .86, -.13, .023],
      [27, -19, 34, -26, 'open', -.34], [-4, -21, 13, -25, 'open', .61], plant,
      { grip: 'both', reach: [18, 22] }),
    beat(.57, [-39, .02, .94, .02, .05],
      [23, -11, 15, -19, 'open', -.79], [-18, -11, -4, -19, 'open', .92], plant,
      { grip: 'both', reach: [8, 10] }),
    catchReset,
  ],
  InboundPass: [
    beat(0, [-45, -.07, .95, -.08, 0],
      [20, -34, 10, -48, 'open', -.61], [-20, -34, -10, -48, 'open', .61], plant,
      { grip: 'both', reach: [7, 10] }),
    beat(.32, [-44, -.22, .84, .03, .015],
      [13, -40, 3, -52, 'open', -.63], [-23, -38, -16, -52, 'open', .51], plant,
      { grip: 'both', reach: [-5, -3] }),
    beat(.68, [-46, .25, .9, -.13, -.011],
      [28, -32, 36, -39, 'flick', .56], [0, -35, 16, -39, 'open', .98], plant,
      { reach: [20, 24] }),
    beat(1, [-43, .18, .96, -.08, .008],
      [27, -19, 39, -17, 'open', 1.85], [-14, -17, 4, -15, 'open', 1.9], plant,
      { reach: [17, 22] }),
  ],
  JumpPass: [
    gather,
    beat(.4, [-47, -.19, .71, .04, -.02],
      [25, -31, 24, -47, 'open', -.28], [-19, -26, 2, -38, 'open', .92], tuck,
      { grip: 'both', reach: [2, 8] }),
    beat(.67, [-48, .32, .8, -.16, -.026],
      [35, -28, 51, -32, 'flick', .47], [-12, -19, -27, -24, 'open', -1.17], split,
      { grip: 'lead', reach: [18, -6] }),
    beat(1, [-45, .23, .92, -.11, .004],
      [30, -18, 43, -12, 'open', 2.06], [-17, -15, -30, -9, 'open', -1.94], swing,
      { reach: [16, -6] }),
  ],
  CelebrateScore: [
    beat(0, [-43, .09, .94, -.09, .018],
      [24, -12, 21, -23, 'fist', -.32], [-21, -12, -24, 2, 'open', -2.8], plant, { mood: 'grin' }),
    beat(.38, [-49, -.16, .87, -.16, -.031],
      [20, -38, 26, -56, 'fist', .32], [-26, -15, -37, -5, 'open', -2.2],
      [plant[0], [21, -34, 17, -16, .49]], { mood: 'grin', reach: [11, -3] }),
    beat(.66, [-40, .16, .78, .07, .045],
      [28, -15, 21, -30, 'fist', -.44], [-15, -11, -26, -4, 'fist', -2.13], plant, { mood: 'roar' }),
    beat(1, [-46, .01, .95, -.12, 0],
      [26, -21, 35, -34, 'fist', .67], [-22, -13, -21, 1, 'open', -2.97], plant,
      { mood: 'grin', reach: [10, -2] }),
  ],
  CelebratePoster: [
    beat(0, [-36, .29, .87, .12, .065],
      [25, -12, 13, -18, 'fist', -.9], [-15, -10, -4, -16, 'fist', .9], wide, { mood: 'focus' }),
    beat(.34, [-48, -.25, 1.04, -.24, -.032],
      [28, -28, 38, -44, 'fist', .55], [-32, -26, -44, -40, 'fist', -.7], wide,
      { mood: 'roar', reach: [6, -4] }),
    beat(.58, [-38, .15, 1.06, -.13, .061],
      [29, -15, 36, 1, 'fist', 2.63], [-23, -15, -32, 0, 'fist', -2.6], wide, { mood: 'roar' }),
    beat(1, [-42, -.08, 1.03, -.2, .011],
      [29, -19, 39, -6, 'fist', 2.35], [-30, -19, -40, -6, 'fist', -2.35], wide, { mood: 'roar' }),
  ],
} satisfies Record<string, Beat[]>;

const threats = {
  TT_Hold: 0, TT_Pump: 0, TT_Jab_L: -1, TT_Jab_R: 1, TT_Go_L: -1, TT_Go_R: 1,
} as const;
type Threat = keyof typeof threats;
export type WebActionKey = keyof typeof clips | Threat | 'HookShot';

function isThreat(key: string): key is Threat {
  return Object.hasOwn(threats, key);
}

/** Let the rig keep its existing animation for actions outside this vocabulary. */
export function isWebActionKey(key: string): key is WebActionKey {
  return key === 'HookShot' || isThreat(key) || Object.hasOwn(clips, key);
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// One shared stance and fixed anatomical sockets. Mirroring a whole drawing
// would swap the pivot, the near arm and the ball when a jab changes sides.
function tripleThreat(id: Threat, t: number, view: WebActionPoseInput['view'], actorHeight = 1,
  ballZ?: number): ActionPoseResult {
  const side = view === 'side';
  const drive = id === 'TT_Go_L' || id === 'TT_Go_R';
  // A drive turns into travel. Mirror the complete profile at paint time so
  // the forward knee, toes, shoulder and ball always agree on the exit.
  const dir = drive && side ? 1 : threats[id] * (view === 'front' ? -1 : 1);
  const ramp = (a: number, b: number) => ease((t - a) / (b - a));
  const pulse = (a: number, b: number, c: number, d: number) => ramp(a, b) - ramp(c, d);
  const { hip, left, right } = tripleFootwork(id, t, view, dir, actorHeight);
  const guard = ease((1 - actorHeight) / .14);
  const big = ease((actorHeight - 1.035) / .14);
  const load = dir ? pulse(0, .16, .17, .35) : 0;
  const jab = dir && !drive ? pulse(.16, .4, .49, .84) : 0;
  const step = drive ? ramp(.17, .55) : jab;
  const dip = id === 'TT_Pump' ? pulse(0, .15, .16, .35) + .55 * pulse(.62, .8, .81, 1) : 0;
  const fake = id === 'TT_Pump' ? pulse(.14, .43, .51, .83) : 0;
  const read = id === 'TT_Hold' ? Math.sin(t * Math.PI) ** 2 : 0;
  const lean = (side ? .115 : 0) * (1 - step) + .012 * read
    + dir * ((.31 + .045 * guard - .04 * big) * step - .115 * load) + .055 * dip - .105 * fake;
  const twist = (side ? .76 : .98) - .085 * step + .02 * fake;
  const sin = Math.sin(lean), cos = Math.cos(lean);
  // A short shoulder feint sells the jab without exposing the ball. The
  // eyes lead the pump. Lift it to the shooting pocket, then tuck it back.
  const eyes = id === 'TT_Pump' ? pulse(.06, .31, .58, .88) : 0;
  const tilt = -.48 * lean - .135 * eyes + dir * (.065 * step - .03 * load);
  const rip = drive ? ramp(.15, .49) : jab * (.54 + .12 * guard);
  const pocketX = 22 * sin + (side ? 16 : 4) + .5 * read + dir * (7 * rip - 3 * load)
    + (side ? 2 : 10) * fake;
  const pocketY = hip - 11 + 1.6 * guard - 3.3 * big - .9 * read + 2.5 * dip + 4 * rip
    - (30 + guard - 2 * big) * fake;

  // Use the same world-size ball for every player. The outside hand rolls
  // over the ball as the guide hand clears, before the pivot can lift.
  const radius = 11 * ballScale / (lineupScale * actorHeight);
  const peel = drive ? ramp(.36, .78) : 0;
  const push = drive ? ramp(.41, .82) : 0;
  const roll = drive ? ramp(.26, .57) : 0;
  const bx = mix(pocketX, dir * 31, push);
  const by = mix(pocketY, hip + 7 - 3 * guard, push);
  const angle = .18 + .43 * fake;
  function arm(k: number): Arm {
    const sx = 22 * sin + k * 8.6 * twist * cos;
    const sy = hip - 22 * cos + k * 8.6 * twist * sin;
    const lead = k === dir;
    const theta = lead ? mix(angle, -dir * Math.PI / 2, roll) : angle;
    const clear = lead ? 0 : peel;
    const wx = mix(bx + k * radius * Math.cos(theta), k * 5, clear);
    const wy = mix(by + k * radius * Math.sin(theta), hip - 8, clear);
    // Keep an inside elbow under the rising ball. A perpendicular IK bend
    // alone flips as the wrist crosses its shoulder at the top of a pump.
    const reach = Math.hypot(wx - sx, wy - sy);
    const bend = Math.sqrt(Math.max(0, 17 ** 2 - reach ** 2 / 4));
    const fold = (side ? -.72 : k * (.42 + .09 * step)) * (1 - .78 * fake);
    const ex = (sx + wx) / 2 + fold * bend;
    const tuck = side ? .28 : .62;
    const ey = (sy + wy) / 2 + (mix(tuck, .76, fake) + .15 * clear) * bend;
    const wrist = lead ? mix(-k * 1.25, -k * 2.85, roll) : -k * (1.25 - .7 * clear);
    return [ex, ey, wx, wy, 'open', wrist];
  }
  // Let the first pound leave the palm as the pivot releases. Match the
  // actual dribble height at handoff without inventing another floor hit.
  const fall = drive && ballZ !== undefined ? -radius - 32 * Math.max(0, Math.min(1, (ballZ - .12) / .9)) : by;
  const gripY = mix(by, Math.max(by, fall), ramp(.57, .9));
  return {
    hip, lean, twist, tilt, squish: 0, mood: 'focus',
    rear: arm(1), front: arm(-1), left, right,
    grip: roll ? [bx, gripY] : undefined,
    ballHand: !roll ? 'both' : dir < 0 ? 'left' : 'right',
  };
}

function handedness({ actionId, side }: WebActionPoseInput) {
  switch (actionId) {
    case 'Layup_L': return -1;
    case 'Layup_R': return 1;
    default: return side || 1;
  }
}

// Rotate both joints about the shoulder. A linear tween between the top and
// bottom drawings would pull the ball straight through the player's chest.
function windmill(phase: number): Arm {
  const angle = 2 * Math.PI * ease(phase / hammer.at);
  const c = Math.cos(angle), s = Math.sin(angle);
  return [14 + 8 * c + 16 * s, -25 + 8 * s - 16 * c,
    14 + 10 * c + 34 * s, -25 + 10 * s - 34 * c, 'open', .43 + 1.85 * s];
}

/** Sample a fresh mutable skeleton so reachBall and poseBlend can retarget it. */
export function actionPose(input: WebActionPoseInput): ActionPoseResult {
  const { actionId, view, airborne, z } = input;
  const missedBoard = actionId === 'ReboundGrab' && input.secured === false;
  // An unsuccessful jumper opens the arms to land. Never bring an empty
  // grip to the chin, even when the ball stays loose above the cylinder.
  const phase = missedBoard && input.jumpTime !== undefined
    ? .32 * ease(input.jumpTime / .23) + .52 * ease((input.jumpTime - .27) / .23)
    : Math.min(1, Math.max(0, input.phase));
  if (actionId === 'HookShot') return jumpHook(input);
  if (isThreat(actionId)) return tripleThreat(actionId, phase, view, input.actorHeight, input.ballZ);
  const track: Beat[] = clips[actionId];
  let i = 1;
  while (i < track.length - 1 && phase > track[i].at) i++;
  const a = track[i - 1], b = track[i];
  const t = ease((phase - a.at) / (b.at - a.at));
  const current = t < .5 ? a : b;
  const body = (index: number) => mix(a.body[index], b.body[index], t);
  const hip = body(0);
  const hand = handedness(input);
  const profile = view === 'side';
  const sign = view === 'front' ? -hand : hand;

  const lean = sign * body(1), twist = body(2) * (profile ? .81 : 1);
  function arm(which: 'lead' | 'off'): Arm {
    const index = which === 'lead' ? 0 : 1;
    const depth = mix(a.reach?.[index] ?? 0, b.reach?.[index] ?? 0, t);
    const arc = which === 'lead' && actionId === 'Dunk_Windmill' && phase <= hammer.at
      ? windmill(phase) : undefined;
    const from = arc ?? a[which], to = arc ?? b[which];
    const x = profile ? depth * sign : 0;
    const y = depth * (profile ? 0 : view === 'back' ? -.25 : .16);
    const spread = sign * (profile ? .73 : 1);
    const ex = mix(from[0], to[0], t) * spread + x * .5;
    const ey = mix(from[1], to[1], t) + y * .5;
    const wx = mix(from[2], to[2], t) * spread + x;
    const wy = mix(from[3], to[3], t) + y;
    // Carry the elbow around the shoulder on a lift, and around the
    // wrist as a palm turns over. Preserve the authored grip positions.
    const outside = (which === 'lead' ? 1 : -1) * sign;
    if (missedBoard) {
      // Stagger the hands and sweep each forearm outside the head. The
      // simulated jump lasts half a second, including the full descent.
      const seconds = input.jumpTime ?? .5 * phase;
      const load = .76 * Math.max(0, 1 - seconds / (index ? .23 : .20));
      const release = Math.max(0, Math.min(1, (seconds - (index ? .18 : .22)) / .28));
      const upper = outside * (.32 + .19*index + 1.19*load + 1.63*release);
      const fore = outside * (-.13 - .18*index + .28*load + 1.29*release);
      const shoulderX = outside*8.6*twist*Math.cos(lean) + 22*Math.sin(lean);
      const shoulderY = hip + outside*8.6*twist*Math.sin(lean) - 22*Math.cos(lean);
      const elbowX = shoulderX + 17*Math.sin(upper), elbowY = shoulderY - 17*Math.cos(upper);
      return [elbowX, elbowY, elbowX + 17*Math.sin(fore), elbowY - 17*Math.cos(fore), 'open', fore];
    }
    const sx = outside * 12 * twist * Math.cos(lean) + 25 * Math.sin(lean);
    const sy = outside * 12 * twist * Math.sin(lean) - 25 * Math.cos(lean);
    const upper = Math.hypot(ex - sx, ey - sy);
    const lower = Math.hypot(ex - wx, ey - wy);
    const bend = 6 * ease(1 - upper / 10);
    const fold = 6 * ease(1 - lower / 10);
    return [
      ex + outside * (bend + fold), hip + ey + fold * .5,
      wx, hip + wy,
      current[which][4], mix(from[5], to[5], t) * sign,
    ];
  }

  // A takeoff can be interrupted or held on the floor. Only the airborne
  // drawings depend on height. Jabs, cuts and pivots retain their own steps.
  const lift = airborne ? ease(z / .32) : 0;
  function leg(index: 0 | 1): Leg {
    const base = plant[index];
    const joint = (n: number) => mix(
      mix(base[n], a.feet[index][n], a.feet[2] ? lift : 1),
      mix(base[n], b.feet[index][n], b.feet[2] ? lift : 1), t);
    const spread = sign * (profile ? .84 : 1);
    if (actionId === 'ReboundGrab' && profile) {
      // The facing transform already mirrors the drawing. Swapping the
      // lead hand must not also turn the knees away from the toes.
      const sx = (index ? 1 : -1) * sign * 5.4 * twist, sy = hip + 1;
      const ax = joint(2) * spread, ay = joint(3);
      const dx = ax - sx, dy = ay - sy, span = Math.hypot(dx, dy);
      const bend = .80 * Math.sqrt(Math.max(0, 22 * 22 - span * span / 4)) / span;
      return [sx + dx * .5 + dy * bend, sy + dy * .5 - dx * bend,
        ax, ay, Math.abs(joint(4))];
    }
    return [joint(0) * spread + (profile ? 4 * sign : 0), joint(1),
      joint(2) * spread, joint(3), joint(4) * sign];
  }

  return {
    hip, lean, twist,
    tilt: sign * body(3), squish: body(4), mood: current.mood ?? 'focus',
    rear: arm(sign > 0 ? 'lead' : 'off'), front: arm(sign > 0 ? 'off' : 'lead'),
    left: leg(sign > 0 ? 0 : 1), right: leg(sign > 0 ? 1 : 0),
    ballHand: missedBoard ? undefined : current.grip === 'lead' ? (hand < 0 ? 'left' : 'right') : current.grip,
  };
}
