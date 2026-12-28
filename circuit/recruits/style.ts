import { sub, type Point } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import type { Sculpt } from '../../toon/heads/sculpt';
import type { Mount } from '../../toon/heads/strands';

// +X is the player's left. The face and hair share the same fitted skull.
// A side-specific chain lets a front plait slide over its own shoulder.
export type Style = (kit: {
  id: string;
  form: Form;
  head: Sculpt;
  loose: (mount: Mount, side?: -1 | 0 | 1) => Sculpt;
}) => void;

// Move a multi-piece earring and its swing pivot together. The original
// wire gauge, length and angle stay independent of the wearer's head size.
export function earring(head:Sculpt,post:Point,draw:()=>void){
  const seat=head.lobe?.(Math.sign(post[0]));
  if(seat)head.offset(sub(seat,post),draw);
  else draw();
}
