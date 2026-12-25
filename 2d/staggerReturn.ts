import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import type { EuroPlant } from './euroPlant';
import { footDirection, turnShoes } from './illustratedFootwear';

export interface Stagger {
  cam: CourtCamera;
  x: number; y: number;
  at: number; time: number;
  serial: number;
  stepped?: boolean;
}

// Amara reaches the last stride with a loaded lead foot. Reuse the cropped
// plant layer between gait drawings so the sole stays in court space.
const supportFrames = new WeakMap<Pose, EuroPlant & { owner: number; cancelled?: boolean }>();
export function staggerPlant(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState, sole: Sole) {
  let plant = supportFrames.get(a);
  if (plant?.cancelled) return;
  if (!a.stagger?.stepped || a.stagger.cam !== cam || a.illustrated !== 'amara_okafor' ||
      p.actionId !== Act.DefenderRecover || p.actionSpan < .95 || !eligible(p, s) ||
      a.view !== 'side' || a.action !== 'guard' || s.phase !== PlayPhase.Carry ||
      cam.getCameraMode() !== 'sideline' || footDirection(a, 1) < .55 ||
      sole(a, a.right).lift > .45 || sole(a, a.left).lift < 2 || a.right[2] < 15 ||
      (plant && (plant.dir !== a.dir || plant.serial !== p.actionSerial || plant.owner !== s.owner ||
        s.live < plant.live || s.live - plant.phase > .068))) {
    if (plant) plant.cancelled = true;
    return;
  }
  if (!plant) {
    if (p.actionAge < .90 || a.stagger.time !== s.live) return;
    plant = { cam, owner: s.owner, serial: p.actionSerial, dir: a.dir, side: 1, x: p.x, y: p.y,
      offset: (a.x - cam.project(p.x, p.y, 0).x) / a.scale, live: s.live, phase: s.live, dirty: true };
    supportFrames.set(a, plant);
  }
  const held = plant.pose;
  if (held && plant.live === s.live) return plant;
  const right: Leg = [...a.right];
  const dx = (cam.project(plant.x, plant.y, 0).x - a.x) / a.scale + plant.offset;
  const delta = Math.max(-12, Math.min(0, dx * a.dir / (1 + .6 * a.squish)));
  right[2] += delta;
  right[0] += delta * .5;
  plant.live = s.live;
  plant.dirty = !held || held.right[2] !== right[2];
  plant.pose = { ...a, right, density: held?.density ?? 0, sprite: held?.sprite, uniform: held?.uniform };
  return plant;
}

function eligible(p: PlayerState, s: MatchState) {
  return !p.air && !p.down && !p.stun && p.z <= .04 && !s.ultimate && !s.blocked &&
    p.team !== s.team && p.index !== s.owner && (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Pass);
}

// Mirroring the held drawing before the recovery pose arrives swaps the planted foot twice.
export function holdStagger(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState) {
  const h = a.stagger;
  return h && h.cam === cam && cam.getCameraMode() === 'sideline' && a.view === 'back' &&
    p.actionId === Act.DefenderRecover && p.actionAge < .15 && s.live >= h.time &&
    s.live-h.time < .085 && eligible(p,s);
}

type Sole = (a: Pose, l: Leg) => {x:number;lift:number};

function rememberLegs(a: Pose) {
  a.profileLegs ??= { left:[...a.left], right:[...a.right] };
}

