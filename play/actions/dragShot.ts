import {ankleY,clamp,hipY,Joint,kneeY,mix,smooth,v} from '../../toon/mesh';
import {place,reach,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

import type {Vector3} from 'three';
import {EWebAction as A,type PlayerState} from '../../../../src/sim/types';
import type {Side} from '../../toon/roster';

type Direction=(x:number,y:number,z:number)=>Vector3;

// tt-7554579476571524370. F17-23 sell, F26-29 floor, F32-38 drive,
// F41-47 brake and collect. The regular shot owns F50 onward.
// Court +Y is model -X when looking toward the +X hoop.
export function dragShot(p:PlayerState,enabled:boolean){
  if(!enabled||!p.crossShotSide||(p.actionId!==A.Crossover_L&&p.actionId!==A.Crossover_R))return;
  const to:Side=p.crossShotSide>0?-1:1;
  const t=p.actionPhase,enter=smooth(t/.2),push=smooth((t-.18)/.41);
  const gather=smooth((t-.67)/.33),sink=enter*(1-.64*gather);
  const hand:Side=t<.5?to===1?-1:1:to;
  return {
    hand,both:t>=.83,
    drop:6.4*sink,shift:to*enter*mix(-3.6,3.8,push)*(1-gather),
    turn:to*(push-.5)*.52*enter*(1-gather),pitch:.27*sink,roll:-to*.12*enter*(1-gather),
    step(side:Side,goal:Vector3,lift:number,dir:Direction){
      const leading=side===to;
      const step=leading?smooth((t-.13)/.41):smooth((t-.50)/.39);
      const wide=leading?mix(13,19,step):mix(18,10,step);
      goal.lerp(dir(side*mix(wide,10,gather),0,leading?mix(-3,6,step):mix(3,-4,step)),enter);
      return mix(lift,5.2*Math.sin(Math.PI*step)**2,enter);
    },
    pocket(local:Vector3,previous:Vector3,dir:Direction,r:number){
      // One bounce with a sharp reversal on the floor. Keep the ball
      // beyond the leading knee until the second hand joins the gather.
      const floor=.5;
      const arc=t<floor?1-(t/floor)**2:1-(1-Math.min(1,(t-floor)/.31))**2;
      const height=mix(r,41,arc)+13*gather;
      const path=dir(to*mix(mix(-25,24,smooth((t-.22)/.56)),6,gather),height,22+7*Math.sin(Math.PI*t));
      // An incoming dribble can be in the opposite hand. Carry it
      // across the body through the sell before driving it to the floor.
      if(t<.29){
        local.copy(previous).lerp(path,.112+t*2.14);
        local.y=mix(previous.y,path.y,Math.min(1,.24+t*3.8));
      }
      else local.copy(path);
    }
  };
}

// The incoming run can have a heel above the other knee. Carry the
// displayed stride into the drag instead of restarting the swing clock.
export function createDragEntry(){
  const feet=[Joint.RThigh,Joint.LThigh].map(leg=>({leg,last:v(),velocity:v(),start:v(),lead:v()}));
  const target=v(),axis=v(),toe=v();
  let active=false;
  return (pose:Pose,origin:Vector3,phase:number,dt:number,init:boolean)=>{
    if(init||phase<0)active=false;
    const entering=!active&&!init&&phase>=0&&phase<.1;
    for(const f of feet){
      const shoe=pose[f.leg+2],hip=pose[f.leg].at;
      if(entering){
        f.start.copy(f.last);
        f.lead.copy(f.velocity).clampLength(0,610);
      }
      if((entering||active)&&phase<.28){
        const blend=smooth(phase/.28);
        toe.set(0,0,1).applyQuaternion(shoe.rotation);
        const floor=soleHeight(-Math.asin(clamp(toe.y,-1,1)));
        target.subVectors(f.start,origin).addScaledVector(f.lead,.036*(1-Math.exp(-phase*12)));
        target.lerp(shoe.at,blend);
        target.y=Math.max(floor,target.y);
        axis.subVectors(target,hip).setY(0);
        const room=Math.sqrt(Math.max(0,(hipY-ankleY-.04)**2-(hip.y-target.y)**2));
        if(axis.length()>room)target.addScaledVector(axis,room/axis.length()-1);
        const tip=reach(pose,f.leg,hip,target,toe,hipY-kneeY,kneeY-ankleY,
          axis.set(1,0,0).applyQuaternion(shoe.rotation));
        place(pose,f.leg+2,tip,shoe.rotation);
      }
      f.velocity.copy(shoe.at).add(origin).sub(f.last).multiplyScalar(init||dt<=0?0:1/dt);
      f.last.copy(shoe.at).add(origin);
    }
    active=entering||active;
  };
}
