const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({absWorkingDir:__dirname,entryPoints:['dribbleHeight.ts'],
  bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {dribbleHeight}=mod.exports;
const radius=.121*1.10*1.12;

test('first contact, seek and long frames retain the original depth',()=>{
  for(let mm=110;mm<=500;mm++){
    const y=mm/1000,t=Math.min(1,Math.max(0,(.44-y)/.24));
    const expected=Math.max(radius,y-.065*(t**2*(3-2*t)));
    for(const dt of [-1,0,NaN,1/120,1/144,Infinity])assert.equal(dribbleHeight(y,radius,dt,false),expected);
    for(const dt of [-Infinity,-1,0,NaN,Infinity,1/60-.0001,1/60,Math.fround(4+1/60)-4,1/30,.2])
      assert.equal(dribbleHeight(y,radius,dt,true),expected);
  }
});

test('split steps spend only their share of the low bounce',()=>{
  for(const hz of [60,90,120,144]){
    const y=.2;
    assert.ok(Math.abs(dribbleHeight(y,.1,1/hz,true)-(y-.065*60/hz))<1e-12);
    assert.equal(dribbleHeight(radius,radius,1/hz,true),radius);
    assert.equal(dribbleHeight(.6,radius,1/hz,true),.6);
  }
});

test('velocity-limited return clears the floor across rate changes',()=>{
  for(const rates of [[30],[60],[90],[120],[144],[120,60,144,30,90]]){
    let y=radius,time=0;
    for(let n=0;time<.14;n++){
      const dt=1/rates[n%rates.length];
      const next=dribbleHeight(y+6.5*dt,radius,dt,true);
      assert.ok(next>y && next-y<=6.5*dt+1e-12);
      y=next;
      time+=dt;
    }
    assert.ok(y>.65);
  }
});
