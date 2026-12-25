import type { Ctx } from '../ink';
import type { Kit } from './styles';

const contours = new Map<string, Path2D>();
export function pen(c: Ctx, s: Kit) {
  const stroke = (w: number, color: string) => {
    if (w <= .015) return;
    c.strokeStyle = color;
    c.lineWidth = w;
  };
  function path(d: string, fill: string, w = 0, color = s.ink) {
    let shape = contours.get(d);
    if (!shape) {
      shape = new Path2D(d);
      contours.set(d, shape);
    }
    if (fill) { c.fillStyle = fill; c.fill(shape); }
    if (w > .015) { stroke(w,color); c.stroke(shape); }
  }
  function oval(x: number,y: number,rx: number,ry: number,fill: string,w = 0,color = s.ink) {
    c.beginPath();
    c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle = fill;
    c.fill();
    if (w > .015) { stroke(w,color); c.stroke(); }
  }
  function line(x: number,y: number,u: number,v: number,color: string,w: number) {
    if (w <= .015) return;
    stroke(w,color);
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
  }
  return { path, oval, line };
}
