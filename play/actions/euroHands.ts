import type { Vector3 } from 'three';
import { armLength, foreLength, smooth, v } from '../../toon/mesh';
import type { Side } from '../../toon/roster';

// Inward during the sell, under the ball as the shooting elbow rises.
export function euroNormal(n:Vector3,across:Vector3,forward:Vector3,side:Side,roll:number){
  n.copy(across).multiplyScalar(side*(-.94+.79*roll)).addScaledVector(forward,.34-.29*roll);
  n.y=.12+.88*roll;
  n.normalize();
}

interface Arm { target:Vector3; fingers:Vector3; normal:Vector3 }

// Work from the fitted shoulder to the palm pad. The elbow lies on the
// two-link bend circle. Turning the fingertips around the contact normal
// changes the wrist socket, so refit the circle after turning the hand.
export function euroHands(){
  const pad=v(),axis=v(),bend=v(),fore=v(),aim=v(),out=v(),n=v(),goal=v(),pole=v();
  const lateral=v(),front=v();
  const fitted={requested:goal,target:v(),normal:v(),fingers:v(),hinge:v()};
  return (side:Side,hand:Side,t:number,held:boolean,shoulder:Vector3,chest:Vector3,ball:Vector3,
          across:Vector3,forward:Vector3,r:number,arm:Arm,hinge:Vector3,pressure=0,compact=0)=>{
    const ramp=(a:number,b:number)=>smooth((t-a)/(b-a));
    const guide=side!==hand;
    // Round the guide elbow around the ribs on the cross. Roll the palm
    // with it, then open again only as the ball comes back into reach.
    const drawAcross=guide&&held?ramp(.215,.315)*(1-ramp(.335,.425)):0;
    const shieldOpen=guide&&held?ramp(.522,.615)*(1-ramp(.65,.735)):0;
    const roll=ramp(.48,.748),high=ramp(.64,.765);
    const peel=guide?ramp(.605,.698):0;
    const weight=1-ramp(.90,.975);
    out.copy(across).multiplyScalar(side);
    pole.copy(out).multiplyScalar(.68).addScaledVector(forward,-.68-.28*high);
    pole.y=-.62-.28*roll+.66*high;
    if(guide){
      // Open the guide elbow around the near rib rather than reaching
      // through it when the shoulders turn into the first step.
      pole.copy(shoulder).sub(chest).setY(0).normalize().lerp(out,.72).addScaledVector(forward,-.59);
      pole.y=-.76;
    }
    if(guide){
      n.copy(out).negate().addScaledVector(forward,.29-.29*drawAcross-.42*shieldOpen);
      n.y=.09;
      n.normalize();
    }else euroNormal(n,across,forward,side,roll);
    // Keep the heel of the hand under the rising ball. Turn around its
    // outside only as the ball clears the shoulder, then open for release.
    if(held&&!guide&&t>.60&&t<.78){
      const under=ramp(.60,.678)*(1-ramp(.675,.728));
      const turn=ramp(.675,.728)*(1-ramp(.728,.78));
      n.addScaledVector(out,.41*under-.38*turn).normalize();
    }
    // Roll the shooting palm toward the side of the ball while it is
    // tucked. Preserve the original tangent as the arm extends again.
    if(held&&!guide&&t>.28&&t<.475){
      const tuck=ramp(.28,.365)*(1-ramp(.402,.475))*
        smooth((28-axis.subVectors(ball,chest).length())/2.6);
      if(tuck)n.addScaledVector(forward,-.21*tuck).normalize();
    }
    // Receive a low, rising ball on the near face of the palm.
    // Let the guide fold progressively as shoulder distance closes.
    const draw=held?ramp(.082,.135)*(1-ramp(.18,.34)):0;
    if(draw){
      axis.subVectors(ball,shoulder);
      // Roll farther onto the near pad only at the limit of reach.
      const distance=axis.length();
      const turn=.46*smooth(guide?(distance-20)/18.5:(distance-25)/14);
      n.lerp(axis.normalize(),turn*draw).normalize();
    }
    // Carry around the outside of the ball as the elbows fold on the sell.
    // Roll both sockets before solving reach so the pads stay on the leather.
    // The shooting elbow needs that room only on a cross-body draw.
    const acrossBody=guide?1:smooth(axis.subVectors(chest,ball).dot(out)/r);
    const cradle=held?acrossBody*ramp(.158,guide?.24:.20)*(1-ramp(guide?.255:.21,guide?.32:.28)):0;
    if(cradle){
      n.addScaledVector(forward,-.21*cradle).normalize();
      pole.addScaledVector(forward,-.22*cradle);
    }
    // During the two-hand sweep seat the carrying palm lower and let
    // the guide meet the flank. Solve both sockets before fitting digits.
    if(held&&t>.18&&t<.39){
      const shelf=ramp(.18,.26)*(1-ramp(.26,.39));
      // Start cupping the guide as reach closes, then blend back into
      // the fitted bend before the elbow comes across the ribs.
      if(guide)n.y+=.028*ramp(.19,.245)*(1-ramp(.245,.281));
      n.y+=(guide?.35:.13)*shelf;
      n.normalize();
      pole.addScaledVector(out,.11*shelf);
    }
    aim.copy(forward).addScaledVector(out,held||guide?-.18*high:.23);
    aim.y=held||guide?.1:0;
    aim.addScaledVector(n,-aim.dot(n)).normalize();
    if(held&&peel<1){
      pad.subVectors(ball,shoulder).addScaledVector(n,-r-1.15);
      goal.copy(pad).addScaledVector(aim,-3.74);
    }else if(!guide){
      // Continue from the high socket without following the free ball.
      const push=ramp(.79,.845),down=ramp(.85,.968);
      goal.subVectors(chest,shoulder).addScaledVector(out,15.4-4.4*down)
        .addScaledVector(forward,1.4+6*push+11*Math.sin(Math.PI*down));
      goal.y+=36+.65*push-42*down;
      goal.addScaledVector(n,-r-1.15).addScaledVector(aim,-3.74);
    }else goal.copy(arm.target);
    if(guide){
      const lower=ramp(.69,.82),swing=ramp(.74,.89);
      pad.copy(out).multiplyScalar(7+3*swing).addScaledVector(forward,14-17*swing);
      pad.y=-4-18*lower;
      pad.addScaledVector(forward,6*shieldOpen);
      goal.lerp(pad,peel);
      pole.addScaledVector(forward,-.76*peel);
    }
    // A long catch across the number needs the elbow in front of the
    // ribs. Let the near elbow drop as the ball returns to its side.
    lateral.subVectors(shoulder,chest).setY(0).normalize();
    front.set(-lateral.z,0,lateral.x).multiplyScalar(side);
    const cross=smooth((-goal.dot(lateral)-3)/13);
    pole.addScaledVector(front,(guide?.32:1.15)*cross);
    // As the ball crosses, take the shooting elbow around the ribs.
    // Rotate the bend plane about the shoulder-to-grip line before fitting.
    if(!guide&&held){
      // Start returning at the second load and unwind through push-off.
      const shield=ramp(.285,.43)*(1-ramp(.445,.578));
      if(shield)pole.applyAxisAngle(axis.copy(goal).normalize(),side*1.16*shield);
    }
    if(drawAcross||shieldOpen){
      pole.applyAxisAngle(axis.copy(goal).normalize(),side*(.61*drawAcross+.50*shieldOpen));
    }
    for(let pass=0;pass<3;pass++){
      const d=Math.min(armLength+foreLength-.04,Math.max(armLength-foreLength+.01,goal.length()));
      axis.copy(goal).normalize();
      const run=(armLength**2-foreLength**2+d*d)/(2*d);
      bend.copy(pole).addScaledVector(axis,-pole.dot(axis));
      if(bend.lengthSq()<1e-6){
        pole.copy(Math.abs(axis.dot(out))<.8?out:forward);
        bend.copy(pole).addScaledVector(axis,-pole.dot(axis));
      }
      bend.normalize();
      fore.copy(axis).multiplyScalar(d-run).addScaledVector(bend,-Math.sqrt(Math.max(0,armLength**2-run**2))).normalize();
      if(!held||peel===1)break;
      aim.copy(fore).addScaledVector(forward,guide?.64:.35+.46*high);
      // A folded guide can point almost exactly through the pad.
      // Retain a forward tangent before normalizing each bend iteration.
      if(guide&&pressure){
        front.copy(forward).addScaledVector(n,-forward.dot(n)).normalize();
        const along=aim.dot(front);
        const reserve=.52;
        if(along<reserve)aim.addScaledVector(front,pressure*(reserve-along)**2/(2*reserve));
      }
      if(compact)aim.lerp(forward,.75*compact);
      aim.addScaledVector(n,-aim.dot(n)).normalize();
      goal.subVectors(ball,shoulder).addScaledVector(n,-r-1.15).addScaledVector(aim,-3.74);
      if(guide)goal.lerp(pad,peel);
    }
    if(guide){
      aim.lerp(fore,peel).normalize();
      n.lerp(out.multiplyScalar(-1),peel);
    }else if(!held){
      // Let the ball go on the actual shot edge. Uncock the wrist toward
      // the forearm, then allow the fingers to lead the descending arm.
      const snap=ramp(.798,.87),drop=ramp(.843,.937);
      aim.lerp(fore,snap).normalize();
      n.addScaledVector(out,-1.5*snap).addScaledVector(forward,-.82*snap*(1-drop));
      n.y-=.93*drop;
    }
    n.addScaledVector(aim,-aim.dot(n)).normalize();
    // Keep the ordinary approach until the pocket is within arm's reach.
    // Never write back into the driver's filtered arm or elbow history.
    const reach=smooth((armLength+foreLength-goal.length())/2);
    // Lead with the taking hand while the guide is still arriving.
    fitted.target.copy(arm.target).lerp(goal,weight*reach);
    if(draw&&!guide&&reach<1){
      const lead=draw*(1-reach);
      axis.copy(goal).setLength(fitted.target.length());
      fitted.target.lerp(axis,lead);
    }
    // As the rising ball comes into reach, keep some elbow bend and
    // offer the fingertips first. Return the pad to the seated solve.
    if(draw&&reach<1){
      const excess=goal.length()-armLength-foreLength;
      const extended=smooth((arm.target.length()-armLength-foreLength+4)/3);
      const fold=extended*draw*(1-reach)*(1-smooth((excess-5)/6));
      const gather=1-smooth((excess+1)/3);
      fitted.target.multiplyScalar(1-.023*fold*(1+gather)*(1+.65*reach));
      axis.copy(aim);
      aim.addScaledVector(n,.13*fold).normalize();
      n.addScaledVector(axis,-.13*fold).normalize();
    }
    const turn=guide?weight:1-ramp(.942,.98);
    fitted.fingers.copy(arm.fingers).lerp(aim,turn);
    fitted.normal.copy(arm.normal).lerp(n,turn);
    fitted.hinge.copy(hinge).lerp(pole,weight);
    return fitted;
  };
}
