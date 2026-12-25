import {
  BackSide, CanvasTexture, CylinderGeometry, Mesh, MeshBasicMaterial, SRGBColorSpace,
  type Object3D, type Texture,
} from 'three';
import type { Artwork } from './arenaFans';
import { Facades } from './facades';

// A world-space horizon well beyond the glass. At a corner the paintings
// blend over twelve degrees so the skyline stays continuous through a turn.
function horizon(root: Object3D, art: Artwork) {
  const width = 1024, feather = 70, h = 400;
  const canvas = document.createElement('canvas');
  canvas.width = width * 4;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const blend = document.createElement('canvas');
  blend.width = width + 2 * feather;
  blend.height = h;
  const b = blend.getContext('2d')!;
  const paint = (image: Texture, at: number, reverse = false) => {
    if (!image.image) return;
    b.clearRect(0, 0, blend.width, h);
    b.save();
    if (reverse) { b.translate(blend.width, 0); b.scale(-1, 1); }
    b.drawImage(image.image as CanvasImageSource, 0, 0, blend.width, h);
    b.restore();
    const mask = b.createLinearGradient(0, 0, feather * 2, 0);
    mask.addColorStop(0,'rgba(0,0,0,0)');
    mask.addColorStop(1,'#000');
    b.globalCompositeOperation = 'destination-in';
    b.fillStyle = mask;
    b.fillRect(0,0,blend.width,h);
    b.globalCompositeOperation = 'source-over';
    c.drawImage(blend, at * width - blend.width / 2, 0);
  };
  paint(art.get('park-west')!, 0);
  paint(art.get('east-river')!, 1);
  paint(art.get('uptown')!, 2);
  paint(art.get('park-west')!, 3, true);
  paint(art.get('park-west')!, 4);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const shell = new CylinderGeometry(94,94,146,160,1,true);
  const uv = shell.getAttribute('uv'), p = shell.getAttribute('position');
  for (let i=0; i<p.count; ++i) {
    const north = Math.max(0, -p.getZ(i)/94);
    uv.setY(i, (p.getY(i) + 43 + 9 * north) / 42);
  }
  const sky = new MeshBasicMaterial({ map, toneMapped: false, side: BackSide });
  const mesh = new Mesh(shell, sky);
  mesh.name = 'Manhattan · river, downtown and reservoir';
  root.add(mesh);
}

