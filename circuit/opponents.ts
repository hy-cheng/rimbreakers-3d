import {CourtPlayers} from '../3d/courtPlayers';
import {circuitBody} from './fitting';
import {dress} from './wardrobe';
import {opponentIds, type OpponentId} from './lineup';
import {cheerJacket,dressRecruit} from './recruits';
import {gameAthlete} from '../play/size';
import {isRecruit,additionalLook,type AdditionalLook} from './recruits/profiles';
import {uniform} from '../toon/roster';
import {clearance} from './recruits/clearance';

// A separate entry point for the Circuit client. The plan has the six
// court slots in match order. Rebuild the view when changing the plan.
export function createCircuitPlayers(visualIds:readonly (OpponentId|AdditionalLook|null)[]):CourtPlayers {
  if(visualIds.length!==6)throw Error('Expected six Circuit player slots');
  const ids=Array.from(visualIds);
  for(const id of ids)if(id!==null&&!additionalLook(id)&&!opponentIds.includes(id))throw Error('Unknown Circuit appearance '+id);
  return new CourtPlayers({
    clearance,
    fit(player){
      const id=ids[player.index];
      if(id && additionalLook(id))return gameAthlete(id);
      // A signed Ren and the Twin share one body, including contacts.
      if(id===player.id&&isRecruit(player.id))return undefined;
      return id?circuitBody(id,player.id):undefined;
    },
    dress(body,player,paint){
      const id=ids[player.index];
      if(id && additionalLook(id))return dressRecruit(id,body,paint,uniform(player.team));
      if((!id||id===player.id)&&isRecruit(player.id))return dressRecruit(player.id,body,paint,uniform(player.team));
      if(!id&&body.id==='teo')return cheerJacket(body,paint,uniform(player.team));
      // The coach's signed squad occupies the three visitor slots.
      return id?dress(id,body,paint,player.index>=3?uniform(player.team):undefined):undefined;
    },
  });
}
