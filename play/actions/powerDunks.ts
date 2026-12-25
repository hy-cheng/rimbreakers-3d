import type {MatchState,PlayerState} from '../../../../src/sim/types';
import {powerVariant} from './powerVariants';
import type {Key,Phrase,Reach} from './score';
import power from './power';
import windmill from './windmill';

// The carrier in dunkArc uses windmill's original upper/forearm channels.
// Pose the trunk and free arm on those same knots. Keep both pickup and
// landing endpoints, and never retime the socket or change grip identity.
type Accent = readonly [pitch:number, twist:number, roll:number, guide?:Reach, carrier?:Reach];
function accent(base:Phrase, poses:Record<number,Accent>):Phrase {
  return {lead:base.lead,keys:base.keys.map((key):Key=>{
    const [t,,,,arm,guide]=key;
    const pose=poses[t];
    return pose?[t,pose[0],pose[1],pose[2],pose[4]??arm,pose[3]??guide]:key;
  })};
}

// Miami drive. Gather across the torso, wind away from the contest, then
// drive the shoulder through. The free arm brakes the turn on the way down.
const punch=accent(power[42],{
  .06:[10,10,-5],
  .13:[6,12,-3],
  .19:[0,10,1,[.91,[.52,.13,.84],[.18,.61,.77]]],
  .26:[-6,7,5,[1,[.81,.08,.58],[.52,.22,.82]]],
  .34:[-9,3,8,[1,[.92,-.34,.19],[.68,-.68,.27]]],
  .43:[-6,-6,10,[1,[.68,-.59,-.44],[.49,-.87,.04]]],
  .53:[6,-16,8,[1,[.37,-.55,-.75],[.29,-.84,-.46]]],
  .58:[9,-14,6],
  .67:[2,-10,4,[.98,[.8,-.52,-.29],[.6,-.78,.18]],[.96,[.39,.67,.63],[-.1,.91,.4]]],
  .76:[-3,2,1,[.91,[.87,-.42,.25],[.52,-.55,.65]],[.89,[.7,-.06,.71],[.19,.42,.89]]],
  .87:[8,7,-3],
});

// Vertical challenge. Adapt the rise to a symmetric grip. Both elbows
// stay high after impact, then flare to absorb the landing.
const hammer=accent(power[43],{
  .08:[13,5,-3],
  .15:[9,3,-2],
  .20:[2,-1,-1],
  .29:[-7,-3,0],
  .37:[-10,-2,0],
  .49:[-4,0,0],
  .565:[8,1,0],
  .63:[4,1,0,[.99,[.12,.97,.21],[-.17,.91,.38]],[.99,[.12,.97,.21],[-.17,.91,.38]]],
  .71:[-6,1,0,[.97,[.22,.93,.29],[-.18,.86,.47]],[.97,[.22,.93,.29],[-.18,.86,.47]]],
  .8:[-3,-4,2,[.96,[.81,.17,.56],[.32,.52,.79]],[.96,[.78,.29,.55],[.24,.59,.77]]],
  .9:[10,-3,1,[.87,[.73,-.65,.21],[.35,-.58,.74]],[.87,[.75,-.61,.26],[.37,-.51,.78]]],
});

// Orange breakaway. Show the guide above the shoulder before drawing it
// sharply down opposite the throwing elbow. Keep the wrist up past impact.
const cock=accent(windmill[44],{
  .052:[9,5,-3],
  .096:[4,9,-2],
  .138:[-2,12,1,[.98,[.5,.09,.86],[.14,.72,.68]]],
  .182:[-7,16,4,[1,[.61,.41,.68],[.25,.77,.59]]],
  .258:[-11,19,6,[1,[.84,.27,.47],[.61,.36,.7]]],
  .338:[-13,17,8,[1,[.96,-.23,.15],[.79,-.55,.27]]],
  .396:[-10,10,10,[1,[.74,-.57,-.36],[.54,-.84,.07]]],
  .471:[-3,-4,11],
  .532:[7,-14,9],
  .565:[10,-16,6],
  .614:[4,-13,5],
  .685:[-5,-8,3,undefined,[.98,[.27,.87,.41],[-.14,.91,.39]]],
  .748:[-4,0,0,undefined,[.97,[.56,.46,.69],[.09,.83,.55]]],
  .824:[7,6,-3],
});

