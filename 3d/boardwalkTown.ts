import { Quaternion, Vector3 } from 'three';
import type { Concrete } from './coastConcrete';
import type { Scenery } from './outdoorDetail';

const cream = 0xecdac3, coral = 0xce4e54, lagoon = 0x22898a, slate = 0x38445d;
const iron = 0x303448, glass = 0x426580, lantern = 0xffdcc2;
const road = .025, walk = .15, crossing = 3.65;
const pitch = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle);
const roll = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle);
const axle = roll(Math.PI / 2);

function esplanade(b: Scenery, slab: Concrete) {
  // The broken line marks out the parking strip on the shop side of the lane.
  slab.box(31.575, road - .04, 0, 4.15, .08, 116, 0x45566c);
  for (const x of [29.61, 33.53]) b.put(x, road, 0, .21, .018, 116, 0x403e56);
  for (let z = -54; z <= 56; z += 4.5) {
    if (Math.abs(z - crossing) > 2.5) b.put(31.62, road, z, .107, .024, 1.73, 0xc6bbae);
  }
  for (let i = 0; i < 7; i++) b.put(29.84 + i * .58, road, crossing, .35, .038, 3, cream);

  // A flush curb cut continues the pier path right up to the centre doors.
  const split = crossing - 1.56, join = crossing + 1.56;
  slab.box(35.68, walk / 2, 0, 2.64, walk, 116, 0xc8aca0);
  for (const [a, c] of [[-58, split], [join, 58]]) {
    slab.box(34.005, walk / 2, (a+c)/2, .71, walk, c-a, 0xc8aca0);
    slab.box(33.7, walk / 2, (a+c)/2, .17, walk + .025, c-a, 0xe2cbb4);
  }
  b.put(34.005, (walk+road)/2 - .04, crossing, .74, .08, join-split, 0xd9b7a4, 'box',
    roll(Math.atan((walk-road)/.71)));
  for (const z of [-38, -27, -14.8, -3.1, 6.66, 16.9, 27.4, 38]) {
    b.put(33.98, .39, z, .29, .5, .29, iron, 'round');
    b.put(33.98, 1.71, z, .107, 2.94, .107, iron);
    b.put(33.98, 3.14, z, .37, .12, .37, slate, 'round');
    b.put(33.98, 3.41, z, .4, .43, .4, lantern, 'round');
    b.put(33.98, 3.75, z, .65, .28, .65, iron, 'cone');
  }
}

// A two-tone surf wagon with a roof rack and shorter local runabouts.
function parkedCar(b: Scenery, z: number, paint: number, wagon = false) {
  const x = 32.62, length = wagon ? 4.46 : 3.95, roof = wagon ? 1.68 : 1.45;
  const cabin = wagon ? 3.08 : 1.92, slope = wagon ? .18 : .38;
  const window = (roof+.95)/2, tint = 0x314461;
  b.put(x, .45, z, 1.51, .37, length-.12, iron);
  b.put(x, .708, z, 1.63, .51, length, paint);
  b.put(x, .865, z, 1.65, .09, length+.02, cream);
  b.put(x, window, z-.19, 1.42, roof-.95, cabin, tint);
  b.put(x, roof, z-.19, 1.56, .14, cabin+.1, wagon ? cream : paint);
  for (const s of [-1, 1]) {
    b.put(x, .465, z+s*length/2, 1.66, .12, .13, 0xb9bdc6);
    const end = z-.19+s*cabin/2, angle = Math.atan2(slope, roof-.95);
    // Pin the upper edge of the sloping glass just under the roof.
    b.put(x, window-.5*slope*Math.sin(angle), end+s*.5*slope*(1-Math.cos(angle)),
      1.4, Math.hypot(roof-.95, slope), slope, tint, 'box', pitch(-s*angle));
    for (const side of [-1, 1]) {
      const wheel = z+s*length*.32;
      b.beam(x+side*.707, .94, end+s*slope*.85, x+side*.707, roof, end, .1, cream);
      b.put(x+side*.75, road+.31, wheel, .62, .23, .62, 0x242739, 'round', axle);
      b.put(x+side*.87, road+.31, wheel, .31, .035, .31, 0xccc6b7, 'round', axle);
      b.put(x+side*.69, .775, z+s*(length/2-.07), .34, .17, .19, s > 0 ? lantern : 0xef6358);
    }
  }
  b.put(x, window, z-.23, 1.46, roof-.95, .11, cream);
  b.put(x, .71, z+.03, 1.657, .065, .26, cream);
  if (wagon) {
    for (const s of [-1, 1]) b.put(x, roof+.14, z+s*.84, 1.42, .15, .12, iron);
    b.put(x, roof+.26, z, .91, .23, 3.95, coral, 'rock');
    b.put(x, roof+.34, z, .095, .064, 2.69, cream);
  }
}

