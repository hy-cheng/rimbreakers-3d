import {
  DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial,
  NearestFilter, RGBAFormat, Sphere, Uint8BufferAttribute, Vector3, type Color, type Texture, type Vector2,
} from 'three';
import type { CrowdSurge } from './crowdSurge';
import type { Fan } from './arenaFans';
import city from './fanAtlas.json';
import venue from './venueAtlas.json';

// The seated regulars are painted in one pose. For a three or a late tie,
// lift the painted head, arms and torso in one piece, straighten the painted
// legs over the same shoes and leave the chair behind. Nothing here is drawn
// until the crowd reacts, and the seated artwork keeps its own shader.
//
// Coordinates are pixels in each 154 pixel tall atlas cell, y down. A lap is
// the lower edge of the upper body, left to right, including hands on knees.
// Shorts name a clean patch of their fabric.
type Leg = readonly number[]; // shoe l,r, ankle l,r,y, knee l,r,y
type Front = { lap: readonly number[]; legs: readonly [Leg, Leg]; shorts?: readonly number[]; chair?: readonly number[] };
// Four sections across the bent leg from the hip to the calf, each from the
// back of the leg to the front, then ankle l,r,y and shoe l,r.
type Side = { lap: readonly number[]; leg: readonly number[] };
type Pose = { front: Front; side: Side; rear?: readonly [number, number] };

