import { EWebAction as Action, PlayPhase, WebActionFlags, type MatchState } from '../../sim/types';

// Only autonomous broadcasts and recorded replays have genuine later samples.
// Retain the movement cues, never links to the rest of the tape or a result.
export const horizon = 18;
export interface Approach {
  challengeIn?:number;
  vx: number;
  vy: number;
  seconds: number;
  next?: Action;
  until?: number;
  // A looping bounce can change serial before the next real action.
  different?: { action: Action; until: number };
  release?: number;
  fadeRelease?: number;
  // Drop the finish overlay when the windup is already interrupted.
  interruptedTell?: boolean;
  through?: number;
  swatIn?: number;
  // First positive height of a confirmed stationary loose-ball launch.
  takeoffZ?: number;
  fake?: boolean;
}

const approach = new WeakMap<MatchState, Approach[]>();
export const inMotion = (s:MatchState, slot:number) => approach.get(s)?.[slot];

export function planMotion(s: MatchState, frames: readonly {state: MatchState}[], first=0) {
  if (first >= frames.length || s.freeze > 0 || s.paused || s.phase === PlayPhase.Final) {
    approach.delete(s);
    return;
  }
  const cues: Approach[] = s.players.map(p => ({vx:p.vx, vy:p.vy, seconds:0}));
  const end=Math.min(first+horizon,frames.length);
  const owner=s.players[s.owner];
  // Look no farther than the normal replay horizon. A catch or a loose
  // dribble can turn over before the first planted turn has even started.
  if(owner && s.phase===PlayPhase.Tell && !s.stop && owner.actionId===Action.UltimateExec){
    for(let j=first;j<end;j++){
      const q=frames[j].state, dt=q.live-s.live;
      if(dt<0||dt>.321||q.ot!==s.ot||q.paused||q.freeze||q.phase===PlayPhase.Final||
         q.players.length!==s.players.length||q.ultimate!==s.ultimate)break;
      if(q.stop||q.owner!==s.owner||q.possessionId!==s.possessionId||
         q.players[s.owner].actionSerial!==owner.actionSerial){
        cues[s.owner].interruptedTell=true;
        break;
      }
      if(q.phase!==PlayPhase.Tell)break;
    }
  }
  let carrying=!!owner && s.phase===PlayPhase.Carry && owner.team===s.team &&
    !s.stop && !s.oop && !s.blocked && !s.ultimate;
  const defender=s.players.find(p=>p.actionId===Action.Block && p.actionPartner>=0 &&
    (p.air || (p.actionFlags & WebActionFlags.Airborne)));
  let contactOnly=false,passOnly=false;
  let reload=!!owner && s.blocked && s.phase===PlayPhase.Loose && owner.actionId===Action.Idle &&
    !owner.z && !owner.air && !s.stop && !s.oop && !s.ultimate;
  let fading=carrying && owner.actionId===Action.Fadeaway;
  let gathering=!!owner && owner.actionId===Action.ShotGather && owner.shotCue===1 &&
    s.phase===PlayPhase.Carry && !s.ultimate;
  for(let j=first;j<end;j++){
    const future=frames[j].state, dt=future.live-s.live;
    if(dt<0 || dt>.321 || future.ot!==s.ot || future.phase===PlayPhase.Final ||
       future.players.length!==s.players.length || future.ultimate!==s.ultimate)break;
    if(future.freeze>0){
      // Contact is first drawn on the freeze. Only aim an already paired
      // blocker at that instant. Don't carry any motion through the stop.
      if(dt>0 && !s.ultimate) for(let i=0;i<cues.length;i++){
        const p=s.players[i], q=future.players[i], partner=p.actionPartner;
        if((!contactOnly || p===defender) && p.actionId===Action.Block && q.actionId===Action.Block && p.id===q.id && p.team===q.team &&
          partner>=0 && partner<s.players.length && q.actionPartner===partner &&
          s.players[partner].id===future.players[partner].id && p.actionSerial!==q.actionSerial &&
          cues[i].next===undefined && (q.actionFlags & WebActionFlags.ContactActive)) cues[i].swatIn=dt;
      }
      break;
    }
    // Keep reading only the uninterrupted dribble for a pass across a
    // bounce reset. Other players retain their short response window.
    if(reload){
      const q=future.players[s.owner];
      reload=future.phase===PlayPhase.Loose && future.blocked && future.owner===s.owner &&
        future.actor===s.actor && future.possessionId===s.possessionId && !future.paused &&
        !future.stop && !future.oop && !q.down && !q.stun && q.id===owner.id &&
        q.team===owner.team && Math.hypot(q.x-owner.x,q.y-owner.y)<.016;
    }
    if(passOnly){
      const q=future.players[s.owner];
      if(future.owner!==s.owner||future.team!==s.team||future.possessionId!==s.possessionId||
        q.id!==owner.id||q.team!==owner.team||future.paused||future.stop||future.oop||
        future.blocked||q.down||q.stun||future.phase!==PlayPhase.Carry&&future.phase!==PlayPhase.Pass)break;
      if(q.actionId===Action.PassChest||q.actionId===Action.PassBounce||q.actionId===Action.PassLob)
        cues[s.owner].different={action:q.actionId,until:dt};
      if(q.actionId!==Action.Dribble||future.phase!==PlayPhase.Carry)break;
      continue;
    }
    if(contactOnly && defender){
      const q=future.players[defender.index];
      if(q.id!==defender.id || q.actionId!==Action.Block || q.actionSerial!==defender.actionSerial ||
        q.actionPartner!==defender.actionPartner) break;
      continue;
    }
    if(fading){
      const q=future.players[s.owner];
      if(future.owner!==s.owner||q.id!==owner.id||q.actionId!==Action.Fadeaway||
         future.stop||future.oop||future.blocked||future.paused)fading=false;
      else if(future.phase!==PlayPhase.Carry){
        if(dt>0&&future.phase===PlayPhase.Shot&&(q.actionFlags&WebActionFlags.ReleasePassed))
          cues[s.owner].fadeRelease=owner.actionAge+dt;
        fading=false;
      }
    }
    if(gathering){
      const q=future.players[s.owner];
      if (future.owner!==s.owner || q.id!==owner.id) gathering=false;
      else if(q.actionId!==Action.ShotGather || q.actionSerial!==owner.actionSerial){
        if(q.actionId===Action.Jumper && future.phase===PlayPhase.Shot && !future.oop)
          cues[s.owner].release = owner.hold+dt;
        if(q.actionId===Action.PumpFake || q.actionId===Action.TT_Pump) cues[s.owner].fake=true;
        gathering=false;
      } else if (dt>0) {
        cues[s.owner].through=owner.hold+dt;
      }
    }
    if(carrying){
      const q=future.players[s.owner];
      carrying=future.owner===s.owner && future.team===s.team && future.possessionId===s.possessionId &&
        q.id===owner.id && q.team===owner.team && !future.paused && !future.stop && !future.oop &&
        !future.blocked && !q.down && !q.stun && (future.phase===PlayPhase.Carry || future.phase===PlayPhase.Pass);
      if(carrying && q.actionId!==owner.actionId){
        if(dt>0) cues[s.owner].different={action:q.actionId, until:dt};
        carrying=false;
      }
      if(future.phase!==PlayPhase.Carry) carrying=false;
    }
    if(dt<=0) continue;
    for(let i=0;i<cues.length;i++){
      const p=s.players[i], q=future.players[i], cue=cues[i];
      if(q.id!==p.id || q.team!==p.team || cue.next!==undefined) continue;
      // Use the first three ticks to anticipate real momentum, not the
      // next actor's facing, a teleport on a whistle, or an incoming hit.
      if(dt<=.052 && !q.down && !q.stun && future.phase===s.phase &&
          Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<dt*17+.02){
        cue.vx=(q.x-p.x)/dt;
        cue.vy=(q.y-p.y)/dt;
        cue.seconds=dt;
      }
      if(p.actionId!==q.actionId || p.actionSerial!==q.actionSerial) {
        cue.next=q.actionId;
        cue.until=dt;
        if(reload && i===s.owner && q.actionId===Action.Block && q.air>0 && q.air<=.035 &&
          q.z>.04 && (q.actionFlags & WebActionFlags.Airborne)) cue.takeoffZ=q.z;
      }
    }
    if(!gathering && !fading && dt>.151){
      if(!defender || cues[defender.index].next!==undefined){
        if(carrying&&owner.actionId===Action.Dribble){passOnly=true;continue;}
        break;
      }
      contactOnly=true;
    }
  }
  // A late challenge needs a full support transfer. Only prepare it if
  // the same defender demonstrably leaves the ground in this render buffer.
  const blocker = s.dunkChallenger ?? -1;
  const waiting = blocker >= 0 ? s.players[blocker] : undefined;
  if (owner && waiting?.actionId === Action.Contest && waiting.actionPartner === s.owner &&
      s.phase === PlayPhase.Dunk && !s.oop && !s.ultimate && !s.freeze && !s.paused &&
      !s.stop && !waiting.down && !waiting.air && end - first === horizon) {
    let previous = s.live;
    for (let m = first; m < end; m++) {
      const next = frames[m].state, q = next.players[blocker], carrier = next.players[s.owner];
      if (next.phase !== s.phase || next.owner !== s.owner || next.dunkChallenger !== blocker ||
          next.possessionId !== s.possessionId || next.paused || next.stop || next.freeze ||
          next.blocked || next.oop || next.ultimate || !q || q.id !== waiting.id || q.team !== waiting.team ||
          !carrier || carrier.id !== owner.id || carrier.team !== owner.team || carrier.index !== owner.index ||
          q.index !== blocker || q.actionPartner !== s.owner || q.down || q.stun ||
          !(next.live > previous && next.live - previous < .026)) break;
      previous = next.live;
      if (q.actionId === Action.Contest && q.actionSerial === waiting.actionSerial) continue;
      if (q.actionId === Action.Block && q.z > .04 && q.air > 0 && q.air < .035 &&
          (q.actionFlags & WebActionFlags.Airborne)) {
        cues[blocker].challengeIn = next.live - s.live;
      }
      break;
    }
  }

  approach.set(s,cues);
}
