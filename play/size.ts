// Visual radius for the Live ball, hand sockets and floor contact in metres.
// Simulation dimensions and shot decisions stay with the installed WASM.
import {athlete} from '../../../src/render/toon/roster';
export const gameScale=1.12;
export const gameBallRadius=.121*1.10*gameScale;
// Val anchors the medium size. Keep the height differences within each
// class, with one shared adjustment for both the skeleton and the kit.
const classScale={small:.965,medium:1,large:1.035} as const;
export function gameAthlete(id:string){
  const b=athlete(id);
  // Both IK and drawing use this same metre conversion. Keeping the
  // origin in court coordinates preserves the planted-foot location.
  const scale=gameScale*classScale[b.size as keyof typeof classScale];
  return {...b,height:b.height*scale,unit:b.unit*scale};
}
