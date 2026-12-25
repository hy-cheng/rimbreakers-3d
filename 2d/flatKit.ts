import type { Pose } from '../cartoonRig';
import { usePaint } from './paintSettings';

// Trial art is opt-in outside the local studio. The same athletes keep their
// usual joint locations, hair simulation, team colours and fallback tiles.
const location = globalThis.location;
const choice = new URLSearchParams(location?.search).get('art');
const enabled = usePaint && choice === 'flat';
const folders: Record<string, string> = {
  freya: 'freya_lindqvist', amara: 'amara_okafor', camille: 'camille_laurent',
};
const heads = new Map<string, HTMLImageElement>();

export function flatKit(id?: string) {
  return !!id && heads.has(id);
}

export function flatFolder(folder: string) {
  return enabled && !!folders[folder];
}

// Publish both halves together. A missing portrait keeps the original kit.
export async function loadFlatGaze(folder: string) {
  const image = new Image();
  image.src = new URL('sprites/' + folder + '/gaze.webp', document.baseURI).href;
  await image.decode();
  if (image.width !== 960 || image.height !== 208) throw Error('Gaze atlas size');
  heads.set(folders[folder], image);
}

// Roll the trailing hair over the cheek between the profile and the
// rear three-quarter. Both paintings stay on the same neck socket.
export function turnFringe(c: CanvasRenderingContext2D, head: Pose, side: () => void, rear: () => void) {
  const turn = head.paintTurn;
  if (!turn || head.boardTurn ||
      (Math.abs(turn.headCell) !== 2 && Math.abs(turn.headCell) !== 3)) return false;
  const u = (-Math.sin(turn.head) - .06) / .58;
  if (u <= 0 || u >= 1) return false;
  const edge = -8.3 + 16.6 * u;
  c.save();
  c.beginPath();
  c.moveTo(edge+1.3, -22);
  c.quadraticCurveTo(edge+1,-14,edge-.35,-8);
  c.bezierCurveTo(edge-1.5,-5,edge+.3,-2,edge-.2,7);
  c.lineTo(15,7); c.lineTo(15,-22); c.closePath(); c.clip();
  side();
  c.restore();
  c.save();
  c.beginPath();
  c.moveTo(edge+1.8,-22);
  c.quadraticCurveTo(edge+1.5,-14,edge+.15,-8);
  c.bezierCurveTo(edge-1,-5,edge+.8,-2,edge+.3,7);
  c.lineTo(-15,7); c.lineTo(-15,-22); c.closePath(); c.clip();
  rear();
  c.restore();
  return true;
}

export function flatGaze(id: string, head: Pose) {
  const image = heads.get(id);
  if (!image) return;
  const rear = head.view === 'back';
  const cell = head.quarter ? (rear ? 3 : 1) : rear ? 4 : head.profile || head.view === 'side' ? 2 : 0;
  const tilt = .35 * head.lean + head.tilt;
  return (c: CanvasRenderingContext2D) => {
    c.save();
    c.rotate(tilt);
    const at = (i: number) => c.drawImage(image, i * 192, 0, 192, 208, -12, -20, 24, 26);
    if (!turnFringe(c, head, () => at(2), () => at(3))) at(cell);
    c.restore();
  };
}

// Wrap the free hair around the nape. Retain the displaced lengths from the
// existing spring chain and leave the lower eleven bands completely free.
export function clipLengths(
  c: CanvasRenderingContext2D,
  x: readonly number[],
  y: number,
  h: number,
  w: number,
) {
  c.beginPath();
  c.moveTo(x[0] - .08*w, y);
  c.bezierCurveTo(x[1] - .31*w, y+h, x[3] - .39*w, y+3*h, x[5] - .42*w, y+5*h);
  // Leave all lower bands open across the full local rig surface.
  c.lineTo(-80, y+5*h);
  c.lineTo(-80, y+16*h+1);
  c.lineTo(80, y+16*h+1);
  c.lineTo(80, y+5*h);
  c.lineTo(x[5] + .42*w, y+5*h);
  c.bezierCurveTo(x[3] + .39*w, y+3*h, x[1] + .31*w, y+h, x[0] + .08*w, y);
  c.closePath();
  c.clip();
}
