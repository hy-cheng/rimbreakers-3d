import type { Quaternion, Vector3 } from 'three';
import { EWebAction as A, type PlayerState } from '../../../sim/types';
import { smooth, v } from '../../toon/mesh';

// tt-7378731757459311889, 30 Hz. Use F21-35 for the two-hand fold,
// F39-49 for the opening step and low sweep, F51-61 for the return.
// The solo replay F165-195 holds the annotation. Use the live catch
// clock instead, continuing through the first triple-threat read.
export function createCatchSwing(){
  let start=-Infinity,side=1;
  return (p:PlayerState,hand:number,live:number,init:boolean,eligible:boolean)=>{
    const catchBall=p.actionId===A.CatchBall;
    if(init||live<start)start=-Infinity;
    if(!eligible||(!catchBall&&p.actionId!==A.TT_Hold)||p.catchIntent===1||p.catchIntent===2){
      start=-Infinity;
      return;
    }
    if(start===-Infinity){
      if(p.catchIntent!==3)return;
      start=live;
      side=hand;
    }
    const t=live-start;
    if(t>=.54)return;
    // tt-7697175081671200018 F9-36 and tt-7378731757459311889
    // F30-54. The ball clears the receiving hip, swings through the
    // spread knees, then rises on the far side before returning to rest.
    const weight=smooth(t/.095)*(1-smooth((t-.315)/.225));
    const set=smooth(t/.09);
    const open=smooth((t-.09)/.15);
    const sweep=smooth(t/.29);
    const arc=Math.sin(Math.PI*sweep);
    const load=smooth((t-.02)/.17)*(1-smooth((t-.23)/.23));
    return {
      weight,
      drop:weight*(1.6+10*load),
      pitch:weight*(.04+.23*load),
      turn:weight*side*(.27-.57*sweep),
      roll:weight*side*(.075-.145*sweep),
      step(foot:number,goal:Vector3,lift:number,dir:(x:number,y:number,z:number)=>Vector3,turn=0){
        if(foot===side){
          const aim=Math.max(-1,Math.min(1,turn));
          const c=Math.cos(aim),s=Math.sin(aim);
          goal.lerp(dir(foot*27*c-5*s,0,-foot*27*s-5*c),set);
          return lift*(1-set)+12*set*(1-set);
        }
        // Keep the landing wide as the upper body settles into the read.
        goal.lerp(dir(foot*32,0,12),open);
        return lift*(1-weight)+4.6*4*open*(1-open);
      },
      pocket(local:Vector3,centre:Vector3,chest:Quaternion){
        const target=v(side*(11-21*sweep),-6-9*arc+7*(1-smooth(t/.16)),15.5+2*arc);
        local.lerp(target.applyQuaternion(chest).add(centre),weight);
      }
    };
  };
}
