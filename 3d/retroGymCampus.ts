import {
  BackSide, CanvasTexture, CylinderGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  type Object3D, SRGBColorSpace, type Texture,
} from 'three';
import { Paint } from './platformMesh';
import { pi, sides, type Stage } from './venueStage';
import type { SchoolPrint } from './retroGymPrint';

// The export batches two solid end walls with the oak bleachers, the
// apron and the banners. Remove only triangles wholly in either end cap.
// The new open window grid supplies the sun pattern on the court.
export function openGym(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const name = node.material.name, group = node.parent?.name;
    if (name === 'Paint_Coral') node.material.roughness = .82;
    if (group === 'BroadcastCutawayRetroGym') {
      node.castShadow = false;
      if (name==='SA_Ceiling') node.material.emissive.setHex(0x372732);
      // The fixed 00:00 display would disagree with the live clock.
      if (name==='SA_Ink' || name==='SA_Amber') node.visible = false;
    }
    if (group !== 'RetroGym') return;
    if (name === 'Plaster' || name === 'Wine' || name === 'Mustard') node.castShadow = false;
    if (name === 'SA_Chrome' || name === 'SA_Ink' || name === 'SA_Lamp') {
      node.visible = false;
      return;
    }
    const g = node.geometry, index = g.index;
    if (!index || !['Plaster','Wine','Mustard','Wood','Cedar'].includes(name)) return;
    const p = g.getAttribute('position');
    // The end wall cuts away as the orbit crosses it. Continue the cedar
    // apron under the side rooms so the wide lens still sees finished
    // boards. Their grain and seams use world coordinates.
    if (name === 'Cedar') {
      for (let i=0;i<p.count;i++) {
        const x=p.getX(i);
        if (Math.abs(x)>17.99 && p.getY(i)<0) p.setX(i,Math.sign(x)*24.5);
      }
      p.needsUpdate=true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
    const kept: number[] = [];
    for (let i=0;i<index.count;i+=3) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      const x=p.getX(a), y=p.getX(b), z=p.getX(c);
      if (Math.min(x,y,z)>17 || Math.max(x,y,z)<-17) continue;
      kept.push(a,b,c);
    }
    g.setIndex(kept);
  });
}

export function campusSky(root: Object3D, panorama?: Texture) {
  const band = new CylinderGeometry(104,104,108,64,1,true);
  const uv = band.getAttribute('uv');
  for(let i=0;i<uv.count;i++) {
    const u=uv.getX(i);
    uv.setXY(i,Math.abs(2*u-1),uv.getY(i));
  }
  const material = new MeshBasicMaterial({ map: panorama ?? null, color: panorama ? 0xffffff : 0xffdfc3,
    toneMapped: false, side: BackSide });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      diffuseColor.rgb = diffuseColor.rgb * vec3(.72,.48,.41) + vec3(.47,.29,.19);
    `);
  };
  const sky = new Mesh(band,material);
  sky.name = 'Retro Gym / distant city above campus';
  sky.position.y = 4;
  root.add(sky);
}

// Seven layered foliage tones. The stepped edges catch light on the
// crown. Small transparent gaps leave the windows visible behind it.
export function mapleLeaves(rand: () => number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  for(let i=0;i<68;i++) {
    const a=rand()*pi*2, d=rand()**.55, x=128+Math.cos(a)*d*94, y=138+Math.sin(a)*d*82-i*.27;
    const color = Math.floor(rand()*2.8 + (255-y)*.015);
    for(let j=0;j<67;j++) {
      const u=rand()*pi*2,r=rand()**.65*26, v=Math.sin(u)*r;
      const level = Math.max(0,Math.min(6,color+(v < -9 ? 1 : v>11 ? -1 : 0)));
      c.fillStyle=['#394441','#526044','#84743d','#b4773b','#d89045','#ffb665','#ffe2aa'][level];
      c.beginPath(); c.ellipse(x+Math.cos(u)*r,y+v,rand()*4+3,rand()*3+2,u,0,pi*2);
      c.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function campus(s: Stage, print: SchoolPrint, side: number, leaves: Texture) {
  const { add, random } = s;
  s.wall(side*17.5,0,-side*pi/2);
  const branches = new Paint(), crowns = new Paint();
  add(0,-.38,-16,75,.5,32,0x726842,.23);
  add(0,-.134,-8,73,.046,3.5,0xc19778,.32);
  for(let j=-4;j<=4;j++) {
    const x=5.75*j+random()*2, z=-7-random()*6, h=5.4+random()*2.2;
    const p=s.point(x,0,z);
    branches.post(p.x,p.z,-.28,h*.75,.23,0x6f4639,.1);
    for(let k=0;k<6;k++) {
      const angle=k*2.4+j;
      const end=s.point(x+Math.cos(angle)*1.69,h*(.68+.07*k),z+Math.sin(angle)*1.84);
      branches.rod([p.x,h*.45,p.z],end.toArray(),.111,0x6d4437,.047,5);
      for(let j=0;j<3;j++) crowns.spray(end.x,end.y,end.z,2.05,1.86,
        angle+j*pi/3,.43,h*.11+random()*.32+k*.038);
    }
  }
  branches.mount(s.group,'Retro Gym / maple grove');
  crowns.mount(s.group,'Retro Gym / sunlit maple crowns',leaves);

  // Two different wings beyond the trees. Windows are set back inside
  // the stone surrounds. The open end of each wing frames the skyline.
  for(const k of sides) {
    const start = (side===k? -5 : 6.5), z = k===side ? -21.8 : -27;
    const floors = k===side ? 2 : 3;
    for(let i=0;i<4;i++) {
      const x = k*(start+3.6+7.2*i);
      add(x,floors*1.8,z-3.6,7.2,floors*3.6,7.2,0x9b554a,.57);
      for(let j=0;j<floors;j++) {
        const y = j*3.6+1.8;
        print.panel('brick',x,y,z+.01,7.2,3.6,1.12);
        add(x,y-1.76,z+.1,7.24,.24,.36,0xd59069,.5);
        for(const u of [-2.36,0,2.36]) {
          add(x+u,y,z+.058,1.68,2.42,.13,0x683632,.37);
          print.panel('glass',x+u,y,z+.142,1.47,2.18,.96);
          add(x+u,y,z+.18,.085,2.26,.11,0xe3bd99,.63);
          add(x+u,y+.31,z+.2,1.48,.11,.13,0xd5ae91,.45);
          add(x+u,y-1.24,z+.23,1.84,.21,.38,0xeac69e,.39);
        }
      }
      add(x,floors*3.6,z-.24,7.28,.33,1.26,0xd3977c,.55);
      add(x,floors*3.6+.27,z-.42,7.1,.27,.45,0xe5c3a7,.42);
    }
  }
}
