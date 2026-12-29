import { Group, type Object3D } from 'three';
import { staticVenueView } from './staticVenueView';
import type { Artwork } from './arenaFans';
import { dryConcrete } from './coastConcrete';
import { wireMap } from './beachDetail';
import { oceanWalk } from './beachWalk';
import { weightYard } from './beachGym';
import { coastline } from './beachCoast';
import { BeachPeople } from './beachPeople';
import { recreation } from './beachRec';
import { park } from './beachPark';
import { beachSun } from './beachSun';

// The shore runs parallel to the long axis. Broadcast looks inland over the
// weight pen. The two Action views look along the promenade in opposite directions.
export function buildVenue(scene:Object3D,art:Artwork) {
  const root=new Group();
  root.name='Iron Tide';
  scene.add(root);
  const finish=dryConcrete(),links=wireMap(),people=new BeachPeople('musclebeach-locals');
  const lifters=new BeachPeople('musclebeach-lifters');
  oceanWalk(root,art,finish,people);
  weightYard(root,finish,links,people,lifters);
  recreation(root,finish,links);
  park(root,finish,people);
  coastline(root,people);
  beachSun(root);
  people.mount(art);
  lifters.mount(art);
  return staticVenueView(root);
}
