import { createGearEffects } from './gearEffects';
import type { GearView } from './gearTypes';
import {surfKit} from './surfKit';
import {Color,type BufferGeometry} from 'three';
import cuts from '../toon/cuts.json';
import {makeModel} from '../toon/rig';
import {CourtPlayers} from '../3d/courtPlayers';
import {fitCourtHeight} from '../play/height';
import {opponentBody} from './fitting';
import {dress} from './wardrobe';
import {opponentIds, type OpponentId} from './lineup';
import {cheerJacket,dressRecruit} from './recruits';
import {isRecruit,additionalLook,type AdditionalLook} from './recruits/profiles';
import {athlete,uniform} from '../toon/roster';
import {clearance} from './recruits/clearance';

// Dye the finished bind mesh before its first upload. The ink bends with the
// original skin weights, while the existing cuff takes a strip of boxing tape.
const charcoal=new Color('#1B1825'),canvas=new Color('#E1CBA5');
function undergroundKit(model:ReturnType<typeof makeModel>,slot:number,shoulder:number,hip:number){
  const lead=slot===1?1:-1;
  function ink(g:BufferGeometry){
    const {position:p,color,tailoring}=g.attributes;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),side=x<0?-1:1;
      const shin=y>20.5&&y<28.5&&side!==lead;
      const arm=y>51&&y<76;
      if(!arm&&!shin)continue;
      const a=Math.atan2(Math.abs(x)-(shin?hip:shoulder),p.getZ(i));
      const h=y+.81*Math.sin(a+slot);
      // Covered arms get a cloth wrap over the compression sleeve.
      if(tailoring.getX(i)<.95){
        if(arm&&side===lead&&h>51.6&&h<57.4){
          const dye=Math.abs(h-54)<.58||h>56.5?charcoal:canvas;
          color.setXYZ(i,dye.r,dye.g,dye.b);
        }
        continue;
      }
      // One heavy sleeve of broken diamonds, a narrower opposite band and
      // diagonal calf stripes. Keep bare negative space between inked rings.
      const zigzag=Math.abs(Math.sin((slot+2)*a));
      const dark=shin?Math.abs(h-24)<1.32||Math.abs(h-26.6)<.46:
        side===lead?Math.abs(h-55)<2.1||Math.abs(h-60)<.65||
          Math.abs(h-69)<1.55+2.31*zigzag||Math.abs(h-74)<.7:
          Math.abs(h-57)<1.24||Math.abs(h-53.8)<.54;
      if(dark)color.setXYZ(i,charcoal.r,charcoal.g,charcoal.b);
    }
  }
  ink(model.body.geometry);
  for(const [name,part] of model.garments){
    if(name.endsWith(' / arm')||name.endsWith('shoulder join'))ink(part.geometry);
    if(!name.endsWith(' / cuff'))continue;
    const {position,color}=part.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const h=position.getY(i)+.28*position.getZ(i);
      const dye=Math.cos(h*4+slot)>.61?charcoal:canvas;
      color.setXYZ(i,dye.r,dye.g,dye.b);
    }
  }
  return model;
}

// A separate entry point for the Circuit client. The plan has the six
// court slots in match order. Rebuild the view when changing the plan.
export function createCircuitPlayers(visualIds:readonly (OpponentId|AdditionalLook|'ellis'|'darius'|null)[],
  {underground=false,gear}:{underground?:boolean;gear?:GearView}={}):CourtPlayers {
  if(visualIds.length!==6)throw Error('Expected six Circuit player slots');
  const ids=Array.from(visualIds);
  for(const id of ids)if(id!==null&&id!=='ellis'&&id!=='darius'&&!additionalLook(id)&&!opponentIds.includes(id))throw Error('Unknown Circuit appearance '+id);
  return new CourtPlayers({
    gearView:gear,
    gear:gear?scene=>createGearEffects(scene,gear):undefined,
    clearance,
    fit(player){
      const id=ids[player.index];
      if(id==='ellis'||id==='darius'||id && additionalLook(id))return fitCourtHeight(athlete(id));
      // A signed Ren and the Twin share one body, including contacts.
      const body=!id || (id===player.id && isRecruit(player.id))
        ? athlete(player.id) : opponentBody(id,player.id);
      return fitCourtHeight(body);
    },
    dress(body,player,paint){
      const id=ids[player.index];
      const standard=()=>{
        if(id==='ellis'||id==='darius')return surfKit(body,paint);
        if(id && additionalLook(id))return dressRecruit(id,body,paint,
          ['trip','relay','flip','facet','cue','fader'].includes(id)?undefined:uniform(player.team));
        if((!id||id===player.id)&&isRecruit(player.id))return dressRecruit(player.id,body,paint,uniform(player.team));
        if(!id&&body.id==='teo')return cheerJacket(body,paint,uniform(player.team));
        // The coach's signed squad occupies the three visitor slots.
        return id?dress(id,body,paint,player.index>=3?uniform(player.team):undefined):undefined;
      };
      const model=standard();
      if(!underground||player.index>=3)return model;
      const dressed=model??makeModel(body,uniform(player.team),paint,body.id==='val'?cuts.val:cuts.dani);
      return undergroundKit(dressed,player.index,body.shoulder,body.hip);
    },
  });
}
