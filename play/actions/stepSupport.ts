// The two StepBack profiles use the same push and different landing keys.
// Only the planted interval between the jumps can repay grounded support.
type StepClock = {
  actionAge:number; actionPhase:number; actionSpan:number; stepSupportS?:number
}

export function supportPhase(p:StepClock){
  const {actionAge:age,actionPhase:t,actionSpan:span,stepSupportS:delay}=p
  if(!delay||!Number.isFinite(delay)||delay<0||!(span>1)||!Number.isFinite(span)||
     !Number.isFinite(age)||age<0)return t
  const long=span>2.18
  const land=(long?.278:.256)*span,rise=(long?.429:.411)*span
  if(age>=rise||delay>=rise-land)return t
  const hop=Math.max(0,age-delay)
  if(hop<=land)return hop/span
  const x=(hop-land)/(rise-land-delay)
  return t-delay/span*(1-x*x*(3-2*x))
}

// The fitted split still owns the limb solve on a very early first lift.
// Use the measured height only during this hop. Never add a second jump.
export function splitLift(p:StepClock & {z:number}):number{
  const {actionAge:age,actionSpan:span,stepSupportS:delay,z}=p
  if(!delay||!Number.isFinite(delay)||delay<=0||!Number.isFinite(z)||z<=0||
     !Number.isFinite(age)||!Number.isFinite(span)||span<=1)return 0
  const land=(span>2.18?.278:.256)*span
  return age>=delay&&age-delay<land&&delay<((span>2.18?.429:.411)*span-land)?z:0
}
