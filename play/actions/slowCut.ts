import { createPressureCut, type PressureFoot } from './pressureCut';
import teams from '../../../../src/leagueTeams.json';
import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { reach, type Pose } from '../../../../src/render/toon/rig';
import { ankleY, hipY, Joint, kneeY, legJoint, smooth, v } from '../../../../src/render/toon/mesh';
import type { Body, Side } from '../../../../src/render/toon/roster';

function skilled(b:Body){
  return teams.some(t=>t.players.some(p=>p.id===b.id&&p.ratings.Handle>=80));
}

function unguarded(s:MatchState,p:PlayerState){
  return s.players.every(q=>q.team===p.team||q.down||Math.hypot(q.x-p.x,q.y-p.y)>2);
}

// tt-7583610989665422623 F0-74. A wide stagger on planted
// shoes. Keep the bounce clock and height, and return on the next low.
export function createIdleHandle(b:Body){
  const high=skilled(b);
  let still=0,previous=0,from=0,amount=0,age=0,lead=0;
  return (s:MatchState,p:PlayerState,dt:number,init:boolean,local:Vector3,across:Vector3,forward:Vector3)=>{
    if(!high)return;
    if(init||dt<=0||dt>.05||s.owner!==p.index||s.phase!==P.Carry||p.actionId!==A.Dribble||
       p.crossAge||p.stun||p.air||p.down||s.stop||s.paused||s.freeze||s.ultimate||s.oop||p.pose!=='None'){
      still=previous=from=amount=0;
      return;
    }
    const phase=p.actionPhase;
    const quiet=Math.hypot(p.vx,p.vy)<.18&&unguarded(s,p);
    still=quiet?still+dt:0;
    const entry=previous<.61&&phase>=.61;
    previous=phase;
    if(entry){
      if(from)from=-from;
      else if(still>.32){
        from=Math.sign(local.dot(across));
        lead=-from;
        age=0;
      }
    }
    if(!from)return;
    amount=Math.max(0,Math.min(1,amount+(quiet?dt/.20:-dt/.18)));
    if(!amount){from=0;return;}
    const t=phase<.61?phase+1:phase;
    age+=dt;
    const side=from*(1-2*smooth((t-.64)/.72));
    const w=smooth(amount);
    // Thread behind the forward shin on the way out and retrace
    // the same diagonal on the return, keeping both shoes planted.
    const gap=1-smooth((Math.abs(side)-.34)/.62);
    const depth=.30*(1-gap)-.08*gap-.24*lead*side;
    local.addScaledVector(across,w*(side*(.51+.15*gap)/b.unit-local.dot(across)));
    local.addScaledVector(forward,w*(depth/b.unit-local.dot(forward)));
    return {w,side,age,lead,from};
  };
}

