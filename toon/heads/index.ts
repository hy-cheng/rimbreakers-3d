import {atelierFace} from '../atelier/face';
import { aimEyes } from '../atelier/women';
import { Bone, Group, ShaderMaterial, Vector2, type Material } from 'three';
import { menHeads } from '../pro/men';
import { womenHeads } from '../pro/women';
import type { ProId } from '../roster';
import { identity } from './cast';
import { clamp, type Clay, type Point } from './mesh';
import type { Fasten } from './mane';
import { portrait as mensPortrait, type Man } from './men/portraits';
import { hair as ari } from './men/ari';
import { hair as teo } from './men/teo';
import { hair as dante } from './men/dante';
import { hair as kai } from './men/kai';
import { hair as malik } from './men/malik';
import { hair as rio } from './men/rio';
import { hair as bo } from './men/bo';
import { hair as kenzo } from './men/kenzo';
import { hair as zane } from './men/zane';
import { Sculpt, type Expression } from './sculpt';
import { valHair } from './val';
import { isWoman, liveWoman } from './women';
import { plait } from '../../circuit/recruits/plaits';
import { dressHair, hairMotion, type Air, type Mount } from './strands';
import type { Pose } from '../rig';

export type { Expression } from './sculpt';
export type { Air } from './strands';

const proHeads={...womenHeads,...menHeads} satisfies Record<ProId,typeof womenHeads.aya>;
const mensHair={ari,teo,dante,kai,malik,rio,bo,kenzo,zane} satisfies Record<Man,typeof ari>;

interface Length {
  pivot:Bone;
  movement:number;
  side:number;
  mount:Mount;
  section?:ReturnType<typeof dressHair>;
}
export type Anchor = (center:Point, movement:number, side?:number)=>Clay;

/**
 * The runtime builds the solid once for each athlete. Hair fastened to the
 * skull shares its draw call. Long lengths pivot at the actual tie or plait.
 */
export function createHead(id:string, skin:string, material:Material) {
  const pro=Object.hasOwn(proHeads,id) ? proHeads[id as ProId] : undefined;
  const name=identity(id);
  const title=pro?id:name;
  const root=new Group();
  root.name=title+' • portrait';
  const lengths:Length[]=[];
  const parts:{length:Length,shape:Sculpt}[]=[];
  const bones:Bone[]=[];
  const anchor:Fasten=(center,movement,side,mount)=>{
    const shape=new Sculpt(), pivot=new Bone();
    pivot.position.fromArray(center);
    const length={pivot,movement,side,mount};
    lengths.push(length);
    parts.push({length,shape});
    return shape;
  };

  let expression:((controls:Expression)=>void) | undefined;
  const label=title+' • face';
  const hairpiece=new Sculpt();
  if(pro) {
    const scalp=new Sculpt();
    pro(scalp,hairpiece,anchor,skin,material);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=controls=>{aimEyes(material,controls);act?.(controls);};
  } else if(name==='val') {
    const scalp=new Sculpt();
    let gaze:Vector2|undefined;
    if(material instanceof ShaderMaterial&&material.uniforms.portraitMask){
      gaze=new Vector2();
      material.defines.AMBER_EYES=1;
      material.uniforms.gaze={value:gaze};
    }
    atelierFace(scalp,skin,!!gaze);
    valHair(hairpiece,anchor,true);
    hairpiece.tube([[-1.3,6.6,2.65,.022],[-2.65,7.43,2.51,.067],[-4.47,7.03,2.12,.049],
      [-5.53,5.72,1.81,.006]],'#BF2B39',[.18,0,.65]);
    hairpiece.tube([[-.82,6.76,2.43,.048],[1.3,7.55,1.45,.066],[3.75,6.44,.5,.032],
      [4.94,4.25,.26,.004]],'#DE4444',[.21,0,.68]);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=gaze?controls=>{
      gaze.set(clamp(controls.gazeX??0,-1,1),clamp(controls.gazeY??0,-1,1));
      act?.(controls);
    }:act;
  } else if(isWoman(name)) {
    const scalp=new Sculpt();
    liveWoman(name,scalp,hairpiece,anchor,skin,material);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=controls=>{
      aimEyes(material,controls);
      act?.(controls);
    };
  } else {
    const scalp=new Sculpt();
    mensPortrait(name,scalp,skin);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=act;
    mensHair[name](hairpiece,anchor);
  }
  for(const {length,shape} of parts){
    const {pivot,side}=length;
    const label=title+' • tied length';
    const mesh=shape.finish(material,label).mesh;
    length.section=length.mount==='plait'&&side<0?plait(mesh,pivot,side):dressHair(mesh,pivot,title==='dani',length.mount,side);
    bones.push(...length.section.joints);
    root.add(pivot);
  }
  root.add(hairpiece.finish(material,title+' • fitted hair and equipment').mesh);
  for(const {section} of lengths)if(section)root.add(section.skin);

  // Seconds, normalized pace, yaw rate and physical elevation. Use a short
  // damped response at a stop. Duplicate draws of the same simulation tick
  // cannot advance hair, and a replay seek cannot inherit the prior take.
  let then=NaN, pace=0, yaw=0, height=0;
  function update(time:number,speed:number,turn:number,lift:number,headRelativeYaw=0,headRelativePitch=0,acting:Expression={},pose?:Pose,air?:Air) {
    expression?.(acting);
    const dt=time-then;
    if (!lengths.length) return;
    then=time;
    // Lineup, Ready and the opening frame all share t = 0. Re-evaluate
    // the drape against the new chest even when the time has not advanced.
    const k=!air && time!==0 && dt>=0 && dt<.24 ? 1-Math.exp(-dt*10.4) : 1;
    if(k===1) {
      pace=clamp(speed);
      yaw=clamp(turn/5,-1,1);
      height=clamp(lift,0,1.5);
    } else {
      pace+=(clamp(speed)-pace)*k;
      yaw+=(clamp(turn/5,-1,1)-yaw)*k;
      height+=(clamp(lift,0,1.5)-height)*k;
    }
    for(const {pivot,movement,side,section} of lengths) {
      const motion=hairMotion(pivot,movement,side,time,pace,yaw,height,headRelativeYaw,headRelativePitch,pose,air);
      section?.pose(motion);
    }
  }
  function dispose() {
    for(const {section} of lengths)section?.skin.skeleton.dispose();
  }
  return {root,update,bones,dispose};
}
