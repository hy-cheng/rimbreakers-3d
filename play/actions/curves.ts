import type { Quaternion, Vector3 } from 'three';
import {armLength, clamp, foreLength, v} from '../../../../src/render/toon/mesh';
import type {Side} from '../../../../src/render/toon/roster';
import type {Phrase} from './score';

// Slopes on unequal key spacings. At a reversal the tangent is horizontal.
// Retain the authored shape of short compressions, long holds and guide peels.
function slope(h0:number,h1:number,a:number,b:number) {
  if(a*b<=0)return 0;
  const k=2*h1+h0, l=h1+2*h0;
  return (k+l)/(k/a+l/b);
}
const tracks=new WeakMap<Phrase,ReturnType<typeof compile>>();
const count=17;
function compile(phrase:Phrase){
  const keys=phrase.keys, n=keys.length;
  if(n<2)throw Error('An action needs at least two distinct keys');
  const values=keys.map(([t,lean,turn,roll,primary,secondary],i)=>{
    if(!Number.isFinite(t)||i>0&&t<=keys[i-1][0])throw Error('Keys must advance in time');
    const row=new Float64Array(count);
    row.set([lean,turn,roll]);
    // Missing samples ramp to zero influence. Keep the nearest direction,
    // since blending a missing vector through the origin inverts the elbow.
    for(const slot of [4,5] as const){
      const start=slot===4?3:10;
      const r=slot===4?primary:secondary;
      row[start]=r?.[0]??0;
      let ref=r;
      for(let j=1;!ref&&j<n;j++)ref=keys[i-j]?.[slot]??keys[i+j]?.[slot];
      if(ref){row.set(ref[1],start+1);row.set(ref[2],start+4);}
    }
    if(!row.every(Number.isFinite))throw Error('Invalid action channel');
    return row;
  });
  const slopes=values.map((v,i)=>{
    const result=new Float64Array(count);
    const first=i===0,last=i===n-1;
    const lo=first?Math.max(0,n-2):i-1, hi=last?1:i+1;
    const left=keys[first?n-1:i][0]-keys[lo][0];
    const right=keys[hi][0]-keys[last?0:i][0];
    for(let j=0;j<count;j++){
      if((first||last)&&values[0][j]!==values[n-1][j])continue;
      result[j]=slope(left,right,(v[j]-values[lo][j])/left,(values[hi][j]-v[j])/right);
    }
    return result;
  });
  return {values,slopes};
}
export function readKeys(phrase:Phrase,phase:number,out:Float64Array) {
  let c=tracks.get(phrase);
  if(!c){c=compile(phrase);tracks.set(phrase,c);}
  const keys=phrase.keys;
  let i=1;
  while(i<keys.length-1&&keys[i][0]<phase)i++;
  const dt=keys[i][0]-keys[i-1][0];
  const t=clamp((phase-keys[i-1][0])/dt),s=1-t;
  const y0=s*s*(1+2*t),y1=t*t*(1+2*s),d0=t*s*s*dt,d1=-s*t*t*dt;
  const a=c.values[i-1],b=c.values[i],da=c.slopes[i-1],db=c.slopes[i];
  for(let j=0;j<count;j++)out[j]=y0*a[j]+y1*b[j]+d0*da[j]+d1*db[j];
}

// One independent evaluator per performer. Blend in the chest frame before
// the ordinary wrist speed limit, reach, skin clearance and hand constraints.
const rad=Math.PI/180;
export function actionLayer(){
  const values=new Float64Array(count),alternate=new Float64Array(count);
  const upper=v(),lower=v(),aim=v(),bend=v(),palm=v();
  let lead:Side=1,alpha=0;
  function sample(phrase:Phrase|undefined,phase:number,side:Side,weight=1){
    alpha=phrase?clamp(weight):0;
    lead=side;
    if(alpha)readKeys(phrase!,phase,values);
    else values.fill(0);
  }
  function crossfade(phrase:Phrase,phase:number,weight:number){
    if(weight<=0||!alpha)return;
    readKeys(phrase,phase,alternate);
    for(let i=0;i<count;i++)values[i]+=(alternate[i]-values[i])*clamp(weight);
  }
  function steer(side:Side,rotation:Quaternion,shoulder:Vector3,goal:Vector3,pole:Vector3,
    fingers:Vector3,normal:Vector3,influence=1,follow=false){
    const j=side===lead?3:10;
    const w=clamp(alpha*values[j]*influence);
    if(w<=.0001)return;
    upper.set(side*values[j+1],values[j+2],values[j+3]).normalize().applyQuaternion(rotation);
    lower.set(side*values[j+4],values[j+5],values[j+6]).normalize().applyQuaternion(rotation);
    if(upper.lengthSq()<.9||lower.lengthSq()<.9)return;
    aim.copy(shoulder).addScaledVector(upper,armLength).addScaledVector(lower,foreLength);
    goal.lerp(aim,w);
    bend.subVectors(upper,lower);
    if(bend.lengthSq()>.001)pole.lerp(bend.normalize(),w);
    // Preserve wrist follow on the release hand. The guide opens as the
    // elbow extends, instead of pivoting back to the generic running wrist.
    if(follow&&lead===side)return;
    fingers.lerp(lower,w*.86).normalize();
    palm.set(-side,0,.42).normalize().applyQuaternion(rotation);
    palm.addScaledVector(lower,-palm.dot(lower));
    if(palm.lengthSq()>.06)normal.lerp(palm.normalize(),w*.7).normalize();
  }
  return {sample,crossfade,steer,
    get pitch(){return values[0]*alpha*rad;},
    get twist(){return values[1]*alpha*rad*lead;},
    get roll(){return values[2]*alpha*rad*lead;},
    get weight(){return alpha;},
    get side(){return lead;}
  };
}
