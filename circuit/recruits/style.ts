import type { Form } from '../../toon/heads/portrait';
import type { Sculpt } from '../../toon/heads/sculpt';
import type { Mount } from '../../toon/heads/strands';

// +X is the player's left. The face and hair share the same fitted skull.
// Eye centres sit near (+/-2.13, -2.0), with the ears on the boss ear seat.
// A side-specific chain lets a front plait slide over its own shoulder.
export type Style = (kit: {
  id: string;
  form: Form;
  head: Sculpt;
  loose: (mount: Mount, side?: -1 | 0 | 1) => Sculpt;
}) => void;
