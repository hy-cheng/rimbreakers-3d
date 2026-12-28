import type { Form } from '../../../toon/heads/portrait';
import type { Sculpt } from '../../../toon/heads/sculpt';
import { profiles, type Recruit } from '../profiles';
import { details } from './details';
import { expressionEyes } from './eyes';
import { lips } from './mouth';
import { portraits } from './portraits';
import { complexion } from './structure';
import { beard } from './whiskers';

export function recruitFace(id:Recruit,head:Sculpt,skin:string):Form {
  const fit=portraits[id];
  const form=complexion(head,skin,fit);
  details(head,form,fit,skin,id);
  beard(head,form,fit);
  expressionEyes(head,form,fit,skin,!profiles[id].mens);
  lips(head,form,fit,skin);
  return form;
}
