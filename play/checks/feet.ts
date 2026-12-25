import { Quaternion } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { ankleY, legJoint, v } from '../../../../src/render/toon/mesh';
import type { Body, Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';
import type { Finding, Frame } from './types';

// soleHeight uses the same 49 stations as the skinned outsole in shoes.ts.
// The low heel and forefoot are distinct load patches with a raised arch.
// Samples are in rig units until the history converts to court metres.
const heel = [-2.8,-1.6,-.45], fore = [5,6.2,7.35,8,8.65,9.4];
function foot(side:Side) {
  const joint=legJoint(side);
  return {
    joint, name:side===1?'LFoot':'RFoot', knee:side===1?'LShin':'RShin',
    rotation:new Quaternion(), ground:Infinity, planted:0, slide:0, travel:0, bowed:0,
    sole:[...heel,...fore].flatMap(z=>[-1.8,0,1.8].map(x=>({
      local:v(x,-ankleY+1.29*Math.pow(Math.max(0,(z-7.36)/3.02),2.61),z),
      last:v(), at:v(),
    }))),
    // Conservative sections inside the heel, waist and padded toe box.
    cores:[[-1.7,2.7,2.25],[1.7,2.95,1.94],[4.65,2.22,1.9],[7.38,1.78,1.55]]
      .map(([z,y,r])=>({local:v(0,y-ankleY,z),at:v(),r})),
  };
}

const degrees=180/Math.PI;
// Create one history for each athlete. A seek, sim discontinuity or a change
// of player clears the comparisons. Single-frame geometry remains testable.
export function createFootRules(b:Body) {
  const feet=[foot(-1),foot(1)], previous=v(),up=v(),toe=v(),axis=v(),pole=v();
  let id='', time=-Infinity, floating=0;
  let jumper=false, landingUntil=-Infinity, frozenTip=false;
  return (s:MatchState,p:PlayerState,frame:Frame):Finding[]=>{
    const findings:Finding[]=[];
    const {pose,origin}=frame, unit=b.unit, dt=s.live-time;
    const continuous=p.id===id && dt>=1/125 && dt<=1/27 &&
      previous.distanceTo(origin)*unit<.18+dt*13;
    if(dt===0 && p.id===id && previous.equals(origin))return findings;
    id=p.id; time=s.live; previous.copy(origin);
    const upright=p.actionId!==A.Down && !(p.down>0);
    const grounded=upright && p.z<.01 && !s.stop;
    const priorHeight=Math.min(feet[0].ground,feet[1].ground);
    // The cloth driver's frame.speed is a normalized pace. Test absolute
    // sliding thresholds against simulation velocities in metres/second.
    const speed=Math.hypot(p.vx,p.vy);
    for(const f of feet){
      const hip=pose[f.joint].at, knee=pose[f.joint+1].at;
      const {at,rotation}=pose[f.joint+2];
      up.set(0,1,0).applyQuaternion(rotation);
      toe.set(0,0,1).applyQuaternion(rotation);
      // Rotation-signed pitch works at either basket. With roll the centre
      // line gives a conservative depth, never the lower outside edge.
      const pitch=Math.atan2(-toe.y,up.y);
      const sole=((origin.y+at.y)-soleHeight(pitch)*Math.hypot(up.y,toe.y))*unit;
      const weight=grounded && sole<.006 && sole>-.01 && up.y>.6;
      const held=continuous && weight && f.planted>0;
      f.planted=weight?(held?f.planted+1:1):0;
      f.ground=sole;
      if(sole<-.008){
        findings.push({rule:'ground-penetration',joint:f.name,value:-sole*1000,limit:8,
          unit:'mm',severity:sole<-.02?'error':'review',summary:'Outsole extends below the court.'});
      }
      if(continuous){
        const angle=f.rotation.angleTo(rotation)*degrees;
        const turn=angle/(dt*60);
        if(turn>38 && angle>27){
          findings.push({rule:'shoe-flip',joint:f.name,value:turn,limit:38,unit:'deg/frame',
            severity:turn>80 && angle>70?'error':'review',summary:'Foot rotation jumps between adjacent poses.',span:2});
        }
      }
      f.rotation.copy(rotation);
      // Compare the same piece of rubber in consecutive world transforms.
      // A pivot can spin the ankle around a fixed toe. A toe roll can lift
      // the heel while the front stays pinned. Neither is a sliding foot.
      let drift=Infinity;
      for(const patch of f.sole){
        const a=patch.at.copy(patch.local).applyQuaternion(rotation).add(at).add(origin).multiplyScalar(unit);
        const o=patch.last;
        if(held && a.y<.013 && o.y<.013){
          drift=Math.min(drift,Math.hypot(a.x-o.x,a.z-o.z));
        }
        o.copy(a);
      }
      // A running foot may skim the ground at either end of its swing.
      // Sum only the least-moving rubber. A few centimetres of settling
      // can register high instantaneous speeds without a visible skid.
      const limit=speed>2.2?1.75:1.05;
      if(held && Number.isFinite(drift) && drift>limit*dt){
        f.slide++;
        f.travel+=drift;
      }else{
        f.slide=0;
        f.travel=0;
      }
      if(f.slide>=3 && f.travel>=(speed>2.2 ? .12 : .10)){
        findings.push({rule:'foot-slide',joint:f.name,value:drift/dt,limit,unit:'m/s',
          severity:'review',span:f.slide+1,summary:'Loaded tread travels at least 10 cm across consecutive grounded poses.'});
      }

      // Project out the hip-to-ankle axis before comparing the knee pole
      // with the shoe heading. A bent stance with a translated hip is valid.
      axis.subVectors(at,hip);
      const d2=axis.lengthSq();
      pole.subVectors(knee,hip);
      if(d2>1) pole.addScaledVector(axis,-pole.dot(axis)/d2);
      const flex=Math.hypot(pole.x,pole.z);
      const valid=weight && flex>4 && -axis.y>18 && up.y>.7;
      if(valid){
        const delta=Math.abs(Math.atan2(pole.x*toe.z-pole.z*toe.x,pole.x*toe.x+pole.z*toe.z))*degrees;
        f.bowed=delta>48?(continuous?f.bowed+1:1):0;
        if(delta>108 || f.bowed>=2){
          const reversed=delta>108;
          findings.push({rule:reversed?'knee-reversed':'knee-bow',joint:f.knee,
            value:delta,limit:reversed?108:48,unit:'deg',severity:'review',span:reversed?1:2,
            summary:reversed?'Loaded knee bends behind the toe direction.':'Bent knee tracks sideways relative to the planted foot.'});
        }
      }else f.bowed=0;
      for(const c of f.cores)c.at.copy(c.local).applyQuaternion(rotation).add(at);
    }

    let overlap=0;
    for(const a of feet[0].cores)for(const b of feet[1].cores){
      overlap=Math.max(overlap,a.r+b.r-a.at.distanceTo(b.at));
    }
    if(overlap*unit>.006){
      findings.push({rule:'shoe-overlap',joint:'RFoot/LFoot',value:overlap*unit*1000,
        limit:6,unit:'mm',severity:'review',summary:'The two shoe interiors overlap. Check the painted footwear.'});
    }
    const height=Math.min(feet[0].ground,feet[1].ground);
    // A credited swat clears the shooter's sim elevation at impact. The
    // drawing holds the jump through hit stop, then descends to the floor.
    // Require that exact transition and an uninterrupted fall. An ordinary
    // Idle, a hovering pose after the freeze or a later lift still counts.
    const deflected=continuous && grounded && p.actionId===A.Idle &&
      s.phase===P.Loose && s.blocked && s.owner===p.index && height>.035;
    if(!deflected)landingUntil=-Infinity;
    else if(jumper && s.freeze>0 && Math.abs(height-priorHeight)<.01)
      landingUntil=s.live+Math.min(.3,s.freeze)+.5;
    // The hit-stop counter reaches zero one tick before the flight clock
    // advances. Only that single trailing sample belongs to the hold.
    else if(s.freeze>0?Math.abs(height-priorHeight)>=.01:
      height>=priorHeight&&!(frozenTip&&s.playElapsed===0&&height-priorHeight<.001))
      landingUntil=-Infinity;
    frozenTip=deflected&&s.freeze>0&&s.live<=landingUntil;
    jumper=s.phase===P.Shot && s.owner===p.index && p.actionId===A.Jumper && p.z>.035 && height>.035;
    floating=grounded && height>.035 && speed<.75 && s.live>landingUntil?(continuous?floating+1:1):0;
    if(floating>=7)findings.push({rule:'unsupported',joint:'RFoot/LFoot',value:height*1000,limit:35,
      unit:'mm',severity:'review',span:7,summary:'Neither shoe supports this slow, grounded player.'});
    return findings;
  };
}
