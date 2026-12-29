import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';

export type HomeClub = { color: string; mark: string; name: string };
const scorerDesk = { width: 5.55, height: .71, y: .54, z: -8.64 };
const signs = {
  foundry: scorerDesk, halo: scorerDesk, pavilion: scorerDesk, floodlightpark: scorerDesk,
  retrogym: { width: 4.28, height: .625, y: .53, z: -9.21 },
  gametime: { width: 5.8, height: 1.3, y: .73, z: -10.126 },
  solstice: { width: 5.947, height: .82, y: .55, z: -9.235 },
};
let homeClub: HomeClub | undefined;

export function homeForVenue(venue: string) {
  return Object.hasOwn(signs, venue) ? homeClub : undefined;
}

export function setHomeClub(venue: string, club: HomeClub) {
  const next = Object.hasOwn(signs, venue) ? club : undefined;
  if (homeClub === next) return false;
  homeClub = next;
  return true;
}

// One static texture per home game, released with the scene.
export function mountHomeSign(root: Object3D, club: HomeClub, venue: string) {
  const { width, height, y, z } = signs[venue as keyof typeof signs];
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = Math.round(canvas.width * height / width);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new PlaneGeometry(width, height);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ map, toneMapped: false }));
  mesh.position.set(signs[venue as keyof typeof signs] === scorerDesk ? -6.55 : 0, y, z);
  root.add(mesh);
  const table = canvas.getContext('2d')!;
  table.fillStyle = '#090D16';
  table.fillRect(0,0,768,canvas.height);
  table.scale(1,canvas.height/112);
  table.fillStyle = club.color;
  table.font = 'italic 900 86px Arial';
  table.textAlign = 'center';
  table.fillText(club.name.toUpperCase(),384,87,590);
  for (const x of [16,672]) {
    table.save();
    table.translate(x,16);
    table.scale(2.5,2.5);
    table.fill(new Path2D(club.mark),'evenodd');
    table.restore();
  }
}
