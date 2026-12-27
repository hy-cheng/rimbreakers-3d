import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../../../src/sim/types';
import type { Phrase, Phrases } from './score';

// The two 36-tick loops meet at the same hip drive. The mark gives ground
// a few ticks later. Keep each loop continuous across a serial increment.
const impact = .34 / .60;
const shield = [.78, [.50,-.86,-.06], [-.18, .28,.94]] as const;
const brace = [.95, [.34, .29, .89], [-.23, .96,.18]] as const;
const shade = [.98, [.14,-.44, .89], [-.34,-.02,.94]] as const;

// Cover the high window, one hand checking the waist. Fold down to the
// shoulder on the drive. Reach past the near hip as the torso gives way.
export const postGuard = {
  lead: 'action',
  keys: [
    [0,      2.5, -2,    1,   brace, shade],
    [.14,    3.6, -3.5,  1.5, [.96, [.33, .41,.85], [-.19, .95,.25]],
                              [.98, [.11,-.38,.92], [-.35,-.07,.93]]],
    [.31,    5.8, -6,    2,   [.97, [.32, .25,.91], [-.19, .87,.46]],
                              [.99, [.07,-.32,.94], [-.35,-.04,.94]]],
    [.45,    4.7, -5,    1,   [.98, [.34, .05,.94], [-.21, .86,.46]],
                              [1,   [.08,-.42,.90], [-.37, .08,.92]]],
    [impact, -.8, -1,   -1,   [.98, [.39,-.06,.92], [-.23, .86,.45]],
                              [1,   [.11,-.48,.87], [-.41, .13,.90]]],
    [.67,   -7.4,  5,   -3.5, [.98, [.49,-.22,.84], [-.31, .83,.47]],
                              [1,   [.16,-.52,.84], [-.44, .17,.88]]],
    [.755,  -5.1,  6.5, -2.5, [.97, [.42,-.09,.90], [-.26, .91,.32]],
                              [.99, [.23,-.58,.78], [-.42, .21,.88]]],
    [.88,    1.1,  1,     .5, [.96, [.39, .19,.90], [-.22, .96,.17]],
                              [.98, [.19,-.51,.84], [-.38, .09,.92]]],
    [1,      2.5, -2,    1,   brace, shade],
  ],
} satisfies Phrase;

function ease(t:number) {
  const x = Math.min(1, Math.max(0, t));
  return x*x*(3-2*x);
}

// Only the actual mark gets the paired gesture. Before Post.Contact is
// populated, require an assigned defender already facing into the back.
// The returned side is anatomical (+1 left). Both guard IDs can have
// actionSide zero and Closeout can hold at phase 1 throughout the bump.
export function postGuardCue(s:MatchState, p:PlayerState) {
  if (!((p.actionId >= A.GuardStance && p.actionId <= A.Contest) ||
        (p.actionId >= A.Idle && p.actionId <= A.Jog)) ||
      s.phase !== PlayPhase.Carry || s.stop || s.ultimate || s.oop || s.blocked ||
      p.reach || p.stun || p.down || p.air || p.z > .04) return;
  const h = s.players[s.owner];
  if (!h || h.team === p.team || h.actionId !== A.PostBackDown ||
      h.stun || h.down || h.air || h.z > .04) return;
  const marking = p.actionPartner === h.index;
  if (h.actionPartner < 0 ? !marking : h.actionPartner !== p.index) return;
  if (p.actionPartner >= 0 && !marking) return;
  const x = h.x - p.x, y = h.y - p.y, gap = Math.hypot(x,y);
  if (gap < .01 || gap >= 1) return;
  const back = (x*h.faceX + y*h.faceY) / gap;
  const facing = (x*p.faceX + y*p.faceY) / gap;
  // Two oblique approaches can both face the gap while their shoulders
  // cross in opposite directions. Wait for a common facing before bracing.
  const aligned = h.faceX*p.faceX + h.faceY*p.faceY;
  if (back <= .5 || facing <= .6 || aligned <= 0) return;
  const weight = ease((1-gap)/.14)*ease((back-.5)/.37)*ease((facing-.6)/.3)*ease(aligned/.5);
  const lane = (s.ballX-h.x)*h.faceY - (s.ballY-h.y)*h.faceX;
  const pocket = Math.abs(lane) > .08 ? lane : -h.actionSide;
  if (!pocket) return;
  return { phase: h.actionPhase, side: pocket > 0 ? 1 : -1, weight } as const;
}