export function staggerReturn(a: Pose, previous: Pose | undefined, cam: CourtCamera,
    p: PlayerState, s: MatchState, speed: number, lateral: number, sole: Sole) {
  if (!eligible(p,s) || cam.getCameraMode() !== 'sideline') return;
  const time = s.live;
  if (p.actionId === Act.DefenderBite) {
    a.stagger = { cam, x:p.x, y:p.y, at:time, time, serial:p.actionSerial };
    return;
  }
  const prior = previous?.stagger;
  if (!previous || !prior || prior.cam !== cam || time < prior.time ||
      time-prior.time >= .10 || time-prior.at >= .82) return;
  const serial = (p.actionSerial-prior.serial)&65535;
  if (serial === 2 && prior.stepped && ((p.actionId === Act.DenyStance && a.action === 'guard' && p.actionAge <= .11) ||
       (p.actionId === Act.Run && a.action === 'guard' && p.actionAge <= .065)) &&
      a.view === 'side' && previous.dir === a.dir) {
    // Lead the shoe out of the last recovery drawing instead of collapsing behind its heel.
    if (footDirection(a,-1) > .35) {
      const l = a.left, dx = l[2]+5.4*a.twist, dy = l[3]-a.hip-1;
      const minX = -5.4*a.twist+dx*(l[1]-a.hip-1)/Math.max(1,dy)+4;
      if (l[0] < minX) {
        rememberLegs(a);
        l[0] = minX;
      }
      // Keep Amara's knee loaded on the first short running drawing.
      // Fade out as the shin unfolds, without moving the ankle or toe.
      if (p.actionId === Act.Run && a.illustrated === 'amara_okafor' && footDirection(a, 1) > .6) {
        const r = a.right;
        const shin = Math.hypot(r[0] - r[2], r[1] - r[3]);
        const bend = Math.min(4.5, 4.5 + r[2] - r[0], 4.5 * (16.5 - shin));
        if (bend > 0) {
          rememberLegs(a);
          r[0] += bend;
          r[1] -= bend * .5;
        }
      }
      a.stagger = { ...prior,time };
    }
    return;
  }
  if (serial !== 1 || p.actionId !== Act.DefenderRecover) return;
  const h = a.stagger = { ...prior,time };
  if (speed < .5) { h.x=p.x; h.y=p.y; }
  // A stationary recovery must load the other shoe before lifting this one.
  if (speed < .15 && a.dir === previous.dir && a.view === 'back') {
    for (const side of [-1,1] as const) {
      const leg = side<0 ? a.left : a.right, other = side<0 ? a.right : a.left;
      const foot = sole(a,leg), old = sole(previous,side<0 ? previous.left : previous.right);
      if (old.lift < .55 && foot.lift > 1 && sole(a,other).lift > .65) {
        rememberLegs(a);
        leg[2]=old.x-2*side; leg[3]=-5; leg[4]=0;
        leg[0]+=(old.x-foot.x)*.5; leg[1]+=foot.lift*.5;
      }
    }
  }
  // Recovery and pursuit share a serial. During the held guard drawing,
  // time the step by projected court travel instead of clip phase.
  const x=(a.x-cam.project(prior.x,prior.y,0).x)/a.scale, d=Math.abs(x);
  if (a.action !== 'guard' || speed < 1.8 || Math.abs(lateral) <= .53 || d <= 2) return;
  rememberLegs(a);
  h.stepped=true;
  if (a.view==='side' && (footDirection(a,-1)<.2 || footDirection(a,1)<.2)) turnShoes(a,1.17);
  const travel=Math.sign(x)*a.dir, u=(d+1)%40, fade=Math.min(1,(d-2)/10);
  for (const side of [-1,1] as const) {
    const l=side===-1 ? a.left : a.right, advance=side===travel, t=advance ? u : (u+20)%40;
    let target=(advance ? 1 : -1)*16 + (t<=20 ? 10-t : t-30);
    let height=t<20 ? 0 : 5.5*Math.sin(Math.PI*(t-20)/20);
    // Let the trailing heel leave the floor as the chase runs out.
    if (!advance && target < -13 && p.actionSpan > .95 && p.actionAge > .89) {
      const push=Math.min(1,(p.actionAge-.89)/.05);
      target+=(-13-target)*push;
      height=Math.max(height,4*push);
    }
    const hx=side*a.twist*5.4, hy=a.hip+1;
    l[2]+=(target*travel-(a.view==='back' ? side*2 : 3.4)-l[2])*fade;
    l[3]+=(-5-height-l[3])*fade;
    l[4]*=1-fade;
    const dx=l[2]-hx,dy=l[3]-hy,dist=Math.hypot(dx,dy);
    const pole=a.view==='side' ? (side>0 ? .92 : .57) : side*.75;
    const bend=Math.min(13,Math.sqrt(Math.max(0,21.7**2-dist**2/4)))*pole;
    l[0]=hx+dx*.5+bend*dy/dist;
    l[1]=hy+dy*.5-bend*dx/dist;
  }
}


