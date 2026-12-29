import type {Style} from '../style';
import * as sweeps from './sweeps';
import {superStyle,indy,skip,taz,trip,buzzer,reef,andre} from './crops';
import * as weaves from './weaves';
import * as waves from './waves';
export const newHair={...sweeps,...weaves,...waves,super:superStyle,indy,skip,taz,trip,buzzer,reef,andre} satisfies Record<string,Style>;
