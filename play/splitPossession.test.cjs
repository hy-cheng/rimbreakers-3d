const {test}=require('node:test')
const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const mod={exports:{}}
const out=buildSync({stdin:{resolveDir:__dirname,contents:"export {createDriver} from './driver';export {gameAthlete} from './size'"},bundle:true,format:'cjs',platform:'node',write:false})
new Function('module','require',out.outputFiles[0].text)(mod,require)
const {createDriver,gameAthlete}=mod.exports
function state(t,side,speed){
const p={id:'malik',index:0,team:0,x:t*speed,y:0,z:0,vx:speed,vy:0,faceX:1,faceY:0,pose:'None',actionSide:side,actionPartner:-1,actionSerial:1,actionFlags:1,actionSpan:.55,hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:-side,shotCue:0,dribble:0,dribblePhase:t%.5*2,actionId:5,scoreStyle:0,actionAge:t%.55,actionPhase:t%.55/.55}
let d={...p,id:'jade',index:1,team:1,x:p.x+.71,y:-side*.35,vx:p.vx-.5,actionId:6}
let s={players:[p,d],owner:0,actor:0,team:0,courtLen:28,courtWid:15,rimInset:1.5,possessionId:1,phase:1,ballX:p.x+.24,ballY:-side*.24,ballZ:.65+.48*Math.cos(t*Math.PI*4),live:1+t,freeze:0,human:0}
let o={owner:0,hand:-side,source:-side,stage:0,position:{x:s.ballX,y:s.ballY},z:s.ballZ,velocity:{x:speed,y:0},vz:-1,age:t,phase:t*3,splitActive:false,splitStarted:false,velocityValid:true,splitFloor:false,received:false,settled:false}
return {s,p,o}}
for(const side of [-1,1])test('split seat needs one known possession, including zero, side '+side,()=>{
  function run(before,after,observe=true){
    const driver=createDriver(gameAthlete('malik'))
    for(let i=0;i<=6;i++){
      const {s,p,o}=state(i/60,side,1.7)
      const id=i<6?before:after
      if(id===undefined) delete s.possessionId
      else s.possessionId=id
      o.stage=3
      if(i===6){
        Object.assign(p,{actionId:side>0?22:23,actionAge:0,actionSpan:.6,actionPhase:0,actionSerial:2,scoreStyle:5,pose:side>0?'OB_Between_L':'OB_Between_R'})
        Object.assign(o,{splitActive:true,splitStarted:true,stage:1,age:0,phase:0,hand:0})
      }
      if(observe)p.stroke=o
      const f=driver.sample(s,p)
      if(i===6)return f.ball.toArray()
    }
  }
  assert.notDeepEqual(run(0,0),run(0,0,false))
  assert.deepEqual(run(0,0),run(1,1))
  for(const [a,b] of [[0,1],[undefined,0],[0,undefined],[undefined,undefined],[Infinity,Infinity],[NaN,NaN]])
    assert.deepEqual(run(a,b),run(a,b,false))
})
