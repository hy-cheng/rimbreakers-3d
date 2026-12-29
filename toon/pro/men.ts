import type { Material } from 'three';
import type { Fasten } from '../heads/mane';
import { portrait, type Fit, type Man } from '../heads/men/portraits';
import type { Sculpt } from '../heads/sculpt';
import { dress } from './men/styles';

// The existing portrait key supplies the beard, crease and expression
// family. Fit the actual bone planes and moving eyelids to each portrait.
function fit(family:Man, cut:Fit['cut'], nose:Fit['nose'], lid:Fit['eyes']['lid'],
  brow:Fit['eyes']['brow'], smile:Fit['mouth']['smile'], call=false) {
  const effort:Fit['mouth']['effort']=[smile[0]*.89,-4.85,call?1.58:.67,-.04,0];
  return {family, shape:{cut,nose,eyes:{lid,brow},mouth:{smile,effort,call}}};
}

const faces={
  marcel:fit('bo',[4.17,3.53,1.24,-7.41,5.19],[-3.75,1.11,.48],
    [.9,3.59,-2.08,.54,.73,.36],[-1.28,-.45,-.79,.7,.24,-.085],[1.62,-4.98,.32,.2,.15]),
  ellis:fit('bo',[4.13,3.44,1.22,-7.56,5.22],[-3.82,1.18,.43],
    [.93,3.55,-2.05,.46,.71,.36],[-1.15,-.39,-.84,.68,.224,.06],[1.49,-5.09,.094,.15,-.141]),
  keon:fit('kai',[4.08,3.25,1,-7.14,4.93],[-3.71,.99,.39],
    [.81,3.6,-2.13,.37,.89,.415],[-1.04,-.35,-.79,.72,.237,.099],[1.67,-4.89,.095,.226,.138],true),
  isaiah:fit('malik',[4.33,3.88,1.77,-7.58,5.42],[-3.86,1.12,.565],
    [.92,3.61,-2.09,.28,.77,.39],[-.99,-.49,-.88,.68,.27,.025],[1.72,-5.04,.14,.18,-.049],true),
  damon:fit('teo',[4.29,3.89,1.69,-7.51,5.38],[-3.84,1.22,.52],
    [.9,3.53,-2.04,.32,.695,.34],[-1.23,-.53,-.81,.72,.28,-.046],[1.39,-5.08,.07,.014,.023]),
  elias:fit('kai',[4.03,3.18,.92,-7.21,4.89],[-3.72,1.06,.35],
    [.844,3.56,-2.043,.57,.806,.386],[-1.23,-.4,-.81,.712,.197,.111],[1.635,-4.91,.094,.185,.176]),
  royce:fit('kai',[4.18,3.6,1.39,-7.38,5.21],[-3.83,1.03,.535],
    [.894,3.6,-2.088,.52,.796,.37],[-1.24,-.42,-.83,.735,.249,-.103],[1.77,-4.88,.8,.187,.163],true),
  trey:fit('kai',[4.061,3.21,.95,-7.245,4.987],[-3.735,1.085,.4],
    [.836,3.625,-2.081,.684,.921,.399],[-1.297,-.43,-.851,.687,.221,.108],[1.385,-5.074,.08,.073,.088],true),
  darius:fit('bo',[4.251,3.779,1.524,-7.469,5.343],[-3.8,1.12,.478],
    [.91,3.57,-2.026,.469,.733,.364],[-1.29,-.42,-.705,.734,.253,-.041],[1.49,-5.124,.089,.094,.101]),
  lennox:fit('kai',[4.133,3.21,1.067,-7.39,5.026],[-3.831,1.09,.427],
    [.901,3.587,-2.07,.475,.738,.387],[-1.25,-.53,-.831,.713,.202,.086],[1.64,-4.946,.367,.209,-.156]),
  des:fit('teo',[4.365,3.936,1.81,-7.61,5.45],[-3.862,1.186,.575],
    [.94,3.611,-2.14,.315,.829,.398],[-1.087,-.5,-.83,.69,.263,-.068],[1.896,-4.876,.883,.197,.08],true),
  quinn:fit('bo',[4.175,3.465,1.25,-7.35,5.195],[-3.75,1.068,.47],
    [.877,3.61,-2.09,.47,.823,.392],[-1.144,-.461,-.759,.719,.245,.067],[1.812,-4.889,.974,.19,.095],true),
  mateo:fit('bo',[4.1,3.374,1.115,-7.447,5.21],[-3.805,1.15,.383],
    [.918,3.56,-2.08,.592,.721,.367],[-1.345,-.476,-.83,.72,.224,-.033],[1.383,-5.111,.08,.012,-.136])
};
export type ProMan=keyof typeof faces;

function fitted(id:ProMan){
  return (scalp:Sculpt,hair:Sculpt,anchor:Fasten,skin:string,_material:Material)=>{
    const {family,shape}=faces[id];
    const form=portrait(family,scalp,skin,id==='damon'||id==='des'?{...shape,crownScale:.736}:shape);
    dress(id,hair,anchor,form,skin);
  };
}

export const menHeads={
  marcel:fitted('marcel'),ellis:fitted('ellis'),keon:fitted('keon'),isaiah:fitted('isaiah'),
  damon:fitted('damon'),elias:fitted('elias'),royce:fitted('royce'),trey:fitted('trey'),
  darius:fitted('darius'),lennox:fitted('lennox'),des:fitted('des'),quinn:fitted('quinn'),mateo:fitted('mateo'),
};
