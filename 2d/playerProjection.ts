import type { CourtCamera } from '../court';
import { smoothStep as ramp } from './easing';
import type { PlayerState } from '../../sim/types';

export type Axis = [number, number, number];

// A projected unit vector at the athlete, in local sprite units. z points
// toward the viewer. Divide x and y by (1-z/distance) at each endpoint,
// so the elbow and the wrist can have different perspective and depth.
export interface BodyView {
  f: Axis;
  up: Axis;
  side: Axis;
  distance: number;
}

export function bodyView(cam: CourtCamera, p: PlayerState, dir: number, size: number,
    jointHeight: number, fx = p.faceX, fy = p.faceY): BodyView | undefined {
  const m = cam.lens?.matrixWorld?.elements;
  if (!m) return;
  const unit = size / 42;
  const x = p.x-m[12], y = p.y-m[14], z = p.z-m[13];
  const root = -(m[8]*x + m[9]*z + m[10]*y);
  const h = z + jointHeight*unit;
  const distance = root - m[9]*jointHeight*unit;
  if (distance < .01 || root < .01 || !(unit > 0)) return;
  // Off-axis perspective. The two slopes are zero only on the optical axis.
  const across = (m[0]*x + m[1]*h + m[2]*y)/distance;
  const lift = (m[4]*x + m[5]*h + m[6]*y)/distance;
  const magnify = root/distance;
  const axis = (u:number, v:number, w:number):Axis => {
    const toward = m[8]*u + m[9]*v + m[10]*w;
    return [magnify*dir*(m[0]*u + m[1]*v + m[2]*w + across*toward),
      -magnify*(m[4]*u + m[5]*v + m[6]*w + lift*toward), toward];
  };
  const length = Math.hypot(fx,fy);
  if (length < .001) return;
  fx /= length; fy /= length;
  return {f:axis(fx,0,fy), up:axis(0,1,0), side:axis(-fy,0,fx), distance:distance/unit};
}

export function segment(view:BodyView, forward:number, up:number, side:number, length?:number):Axis {
  const factor = length===undefined ? 1 : length/Math.max(1e-5,Math.hypot(forward,up,side));
  const {f,up:h,side:r}=view;
  return [factor*(f[0]*forward+h[0]*up+r[0]*side), factor*(f[1]*forward+h[1]*up+r[1]*side),
    factor*(f[2]*forward+h[2]*up+r[2]*side)];
}

export function projected(view:BodyView, forward:number, up:number, side:number):Axis {
  const delta = segment(view,forward,up,side);
  const k = view.distance/(view.distance-delta[2]);
  delta[0]*=k; delta[1]*=k;
  return delta;
}

// Both the approach and the exchange share the same two physical pockets.
// lane is signed in the handler's local right direction, independent of
// which sleeve happens to be facing the lens. lift is zero at the floor.
export function dribblePlane(view: BodyView, lane: number, lift: number) {
  const rear = ramp(-.04, -.58, view.f[2]);
  const profile = 1-ramp(.07, .48, Math.abs(view.f[2]));
  const far = profile*ramp(-.08, -.68, view.side[2]*lane);
  // A rolling knee obscures the far pocket in profile. Send that bounce
  // farther forward. In the trailing view let it clear the outside hip.
  const [across,ground,depth] = projected(view,16+5*(1-lift)+far*10.4,0,(20+1.5*lift)*lane);
  const open = lane*Math.sign(view.side[0])*(19+1.5*lift);
  const cover = ramp(.12,.95,Math.abs(lane))*rear;
  return {x:across+(open-across)*cover, ground, depth, rear, far};
}
