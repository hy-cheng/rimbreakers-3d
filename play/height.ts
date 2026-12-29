import type { Body } from '../toon/roster';

export const gameScale=1.12;

// Groups set proportions only. Court height varies continuously within and across them.
export function bodySize(inches:number) {
  return inches<=72?'small':inches>=80?'large':'medium';
}

// Fixed animation reference heights, independent of current roster listings.
const low=66*.0254, middle=76*.0254, high=84*.0254;
const mina=low*(gameScale*.965), val=middle*gameScale, malik=high*(gameScale*1.035);
const lowerSlope=(val-mina)/(middle-low), upperSlope=(malik-val)/(high-middle);

export function fitCourtHeight(body:Body):Body {
  // Blending the two slopes about Val gives one smooth, increasing
  // quadratic through all three anchors. Clamp to the exact endpoint rigs.
  const listedMetres=body.height;
  const t=(listedMetres-low)/(high-low);
  const slope=lowerSlope+(upperSlope-lowerSlope)*t;
  const height=listedMetres<=low ? mina
    : listedMetres>=high ? malik
    : val+(listedMetres-middle)*slope;
  return {...body,height,unit:height/100};
}
