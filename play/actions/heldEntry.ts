import {createHeldPush} from './heldPush';
import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,type PlayerState} from '../../../sim/types';
import {ankleY,hipY,kneeY,smooth,v} from '../../toon/mesh';
import {reach,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

// Read the displayed world tread after stride transfer. A direct held fade
// can lose its last support even when neither shoe exceeds swing speed.
export function createHeldEntry(unit:number){
  const push=createHeldPush(unit);
  // Keep one displayed stride per driver. Only the active correction needs
  // independent solve targets, ordinary dribbles reuse these vectors.
  const feet=[5,12].map(j=>({j,at:v(),pole:v(),q:new Quaternion(),low:0,descent:0,velocity:v()}));
  const forward=v(),up=v(),normalAxis=v(),position=v();
  function floor(q:Pose[number]['rotation']){
    forward.set(0,0,1).applyQuaternion(q);
    up.set(0,1,0).applyQuaternion(q);
    return soleHeight(Math.atan2(-forward.y,up.y));
  }
  let last:typeof feet|undefined,start:typeof last;
  const frames=[8,9,15,16].map(j=>({j,q:new Quaternion()}));
  const elbows=[v(),v()],wrists=[v(),v()];
  let plant=-1,previousHip=0,load=0;
  // Yield from the last displayed belt. Preserve the world grip by solving
  // the elbows in their existing bend planes before committing either arm.
  function compress(pose:Pose,origin:Vector3,drop:number,retain:number){
    if(!(drop>0))return true;
    const arms=[8,15].map((j,i)=>{
      const a=pose[j].at,b=pose[j+1].at,c=pose[j+2].at;
      const root=a.clone();root.y-=drop;
      const axis=c.clone().sub(root),d=axis.length();
      const upper=b.clone().sub(a),lower=c.clone().sub(b);
      if(d<1e-6)return;
      const along=(upper.lengthSq()-lower.lengthSq()+d*d)/(2*d);
      const bend=upper.lengthSq()-along*along;
      const pole=upper.clone().projectOnPlane(axis.normalize());
      if(bend<=0||pole.lengthSq()<1e-8)return;
      // Transport the bend plane with half the observed grip travel.
      const travel=c.clone().add(origin).sub(wrists[i]);
      const prior=elbows[i].clone().addScaledVector(travel,.5).sub(origin).sub(root).projectOnPlane(axis);
      if(prior.lengthSq()>1e-8&&prior.dot(pole)>0) pole.normalize().lerp(prior.normalize(),retain);
      const elbow=root.clone().addScaledVector(axis,along).addScaledVector(pole.normalize(),Math.sqrt(bend));
      return {j,elbow,upper,lower};
    });
    if(arms.some(a=>!a))return false;
    for(const j of [0,1,2,3,4,5,8,12,15])pose[j].at.y-=drop;
    for(const arm of arms){
      const {j,elbow,upper,lower}=arm!;
      pose[j].rotation.premultiply(new Quaternion().setFromUnitVectors(upper.normalize(),elbow.clone().sub(pose[j].at).normalize()));
      pose[j+1].rotation.premultiply(new Quaternion().setFromUnitVectors(lower.normalize(),pose[j+2].at.clone().sub(elbow).normalize()));
      pose[j+1].at.copy(elbow);
      const i=j===8?0:1;
      elbows[i].copy(elbow).add(origin);
      wrists[i].copy(pose[j+2].at).add(origin);
    }
    // Carry twist about each new bone axis while the belt yields.
    for(const {j,q} of frames){
      const axis=v(0,1,0).applyQuaternion(q);
      const target=v(0,1,0).applyQuaternion(pose[j].rotation);
      q.premultiply(new Quaternion().setFromUnitVectors(axis,target));
      pose[j].rotation.slerp(q,retain*.85);
      q.copy(pose[j].rotation);
    }
    return true;
  }
  let serial=-1,age=0,air=0;
  return (p:PlayerState,pose:Pose,origin:Vector3,dt:number,enabled:boolean)=>{
    push(p,pose,origin,dt,enabled);
    if(!enabled||dt<=0||dt>.05||p.lay||('scoreStyle' in p&&p.scoreStyle)){
      last=start=undefined;serial=-1;return;
    }
    if(p.actionId===A.Dribble){
      serial=-1;start=undefined;
    }else if(p.actionId===A.Fadeaway){
      const entry=serial<0&&p.shotCue===1&&!p.z;
      if(last&&entry)serial=p.actionSerial;
      if(serial<0||serial!==p.actionSerial){last=start=undefined;serial=-1;return;}
      // Only consider the command edge. A running gap needs a descending
      // tread within one step of contact, never the outgoing shoe.
      if(entry&&last){
        const rise=.48*Math.min(5.5,pose[0].at.y+origin.y-previousHip);
        const lost=last.every(f=>{
          const shoe=pose[f.j+2];
          return (shoe.at.y+origin.y-floor(shoe.rotation))*unit>.001||
            pose[f.j].at.distanceTo(shoe.at)>(hipY-ankleY)*.98;
        });
        if(lost&&rise>0){
          let best=Infinity;
          for(const [i,f] of last.entries()){
            // Follow the rolled sole, not vertical ankle motion during heel-off.
            if(f.low*unit>.001&&f.low>f.descent*dt)continue;
            const centre=pose[f.j].at.clone().add(origin);centre.y-=rise;
            const length=centre.distanceTo(f.at);
            // Test the horizontal reach circle at floor height. Only a
            // receiving shoe has any swing distance left before contact.
            const receiving=f.low*unit>.001;
            const reachLimit=(hipY-ankleY)*(receiving ? .968 : .99);
            const vertical=centre.y-floor(f.q);
            if(Math.abs(vertical)>=reachLimit)continue;
            const radius=Math.sqrt(reachLimit*reachLimit-vertical*vertical);
            const distance=Math.hypot(centre.x-f.at.x,centre.z-f.at.z);
            if(distance>radius+(receiving ? 9*dt/unit : 0))continue;
            if(length<best){plant=i;best=length;}
          }
          if(best<Infinity){
            start=last;age=air=0;
            // A folded leg already has room. Yield only for a long reach.
            load=best<(hipY-ankleY)*.85?0:rise;
          }
        }
      }
      if(!start&&!p.z&&last&&last.some((f,i)=>{
        const shoe=pose[7+i*7],at=shoe.at.clone().add(origin);
        const loaded=f.low*unit<=.001&&(at.y-floor(shoe.rotation))*unit<=.001;
        return f.at.distanceTo(at)*unit>dt*(loaded?2:15);
      })){
        start=last;age=air=load=0;
        plant=start.findIndex(f=>f.low*unit<=.001);
        if(plant<0){
          const cost=(i:number)=>last![i].low+.04*last![i].velocity.y;
          const side=cost(0)<cost(1)?0:1;
          if(start[side].velocity.y<0&&start[side].low*unit<.08)plant=side;
        }
      }
      if(start){
        age+=dt;
        if(p.z>0)air+=dt;
        if(age>.18||air>.135||air&&!p.z){last=start=undefined;serial=-1;return;}
        if(load){
          const yieldWeight=1-smooth((age-dt)/.12);
          if(!compress(pose,origin,load*yieldWeight,.6*yieldWeight)){
            start=last=undefined;serial=-1;return;
          }
        }
        for(const [i,f] of start.entries()){
          const j=5+i*7,hip=pose[j].at,shoe=pose[j+2];
          const support=i===plant&&f.low*unit<=.001;
          const w=smooth(support?air/.135:age/.15);
          if(w>=1)continue;
          const goal=f.at.clone();
          if(!support)goal.addScaledVector(f.velocity,.026*(1-Math.exp(-age/.026)));
          goal.lerp(shoe.at.clone().add(origin),w);
          const low=shoe.at.y+origin.y-floor(shoe.rotation);
          shoe.rotation.slerp(f.q,1-w);
          const clearance=i!==plant ? f.low+.055*smooth(age/.08)/unit :
            load ? 0 : f.low*(1-smooth(age/Math.max(.03,f.low*unit/2)));
          goal.y=floor(shoe.rotation)+(1-w)*(p.z/unit+clearance)+w*(i===plant&&!air?0:low);
          if(!support){
            // Reserve knee flexion by shortening horizontal reach before contact.
            const centre=hip.clone().add(origin),delta=goal.clone().sub(centre);
            const length=(hipY-ankleY)*(i===plant ? .968 : .984);
            const radius=Math.sqrt(Math.max(0,length*length-delta.y*delta.y));
            delta.y=0;
            if(delta.length()>radius)goal.addScaledVector(delta,(radius/delta.length()-1)*(i===plant?1:1-w));
          }
          const normal=shoe.at.clone().sub(hip).normalize();
          const pole=pose[j+1].at.clone().sub(hip).projectOnPlane(normal).normalize().lerp(f.pole,1-w);
          shoe.at.copy(reach(pose,j,hip,goal.sub(origin),pole,hipY-kneeY,kneeY-ankleY,v(1,0,0).applyQuaternion(shoe.rotation)));
          // Retain a newly received tread only when the solved shoe reached it.
          if(i===plant&&!support&&!air){
            const at=shoe.at.clone().add(origin),low=at.y-floor(shoe.rotation);
            if(low*unit<=.001){f.at.copy(at);f.low=low;f.q.copy(shoe.rotation);}
          }
        }
        return;
      }
      if(p.z>0){last=undefined;serial=-1;return;}
    }else{last=start=undefined;serial=-1;return;}
    for(let i=0;i<feet.length;i++){
      const f=feet[i],j=f.j,shoe=pose[j+2];
      position.copy(shoe.at).add(origin);
      if(last)f.velocity.subVectors(position,f.at).multiplyScalar(1/dt);
      else f.velocity.set(0,0,0);
      f.at.copy(position);
      f.q.copy(shoe.rotation);
      const low=f.at.y-floor(f.q);
      f.descent=last?(f.low-low)/dt:0;
      f.low=low;
      normalAxis.subVectors(shoe.at,pose[j].at).normalize();
      f.pole.subVectors(pose[j+1].at,pose[j].at).projectOnPlane(normalAxis).normalize();
    }
    for(let i=0;i<2;i++){
      elbows[i].copy(pose[9+i*7].at).add(origin);
      wrists[i].copy(pose[10+i*7].at).add(origin);
    }
    for(const {j,q} of frames)q.copy(pose[j].rotation);
    previousHip=pose[0].at.y+origin.y;
    last=feet;
  };
}
