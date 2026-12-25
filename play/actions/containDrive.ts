import type { Quaternion, Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { armLength, clamp, foreLength, mix, smooth, v, wrap } from '../../../../src/render/toon/mesh';
import type { Body, Side } from '../../../../src/render/toon/roster';

// Brissett F1521–35: check low and leave the other forearm across the lane.
// F1537–59: open the hips, fold the arms and follow. The defender may still
// have a Closeout or grounded Contest in the simulation well into the chase.
export function createContainDrive(b:Body){
  let owner=-1,stance=0,check=0;
  const across=v(),forward=v();
  return (s:MatchState,p:PlayerState,dt:number,init:boolean,busy:boolean)=>{
    const h=s.players[s.owner],a=p.actionId;
    const guarding=a>=A.GuardStance&&a<=A.Contest;
    const carry=h&&(h.actionId===A.Dribble||h.actionId===A.Crossover_L||h.actionId===A.Crossover_R);
    if(busy||!carry||s.phase!==P.Carry||s.stop||s.ultimate||s.blocked||s.oop||
       h.team===p.team||h.shotCue||h.stun||h.down||h.air||p.air||p.stun||p.down||p.reach||
       p.defenseCue==='vertical'||p.actionFlags&~(F.ContactActive|F.Loop)||
       !(a<=A.Sprint||guarding||a===A.DenyStance)||
       p.actionPartner>=0&&p.actionPartner!==s.owner){
      owner=-1;
      return;
    }
    const dx=h.x-p.x,dz=h.y-p.y,gap=Math.hypot(dx,dz);
    const weight=1-smooth((gap-2.44)/.86);
    if(!weight||gap<.01){owner=-1;return;}
    const reset=init||owner!==s.owner||dt>.1;
    owner=s.owner;
    const x=dx/gap,z=dz/gap;
    const rx=(h.team?-1:1)*(s.courtLen*.5-s.rimInset)-h.x,rz=-h.y;
    const rim=Math.max(.18,Math.hypot(rx,rz));
    // The gap alone cannot distinguish pressure from a defender on the
    // handler's back. Use the part still covered along the drive to the rim.
    const ahead=-(dx*rx+dz*rz)/rim,inside=(z*rx-x*rz)/rim;
    const speed=Math.hypot(p.vx,p.vy),approach=p.vx*x+p.vy*z;
    const runIn=smooth((approach-1.25)/1.82)*smooth((gap-1.32)/.91);
    const square=smooth((ahead+.23)/.91)*(1-runIn);
    stance=reset?square:mix(stance,square,1-Math.exp(-dt*(square<stance?24:16)));

    // Open toward the step on the way past, retaining sight of the ball.
    // The ordinary heading limit, foot pins and knee solve own the pivot.
    const bearing=Math.atan2(dx,dz),travel=Math.atan2(p.vx,p.vy);
    const turn=clamp(wrap(travel-bearing),-.89,.89)*smooth((speed-.55)/2.1);
    const face=Math.atan2(p.faceX,p.faceY);
    const aim=face+weight*wrap(bearing+mix(turn,-.24*inside,stance)-face);
    const pocket=(s.ballX-h.x)*z-(s.ballY-h.y)*x;
    const sideRead=mix(pocket,-inside,smooth((Math.abs(inside)-.10)/.23));
    if(reset||Math.abs(sideRead)>.12)check=sideRead>0?1:-1;
    const low=smooth((.55*b.height-s.ballZ)/(.38*b.height));
    const fold=smooth((1.16-gap)/.39);
    const shift=clamp((p.vx*z-p.vy*x)/3,-1,1);
    const closing=approach-x*h.vx-z*h.vy;
    const room=.423+.145*smooth((closing-.12)/1.22);
    // Shape the targets before the driver's time, reach and body-clearance
    // limits. A shot, pass, screen or actual bite owns the next sample.
    function arm(side:Side,chest:Quaternion,shoulder:Vector3,goal:Vector3,pole:Vector3,
                 fingers:Vector3,normal:Vector3,upper:number,lower:number){
      forward.set(0,0,1).applyQuaternion(chest).setY(0).normalize();
      across.set(forward.z,0,-forward.x);
      const dir=(u:number,y:number,d:number)=>v(0,y).addScaledVector(across,u)
        .addScaledVector(forward,d).normalize();
      const lead=side===check;
      const load=side*shift;
      const u=lead?dir(side*(.34+.18*fold),-.68-.14*fold,.68-.50*fold):
        dir(side*.94,-.34+.10*load,-.21);
      const f=lead?dir(-side*.13,.24-.39*low+.09*load,1):
        dir(side*.91,-.13+.12*load,.38);
      const tip=lead?dir(side*.21,.42-.46*low,1):f.clone();
      const palm=lead?dir(-side*.43,-.48,1):dir(-side*.18,-.54,1);
      const swing=dir(side*.21,-Math.cos(upper),Math.sin(upper));
      const bend=dir(-side*.08,-Math.cos(lower),Math.sin(lower));
      u.lerp(swing,1-stance).normalize();
      f.lerp(bend,1-stance).normalize();
      tip.lerp(bend,1-stance).normalize();
      palm.lerp(dir(-side,0,.18),1-stance);
      goal.lerp(shoulder.clone().addScaledVector(u,armLength).addScaledVector(f,foreLength),weight);
      // Keep the checking fingertips and the forward pump clear of the
      // handler's torso. Fold sooner on a fast close, leave the lane arm out.
      const along=(goal.x*x+goal.z*z)*b.unit;
      const lateral=(goal.x*z-goal.z*x)*b.unit;
      const give=Math.max(0,room+along-gap)*(1-smooth((Math.abs(lateral)-.18)/.27));
      if(give){
        goal.addScaledVector(v(x,0,z),-give/b.unit);
        goal.addScaledVector(across,side*.25*give/b.unit);
      }
      pole.lerp(u.sub(f).normalize(),weight);
      fingers.lerp(tip,weight).normalize();
      normal.lerp(palm.addScaledVector(tip,-palm.dot(tip)).normalize(),weight).normalize();
    }
    return {aim,stance:mix(guarding?1:0,stance,weight),arm};
  };
}