function palm(b: Scenery, z: number, height: number, lean: number) {
  const x = 34.03, tip = x-.55;
  b.put(x, .38, z, .73, .5, 1.67, 0xb67261);
  b.put(x, .6, z, .8, .11, 1.77, cream);
  for (const i of [-1, 0, 1]) b.put(x, .75, z+i*.47, .91, .65, .92, i ? 0x377364 : 0x689351, 'rock');
  b.beam(x, .43, z, x-.3, height*.56, z+lean*.68, .23, 0x764754);
  b.beam(x-.3, height*.55, z+lean*.68, tip, height, z+lean, .19, 0x855450);
  // A folded crown and drooping tips give the palms a different silhouette
  // at the curb and from the elevated camera as it turns along the street.
  for (let i = 0; i < 9; i++) {
    const a = z + i * 2.4, dx = Math.cos(a), dz = Math.sin(a);
    const lift = (i % 2 ? .67 : .18) + .16*Math.cos(i*3.8+z), fall = i % 2 ? -.47 : -.97;
    const length = 1.18 + .25*Math.sin(i*7 + z);
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -a);
    const r = Math.cos(lift)*length, h = Math.sin(lift)*length;
    const color = [0x367763, 0x5b8954, 0x27625b, 0x669958][i%4];
    b.put(tip+dx*r/2, height+h/2, z+lean+dz*r/2, .32, length*1.51, .94, color,
      'rock', yaw.clone().multiply(roll(lift-Math.PI/2)));
    const d = r+.54*Math.cos(fall);
    b.put(tip+dx*d, height+h+.54*Math.sin(fall), z+lean+dz*d, .18, 1.55, .73, color,
      'cone', yaw.multiply(roll(fall-Math.PI/2)));
  }
}

type Style = 'terrace' | 'deco' | 'gable';

function canopy(b: Scenery, x: number, z: number, width: number, paint: number, striped: boolean) {
  const count = striped ? 11 : 1, span = width / count;
  const tilt = roll(.41);
  for (let i = 0; i < count; i++) {
    const centre = z + (i - (count-1)/2)*span, color = i%2 ? cream : paint;
    b.put(x-.66, 2.7, centre, 1.42, .108, span, color, 'box', tilt);
    b.put(x-1.28, 2.36, centre, .12, .21, span, color);
  }
  if (!striped) b.put(x-1.287, 2.28, z, .133, .058, width, cream);
}

function display(b: Scenery, x: number, z: number, width: number, frame: number, flowers: boolean) {
  // A warm pool beneath the transom, a shaded counter and a broad band of
  // reflected sky keep the window legible at an angle through the turn.
  b.put(x-.176, 2.13, z, .054, .31, width, 0x597993);
  b.put(x-.19, 1.19, z, .076, .13, width, 0x96565a);
  b.put(x-.216, 1.32, z, .095, 1.91, .11, frame);
  b.put(x-.207, 1.98, z, .102, .105, width, frame);
  if (flowers) {
    const box = Math.min(width*.71, 1.32);
    b.put(x-.48, .45, z, .52, .6, box, 0xaa5f55);
    b.put(x-.48, .71, z, .57, .131, box+.083, 0xe6a47b);
    for (const i of [-1, 0, 1]) {
      b.put(x-.5, .924, z+box*i*.31, .73, i ? .57 : .79, box*.49,
        i === 0 ? 0x699d64 : 0x317a67, 'rock');
    }
    b.put(x-.58, 1.12, z+box*.262, .39, .312, .61, 0xf58485, 'rock');
  } else {
    for (const i of [-1, 1]) {
      b.put(x-.181, .831, z+width*i*.234, .043, .587, width*.39, 0xb9685b);
      b.put(x-.191, 1.82, z+width*i*.234, .074, .24, .372, lantern, 'cone');
    }
  }
}

