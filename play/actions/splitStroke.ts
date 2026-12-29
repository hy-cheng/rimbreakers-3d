// Web9 horizontal court coordinates. Observe only the current owner's completed step.
export type Stroke = {
  owner:number; hand:number; source:number; stage:number
  position:{x:number;y:number}; z:number; velocity:{x:number;y:number}; vz:number
  age:number; phase:number; splitActive:boolean; splitStarted:boolean; velocityValid:boolean
  splitFloor:boolean; received:boolean; settled:boolean
}

export function readSplitStroke(s:Stroke|undefined,owner:number){
  if(!s||s.owner!==owner||!Number.isInteger(owner)||owner<0||s.velocityValid!==true||
     !Number.isInteger(s.stage)||s.stage<0||s.stage>8||
     ![s.age,s.phase,s.position?.x,s.position?.y,s.z,s.velocity?.x,s.velocity?.y,s.vz].every(Number.isFinite)||
     s.age<0||s.phase<0||![0,1,-1].includes(s.hand)||![0,1,-1].includes(s.source)||
     ![s.splitActive,s.splitStarted,s.received,s.settled,s.splitFloor].every(x=>typeof x==='boolean'))return
  if(!s.splitActive)return !s.splitStarted&&s.stage<=3?s:undefined
  if(!s.source||s.stage===0||s.settled||s.splitStarted&&![1,2,4].includes(s.stage))return
  const hand=s.stage===3||s.stage===4?s.source:s.stage>=7?-s.source:0
  if(s.hand===hand)return s
}

// Stage age resets on each boundary. Compare only within a stage, allowing
// one microsecond for the precision of the exported observer clock.
export function useCourtSample(stage:number,age:number,priorStage:number,priorAge:number,dt:number){
  return (stage===5||stage===6)&&(priorStage!==stage||Math.abs(age-priorAge-dt)>1e-6)
}

// The owner, source, possession and serial are validated by splitEntry.
export function continuesLoad(s:Stroke,priorStage:number,age:number,phase:number){
  return priorStage===4&&s.stage===4&&s.splitActive&&!s.splitStarted&&!s.received&&
    s.hand===s.source&&s.age>age&&s.phase>phase
}

// A crossover can expire as the Dribble clip rolls over on a newly
// received Load. Require the immediately adjacent physical observation.
export type LoadEdge={owner:number;source:number;serial:number;live:number;age:number;phase:number}
export function expiredLoad(edge:LoadEdge|undefined,s:Stroke,serial:number,side:number,
  crossAge:number,live:number,dt:number){
  return !!edge&&crossAge===0&&Number.isInteger(serial)&&serial===edge.serial+1&&
    s.owner===edge.owner&&s.source===edge.source&&s.hand===side&&
    s.velocityValid&&!s.settled&&!s.splitFloor&&continuesLoad(s,4,edge.age,edge.phase)&&
    dt>0&&dt<.05&&Math.abs(live-edge.live-dt)<1e-6&&Math.abs(s.age-edge.age-dt)<1e-6
}
