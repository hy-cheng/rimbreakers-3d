import {fill, line, type Ctx} from './ink';

// The muscle planes follow the anatomical outside of each arm. Clip the
// strokes into the skin between the cuff, compression sleeve and shoulder.
export function armPlanes(c:Ctx,id:string,back:boolean,low:number,high:number){
  const lifter=id==='tank'||id==='della'||id==='bram';
  const depth=id==='tank'?1:id==='bram'?.94:id==='della'?.89:id==='atlas'?.84:
    id==='koa'?.72:id==='mack'?.6:id==='chief'?.51:id==='caspian'||id==='shin'?.46:0;
  if(!depth||low>=high)return;
  c.save();
  c.beginPath();c.rect(-4,low,8,high-low);c.clip();
  c.globalAlpha=depth;
  const shadow='#66212D6F',light='#FFF5D960',edge='#45152C8F';
  if(!back){
    // Rounded deltoid and the crease into the axilla.
    fill(c,light,'M-2.48 76.71Q-1.05 80.36 1.74 78.91L.83 78.77Q1.59 78.43 1.82 77.57Q-.13 78.71-2.48 76.71Z');
    fill(c,shadow,'M-2.98 76.93Q-1.54 73.31 2.14 73.74Q-.04 73.21-.7 71.16L-.73 72.72Q-2.28 72.05-2.6 70.42Z');
    line(c,edge,.105,'M-2.57 73.29Q-2.03 71.68-.71 70.95M.06 73.49Q1.33 73.97 1.94 74.98');
    // The biceps rolls in toward the elbow, offset from the triceps.
    fill(c,shadow,'M2.18 72.11Q2.59 68.44 .28 65.12L.88 67.04Q-.46 65.06-1.79 64.84L-.63 64.17L-.86 63.39Q2.88 65.43 2.18 72.11Z');
    fill(c,light,'M-1.76 68.42Q-1.61 71.59 .64 72.37Q-.69 71.56-.8 69.67L-.89 70.42Z');
    if(lifter)line(c,edge,.115,'M1.72 68.11Q1.55 65.9-.17 64.64M-1.41 64.5Q-.55 64.33-.22 63.64');
    // Radial and ulnar planes end at different points on the wrist.
    fill(c,shadow,'M-2.29 62.32L-.49 63.07Q-1.48 59.25 .19 55.09Q-1.98 58.06-2.29 62.32ZM1.86 61.73Q.22 59.03 .24 55.91L1.24 58.11L1.02 57.01Q2.06 58.8 1.86 61.73Z');
    fill(c,light,'M-.12 61.33Q.55 62.62 1.54 62.88L.59 61.56L.85 61.83L-.37 59.38Z');
    line(c,edge,.085,'M-1.61 62.98Q-.39 62.87 .31 62.25M.97 59.13L.32 57.17');
  }else{
    fill(c,shadow,'M2.56 75.26Q1.79 72.84-.91 72.39Q-.35 71.38-.51 69.25Q.11 71.77 2.23 72.35ZM-1.96 70.2Q-1.99 67.1-.31 64.89L-.91 67.44L.17 66.79Q-1.09 69.1-1.96 70.2Z');
    fill(c,light,'M-.34 71.51Q.94 72.13 1.72 71.51L.14 70.55ZM1.43 69.7L.39 66.73L1.78 68.14Z');
    line(c,edge,.109,'M-1.44 69.22Q-.13 68.26 .25 66.13M-1.87 62.34Q-.79 64.07 .68 62.71');
    fill(c,shadow,'M1.8 61.28Q.08 59.23-.55 55.21L.63 57.87L.39 56.59Q1.33 57.81 1.8 61.28Z');
  }
  c.restore();
}

export function legPlanes(c:Ctx,id:string,back:boolean){
  const power=id==='tank'?1:id==='bram'?.92:id==='atlas'?.78:id==='koa'?.62:id==='mack'?.56:0;
  if(!power)return;
  c.save();c.globalAlpha=power;
  const shadow='#62212A69',light='#FFF2D85C';
  if(back){
    fill(c,shadow,'M-3.32 26.56Q-2.19 21.63-.91 21.25L-.23 18.02L.28 20.73Q2.53 20.51 3.71 25.99L1.62 23.41L2.4 25.83L.14 22.38L-.32 26.81L-.84 23.57Z');
    fill(c,light,'M-2.25 23.04Q-1.48 27.06-.25 27.93Q-1.03 25.6-2.25 23.04Z');
  }else{
    fill(c,shadow,'M-3.18 41.56Q-1.03 35.18 .69 34.15L-.81 33.23L-1.56 34.73L-2.09 34.18Q-3.58 37.42-3.18 41.56ZM4.01 44.9Q2.56 37.84 .86 35.72L1.34 37.87L.21 35.61Q2.11 36.35 3.97 40.33Z');
    fill(c,light,'M-1.89 44.79Q.37 45.76 2.47 43.38L.92 43.89L1.65 42.53Q.44 43.58-1.89 44.79Z');
    line(c,'#6F223575',.148,'M-2.54 41.88Q-1.33 37.11-.09 36.35M2.63 41.03Q1.67 37.12 .31 35.28');
    fill(c,shadow,'M-3.12 26.7Q-1.22 24.65-1.27 18.11Q-1.06 21.41-2.77 23.03ZM3.6 27.79Q1.33 25.39 1.1 20.16L2.61 23.27L2.24 21.76Q3.64 23.23 3.6 27.79Z');
    fill(c,light,'M.81 27.96Q2.67 26.03 1.56 24.32L1.36 25.57L.72 23.29Z');
  }
  c.restore();
}
