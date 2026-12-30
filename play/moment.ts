import type {Vector3} from 'three';
import type {CourtCamera} from '../court';

// World metres, Y up. All ages are in 60 Hz ticks. An absent beat has
// age -1. The view is stable for a tick and belongs to this camera only.
export type Signature = 'death'|'between'|'under'|'shake'|'stepback'|'ultimate'|'dunk'|'layup';
export interface Moment {
  id:number;
  kind:Signature;
  owner:number;
  partner:number;
  team:number;
  name:string;
  strength:number;
  color:string;
  dunk:boolean;
  activated:boolean; // observed the beginning, rather than landing in a replay mid-move
  poster:boolean;
  reduced:boolean;
  age:number;
  charge:number; // 0..1
  progress:number; // 0..1 through the active move, 1 after the hit
  launchAge:number;
  hitAge:number;
  landAge:number;
  origin:Vector3;
  direction:Vector3;
  ball:Vector3;
  focus:Vector3; // current source of light, hand to rim
  power:number; // 0..1, includes tier and envelope
  rim:Vector3;
  feet:readonly Vector3[]; // actual left and right sole locations
  launch:Vector3; // planted shoe
  landing:Vector3;
}

const views=new WeakMap<CourtCamera,Moment>();
export function momentFor(cam:CourtCamera){return views.get(cam);}
export function setMoment(cam:CourtCamera,m?:Moment){
  if(m)views.set(cam,m);
  else views.delete(cam);
}