function storefront(b: Scenery, x: number, z: number, width: number, paint: number, style: Style) {
  const near = Math.abs(z) < 32;
  const frame = style === 'terrace' ? 0x275362 : 0x613f51;
  const door = style === 'deco' ? z-.106*width : z;
  b.put(x-.02, 1.53, z, .12, 2.83, width-.32, frame);
  b.put(x-.16, 2.95, z, .32, .25, width-.36, paint);
  b.put(x-.155, 3.12, z, .54, .127, width, cream);
  for (const s of [-1, 1]) {
    const side = z + s*(width/2-.31), pane = (width-2.93)/2 + s*(z-door);
    const centre = door+s*(1+pane/2);
    b.put(x-.135, 1.53, side, .34, 2.82, .33, cream);
    b.put(x-.11, 1.42, centre, .112, 1.78, pane, s*z < 0 ? 0xffb58a : 0xe5947c);
    b.put(x-.22, .48, centre, .37, .15, pane+.23, cream);
    b.put(x-.11, 1.25, door+s*.397, .091, 2.19, .705, glass);
    if (near) {
      display(b, x, centre, pane, frame, style === 'terrace' || s*z > 0);
      b.put(x-.17, 1.08, door+s*.13, .1, .41, .058, lantern);
      b.put(x-.17, .392, door+s*.397, .08, .434, .72, frame);
      b.put(x-.35, 2.12, side, .245, .36, .2, lantern, 'round');
      b.put(x-.35, 2.32, side, .32, .099, .29, frame, 'round');
    }
  }
  if (style === 'deco') {
    // Projecting cinema brow, wrapped in two layers of painted trim.
    b.put(x-.52, 2.56, z, 1.09, .25, width-.58, paint);
    b.put(x-.54, 2.7, z, 1.15, .102, width-.44, lantern);
    b.put(x-.55, 2.82, z, 1.24, .16, width-.31, paint);
    b.put(x-.85, 2.69, door, 1.29, .38, 2.53, cream, 'round');
  } else canopy(b, x, z, width-.71, paint, near);
}

function balcony(b: Scenery, slab: Concrete, x: number, y: number, z: number, width: number, paint: number) {
  slab.box(x-.55, y, z, 1.36, .18, width, cream);
  slab.box(x-1.12, y+.35, z, .2, .54, width, paint);
  slab.box(x-1.12, y+.86, z, .2, .104, width, cream);
  for (let i = -2; i <= 2; i++) b.put(x-1.12, y+.65, z+i*(width-.15)/4, .148, .46, .15, cream);
  for (const s of [-1, 1]) {
    slab.box(x-.58, y+.49, z+s*(width/2-.075), 1.12, .82, .14, cream);
    b.put(x-.85, y+.88, z+s*width*.29, .75, .63, 1.31, 0x477e60, 'rock');
    b.put(x-.85, y+1.05, z+s*width*.24, .57, .42, .76, 0x719a57, 'rock');
  }
}

