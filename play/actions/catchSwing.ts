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
    if(t>=.45)return;
    const weight=smooth(t/.115)*(1-smooth((t-.28)/.17));
    const open=smooth((t-.055)/.165);
    const sweep=smooth((t-.105)/.17);
    const load=smooth((t-.07)/.145)*(1-smooth((t-.225)/.19));
    return {
      weight,
      drop:weight*(1.4+8.1*load),
      pitch:weight*(.05+.21*load),
      turn:weight*side*(.21-.45*sweep),
      roll:weight*side*(.035+.03*load),
      step(foot:number,goal:Vector3,lift:number,dir:(x:number,y:number,z:number)=>Vector3){
        // Pivot on the receiving side. Only the opposite shoe steps out.
        if(foot===side)return lift*(1-weight);
        goal.lerp(dir(foot*(11+9*open),0,6*open),weight);
        return lift*(1-weight)+weight*4.5*4*open*(1-open);
      },
      pocket(local:Vector3,centre:Vector3,chest:Quaternion){
        const target=v(side*(10.5-18*sweep),-7-7*load,16);
        local.lerp(target.applyQuaternion(chest).add(centre),weight);
      }
    };
  };
}
