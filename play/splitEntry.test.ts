import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readSplitStroke,type Stroke} from './actions/splitStroke.ts'

const incoming:Stroke={owner:0,source:1,hand:0,stage:1,splitStarted:true,splitActive:true,
  position:{x:1,y:2},velocity:{x:0,y:1},z:.26,vz:-6,age:0,phase:2.9646,
  velocityValid:true,splitFloor:false,received:false,settled:false}

test('ordinary observer has no authority to start the split',()=>{
  const passive={...incoming,splitStarted:false,splitActive:false}
  assert.equal(readSplitStroke(passive,0)?.splitActive,false)
  assert.equal(readSplitStroke({...incoming,splitActive:false},0),undefined)
  assert.equal(readSplitStroke(incoming,1),undefined)
  assert.equal(readSplitStroke({...incoming,velocityValid:false},0),undefined)
  assert.equal(readSplitStroke({...incoming,vz:NaN},0),undefined)
  assert.equal(readSplitStroke(incoming,0)?.phase,incoming.phase)
})
test('sending and receiving hands follow the source in either direction',()=>{
  for(const source of [1,-1]){
    const row={...incoming,source,splitStarted:false}
    for(const [stage,hand] of [[4,source],[5,0],[6,0],[7,-source]] as const){
      assert.equal(readSplitStroke({...row,stage,hand},0)?.hand,hand)
      assert.equal(readSplitStroke({...row,stage,hand:hand===0?source:-hand},0),undefined)
    }
  }
})
