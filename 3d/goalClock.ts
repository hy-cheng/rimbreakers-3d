import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';
import type { MatchState } from '../../sim/types';

// Both baskets share one LED face. Attach it to the imported goal so the
// near end can clear the inbound camera with its entire support assembly.
export function mountGoalClocks(root: Object3D) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 152;
  const c = canvas.getContext('2d')!;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const material = new MeshBasicMaterial({ map, toneMapped: false });
  const geometry = new PlaneGeometry(.665, .63);
  for (const goal of root.children) {
    if (!goal.name.startsWith('Goal_placed')) continue;
    const display = new Mesh(geometry, material);
    display.rotation.y = -Math.PI / 2;
    display.position.set(.354, 4.5, 0);
    display.name = 'GameClock';
    goal.add(display);
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let lastTime = -1, lastShot = -1;
  return (state: MatchState) => {
    const time = Math.ceil(Math.max(0, state.time));
    const shot = Math.ceil(Math.max(0, state.clock));
    if (time === lastTime && lastShot === shot) return;
    const label = Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
    lastTime = time;
    lastShot = shot;
    c.fillStyle = '#171826';
    c.fillRect(0, 0, 160, 152);
    c.fillStyle = '#060710';
    c.fillRect(5, 5, 150, 142);
    c.font = 'bold 55px Tomorrow, sans-serif';
    c.fillStyle = '#FFE293';
    c.fillText(label, 80, 35, 144);
    c.font = 'bold 93px Tomorrow, sans-serif';
    c.shadowBlur = 9;
    c.shadowColor = '#FF2D00';
    c.fillStyle = shot > 4 ? '#FF6746' : '#FFDF80';
    c.fillText(String(shot), 80, 107, 137);
    c.shadowBlur = 0;
    map.needsUpdate = true;
  };
}
