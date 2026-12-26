import {CourtPlayers} from '../3d/courtPlayers';
import {circuitBody} from './fitting';
import {dress} from './wardrobe';
import {opponentIds, type OpponentId} from './lineup';

// A separate entry point for the Circuit client. The plan has the six
// court slots in match order. Rebuild the view when changing the plan.
export function createCircuitPlayers(visualIds:readonly (OpponentId|null)[]):CourtPlayers {
  if(visualIds.length!==6)throw Error('Expected six Circuit player slots');
  const ids=Array.from(visualIds);
  for(const id of ids)if(id!==null&&!opponentIds.includes(id))throw Error('Unknown Circuit appearance '+id);
  if(ids.every(id=>id===null))return new CourtPlayers();
  return new CourtPlayers({
    fit(player){
      const id=ids[player.index];
      return id?circuitBody(id,player.id):undefined;
    },
    dress(body,player,paint){
      const id=ids[player.index];
      return id?dress(id,body,paint):undefined;
    },
  });
}
