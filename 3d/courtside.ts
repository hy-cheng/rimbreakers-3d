import { type Object3D } from 'three';
import { addFan, fanBank as courtsideSection, mountFans, type Artwork } from './arenaFans';
export { courtsideSection };
export type { Artwork, Illustration } from './arenaFans';

export type CityVenue = 'cage' | 'projects' | 'penthouse';

export function addSpectator(group: Object3D, role: 'seated' | 'standing', index: number,
  x: number, y: number, z: number, yaw: number, height: number) {
  addFan(group, role === 'seated' ? 'stoop-seats' : 'block-crowd',
    index, x, y, z, yaw, height, .85);
}

function stands(root: Object3D, id: CityVenue) {
  if (id === 'penthouse') {
    const group = courtsideSection(root, 'z', -10.42);
    for (let i = 0; i < 5; ++i) {
      addFan(group, 'lounge', i, (i - 2) * 4, .544, -10.42, 0, [1.8, 1.71, 1.97, 1.69, 1.77][i]);
    }
    return;
  }

  let seed = id === 'cage' ? 47214 : 6224;
  const roll = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? Math.PI : 0;
    for (const back of [false, true]) {
      const chairs = !back && id === 'projects';
      const z = (id === 'cage' ? back ? 10.25 : 9.49 : back ? 10.33 : 8.81) * side;
      const group = courtsideSection(root, 'z', z);
      const count = chairs ? 24 : back ? 34 : 39;
      const width = chairs ? 23.6 : 26.3;
      // Keep neighbours distinct, including after a reshuffle.
      const history: number[] = [];
      for (let i = 0; i < count; ++i) {
        let pick: number;
        do { pick = Math.floor(roll() * 20); } while (history.includes(pick));
        history.push(pick);
        if (history.length > 13) history.shift();
        const index = pick % 10;
        const sheet = chairs ? (pick < 10 ? 'stoop-seats' : 'curbside')
                             : (pick < 10 ? 'park-crowd' : 'block-crowd');
        const cheering = sheet === 'block-crowd' && [0, 4, 6, 8].includes(index);
        const height = (chairs ? 1.32 : cheering ? 1.99 : 1.69) + .21 * roll();
        const x = width * (i / (count - 1) - .5) + (roll() - .5) * .16;
        addFan(group, sheet, index, x, 0, z + (roll() - .5) * .27,
          yaw, height, (back ? .61 : .83) + roll() * .16, roll() > .5);
      }
    }
  }
}

export function mountCourtside(root: Object3D, id: CityVenue, art: Artwork) {
  stands(root, id);
  return mountFans(root,id,art);
}
