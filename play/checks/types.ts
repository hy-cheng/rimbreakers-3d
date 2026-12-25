import type {Vector3} from 'three';
import type {Pose} from '../../../../src/render/toon/rig';

// A borrowed snapshot. Retain only values copied into the rule's history.
// Pose and origin are in rig units (100 = standing height). Ball coordinates
// include contact and release corrections and are in world metres, Y up.
export type Frame={
  pose:Pose;
  origin:Vector3;
  ball:Vector3;
  contact:boolean;
  speed:number;
};
export type Finding={
  rule:string;
  joint:string;
  value:number;
  limit:number;
  unit:string;
  severity:'error'|'review';
  summary:string;
  // Include the first suspect sample when a window triggers at its end.
  span?:number;
};
