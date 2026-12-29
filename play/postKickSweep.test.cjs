const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const mod={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostKick} from './actions/postShot';
  export {bindPoints} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(mod);
const {createPostKick,bindPoints,Quaternion}=mod.exports;

// C25 JadeMade native elevations, 60 Hz from launch through first landing.
// Isolate the additive leg arcs on equal length links, in both directions.
const heights=[
  0.016000254079699516,0.0640004500746727,0.1440005749464035,0.2560006380081177,
  0.3800004720687866,0.49600034952163696,0.6040002107620239,0.7040000557899475,
  0.7960000038146973,0.8799998760223389,0.9559998512268066,1.023999810218811,
  1.083999752998352,1.1359997987747192,1.1799997091293335,1.215999722480774,
  1.2439998388290405,1.2639998197555542,1.275999903678894,1.2799999713897705,
  1.2783674001693726,1.2734695672988892,1.2653063535690308,1.253877878189087,
  1.2391841411590576,1.2212250232696533,1.2000006437301636,1.1755108833312988,
  1.1477558612823486,1.116735577583313,1.0824499130249023,1.0448989868164062,
  1.0040827989578247,0.9600012302398682,0.9126543998718262,0.862042248249054,
  0.8081647753715515,0.7510219812393188,0.6906139254570007,0.6269406080245972,
  0.5600019693374634,0.4897979497909546,0.416328489780426,0.3395938277244568,
  0.2595937252044678,0.17632830142974854,0.0897977352142334,1.6689300537109375e-06,
];
function sample(side,direction){
  const kick=createPostKick();
  const live=bindPoints({hip:5,shoulder:10}).map(at=>({at,rotation:new Quaternion()}));
  const actor={index:0,team:0,x:0,y:0,faceX:direction,faceY:0};
  const state={players:[actor]};
  const j=side<0?5:12;
  return heights.map((z,i)=>{
    actor.z=z;
    const out=kick.fit(live,state,actor,1/60,i?undefined:side,true);
    assert.equal(kick.previous(out),live);
    if(!i||i===heights.length-1)assert.equal(out,live);
    for(const k of [0,1,2,3,4,8,9,10,15,16,17])assert.equal(out[k],live[k]);
    const slope=k=>{
      const link=out[k+1].at.clone().sub(out[k].at);
      assert(Math.abs(link.length()-live[k].at.distanceTo(live[k+1].at))<1e-10);
      return Math.atan2(link.x*direction,-link.y);
    };
    return [slope(j),slope(j+1),direction*(out[j+2].at.x-out[j].at.x)];
  });
}
test('lead knee precedes the shin sweep, mirrored, with the shoe returning before landing',()=>{
  const path=sample(-1,1);
  for(const [side,direction] of [[1,1],[1,-1],[-1,-1]]){
    sample(side,direction).forEach((row,i)=>row.forEach((x,k)=>assert(Math.abs(x-path[i][k])<1e-10)));
  }
  const peak=k=>path.findIndex(row=>row[k]===Math.max(...path.map(r=>r[k])));
  const thigh=peak(0),shin=peak(1),foot=peak(2),apex=heights.indexOf(Math.max(...heights));
  assert(thigh<apex&&apex<shin&&shin-thigh>=8);
  assert(path[thigh][0]-path[thigh][1]>.18,'heel must trail the knee');
  assert(path[shin][1]-path[thigh][1]>.45,'shin must sweep through');
  assert(path[thigh][0]-path[shin][0]>.1,'thigh starts returning as shin opens');
  assert(path[foot][2]-path[thigh][2]>7,'shoe is still advancing');
  assert(path[foot+8][2]<.65*path[foot][2]);
  for(let i=1;i<path.length;i++){
    assert(Math.abs(path[i][2]-path[i-1][2])<3);
    if(i>foot)assert(path[i][2]<=path[i-1][2]);
  }
});
