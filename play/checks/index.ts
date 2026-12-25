import type {Vector3} from 'three';
import type {Body} from '../../../../src/render/toon/roster';
import {EWebAction,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {createBodyRules} from './body';
import {createBallRules} from './ball';
import {createFootRules} from './feet';
import {createOverlapRules} from './overlap';
import type {Finding,Frame} from './types';

type CastMember={b:Body,frame?:Frame};
export type Incident=Finding&{seed:number,tick:number,first:number,last:number,slot:number,player:string,action:string,id:string};
export function createRules(b:Body){
  const body=createBodyRules(b),ball=createBallRules(b),foot=createFootRules(b),overlap=createOverlapRules(b);
  return (s:MatchState,p:PlayerState,frame:Frame)=>{
    const issue=body(s,p,frame);
    if(issue[0]?.rule==='invalid-pose')return issue;
    return issue.concat(ball(s,p,frame),foot(s,p,frame),overlap(s,p,frame));
  };
}

function weight(f:Finding){
  return (f.severity==='error'?1000:0)+(f.rule.startsWith('rigid')||f.rule==='fixed-elbow'?
    f.limit/Math.max(.01,f.value):f.value/Math.max(.01,f.limit));
}

// Group a continuous fault across ticks, remembering the most visible
// sample. A seek must not manufacture a transition or duplicate a report.
export function createMonitor(max=240){
  const records:Incident[]=[];
  const latest=new Map<string,Incident>();
  let checks:ReturnType<typeof createRules>[]=[];
  let last=-Infinity,match=0,revision=0;
  function reset(){
    checks=[];last=-Infinity;latest.clear();
  }
  function clear(){
    records.length=0;reset();revision++;
  }
  function inspect(s:MatchState,seed:number,tick:number,cast:CastMember[],leather:Vector3){
    if(seed===match&&last===tick)return;
    if(seed!==match||tick!==last+1)reset();
    if(!checks.length)checks=cast.map(o=>createRules(o.b));
    last=tick;match=seed;
    for(const p of s.players){
      const member=cast[p.index];
      const frame=member.frame;
      if(!frame)continue;
      const sample={pose:frame.pose,origin:frame.origin,contact:frame.contact,speed:frame.speed,ball:leather};
      for(const f of checks[p.index](s,p,sample)){
        const first=Math.max(0,tick+1-(f.span??1));
        const id=[seed,p.index,f.rule,f.joint].join('/');
        let item=latest.get(id);
        if(!item||item.last+3<first||item.first>tick+3){
          item=records.find(r=>r.id===id&&r.first<=tick+3&&r.last>=first-3);
        }
        if(!item){
          if(records.length>=max){
            const old=records.shift()!;
            if(latest.get(old.id)===old)latest.delete(old.id);
          }
          item={...f,seed,first,last:tick,tick,slot:p.index,player:p.name,id,action:EWebAction[p.actionId]};
          records.push(item);revision++;
        }else{
          item.last=Math.max(item.last,tick);item.first=Math.min(item.first,first);
          if(weight(f)>weight(item)){
            Object.assign(item,f,{tick,action:EWebAction[p.actionId]});revision++;
          }
        }
        latest.set(id,item);
      }
    }
  }
  return {records,reset,clear,inspect,get revision(){return revision;}};
}
export type Monitor=ReturnType<typeof createMonitor>;
