// Caller supplies completed native samples, never interpolated state.
// A positive result permits a fit check only. It does not confer possession.
export type Stroke = {
  owner:number; hand:number; source:number; stage:number;
  position:{x:number;y:number}; z:number; velocity:{x:number;y:number}; vz:number;
  age:number; phase:number; splitActive:boolean; splitStarted:boolean;
  velocityValid:boolean; splitFloor:boolean; received:boolean; settled:boolean;
};
const DOWN=1, UP=2, CATCH=3;
export function passiveRate(s?:Stroke,priorRise=false,edgeRate?:number) {
  if(!s || s.splitActive!==false || s.splitStarted!==false ||
      (s.received!==false && !(priorRise&&s.received===true&&s.stage===CATCH)) || s.splitFloor!==false || s.settled!==false ||
      s.velocityValid!==true || !Number.isSafeInteger(s.owner) || s.owner<0 ||
      (s.source!==1 && s.source!==-1) ||
      !Number.isFinite(s.position?.x) || !Number.isFinite(s.position?.y) ||
      !Number.isFinite(s.velocity?.x) || !Number.isFinite(s.velocity?.y) ||
      !Number.isFinite(s.z) || s.z<=0 || !Number.isFinite(s.vz) ||
      !Number.isFinite(s.age) || s.age<0 || !Number.isFinite(s.phase))return;
  const start=s.stage===DOWN? .64:s.stage===UP?0:s.stage===CATCH? .36:NaN;
  const end=s.stage===DOWN?1:s.stage===UP? .36:.64;
  if(!(s.phase>=start && s.phase<end) || s.hand!==(s.stage===CATCH?s.source:0))return;
  // At an exact stage boundary phase/age is 0/0. Only an existing
  // connected beat may use its independently checked action span.
  if(s.age===0)return s.phase===start?edgeRate:undefined;
  const hz=(s.phase-start)/s.age;
  if(Number.isFinite(hz)&&hz>0)return hz;
}