export const seatedArt: Record<string, readonly Pose[]> = {
  'bleachers': [
    { front: { lap: [4,81,14,83,28,84,36,92,48,100,60,92,72,86,84,84,92,85,101,84], legs: [[7,29,5,31,124,3,34,100], [64,93,64,92,124,64,94,100]] },
      side: { lap: [0,92,6,94,20,94,40,90,56,88,68,84,78,82,84,70], leg: [20,126,18,98,40,126,44,92,44,118,76,92,40,124,68,118,40,62,130,34,78] } },
    { front: { lap: [9,82,30,84,36,92,50,94,62,92,72,84,90,84,98,84], legs: [[8,31,8,31,134,5,32,100], [60,94,62,88,134,66,96,100]] },
      side: { lap: [0,110,8,108,20,98,40,88,60,82,84,80,96,60], leg: [20,124,20,102,42,124,42,92,48,116,90,88,47,122,86,116,45,84,134,42,95] } },
    { front: { lap: [8,82,36,82,44,92,54,94,66,84,76,81,90,82,97,80], legs: [[12,40,10,42,132,8,42,102], [62,92,60,94,132,64,94,102]] },
      side: { lap: [0,106,10,104,24,96,44,88,62,86,87,84], leg: [20,126,20,102,38,126,44,92,42,122,84,92,40,126,80,118,38,78,134,35,87] } },
    { front: { lap: [0,82,10,84,32,82,38,90,48,94,62,94,72,84,84,82,105,80], legs: [[8,32,12,28,124,10,35,100], [69,105,77,94,124,72,103,100]], shorts: [40,96,66,118] },
      side: { lap: [0,104,10,102,26,98,40,92,50,86,58,82,70,82,95,78], leg: [18,126,18,104,40,126,40,98,46,124,86,86,51,121,84,110,50,78,126,43,94] } },
    { front: { lap: [8,84,32,84,40,100,44,114,62,114,63,88,74,84,88,84], legs: [[8,34,11,35,132,8,38,104], [57,88,61,85,132,62,86,104]] },
      side: { lap: [0,110,8,108,20,102,36,94,54,88,70,84,80,82,93,60], leg: [20,124,20,104,40,122,42,94,46,122,84,92,46,126,88,116,45,86,132,40,93] } },
    { front: { lap: [9,82,24,82,38,86,42,94,58,94,70,88,84,82,106,82], legs: [[14,37,13,37,132,12,39,106], [60,99,67,92,130,70,98,106]] },
      side: { lap: [0,112,12,114,24,104,40,94,56,88,70,82,84,80,105,70], leg: [24,126,24,108,46,126,46,94,57,120,102,88,56,126,98,114,56,92,132,49,104] } },
    { front: { lap: [10,82,26,84,44,84,50,96,60,94,66,88,78,84,95,82], legs: [[17,42,17,46,128,17,47,104], [58,87,59,87,128,58,90,104]] },
      side: { lap: [0,118,10,118,24,106,40,94,54,88,66,84,78,82,99,60], leg: [22,126,22,110,42,128,42,98,50,122,94,88,50,126,92,114,50,88,130,45,95] } },
    { front: { lap: [0,66,18,66,22,78,36,84,46,90,78,90,86,86,100,86,104,84,127,86], legs: [[17,45,14,44,132,10,40,102], [77,115,79,110,132,84,118,102]] },
      side: { lap: [0,106,12,102,30,92,50,84,64,80,82,80,92,86,100,84,108,60], leg: [20,122,20,104,44,122,44,90,56,114,104,88,54,122,100,112,53,94,132,51,107] } },
    { front: { lap: [9,82,26,82,40,80,50,82,60,80,72,81,89,80], legs: [[14,41,17,40,122,14,47,100], [57,84,58,82,122,54,86,100]] },
      side: { lap: [0,108,8,114,16,118,26,106,44,94,58,88,76,82,86,80,104,60], leg: [24,124,26,110,44,126,46,96,56,120,98,90,58,126,96,114,60,88,128,53,104] } },
    { front: { lap: [0,82,26,82,34,90,46,96,66,96,78,88,92,80,119,80], legs: [[14,41,17,36,124,11,38,112], [76,114,84,104,124,86,110,112]], shorts: [40,100,80,118] },
      side: { lap: [0,114,10,120,18,108,32,92,48,88,64,84,94,84,108,60,118,60], leg: [22,126,24,106,46,128,46,90,54,122,112,88,56,120,98,112,58,94,126,48,115] } },
  ],
  'curbside': [
    { front: { lap: [14,50,15,78,30,82,44,84,50,92,55,104,68,104,74,86,84,80,104,78], legs: [[18,39,17,32,120,10,36,100], [71,104,81,96,120,77,102,100]], shorts: [39,90,45,104], chair: [4,82] },
      side: { lap: [14,62,16,84,24,92,32,90,54,84,70,82,74,84,78,104,92,104,96,60], leg: [34,110,34,90,52,112,52,86,56,108,78,86,58,120,82,112,58,76,126,54,97] }, rear: [16,80] },
    { front: { lap: [15,40,16,80,30,82,56,82,70,80,88,78,93,70], legs: [[21,42,24,37,128,20,50,102], [67,92,70,84,128,60,90,102]], shorts: [12,92,17,100], chair: [5,90] },
      side: { lap: [12,70,14,88,20,90,30,90,42,88,54,84,66,82,82,78,92,50], leg: [34,110,34,92,46,112,46,90,54,110,84,88,56,122,82,112,57,77,128,53,92] }, rear: [15,78] },
    { front: { lap: [0,40,8,52,14,66,17,68,18,80,30,80,44,86,60,86,70,80,72,60,100,40], legs: [[14,40,20,35,120,18,37,102], [67,95,73,88,120,72,90,102]], shorts: [42,90,66,108], chair: [4,78] },
      side: { lap: [14,66,16,92,22,98,28,92,42,84,58,82,70,50], leg: [34,112,34,92,54,114,54,86,60,114,84,88,60,120,82,110,61,78,124,56,96] }, rear: [22,86] },
    { front: { lap: [15,62,16,88,28,90,40,88,62,86,66,84,68,62,78,56,93,40], legs: [[23,45,27,39,126,17,48,104], [56,79,60,73,126,55,79,104]], shorts: [12,95,15,102], chair: [5,85] },
      side: { lap: [5,30,16,62,18,86,28,90,40,88,56,84,70,78,72,50,97,40], leg: [32,110,32,92,46,112,46,90,52,112,78,90,55,120,78,112,56,73,128,52,90] }, rear: [17,78] },
    { front: { lap: [10,64,14,66,18,76,30,82,38,90,68,92,72,84,84,78,94,76,96,60,105,55], legs: [[19,40,20,33,120,14,35,102], [73,105,81,95,120,79,98,102]], shorts: [42,92,70,108], chair: [5,75] },
      side: { lap: [10,68,14,84,20,98,28,100,40,90,56,86,70,84,84,82,92,50], leg: [36,112,36,98,52,114,52,92,60,114,94,90,61,118,90,110,62,86,124,57,105] }, rear: [20,83] },
    { front: { lap: [12,66,14,80,34,82,42,88,50,96,60,96,66,84,76,82,94,80,96,64,99,60], legs: [[23,46,26,38,121,18,42,100], [69,98,75,88,121,72,96,100]], shorts: [44,98,68,108], chair: [5,78] },
      side: { lap: [12,66,14,88,20,96,28,98,38,88,50,86,64,84,78,80,92,70], leg: [34,110,34,96,52,110,52,90,58,112,92,90,61,120,88,112,61,82,126,56,104] }, rear: [15,79] },
    { front: { lap: [16,40,18,62,22,78,36,82,58,82,64,80,74,78,78,50], legs: [[22,46,26,40,122,20,46,100], [58,84,60,74,122,52,76,100]], shorts: [48,88,50,94], chair: [5,82] },
      side: { lap: [12,50,14,64,16,82,26,84,50,86,58,80,72,78,80,50], leg: [34,108,34,90,48,108,48,90,56,108,82,88,58,120,80,112,59,76,126,55,98] }, rear: [15,78] },
    { front: { lap: [0,78,26,78,38,80,42,82,50,90,58,96,62,97,63,82,76,76,77,50,118,30], legs: [[8,33,12,27,122,3,33,100], [70,104,79,95,122,76,102,100]], shorts: [36,88,50,108], chair: [4,86] },
      side: { lap: [10,62,14,84,20,88,30,84,50,84,64,82,78,80,80,50,128,30], leg: [32,110,32,90,50,112,50,86,54,110,90,88,56,118,86,112,57,80,124,53,103] }, rear: [23,88] },
    { front: { lap: [0,60,12,62,14,78,26,80,44,82,50,84,66,82,74,78,86,76,90,50], legs: [[23,47,25,47,118,16,46,100], [62,89,63,86,118,58,88,100]], chair: [5,86] },
      side: { lap: [0,62,8,66,16,72,18,84,30,86,46,88,60,84,80,80,92,60], leg: [34,108,34,92,56,108,56,88,58,110,92,92,57,118,91,116,60,84,124,57,100] }, rear: [17,79] },
    { front: { lap: [10,64,12,76,30,80,44,82,52,92,56,106,64,106,66,90,72,86,80,78,94,76,96,60,119,30], legs: [[20,42,18,42,126,12,40,100], [70,103,78,101,124,78,104,100]], chair: [5,70] },
      side: { lap: [10,66,14,84,20,98,28,94,38,86,54,86,80,84,84,60,110,50], leg: [36,110,36,94,52,110,52,88,56,112,96,90,56,122,97,114,56,90,130,56,106] }, rear: [22,87] },
  ],
  'stoop-seats': [
    { front: { lap: [17,60,18,88,24,90,32,84,58,84,70,86,78,80,93,78], legs: [[26,54,33,60,128,34,61,102], [55,80,61,84,126,62,92,102]], chair: [8,90] },
      side: { lap: [14,66,16,92,24,104,42,106,50,90,58,84,70,80,93,50], leg: [48,110,48,96,56,110,56,88,58,110,88,90,57,118,88,112,57,86,128,49,93] }, rear: [12,77] },
    { front: { lap: [0,50,14,52,20,60,21,78,32,80,44,86,50,88,52,98,65,98,68,84,80,84,86,78,94,60], legs: [[11,33,15,27,120,9,32,100], [57,91,70,84,120,70,92,100]], shorts: [34,90,50,108], chair: [5,74] },
      side: { lap: [8,50,10,68,14,90,20,100,28,90,40,86,56,84,68,82,76,84,80,100,88,100,92,80], leg: [32,110,32,92,48,112,48,88,54,112,78,88,55,118,84,110,53,74,126,45,92] }, rear: [16,76] },
    { front: { lap: [18,40,20,60,22,76,28,82,46,84,60,84,64,80,74,80,76,50,81,30], legs: [[20,45,25,38,121,16,46,100], [52,76,57,70,121,52,76,100]], shorts: [11,86,15,94], chair: [5,78] },
      side: { lap: [8,40,18,74,24,78,38,84,56,84,66,80,78,50], leg: [38,108,38,88,50,108,50,88,52,110,78,90,54,120,76,110,55,70,126,48,88] }, rear: [16,77] },
    { front: { lap: [0,72,8,80,26,80,34,86,50,92,64,88,74,80,98,78,106,50], legs: [[17,39,14,35,128,8,38,102], [62,95,67,94,128,70,100,102]], chair: [8,72] },
      side: { lap: [10,66,12,88,18,100,26,104,34,92,44,84,60,82,92,78,95,66,120,50], leg: [36,108,36,96,54,108,54,88,58,112,96,90,56,122,94,112,55,92,130,51,108] }, rear: [20,84] },
    { front: { lap: [10,60,14,62,16,76,34,80,46,88,56,90,58,104,66,104,69,86,74,78,88,76,92,56,98,40], legs: [[22,44,23,37,118,17,38,100], [69,98,76,92,118,76,96,100]], shorts: [40,90,55,106], chair: [5,73] },
      side: { lap: [10,66,14,90,20,96,28,90,38,84,56,82,74,82,76,98,84,98,87,60], leg: [34,108,34,90,50,110,50,86,56,112,76,88,56,118,84,110,57,82,124,52,102] }, rear: [17,80] },
    { front: { lap: [12,60,24,60,26,76,40,78,58,80,78,76,84,70,86,30,92,30], legs: [[24,50,30,43,122,24,56,100], [62,92,69,84,122,60,90,100]], shorts: [15,84,20,92], chair: [7,90] },
      side: { lap: [6,50,8,62,16,66,20,80,44,82,64,84,74,70,95,50], leg: [34,108,34,88,50,106,50,88,60,108,88,92,62,116,84,108,59,72,124,49,91] }, rear: [16,77] },
    { front: { lap: [8,62,10,64,12,74,28,78,44,84,48,98,52,102,60,102,61,86,70,78,80,76,88,66,110,30], legs: [[15,37,17,36,128,9,36,102], [63,98,72,94,126,72,98,102]], chair: [5,72] },
      side: { lap: [10,66,14,90,22,98,32,92,42,86,60,84,74,84,78,98,84,98,85,50,112,30], leg: [36,108,36,94,50,106,50,88,52,112,86,90,51,122,88,112,51,84,128,47,101] }, rear: [17,80] },
    { front: { lap: [8,60,14,66,18,76,30,80,40,84,64,86,72,78,82,74,98,64], legs: [[14,36,15,28,118,8,32,100], [59,88,68,82,118,68,94,100]], shorts: [36,90,64,106], chair: [4,88] },
      side: { lap: [12,64,14,84,20,94,28,92,40,86,60,80,76,70,100,50], leg: [34,108,34,92,54,108,54,86,62,112,94,90,63,118,90,110,62,82,122,56,103] }, rear: [18,81] },
    { front: { lap: [0,50,20,54,25,56,26,74,50,80,56,84,58,98,68,98,72,82,84,80,98,74], legs: [[24,43,26,40,128,18,40,100], [66,92,72,84,128,70,94,100]], shorts: [46,88,56,104], chair: [5,92] },
      side: { lap: [6,50,16,60,17,78,40,82,60,84,72,82,76,98,86,98,87,70], leg: [34,106,34,88,48,106,48,88,54,110,96,92,56,120,88,110,57,82,128,51,99] }, rear: [16,76] },
    { front: { lap: [14,40,16,74,28,76,40,82,64,84,72,78,90,74,92,50], legs: [[20,39,20,32,118,13,38,98], [66,100,78,92,118,74,101,98]], shorts: [42,86,68,104], chair: [5,82] },
      side: { lap: [12,64,14,86,20,90,34,84,50,80,66,80,88,76,90,40], leg: [34,108,34,88,54,108,54,86,60,112,98,90,60,118,92,110,62,84,122,54,105] }, rear: [18,81] },
  ],
};

