import {ankleY,hipY,Joint} from '../../toon/mesh';
import {soleHeight} from '../../toon/shoes';

// Use the same thresholds on the live rig and the recorded 60 Hz take.
export const kneeStep={review:32,error:40};
type Sample={
  tick:number; live:number; active:boolean; action:number; lift:number;
  joints:number[][]; feet:number[][];
};
type Flag={tick:number;rule:string;value:number;severity:'review'|'error'};
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const knees=[Joint.RShin,Joint.LShin];
const pitch=([x,y,z,w]:number[])=>-Math.asin(Math.min(1,Math.max(-1,2*(y*z-w*x))));

// Measure the finished frame after IK, shoe fitting and contact adjustments.
// A simulation jump alone cannot tell us when the displayed toe leaves.
function measure(row:Sample){
  const p=row.joints,hip=p[Joint.Hip];
  const legs=knees.map((j,k)=>{
    const a=distance(p[j-1],p[j]),b=distance(p[j],p[j+1]),c=distance(p[j-1],p[j+1]);
    const angle=Math.acos(Math.max(-1,Math.min(1,(a*a+b*b-c*c)/(2*a*b))))*180/Math.PI;
    const roll=pitch(row.feet[k]);
    const gap=p[j+1][1]/(a+b)-soleHeight(roll)/(hipY-ankleY);
    return {angle,roll,gap,reach:c/(a+b),length:a+b};
  });
  const support=legs[0].gap<=legs[1].gap?0:1;
  return {...row,hip,legs,support,ground:legs[support].gap<=.02,length:legs[support].length};
}

export function checkLaunch(samples:Sample[]){
  const rows=samples.map(measure),flags:Flag[]=[];
  const jumps:{support:number;clear:number;share:number;peak:number;knee:number;gain:number;extension:number}[]=[];
  const flag=(i:number,rule:string,value:number,hard=false)=>
    flags.push({tick:rows[i].tick,rule,value,severity:hard?'error':'review'});
  const next=(i:number)=>i>0&&i<rows.length&&rows[i-1].active&&rows[i].active&&
    rows[i].tick===rows[i-1].tick+1&&Math.abs(rows[i].live-rows[i-1].live-1/60)<.001;
  const rise=(i:number)=>rows[i].hip[1]-rows[i-1].hip[1];
  const opening=(i:number)=>Math.max(...rows[i].legs.map((leg,j)=>leg.angle-rows[i-1].legs[j].angle));
  let quiet=0;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if(!next(i)){quiet=0;continue;}
    const change=opening(i);
    if(change>kneeStep.review)flag(i,'knee-snap',change,change>kneeStep.error);
    if(next(i-1)&&a.ground&&a.action!==b.action){
      const delta=b.hip.map((v,j)=>(v-2*a.hip[j]+rows[i-2].hip[j])/a.length);
      const vertical=Math.abs(delta[1]),horizontal=Math.hypot(delta[0],delta[2]);
      if(vertical>.08)flag(i,'vertical-stop',vertical,vertical>.15);
      if(horizontal>.06)flag(i,'horizontal-stop',horizontal);
    }
    quiet=!b.ground&&b.lift>.04&&b.joints.every((v,j)=>distance(v,a.joints[j])<.002*b.length)?quiet+1:0;
    if(quiet===2||quiet===3)flag(i,'frozen-flight',quiet,quiet===3);
    if(!a.ground||b.ground||!next(i-1)||!next(i+1)||rows[i+1].ground)continue;
    // Ignore running and braking steps. Require a genuine rising arc,
    // including cases where the sim lifts a tick behind the displayed body.
    let end=i;
    while(end<i+9&&next(end+1)&&!rows[end+1].ground)end++;
    if(!rows.slice(i,end+1).some(q=>q.lift>.08)||end<i+2)continue;
    let peak=rise(i-1),gain=0,knee=0,extension=0;
    for(let j=i-1;j<=end;j++){
      const dy=rise(j);
      if(j>i+1&&dy<0)break;
      if(j>i+1)gain=Math.max(gain,(dy-rise(j-1))/a.length);
      peak=Math.max(peak,dy);
      if(j<=i+2){
        knee=Math.max(knee,opening(j));
        extension=Math.max(extension,rows[j].legs[a.support].reach-a.legs[a.support].reach);
      }
    }
    if(peak<.035*a.length)continue;
    const share=rise(i-1)/peak;
    jumps.push({support:a.tick,clear:b.tick,share,peak,knee,gain,extension});
    if(share<.70)flag(i,'late-drive',share,share<.50);
    if(gain>.03)flag(i,'second-push',gain,gain>.07);
    if(extension>.05)flag(i,'late-extension',extension);
    if(a.legs.every((leg,j)=>leg.gap<=.02&&Math.max(Math.abs(leg.roll),Math.abs(b.legs[j].roll))<.18))
      flag(i,'flat-launch',1);
  }
  return {jumps,flags};
}