// Solo side-step hesitation 7317840399781989678 F192–219. Keep a short
// approach vector through braking so a stop alone never starts the move.
export function createSlowCut(b:Body){
  const pressure=createPressureCut(b);
  const high=skilled(b);
  let nextWalk=-Infinity;
  let ax=0,az=0,peak=0,rest=0,request=0,active=false,previous=0,from=1,fast=0;
  let age=1,side=1,depth=0,intensity=0,blend=0;
  let lastHeight=0,entryHeight=0,entryTime=0,hesiSerial=-1,fakeSide=1;
  return (s:MatchState,p:PlayerState,hand:Side,speed:number,init:boolean,dt:number,
          open:boolean,across:Vector3,forward:Vector3,feet:readonly PressureFoot[])=>{
    if(init)nextWalk=-Infinity;
    const pace=Math.hypot(p.vx,p.vy);
    const free=open&&s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&
      !s.paused&&!s.freeze&&!p.air&&!p.stun;
    const dribble=free&&p.actionId===A.Dribble&&!p.crossAge;
    const phase=p.actionPhase;
    const turn=pressure(s,p,hand,dt,init,dribble,across,forward,feet);
    if(turn){
      ax=az=peak=rest=fast=request=blend=0;
      age=1;active=false;lastHeight=s.ballZ;hesiSerial=-1;
      return turn;
    }
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    if(!dribble||init||dt<=0||dt>.05){
      ax=az=peak=rest=fast=request=blend=0;
      age=1;active=false;
    }else{
      // A curved turn changes only a few degrees per sample.
      age+=dt;
      request=Math.max(0,request-dt);
      fast=(pace>3.25||speed>3.25)?.52:Math.max(0,fast-dt);
      if(pace<.2){
        rest+=dt;
        if(rest>.38)ax=az=peak=request=0;
      }else{
        rest=0;
        const nx=p.vx/pace,nz=p.vy/pace;
        const dot=ax*nx+az*nz;
        if(peak>.35&&dot<.86&&age>.42){
          if(!fast&&!active){
            age=0;
            request=.68;
            const lateral=nx*across.x+nz*across.z;
            side=Math.abs(lateral)>.27?Math.sign(lateral):-hand;
            depth=nx*forward.x+nz*forward.z;
            // Pick the load once. A defender crossing the two-metre
            // boundary midway through the step cannot move the hips.
            intensity=(.52+.48*smooth((.73-dot)/1.26))*(high&&unguarded(s,p)?.16:1);
          }
          ax=az=peak=0;
        }
        if(!peak||age<.28){ax=nx;az=nz;}
        else{
          const track=Math.min(1,dt*2.6);
          ax+=(nx-ax)*track;az+=(nz-az)*track;
          const len=Math.hypot(ax,az)||1;
          ax/=len;az/=len;
        }
        peak=Math.max(pace,peak*.98);
      }
      if(fast)request=0;
      // Through-leg delivery is committed on the downswing only when the
      // live ball is actually switching hands. A change of speed can cancel
      // a pending request, but the current bounce still has to reach its hand.
      if(active&&previous<.33&&phase>=.33){active=false;age=1;}
      // tt-7633957163127377165 F1080-1169. Let a brisk walking
      // step carry an actual exchange. Skip repeat cuts and pressure.
      if(high&&!fast&&!active&&phase>.69&&phase<.84&&Math.abs(lane)<.357&&
         request>0&&pace>=1.25&&depth>-.25&&unguarded(s,p)&&s.live>=nextWalk){
        nextWalk=s.live+3.5;
        active=true;request=blend=0;
        from=Math.sign(lane)||hand;
      }
      if(active)blend=Math.min(1,blend+dt/.12);
    }
    previous=phase;
    // Begin rolling the palm inward as the handler changes course.
    // Until the native exchange commits, keep the ball on its own side.
    const lateral=p.vx*p.faceY-p.vy*p.faceX;
    const prepare=high&&!fast&&request>0&&pace>=1.25&&depth>-.25&&s.live>=nextWalk&&unguarded(s,p)&&
      lateral*lane<0&&phase>.30&&phase<.80;
    const incoming=lastHeight;
    lastHeight=s.ballZ;
    if(init||p.actionId!==A.Hesitation)hesiSerial=-1;
    if(free&&p.actionId===A.Hesitation){
      if(hesiSerial!==p.actionSerial){
        hesiSerial=p.actionSerial;
        entryTime=0;
        fakeSide=Math.abs(lane)>.05?Math.sign(lane):hand;
        entryHeight=!init&&incoming>s.ballZ&&incoming<.65?incoming:0;
      }
      entryTime+=dt;
      const t=p.actionPhase,sign=fakeSide;
      const fake=smooth(t/.36)*(1-smooth((t-.42)/.49));
      const shift=.3048*fake/b.unit;
      return {
        pitch:-.07*fake,yaw:-sign*.16*fake,roll:-sign*.12*fake,
        load(hip:Vector3){hip.addScaledVector(across,sign*shift);return -2*fake;},
        step(leg:Side,goal:Vector3,lift:number){
          const lead=leg===sign;
          goal.addScaledVector(across,sign*shift*(lead?1:.27));
          return Math.max(lift,lead?4*Math.sin(Math.PI*fake):0);
        },
        pocket(ball:Vector3){
          // Solve against the live lane, never accumulate on the last carried socket.
          ball.addScaledVector(across,(lane/b.unit+sign*shift-ball.dot(across))*smooth(fake*4));
          const show=smooth(t/.33)*(1-smooth((t-.46)/.31));
          const height=Math.max(.149,s.ballZ);
          let y=height+Math.max(0,1-height)*show;
          // Complete a descending dribble before selling the high pocket.
          if(entryHeight&&entryTime<.15){
            const ticks=entryTime*60;
            const rise=Math.min(1,(ticks-2)/7);
            y=ticks<2?Math.max(.149,.149+(entryHeight-.149)*(1-ticks/2)):
              .149+(y-.149)*(1-(1-rise)**2);
          }
          ball.y=y/b.unit;
        }
      };
    }
    const keyed=free&&!p.actionFlags&&(p.actionId===A.Crossover_L||p.actionId===A.Crossover_R)&&
      (p.pose==='OB_Between_R'||p.pose==='OB_Between_L');
    const split=active||keyed;
    if(!split&&!prepare&&age>=.48)return;

    // Keep the support under the body when the next live bounce takes
    // over from a loaded outside step. Ease the torso and the feet together.
    const t=active ? .5+(phase>.5?phase-1:phase)/.66 : phase;
    const exit=active?-from:p.pose==='OB_Between_R'?-1:1;
    const take=active?smooth(blend):keyed?1:0;
    const openStep=smooth(age/.10),sink=smooth((age-.10)/.175);
    const recover=smooth((age-.275)/.205);
    const strength=(1-take)*intensity;
    const wide=openStep*(1-recover)*strength;
    const float=openStep*(1-sink)*strength,drive=sink*(1-recover)*strength;
    const width=(.405+.085*(1-sink))/b.unit;
    const spread=take*smooth(t/.36)*(1-smooth((t-.61)/.39));
    const fold=take*smooth((t-.27)/.25)*(1-smooth((t-.54)/.4));
    const show=spread*(1-fold);
    return {
      settle(pose:Pose,origin:Vector3,ball:Vector3){
        // A loose dribble eases around the loaded knee. Sample after foot IK
        // so the exit hand and ball height remain on the live bounce.
        if(!active&&!keyed&&((phase>.024&&phase<.23)||phase>.70)){
          const local=ball.clone().sub(origin);
          const nearest=(a:Joint,z:Joint)=>b.unit*Math.min(local.distanceTo(pose[a].at),local.distanceTo(pose[z].at));
          const loose=smooth((nearest(Joint.RPalm,Joint.LPalm)-.190)/.033);
          const near=smooth((.29-nearest(Joint.RShin,Joint.LShin))/.139);
          const pass=phase>.70?smooth((phase-.70)/.094)*(1-smooth((phase-.88)/.12)):
            smooth((phase-.024)/.08)*(1-smooth((phase-.15)/.08));
          ball.addScaledVector(forward,.134*loose*near*pass/b.unit);
        }
        // A sprint can begin during the split. Keep the trailing leg flexed
        // through the gait handoff and collect it gradually after toe-off.
        if(!active||pace<2.55||t<.45||t>.81)return;
        const leg=legJoint(from as Side);
        const hip=pose[leg].at,foot=pose[leg+2],ankle=foot.at;
        const a=hipY-kneeY,z=kneeY-ankleY;
        const flex=(157-45*smooth((t-.548)/.17))*Math.PI/180;
        const sprint=smooth((pace-2.55)/.46);
        const toeRise=1.65*smooth((t-.523)/.115)*(1-smooth((t-.638)/.096))*sprint;
        // Horizontal reach of the two links at this bend and ankle height.
        const room=Math.sqrt(Math.max(0,a*a+z*z-2*a*z*Math.cos(flex)-(ankle.y+toeRise-hip.y)**2));
        const goal=ankle.clone().sub(hip).setY(0);
        const weight=sprint*smooth((t-.45)/.07)*(1-smooth((t-.71)/.1));
        const dist=goal.length();
        if((dist<=room&&!toeRise)||!weight)return;
        goal.setLength(dist-weight*Math.max(0,dist-room)).add(hip).setY(ankle.y+toeRise);
        const toe=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
        const end=reach(pose,leg,hip,goal,toe,a,z,v(toe.z,0,-toe.x));
        ankle.copy(end);
      },
      automatic:active,exitSide:exit,
      redirect:!keyed,
      pitch:.235*drive-.084*float+(active?.09*spread:.15*fold-.09*show),
      roll:side*(.14*float-.19*drive)+exit*(.11*show-.13*fold),
      yaw:side*(.16*drive-.10*float)-exit*.11*show,
      load(hip:Vector3){
        const shift=side*(5.4*drive-.3048/b.unit*float)+exit*(3.5*fold-3*show);
        hip.addScaledVector(across,shift).addScaledVector(forward,depth*drive*3);
        return 1.6*float-7.8*drive+1.5*show-(active?2:4.8)*fold;
      },
      step(leg:Side,goal:Vector3,lift:number){
        const lead=leg===side;
        const swing=lead?smooth(age/.08)*(1-smooth((age-.08)/.105)):
          smooth((age-.19)/.105)*(1-smooth((age-.295)/.155));
        const step=lead?wide:drive+.45*float;
        const reach=leg*goal.dot(across);
        const first=leg===exit;
        const cross=first?smooth(t/.14)*(1-smooth((t-.14)/.22)):
          smooth((t-.54)/.18)*(1-smooth((t-.72)/.25));
        goal.addScaledVector(across,leg*(step*Math.max(0,width-reach)+spread*Math.max(0,(active?.33:.43)/b.unit-reach)));
        goal.addScaledVector(forward,step*(lead?6:-5)*depth+(active?(first?14:-11):(first?10:-9))*spread);
        if(active&&first){
          const place=smooth(t/.30)*(1-smooth((t-.56)/.38));
          const aim=v(p.faceX,0,p.faceY).multiplyScalar(22).addScaledVector(v(p.faceY,0,-p.faceX),leg*14);
          goal.lerp(aim,place);
        }
        if(active&&!first){
          const trail=smooth((t+.04)/.16)*(1-smooth((t-.4)/.3));
          goal.lerp(forward.clone().multiplyScalar(-26).addScaledVector(across,leg*25),trail);
        }
        const opening=active&&first?4*Math.sin(Math.PI*smooth(t/.34)):0;
        return Math.max(opening,lift*Math.max(0,1-(lead?drive:float)-spread),5*swing*strength,5.6*cross*take);
      },
      pocket(ball:Vector3){
        if(!active&&!prepare)return;
        const side=active?from:Math.sign(lane);
        const u=active&&phase<.34?phase:phase-1;
        const w=active?1:smooth(age/.09)*(1-smooth((phase-.70)/.10));
        const take=w*smooth((u+.70)/.16)*(1-smooth((u-.20)/.13));
        if(!take)return;
        const x=u<0?.36*(1-smooth((u+.70)/.65)):-.45*smooth(u/.24);
        const z=u<0?.03+.32*smooth(-u/.30):.03+.32*smooth((u-.08)/.19);
        ball.addScaledVector(across,take*(side*x/b.unit-ball.dot(across)));
        ball.addScaledVector(forward,take*(z/b.unit-ball.dot(forward)));
        const drop=.28*smooth((u+.67)/.37)*(1-smooth((u+.30)/.30));
        ball.y+=(Math.max(.149,s.ballZ-drop)/b.unit-ball.y)*take;
      }
    };
  };
}
