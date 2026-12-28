import type {Pair} from './pairs';

export type Brush=CanvasRenderingContext2D;
export const ink='#170F25A8',glint='#FFF7EE99',shadow='#27172D52';
export const paper='#FFFDF8',bone='#FFF0D9',navy='#262E59';
// Cross sections through the heel, throat and upturned toe. Front and
// side details have separate charts, so a badge never smears down the vamp.
export const chart={width:32,height:16,left:8,top:11.5,tongue:14.4,stay:18.1,toe:16.81};
export function pen(c:Brush){
  function fill(color:string,d:string){
    c.fillStyle=color;c.fill(new Path2D(d));
  }
  function line(color:string,w:number,d:string){
    c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));
  }
  function panel(color:string,d:string){
    fill(color,d);line(ink,.09,d);
  }
  function stitch(d:string,color=glint){
    c.setLineDash([.15,.125]);line(color,.061,d);c.setLineDash([]);
  }
  function dot(x:number,y:number,r:number,color:string){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  return {fill,line,panel,stitch,dot};
}

// The outer mudguard returns over the toe, leaving a narrow inset of
// the box visible above its stitched edge. The toe is also seen from above.
export function cap(c:Brush,color:string,high=false){
  const {panel,stitch,fill,line}=pen(c);
  const rim=high?
    'M4.23 1.26 Q4.47 3.82 6.17 4.26 Q7.01 4.46 8.47 4.02 L11 3.79':
    'M4.53 1.26 Q4.62 3.48 6.32 3.91 Q6.99 4.12 7.79 3.73 Q9.12 3.47 11 3.53';
  panel(color,rim+' L11 1.13Z');
  c.save();c.translate(.09,-.17);stitch(rim);c.restore();
  line(shadow,.115,'M5.17 2.24 Q6.51 2.58 8.63 2.48 L10.51 2.98');
  fill('#FFF9EE40','M6.19 3.56 Q6.92 3.87 7.65 3.56 L8.15 3.33 Q7.25 3.52 6.19 3.56');
}

export function padded(c:Brush,color:string,lip:string){
  const {panel,line,stitch}=pen(c);
  const scoop='M-7.62 5.79 L-3.59 5.81 Q-2.52 5.78 -1.59 5.19 Q-.84 4.64 .04 5.51 L2.51 7.45';
  panel(color,scoop+' L3.33 9.28 L-7.62 9.28Z');
  c.save();c.translate(0,.24);stitch(scoop);c.restore();
  const top='M-7.62 7.13 L-3.6 7.14 C-2.34 7.05 -1.69 5.89 -.87 6.26 Q.12 6.76 1.73 7.45 L3.52 8.45';
  panel(lip,top+' L3.5 9.37 L-7.62 9.37Z');
  c.save();c.translate(0,.12);line('#FFFCFA55',.12,top);c.restore();
}

type Heel='webbing'|'sewn'|'chevron'|'counter';
export function heel(c:Brush,base:string,edge:string,mark:string,cut:Heel='webbing'){
  const {panel,fill,line,stitch}=pen(c);
  // Both sides meet on the back meridian. Follow its forward rake
  // from the bottom of the counter to the top of the ankle padding.
  if(cut==='sewn'){
    // A flush backstay, with its two rows of thread turned under the cuff.
    panel(base,'M-7.53 1.64 L-5.88 1.59 Q-5.1 3.54 -5.03 5.34 L-4.79 7.13 L-7.57 7.12Z');
    stitch('M-6.02 2.01 Q-5.23 4.67 -5.09 6.97');
    line(ink,.09,'M-6.78 2.07 Q-6.53 4.22 -5.55 7.15');
    panel(mark,'M-7.46 5.31 Q-5.01 5.67 -3.77 6.62 L-3.97 7.5 Q-4.85 6.78 -7.44 6.42Z');
    line(edge,.17,'M-7.33 5.54 Q-5.99 5.63 -4.68 6.33');
    return;
  }
  if(cut==='chevron'){
    panel(base,'M-7.41 1.72 L-4.84 1.66 Q-4.59 2.32 -3.47 3.71 L-4.8 5.13 L-7.29 5.48Z');
    panel(edge,'M-7.47 3.3 Q-5.82 3.27 -3.78 5.4 L-3.71 6.33 L-6.3 4.66 L-7.41 4.72Z');
    stitch('M-7.54 3.01 Q-5.9 2.96 -4.2 4.54');
    panel(mark,'M-7.46 5.27 L-6.09 5.38 L-4.74 6.22 L-4.68 7.11 L-5.93 6.46 L-7.66 6.39Z');
    return;
  }
  if(cut==='counter'){
    // Low molded heel clip. Leave the quarter design visible above it.
    panel(base,'M-7.55 1.66 L-3.92 1.76 L-2.84 2.43 L-3.68 3.99 Q-4.68 4.97 -7.53 5.24Z');
    panel(edge,'M-7.57 3.63 L-5.32 3.85 Q-4.59 3.91 -3.07 2.63 Q-3.42 3.64 -4.18 4.11 Q-5.27 4.78 -7.62 4.59Z');
    line(glint,.118,'M-7.66 4.59 Q-5.27 4.78 -4.18 4.11');
    fill(mark,'M-7.16 2.32 Q-5.1 2.37 -4.32 2.16 L-4.98 2.97 L-7.51 3.12Z');
    return;
  }
  panel(base,'M-7.64 3.12 L-6.33 3.2 Q-5.65 3.27 -5.49 4.25 L-4.9 8.72 L-7.64 8.72Z');
  stitch('M-7.2 3.4 L-6.27 3.45 Q-5.89 3.53 -5.68 4.46 L-5.14 8.41');
  line(edge,.18,'M-7.05 5.06 L-5.63 5.2 M-7.07 5.45 L-5.56 5.61');
  fill(mark,'M-7.51 6.07 L-6.02 6.2 L-5.51 8.22 L-7.51 8.23Z');
  line(glint,.1,'M-6.72 6.17 L-6.14 6.24 L-5.8 7.68');
}