type Point = [number, number];
// An edge is the art's own silhouette in ink.
type Paint = 'art' | 'ink' | 'tube' | 'pad' | 'edge';
type Corner = { at: readonly [Point, Point]; from: Point };
type Piece = { layer: number; paint: Paint; corners: [Corner, Corner, Corner, Corner] };
export const cell = 154;
// A crouch on the way up, then upright. The seated hip is 94 pixels down.
const rises = [25, 48] as const;
const pad = 1.6;

const both = (build: (pose: 0 | 1) => Point): [Point, Point] => [build(0), build(1)];
const still = (x: number, y: number): [Point, Point] => [[x,y],[x,y]];
const mix = (a: number, b: number, t: number) => a + (b-a)*t;

class Figure {
  readonly pieces: Piece[] = [];
  quad(layer: number, paint: Paint, ...corners: Piece['corners']) { this.pieces.push({ layer, paint, corners }); }
  // A strip of matching left and right edges, with an ink line behind it.
  strip(layer: number, rows: [Corner, Corner][], inkFrom = 0) {
    for (let i = 1; i < rows.length; i++) {
      const [a,b] = rows[i-1], [c,d] = rows[i];
      if (i > inkFrom) {
        const out = (c: Corner, side: number): Corner =>
          ({ at: both(p => [c.at[p][0]+side*pad,c.at[p][1]]), from: c.from });
        this.quad(layer-.5,'ink',out(a,-1),out(b,1),out(d,1),out(c,-1));
      }
      this.quad(layer,'art',a,b,d,c);
    }
  }
  bar(layer: number, paint: Paint, x0: number, y0: number, x1: number, y1: number, wide: number) {
    const long = Math.hypot(x1-x0,y1-y0), nx = (y1-y0)/long*wide/2, ny = (x0-x1)/long*wide/2;
    const c = (x: number, y: number): Corner => ({ at: still(x,y), from: [0,0] });
    this.quad(layer,paint,c(x0-nx,y0-ny),c(x0+nx,y0+ny),c(x1+nx,y1+ny),c(x1-nx,y1-ny));
  }
  tube(layer: number, x0: number, y0: number, x1: number, y1: number, wide = 3.6) {
    this.bar(layer,'ink',x0,y0,x1,y1,wide+2.4);
    this.bar(layer+.3,'tube',x0,y0,x1,y1,wide);
  }
  // Every column of the upper body moves together, so faces never stretch.
  torso(lap: readonly number[], move: (x: number, y: number, pose: 0 | 1) => Point) {
    const corner = (x: number, y: number): Corner => ({ at: both(p => move(x,y,p)), from: [x,y] });
    for (let i = 2; i < lap.length; i += 2) {
      const [x0,y0,x1,y1] = lap.slice(i-2,i+2);
      this.quad(4,'art',corner(x0,-1),corner(x1,-1),corner(x1,y1),corner(x0,y0));
      const under = (x: number, y: number, drop: number): Corner => ({ at: both(p => move(x,y+drop,p)), from: [x,y-3+drop] });
      this.quad(3.9,'edge',under(x0,y0,-1),under(x1,y1,-1),under(x1,y1,1.8),under(x0,y0,1.8));
    }
  }
}

