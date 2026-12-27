import { type Gallery, shade, sides } from './bowlGallery';

// Glazed suites between the last row and the roof ribs.
export function upperLevel(g:Gallery,near:boolean) {
  const final=g.id==='finals', solstice=g.id==='solstice';
  const rail=final?g.edge:g.color;
  const glass=solstice?0x32205c:0x132d4a;
  const frame=solstice?0x191534:0x11192e;
  const glow=shade(rail,.64);
  function straight(half:number) {
    const w=half*5.4;
    g.box(0,8.668,-.58,w*2,.612,1.16,frame);
    g.box(0,8.906,.053,w*2,.082,.214,glow);
    g.box(0,11.71,-.68,w*2,.477,1.84,frame);
    g.box(0,11.592,.244,w*2,.084,.043,g.edge);
    for(let i=0;i<2*half;i++) {
      const x=(i+.5-half)*5.4;
      const lit=[.57,.82,.32,.23,.68][i%5];
      g.box(x,10.14,-1.17,5.4,2.58,.062,shade(glass,lit*1.82));
      g.box(x,11.25,-.927,4.23,.102,.341,shade(g.bright,lit*.65));
      g.box(x,9.24,-.688,4.89,.323,.416,frame);
      for (let j=-1;j<=1;j++) {
        const u=x+1.426*j;
        g.box(u,9.933,-.728,.033,.974,.049,frame);
        g.box(u,10.242,-.725,.942,.554,.137,frame);
        g.box(u,10.244,-.653,.833,.451,.039,shade(j===0?rail:g.blue,lit*.43));
        g.box(u,10.074,-.628,.8,.038,.024,shade(g.blue,lit));
        g.quad([u-.86,9,-1.12],[u-.518,9,-1.12],[u+.308,11.382,-1.12],[u-.116,11.382,-1.12],g.blue,.09);
        g.box(u-.694,10.293,-.164,.101,2.58,.139,frame,-.016);
      }
      for (const s of sides) {
        g.box(x+s*2.431,10.22,-.309,.56,2.588,1.392,frame);
        g.box(x+s*2.294,10.298,.409,.061,2.29,.05,lit<.5?g.steel:glow);
        g.box(x+s*2.431,11.07,.577,.43,1.45,.211,shade(g.edge,lit),s*(final?0:solstice?.32:.16));
      }
    }
  }
  g.place(0,0,near?22.54:-22.54,near?Math.PI:0);
  straight(4);
  if (near) return;
  for(const end of sides) {
    g.place(end*28.56,0,0,-end*Math.PI/2);
    straight(3);
  }

  // The end mounts and suspension ties line up with the lamp carriers.
  if (!solstice) {
    g.place(.23,0,-10.64);
    for (let x=-14;x<=14;x+=4) {
      g.box(x,8.22,0,.27,.187,.39,g.steel);
      for (const s of sides) {
        g.rod([x,8.214,0],[x+s*.693,11.194,0],.029,g.steel);
        g.rod([x+s*.693,11.194,0],[x+s*.693,15.86,0],.038,frame);
        g.box(x+s*.693,11.183,0,.103,.362,.142,glow);
      }
    }
  }
}