// One completed stroke only. A dropout can finish an already displayed
// stroke, but cannot start another or claim a catch. Centers always come
// from this step's match state. No trajectory is stored or extrapolated.
export function createStrokeGate(){
  let synced=false, valid=false, armed=false, proof=false, finishing=false;
  let actor:string|number, team:number, slot:number, possession:number|undefined, serial:number;
  let source:number, stage:number, phase:number, x:number, y:number, z:number;
  let vx:number, vy:number;
  function same(id:string|number,index:number,side:number,poss:number|undefined,action:number){
    return valid && actor===id && slot===index && team===side && possession===poss && serial===action;
  }
  function reset(){synced=valid=armed=proof=finishing=false;}
  function sample(s:Stroke|undefined,id:string|number,index:number,side:number,
      possessionId:number|undefined,actionSerial:number,dt:number,eligible:boolean,seated:boolean,
      sign:number,bx:number,by:number,bz:number,actionPhase?:number,span?:number){
    const hz=passiveRate(s,valid && stage===UP,valid && span ? 1/span:undefined);
    const missing=s===undefined;
    if(!eligible || !(dt>0 && dt<=.025) || !Number.isSafeInteger(index) || index<0 ||
       !(typeof id==='string'?id.length>0:Number.isSafeInteger(id)) ||
       !Number.isSafeInteger(side) || !Number.isSafeInteger(actionSerial) ||
       (possessionId!==undefined&&!Number.isSafeInteger(possessionId)) ||
       !Number.isFinite(bx+by+bz) || bz<=0 ||
       (!missing && (!hz || s.owner!==index || s.source!==sign ||
         Math.hypot(s.position.x-bx,s.position.y-by,s.z-bz)>.0001))){
      reset();return;
    }
    if(missing && !(armed && (phase>.565 || phase<.465))){reset();return;}
    // Only use a second clock after observing that it describes this beat.
    // A changing cadence cannot be extrapolated from the last stroke.
    const clock=actionPhase!==undefined && actionPhase>=0 && actionPhase<1 &&
      span!==undefined && span>0 && Number.isFinite(span);
    if(!clock || (missing && !synced)){reset();return;}
    const next=s?.phase ?? actionPhase!;
    const cadence=hz ?? 1/span!;
    if(Math.abs(actionPhase!-next)>.0001 || Math.abs(cadence*span!-1)>.002 ||
       !Number.isFinite(cadence) || !(cadence>0 && cadence*dt<.1)){
      reset();return;
    }
    const kind=s?.stage ?? (next<.36?UP:next<.64?CATCH:DOWN);
    const wrap=valid && stage===DOWN && kind===UP;
    const advance=next-phase+(wrap?1:0);
    const connected=valid && id===actor && index===slot && side===team &&
      possession===possessionId && source===sign &&
      (serial===actionSerial || (wrap && serial+1===actionSerial)) &&
      (kind===stage || wrap || (stage===UP && kind===CATCH) ||
       (stage===CATCH && kind===DOWN)) &&
      advance>0 && Math.abs(advance-cadence*dt)<.002 &&
      (!s || Math.hypot(bx-x-s.velocity.x*dt,by-y-s.velocity.y*dt,bz-z-s.vz*dt)<.0001);
    // Receipt is an edge on a previously observed ordinary rise. It
    // cannot start proof on its own or substitute for a split receipt.
    if(s?.received && !(connected && stage===UP && kind===CATCH)){
      reset();return;
    }
    if(!connected){reset();if(missing)return;}
    // A missing row has no velocity to cross-check. Bound the chord by
    // the live stroke's scale and cadence, including floor reversal.
    if(missing && (Math.hypot(bx-x,by-y,bz-z)>dt*(Math.hypot(vx,vy)+6*cadence)||
        Math.hypot(bx-x-vx*dt,by-y-vy*dt)>dt*cadence)){
      reset();return;
    }
    const dx=s?.velocity.x??(bx-x)/dt,dy=s?.velocity.y??(by-y)/dt;
    // The previous send covers its rise and receipt only. Start proof
    // afresh on crossing into the next protected seat, even at steady speed.
    const window=kind===CATCH && next>=.465 && next<=.565;
    if(window && connected && phase<.465)armed=proof=finishing=false;
    const grip=!missing && window && seated;
    const straight=connected && Math.hypot(dx-vx,dy-vy)<.05;
    if(armed && (missing || !straight))finishing=true;
    if(next>=.465 && next<=.565 && finishing){reset();return;}
    if(grip && proof && straight && Math.hypot(dx,dy)>2.2)armed=true;
    proof=grip;
    if(!armed || grip){vx=dx;vy=dy;}
    actor=id;slot=index;team=side;source=sign;possession=possessionId;
    synced=true;
    serial=actionSerial;phase=next;stage=kind;
    x=bx;y=by;z=bz;valid=true;
    if(armed && (phase<.465 || phase>.565))return {phase,hz:cadence,stage,attached:s?.hand===sign};
  }
  return {sample,reset,same};
}

// Optional provenance alongside player.stroke. Only an explicit absence can
// bridge a missing observation. The reader must report rejected rows as invalid.
export type StrokeMeta={
  session:number|string; epoch:number; tick:number; completed:boolean;
  status:'valid'|'absent'|'invalid';
};
type Key={id:string|number;index:number;team:number;actionSerial:number;
  actionPhase:number;actionSpan:number;actionSide:number;actionFlags:number;
  stroke?:Stroke;strokeMeta?:StrokeMeta};
type State={live:number;ballX:number;ballY:number;ballZ:number;possessionId?:number};
const finiteId=(x:unknown)=>typeof x==='string'?x.length>0:Number.isSafeInteger(x);