function legs(figure: Figure, pair: readonly [Leg, Leg], shorts: boolean, cloth?: readonly number[]) {
  const centre = pair.reduce((sum,l) => sum + (l[2]+l[3])/4,0);
  const half = Math.max(18,Math.min(24,.8*(pair[0][6]-pair[0][5]+pair[1][6]-pair[1][5])/2));
  pair.forEach(([bl,br,al,ar,ya,kl,kr,yk],i) => {
    const side = i ? 1 : -1, ankle = (al+ar)/2;
    const hip = (p: 0 | 1) => 82-rises[p];
    const kneeY = (p: 0 | 1) => mix(ya,94-rises[p],.5);
    const kneeX = (p: 0 | 1) => mix(ankle,centre+side*half/2,p ? .5 : .28) + (p ? 0 : side*2);
    const wide = Math.min(23,.85*(kr-kl))/2;
    const inner = centre+side*.4, outer = centre+side*half;
    const l = Math.min(inner,outer), r = Math.max(inner,outer);
    figure.strip(2,[
      [{ at: still(bl,cell), from: [bl,cell] },{ at: still(br,cell), from: [br,cell] }],
      [{ at: still(al,ya), from: [al,ya] },{ at: still(ar,ya), from: [ar,ya] }],
      [{ at: both(p => [kneeX(p)-wide,kneeY(p)]), from: [kl,yk] },{ at: both(p => [kneeX(p)+wide,kneeY(p)]), from: [kr,yk] }],
      [{ at: both(p => [l,hip(p)]), from: [kl+2,yk-11] },{ at: both(p => [r,hip(p)]), from: [kr-2,yk-11] }],
    ],1);
    // Loose shorts hang to just above the knee. Painted trousers already
    // reach the hip. From behind they still need a seat.
    if (!cloth) return;
    const [u0,v0,u1,v1] = cloth;
    const down = shorts ? .78 : .5, flare = shorts ? 1.5 : 0;
    const hem = (p: 0 | 1) => mix(hip(p),kneeY(p),down);
    const at = (p: 0 | 1, right: number): Point =>
      [mix(right ? r : l,kneeX(p)+(right ? wide : -wide),down)+(right ? flare : -flare),hem(p)];
    figure.strip(3,[
      [{ at: both(p => [l,hip(p)]), from: [u0,v0] },{ at: both(p => [r,hip(p)]), from: [u1,v0] }],
      [{ at: both(p => at(p,0)), from: [u0,v1] },{ at: both(p => at(p,1)), from: [u1,v1] }],
    ]);
    const edge = (right: number, drop: number): Corner =>
      ({ at: both(p => { const [x,y] = at(p,right); return [x,y+drop]; }), from: [0,0] });
    if (shorts) figure.quad(2.75,'ink',edge(0,0),edge(1,0),edge(1,2.2),edge(0,2.2));
  });
}

