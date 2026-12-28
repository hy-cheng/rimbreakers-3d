import fit from '../../toon/cuts.json';
import { athleteKit } from '../../toon/kit';
import { assembleModel, makeModel, type Paint } from '../../toon/rig';
import { equipment } from '../../toon/wardrobe';
import type { Body } from '../../toon/roster';
import type { Uniform } from '../../2d/teamUniform';
import { uniform, prints, tailor } from './cloth';
import { fitFootwear, footwear } from './feet';
import { fitGear } from './gear';
import { sculptBuild } from './form';
import { shapeArms } from './strength';
import { recruitHead } from './portrait';
import { additionalLook,type Recruit } from './profiles';
import {celPaint} from './cel';

// Teo already has a varsity cut. Keep its open front, pockets and snaps
// with the Cheer Squad, including when he signs for the visiting team.
export function cheerJacket(body:Body,paint:Paint,club:Uniform){
  const kit={...club,signature:true};
  const outfit={...equipment('teo')!,neck:club.primary};
  return makeModel({...body,outfit},kit,paint,fit.dani);
}

export function dressRecruit(id:Recruit,body:Body,paint:Paint,club?:Uniform) {
  if(additionalLook(id))paint=celPaint(paint);
  const {gear,wear,shirt,edge,accent,cut}=uniform(id,club);
  const {socks,...shoes}=footwear(id);
  const b:Body={...body,...wear,socks,accent,gear:gear.tights??gear.sleeveColor??edge,
    outfit:{...gear,...shoes}};
  const k=athleteKit(b,paint,club??{primary:shirt,secondary:edge},fit.dani,()=>prints(id,b,cut));
  k.root.name=id+(b.number?' • #'+b.number:'');
  shapeArms(b,k);
  tailor(id,b,k,paint,cut);
  fitGear(id,b,k,paint,cut.team);
  sculptBuild(id,b,k);
  fitFootwear(id,b,k,paint);
  const portrait=paint.portrait();
  return assembleModel(k,recruitHead(id,b.skin,portrait),portrait,paint);
}
