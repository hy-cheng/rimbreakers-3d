import type { Vector3 } from 'three';
import type { MatchState, PlayerState } from '../../../../src/sim/types';
import type { Approach } from '../../../../src/render/2d/anticipation';
import type { Side } from '../../../../src/render/toon/roster';
import { smooth, v } from '../../../../src/render/toon/mesh';

// F uses Behind's short clock. Its root moves away from the attacking
// rim even while the velocity fields are zero. Read the actual stride.
export function retreating(s:MatchState,p:PlayerState,cue?:Approach){
  if(!cue||Math.abs(p.actionSpan-.4)>.001||!p.crossAge)return false;
  const x=p.x-(p.team?-1:1)*(s.courtLen*.5-s.rimInset);
  return cue.vx*x+cue.vy*p.y>.85*Math.hypot(x,p.y)*Math.max(.5,Math.hypot(cue.vx,cue.vy));
}

// 7381687303820856606 F9-12 wide pound, F15-17 sweep, F18-20
// occluded low, F22-26 receive. One input plays one transfer.
export function createRetreatDribble(unit:number,forward:Vector3,across:Vector3){
  const path=v(),aim=v();
  let radius=0,t=0,send:Side=1,wide=0,load=0,catching=0;
  function sample(phase:number,side:Side){
    t=phase;
    send=side;
    wide=smooth(t/.24)*(1-smooth((t-.25)/.23));
    load=smooth(t/.42)*(1-smooth((t-.57)/.41));
    catching=smooth((t-.46)/.24)*(1-smooth((t-.73)/.27));
  }
  function bounce(ball:Vector3,rawY:number,r:number){
    radius=r;
    const w=smooth(t/.27)*(1-smooth((t-.73)/.27));
    const cross=smooth((t-.31)/.38);
    const depth=smooth((t-.13)/.32)*(1-smooth((t-.55)/.32));
    path.copy(across).multiplyScalar(send*(1-2*cross)*(.46+.13*wide+.09*catching)/unit)
      .addScaledVector(forward,(.19-.61*depth)/unit);
    path.y=Math.max(r,rawY/unit);
    ball.lerp(path,w);
  }
  function arm(side:Side,shoulder:Vector3,target:Vector3,bend:Vector3,fingers:Vector3,normal:Vector3){
    const out=side===send;
    const w=out?smooth(t/.24)*(1-smooth((t-.53)/.25)):
      smooth((t-.18)/.27)*(1-smooth((t-.7)/.24));
    if(!w)return;
    const reach=out?wide:catching;
    aim.copy(across).multiplyScalar(side*(.38+.16*reach)/unit)
      .addScaledVector(forward,(.11*reach-.29*load)/unit);
    aim.y=Math.max(path.y+radius*.85,shoulder.y-(.54+.09*load)/unit);
    target.lerp(aim,w);
    bend.lerp(aim.copy(across).multiplyScalar(side*.5).addScaledVector(forward,-.84).setY(.14),w);
    fingers.lerp(aim.copy(forward).addScaledVector(across,-side*.35).normalize(),w).normalize();
    normal.lerp(aim.set(0,-1,0).addScaledVector(across,-side*.22).normalize(),w).normalize();
  }
  return {sample,bounce,arm,
    get turn(){return send*(.11*wide-.14*catching);},
    get twist(){return send*(.27*wide-.24*catching);},
    get pitch(){return .19*load;},
    get roll(){return send*(.09*catching-.09*wide);},
    get sink(){return 4.8*load+2.4*catching;},
  };
}