function front({ lap, legs: pair, shorts, chair }: Front) {
  const figure = new Figure();
  if (chair) {
    const [l,r] = chair;
    figure.tube(0,l+9,70,l+1,149);
    figure.tube(0,r-9,70,r-17,146);
    figure.bar(0,'ink',l+9,59,r-9,59,7);
    figure.bar(0,'ink',(l+r)/2,62,(l+r)/2,95,r-l);
    figure.bar(.3,'tube',(l+r)/2,59,(l+r)/2,93,r-l-3);
    figure.bar(.6,'pad',(l+r)/2,63,(l+r)/2,92,r-l-10);
    figure.tube(0,l+3,90,l+15,150);
    figure.tube(0,r-3,90,r-1,150);
    figure.bar(.6,'ink',l+6,111,r-6,111,8);
    figure.bar(.7,'tube',l+7,110,r-7,110,5);
  }
  legs(figure,pair,!!shorts,shorts);
  figure.torso(lap,(x,y,p) => [x,y-rises[p]]);
  return figure.pieces;
}

function side({ lap, leg }: Side, chair: boolean) {
  const figure = new Figure();
  if (chair) {
    figure.tube(0,18,108,5,149);
    figure.tube(0,10,136,42,136,2.4);
    figure.bar(0,'ink',9,113,50,113,9);
    figure.bar(.3,'tube',10,112,49,112,6);
    figure.bar(.1,'pad',7,68,14,90,6);
    figure.tube(.4,4,68,47,149,4.5);
  }
  const [al,ar,ya,bl,br] = leg.slice(16);
  const foot = (al+ar)/2;
  const hip = (p: 0 | 1): Point => [foot-(p ? 3 : 15),94-rises[p]];
  const rows: [Corner, Corner][] = [
    [{ at: still(bl,cell), from: [bl,cell] },{ at: still(br,cell), from: [br,cell] }],
    [{ at: still(al,ya), from: [al,ya] },{ at: still(ar,ya), from: [ar,ya] }],
  ];
  // Unfold the painted thigh from the seat to upright, knee first.
  for (let i = 3; i >= 0; i--) {
    const [bx,by,fx,fy] = leg.slice(i*4,i*4+4);
    const along = [-.24,.3,.92,1.16][i];
    const wide = [31,31,31,Math.min(31,.92*(fx-bx))][i]/2;
    const mid = (p: 0 | 1): Point => {
      const [hx,hy] = hip(p), kx = foot+(p ? 3 : 13), ky = mix(ya,hy,.5);
      return along <= 1 ? [mix(hx,kx,along),mix(hy,ky,along)] : [mix(kx,foot,(along-1)*2),mix(ky,ya,(along-1)*2)];
    };
    rows.push([
      { at: both(p => { const [x,y] = mid(p); return [x-wide,y]; }), from: [bx,by] },
      { at: both(p => { const [x,y] = mid(p); return [x+wide,y]; }), from: [fx,fy] },
    ]);
  }
  figure.strip(2,rows,1);
  // The back straightens around the hip as the seat empties.
  const pivot = Math.max(30,(leg[0]+leg[2])/2);
  figure.torso(lap,(x,y,p) => {
    const turn = p ? .27 : .1, c = Math.cos(turn), s = Math.sin(turn), dx = x-pivot, dy = y-98;
    const [hx,hy] = hip(p);
    return [hx+dx*c+dy*s,hy+4+dy*c-dx*s];
  });
  return figure.pieces;
}

