import {cast,type Portrait} from './cast';
import type {Brush} from './sculpt';

// Six upper and lower points along each painted lid. The gaze, blink,
// pupil clips and lash extensions evaluate the same contour at every yaw.
type Features={
  lids:number[][];brow:Brush[];iris:[number,number,number,number];
  corners:[number,number];tilt:number;lash:number;tail:[number,number];lidTint:string;
};
const mina:Features={
  lids:[[-2.31,-2.31],[-1.95,-2.565],[-1.727,-2.628],[-1.636,-2.565],[-1.626,-2.42],[-1.745,-1.745]],
  brow:[[.62,-.968,0],[.89,-.93,.074],[1.56,-.768,.061],[2.47,-.61,.055],[3.18,-.59,.031],[3.44,-.65,.001]],
  iris:[2.073,-2.098,.621,.704],corners:[.827,3.714],
  tilt:.17,lash:.163,tail:[.56,.233],lidTint:'#925249'
};
const camille:Features={
  lids:[[-2.274,-2.274],[-1.94,-2.531],[-1.784,-2.566],[-1.72,-2.52],[-1.695,-2.397],[-1.912,-1.912]],
  brow:[[.53,-1.05,.003],[1.04,-.898,.055],[1.87,-.693,.054],[2.62,-.542,.044],[3.19,-.594,.021],[3.5,-.708,0]],
  iris:[2.133,-2.047,.637,.66],corners:[.849,3.738],
  tilt:.102,lash:.141,tail:[.553,.291],lidTint:'#866576'
};
const soraia:Features={
  lids:[[-2.45,-2.45],[-1.881,-2.635],[-1.594,-2.69],[-1.512,-2.607],[-1.574,-2.415],[-1.804,-1.804]],
  brow:[[.674,-1.169,.001],[1.092,-.911,.081],[1.76,-.669,.088],[2.317,-.526,.064],[3.009,-.537,.031],[3.613,-.682,.002]],
  iris:[2.068,-2.04,.594,.71],corners:[.805,3.642],
  tilt:.19,lash:.166,tail:[.463,.238],lidTint:'#854344'
};
export const features=(style?:Portrait)=>style===cast.mina?mina:
  style===cast.camille?camille:style===cast.soraia?soraia:undefined;
