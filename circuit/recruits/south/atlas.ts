import type { Style } from '../style';
import { polish } from './scalp';

// Atlas keeps a bare dome. Two tapered glints follow the left-facing
// contour of the actual portrait, above the brow and the squared beard.
export const atlas:Style=({head,form})=>{
  polish(head,form,'#F6B77F');
  head.stroke([[-3.417,1.581,.002],[-3.236,2.411,.057],[-2.859,3.153,.101],
    [-2.493,3.647,.049],[-2.243,3.821,.003]],form.at(.046),'#E69D64',[.42,1,.087]);
};
