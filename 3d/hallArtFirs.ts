import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Vector3,
  MeshBasicMaterial, type Object3D,
} from 'three';

type Point = [number, number, number];

// Drooping branch fans overlap in a spiral around a tapered trunk. The
// dark skirt extends past the snow cap, keeping its needle fringe legible
// in both the low lens and the steep broadcast view.
function spruce(random: () => number) {
  const vertices: number[] = [], colors: number[] = [];
  const color = new Color();
  function triangle(a: Point, b: Point, c: Point, ink: number, light=1) {
    vertices.push(...a, ...b, ...c);
    color.setHex(ink).multiplyScalar(light);
    for(let i=0;i<3;++i) color.toArray(colors,colors.length);
  }
  const polar = (a: number, r: number, y: number): Point => [Math.cos(a)*r,y,Math.sin(a)*r];
  for (let j=0;j<8;j++) {
    const a = j*Math.PI/4, b = (j+1)*Math.PI/4;
    const p = polar(a,.026,-.18), q = polar(b,.026,-.18);
    const u = polar(a,.011,.41), v = polar(b,.011,.41);
    triangle(p,q,u,0x413947);
    triangle(u,q,v,0x574339);
    triangle(polar(a,.17,.24),polar(b,.17,.24),[0,.98,0],0x233c59);
    triangle(polar(a,.063,.81),polar(b,.063,.81),[0,1.03,0],0xd4e1f0,.89+.13*Math.cos(a));
  }
  for (let j=0;j<49;j++) {
    const t = j/49;
    const a = 2.4*j + random()*.3;
    const h = .33 + .645*t + .025*random();
    const span = (.02+.279*(1-t)**.68)*(.831+.19*random());
    const drop = .071+.116*(1-t) + .031*random();
    const sun = .5+.5*Math.sin(a+.84);
    const point = (along: number, across: number, lift: number): Point => [
      span*(Math.cos(a)*along - Math.sin(a)*across),
      h - drop*along + lift,
      span*(Math.sin(a)*along + Math.cos(a)*across),
    ];
    const root: Point=[0,h+.017,0];
    const knee = point(.57,.04,.049);
    const tip = point(.96,0,.016);
    const fringe = point(1.05,0,-.057);
    for (const sign of [-1,1]) {
      const u = .3 + .09*random();
      const fold = point(.54,u*sign,-.015);
      const edge = point(.8,.24*sign,-.004);
      const low = point(.69,.46*sign,-.068);
      const out = point(.98,.27*sign,-.069);
      const light = (.68+.3*sun+.09*random()) * (sign===1?1:.79);
      triangle(root,knee,fold,0xb2cce8,light);
      triangle(fold,knee,edge,0x91b3d9,light);
      triangle(knee,edge,tip,sun>.68?0xffece3:0xe2effc,light);
      triangle(fold,low,edge,0x385575,light);
      triangle(edge,low,out,0x1c374d,light);
      triangle(tip,edge,out,0x7293b4,light);
      triangle(tip,out,fringe,0x243e59,light);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors,3));
  return geometry;
}

export function snowFirs(parent: Object3D) {
  let seed = 5548;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const trees: Matrix4[] = [];
  function plant(x: number, z: number, h: number) {
    const width = h*(.81+.31*random());
    const m = new Matrix4().makeRotationY(random()*.98-.49);
    m.scale(new Vector3(width,h,width));
    trees.push(m.setPosition(x,.12,z));
  }
  // Keep the sightline up to the snow peaks open directly above the rim.
  for (const k of [-1,1]) {
    for (let i=-6;i<=6;i++) {
      const z = 3*i+random()*.95;
      const flank = Math.min(1,Math.abs(z)*.083);
      const x = 20.15+random()*1.65;
      plant(k*x,z,1.8 + 1.73*flank + random()*1.72);
      if (i%2 && Math.abs(Math.abs(z)-8.6)>2.6) plant(k*(x+3.3),z-1.29,2.15+random()*2.1);
    }
    for (let i=-4;i<=4;i++) {
      const x = 3.62*i+random()*1.18;
      plant(x,k*(16.52+random()*2.22),3.42+random()*2.09);
      if (i%2) plant(x-1.44,k*(20.51+random()*1.91),4.3+random()*1.54);
    }
  }
  const material = new MeshBasicMaterial({ vertexColors:true, side:DoubleSide, toneMapped:false });
  const grove = new InstancedMesh(spruce(random),material,trees.length);
  for (const [i,m] of trees.entries()) {
    grove.setMatrixAt(i,m);
    grove.setColorAt(i,new Color().setScalar(.81+.19*random()));
  }
  grove.name='Snow laden firs';
  parent.add(grove);
}
