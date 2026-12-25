import type { Phrases } from './score';

// Normalized pose anchors for matching the observed threat to an arm shape.
// A support cue describes the source. The live foot pins decide eligibility.
const stance = { load: .21, check: .29, fold: .46, settle: .79 } as const;
const shuffleL = { push: 5/14, receive: 8/14, close: 10/14 } as const;
const shuffleR = { push: 4/12, receive: 8/12, close: 10/12 } as const;
const closeout = { brake: .40, low: .52, check: .64, show: .80, fold: .90 } as const;
const deny = { open: .14, join: .31, show: .44, hold: .57, clear: .73 } as const;
export const onballCues = { 6: stance, 7: shuffleL, 8: shuffleR, 9: closeout, 76: deny } as const;

// At double support either shoe can take the next step. Keep the same low
// arm on both sides of the shuffle seam, including an immediate reversal.
const ready = [.78, [.54,-.84,-.10], [.32,-.68,.66]] as const;
// X13 F698-704. The visible wrist continues outward past the shoe.
const wide = (drop:number) => [.95, [1,-drop,-.13], [.97,-drop-.07,.16]] as const;
const shade = [.36, [.63,-.77,.07], [.29,-.48,.83]] as const;
const balance = [.40, [.57,-.78,-.22], [.38,-.65,.66]] as const;