function rear(width: number, chair?: readonly [number, number]) {
  const figure = new Figure();
  const x = (part: number) => part*width;
  if (!chair) {
    const leg = (l: number, r: number, a: number, b: number, c: number, d: number) => [x(l),x(r),x(a),x(b),130,x(c),x(d),119];
    legs(figure,[leg(.1,.38,.11,.35,.16,.32),leg(.62,.9,.65,.89,.68,.82)],false,[x(.32),119,x(.68),126]);
    figure.torso([0,82,x(.1),84,x(.18),100,x(.26),111,x(.74),111,x(.82),100,x(.9),84,width,82],(x,y,p) => [x,y-rises[p]]);
    return figure.pieces;
  }
  const [l,r] = chair;
  legs(figure,[[2,l+8,8,l-2,122,10,l-1,102],[r-8,width-2,r+2,width-8,122,r+1,width-10,102]],false,[l+11,109,r-11,113]);
  // The chair hides the small of the back. Continue the shirt down to the hip.
  const shirt = (x: number, y: number, from: number): Corner =>
    ({ at: both(p => [x,y-rises[p]]), from: [x,from] });
  figure.strip(3.95,[
    [shirt(l+5,62,58),shirt(r-5,62,58)],
    [shirt(l+9,97,67),shirt(r-9,97,67)],
  ]);
  figure.torso([0,78,l-2,78,l+1,75,l+9,68,r-9,68,r-1,75,r+2,78,width,78],(x,y,p) => [x,y-rises[p]]);
  // Seen from behind, the empty chair stays in front of the legs.
  const m = (l+r)/2;
  figure.tube(5,l+3,120,l+7,146);
  figure.tube(5,r-3,120,r-7,146);
  figure.bar(5,'ink',m,71,m,94,r-l+2);
  figure.bar(5.3,'tube',m,72.5,m,93,r-l-1);
  figure.bar(5.6,'pad',m,77,m,92,r-l-9);
  figure.tube(5.2,l+2,86,l+2,151,4.4);
  figure.tube(5.2,r-2,86,r-2,151,4.4);
  figure.bar(5.6,'ink',l+4,117,r-4,117,9);
  figure.bar(5.7,'tube',l+4,116,r-4,116,6);
  figure.tube(5,l+4,137,r-4,137,1.8);
  return figure.pieces;
}

