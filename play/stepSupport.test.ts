import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {splitLift,supportPhase} from './actions/stepSupport.ts'

const support=.117333397
const pose=(span:number,age:number)=>({
  actionSpan:span,actionAge:age,actionPhase:age/span,z:.09
})

test('absent, zero and unusable support retain the authored phase and height path',()=>{
  const p={...pose(2.14,.4),actionPhase:.187}
  assert.equal(supportPhase(p),p.actionPhase)
  assert.equal(splitLift(p),0)
  for(const stepSupportS of [0,-.01,NaN,Infinity,.5]){
    const row={...p,stepSupportS}
    assert.equal(supportPhase(row),p.actionPhase)
    assert.equal(splitLift(row),0)
  }
})

test('Web10 support delays only the first hop and rejoins before the shooting jump',()=>{
  for(const span of [2.14,2.25]){
    const land=span*(span>2.18?.278:.256),rise=span*(span>2.18?.429:.411)
    for(const hz of [60,120,144])for(const max of [.06,support,.1257]){
      let prior=0
      for(let i=0;i<=2*hz;i++){
        const age=i/hz,delay=Math.min(max,Math.max(0,age-.216))
        const p={...pose(span,age),stepSupportS:delay}
        const t=supportPhase(p)
        assert.equal(t,supportPhase(p))
        assert(t>=prior-1e-12&&t<=p.actionPhase+1e-12)
        prior=t
        if(age<=land+delay)assert(Math.abs(t*span-(age-delay))<1e-12)
        if(age>=rise)assert.equal(t,p.actionPhase)
      }
      const sample=(age:number)=>({...pose(span,age),stepSupportS:max})
      assert.equal(splitLift({...sample(.216+max),z:0}),0)
      assert.equal(splitLift(sample(.25+max)),.09)
      assert.equal(splitLift(sample(land+max+1e-8)),0)
      assert.equal(splitLift(sample(rise+.02)),0)
    }
  }
})