// The driver has a separate redraw shortcut. Snapshot scalars, never references
// to an adapter's recyclable player, observation, or vector objects.
export function createStrokeStream(){
  const gate=createStrokeGate();
  let live=NaN,session:StrokeMeta['session']|undefined,epoch:number|undefined,tick:number|undefined;
  let draw:unknown[]|undefined, completion:boolean|undefined;
  function clearProof(){live=NaN;session=epoch=tick=undefined;gate.reset();}
  function reset(){draw=undefined;completion=undefined;clearProof();}
  function signature(p:Key,s:State){
    const o=p.stroke,m=p.strokeMeta;
    return [p.id,p.index,p.team,p.actionSerial,p.actionPhase,p.actionSpan,p.actionSide,p.actionFlags,
      s.possessionId,s.live,s.ballX,s.ballY,s.ballZ,m?.session,m?.epoch,m?.tick,m?.status,
      o!==undefined,o?.owner,o?.stage,o?.source,o?.hand,o?.phase,o?.age,o?.position?.x,o?.position?.y,
      o?.z,o?.velocity?.x,o?.velocity?.y,o?.vz,o?.velocityValid,o?.received,o?.settled,
      o?.splitActive,o?.splitStarted,o?.splitFloor];
  }
  function matches(p:Key,s:State){
    const saved=draw;
    return !!saved&&signature(p,s).every((v,i)=>Object.is(v,saved[i]));
  }
  function terminal(p:Key,s:State){
    return completion===false&&p.strokeMeta?.completed===true&&Number.isFinite(live)&&
      tick!==undefined&&p.strokeMeta.tick===tick+1&&matches(p,s);
  }
  function repeat(p:Key,s:State,eligible:boolean){
    if(eligible&&completion===p.strokeMeta?.completed&&matches(p,s))return true;
    reset();return false;
  }
  function advance(p:Key,s:State,dt:number,eligible:boolean,seated:boolean,sign:number){
    const m=p.strokeMeta,o=p.stroke;
    // Keep a separate observation of the drawn sample. A fractional
    // redraw must not compare against, or replace, completed proof.
    const promote=dt===0 && terminal(p,s);
    draw=m!==undefined||o!==undefined?signature(p,s):undefined;
    completion=m?.completed;
    if(!eligible||!Number.isFinite(s.live)||!Number.isFinite(dt)||(!promote&&dt<=0)){
      clearProof();return;
    }
    if(m!==undefined){
      if(!m||!finiteId(m.session)||!Number.isSafeInteger(m.epoch)||!Number.isSafeInteger(m.tick)||
         m.status!==(o===undefined?'absent':'valid')||typeof m.completed!=='boolean'){
        clearProof();return;
      }
      if(m.completed===false){
        if(m.session!==session||m.epoch!==epoch||!Number.isFinite(live)||s.live<live||
           (tick!==undefined&&m.tick!==tick&&m.tick!==tick+1)||
           (o&&(o.velocityValid!==true||o.splitActive!==false||o.splitStarted!==false||
            o.owner!==p.index||o.source!==sign)))clearProof();
        return;
      }
    }else if(!o){clearProof();return;}
    if(m?.session!==session||m?.epoch!==epoch||
       (m && tick!==undefined && m.tick!==tick+1))clearProof();
    const step=Number.isFinite(live)?s.live-live:dt;
    // Native velocities are secants over the fixed simulation step. Above
    // 512s the difference of two rounded float timestamps can miss by >50us.
    // Accept only a feasible rounded interval, never expand the spatial guard.
    const native=1/60;
    const prior=Number.isFinite(live)?live:s.live-dt;
    const rounded=Math.fround(prior)===prior&&Math.fround(s.live)===s.live;
    const ulp=rounded?2**(Math.floor(Math.log2(Math.max(Math.abs(prior),Math.abs(s.live))))-23):0;
    if(step<=0 || Math.abs(step-native)>Math.max(.00005,Math.min(ulp,.0005))||
       (!m&&Math.abs(dt-step)>.00005)){
      clearProof();return;
    }
    session=m?.session;epoch=m?.epoch;tick=m?.tick;live=s.live;
    return gate.sample(o,p.id,p.index,p.team,s.possessionId,p.actionSerial,native,
      eligible,seated,sign,s.ballX,s.ballY,s.ballZ,p.actionPhase,p.actionSpan);
  }
  return {advance,repeat,terminal,reset};
}
