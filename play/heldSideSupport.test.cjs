const test=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createHeldPush} from './actions/heldPush';
    export {v} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {Quaternion} from 'three';
    export {EWebAction as A} from '../../sim/types';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('60 Hz lateral skip keeps the receiving tread and opens one knee through lift',async()=>{
  const {createHeldPush,v,soleHeight,Quaternion,A}=await rig;
  for(const unit of [.01845,.02473])for(const sign of [-1,1]){
    const apply=createHeldPush(unit);
    const lead=sign===1?5:12;
    const bends=[];
    for(let i=0;i<=35;i++){
      const z=i>=22?.08+.14*(i-22):([.005,.018,.033,.042,.033,.018,.005][i-3]??0);
      const origin=v(sign*Math.max(0,i-10)*1.5,z/unit,0);
      const pose=Array.from({length:19},()=>({at:v(),rotation:new Quaternion()}));
      const p={actionId:A.Fadeaway,actionSerial:1,shotCue:1,actionAge:i/60,actionSpan:1.1,z};
      pose[0].at.y=49;
      for(const j of [5,12]){
        const x=j===5?5:-5;
        pose[j].at.set(x,49,0);
        pose[j+1].at.set(x,27,12);
        pose[j+2].at.set(x*2,soleHeight(0),0);
        pose[j+3].at.set(x,71,0);
        pose[j+4].at.set(x,60,8);
        pose[j+5].at.set(x,69,17);
      }
      const before=JSON.stringify(pose);
      apply(p,pose,origin,1/60,true);
      if(i<=10||i>=33)assert.equal(JSON.stringify(pose),before);
      const ankle=pose[lead+2],other=pose[19-lead];
      const gap=shoe=>shoe.at.y+origin.y-soleHeight(2*Math.atan2(shoe.rotation.x,shoe.rotation.w));
      if(i>=13&&i<22){
        assert.ok(Math.abs(ankle.at.x+origin.x-10*sign)<1e-6);
        assert.ok(Math.abs(gap(ankle))<1e-6);
        if(i>=17)assert.ok(gap(other)>0);
      }
      if(i>=22)assert.ok(gap(ankle)>0&&gap(other)>0);
      const a=pose[lead+1].at.clone().sub(pose[lead].at);
      const b=ankle.at.clone().sub(pose[lead+1].at);
      bends.push(a.angleTo(b)*180/Math.PI);
    }
    assert.ok(bends[17]-bends[22]>15);
    assert.ok(bends[30]>bends[22]);
  }
});