export function front(c:Brush,d:Pair,id:string){
  const {cut,badge,shoe:[dark,base,trim],facing,tongue}=d;
  const {line,panel,fill,stitch,dot}=pen(c);
  c.save();c.translate(chart.tongue,0);
  c.fillStyle=tongue;c.fillRect(-2.54,3.55,5.08,7.83);
  // Leather under the crossing ribbons turns darker where it is recessed.
  const channel='M-1.61 4.19 L-1.46 7.87 Q0 8.59 1.46 7.87 L1.61 4.19Z';
  fill(cut==='gi'||cut==='office'||cut==='ren'?'#58475C74':
    cut==='witch'?'#776871':cut==='paloma'?'#AF947C':cut==='reina'?'#9B2B33':cut==='street'&&id!=='kitt'&&id!=='drew'&&id!=='reef'?'#EC6E16':'#140E2558',channel);
  line('#140B2266',.095,'M-1.48 4.38 Q0 4.57 1.48 4.38 M-1.31 7.89 Q0 8.45 1.31 7.89');
  const tongueEdge='M-1.37 7.71 Q-1.7 10.37 -1.34 10.53 Q0 10.87 1.34 10.53 Q1.7 10.37 1.37 7.71';
  line(ink,.19,tongueEdge);
  stitch('M-1.24 8.03 Q-1.56 10.04 -1.22 10.37 Q0 10.67 1.22 10.37 Q1.56 10.04 1.24 8.03');
  const patch='M-.64 8.24 L-.98 10.77 L.98 10.77 L.64 8.24Z';
  switch(badge){
    case 'star':
      panel(d.hardware,'M0 10.53 L.29 9.79 L1.11 9.77 L.47 9.22 L.69 8.42 L0 8.88 L-.69 8.42 L-.47 9.22 L-1.11 9.77 L-.29 9.79Z');
      fill('#FFFFFF85','M0 10.28 L.03 9.53 L-.77 9.69 L-.21 9.7Z');
      break;
    case 'bolt':
      panel(d.hardware,'M.18 10.58 L-.78 9.24 L-.13 9.28 L-.37 8.37 L.82 9.83 L.09 9.77 L.67 10.58Z');
      break;
    case 'hourglass':
      panel(d.hardware,'M-.83 10.35 L.83 10.35 L.31 9.43 L.78 8.51 L-.78 8.51 L-.32 9.43Z');
      fill(dark,'M-.41 10.11 L.42 10.11 L.03 9.52Z M-.42 8.71 L.02 9.32 L.42 8.71Z');
      line('#FFF2CAAA',.085,'M-.59 10.27 L.52 8.63');
      break;
    case 'shield':
      if(cut==='work')panel(base,patch);
      if(cut==='security'){
        panel(navy,'M-.69 9.31 L-.89 10.77 L.89 10.77 L.69 9.31Z');
        panel(d.hardware,'M-.96 9.96 Q0 9.71 .96 9.96 L.76 9.11 Q.67 8.68 0 8.48 Q-.67 8.68 -.76 9.11Z');
        line(shadow,.09,'M-.57 9.59 Q0 9.43 .57 9.59 M-.32 9.21 L0 8.88 L.32 9.21');
      }else{
        panel(cut==='work'?bone:d.hardware,'M-.46 10.1 Q0 10.26 .46 10.1 L.21 9 L0 8.86 L-.21 9Z');
        line(shadow,.09,'M0 9.01 L0 10.08');
      }
      break;
    case 'vee':
      if(cut==='street'){
        panel(base,'M-.82 7.76 L-1.13 10.86 L1.13 10.86 L.82 7.76Z');
        line(paper,.151,'M-.63 9.96 L-.27 9.76 L.03 9.08 L.63 10.04');
        break;
      }
      panel(cut==='cheer'?dark:cut==='vivi'?base:trim,patch);
      line(cut==='cheer'?d.hardware:paper,.215,'M-.43 9.97 L-.04 9.02 L.46 10.06');
      break;
    case 'stripe':
      panel(cut==='pit'&&id==='zola'?'#1B788D':cut==='weights'?dark:paper,
        'M-.29 8.18 L-.46 10.89 L.46 10.89 L.29 8.18Z');
      if(cut==='weights'||cut==='pit'||cut==='idris')dot(0,9.66,.16,cut==='weights'?d.hardware:glint);
      break;
    case 'split':
      if(cut==='lad'){
        if(id==='shin')panel(trim,patch);
        else fill(trim,'M-1.88 7.59 L-.81 8.02 L-.54 11 L-1.91 11Z M1.88 7.59 L.81 8.02 L.54 11 L1.91 11Z');
      }else if(cut==='paloma'){
        panel(trim,'M-.22 8.25 L-.38 10.86 L.68 10.86 L.45 8.25Z');
      }else{
        panel(cut==='kat'?base:paper,patch);
        if(cut==='kat')fill(bone,'M-.59 8.16 L-.86 10.92 L.86 10.92 L.59 8.16Z');
      }
      break;
    case 'tab':
      panel(cut==='lark'?bone:cut==='highLow'?dark:'#F4EEFF',patch);
      if(cut==='lark')dot(0,9.47,.22,'#A54147');
      if(cut==='highLow')line(d.hardware,.26,'M0 9 L0 10.37');
      break;
    case 'plain':
      if(cut!=='oxford')line('#FFFFFF91',.14,'M-.76 10.24 Q-.19 10.42 .49 10.27');
      break;
  }
  c.restore();

  // Mirror the two eyelet rows at their own seam, away from the badge.
  c.save();c.translate(chart.stay,0);
  c.fillStyle=facing;c.fillRect(.08,3.51,3.7,5.86);
  const stay='M1.33 4.13 Q1.89 6.09 1.38 8.39';
  line(ink,.19,stay);
  line(glint,.09,'M1.47 4.22 Q2.02 6.12 1.5 8.39');
  stitch('M1.98 4.2 Q2.24 6.34 1.97 8.18',cut==='oxford'?shadow:glint);
  if(cut==='gi'||cut==='cheer'||cut==='office')line(shadow,.095,'M2.19 4.23 L2.24 5.78 L2.13 8.41');
  if(cut==='rescue'||cut==='pit'){
    panel(dark,'M1.26 7.45 L2.89 7.26 L2.78 8.88 L1.46 8.62Z');
    line(glint,.11,'M1.42 7.58 L2.33 7.44 M1.55 8.22 L2.47 8.27');
    dot(1.89,7.87,.24,ink);dot(1.89,7.87,.17,d.hardware);dot(1.89,7.87,.081,dark);
  }
  c.restore();
}

