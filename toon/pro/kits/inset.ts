import type {Colors, ProId} from '../../roster';

// Left and right ribs wrap at different copies of the vest seam. Print
// both halves together so their binding remains a single continuous line.
const cuts={
  trey:'wake',darius:'wake',aya:'wake',
  lennox:'court',bia:'court',des:'court',
  anika:'slash',quinn:'slash',mateo:'slash',
  marcel:'sweep',ellis:'sweep',keon:'sweep',
  suki:'bolt',isaiah:'bolt',mara:'bolt',
  nia:'wire',damon:'wire',elias:'wire',
  ines:'wave',royce:'wave',yuna:'wave',
} satisfies Record<ProId,string>;

type Brush={
  paint:(d:string,fill:string,stroke?:string,width?:number)=>void;
  line:(d:string,col:string,w?:number)=>void;
};
export function proInset(id:ProId,leg:boolean,c:Colors,trim:string,{paint,line}:Brush){
  const field=c.secondary;
  switch(cuts[id]){
    case 'wake':
      paint(leg?'M-1.5 60L-3.5 48L-2.4 49L0 55L2.4 49L3.5 48L1.5 60Z':
        'M-2.7 76Q-3.4 71-.7 68L-1.6 67L-1 61H1L1.6 67L.7 68Q3.4 71 2.7 76Z',field,trim,.28);
      paint(leg?'M-.6 60L-1.65 53L0 56L1.65 53L.6 60Z':'M-1.4 75L0 68.7L1.4 75Z',c.primary);
      break;
    case 'court':
      paint(leg?'M-1.3 61L-3.1 49L0 51L3.1 49L1.3 61Z':
        'M-2.2 75L-3.38 70L-1.6 67L-1.46 61H1.46L1.6 67L3.38 70L2.2 75Z',field,trim,.38);
      line(leg?'M-2.5 56L0 58L2.5 56':'M-2.79 69L0 67.65L2.79 69',trim,.34);
      break;
    case 'slash':
      paint(leg?'M-1.1 61L-3.6 49L0 50L3.6 49L1.1 61Z':
        'M-3.1 76L-1.3 69L-1.1 61H1.1L1.3 69L3.1 76Z',field,trim,.39);
      break;
    case 'sweep':
      for(const sign of [-1,1]){
        const x=(v:number)=>v*sign;
        paint(leg?'M0 60Q'+x(2.7)+' 55 '+x(2.9)+' 48Q'+x(1.26)+' 53 0 54Z':
          'M0 75Q'+x(1.26)+' 72 '+x(3.41)+' 68Q'+x(1.02)+' 67 0 69L'+x(1.5)+' 61H0Z',field);
      }
      break;
    case 'bolt':
      paint(leg?'M-1.4 61L-3.5 56L-1.8 55L-4.3 49L0 52L4.3 49L1.8 55L3.5 56L1.4 61Z':
        'M-2.6 76L-1 70L-3.8 69L-1.2 61H1.2L3.8 69L1 70L2.6 76Z',field,trim,.47);
      break;
    case 'wire':
      paint(leg?'M-1.1 61L-2.67 49L0 52L2.67 49L1.1 61Z':
        'M-.94 76L-1.47 71L-.54 67L-.69 61H.69L.54 67L1.47 71L.94 76Z',field);
      line(leg?'M0 60L0 51':'M0 75L0 61',c.primary,leg?1.52:.52);
      break;
    case 'wave':
      paint(leg?'M-1.31 61C-1.17 56 -3.51 54 -2.75 48H2.75C3.51 54 1.17 56 1.31 61Z':
        'M-2.88 76Q-1.05 70 -2.83 67L-1.37 61H1.37L2.83 67Q1.05 70 2.88 76Z',field,trim,.38);
  }
}
