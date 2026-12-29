import { smooth } from '../toon/mesh';

// The driver stores this height in the next socket. On a split tick the
// downward bias must share the socket's time budget or it can erase the
// entire rebound. First contact has no velocity limit. Keep the authored
// depth for long steps and allow for float rounding of the live clock.
export function dribbleHeight(elevation:number,radius:number,dt:number,previousContact:boolean){
  const fraction=previousContact && Number.isFinite(dt) && dt>0 && dt<1/60-.0001 ? dt*60 : 1;
  return Math.max(radius,elevation-.065*fraction*smooth((.44-elevation)/.24));
}
