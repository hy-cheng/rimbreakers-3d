// Visual radius for the Live ball, hand sockets and floor contact in metres.
// Simulation dimensions and shot decisions stay with the installed WASM.
import {athlete} from '../../../src/render/toon/roster';
import {fitCourtHeight,gameScale} from './height';
export {gameScale};
export const gameBallRadius=.121*1.10*gameScale;

export function gameAthlete(id:string){
  return fitCourtHeight(athlete(id));
}
