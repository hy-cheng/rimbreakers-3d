import type {Vector3} from 'three';
import {ankleY,clamp,hipY,kneeY,legJoint,mix,smooth,v,wrap} from '../../../../src/render/toon/mesh';
import {place,reach,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {soleHeight} from '../../../../src/render/toon/shoes';

// A loaded drive starts over a bent leg. On the last step the front shoe
// accepts weight first, the trailing heel clears the floor, then the front
// foot can gather. Keep the running cycle and live ball on their clocks.
export function createAttackStep(b:Body){
  const shoes=sides.map(()=>({at:v(),heading:0,pitch:0}));
  const axis=v(),toe=v();
  let last=0,ready=false,flight=1,load=0,braking=0,recent=0;
  let elapsed=1,trail:Side=-1,watchStop=false,threshold=false;
  const state={drop:0,pitch:0,feet};
  function feet(pose:Pose,origin:Vector3){
    // A shortening stride can cross the new stance boundary with the
    // rear heel still airborne. Finish the swing from its last position.
    if(watchStop){
      const gap=(shoes[1].at.dot(axis)-shoes[0].at.dot(axis))*b.unit;
      const rear:Side=gap>0?-1:1;
      const start=shoes[rear===1?1:0];
      const end=pose[legJoint(rear)+2].at;
      const shift=Math.hypot(start.at.x-origin.x-end.x,start.at.z-origin.z-end.z)*b.unit;
      if(Math.abs(gap)>.57&&(threshold||shift>.19)){
        trail=rear;
        elapsed=0;
      }
    }
    for(const side of sides){
      const f=shoes[side===1?1:0],j=legJoint(side),shoe=pose[j+2];
      toe.set(0,0,1).applyQuaternion(shoe.rotation);
      let pitch=-Math.asin(clamp(toe.y,-1,1)),heading=Math.atan2(toe.x,toe.z);
      if(elapsed<.32){
        const rear=side===trail;
        const t=clamp(rear?elapsed/.178:(elapsed-.178)/.142);
        const move=smooth(t),arc=Math.sin(Math.PI*t);
        const goal=f.at.clone().sub(origin).lerp(shoe.at,move);
        const clearance=mix(Math.max(0,f.at.y-soleHeight(f.pitch))*(1-smooth(elapsed/.052)),
          Math.max(0,shoe.at.y-soleHeight(pitch)),move);
        pitch=mix(f.pitch,pitch,move)+arc*(rear?.37:.17)*(1.2-.45*t);
        heading=f.heading+wrap(heading-f.heading)*move;
        goal.y=soleHeight(pitch)+clearance+arc*arc*(rear?5.8:2.85);
        const pole=yawPitch(heading);
        const ankle=reach(pose,j,pose[j].at,goal,v(0,0,1).applyQuaternion(pole),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(pole));
        place(pose,j+2,ankle,yawPitch(heading,pitch));
      }else{
        f.at.copy(shoe.at).add(origin);
        f.at.y=shoe.at.y;
        f.pitch=pitch;f.heading=heading;
      }
    }
  }
  return (speed:number,yaw:number,dt:number,init:boolean,eligible:boolean)=>{
    if(init||!eligible||dt<=0||dt>.065){
      last=speed;ready=false;flight=elapsed=1;load=braking=recent=0;return;
    }
    const accel=(speed-last)/dt;
    if(ready&&last<.55&&speed>=.55&&accel>3)flight=0;
    flight+=dt;
    load+=clamp((accel>1?1:0)-load,-dt*9,dt*10);
    const launch=smooth(flight/.09)*(1-smooth((flight-.13)/.26))*load;
    recent=speed>2?.24:Math.max(0,recent-dt);
    const stopping=ready&&recent>0&&accel< -2&&speed<2.15;
    braking+=clamp((stopping?1:0)-braking,-dt*5.5,dt*11);
    elapsed+=dt*(speed>1.4?1.65:1);
    watchStop=stopping&&elapsed>=.32;
    threshold=last>=1.1&&speed<1.1;
    if(watchStop)axis.set(Math.sin(yaw),0,Math.cos(yaw));
    state.pitch=.16*launch+.068*braking;
    state.drop=3.65*launch+4.6*braking;
    last=speed;ready=true;
    return state;
  };
}
