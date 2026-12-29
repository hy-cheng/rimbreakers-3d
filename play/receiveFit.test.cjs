const {test}=require('node:test')
const assert=require('node:assert/strict')
const api={}
new Function('module',require('esbuild').buildSync({nodePaths:require.resolve.paths('three'),stdin:{resolveDir:__dirname,contents:`
 export {catchDepth,closePads,guideRoll} from './actions/receiveFit'
 export {v,armJoint} from '../toon/mesh'
 export {Quaternion} from 'three'`},platform:'node',bundle:true,write:false}).outputFiles[0].text)(api)
const {catchDepth,closePads,guideRoll,v,armJoint,Quaternion}=api.exports
for(const side of [-1,1])test('closed catch clears sphere while free wrist unwinds '+side,()=>{
 const pose=Array.from({length:57},()=>({at:v(11*side,0,0),rotation:new Quaternion()}))
 const base=side<0?19:38,arm=armJoint(-side)
 const center=v(),radius=7
 pose[base+11].at.set(6*side,0,0)
 const fit=catchDepth(pose,side,center,radius)
 assert.ok(Math.abs(fit-1.15)<1e-9)
 pose[base+11].at.addScaledVector(v(side,0,0),fit)
 assert.ok(Math.abs(catchDepth(pose,side,center,radius))<1e-9)
 pose[arm+1].at.set(0,0,0)
 const wrist=pose[arm+2],before=wrist.at.clone()
 const fore=wrist.at.clone().normalize()
 guideRoll(pose,arm,1)
 assert.ok(v(0,-1,0).applyQuaternion(wrist.rotation).angleTo(fore)<1)
 assert.deepEqual(before,wrist.at)
 const pivot=pose[base+8].at.set(9*side,2,0)
 const point=pose[base+11].at.set(9*side,-2,0)
 const span=point.distanceTo(pivot),gap=point.length()-radius
 closePads(pose,side,center,radius,1)
 assert.ok(point.length()-radius<gap && point.length()>radius)
 assert.ok(Math.abs(point.distanceTo(pivot)-span)<1e-9)
 const receiver=pose[armJoint(side)+2],original=receiver.at.clone()
 point.set(6.6*side,-1,0)
 const depth=point.length()
 closePads(pose,side,center,radius,1)
 assert.ok(point.length()>depth)
 assert.deepEqual(receiver.at,original)
 assert.equal(center.length(),0)
})
