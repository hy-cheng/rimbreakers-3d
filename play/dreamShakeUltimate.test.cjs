const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {dreamShakeUltimate,shakeTiming} from './actions/dreamShakeUltimate';
    export {gameAthlete,gameBallRadius} from './size';
    export {Joint,legJoint,armJoint,v} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
  `},bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {dreamShakeUltimate,shakeTiming,gameAthlete,gameBallRadius,Joint,legJoint,armJoint,v,soleHeight}=mod.exports;
for(const id of ['mina_takahashi','malik'])for(const hand of [-1,1]){
  test(id+' up and under at 60 Hz, finishing side '+hand,()=>{
    const b=gameAthlete(id),f=[],pivot=legJoint(hand)+2,step=legJoint(-hand)+2;
    for(let t=0;t<=shakeTiming.end;t++){
      const {pose,ball}=dreamShakeUltimate(b,t,hand);
      const at=j=>pose[j].at;
      const gap=j=>at(j).y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y));
      assert.equal(!!ball,t<=111);
      if(t<=95)assert.ok(Math.abs(gap(pivot))<.001,'pivot '+t);
      if(t>=82&&t<=96)assert.ok(Math.abs(gap(step))<.001,'plant '+t);
      if(t>96&&t<130)assert.ok(Math.min(gap(step),gap(pivot))>0);
      if(t>=132)assert.ok(Math.max(gap(step),gap(pivot))<.001);
      if(t)assert.ok(pose[Joint.Head].rotation.angleTo(f[t-1].pose[Joint.Head].rotation)<.12);
      if(ball){
        const gap=at(armJoint(hand)+2).distanceTo(ball)*b.unit-gameBallRadius;
        assert.ok(gap<.135,'palm clearance '+gap+' tick '+t);
      }
      f.push({pose,ball});
    }
    // The first offer is a long step and a one-handed scoop. Keep the
    // lead shoe planted while the shooting arm reaches out over it.
    for(let t=15;t<=18;t++){
      const {pose,ball}=f[t],arm=armJoint(hand),at=j=>pose[j].at;
      const front=v(0,0,1).applyQuaternion(pose[Joint.Chest].rotation);
      assert.ok(at(arm).distanceTo(at(arm+2))>27.6);
      assert.ok(ball.clone().sub(at(arm)).dot(front)>29);
      assert.ok(at(armJoint(-hand)+2).distanceTo(ball)>25);
      assert.ok(at(step).clone().sub(at(pivot)).dot(front)>41);
      assert.ok(at(step).distanceTo(f[11].pose[step].at)<.01);
      assert.ok(at(step).distanceTo(at(step-2))>48);
    }
    assert.ok(f[59].ball.y>f[59].pose[Joint.Head].at.y);
    for(let i=74;i<=84;i++){
      const guide=f[i].pose[armJoint(-hand)+2].at;
      assert.ok(guide.distanceTo(f[i].ball)*b.unit-gameBallRadius<.135);
    }
    assert.ok(f[80].ball.y<f[80].pose[Joint.Hip].at.y);
    assert.ok(f[77].ball.y<f[77].pose[Joint.Hip].at.y+5);
    assert.ok(f[111].ball.y-f[110].ball.y>1);
    assert.ok(f[111].ball.z>f[59].ball.z+20);
    assert.ok(f[111].ball.y>f[111].pose[Joint.Head].at.y+5);
    assert.ok(f[111].pose[armJoint(-hand)+2].at.distanceTo(f[111].ball)>25);
  });
}
