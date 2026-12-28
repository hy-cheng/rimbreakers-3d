import {atelierFace} from '../atelier/face';
import { portrait, type Extended } from './extended/portraits';
import { hair as freya } from './extended/freya';
import { hair as jiyeon } from './extended/jiyeon';
import { hair as kira } from './extended/kira';
import { hair as luana } from './extended/luana';
import { hair as nadege } from './extended/nadege';
import { hair as saran } from './extended/saran';
import { hair as roxy } from './extended/roxy';
import { hair as ruby } from './extended/ruby';
import { hair as jade } from './extended/jade';
import { hair as tala } from './extended/tala';
import { hair as defne } from './extended/defne';
import { hair as ish } from './extended/ish';
import { amaraFace, amaraHair } from './amara';
import { leagueHair } from './league';
import { Bone, Group, ShaderMaterial, Vector2, type Material } from 'three';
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
import { actFace } from './expression';
import { faceForm, sculptFace } from './portrait';
import { Sculpt, type Expression } from './sculpt';
import { valHair } from './val';
import { daniHair } from './dani';
import { dressHair, hairMotion, type Air, type Mount } from './strands';
import type { Pose } from '../rig';

export type { Expression } from './sculpt';
export type { Air } from './strands';

const extendedHair={freya,jiyeon,kira,luana,nadege,saran,roxy,ruby,jade,tala,defne,ish} satisfies Record<Extended,typeof freya>;
const mensHair={ari,teo,dante,kai,malik,rio,bo,kenzo,zane} satisfies Record<Man,typeof freya>;
const isExtended=(name:string):name is Extended=>Object.hasOwn(extendedHair,name);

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
  const name=identity(id);
  const root=new Group();
  root.name=name+' • portrait';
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
  const label=name+' • face';
  const hairpiece=new Sculpt();
  if(name==='val'||name==='dani') {
    const dani=name==='dani';
    const scalp=new Sculpt(),form=faceForm(dani);
    let gaze:Vector2|undefined;
    if(dani){
      sculptFace(scalp,true,skin,form);
      daniHair(hairpiece,anchor,form);
      actFace(scalp,'dani',form,skin);
    }else{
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
    }
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=gaze?controls=>{
      gaze.set(clamp(controls.gazeX??0,-1,1),clamp(controls.gazeY??0,-1,1));
      act?.(controls);
    }:act;
  } else if(name==='amara') {
    const scalp=new Sculpt();
    amaraFace(scalp,skin);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    // Keep the pupil visible beneath the long outer lashes as her
    // brow descends. The head still supplies the full authored turn.
    expression=({focus=0,gazeX=0,gazeY=0,...acting})=>act?.({
      ...acting,focus:focus*.81,gazeX:gazeX*.883,gazeY:gazeY*(gazeY>0?.49:.86),
    });
    amaraHair(hairpiece,anchor);
  } else if(name==='mina'||name==='camille'||name==='soraia') {
    const round=name==='soraia';
    const scalp=new Sculpt(),form=faceForm(round,name);
    sculptFace(scalp,round,skin,form,true);
    actFace(scalp,name,form,skin);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=({gazeY=0,gazeX=0,focus=0,...acting})=>act?.({
      ...acting,focus:focus*(name==='camille'?.74:.87),gazeX:gazeX*.86,
      gazeY:gazeY*(gazeY>0?(name==='camille'?.46:.65):.78),
    });
    leagueHair(name,hairpiece,anchor);
  } else if(isExtended(name)) {
    const scalp=new Sculpt();
    portrait(name,scalp,skin);
    const {mesh,act}=scalp.finish(material,label);
    root.add(mesh);
    expression=({gazeY=0,gazeX=0,focus=0,...acting})=>act?.({
      ...acting,focus:focus*.85,gazeX:gazeX*.86,gazeY:gazeY*(gazeY>0?.60:.78),
    });
    extendedHair[name](hairpiece,anchor);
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
    const label=name+' • tied length';
    const mesh=shape.finish(material,label).mesh;
    length.section=dressHair(mesh,pivot,name==='dani',length.mount,side);
    bones.push(...length.section.joints);
    root.add(pivot);
  }
  root.add(hairpiece.finish(material,name+' • fitted hair and equipment').mesh);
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
