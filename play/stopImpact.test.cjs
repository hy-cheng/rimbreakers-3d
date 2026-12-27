const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createStopImpact} from './actions/stopImpact';
    export {gameAthlete} from './size';
    export {rest} from '../toon/rig';
    export {v,armJoint,Joint,armLength,foreLength} from '../toon/mesh';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
  test(id+' | overhead stop and hit before fall, side '+side,async()=>{
    const {createStopImpact,gameAthlete,rest,v,armJoint,Joint,armLength,foreLength}=await rig;
    const b=gameAthlete(id),u=b.unit;
    for(const kind of ['catch','block','rip']){
      const impact=createStopImpact(),hit=.32;
      const s={players:[{x:0,y:0,faceX:0,faceY:1},{x:0,y:.64,z:0,down:0}],
        stop:{kind,hit,side,actor:0,receiver:0,victim:1,contactZ:kind==='rip'?1:3.16,duration:hit+(kind==='rip'?.39:.48)}};
      let peak=0;
      for(let i=-18;i<=32;i++){
        const actors=s.players.map(p=>({b,frame:{pose:rest(b),origin:v(0,0,p.y/u)}}));
        const ball=v(0,1,.3),pose=actors[1].frame.pose;
        s.stop.age=hit+i/60;
        if(i>=0){
          s.players[1].down=.6;
          for(const j of pose)j.at.y*=.25;
        }
        impact.apply(s,actors,ball);
        const f=actors[0].frame.pose,g=actors[1].frame.pose,j=armJoint(side),hand=f[j+2].at;
        if(i===0){
          peak=hand.y;
          assert.ok(ball.distanceTo(hand.clone().multiplyScalar(u))<.21);
          if(kind!=='rip'){
            assert.ok((hand.y-f[Joint.Head].at.y)*u>.23);
            assert.ok(hand.distanceTo(f[j].at)>armLength+foreLength-.4);
            assert.ok(Math.min(f[7].at.y,f[14].at.y)*u>.6);
          }else assert.ok(ball.y<1.6);
        }
        if(i>0&&kind!=='rip')assert.ok(hand.y<=peak+.01);
        if(i===5){
          assert.ok(g[0].at.y>48);
          assert.ok(g[Joint.Head].at.z>10);
        }
        if(i===20){
          assert.ok(g[0].at.y<13&&g[Joint.Head].at.y>26,'seat lands before back');
        }
        if(i===29){
          assert.ok(g[Joint.Head].at.y<18&&g[Joint.Head].at.y>6,'roll with chin tucked');
          for(const foot of [7,14])assert.ok(g[0].at.z-g[foot].at.z>36,'heels ahead of hips');
          for(const hand of [10,17])assert.ok(g[hand].at.y>1,'palms above floor');
        }
      }
    }
  });
}