function shop(b: Scenery, slab: Concrete, left: number, right: number, x: number, roof: number,
              wall: number, paint: number, style: Style) {
  const width = right-left, z = (right+left)/2, deep = 6.7;
  slab.box(x+deep/2, roof/2, z, deep, roof, width, wall);
  storefront(b, x, z, width, paint, style);
  const floors = roof > 7 ? 2 : 1, level = (roof-3.2)/floors;
  const height = Math.min(1.69, level-.32);
  for (let j = 0; j < floors; j++) {
    const y = 3.2 + (j+.49)*level;
    for (const i of [-1, 0, 1]) {
      const pane = z + i*width*.303, w = width*.206;
      const color = (Math.floor(z)+j+i)%3 === 0 ? 0xfcb386 : glass;
      b.put(x-.045, y, pane, .16, height, w+.22, cream);
      b.put(x-.119, y, pane, .085, height-.21, w, color);
      b.put(x-.17, y, pane, .095, height-.16, .103, slate);
      if (Math.abs(z) < 32) {
        slab.box(x-.18, y-height*.485, pane, .36, .152, w+.43, cream);
        b.put(x-.16, y+height*.272, pane, .12, .097, w, slate);
      }
    }
    if (style === 'terrace') balcony(b, slab, x, 3.25+j*level, z, width-.49, paint);
  }
  slab.box(x+deep/2-.12, roof+.085, z, deep+.34, .2, width-.023, slate);
  slab.box(x+deep/2-.16, roof+.245, z, deep+.48, .13, width-.041, cream);
  if (style === 'deco') {
    for (let i = 0; i < 3; i++) {
      b.put(x+.59, roof+.42+i*.25, z, 1.51+i*.08, .29, width*(.74-i*.2), wall);
    }
    for (const s of [-1, 1]) {
      b.put(x-.15, (roof+3.6)/2, z+s*width*.143, .34, roof-2.91, .22, cream);
      b.put(x-.18, (roof+3.34)/2, z+s*width*.464, .41, roof-3.12, .32, paint);
    }
    b.put(x-.21, roof+.93, z, .12, .13, width*.35, paint);
  } else if (style === 'gable') {
    // One projecting dormer with a round attic window above the central bay.
    const rise = 1.36;
    b.put(x+1.66, roof+.14, z, 3.28, rise*Math.SQRT2, rise*Math.SQRT2, wall,
      'box', pitch(Math.PI/4));
    for (const s of [-1, 1]) {
      const tilt = pitch(s*Math.PI/4);
      b.put(x+1.44, roof+.79, z+s*.71, 3.86, .19, 2.16, paint, 'box', tilt);
      b.put(x-.5, roof+.79, z+s*.71, .17, .13, 2.16, cream, 'box', tilt);
    }
    b.put(x-.08, roof+.688, z, .73, .29, .73, cream, 'round', axle);
    b.put(x-.21, roof+.688, z, .49, .14, .49, glass, 'round', axle);
  }
}

export function boardwalkTown(b: Scenery, slab: Concrete) {
  esplanade(b, slab);
  parkedCar(b, -30.2, 0x648f9e);
  parkedCar(b, -3.72, coral);
  parkedCar(b, 10.59, lagoon, true);
  parkedCar(b, 22.4, 0xd98160);
  for (const [z, height, lean] of [[-33, 6.9, -.87], [-19, 5.22, .71], [-5.97, 6.2, -.55],
    [8, 5.89, .69], [18.89, 6.74, -1.04], [31.65, 5.7, .65]]) palm(b, z, height, lean);

  // Stepping the roofline down towards the pier leaves a band of dusk sky.
  // Keep the taller hotel terraces at the outer corners of the low camera.
  shop(b, slab, -47, -39, 35.52, 8.4, 0xca9887, slate, 'terrace');
  shop(b, slab, -39, -31, 35.19, 5.9, 0x9cbac0, lagoon, 'deco');
  shop(b, slab, -31, -23.7, 35.63, 5.38, 0xd4ad9b, coral, 'gable');
  shop(b, slab, -23.7, -15.28, 35.34, 8.1, 0x9bbebc, 0x35687f, 'terrace');
  shop(b, slab, -15.28, -6.76, 35.8, 5.54, 0x829eac, 0x37657b, 'deco');
  shop(b, slab, -6.76, -.35, 35.33, 5.09, 0xe2bfaa, lagoon, 'gable');
  shop(b, slab, -.35, 7.65, 35.57, 5.84, 0x83c2b9, coral, 'terrace');
  shop(b, slab, 7.65, 15.74, 35.2, 5.63, 0xe19179, 0x356682, 'deco');
  shop(b, slab, 15.74, 23.38, 35.72, 5.48, 0x8eafce, lagoon, 'gable');
  shop(b, slab, 23.38, 30.89, 35.4, 8.45, 0xe1b69f, coral, 'terrace');
  shop(b, slab, 30.89, 39.2, 35.78, 5.66, 0x88b7ac, slate, 'deco');
  shop(b, slab, 39.2, 47, 35.42, 8.51, 0xc89087, lagoon, 'terrace');
}
