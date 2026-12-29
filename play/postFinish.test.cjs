const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const api={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostFinish,openingReach} from './actions/postFinish';
  export {grip} from '../toon/grip';
  export {armJoint,digitIndex,v} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(api);
const {createPostFinish,grip,armJoint,digitIndex,v,Quaternion}=api.exports;

for(const side of [-1,1])for(const hz of [60,120,144]){
  test('post web, central fingers and recovery, side '+side+' at '+hz+' Hz',()=>{
    // Synthetic high set followed by a vertical reach. Feed the old
    // downward hand to the free solve while the elbow is still below it.
    const finish=createPostFinish(),dt=1/hz;
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const wrist=v(),elbow=v(0,-13.65),across=v(1),front=v(0,0,1);
    const seat=new Quaternion().setFromAxisAngle(across,-1.1);
    const ball=v(0,-3.74,7.16).applyQuaternion(seat);
    const arm=armJoint(side),middle=digitIndex(side,2),index=digitIndex(side,3);
    const up=v(0,1),down=new Quaternion();
    let prior,peak=0,trail=false;
    for(let i=-hz/2;i<=hz;i++){
      const t=i*dt,held=t<0;
      if(t>.28)elbow.set(0,-13.65,0).applyAxisAngle(across,Math.PI*Math.min(1,(t-.28)/.45));
      const {normal,fingers}=finish(side,held?seat:down,elbow,wrist,ball,across,1+2*t,held?undefined:t,dt);
      grip(pose,arm,wrist,fingers,normal,held?.22:.47,held?.76:.36,held?{center:ball,radius:6}:undefined);
      const q=pose[arm+2].rotation;
      if(prior)assert.ok(q.angleTo(prior)<=17*dt+1e-6);
      prior=q.clone();
      if(held){
        const web=fingers.clone().multiplyScalar(3.74).addScaledVector(normal,7.16);
        assert.ok(web.distanceTo(ball)<1e-6);
        if(t>-.12)assert.ok(fingers.angleTo(up)<1);
      }else if(t<=.28){
        for(const j of [middle,index]){
          const ray=pose[j+1].at;
          assert.ok(ray.angleTo(up)<1.46);
          if(t>.17&&t<.24)assert.ok(ray.clone().normalize().dot(front)>.84);
        }
        peak=Math.max(peak,fingers.angleTo(up));
        if(pose[middle+3].at.y<pose[middle+2].at.y)trail=true;
      }
    }
    assert.ok(peak>1&&peak<1.3&&trail);
    assert.ok(prior.angleTo(down)<1e-6);
  });
}

test('a spent clock cannot fold a still raised hand back against the forearm',()=>{
  const finish=createPostFinish(),across=v(1),elbow=v(0,-13.65),up=v(0,1);
  const seat=new Quaternion().setFromAxisAngle(across,-1.1);
  finish(1,seat,elbow,v(),v(0,-3.74,7.16).applyQuaternion(seat),across,1,undefined,1/60);
  for(let i=0;i<=30;i++){
    const {fingers}=finish(1,new Quaternion(),elbow,v(),v(),across,1,Math.min(1,i/9),1/60);
    assert.ok(fingers.angleTo(up)<1.4);
  }
});

test('post opening spreads the first free increment without losing the long reach',()=>{
  const {openingReach}=api.exports;
  const angle=d=>Math.acos((14.25**2+13.65**2-d*d)/(2*14.25*13.65))*180/Math.PI;
  // Rounded D5p shoulder-to-wrist lengths, last held through free +2.
  for(const [held,first,second,third] of [[25.81,27.11,27.38,27.51],[25.29,26.98,27.33,27.49]]){
    const a=openingReach(held,first,1/60),b=openingReach(a,second,1/60);
    assert.ok(a>held&&first-a<.45);
    assert.ok(angle(a)-angle(held)<14&&angle(b)-angle(a)<14);
    assert.equal(b,second);
    assert.equal(openingReach(b,third,1/60),third);
    assert.equal(openingReach(third,held,1/60),held);
    for(const hz of [60,120,144]){
      let length=held;
      for(let i=1;i<=hz/10;i++){
        const goal=Math.min(27.55,held+100*i/hz);
        length=openingReach(length,goal,1/hz);
        assert.ok(length<=goal&&goal-length<.451);
      }
      assert.equal(length,27.55);
    }
  }
});

test('post set keeps the ball seated while the central digits clear the forearm fold',()=>{
  // D5p directions in each original wrist frame. Sample gather fractions
  // around the inferred clock, since the receipts omit action age.
  for(const [side,contact,axes] of [
    [1,[0,-.421,.907],[[-.101,.233,.967],[-.512,-.42,.749],[.006,.103,.995]]],
    [-1,[0,-.387,.922],[[-.005,.152,.988],[.498,-.317,.807],[.004,.087,.996]]]
  ]){
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const d=v(...contact).normalize(),ball=d.clone().multiplyScalar(-3.74/d.y);
    for(const span of [33,35,37])for(const [i,offset] of [17,9,1].entries()){
      const fore=v(...axes[i]).normalize(),finish=createPostFinish();
      const {normal,fingers}=finish(side,new Quaternion(),fore.clone().multiplyScalar(-13.65),
        v(),ball,v(1),1-offset/span,undefined,1/60);
      assert.ok(Math.abs(normal.dot(d)-d.z)<1e-6);
      assert.ok(Math.abs(fingers.dot(ball)-3.74)<1e-6);
      grip(pose,armJoint(side),v(),fingers,normal,.22,.76,{center:ball,radius:ball.z-1.16});
      for(const digit of [2,3])assert.ok(pose[digitIndex(side,digit)+1].at.angleTo(fore)<1.18);
    }
  }
});