// High two-hand show, deep hip drop and rear sweep on the long outside arc.
const swing=accent(windmill[45],{
  .096:[6,-10,-3],
  .131:[0,-13,-6],
  .213:[-4,-5,-10],
  .263:[-7,5,-9],
  .300:[-9,13,-6],
  .335:[-8,19,-2],
  .375:[-6,17,4],
  .421:[-4,9,9],
  .471:[0,-4,10],
  .523:[6,-14,8],
  .565:[9,-17,5],
  .661:[-3,-9,2],
  .802:[3,8,-2],
  .887:[10,3,0],
});

// Charlotte F1870-1966. Clear a lane with a long horizontal guide,
// keep the ball wide, then unwind into the baseline.
const shield=accent(power[42],{
  .06:[14,-9,4], .13:[9,-14,6],
  .19:[4,-9,1,[1,[.5,-.2,.84],[.24,.2,.95]]],
  .26:[1,8,-6,[1,[.72,.08,.69],[.55,.09,.83]]],
  .34:[-3,18,-9,[1,[.88,.12,.45],[.78,.18,.61]]],
  .43:[-2,14,-6,[1,[.96,.17,.22],[.92,.18,.35]]],
  .53:[4,-4,4,[1,[.98,.04,-.19],[.97,-.14,.2]]],
  .58:[7,-11,8,[1,[.95,-.11,-.31],[.9,-.42,.12]]],
  .67:[5,-19,8,[1,[.82,-.4,-.41],[.81,-.58,.06]],[1,[.85,.32,.42],[.45,.66,.6]]],
  .76:[10,-12,4,[1,[.62,-.74,.24],[.31,-.41,.86]],[1,[.89,-.4,.21],[.65,-.45,.61]]],
  .87:[14,3,-3],
});

// New York F50-92. Scoop from the far hip up to both palms,
// stretch out behind the grip then fan both elbows on the quick drop.
const fan:Reach=[1,[.97,-.12,.18],[.73,-.53,.43]];
const scoop=accent(power[43],{
  .08:[16,-9,6], .15:[18,-16,9], .20:[11,-18,7],
  .29:[3,-11,5], .37:[-4,6,-3], .49:[-9,10,-5],
  .565:[4,6,-4], .63:[-5,0,1],
  .71:[-10,-8,5,fan,fan],
  .8:[7,-12,6,[1,[.95,-.3,-.07],[.65,-.74,.16]],[1,[.75,-.59,.3],[.29,-.54,.79]]],
  .9:[15,-6,2],
});

// Sacramento F2172-2200. Raise the knee and ball together out of the
// split. Keep the off elbow tucked, then cut down across the chest.
const split=accent(windmill[44],{
  .052:[12,-7,4], .096:[14,-11,6],
  .138:[9,-14,7,[1,[.25,-.69,.68],[-.65,.56,.51]]],
  .182:[5,-12,4,[1,[.28,-.42,.86],[-.71,.55,.44]]],
  .258:[1,-4,0,[1,[.27,-.34,.9],[-.67,.68,.3]]],
  .338:[-4,5,4,[1,[.39,-.65,.65],[-.51,.32,.8]]],
  .396:[-5,9,5,[1,[.33,-.88,.31],[-.35,-.17,.92]]],
  .471:[0,4,5,[1,[.24,-.94,-.25],[-.37,-.62,.68]]],
  .532:[10,-7,5], .565:[13,-10,3],
  .614:[9,-17,0,[1,[.61,-.68,.4],[-.31,.01,.95]]],
  .685:[4,-19,-6,[1,[.53,-.42,.74],[-.66,.19,.72]],[1,[.64,.37,.67],[-.43,.67,.6]]],
  .748:[9,-11,-7,[1,[.5,-.59,.63],[-.62,.07,.78]],[1,[.69,-.23,.68],[-.32,.03,.95]]],
  .824:[15,-2,-4],
});

const phrases={PD1A03:shield,'pd2-f4185':punch,PD1A04:hammer,'pd2-f0000':scoop,
  'pd2-f1943':split,'pd2-f0223':cock,PD1B08:swing};

export function powerFinish(clip:string|undefined,action:number,s?:MatchState,p?:PlayerState):Phrase|undefined {
  const id=powerVariant({dunkClip:clip,dunkRoll:s?.dunkRoll},
    {actionId:action,y:p?.y??0,vx:p?.vx??0,vy:p?.vy??0});
  return id&&phrases[id];
}
