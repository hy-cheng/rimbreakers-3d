import {PlayPhase, type MatchState} from '../../sim/types';
import type {JointPose} from './poseBlend';
import {ease} from './dunks/playback';

// Return to Sender and Skyline pass before takeoff. The live tell clock
// also lets a steal interrupt the load.
export function relayLoad(s: MatchState) {
  if (s.phase !== PlayPhase.Tell) return;
  const id=s.players[s.owner]?.id;
  if (id!=='val_kovacs' && id!=='rio') return;
  const u=(s.playElapsed??0)/(s.playDuration||.75);
  const gather=ease(u/.35), load=ease((u-.19)/.48), push=ease((u-.64)/.36);
  const coil=load-push, step=ease((u-.37)/.46);
  return {gather,coil,push,step, x:28-10*gather-6*coil+23*push,
    y:-39-24*gather+17*coil+14*push};
}
export function plantRelay(a:JointPose & { squish: number }, read:NonNullable<ReturnType<typeof relayLoad>>) {
  const {coil,push,step,gather}=read;
  a.hip=-39-3*gather+10*coil;
  a.lean=.24-.2*gather-.18*coil+.36*push;
  a.twist=.83+.14*gather-.34*coil-.14*push;
  a.tilt=-.09-.09*push;
  a.squish=0;
  const width=a.view==='side'?1:.72;
  for (const side of [-1,1]) {
    const sx=side*5.4*a.twist;
    const ax=side*(side<0?13:10+14*step)*width;
    const ay=-5-(side>0?6*Math.sin(step*Math.PI):2*push);
    const dx=ax-sx, dy=ay-a.hip-1;
    const span=Math.hypot(dx,dy);
    const knee=Math.sqrt(Math.max(0,22*22-span*span/4))/span*(a.view==='side'?1:side*.69);
    a[side<0?'left':'right']=[sx+dx*.5+dy*knee,a.hip+1+dy*.5-dx*knee,ax,ay,side<0?.18*push:0];
  }
}
