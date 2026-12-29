import {Quaternion,Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../sim/types';
import {armJoint,clamp,digitIndex,smooth,v} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';
import {scoringStyle,ScoreStyle} from './scoringStyle';
import type {Frame} from '../performance';

// A small damped least-squares step for the contact arc (3 rotation
// coordinates and elbow swivel). The released wrist also translates.
// Workspace belongs to the cast. No iteration outside an outgoing split.
function pressFit(){
  const work=()=>new Float64Array(32);
  const x=work(),trial=work(),base=work(),value=work();
  const jac=Array.from({length:7},work),rows=Array.from({length:7},work);
  function dot(a:Float64Array,b:Float64Array){
    let sum=0;
    for(let i=0;i<30;i++)sum+=a[i]*b[i];
    return sum;
  }
  return (n:number,seed:Vector3,evaluate:(a:Float64Array,r:Float64Array)=>void)=>{
    x.fill(0);
    evaluate(x,base);
    trial[0]=seed.x;trial[1]=seed.y;trial[2]=seed.z;trial.fill(0,3);
    evaluate(trial,value);
    if(dot(value,value)<dot(base,base)){base.set(value);x.set(trial);}
    let cost=dot(base,base),damping=.2;
    for(let pass=0;pass<5;pass++){
      for(let i=0;i<n;i++){
        const old=x[i],step=.0001;
        x[i]+=step;
        evaluate(x,value);
        x[i]=old;
        for(let k=0;k<30;k++)jac[i][k]=(value[k]-base[k])/step;
      }
      for(let i=0;i<n;i++){
        const row=rows[i];
        for(let j=0;j<n;j++)row[j]=dot(jac[i],jac[j]);
        row[i]+=damping;
        row[n]=-dot(jac[i],base);
      }
      // Positive definite after damping.
      for(let i=0;i<n;i++){
        for(let j=i+1;j<n;j++){
          const f=rows[j][i]/rows[i][i];
          for(let k=i;k<=n;k++)rows[j][k]-=f*rows[i][k];
        }
      }
      for(let i=n-1;i>=0;i--){
        let sum=rows[i][n];
        for(let k=i+1;k<n;k++)sum-=rows[i][k]*(trial[k]-x[k]);
        trial[i]=x[i]+sum/rows[i][i];
      }
      evaluate(trial,value);
      const next=dot(value,value);
      if(next<cost){
        x.set(trial);base.set(value);
        if(cost-next<.0001)break;
        cost=next;damping*=.5;
      }else damping*=8;
    }
    return x;
  };
}

function history(side:-1|1){
  const arm=armJoint(side),start=digitIndex(side,0);
  const indices=[arm+2,arm+3,...Array.from({length:19},(_,i)=>start+i)];
  return {side,arm,indices,orientation:new Quaternion(),offset:v(),
    shoulder:v(),elbow:v(),wrist:v(),de:v(),dw:v(),travel:-1};
}
type History=ReturnType<typeof history>;

export function createSplitPress(){
  const fit=pressFit(),hands=[history(-1),history(1)],priorBall=v(),ball=v();
  let owner=-1,possession:MatchState['possessionId']=-1,last=-Infinity;
  const reset=()=>{owner=-1;for(const h of hands)h.travel=-1;};
  function solve(pose:Pose,h:History,r:number,free:boolean,weight:number,before:Vector3){
    const span=before.length();
    const {arm,indices,orientation}=h;
    const S=pose[arm].at,E=pose[arm+1].at,W=pose[arm+2].at;
    const a=S.distanceTo(E),q=pose[arm+2].rotation;
    const aim=v(),plane=v(),T=v(),B=v(),F=v(),tmp=v(),local=v();
    const D=new Quaternion(),palm=new Quaternion(),lastPalm=orientation.clone().invert();
    const shift=S.clone().sub(h.shoulder),predE=h.elbow.clone().add(shift).add(h.de);
    const predW=h.wrist.clone().add(shift).add(h.dw);
    function place(x:Float64Array){
      const theta=aim.fromArray(x).length();
      D.setFromAxisAngle(aim.normalize(),theta);
      if(free)T.fromArray(x,4).add(W);
      else T.copy(W).sub(ball).applyQuaternion(D).add(ball);
      const length=aim.subVectors(T,S).length();
      aim.normalize();
      const run=(a*a-span*span+length*length)/(2*Math.max(.001,length));
      plane.subVectors(E,S);
      plane.addScaledVector(aim,-plane.dot(aim)).normalize().applyAxisAngle(aim,x[3]);
      B.copy(S).addScaledVector(aim,run).addScaledVector(plane,Math.sqrt(Math.max(0,a*a-run*run)));
      return length;
    }
    function residual(x:Float64Array,out:Float64Array){
      const length=place(x);
      palm.multiplyQuaternions(D,q);
      F.subVectors(T,B).normalize();
      local.copy(F).applyQuaternion(palm.conjugate());
      palm.conjugate().multiply(lastPalm);
      const angle=2*Math.acos(clamp(Math.abs(palm.w)));
      tmp.set(palm.x,palm.y,palm.z).normalize().multiplyScalar(palm.w<0?-angle:angle);
      for(let i=0;i<3;i++){
        out[i]=x[i]*1.03;
        out[3+i]=(T.getComponent(i)-W.getComponent(i))*.48;
        out[6+i]=(B.getComponent(i)-E.getComponent(i))*.46;
        out[9+i]=tmp.getComponent(i)*2.6;
        out[12+i]=tmp.getComponent(i)*angle*8;
        out[15+i]=(B.getComponent(i)-predE.getComponent(i))*.25;
        out[18+i]=(T.getComponent(i)-predW.getComponent(i))*.23;
        out[21+i]=(B.getComponent(i)-h.elbow.getComponent(i))*.19;
      }
      // Soft wrist posture, reach and distal sleeve clearance in rig units.
      out[24]=5.5*Math.max(0,Math.abs(local.x)-.29);
      out[25]=6*Math.max(0,local.y+.565);
      out[26]=.4*(local.y+1);
      out[27]=30*Math.max(0,length-a-span+.08);
      const t=clamp(tmp.subVectors(T,ball).dot(F)/span);
      out[28]=5*Math.max(0,r+(free?2.45:1.9)-tmp.copy(T).lerp(B,t).distanceTo(ball));
      out[29]=6*Math.max(0,r+(free?3.25:2.55)-tmp.copy(T).lerp(B,.16).distanceTo(ball));
    }
    const prior=orientation.clone().multiply(q.clone().invert());
    const seed=v(prior.x,prior.y,prior.z).setLength(2*Math.acos(clamp(Math.abs(prior.w)))*(prior.w<0?-1:1));
    // When folded close to the shoulder, retain the incoming swing.
    // Let the press develop with the extension of the arm.
    const reach=S.distanceTo(W)/(a+span);
    const x=fit(free?7:4,seed,residual);
    if(!free)weight*=smooth((reach-.35)/.4);
    for(let i=0;i<x.length;i++)x[i]*=weight;
    // Retain part of the preceding correction as the unloaded wrist
    // withdraws. Only filter the offset, never the drive itself.
    if(free){
      for(let i=0;i<3;i++)x[i+4]+=(h.offset.getComponent(i)-x[i+4])*.5*weight;
    }
    const length=place(x);
    if(!(length<a+span&&length>Math.abs(a-span)&&Math.abs(B.distanceTo(S)-a)<1e-6))return false;
    const swivel=(a:Vector3,b:Vector3)=>new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
    pose[arm].rotation.premultiply(swivel(E.clone().sub(S),B.clone().sub(S)));
    pose[arm+1].rotation.premultiply(swivel(before,T.clone().sub(B)));
    E.copy(B);
    const from=W.clone();
    for(const i of indices){
      pose[i].at.sub(from).applyQuaternion(D).add(T);
      pose[i].rotation.premultiply(D);
    }
    return true;
  }
  const priorOrigin=v(),delta=v();
  function apply(s:MatchState,frame:Frame|undefined,world:Vector3,unit:number,radius:number){
    const p=s.players[s.owner];
    if(!frame||!p||p.actionId!==A.Dribble||scoringStyle(p)!==ScoreStyle.Ordinary||s.phase!==P.Carry||s.stop||s.paused||s.freeze||
       s.blocked||s.ultimate||s.oop||p.air||p.down||p.stun||!frame.contact||frame.guided){
      reset();return;
    }
    const dt=s.live-last,continuous=s.owner===owner&&possession===s.possessionId&&dt>0&&dt<.025;
    if(!continuous)reset();
    const split=continuous&&p.pose==='Carry_Split';
    const r=radius/unit;
    ball.copy(world).divideScalar(unit).sub(frame.origin);
    delta.subVectors(priorOrigin,frame.origin);
    priorBall.add(delta);
    for(const h of hands){
      const {arm,indices}=h;
      const base=frame.pose,W=base[arm+2].at;
      const fore=W.distanceTo(base[arm+1].at);
      const down=split&&ball.y<priorBall.y;
      if(!down||p.actionSide!==-h.side)h.travel=-1;
      h.elbow.add(delta);h.wrist.add(delta);h.shoulder.add(delta);
      if(down&&p.actionSide===-h.side){
        const dist=W.distanceTo(ball),inv=base[arm+2].rotation.clone().invert();
        const rel=ball.clone().sub(W).applyQuaternion(inv);
        const line=W.clone().sub(base[arm+1].at).normalize().applyQuaternion(inv);
        const near=dist<r+4.4&&rel.y<1.5;
        if(near&&(Math.abs(line.x)>.38||line.y>-.65||h.travel>=0||dist<r+1.4))h.travel=0;
        if(h.travel>=0){
          if(!near)h.travel+=ball.distanceTo(priorBall);
          const weight=1-smooth(h.travel/(fore*4.4));
          if(!weight)h.travel=-1;
          else{
            // Work on a display copy. Never feed a fitted hand back into
            // the socket, pressure, ball path or driver history.
            const pose=base.slice();
            for(const i of [arm,arm+1,...indices])pose[i]={at:base[i].at.clone(),rotation:base[i].rotation.clone()};
            // Transport the authored hand, including its current opening and
            // pad separation, on a sphere about the displayed ball. Never
            // substitute the previous contact for a reaching hand.
            const before=W.clone().sub(base[arm+1].at);
            // Roll the heel of the hand off the ball about the distal pads.
            // A pure orbit cannot change a cuff already inside the sphere.
            if(near&&dist<r+1.4){
              const pivot=base[digitIndex(h.side,0)+7].at;
              const lever=W.clone().sub(pivot),normal=W.clone().sub(ball).normalize();
              const axis=lever.clone().cross(normal),moment=axis.length();
              if(moment>1){
                const lift=new Quaternion().setFromAxisAngle(axis.normalize(),(r+1.4-dist)/moment);
                for(const i of indices){
                  pose[i].at.sub(pivot).applyQuaternion(lift).add(pivot);
                  pose[i].rotation.premultiply(lift);
                }
              }
            }
            if(solve(pose,h,r,!near,weight,before))frame.pose=pose;
          }
        }
      }
      const current=frame.pose;
      if(continuous){
        const shift=current[arm].at.clone().sub(h.shoulder);
        h.de.subVectors(current[arm+1].at,h.elbow).sub(shift);
        h.dw.subVectors(current[arm+2].at,h.wrist).sub(shift);
      }else{h.de.setScalar(0);h.dw.setScalar(0);}
      h.shoulder.copy(current[arm].at);h.elbow.copy(current[arm+1].at);h.wrist.copy(current[arm+2].at);
      h.orientation.copy(current[arm+2].rotation);
      h.offset.subVectors(current[arm+2].at,W);
    }
    owner=s.owner;possession=s.possessionId;last=s.live;
    priorBall.copy(ball);priorOrigin.copy(frame.origin);
  }
  return {apply,reset};
}
