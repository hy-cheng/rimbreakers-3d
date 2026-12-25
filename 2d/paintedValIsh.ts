import type { Painter } from './paintedTypes';
import type { Pose } from '../cartoonRig';

const angles = ['left', 'turn_left', 'front', 'turn_right', 'right'];
const sockets = [[5.9, -5.7], [5.75, -5.8], [5.502, -5.902], [5.1, -5.8], [4.65, -5.65]];
const tucked: Record<string, number[]> = {
  profile_left: [.12, -4.62], profile_right: [-.9, -5.75],
  back_turn_left: [.1, -6.1], back_turn_right: [-1.45, -6.1],
};

function braid(c: CanvasRenderingContext2D, a: Pose, image: HTMLImageElement, key: string, index: number) {
  const turn = tucked[key], back = key === 'back';
  const [x, y] = turn ?? (back ? [-5.05, -6.2] : sockets[index]);
  const delta = a.dir * (a.lean * .65 - a.tilt);
  const torsoX = x * Math.cos(delta) + y * Math.sin(delta);
  const torsoY = y * Math.cos(delta) - x * Math.sin(delta);
  const reach = turn ? (a.view === 'back' ? 5.35 : 8.55) - torsoY : 19;
  const target = (a.view === 'back' ? 7.05 : 3.15) * a.twist + 2.35;
  const correction = back ? Math.asin(Math.min(.86, Math.max(0, (target + torsoX) / 11.3))) : 0;
  const whip = Math.min(.55, Math.max(-.55, a.whip)) * (a.dir > 0 ? .72 : -1.35);
  c.save();
  c.translate(x, y);
  c.rotate(turn || back ? delta : delta - Math.max(0, 5.55 - torsoX) / 13.5);
  if (back) c.scale(-1, 1);
  const m = a.curls;
  const swing = m ? m.energy*Math.sin(m.stride-1.1) : 0;
  const lift = m ? .3*m.rise.x + m.energy*(.65 + 1.75*Math.cos(2*m.stride-2.5)) : 0;
  const dy = (reach - Math.min(reach*.2, Math.max(-1,lift))) / 12, step = image.height / 12;
  for (let i = 0; i < 12; i++) {
    const u = (i + .5) / 12;
    let bend: number;
    if (turn) {
      bend = (torsoX + (key.endsWith('left') ? -.45 : 1.8)) / reach
        + .28 * Math.sin(4 * u + a.tick * .22) * u + .38 * a.whip * u * u;
    } else if (back) {
      bend = -(correction * (1 - .68 * u ** 3) + .19 * (1 - u) ** 3 + .035)
        + .10 * Math.sin(a.tick * .32 - u * 4.4) * u - a.dir * a.whip * .4 * u * u;
    } else {
      bend = -(.24 * (1 - u) ** 3 + .04) + .11 * Math.sin(a.tick * .32 - 4.4 * u) * u + whip * u * u * .56;
    }
    // The woven braid is stiff at the tie and flexes through the last links.
    if (m) {
      const flare = .27*m.energy*Math.cos(2*m.stride - 1.4 - u*1.8);
      const drift = (.067*m.curl.x + .34*swing + flare)*u;
      bend += back ? drift : -.8*drift;
    }
    const bleed = i === 0 ? 0 : turn ? .15 : .13;
    c.save();
    c.rotate(bend);
    c.drawImage(image, 0, (i - bleed) * step, image.width, step * (1 + bleed),
      -1.75, -bleed * dy, 3.5, (1 + bleed) * dy);
    c.restore();
    c.translate(-Math.sin(bend) * dy, Math.cos(bend) * dy);
  }
  c.restore();
}

