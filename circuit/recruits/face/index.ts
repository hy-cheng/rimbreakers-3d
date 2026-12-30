import type { Material } from 'three';
import type { Form } from '../../../toon/heads/portrait';
import type { Sculpt } from '../../../toon/heads/sculpt';
import { profiles, type Recruit } from '../profiles';
import { details } from './details';
import { expressionEyes } from './eyes';
import { lips } from './mouth';
import { portraits } from './portraits';
import { complexion } from './structure';
import { beard } from './whiskers';
import { womanFace } from './women';

export function recruitFace(id:Recruit,head:Sculpt,skin:string,material?:Material):Form {
  if(!profiles[id].mens)return womanFace(id,head,skin,material);
  const fit=portraits[id];
  const form=complexion(head,skin,fit);
  details(head,form,fit,skin,id);
  beard(head,form,fit);
  expressionEyes(head,form,fit,skin,material);
  lips(head,form,fit,skin);
  return form;
}
