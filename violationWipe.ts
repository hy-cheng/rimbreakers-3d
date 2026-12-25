import { monogram } from './brand';
import { ease } from './2d/easing';
import { gold, paper } from './2d/ink';

// Cover the dead-ball return, then reveal the inbounder before the pass.
export function violationWipe(c: CanvasRenderingContext2D, w:number, h:number, age:number) {
  if (age < 0 || age >= .84) return;
  const span = w + .24*h;
  const enter = ease(age/.13), exit = ease((age-.60)/.24);
  const edge = span*(enter + exit - 1);
  c.save();
  c.translate(w/2,h/2);
  c.save();
  c.transform(1,0,-.22,1,edge,0);
  c.fillStyle = gold;
  c.fillRect(-span*.5,-h/2,span,h);
  c.fillStyle = '#090D16';
  c.fillRect(-span*.48,-h/2,span*.96,h);
  c.fillStyle = '#242D43';
  for (const sign of [-1,1]) {
    c.save();
    c.scale(sign,1);
    for (let i=0;i<5;i++) {
      const x = span*(.21 + .055*i - .035*age);
      c.fillRect(x,-h/2,span*(.008 + i*.009),h);
    }
    c.restore();
  }
  c.restore();
  const size = Math.min(w*.166,h*.158);
  c.globalAlpha *= ease((age-.065)/.09)*(1-ease((age-.59)/.10));
  c.translate(size*(.6*(1-enter)-exit),h*.025);
  c.rotate(-.055);
  if (monogram.naturalWidth) {
    const width = size*.97;
    const height = width*monogram.naturalHeight/monogram.naturalWidth;
    c.drawImage(monogram,-width/2,-size*.28-height,width,height);
  }
  c.font = size+'px Bangers, Impact, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = size*.09;
  c.strokeStyle = '#090D16';
  c.strokeText('SHOT CLOCK',0,size*.38,w*.84);
  c.fillStyle = paper;
  c.fillText('SHOT CLOCK',0,size*.38,w*.84);
  c.fillStyle = gold;
  c.fillRect(-size*1.23,size*.91,size*2.46,size*.058);
  c.restore();
}
