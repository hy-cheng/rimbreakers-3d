import {cast,type Portrait} from './cast';
import type {Brush} from './sculpt';

// The three original league portraits have individually inked brow profiles.
type Features={brow:Brush[]};
const mina:Features={
  brow:[[.62,-.968,0],[.89,-.93,.074],[1.56,-.768,.061],[2.47,-.61,.055],[3.18,-.59,.031],[3.44,-.65,.001]]
};
const camille:Features={
  brow:[[.53,-1.05,.003],[1.04,-.898,.055],[1.87,-.693,.054],[2.62,-.542,.044],[3.19,-.594,.021],[3.5,-.708,0]]
};
const soraia:Features={
  brow:[[.674,-1.169,.001],[1.092,-.911,.081],[1.76,-.669,.088],[2.317,-.526,.064],[3.009,-.537,.031],[3.613,-.682,.002]]
};
export const features=(style?:Portrait)=>style===cast.mina?mina:
  style===cast.camille?camille:style===cast.soraia?soraia:undefined;
