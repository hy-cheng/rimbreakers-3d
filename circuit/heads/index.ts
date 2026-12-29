import { Bone, Group, type Material } from 'three';
import { aimEyes, eyeOffset } from '../../toon/atelier/eyes';
import type { createHead } from '../../toon/heads';
import { clamp } from '../../toon/heads/mesh';
import { Sculpt } from '../../toon/heads/sculpt';
import { dressHair, hairMotion } from '../../toon/heads/strands';
import type { OpponentId } from '../lineup';
import { blackoutEyes, headScale, portrait } from './faces';
import { type Cut, type Length } from './styles';
import { mimic, specs, twins } from './cuts';
import { kahuna, streamer, blackout } from './performers';
import { brace, afro, towel, landlord } from './veterans';

const glowOffset=eyeOffset(blackoutEyes.socket);
const styles: Record<OpponentId,Cut> = {
  kahuna, mimic, streamer, blackout, 'unc-brace':brace, 'unc-afro':afro,
  'unc-towel':towel, landlord, ren:twins, rin:twins, specs,
};

// The head socket, expression inputs, hair skeleton and material belong to
// the same rig as the regular cast. The costume choice belongs to Circuit.
export function createCircuitHead(id:OpponentId,skin:string,material:Material):ReturnType<typeof createHead> {
  const root=new Group(), face=new Sculpt(), fitted=new Sculpt();
  root.name=id+' • portrait';
  const form=portrait(id,face,skin,material);
  const eyes=id==='blackout'?[-1,1].map(side=>({side,x:0,y:0,z:0,r:.72,open:1})):null;
  if(eyes)root.userData.optics=eyes;
  fitted.lobe=face.lobe;
  const {mesh,act}=face.finish(material,id+' • face');
  root.add(mesh);

  const lengths=new Map<Length,Sculpt>();
  styles[id]({id,form,head:fitted,loose:mount=>{
    if(!lengths.has(mount))lengths.set(mount,new Sculpt());
    return lengths.get(mount)!;
  }});
  root.add(fitted.finish(material,id+' • fitted hair and equipment').mesh);
  const sections=Array.from(lengths,([mount,shape])=>{
    const pivot=new Bone();
    const part=shape.finish(material,id+' • '+mount).mesh;
    const section=dressHair(part,pivot,false,mount,0);
    root.add(pivot,section.skin);
    return {pivot,section};
  });
  const bones=sections.flatMap(({section})=>section.joints);

  // Keep the jaw seated at the collar as the whole portrait grows.
  // Hair, beard, acting features and their outlines share this pivot.
  const scale=headScale(id);
  if(scale!==1){
    root.scale.setScalar(scale);
    root.position.y=5.6*(scale-1);
  }

  let then=NaN,pace=0,yaw=0,height=0;
  const update:ReturnType<typeof createHead>['update']=(time,speed,turn,lift,look=0,pitch=0,acting={},pose,air)=>{
    const {gazeX=0,gazeY=0,...expression}=acting;
    const controls={...expression,gazeX:gazeX*.88,gazeY:gazeY*(gazeY>0?.64:.8)};
    act?.(controls);
    aimEyes(material,controls);
    // Match the iris centres in toon/atelier/amber.ts, including eye travel.
    if(eyes)for(const eye of eyes){
      eye.x=(eye.side*(2.174+glowOffset.x)+.31*clamp(controls.gazeX,-1,1))*blackoutEyes.size;
      eye.y=(-1.919+glowOffset.y+.194*clamp(controls.gazeY,-1,1))*blackoutEyes.size;
      eye.z=form.z(eye.x,eye.y)+.06;
      eye.open=1-clamp(controls.blink??0);
    }
    if(!sections.length)return;
    const dt=time-then;
    then=time;
    // Hair inertia is already filtered on court. Standalone previews need
    // the same damping and reset on a new take as the shared portraits.
    const k=!air&&time!==0&&dt>=0&&dt<.24 ? 1-Math.exp(-dt*10.4) : 1;
    pace+=(clamp(speed)-pace)*k;
    yaw+=(clamp(turn/5,-1,1)-yaw)*k;
    height+=(clamp(lift,0,1.5)-height)*k;
    for(const {pivot,section} of sections){
      section.pose(hairMotion(pivot,0,0,time,pace,yaw,height,look,pitch,pose,air));
    }
  };
  function dispose(){
    for(const {section} of sections)section.skin.skeleton.dispose();
  }
  return {root,bones,update,dispose};
}
