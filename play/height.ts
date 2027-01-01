import type { Body } from '../toon/roster';

export const gameScale=1.12;
// Shared with the score and audio clocks. They must use the radius of
// the drawn leather without loading any of the player artwork.
export const gameBallRadius=.121*1.10*gameScale;

// Fixed animation reference heights in metres, independent of roster listings.
const low=66*.0254, middle=76*.0254, high=84*.0254;

// One smooth quadratic through the three reference fits. Continue the curve
// past either end so each listed inch keeps its own proportions and reach.
function through(height:number, a:number, b:number, c:number) {
  const lower=(b-a)/(middle-low), upper=(c-b)/(high-middle);
  const t=(height-low)/(high-low);
  return b+(height-middle)*(lower+(upper-lower)*t);
}

type Shape={width:number; mens?:boolean; power?:boolean; arm?:number};
export function bodyMeasurements(inches:number,{width,mens,power,arm}:Shape) {
  const height=inches*.0254;
  const build=width*through(height,.965,1,1.04);
  const shoulder=(mens?10.45:8.25)*build;
  const hip=(mens?5:4.84)*(1+(build-1)*.53);
  // Recruits with an authored arm measurement keep it independent of width.
  const muscle=arm===undefined
    ? (mens?1.17:1)*(power?1.115:1)*(1+(build-1)*.65)
    : arm*through(height,.982,1,1.022);
  return {height,unit:height/100,build,shoulder,hip,muscle};
}

export function fitCourtHeight(body:Body):Body {
  const height=through(body.height,low*(gameScale*.965),middle*gameScale,high*(gameScale*1.035));
  return {...body,height,unit:height/100};
}
