import type { Quaternion, Vector3 } from 'three';
import { ankleY, clamp, hipY, Joint, kneeY, smooth, v } from '../../toon/mesh';
import { place, reach, type Pose } from '../../toon/rig';
import type { Body, Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';

// tt-7343299416641604865 F28–40: the long brake shoe carries the
// turn. F40–52: draw it back as the bounce moves to the trailing hip.
// Ordinary backpedal input keeps the actual hand and simulation clock.
export function createRetreatPlant(b:Body){
  const line=v(),axis=v(),mark=v(),target=v(),toe=v();
  let prior=0,armed=0,age=1,leg=0;
  function sample(vx:number,vz:number,fx:number,fz:number,dt:number,enabled:boolean,chest:Quaternion){
    if(!enabled||dt<=0||dt>.05){
      prior=armed=0;age=1;leg=0;
      return 0;
    }
    const speed=Math.hypot(vx,vz);
    age+=dt;
    armed-=dt;
    // A straight stop and a sideways cut must not predict a retreat.
    if(prior>2.6&&speed<3.55&&prior-speed>9*dt&&vx*fx+vz*fz>.83*speed){
      line.set(vx,0,vz).normalize();
      armed=.36;
    }
    prior=speed;
    const along=vx*line.x+vz*line.z;
    if(armed>0&&along<-.04&&along<-.82*speed){
      age=0;armed=0;leg=0;
    }
    if(age>=.48)return 0;
    const load=smooth(age/.105)*(1-smooth((age-.19)/.255));
    // Counter the generic change-of-direction lean. The player still
    // faces the basket while pushing away from the defender.
    axis.set(line.z,0,-line.x);
    chest.premultiply(chest.clone().setFromAxisAngle(axis,.36*load));
    return 3.1*load;
  }
  function pocket(ball:Vector3,hand:Side,radius:number){
    if(age>=.50)return;
    const low=1-smooth((ball.y-radius)*b.unit/.80);
    const weight=smooth(age/.21)*(1-smooth((age-.285)/.215));
    // Stay outside the returning knee. Keep height, floor tick and
    // handedness even when the retreat starts between two bounces.
    axis.set(line.z,0,-line.x);
    const side=hand*ball.dot(axis);
    if(side<=0)return;
    const w=weight*smooth(side/8);
    // The renderer may start from its previous guided socket. Aim at
    // a hip-relative destination instead of accumulating offsets.
    const depth=(.20-.30*low)/b.unit;
    ball.addScaledVector(axis,hand*w*(.47/b.unit-side))
      .addScaledVector(line,w*(depth-ball.dot(line)));
  }
  function finish(pose:Pose,origin:Vector3){
    if(age>=.276)return;
    if(age===0){
      const left=pose[Joint.LFoot],right=pose[Joint.RFoot];
      leg=left.at.dot(line)>right.at.dot(line)?Joint.LThigh:Joint.RThigh;
      const lead=pose[leg+2];
      if(lead.at.dot(line)<15||lead.at.y>ankleY+3){leg=0;return;}
      mark.copy(lead.at).add(origin);
    }
    if(!leg)return;
    const foot=pose[leg+2],hip=pose[leg].at;
    const release=smooth((age-.077)/.199);
    const weight=smooth(age/.056)*(1-release);
    if(!weight)return;
    toe.set(0,0,1).applyQuaternion(foot.rotation);
    target.subVectors(mark,origin);
    target.y=soleHeight(-Math.asin(clamp(toe.y,-1,1)));
    target.lerp(foot.at,1-weight);
    target.y+=2.8*Math.sin(Math.PI*release);
    // Never extend beyond the live thigh and shin.
    axis.subVectors(target,hip).setY(0);
    const room=Math.sqrt(Math.max(0,(hipY-ankleY-.04)**2-(hip.y-target.y)**2));
    if(axis.length()>room)target.addScaledVector(axis,room/axis.length()-1);
    const tip=reach(pose,leg,hip,target,toe,hipY-kneeY,kneeY-ankleY,
      axis.set(1,0,0).applyQuaternion(foot.rotation));
    place(pose,leg+2,tip,foot.rotation);
  }
  return {sample,pocket,finish};
}
