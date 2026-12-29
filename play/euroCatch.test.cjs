const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const source=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {euroCatchTravel} from './actions/euroCatch';
  export {Vector3} from 'three';
`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',source.outputFiles[0].text)(mod);
const {Vector3,euroCatchTravel}=mod.exports;

test('level, descending and distant targets keep the ordinary travel budget',()=>{
  const previous=new Vector3(2,3,4);
  for(const dy of [-1,0,30]){
    const target=previous.clone().add(new Vector3(1,dy,-1));
    assert.equal(euroCatchTravel(target,previous,6,5),5);
  }
});

for(const side of [-1,1])test('seated rising return brakes continuously on side '+side,()=>{
  for(const hz of [60,120,144]){
    const radius=6,step=360/hz,band=2.5*radius;
    const target=new Vector3(0,50,0),axis=new Vector3(.6*side,.8,0);
    const position=target.clone().addScaledVector(axis,-band);
    let speed=360;
    for(let i=1;i<=hz/6;i++){
      const gap=position.distanceTo(target);
      const travel=Math.min(gap,euroCatchTravel(target,position,radius,step));
      assert.ok(travel>=0&&travel<=gap&&travel<=step+1e-12);
      position.addScaledVector(axis,travel);
      if(i<=hz/24){
        // Half of the stopping time, independent of sampling frequency.
        const remaining=band*(1-360*i/(2*band*hz))**2;
        assert.ok(Math.abs(position.distanceTo(target)-remaining)<1e-9);
        assert.ok(travel*hz<speed);
      }
      speed=travel*hz;
    }
    assert.ok(position.distanceTo(target)<1e-9);
  }
});
