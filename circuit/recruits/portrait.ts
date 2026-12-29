import {actionCam,hood} from './crew';
import { Bone, Group, type Material } from 'three';
import { aimEyes } from '../../toon/atelier/women';
import type { createHead } from '../../toon/heads';
import { clamp } from '../../toon/heads/mesh';
import { Sculpt } from '../../toon/heads/sculpt';
import { dressHair, hairMotion, type Mount } from '../../toon/heads/strands';
import { recruitFace } from './face';
import { north } from './north';
import { central } from './central';
import { commando, optics } from './commando';
import { newHair } from './newhair';
import { south } from './south';
import { clearJacket, plait } from './plaits';
import { additionalLook, profiles, type Recruit } from './profiles';
import {finishPortrait} from './cel';
import type { Style } from './style';

const styles:Record<Recruit,Style> = {...north,...central,...south,...newHair};

export function recruitHead(id:Recruit, skin:string, material:Material):ReturnType<typeof createHead> {
  if(additionalLook(id))finishPortrait(material);
  const root=new Group(), face=new Sculpt(), fitted=new Sculpt();
  root.name=id+' • portrait';
  if(id==='flip'||id==='facet'){
    hood(face,id==='facet');
    const {mesh}=face.finish(material,id+' stretch hood');
    root.add(mesh);
    return {root,bones:[],update(){},dispose(){}};
  }
  const form=recruitFace(id,face,skin,material);
  fitted.lobe=face.lobe;
  const {mesh,act}=face.finish(material,id+' • face');
  root.add(mesh);

  // Keep the two sides of the head independent. The wind and the arm
  // nearest a loose strand can be quite different across the shoulders.
  type Lock = {mount:Mount; side:number; shape:Sculpt};
  const locks:Lock[]=[];
  const patrol=id==='trip'||id==='relay';
  if(patrol)root.userData.optics=optics(id);
  const style=patrol?commando:styles[id];
  style({id,form,head:fitted,loose:(mount,side=0)=>{
    const found=locks.find(part=>part.mount===mount&&part.side===side);
    if(found)return found.shape;
    const shape=new Sculpt();
    locks.push({mount,side,shape});
    return shape;
  }});

  if(id==='cue'||id==='fader')actionCam(fitted,id==='cue');
  const cap=fitted.finish(material,id+' • fitted hair and equipment').mesh;
  if(cap.geometry.index?.count)root.add(cap);
  else cap.geometry.dispose();
  const sections=locks.map(({mount,side,shape})=>{
    const pivot=new Bone(), part=shape.finish(material,id+' • '+mount).mesh;
    const strand=mount==='plait'?plait(part,pivot,side):dressHair(part,pivot,false,mount,side);
    root.add(pivot,strand.skin);
    return {pivot,side,strand,mount};
  });
  const bones=sections.flatMap(({strand})=>strand.joints);
  const woman=!profiles[id].mens;
  let then=NaN,pace=0,yaw=0,height=0;
  const update:ReturnType<typeof createHead>['update']=(time,speed,turn,lift,look=0,pitch=0,acting={},pose,air)=>{
    const {gazeX=0,gazeY=0,...expression}=acting;
    const controls={...expression,gazeX:gazeX*.88,gazeY:gazeY*(gazeY>0?.64:.8)};
    act?.(controls);
    if(woman)aimEyes(material,controls);
    if(!sections.length)return;
    const dt=time-then;
    then=time;
    const k=!air&&time!==0&&dt>=0&&dt<.24?1-Math.exp(-dt*10.4):1;
    pace+=(clamp(speed)-pace)*k;
    yaw+=(clamp(turn/5,-1,1)-yaw)*k;
    height+=(clamp(lift,0,1.5)-height)*k;
    for(const {pivot,side,strand,mount} of sections){
      strand.pose(hairMotion(pivot,0,side,time,pace,yaw,height,look,pitch,pose,air));
      if((mount==='fall'||mount==='backBraid')&&pose)clearJacket(strand.joints,pose);
    }
  };
  function dispose(){
    for(const {strand} of sections)strand.skin.skeleton.dispose();
  }
  return {root,bones,update,dispose};
}