// Shared elevations with four different spandrels, glass and sun angles.
function elevations() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  let seed = 10422;
  const roll = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < 4; ++i) {
    const x = i * 256;
    const glass = c.createLinearGradient(x,0,x+240,470);
    glass.addColorStop(0,['#ace1ff','#649ac2','#eef0e3','#c4dcf7'][i]);
    glass.addColorStop(.41,['#5d91bc','#366799','#8dabc5','#6a9cbd'][i]);
    glass.addColorStop(1,['#2f5379','#2c4e72','#42749f','#426895'][i]);
    c.fillStyle = glass;
    c.fillRect(x,0,256,1024);
    const bays = [7,10,8,5][i], floors = [26,32,30,24][i];
    const width = 256 / bays, height = 1024 / floors;
    for (let j = 0; j < floors; ++j) {
      const y = j * height;
      for (let n = 0; n < bays; ++n) {
        const light = roll();
        c.fillStyle = light > .96 ? '#ffe6b9b0' : light < .33 ? '#162f584a' : '#d0effa12';
        c.fillRect(x+n*width, y, width, height);
        c.fillStyle = i === 2 ? '#ecf0ed' : '#d8eaff9c';
        c.fillRect(x+n*width,y,i === 2 ? 6 : 2,height);
        c.fillStyle = '#223b65a1';
        c.fillRect(x+(n+1)*width-2,y,2,height);
      }
      c.fillStyle = ['#6892ae','#34587a','#deebf4','#dee3e7'][i];
      c.fillRect(x,y,256,i === 3 ? 10 : 5);
      c.fillStyle = '#1c3a638a';
      c.fillRect(x, y + (i === 3 ? 10 : 5), 256, 3);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

export function penthouseCity(root: Object3D, art: Artwork) {
  horizon(root, art);
  const glass = new Facades(), roofs = new Facades();
  function tower(x: number, z: number, w: number, d: number, top: number, style: number) {
    const a = x - w/2, b = x + w/2, f = z - d/2, g = z + d/2;
    const bottom = top - 4*w;
    const r: [number,number,number,number] = [(style+.006)/4,0,(style+.994)/4,1];
    glass.quad([a,bottom,g],[b,bottom,g],[b,top,g],[a,top,g],0xf6fcff,.94,r);
    glass.quad([b,bottom,f],[a,bottom,f],[a,top,f],[b,top,f],0xc7e4ff,.74,r);
    glass.quad([a,bottom,f],[a,bottom,g],[a,top,g],[a,top,f],0xa7c4e5,.7,r);
    glass.quad([b,bottom,g],[b,bottom,f],[b,top,f],[b,top,g],0xfff2d9,1.1,r);
    roofs.block(x,top,z,w+.04,.18,d+.04,0x9fb3bf);
    roofs.block(x,top+.1,z,w-.22,.03,d-.22,0x51677f);
    roofs.block(x,top+.13,z,w-.38,.04,d-.38,0x7f97a9);
    // Different roof profiles make the depth readable through the glass.
    // All the details share the existing solid skyline draw.
    if (style === 2) {
      for (let i=0; i<3; ++i) {
        const step=.81-i*.22;
        roofs.block(x,top+.44+i*.71,z,w*step,.71,d*step,0xb6c9cc);
        roofs.block(x,top+.73+i*.71,z,w*step+.06,.105,d*step+.06,0x617d98);
      }
      roofs.block(x,top+2.43,z,w*.14,.56,d*.14,0x85a6b4);
      roofs.block(x,top+3.24,z,.055,1.41,.055,0x456176);
    } else if (style === 1) {
      roofs.block(x,top+.61,z,w*.62,1.03,d*.54,0x3f5e78);
      for (let i=0; i<4; ++i) {
        roofs.block(x,top+.31+i*.25,z,w*.63,.067,d*.55,0x729eb4);
      }
      roofs.block(x-w*.18,top+1.46,z,w*.19,.65,d*.41,0x6a8da3);
      roofs.block(x+w*.17,top+1.98,z,.049,1.87,.049,0x395775);
    } else if (style === 3) {
      // Planted terrace and a shaded pavilion, seen from above.
      roofs.block(x,top+.16,z,w*.86,.05,d*.85,0x9ca79b);
      roofs.block(x-w*.21,top+.52,z,w*.34,.69,d*.56,0x536c78);
      roofs.block(x-w*.21,top+.91,z,w*.41,.085,d*.66,0xc3c9c5);
      for (let i=-2; i<=2; ++i) {
        roofs.block(x+w*.28,top+.31,z+i*d*.145,w*.135,.255,d*.141,0x466e68);
        roofs.block(x+w*.29,top+.41,z+i*d*.145,w*.114,.18+(i+2)%2*.21,d*.132,0x6d9172);
      }
    } else {
      roofs.block(x,top+.45,z-d*.19,w*.7,.68,d*.34,0x73899e);
      roofs.block(x,top+.86,z-d*.19,w*.73,.14,d*.37,0xc2d1dc);
      for (let i=-1; i<=1; ++i) {
        roofs.block(x+i*w*.22,top+.24,z+d*.205,w*.18,.24,d*.31,0xa9bfcb);
        roofs.block(x+i*w*.22,top+.38,z+d*.205,w*.135,.03,d*.236,0x405d7a);
      }
    }
  }

  // Frame the downtown landmark, the river crossing and the lake with
  // separate near and intermediate blocks, all below the gallery floor.
  tower(-16,-31,4.9,5.7,-3.8,1);
  tower(-7,-27,4.4,4.3,-6.2,3);
  tower(8,-35,5.6,4.3,-6.8,0);
  tower(19,-26,3.9,4.5,-4.3,2);
  tower(-29,-56,8.2,7.7,-11.9,0);
  tower(-23,-45,4.5,5.6,-9.3,2);
  tower(1,-55,6.6,5.1,-15.7,1);
  tower(18,-52,5.4,5.4,-10.6,3);
  tower(30,-47,6.1,6.9,-13,0);
  tower(29,-11,4.6,4.6,-2.9,1);
  tower(34,-3,4.6,4.6,-9.8,2);
  tower(39,11,5.8,6.8,-5.6,3);
  tower(51,-19,5,5.3,-8.6,0);
  tower(62,-8,6.4,6.4,-15,1);
  tower(56,6,5.5,5.7,-16.2,2);
  tower(31,22,4.8,4.8,-2.4,0);
  tower(14,32,4.1,4.1,-5.8,0);
  tower(-11,35,5.8,5.3,-4.6,3);
  tower(-26,28,4.6,4.6,-.7,1);
  tower(-39,14,6.2,6.2,-4,0);
  tower(-34,-16,4.9,6,-3.1,2);
  glass.mount(root,'Manhattan · glass and limestone',elevations());
  roofs.mount(root,'Manhattan · setbacks and rooftops');
}