const paints: Record<Paint,number> = { art: 0, ink: 1, tube: 2, pad: 3, edge: 4 };
const atlas = { ...city, ...venue };
type Sheet = keyof typeof atlas;
const views = ['boxes','profile','rear'] as const;

export function risenPieces(sheet: string, index: number, view: number) {
  const pose = seatedArt[sheet][index], [l,,r] = atlas[sheet as Sheet][views[view]][index];
  return view === 0 ? front(pose.front) : view === 1 ? side(pose.side,!!pose.rear) : rear(r-l,pose.rear);
}

// One small table per sheet holds every figure and view. A fan then costs one
// instance, and the vertex shader reads only the view facing the camera.
type Table = { texture: DataTexture; quads: number };
const tables = new Map<string,Table>();
function table(sheet: string) {
  const saved = tables.get(sheet);
  if (saved) return saved;
  const { w, h, ...cells } = atlas[sheet as Sheet];
  const count = cells.boxes.length;
  const all = Array.from({length: count*3},(_,row) => risenPieces(sheet,Math.floor(row/3),row%3));
  const quads = Math.max(...all.map(pieces => pieces.length)), width = quads*8;
  const data = new Float32Array(width*all.length*4);
  all.forEach((pieces,row) => {
    const [l,t,r] = cells[views[row%3]][Math.floor(row/3)];
    pieces.forEach(({ layer, paint, corners },q) => corners.forEach(({ at, from },c) => {
      const place = ([x,y]: Point) => [(x-(r-l)/2)/cell,1-y/cell];
      data.set([...place(at[0]),...place(at[1]),
        (l+from[0])/w,1-(t+from[1])/h,layer+10*paints[paint],1-from[1]/cell],4*(row*width+8*q+2*c));
    }));
  });
  const texture = new DataTexture(data,width,all.length,RGBAFormat,FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  const made = { texture, quads };
  tables.set(sheet,made);
  return made;
}

export const canRise = (sheet: string) => Object.hasOwn(seatedArt,sheet);

// How far up this seat is, 0 to 1. Shared with the seated drawing, which
// steps aside for exactly the frames in which the risen one is visible.
export const riseShader = /* glsl */ `
float riseAmount(float cheer, vec2 response, float seed) {
  if (response.x <= 0.) return 0.;
  float seat = fract(seed + response.y);
  if (seat >= response.x) return 0.;
  float lift = cheer / (response.x == 1. ? 1. : .3) - .2*fract(7.*seat);
  return lift > .14 ? .01 + .99*smoothstep(.2,.55,lift) : 0.;
}
`;

export function risenPortraits(sheet: string, fans: readonly Fan[], map: Texture, beat: Vector3, response: Vector2,
  surge: CrowdSurge, isFixed: (fan: Fan) => boolean, home?: Color, clubDye = '') {
  const { texture, quads } = table(sheet);
  const geometry = new InstancedBufferGeometry();
  // Only gl_VertexID matters, but three sizes the draw from the index.
  geometry.setAttribute('position',new Uint8BufferAttribute(new Uint8Array(quads*12),3));
  geometry.setIndex(Array.from({length: quads},(_,q) => [0,1,2,0,2,3].map(i => 4*q+i)).flat());
  const seat = new Float32Array(fans.length*4), facing = new Float32Array(fans.length*4), shirt = new Float32Array(fans.length*3);
  const centre = new Vector3();
  fans.forEach((f,i) => {
    seat.set([f.x,f.y,f.z,f.height],i*4);
    facing.set([Math.sin(f.yaw),Math.cos(f.yaw),f.index,(f.flip ? 1 : 0)+(isFixed(f) ? 2 : 0)],i*4);
    centre.add(new Vector3(f.x,f.y,f.z).divideScalar(fans.length));
  });
  geometry.setAttribute('seat',new InstancedBufferAttribute(seat,4));
  geometry.setAttribute('facing',new InstancedBufferAttribute(facing,4));
  geometry.setAttribute('shirt',new InstancedBufferAttribute(shirt,3));
  geometry.boundingSphere = new Sphere(centre,2.5+Math.max(...fans.map(f => Math.hypot(f.x-centre.x,f.y-centre.y,f.z-centre.z))));
  const material = new MeshBasicMaterial({ map, side: DoubleSide, alphaTest: .42, toneMapped: false });
  material.customProgramCacheKey = () => 'risen-spectator' + (clubDye ? '-club' : '');
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{ beat: {value: beat}, response: {value: response}, figures: {value: texture} });
    if (clubDye) shader.uniforms.clubTint = { value: home };
    const shared = 'varying vec2 outfit; varying vec4 paint;\n';
    shader.vertexShader = shared + riseShader + `
      attribute vec4 seat, facing; attribute vec3 shirt;
      uniform highp sampler2D figures; uniform vec3 beat; uniform vec2 response;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      float seed = dot(seat.xyz, vec3(5.32, 8.91, 3.21));
      float phase = seed + beat.x * (.29 + .08*sin(seed));
      float up = riseAmount(beat.y*surgeGate(seat.xyz,fract(seed)),response,seed);
      vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
      vec2 ray = eye.xz - seat.xz;
      vec2 dir = dot(ray,ray) > .000001 ? normalize(ray) : facing.xy;
      vec2 right = vec2(dir.y,-dir.x);
      float front = dot(facing.xy,dir), side = dot(facing.xy,right);
      int view = abs(side) > .7625 ? 1 : front < 0. ? 2 : 0;
      bool flip = mod(facing.w,2.) == 1., fixedFront = facing.w >= 2.;
      float mirror = (view == 0 && fixedFront || view == 2 ? flip : side < 0.) ? -1. : 1.;
      ivec2 at = ivec2(gl_VertexID*2,int(facing.z)*3+view);
      vec4 pose = texelFetch(figures,at,0), skin = texelFetch(figures,at+ivec2(1,0),0);
      float layer = mod(skin.z,10.);
      // A small flex at the knees keeps the time. The shoes never move.
      float stand = max(0.,up - (.09+.09*cos(phase*1.92))*step(.3,up));
      vec2 local = mix(pose.xy,pose.zw,stand);
      bool moves = pose.xy != pose.zw;
      float tall = moves ? local.y*seat.w : 0.;
      local.x = local.x*mirror + (moves ? max(0.,local.y-.12)*(.024*sin(phase)+.045*beat.y*sin(phase*1.84)) : 0.);
      local *= seat.w;
      vec3 transformed = seat.xyz + vec3(right.x*local.x+dir.x*.007*layer,local.y,right.y*local.x+dir.y*.007*layer);
      vec3 planted = transformed;
      vMapUv = skin.xy;
      outfit = vec2(skin.w,step(-.32,sin(seed*5.3)));
      float brush = floor(skin.z*.1);
      paint = brush == 0. ? vec4(shirt,0.) : vec4(shirt*(brush == 1. ? vec3(.006,.005,.008)
        : brush == 4. ? vec3(0.) : brush == 2. ? vec3(.17,.175,.21) : vec3(.035,.045,.095)),brush == 4. ? 0. : 1.);
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      // A dunk's wave can lean a body back. Keep it in front of its chair.
      vec4 plane = projectionMatrix * modelViewMatrix * vec4(planted,1.);
      gl_Position.z = plane.z/plane.w*gl_Position.w;
      if (up <= 0. || pose == vec4(0.)) gl_Position = vec4(2.,2.,2.,1.);
    `);
    // Clip whole people by the depth of their feet, like the seated drawing.
    if (material.clippingPlanes) shader.vertexShader = shader.vertexShader.replace(
      '#include <clipping_planes_vertex>','vClipPosition = -(modelViewMatrix * vec4(seat.xyz,1.)).xyz;');
    shader.fragmentShader = shared + (clubDye ? 'uniform vec3 clubTint;\n' : '')
      + shader.fragmentShader.replace('#include <map_fragment>', `
        vec4 texel = texture2D(map,vMapUv);
        diffuseColor *= paint.a > .5 ? vec4(paint.rgb,1.) : vec4(texel.rgb*paint.rgb,texel.a);
        if (paint.a < .5) {${clubDye}}
      `);
  };
  surge.attach(material,'seat.xyz','tall','fract(seed)');
  const mesh = new Mesh(geometry,material);
  mesh.name = 'Risen ' + sheet;
  // No instances means no draw call, so an ordinary possession costs nothing.
  mesh.onBeforeRender = () => { geometry.instanceCount = response.x > 0 ? fans.length : 0; };
  geometry.instanceCount = 0;
  return { mesh, tint: (i: number, color: Color) => color.toArray(shirt,i*3) };
}
