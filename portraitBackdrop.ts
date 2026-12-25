import type { Ctx } from './2d/ink';

// Painted once per cached HUD tile. The portrait PNG stays reusable on its own.
export function paintFaceBackdrop(c: Ctx, ready: boolean) {
  c.save();
  const light = c.createRadialGradient(34, 34, 12, 34, 34, 43);
  light.addColorStop(0, ready ? '#fff493' : '#395891');
  light.addColorStop(.57, ready ? '#f3900a' : '#132c59');
  light.addColorStop(1, ready ? '#592008' : '#060e26');
  c.fillStyle = light;
  c.fillRect(0, 0, 69, 64);
  c.translate(34, 32);
  for (let i = 0; i < 11; i++) {
    c.rotate(2 * Math.PI / 11);
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(32, -5);
    if (ready) {
      c.lineTo(30, -1);
      c.lineTo(51, -9);
      c.lineTo(25, 4);
      c.lineTo(27, 0);
    } else {
      c.lineTo(51, -5);
    }
    c.closePath();
    c.fillStyle = ready ? '#fff7be' : '#2962ca88';
    c.fill();
  }
  c.restore();
}
