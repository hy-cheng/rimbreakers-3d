import type { Quaternion, Vector3 } from 'three';
import { EWebAction as A, PlayPhase, WebActionFlags as Flag, type MatchState } from '../../../sim/types';
import { Joint, hipY, kneeY, ankleY, smooth, clamp, v } from '../../toon/mesh';
import { reach } from '../../toon/rig';
import { soleHeight } from '../../toon/shoes';
import type { Body } from '../../toon/roster';
import type { Frame } from '../performance';

type Actor = { frame?: Frame; b: Body };
type Foot = { j: Joint; point: Vector3; rotation: Quaternion; low: number; receive?: Vector3 };
type Load = { actor: Actor; carrier: Actor; feet: Foot[]; hip: Vector3; clock: number };
type Step = { load: Load; brace?: Vector3; start: number };

function floor(q: Quaternion) {
  return soleHeight(-Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1)));
}

function seat(f: Frame, u: number, step: Step, age: number) {
  const {load,brace}=step;
  // A grounded poster sends the defender sideways while the clock holds.
  // Let the trunk take that impulse over the last two steps of the fall.
  const offset=brace ? brace.clone().multiplyScalar(1-smooth((age+1.45)/4.25))
                     : v(0,-.072*(1-smooth(age/3)),0);
  const pose=f.pose=f.pose.map(j=>({at:j.at.clone().addScaledVector(offset,1/u),rotation:j.rotation.clone()}));
  for (const leg of load.feet) {
    const j=leg.j;
    const endFloor=floor(pose[j].rotation);
    const shoe=pose[j];
    const raw=shoe.at.clone().add(f.origin).multiplyScalar(u).sub(offset);
    const post=leg.low<.012;
    const from=brace ? smooth((age+1)/(post?5:3.5)) : smooth((age+1)/(post?6:5));
    const to=leg.point.clone().lerp(raw,from);
    shoe.rotation.slerp(leg.rotation,1-from);
    const bottom=floor(shoe.rotation)*u;
    const low=raw.y-endFloor*u;
    if (brace) {
      if (post) {
        const sweep=smooth((age+.42)/4.35);
        to.copy(leg.point).lerp(raw,sweep);
        to.y=bottom+Math.sin(Math.PI*sweep)*.135*smooth(age)+low*sweep;
      } else {
        // Catch the stumble on the other instep before both legs tuck.
        leg.receive??=leg.point.clone().lerp(raw,.70);
        to.copy(leg.point).lerp(leg.receive,smooth((age+1)/2))
          .lerp(raw,smooth((age-2)/2));
        to.y=bottom+leg.low*(1-smooth(age))+low*smooth((age-2)/2);
      }
    } else {
      // Drive off the loaded shoe. The trailing knee can fold immediately.
      to.y=bottom+leg.low*(1-from)+low*(post?.20+.80*smooth(age/4):.68+.32*smooth(age/3));
    }
    const base=pose[j-2].at.clone();
    const end=to.multiplyScalar(1/u).sub(f.origin);
    // Reserve a bend and release the toe when the post has run out of reach.
    const span=(hipY-ankleY)*.977, dx=base.x-end.x, dz=base.z-end.z;
    end.y=Math.max(end.y,base.y-Math.sqrt(Math.max(0,span*span-dx*dx-dz*dz)));
    const forward=v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
    const side=v(1,0,0).applyQuaternion(shoe.rotation);
    shoe.at.copy(reach(pose,j-2,base,end,forward,hipY-kneeY,kneeY-ankleY,side));
  }
}

export function createChallengeRise() {
  let load:Load|undefined, step:Step|undefined;
  function reset() {load=undefined;step=undefined;}
  function apply(s:MatchState,actors:readonly Actor[]) {
    const p=s.players[s.dunkChallenger??-1], carrier=actors[s.owner], actor=actors[p?.index];
    const f=actor?.frame;
    if (s.phase!==PlayPhase.Dunk || !p || !carrier || p.actionPartner!==s.owner ||
        s.stop || s.paused || !f || f.guided || f.contact) return reset();
    const u=actor.b.unit;
    const point=(j:Joint)=>f.pose[j].at.clone().add(f.origin).multiplyScalar(u);
    if (p.actionId===A.Closeout || p.actionId===A.Contest) {
      step=undefined;
      const feet=[Joint.RFoot,Joint.LFoot].map(j=>{
        const rotation=f.pose[j].rotation.clone(),at=point(j);
        return {j,rotation,point:at,low:at.y-u*floor(rotation)};
      });
      load=!p.z && !p.down && feet.some(k=>k.low<.012)
        ? {actor,carrier,feet,hip:point(Joint.Hip),clock:s.live} : undefined;
      return;
    }
    if (p.actionId!==A.Block) return reset();
    if (load) {
      const dt=s.live-load.clock;
      if (dt<=0 || dt>.025) return reset();
      const hit=load.hip.clone().sub(point(Joint.Hip)).setY(0);
      // A short shove can still sweep the post out from under a turned hip.
      const swept=load.feet.some(k=>k.low<.012 && k.point.clone().sub(point(k.j)).setY(0).length()>.25);
      if (p.down && !p.z && s.freeze && (p.actionFlags&Flag.Poster) && (hit.length()>.24||swept)) {
        step={load,brace:hit,start:s.live};
      } else if (s.ultimate && p.z>.1 && !(p.actionFlags&Flag.ContactActive) && swept) {
        step={load,start:s.live};
      }
      load=undefined;
    }
    if (!step) return;
    const age=(s.live-step.start)*60;
    if (actor!==step.load.actor || carrier!==step.load.carrier || age<0 || age>=5 ||
        (!step.brace && (!p.z || p.actionFlags&Flag.ContactActive))) return reset();
    seat(actor.frame={...f},u,step,age);
  }
  return {apply,reset};
}
