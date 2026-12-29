const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createDriver} from './driver';
  export {gameAthlete} from './size';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
`},platform:'node',bundle:true,write:false,format:'cjs'});
const api={};
new Function('module',outputFiles[0].text)(api);
const {createDriver,gameAthlete,A,P,F}=api.exports;

function landing(id,vx,vy){
  const body=gameAthlete(id),driver=createDriver(body);
  const p={id,index:0,team:1,faceX:1,faceY:0,x:0,y:0,z:0,pose:'None',actionPartner:1,
    actionSide:1,stun:0,down:0,hold:0,lay:0,crossAge:0,hand:1,shotCue:0,dribble:0,dribblePhase:0};
  const s={players:[p,{...p,index:1,team:0,x:3,vx:0,vy:0,actionId:A.Idle}],phase:P.Carry,
    owner:1,team:0,human:1,courtLen:28,courtWid:15,rimInset:1.5,ballX:3,ballY:0,ballZ:1,freeze:0};
  const rows=[];
  for(let i=0;i<=52;i++){
    const t=Math.min(i/39,1);
    s.live=i/60;
    Object.assign(p,{x:vx*t*.65,y:vy*t*.65,z:2.8*t*(1-t),vx:t<1?vx:0,vy:t<1?vy:0,
      air:t<1?s.live:0,actionId:t<1?A.Block:A.Idle,actionSerial:t<1?1:2,
      actionPhase:t<1?t:0,actionAge:t<1?s.live:0,actionSpan:.65,actionFlags:t<1?F.Airborne:0});
    const f=driver.sample(s,p);
    rows.push([0,7,14].map(j=>f.pose[j].at.clone().add(f.origin).multiplyScalar(body.unit)));
  }
  return rows;
}

for(const id of ['mina_takahashi','malik'])test(id+' reaches ahead of the hips and absorbs a moving block',()=>{
  const still=landing(id,0,0);
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[.6,.8]]){
    const run=landing(id,x,y);
    const lead=rows=>Math.max(...rows[38].slice(1).map(p=>(p.x-rows[38][0].x)*x+(p.z-rows[38][0].z)*y));
    assert.ok(lead(run)>lead(still)+.04,'reach along '+[x,y]);
    assert.ok(run[42][0].y<still[42][0].y,'yield into contact');
    for(const row of run)for(const pt of row)assert.ok(Number.isFinite(pt.lengthSq()));
  }
});