export default {
  // BallProtect_L/R. Sit over the outside pocket, put the other shoulder
  // into the check. Keep the free cuff above the turning pocket, then
  // open the elbow on recovery. A fake, hook or fade can cut this short.
  47: {
    lead: 'hand',
    keys: [
      [0,      2,   -1.5,  1,   undefined, shield],
      [.13,    3.2,  1,    0,   undefined, [.85, [.51,-.85, .07], [-.23, .52,.82]]],
      [.265,   6.2,  3.5, -2.7, undefined, [.91, [.50,-.85, .08], [-.28, .45,.85]]],
      [.37,    7.4,   .5, -4.3, undefined, [.95, [.50,-.86,-.04], [-.31, .48,.82]]],
      [.465,   4.1, -5,   -3.2, undefined, [.96, [.53,-.81,-.23], [-.26, .51,.82]]],
      [impact,-2.8,-11,     .5, undefined, [.95, [.55,-.79,-.27], [-.18, .24,.95]]],
      [.645,  -4.2,-12,    2.8, undefined, [.92, [.61,-.73,-.30], [ .04, .33,.94]]],
      [.75,    -.5, -8,    3.7, undefined, [.87, [.65,-.75,-.12], [ .15, .13,.98]]],
      [.875,   2.6, -3,    2.1, undefined, [.83, [.57,-.81, .10], [-.05, .06,.99]]],
      [1,      2,   -1.5,  1,   undefined, shield],
    ],
  },

  // The stick chooses the opening shoulder independently of the hand.
  // Check back over the pivot, fold through profile and let the trailing
  // arm out behind the drive. Both palms yield to an actual two-hand grip.
  48: {
    lead: 'action',
    keys: [
      [0,     0,   0,   0,   [0,   [.47,-.87, .14], [-.18, .14,.97]],
                             [0,   [.47,-.87, .14], [-.18, .14,.97]]],
      [3/24,  3,  -4,   1,   [.47, [.46,-.87,-.17], [-.12, .08,.99]],
                             [.50, [.42,-.87, .26], [-.27, .14,.95]]],
      [6/24,  6,   2,  -2,   [.72, [.49,-.82,-.29], [-.24, .31,.92]],
                             [.68, [.33,-.86, .39], [-.47, .18,.86]]],
      [9/24,  5,  10,  -5,   [.81, [.42,-.88,-.23], [-.35, .38,.86]],
                             [.82, [.32,-.90, .30], [-.52, .21,.83]]],
      [12/24, 2,  12,  -3.5, [.85, [.33,-.92, .22], [-.26, .36,.90]],
                             [.84, [.43,-.90, .04], [-.33, .15,.93]]],
      [15/24, 3,   7,    .5, [.82, [.36,-.79, .50], [-.14, .19,.97]],
                             [.80, [.55,-.78,-.29], [-.16,-.15,.97]]],
      [18/24, 6,   1,   2.5, [.76, [.42,-.82, .39], [-.11,-.03,.99]],
                             [.75, [.59,-.67,-.45], [ .17,-.48,.86]]],
      [21/24, 4,  -2,   1,   [.44, [.39,-.91, .16], [-.08,-.27,.96]],
                             [.51, [.48,-.78,-.40], [ .19,-.61,.77]]],
      [1,     0,   0,   0,   [0,   [.36,-.93, .07], [-.06,-.41,.91]],
                             [0,   [.37,-.91,-.18], [ .09,-.60,.79]]],
    ],
  },

  // Basketpass F80–89. Arrive empty-handed, show a single open target
  // while the other elbow seals, then soften into a sustainable read.
  // Routes can restart in three ticks, end before .25 or hold at 1.
  49: {
    lead: 'action',
    keys: [
      [0,     0,   0,   0,   [0,   [.40,-.89, .20], [-.08,-.20,.97]],
                             [0,   [.50,-.85,-.14], [ .06,-.44,.89]]],
      [.035,   .5, 0,   0,   [.09, [.42,-.86, .29], [-.10, .02,.99]],
                             [.12, [.54,-.81,-.20], [ .10,-.31,.94]]],
      [.09,   3.6,-3,  -1,   [.52, [.47,-.76, .44], [-.17, .44,.88]],
                             [.63, [.69,-.65,-.32], [ .17,-.12,.98]]],
      [.145,  5.3,-6,  -2.5, [.79, [.53,-.54, .65], [-.19, .76,.62]],
                             [.84, [.79,-.47,-.39], [ .34, .09,.94]]],
      [.215,  2.2, 2,   2.5, [.90, [.58,-.03, .81], [-.03, .94,.33]],
                             [.90, [.86,-.40,-.31], [ .47, .01,.88]]],
      [.285,  -.6, 8,   5,   [.94, [.49, .38, .78], [ .13, .96,.24]],
                             [.88, [.80,-.52,-.29], [ .36,-.23,.90]]],
      [.37,    .8, 6,   3.5, [.90, [.54, .26, .80], [ .04, .93,.36]],
                             [.85, [.76,-.61,-.22], [ .19,-.16,.97]]],
      [.51,   3,   1,   1,   [.82, [.60,-.18, .78], [-.12, .85,.51]],
                             [.82, [.73,-.62,-.29], [ .23, .05,.97]]],
      [.675,  3.9,-2,   0,   [.77, [.54,-.46, .70], [-.09, .73,.67]],
                             [.80, [.81,-.49,-.32], [ .41,-.04,.91]]],
      [.82,   2.1, 4,   2,   [.79, [.59,-.13, .80], [ .04, .84,.54]],
                             [.76, [.77,-.58,-.28], [ .32,-.21,.92]]],
      [1,     1.5, 3,   1.5, [.66, [.52,-.37, .77], [-.08, .73,.68]],
                             [.71, [.69,-.69,-.22], [ .21,-.16,.96]]],
    ],
  },
} satisfies Phrases;
