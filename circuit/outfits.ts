import type { Gear } from '../toon/wardrobe';
import type { OpponentId } from './lineup';
import { patterns } from './fitting';

const cream='#FFF1D6', red='#A73427', ink='#242331', ice='#D8DAFA', white='#FFFBFF';
const blue='#1E398A', navy='#202D66', orange='#FF7310', coral='#FF6957';
const pink='#FB2487', cyan='#14F3FF', green='#203A2B';

const retro:Gear={
  sock:[cream,cream,cream],cuff:[cream,red],shoe:[red,cream,red,cream],trunksHem:45.25,
  outsole:'#803727',midsole:cream,
};
const relay:Gear={
  sock:[white,white,white],sleeveBase:50.2,sleeveTop:69.35,trunksHem:44.65,
  shoe:[blue,white,orange,white],midsole:white,outsole:'#172C79',
};
const outfits: Record<OpponentId,Gear> = {
  kahuna:{
    sock:[cream,'#245562','#245562'],shoe:['#961D23','#D53328',cream,cream],
    outsole:'#922328',midsole:cream,
  },
  mimic:{
    cuff:[ice,ink],tights:ink,sleeveColor:ink,sleeveTop:68.18,
    sock:[ink,ink,ink],shoe:[ink,'#CDD2EC','#BEABF5',white],
    midsole:'#E2E8FF',outsole:'#2C2840',
  },
  streamer:{
    sock:[white,white,white],cuff:[pink,white],trunksHem:44.51,
    shoe:[ink,white,pink,white],outsole:pink,midsole:white,
  },
  blackout:{
    sock:[ink,ink,ink],tights:'#23232E',sleeveColor:'#21202B',sleeveTop:62.32,trunksHem:40.8,
    tape:'#16151E',cuff:['#272731',cyan],shoe:['#0E151E','#232437',cyan,cyan],
    outsole:cyan,midsole:'#10C8CD',
  },
  'unc-brace':retro,'unc-afro':retro,'unc-towel':retro,
  landlord:{
    trousers:true,tights:green,sleeveBase:51.86,sleeveColor:green,
    sock:[green,green,green],shoe:[green,cream,green,cream],midsole:cream,
    outsole:'#17231C',
  },
  ren:{...relay,sleeveColor:orange},rin:{...relay,sleeveColor:'#00C9ED'},
  specs:{
    sock:[cream,cream,cream],cuff:[blue,navy],sleeveBase:62.82,sleeveColor:coral,trunksHem:34.58,
    shoe:[navy,blue,coral,cream],midsole:cream,outsole:navy,
  },
};

export function outfit(id:OpponentId) {
  const p=patterns[id];
  const sleeve=id==='ren'?'right':id==='rin'?'left':outfits[id].sleeveTop?'both':undefined;
  return {id:p.cut,outfit:outfits[id],sleeve} as const;
}
