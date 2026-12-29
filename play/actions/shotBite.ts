import type { Phrase, Reach } from './score';
import type { Side } from '../../toon/roster';
import {splitShotName} from './splitShot';

// Reach before the wrong plant at .42 s. Contest with the opposite hand.
const swipe:Reach=[1,[.54,-.39,.75],[.19,-.45,.87]];
const bar:Reach=[1,[.92,-.26,.31],[.48,.08,.87]];
const turn:Reach=[1,[.43,-.58,.70],[.08,.47,.88]];
const balance:Reach=[.95,[.85,-.28,-.44],[.79,.21,.55]];
const recover:Reach=[.98,[.56,.48,.68],[.08,.94,.32]];
const low:Reach=[.9,[.68,-.70,.20],[.14,-.19,.97]];

function sell(side:Side,lean:number,twist:number,roll:number,reach:Reach,trail:Reach,peak:number){
  const phrase:Phrase={keys:[
    [0,0,0,0],
    [.12,lean*.42,twist*.55,roll*.3,turn,low],
    [peak,lean,twist,roll,reach,trail],
    [.51,lean*.76,twist*.74,roll*1.18,reach,balance],
    [.69,4,-8,2,low,turn],
    [.84,-3,-16,5,balance,recover],
    [1,0,0,0]
  ]};
  return {side,phrase};
}

const bites=new Map([
  [splitShotName,sell(-1,17,26,-13,swipe,bar,.36)],
  ['Spin Out',sell(-1,9,28,-9,bar,turn,.38)],
  ['Shammgod',sell(-1,20,19,-14,swipe,balance,.29)],
  ['Disappear',sell(-1,5,31,-6,turn,bar,.36)],
  ['False Start',sell(-1,-11,13,-7,bar,bar,.41)],
  ['Wrong Way',sell(1,14,23,-15,swipe,bar,.34)]
]);
export const shotBite=(name:string)=>bites.get(name);
