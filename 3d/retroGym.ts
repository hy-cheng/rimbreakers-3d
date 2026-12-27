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

    // Short oak benches with a break at the padded support. Cut away
    // their legs and shadows with the fans, before the end rooms.
    const seats=new Stage(s.clock);
    const baseline=fanBank(s.group,'x',side*14.54);
    seats.wall(side*14.87,0,-side*pi/2);
    for(const k of sides) {
      seats.add(4.645*k,.428,0,5.46,.094,.426,0xb66e40);
      seats.add(4.645*k,.354,0,5.39,.061,.284,wine);
      for(const foot of [2.31,4.645,6.98]) seats.add(foot*k,.18,0,.11,.36,.327,0x392432);
      for(let j=0;j<8;j++) {
        const x=k*(2.23+.69*j);
        const p=seats.point(x,.005,.33);
        addFan(baseline,'bleachers',(3*j+3+side+2*k)%10,p.x,p.y,p.z,
          -side*pi/2-k*.17,1.24+seats.random()*.133,.89,seats.random()<.5,0xffebdf);
        seats.shadow(x,-.009,.25,1,.88);
      }
    }
    seats.finish(false,false);
    baseline.add(seats.group);
  }
}