export default {
  // StanceIdle F686-724. The ball-side arm rises on the check.
  6: {
    lead: 'action',
    keys: [
      [0, 1, 0, 0, wide(.76), wide(.91)],
      [.10, 2, -1, -.5, wide(.68), wide(.86)],
      [stance.load, 4, -2, 1, wide(.56), wide(.71)],
      [stance.check, 4.5, .5, 1.5, wide(.45), wide(.61)],
      [stance.fold, 2.5, 3, -.5, wide(.53), wide(.72)],
      [.61, 3, 3.5, -2, wide(.78), wide(.85)],
      [stance.settle, 1.5, 1, -.5, wide(.95), wide(.82)],
      [1, 1, 0, 0, wide(.76), wide(.91)],
    ],
  },
  // Shuffle_L F698–726. Push off the right, show the left shoulder early,
  // then fold the right forearm as the left shoe receives the weight.
  7: {
    lead: 'action',
    keys: [
      [0, 2, 0, 0, ready, ready],
      [2/14, 3.25, 1, 1, [.73, [.68,-.73,.01], [.40,-.53,.75]], [.76, [.67,-.72,-.15], [.40,-.58,.71]]],
      [shuffleL.push, 2.5, 3.5, .5, [.72, [.84,-.51,.18], [.52,-.24,.82]], [.79, [.63,-.73,-.26], [.26,-.64,.72]]],
      [shuffleL.receive, 1, 4, -2, [.77, [.80,-.55,.24], [.56,-.46,.68]], [.77, [.53,-.78,-.34], [.10,-.55,.83]]],
      [shuffleL.close, 2.5, 2, -2.5, [.79, [.70,-.70,.12], [.51,-.61,.61]], [.74, [.50,-.82,-.28], [.13,-.39,.91]]],
      [12/14, 3, .5, -1, [.78, [.57,-.82,-.02], [.38,-.71,.59]], [.77, [.49,-.85,-.19], [.16,-.51,.84]]],
      [1, 2, 0, 0, ready, ready],
    ],
  },
  // Shuffle_R F676–700. The right arm starts low and compact, fans out
  // through the right plant, then softens as the trailing foot closes.
  8: {
    lead: 'action',
    keys: [
      [0, 2, 0, 0, ready, ready],
      [2/12, 1, -1, -.5, [.78, [.53,-.82,-.21], [.10,-.58,.81]], [.76, [.61,-.79,.03], [.28,-.57,.77]]],
      [shuffleR.push, -.5, -2, -1, [.81, [.63,-.77,-.10], [.24,-.77,.59]], [.74, [.66,-.74,.11], [.28,-.33,.90]]],
      [6/12, .5, 1, -2, [.78, [.76,-.64,-.10], [.50,-.66,.56]], [.75, [.66,-.75,0], [.24,-.36,.90]]],
      [shuffleR.receive, 2.5, 3, -.5, [.74, [.83,-.55,.07], [.59,-.44,.68]], [.79, [.62,-.75,-.19], [.25,-.53,.81]]],
      [shuffleR.close, 3.5, 2, .5, [.73, [.72,-.69,-.01], [.48,-.56,.68]], [.80, [.55,-.80,-.22], [.35,-.72,.60]]],
      [1, 2, 0, 0, ready, ready],
    ],
  },
  // Closeout F282–332. Open, sweep low on the brake, then check the
  // dribble. Phase can hold anywhere, including 1 during a moving pass.
  9: {
    lead: 'action',
    keys: [
      [0, 0, 0, 0, [.22, [.67,-.72,.14], [.18,-.30,.94]], [.18, [.48,-.81,-.34], [.16,-.53,.83]]],
      [.16, -2, 2, 2, [.52, [.85,-.52,-.12], [.30,-.06,.95]], [.33, [.49,-.84,.20], [.08,-.49,.87]]],
      [.28, -1, 4, .5, [.54, [.73,-.62,-.29], [.16,-.34,.93]], [.38, [.50,-.85,.13], [.16,-.42,.90]]],
      [closeout.brake, 1, 3, -2, [.67, [.54,-.83,-.19], [.15,-.67,.73]], [.49, [.56,-.82,-.07], [.26,-.54,.80]]],
      [closeout.low, 1.5, .5, -2.5, [.63, [.59,-.81,-.04], [.06,-.26,.96]], [.56, [.51,-.85,.08], [.18,-.46,.87]]],
      [closeout.check, 3, -2, -.5, [.60, [.70,-.71,.05], [.06,.19,.98]], [.65, [.46,-.87,.16], [.18,-.55,.81]]],
      [closeout.show, 3.5, .5, 2, [.61, [.79,-.58,.18], [.12,.27,.96]], [.72, [.54,-.82,-.19], [.24,-.60,.76]]],
      [closeout.fold, 2.5, 2, 1.5, [.56, [.77,-.59,.24], [.16,.12,.98]], [.64, [.62,-.75,-.22], [.34,-.61,.72]]],
      [1, 1.5, 1, 0, [.45, [.68,-.71,.19], [.27,-.25,.93]], [.54, [.64,-.74,-.18], [.32,-.63,.71]]],
    ],
  },
  // AngleShow F972–1008. One arm occupies the lane while the other checks
  // back. Leave the pursuit swing and the turn to the underlying stride.
  76: {
    lead: 'action',
    keys: [
      [0, .5, 0, 0, shade, balance],
      [deny.open, 1, 1, -.5, [.44, [.63,-.70,.34], [.09,-.29,.95]], [.45, [.56,-.83,.02], [.32,-.55,.78]]],
      [deny.join, 2, 3, .5, [.54, [.70,-.51,.50], [.04,.05,1]], [.53, [.60,-.77,.18], [.30,-.55,.78]]],
      [deny.show, 3, 4.5, 2, [.61, [.69,-.36,.63], [.01,.19,.98]], [.60, [.64,-.76,-.07], [.34,-.65,.68]]],
      [deny.hold, 2, 4, 1, [.54, [.65,-.39,.66], [.05,.08,1]], [.57, [.70,-.67,-.25], [.38,-.66,.65]]],
      [deny.clear, 1.5, 1.5, -.5, [.49, [.67,-.60,.43], [.06,.12,.99]], [.51, [.65,-.70,-.29], [.38,-.62,.69]]],
      [.86, .5, 0, -1, [.41, [.60,-.77,.22], [.14,-.24,.96]], [.44, [.60,-.76,-.25], [.36,-.62,.70]]],
      [1, .5, 0, 0, shade, balance],
    ],
  },
} satisfies Phrases;
