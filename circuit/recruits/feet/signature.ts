import type {AdditionalLook} from '../profiles';
import {cap,heel,padded,pen,shadow,glint,type Brush} from './leather';
import type {Pair} from './pairs';

type Last = [rise:number,padding:number,bow:number,sole:number];
// Collar, padding, free lace length and foam rise relative to the shared last.
export const lasts:Record<AdditionalLook,Last>={
  kitt:[.76,.11,-.18,.55], imani:[.48,.04,.35,.27], ro:[.25,.083,.43,.42],
  nae:[.83,.016,.21,-.16], zia:[-.58,.02,-.15,.36], indy:[-.48,.074,.39,.3],
  leni:[.36,.052,.29,.35], mako:[.72,.063,.34,.15], bly:[-.41,.047,.12,.45],
  jace:[-.7,-.036,.13,.22], andre:[1.06,.091,-.24,.46], rui:[-.51,.02,-.3,.61],
  drew:[.65,.122,.47,.57], taz:[.27,.02,-.32,.19], buzzer:[-.87,-.064,.05,-.17],
  super:[.88,.079,.22,-.08], skip:[-.9,-.035,.14,.13], reef:[.49,.036,.3,.16],
  flip:[.21,-.03,.06,.12], facet:[-.22,.035,-.22,.24], cue:[-.69,-.056,.22,.02],
  fader:[.91,.07,-.05,.18], trip:[-.64,-.035,-.21,.15], relay:[.78,.08,-.12,.28],
};