// A highlight on the cap curves across the front, independent of the
// side panels. Use a separate chart so its ends don't reflect twice.
export function polished(c:Brush,d:Pair,id:string){
  const {fill,line,stitch}=pen(c),office=d.cut==='oxford';
  c.save();c.translate(chart.toe,0);
  c.fillStyle=office?'#211D20':'#28252C';c.fillRect(-4.56,-3.64,9.12,6.53);
  const edge=office?
    'M-3.89 1.45 Q-.31 .01 3.91 1.48':
    'M-3.69 1.64 Q-2.87 1.38 -2.32 .85 Q-.02 .38 2.36 .91 L3.77 1.65';
  fill(office?'#322C2D':'#433C40',edge+' L3.89 2.8 L-3.89 2.8Z');
  line('#100E16',.14,edge);
  c.save();c.translate(0,.18);stitch(edge,'#CBB9AD8F');c.restore();
  if(office){
    fill('#70636091','M-3.09 -.6 Q-2.03 .12 2.13 -.52 L.04 -.66 Q-2.07 -.16 -3.09 -.6');
    fill('#FFFBF2DA',id==='brick'?
      'M-2.78 -.49 Q-.84 -.02 .82 -.75 L-.22 -.91 Q-1.16 -.43 -2.78 -.49':
      'M-2.44 -.43 Q-.83 -.06 1.43 -.86 L.34 -.93 Q-1.1 -.44 -2.44 -.43');
  }else{
    fill('#EFE4DDC9','M-2.69 -.69 Q-1.21 -.16 -.38 -.28 L.14 -.47 L1.26 -.51 L2.03 -.88 Q.62 -.64 -.32 -.73 L-1.09 -.62Z');
    line('#FFF4EFD9',.113,'M-1.93 -.51 Q-.76 -.23 .02 -.5');
  }
  line('#FFE8D733',.092,'M-3.43 -.76 Q-.61 -1.64 3.46 -.79');
  c.restore();
}
