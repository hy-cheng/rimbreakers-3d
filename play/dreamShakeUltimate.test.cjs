const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {dreamShakeUltimate,dreamShakeDefender,shakeTiming} from './actions/dreamShakeUltimate';
    export {gameAthlete,gameBallRadius} from './size';
    export {Joint,legJoint,armJoint,v} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
  `},bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {dreamShakeUltimate,dreamShakeDefender,shakeTiming,gameAthlete,gameBallRadius,Joint,legJoint,armJoint,v,soleHeight}=mod.exports;
for(const id of ['mina_takahashi','malik'])for(const hand of [-1,1]){
  test(id+' up and under at 60 Hz, scoop side '+hand,()=>{
    const b=gameAthlete(id),f=[],pivot=legJoint(-hand)+2,step=legJoint(hand)+2;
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
        const gap=Math.min(...[-1,1].map(side=>at(armJoint(side)+2).distanceTo(ball)))*b.unit-gameBallRadius;
        assert.ok(gap<.135,'palm clearance '+gap+' tick '+t);
      }
      f.push({pose,ball});
    }
    // The first offer is a long step and a one-handed scoop. Keep the
    // lead shoe planted while the shooting arm reaches out over it.
    for(let t=15;t<=18;t++){
      const {pose,ball}=f[t],arm=armJoint(hand),at=j=>pose[j].at;
      const front=v(0,0,1).applyQuaternion(pose[Joint.Chest].rotation);
      const gaze=v(0,0,1).applyQuaternion(pose[Joint.Head].rotation);
      assert.ok(gaze.y>.4&&gaze.z>.85&&Math.abs(gaze.x)<.05);
      assert.ok(at(arm+2).distanceTo(ball)*b.unit<gameBallRadius+.1);
      assert.ok(at(arm).distanceTo(at(arm+2))>27.6);
      assert.ok(ball.clone().sub(at(arm)).dot(front)>29);
      assert.ok(at(armJoint(-hand)+2).distanceTo(ball)>25);
      assert.ok(at(step).clone().sub(at(pivot)).dot(front)>41);
      assert.ok(at(step).distanceTo(f[11].pose[step].at)<.01);
      assert.ok(at(step).distanceTo(at(step-2))>48);
    }
    // Movie frames 65-71. The returning shoe must catch the turn
    // outside shoulder width with the hips supported between the feet.
    for(let t=65+shakeTiming.post;t<=71+shakeTiming.post;t++){
      const {pose}=f[t],foot=pose[step],anchor=pose[pivot].at;
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y);
      assert.ok(Math.abs(foot.at.y-soleHeight(pitch))<.001);
      const span=foot.at.clone().sub(anchor).setY(0);
      assert.ok(span.length()>Math.max(30,2*b.shoulder));
      const weight=pose[Joint.Hip].at.clone().sub(anchor).dot(span)/span.lengthSq();
      assert.ok(weight>.25&&weight<.75);
    }
    assert.ok(f[31].ball.distanceTo(f[31].pose[Joint.Chest].at)<18);
    for(let t=60;t<=62;t++){
      const {pose,ball}=f[t];
      assert.ok(ball.y>pose[Joint.Head].at.y);
      assert.ok(pose[Joint.Hip].at.y>56);
      for(const j of [pivot,step]){
        const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y);
        assert.ok(pitch>.6&&Math.abs(pose[j].at.y-soleHeight(pitch))<.001);
      }
    }
    const finish=armJoint(-hand),release=f[111].pose;
    assert.ok(release[finish].at.distanceTo(release[finish+2].at)>27.5);
    assert.ok(f[111].ball.y>release[finish+2].at.y);
    for(let i=74;i<=84;i++){
      const guide=f[i].pose[armJoint(hand)+2].at;
      assert.ok(guide.distanceTo(f[i].ball)*b.unit-gameBallRadius<.135);
    }
    assert.ok(f[80].ball.y<f[80].pose[Joint.Hip].at.y);
    assert.ok(f[77].ball.y<f[77].pose[Joint.Hip].at.y+5);
    for(let i=84;i<=111;i++)assert.ok(f[i].pose[armJoint(-hand)+2].at.distanceTo(f[i].ball)*b.unit<gameBallRadius+.135);
    assert.ok(f[111].ball.y-f[110].ball.y>1);
    assert.ok(f[111].ball.z>f[59].ball.z+20);
    assert.ok(f[111].ball.y>f[111].pose[Joint.Head].at.y+5);
    assert.ok(f[111].pose[armJoint(hand)+2].at.distanceTo(f[111].ball)>25);
  });
}

for(const id of ['mina_takahashi','malik'])for(const hand of [-1,1]){
  test(id+' guarded post-up, defender bites on second fake only, side '+hand,()=>{
    const b=gameAthlete(id),db=gameAthlete(id==='malik'?'mina_takahashi':'malik');
    let head,guard;
    for(let t=shakeTiming.post;t<=shakeTiming.end;t++){
      const {pose}=dreamShakeUltimate(b,t,hand),d=dreamShakeDefender(db,t,hand);
      const forward=j=>v(0,0,1).applyQuaternion(j.rotation);
      if(t===shakeTiming.post){
        assert.ok(forward(pose[Joint.Chest]).z<-.8);
        assert.ok(forward(d[Joint.Chest]).z<-.8);
        assert.ok(d[0].at.z*db.unit-pose[0].at.z*b.unit<.75);
      }
      if(head){
        assert.ok(head.angleTo(pose[Joint.Head].rotation)<.12,'attacker '+t);
        assert.ok(guard.angleTo(d[Joint.Head].rotation)<.12,'defender '+t);
      }
      head=pose[Joint.Head].rotation;
      guard=d[Joint.Head].rotation;
      const support=Math.min(...[-1,1].map(s=>{
        const foot=d[legJoint(s)+2];
        return (foot.at.y-soleHeight(-Math.asin(forward(foot).y)))*db.unit;
      }));
      if(t<=64||t>=96)assert.ok(Math.abs(support)<.001,'missing support '+t);
      else assert.ok(support>0);
      if(t===80){
        assert.ok(support>.35);
        assert.ok(d[armJoint(hand)+2].at.y>d[Joint.Head].at.y);
      }
      if(t>=95)assert.ok(Math.abs(d[0].at.x*db.unit-pose[0].at.x*b.unit)>.6);
    }
  });
}
