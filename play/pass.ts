import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../../src/sim/types';
import type {Approach} from '../../../src/render/2d/anticipation';
import {clamp,smooth,v,wrap} from '../../../src/render/toon/mesh';
import type {Quaternion,Vector3} from 'three';

// Let the rebounder scan up court after the take. Only the live pass
// action identifies a receiver. Until then, open onto the outlet side.
export function outletRead(s:MatchState,p:PlayerState,face:number,heading:number,
  cue:Approach|undefined,holding:boolean){
  const sending=p.actionId===A.PassChest||p.actionId===A.PassBounce;
  const next=cue?.different;
  const pending=holding&&next&&(next.action===A.PassChest||next.action===A.PassBounce);
  const board=holding&&p.actionId===A.ReboundGrab&&p.z<.1;
  if(!sending&&!pending&&!board)return;
  const other=s.players[p.actionPartner];
  const lead=sending&&other?.team===p.team&&other.index!==p.index?other:undefined;
  if(!lead&&!board)return;
  const aim=lead?Math.atan2(lead.x+.075*lead.vx-p.x,lead.y+.075*lead.vy-p.y)
    :Math.atan2((p.team? -10.5:10.5)-p.x,-p.y);
  const slow=1-smooth((Math.hypot(p.vx,p.vy)-1.1)/2.6);
  const scan=board?smooth((p.actionAge-.37)/.26):0;
  const ahead=lead?1:pending?smooth((.191-next.until)/.145):0;
  const pull=lead?1-smooth((p.actionAge-.115)/.19):Math.max(scan*.60,ahead);
  const skew=wrap(aim-heading);
  // Leading with the eyes and ribs buys a few steps for a planted pivot.
  // A running outlet leaves the hips on the travel lane.
  const drive=slow*(lead?pull:Math.max(scan*.33,ahead));
  const bearing=face+wrap(aim-face)*drive;
  return {bearing,aim,eyes:clamp(skew,-1.47,1.47),wind:clamp(skew*.58,-.6,.6),pull};
}

// A defender crowding an outlet takes the chest back to make room for
// the ball while the feet stay planted. Leave ordinary pressure intact.
export function outletRoom(s:MatchState,p:PlayerState) {
  const owner=s.players[s.owner];
  if(!owner||p===owner||owner.team===p.team||s.stop||p.z>.045)return 0;
  const action=owner.actionId;
  const loading=action===A.ReboundGrab&&s.phase===P.Carry;
  const serving=action===A.PassChest&&(s.phase===P.Carry||s.phase===P.Pass);
  if(!loading&&!serving)return 0;
  const dx=owner.x-p.x,dy=owner.y-p.y,range=Math.hypot(dx,dy);
  const toward=(dx*p.faceX+dy*p.faceY)/Math.max(.1,range);
  const window=loading?smooth((owner.actionAge-.38)/.2):1-smooth((owner.actionAge-.09)/.15);
  return smooth((.9-range)/.32)*smooth((toward-.13)/.69)*window;
}

// PassTurn c3 to c5. Carry the releasing hand along the actual target
// line for a beat. The guide leaves first, then both elbows relax.
export function followPass(target:Vector3,shoulder:Vector3,sent:Vector3,fingers:Vector3,normal:Vector3,
  pole:Vector3,chest:Quaternion,aim:number,age:number,side:number,lead:boolean,bounce:boolean){
  const release=1-smooth((age-(lead?.05:.008))/(lead?.137:.097));
  if(release<=0)return;
  const to=v(Math.sin(aim),bounce?-.6:.045,Math.cos(aim)).normalize();
  const stretch=smooth(age/.09);
  const outside=v(side*(1+stretch*1.4),0,0).applyQuaternion(chest);
  const wrist=sent.clone().add(shoulder).add(outside).addScaledVector(to,stretch*(lead?6.1:3));
  target.lerp(wrist,release);
  fingers.lerp(to,release);
  normal.lerp(v(-side*.72,-.51,.53).applyQuaternion(chest).normalize(),release);
  pole.lerp(v(side*.69,-.86,-.28).applyQuaternion(chest),release);
}