export const paintedValIsh: Painter = (a, prev, kit, ready) => {
  const side = a.dir > 0 ? 'right' : 'left', rear = a.view === 'back';
  const fierce = a.action === 'block' || a.action === 'dunk' || a.mood === 'roar';
  // Undo the rig reflection after rotating so painted left and right stay distinct.
  function orient(c: CanvasRenderingContext2D) {
    c.rotate(a.lean * .35 + a.tilt);
    c.scale(a.dir, 1);
  }

  if (a.illustrated === 'ishani_menon') {
    const facing = rear ? 'back' : a.profile ? side : a.square ? 'front' : 'turn_' + side;
    let key = facing;
    if (rear && a.quarter) key = 'back_turn_' + side;
    else if (rear && prev && prev.facing !== 'back') key = 'back_turn_' + (prev.dir > 0 ? 'right' : 'left');
    else if (!rear && !a.profile && !a.quarter && prev?.facing === 'back') key = 'back_turn_' + side;
    else if (facing === 'front' && ['left', 'right'].includes(prev?.facing)) key = 'turn_' + prev.facing;
    else if (prev?.facing === 'front' && a.profile && !rear) key = 'turn_' + side;
    const idle = a.action === 'idle';
    const mood = fierce ? 'fierce' : a.mood === 'blink' ? (idle ? 'blink_grin' : 'blink')
      : idle ? (ready ? 'charged' : 'grin') : a.mood === 'grin' ? 'grin' : 'focus';
    if (!key.startsWith('back')) key += '_' + mood;
    const tile = kit[key]?.image;
    if (!tile) return;
    return {
      state: { facing, key, tick: a.tick, dir: a.dir },
      head(c) {
        // The front and rear ink ends further from the collar than
        // the profile. Register the jaw against the same collar seam.
        const angle = a.turnLook?.depth;
        const q = angle == null ? undefined : Math.max(0, Math.min(1, (.62 + angle) / .775));
        const seat = q !== undefined && q<1 ? 2.05-q :
          key.startsWith('back') ? 2.05 : key.startsWith('turn_') ? 2.65 :
          key.startsWith('front') ? 2.4 : 1.05;
        c.translate(-Math.sin(a.lean)*seat,Math.cos(a.lean)*seat);
        orient(c);
        const near = kit[side+'_'+mood]?.image, away = kit['back_turn_'+side]?.image;
        if (q !== undefined && q>0 && q<1 && near && away && !a.boardTurn) {
          // The swept fringe reveals the jaw before the eye. Both
          // paintings use the same contours at the crown and nape.
          const sign = side === 'left' ? 1 : -1;
          c.scale(sign,1);
          const face = (image: HTMLImageElement, x:number) => {
            c.save();
            c.scale(sign,1);
            c.drawImage(image, -11.5+x*sign, -18.5, 23, 20);
            c.restore();
          };
          face(near,(1-q)*.72);
          c.save();
          c.beginPath();
          const eye = Math.max(0,(q-.42)/.58);
          const edge = -5.9 + 5*q + 10.5*eye*eye*(3-2*eye);
          c.moveTo(edge-3,-19);
          c.quadraticCurveTo(edge+1.5,-13,edge,-6);
          c.lineTo(edge+2,0);
          c.lineTo(13,0);
          c.lineTo(13,-19);
          c.closePath();
          c.clip();
          face(away,1.6*q);
          c.restore();
          return;
        }
        c.drawImage(tile, -11.5, -18.5, 23, 20);
      },
    };
  }

  if (a.illustrated !== 'val_kovacs') return;
  const index = a.square ? 2 : a.profile ? (a.dir > 0 ? 4 : 0) : (a.dir > 0 ? 3 : 1);
  const mood = fierce ? 'fierce' : a.mood === 'blink' ? (prev?.destination?.endsWith('_grin') ? 'blink_grin' : 'blink')
    : a.mood === 'grin' ? 'grin' : 'focus';
  const destination = rear ? 'back' : angles[index] + '_' + mood;
  // The side tile has its own ear and braid socket. Keep it through blinks
  // so a change of expression cannot turn the head back toward the camera.
  const profile = 'profile_' + side;
  let frame = !rear && a.profile && kit[profile] ? profile : destination;
  if (rear && a.quarter) frame = 'back_turn_' + side;
  else if (prev && prev.rear !== rear && (rear || (!a.profile && !a.quarter))) {
    const turn = rear ? (prev.dir > 0 ? 'right' : 'left') : side;
    if (kit['back_turn_' + turn]) {
      frame = !rear && a.mood === 'focus' && kit['profile_' + turn] ? 'profile_' + turn : 'back_turn_' + turn;
    }
  }
  const tile = kit[frame]?.image, strand = kit.braid?.image;
  if (!tile || !strand) return;
  const behind = tucked[frame] ? frame === 'profile_right' : frame !== 'back' && index >= 3;
  return {
    state: { destination, frame, rear, dir: a.dir, tick: a.tick },
    head(c) {
      orient(c);
      if (behind) braid(c, a, strand, frame, index);
      c.drawImage(tile, -10.5, -19.76, 21, 26);
      if (!behind) braid(c, a, strand, frame, index);
      // Tuck the left profile's braid under the ear.
      if (frame === 'profile_left') {
        c.beginPath();
        c.moveTo(-4, -8);
        c.lineTo(1.25, -8);
        c.bezierCurveTo(1.27, -5.2, 1, -4.5, .32, -3.9);
        c.quadraticCurveTo(.5, -2.4, -.24, -1.65);
        c.lineTo(-3.4, -.55);
        c.closePath();
        c.clip();
        c.drawImage(tile, -10.5, -19.76, 21, 26);
      }
    },
  };
};
