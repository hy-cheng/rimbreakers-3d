import { Color, type Object3D, type Texture } from 'three';
import type { HomeClub } from './homeCourt';
import { addFan, fanBank } from './arenaFans';
import { Stage, banners, stands, pi, sides } from './venueStage';
import { openGym, campus, campusSky, mapleLeaves } from './retroGymCampus';
import { schoolAtlas, SchoolPrint } from './retroGymPrint';
import { endWall } from './retroGymEnd';
import { gymSeats } from './retroGymSeats';

export function retroGym(s: Stage, root: Object3D, club?: HomeClub, panorama?: Texture) {
  const wine = club ? new Color(club.color).multiplyScalar(.3).getHex() : 0x832437;
  openGym(root);
  banners(s, true, club);
  stands(s, true, club);
  const atlas = schoolAtlas(s.random,club);
  const leaves = mapleLeaves(s.random);
  campusSky(s.group,panorama);
  gymSeats(s,atlas,wine,!!club);

  for (const side of sides) {
    // The windows open onto real rooms and the playing fields. Hide
    // the whole return together if the camera goes behind the wall.
    const end = new Stage(s.clock);
    const print = new SchoolPrint(end,atlas);
    campus(end,print,side,leaves);
    endWall(end,print,side,wine);
    print.mount();
    end.finish(false,false);
    end.group.name = side>0 ? 'Retro Gym / trophy lobby' : 'Retro Gym / training room';
    fanBank(s.group,'x',side*17.5).add(end.group);

    // Leave the support clear for the camera and painted net.
    s.wall(side*17.5,0,-side*pi/2);
    const baseline=fanBank(s.group,'x',side*13.64);
    for(const k of sides) {
      const p=s.point(5.42*k,0,3.86);
      addFan(baseline,'press',side>0 ? (k>0?7:9) : (k>0?1:5),p.x,p.y,p.z,-side*pi/2,
        1.09,.94,k>0,0xffebdf);
      s.shadow(5.42*k,0,3.86,1.39,.78,baseline);
    }
  }
}
