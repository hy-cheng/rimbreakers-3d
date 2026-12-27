const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createCrossedFall} from './actions/crossedFall';
    export {gameAthlete} from './size';
    export {PlayPhase as P,EWebAction as A,WebActionFlags as F} from '../../sim/types';
    export {rest} from '../toon/rig';
    export {v,armJoint,legJoint,Joint} from '../toon/mesh';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina_takahashi','malik'])for(const direction of [-1,1]){
  test(id+' | stay up on Shammgod and fall on a full break, heading '+direction,async()=>{
    const {createCrossedFall,gameAthlete,P,A,F,rest,v,armJoint,legJoint,Joint}=await rig;
    const b=gameAthlete(id),apply=createCrossedFall(b);
    const face=direction===1?0:Math.PI;
    for(const paired of [true,false]){
      const p={index:1,id,actionId:paired?A.DefenderBite:A.AnkleBroken,actionFlags:paired?F.Ultimate:0,
        actionSpan:paired?110/60:.8,actionPartner:0,actionSide:direction,actionSerial:direction===1?3:2};
      const s={players:[{ultName:'Shammgod'},p],phase:paired?P.Shot:P.Carry,owner:0,ultimate:paired};
      const side=paired?-1:-direction;
      let anchor;
      const end=paired?110:48;
      for(let i=0;i<=end;i++){
        p.actionPhase=i/end;
        if(paired){
          s.phase=i<23?P.Tell:P.Shot;
          s.ultimate=i>=23;
        }
        const t=Math.min(1,i/(paired?25:18)),move=t*t*(3-2*t)/b.unit;
        const f={pose:rest(b),origin:v(direction*side*move*.91,0,direction*move*-.98)};
        apply(s,p,f,face,!i);
        const joints=f.pose;
        if(i===0||i===end)assert.equal(joints[Joint.Hip].at.y,55.1);
        if(paired)assert.deepEqual(joints,rest(b),'standing bite changed at tick '+i);
        if(!paired&&p.actionPhase>=.47&&p.actionPhase<=.58){
          const hand=joints[armJoint(side)+2].at.clone().add(f.origin);
          assert.ok(hand.y<3,'wrist height '+hand.y);
          anchor??=hand;
          assert.ok(hand.distanceTo(anchor)*b.unit<.01);
          assert.ok(joints[Joint.Hip].at.y<16);
          assert.ok(joints[Joint.LFoot].at.distanceTo(joints[Joint.RFoot].at)>52);
        }
        for(const h of [-1,1])assert.ok(joints[legJoint(h)+1].at.y>2);
        for(const q of joints)assert.ok(q.at.y>=-.1,'below floor at '+i+' '+q.at.y);
      }
      p.actionPhase=.5;
      if(paired)s.players[0].ultName='Spin Out';
      else p.actionId=A.DefenderBite;
      const f={pose:rest(b),origin:v()};
      apply(s,p,f,face,true);
      assert.equal(f.pose[Joint.Hip].at.y,55.1);
    }
  });
}