export function signature(c:Brush,d:Pair,id:AdditionalLook){
  const {panel,line,stitch,fill,dot}=pen(c);
  const [dark,base,trim,lace]=d.shoe;
  const low=lasts[id][0]<0,ivory='#FFF4DA';
  const canvas=id==='nae'||id==='buzzer'||id==='super'||id==='mako';
  const patrol=id==='trip'||id==='relay'||id==='fader';
  c.fillStyle=dark;c.fillRect(-7.82,.67,18.92,8.9);
  if(!canvas)for(let j=0;j<5;j++)for(let i=0;i<13;i++){
    const x=-3.37+i*.57+(j%2)*.25,y=2.52+j*.61;
    dot(x,y,.089,shadow);dot(x,y+.058,.051,glint);
  }
  padded(c,dark,low?base:dark);
  panel(base,'M-7.66 1.4 L-7.65 4.66 Q-4.27 5.49 -3.26 5.16 Q-2.47 3.87 -.72 3.29 L-.33 1.43Z');
  stitch('M-5.84 4.73 Q-3.65 5.12 -3.45 4.84 Q-2.61 3.57 -.91 3.17');
  switch(id){
    case 'kitt':
      panel(trim,'M-4.53 5.42 L-2.82 6.72 L-.89 3.59 L2.22 6.83 L3.17 5.7 L-.63 1.58 L-1.64 1.77Z');
      panel(dark,'M-4.78 2.2 L-3.44 3.94 L-2.46 2.12 L.36 2.16 L1.49 1.32 L-4.49 1.3Z');
      line(trim,.24,'M-1.35 6.01 L.13 4.44 M2.62 2.14 L4.43 3.97');break;
    case 'drew':case 'ro':
      panel(id==='ro'?ivory:base,'M-4.3 4.48 Q-2.46 1.36 .22 3.53 L2.37 6.63 L3.24 5.5 Q1.31 1.52 -1.74 1.58 L-3.76 2.18Z');
      line(trim,.21,'M-4.17 3.86 Q-.79 -.21 2.75 5.14');
      if(id==='drew')for(let j=0;j<3;j++)line(base,.39,'M'+(-1.7+.69*j)+' 5.29 l.36 -1.3');
      else line(ivory,.29,'M-3.88 6.34 L-2.16 5.42 L-.33 6.41');break;
    case 'imani':case 'leni':case 'mako':
      panel(id==='leni'?trim:base,'M-4.28 6.21 L-1.99 5.45 L-.26 2.06 L-1.76 1.44 L-2.7 3.71 L-4.31 4.37Z');
      panel(id==='mako'?ivory:base,'M-2.63 4.83 Q-.84 2.73 2.57 6.26 L2.16 4.57 L3.69 4.21 L.03 2.67Z');
      if(id==='imani')line(ivory,.42,'M-3.67 3.65 L-1.03 2.21 L1.33 3.52');break;
    case 'zia':case 'rui':case 'bly':
      panel(base,'M-4.87 5.01 Q-2.7 5.56 .94 2.79 L4.13 1.54 L-.35 1.46Z');
      line(trim,id==='rui'?.24:.52,'M-4.17 2.16 Q-.52 2.89 2.51 5.78');
      line(id==='bly'?glint:base,.31,'M-3.11 1.63 Q-.22 2.41 2.66 4.84');
      if(id==='rui')line(lace,.21,'M-4.42 5.44 L-.47 3.32 L-.13 4.06 L2.29 2.24');break;
    case 'andre':case 'reef':case 'facet':case 'flip':
      panel(base,'M-3.65 6.06 L-1.58 4.33 L1.97 6.82 L2.84 6.04 L-1.29 2.57 L-3.09 3.93Z');
      line(trim,id==='flip'?.42:.18,'M-3.35 5.53 L-1.51 3.02 L2.18 5.91');
      if(id==='andre'||id==='facet')panel(trim,'M-4.16 2.64 L-2.39 2.82 L-.19 1.44 L-3.27 1.4Z');
      else stitch('M-3.13 2.62 L-.14 1.91 L2.77 4.42');break;
    case 'nae':case 'super':case 'buzzer':case 'skip':
      panel(id==='buzzer'||id==='skip'?base:trim,'M-4.43 3.38 Q-1.52 1.89 2.23 5.47 L2.71 4.67 L-.91 2.06 L-3.21 2.31Z');
      if(id==='super')line(ivory,.2,'M-4.36 6.61 L-2.3 6.54 L-1.22 5.88');
      if(id==='nae')line(ivory,.49,'M-3.18 5.34 L-1.03 3.8 L2.05 6.04');
      break;
    case 'cue':case 'fader':case 'trip':case 'relay':
      panel(patrol?base:dark,'M-4.43 5.36 L-2.02 3.45 L1.13 5.39 L3.16 2.75 L.76 1.44 L-3.7 1.39Z');
      line(id==='cue'?shadow:trim,.19,'M-4.13 5.23 L-2.19 3.11 L1.29 5.12');
      if(patrol)panel(id==='fader'?lace:trim,'M-5.63 4.67 L-2.41 1.52 L-5.77 1.57Z');
      if(id==='relay')line(trim,.17,'M-4.13 5.99 L-2.11 4.1 L.74 5.8');break;
    case 'jace':case 'indy':case 'taz':
      panel(base,'M-4.96 4.94 Q-1.82 6.03 3.71 2.12 L1.06 1.5 L-4.51 3.91Z');
      line(id==='taz'?base:trim,.28,'M-4.14 2.92 Q.09 2.1 2.89 5.27');
      if(id==='indy')stitch('M-3.06 4.27 L1.36 1.97');
      if(id==='jace')line(lace,.39,'M-2.09 5.06 L.38 2.93 L1.21 3.41');break;
  }
  cap(c,id==='leni'?trim:id==='imani'||id==='nae'||id==='cue'?base:dark,!low);
  if(!canvas)for(let i=0;i<6;i++)dot(6.5+i*.44,3.18-.08*i,.069,shadow);
  heel(c,dark,base,id==='drew'?dark:id==='kitt'?trim:base,low?'sewn':patrol?'chevron':id==='kitt'?'webbing':'counter');
  if(id==='kitt'||id==='rui'||id==='drew')fill(trim,'M5.2 1.34 Q6.1 2.79 9.27 2.01 L8.2 1.36Z');
}
