import type { Gallery } from './bowlGallery';

const steel = 0x6484a8, dark = 0x0e182a, black = 0x070e1b;

export function gametimeBoards(g:Gallery,home:boolean) {
  g.place(0,0,-10.8);
  g.box(0,.73,.478,5.98,1.46,.344,dark);
  g.box(0,1.43,.48,5.98,.062,.365,steel);
  if (!home) {
    g.ribbon(0,.73,.66,5.87,1.26);
    g.box(0,.742,.674,3.89,.98,.069,black);
    g.lettering(0,.737,.716,3.69,.897,'GAMETIME','#e7f9ff','#08152c');
  }
}
