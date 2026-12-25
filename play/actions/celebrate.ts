import { EWebAction as A, PlayPhase, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { smooth } from '../../../../src/render/toon/mesh';
import type { Phrases } from './score';

// ResetAge includes the outgoing finish. Count groundedAge separately, in
// seconds from the first free, grounded sample. The inbounder owns the ball.
// The 55 -> 65 jump can lose the Airborne flag well before the shoes land.
export function celebrationWeight(s:MatchState, p:PlayerState, groundedAge:number,
    untilExit=Infinity, speed=Math.hypot(p.vx,p.vy)) {
  const poster=p.actionId===A.CelebratePoster;
  if ((!poster && p.actionId!==A.CelebrateScore) || s.phase!==PlayPhase.Inbound ||
      !s.made || s.actor!==p.index || s.owner===p.index || s.team===p.team || s.stop ||
      p.down || p.stun || p.air || p.z>.01 || p.actionFlags & (F.Airborne | F.ContactActive)) return 0;

  // Let a two- or three-tick detour into 65 flow directly into locomotion.
  // With no lookahead the same quiet entry still protects the first steps.
  const enter=smooth((groundedAge-.05)/(poster ? .20 : .17));
  const exit=smooth((untilExit-1/60)/.145);
  // A high wrist and a rearward arm swing can fold the elbow through
  // the ribs at half blend. Give the stride the lead as the jog develops.
  const stride=poster ? .56*smooth((speed-.70)/2.5) : .67*smooth((speed-.14)/2.3);
  const sprint=.5*smooth((speed-2.45)/3.45);
  return enter*exit*(1-stride)*(1-sprint);
}

// Both actions have side zero. Retain the physical finishing hand across
// the reset. Use the unmodified 1.16 s actionPhase, even on a late entry.
export default {
  // One bent-arm acknowledgement. The other hand trails below the ribs.
  // The elbow comes down before the wrist returns to the running swing.
  65: { lead: 'hand', keys: [
    [0,     0,    0,    0,  [0,   [.35,-.93, .10], [ .04,-.72, .69]], [0,   [.34,-.94,-.05], [ .03,-.77,.64]]],
    [.09,   1.8,  1.4, -1,  [.25, [.43,-.88, .21], [-.14,-.19, .97]], [.16, [.37,-.91,-.18], [ .10,-.72,.69]]],
    [.17,   1.1,  3.6,  .3, [.60, [.54,-.70, .47], [-.26, .52, .81]], [.32, [.40,-.85,-.34], [ .17,-.77,.61]]],
    [.255, -1.9,  1.8,  2.9,[.85, [.59,-.30, .75], [-.19, .93, .32]], [.45, [.50,-.78,-.38], [ .26,-.86,.44]]],
    [.335, -3.4, -2.6,  4.1,[.94, [.62, .10, .78], [ .04, .99, .13]], [.48, [.58,-.76,-.30], [ .30,-.90,.32]]],
    [.38,  -2.8, -4.7,  3.7,[.92, [.65, .13, .75], [ .20, .95, .24]], [.45, [.60,-.79,-.13], [ .33,-.84,.43]]],
    [.445, -1.2, -5.1,  2.1,[.82, [.67,-.14, .73], [ .11, .91, .39]], [.37, [.55,-.84, .03], [ .24,-.70,.67]]],
    [.525,  1.7, -2.2,  -.8,[.60, [.58,-.61, .54], [-.20, .69, .70]], [.29, [.45,-.87, .19], [ .03,-.45,.89]]],
    [.61,   3.2,  2.5, -2.2,[.43, [.48,-.85, .19], [-.22, .32, .92]], [.22, [.36,-.92, .17], [-.12,-.24,.96]]],
    [.69,   2.1,  3.4, -1.5,[.29, [.40,-.91,-.13], [-.06,-.09, .99]], [.13, [.32,-.94, .13], [-.13,-.30,.94]]],
    [.80,    .5,  1.2,  -.3,[.10, [.35,-.90,-.26], [ .07,-.50, .86]], [0,   [.33,-.94, .06], [-.09,-.49,.87]]],
    [.90,   0,    0,    0,  [0,   [.33,-.93,-.15], [ .06,-.69, .72]]],
    [1,     0,    0,    0],
  ] },

  // Poster. Open the chest out of the landing, then pull the lead elbow
  // down while the far arm is still opening. A lob often enters at .374.
  66: { lead: 'hand', keys: [
    [0,     0,    0,    0,  [0,   [.38,-.87, .31], [-.21, .19,.96]], [0,   [.40,-.86, .32], [-.19, .16,.97]]],
    [.13,   3.4,  2.1, -1.6,[.26, [.47,-.78, .41], [-.27, .38,.88]], [.23, [.49,-.79, .37], [-.26, .17,.95]]],
    [.235,  4.2,  4.6, -2.3,[.44, [.57,-.73, .38], [-.28, .54,.79]], [.36, [.53,-.83, .17], [-.10, .02,.99]]],
    [.325,  1.7,  3.2,   .7,[.59, [.67,-.54, .51], [-.14, .78,.61]], [.50, [.63,-.77, .09], [ .19,-.16,.97]]],
    [.455, -1.6,  -.8,  3.2,[.72, [.73,-.47, .50], [ .30, .59,.75]], [.64, [.73,-.66, .16], [ .47,-.08,.88]]],
    [.58,  -4.1, -5.5,  4.3,[.93, [.79,-.04, .61], [ .41, .79,.46]], [.83, [.83,-.45, .32], [ .62, .22,.75]]],
    [.64,  -3.8, -7.3,  2.2,[.92, [.87,-.12, .47], [ .61, .63,.48]], [.91, [.89,-.27, .37], [ .68, .41,.61]]],
    [.693,   .7, -4.4, -1.7,[.91, [.75,-.65, .13], [ .34,-.02,.94]], [.88, [.86,-.44, .26], [ .69, .08,.72]]],
    [.75,   4.3,  1.5, -3.6,[.84, [.55,-.81,-.21], [ .09,-.54,.84]], [.76, [.70,-.70, .14], [ .49,-.39,.78]]],
    [.815,  2.8,  4.1, -2.1,[.62, [.44,-.82,-.37], [ .12,-.75,.65]], [.56, [.51,-.84, .20], [ .19,-.46,.87]]],
    [.88,    .3,  2.4,   .2,[.35, [.39,-.89,-.21], [ .09,-.56,.82]], [.29, [.39,-.89, .24], [-.06,-.16,.98]]],
    [.95,   -.3,   .5,   .3,[.08, [.36,-.93,-.01], [ .02,-.33,.94]], [.05, [.34,-.93, .14], [-.11,-.25,.96]]],
    [1,     0,    0,    0,  [0,   [.34,-.93, .10], [-.04,-.45,.89]], [0,   [.34,-.94, .01], [-.05,-.44,.90]]],
  ] },
} satisfies Phrases;
