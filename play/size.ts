// Visual radius for the Live ball, hand sockets and floor contact in metres.
// Simulation dimensions and shot decisions stay with the installed WASM.
import {athlete} from '../../../src/render/toon/roster';
import {fitCourtHeight} from './height';
export {gameScale,gameBallRadius} from './height';

export function gameAthlete(id:string){
  return fitCourtHeight(athlete(id));
}
