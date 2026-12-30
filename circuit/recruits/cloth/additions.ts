import {lockstitch,weave} from '../../needlework';
import type {Body} from '../../../toon/roster';
import {band,bar,both,clip,dot,fill,line,twill,type Ctx} from './ink';
import {white,cream,ink,type Pattern} from './design';

const seam='#140D285C',light='#FFF7DC80';
// Print the pocket mouth and return under the raised zipper. The
// centre is open all the way down to the elastic on the front.
function trackShell(c:Ctx,p:Pattern,back:boolean){
  const collar='M-9 75.81Q0 72.43 9 75.81';
  if(back){
    weave(c,collar+'V82H-9Z','shell');
    lockstitch(c,collar,0,.12);
    fill(c,'#16112653','M-7.8 75.5Q0 73.1 7.8 75.5L4.8 74.2L5.6 74.72Q0 72.73-7.8 75.5Z');
  }
  both(c,()=>{
    if(!back){
      const mouth='M4.79 67.4L8.46 65.2L8.28 64.3L4.35 66.53Z';
      line(c,'#130D20A8',.39,mouth);
      fill(c,p.team?.shadow??'#251F2B',mouth);
      line(c,'#FEF2D658',.123,'M4.61 66.6L8.18 64.58');
      lockstitch(c,'M4.87 67.25L8.32 65.21',0,-.098);
      line(c,'#110F21A1',.15,'M4.66 67.22l-.27-.54M8.44 65.16l-.16-.67');
      lockstitch(c,'M6.32 78Q7.42 74.9 5.76 69.12M4.07 65L2.84 61',.112,0);
    }
    const start=back?0:3.23;
    for(let i=0;i<28;i++){
      const x=start+i*.332;
      line(c,'#130B2361',.123,`M${x} 60.25l.18 1.48`);
      line(c,'#FFEED241',.071,`M${x+.12} 60.31l.18 1.36`);
    }
    lockstitch(c,`M${start} 61.88Q6.2 62.08 10 61.56`,0,.106);
  });
}

// Loose loops follow the actual cut, including the return beneath the
// arm. Vary their length and pitch to avoid a row of printed stripes.
function rawEdge(c:Ctx){
  const cut='M5.16 81Q4.66 70 9.6 68';
  lockstitch(c,cut,-.23,0);
  line(c,'#4E3D2A88',.126,'M4.9 81Q4.4 70 9.47 67.77');
  for(let i=0;i<54;i++){
    const t=(i+.33)/54,k=1-t;
    const x=k*k*5.16+2*k*t*4.66+t*t*9.6,y=k*k*81+2*k*t*70+t*t*68;
    const span=.13+.29*Math.sin(i*2.4)**4;
    const dx=span*(1-.56*t),dy=span*t;
    line(c,i%5?cream:'#DCC5A2',.091,`M${x-.068} ${y+.039}q${dx} ${dy+.11} ${dx+.08} ${dy-.142}`);
  }
}

export function warmup(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  const {edge,accent,shirt}=p;
  const neck=back?'M-4 81Q0 77 4 81':'M-4 81Q0 71.35 4 81';
  const vest=b.mens?'M7 82C10 78 6.2 75 11 71':'M5.5 82Q5.3 72.7 9.6 72';
  if(id==='mako')return;
  if(id==='kitt'||id==='leni'||id==='bly'||id==='indy'){
    twill(c,'#25123223',.23);
    if(id==='kitt')trackShell(c,p,back);
    if(id==='kitt'&&!back){
      const open='M-4.6 82Q-7.1 72-2.1 60H2.1Q7.1 72 4.6 82Z';
      fill(c,b.skin,open);
      clip(c,open,()=>{
        both(c,()=>{
          fill(c,accent,'M.22 69Q.6 73 3.1 76L6 72V69Z');
          line(c,'#817539',.22,'M0 69Q.3 73 3.1 77L6 72');
        });
        band(c,'#849E22',68.65,.46);
        line(c,seam,.21,'M0 62.7l.14-.6');
      });
      line(c,ink,.6,open);line(c,'#A49B87',.16,open);
    }else if(id!=='kitt'){
      const drop=id==='bly'?'M-10 75Q-1 67 4 81L5 84H-10Z':
        id==='indy'?'M-6 81Q2 72 10 74V85H-6Z':'M-10 79Q1 68 10 75V85H-10Z';
      fill(c,b.skin,drop);
      if(id==='bly')clip(c,drop,()=>fill(c,'#74448A','M-7 70L2 81L6 81L3 69Z'));
      if(!back&&id!=='bly'){
        const under=id==='indy'?'M-2 77L5 81L7 71Z':'M-4 72L3 81L5 71Z';
        clip(c,drop,()=>fill(c,id==='indy'?'#E78932':'#F7BF35',under));
      }
      line(c,seam,1.16,drop);line(c,shirt,.86,drop);line(c,light,.1,drop);
      if(id==='indy'&&!back)fill(c,'#24133262','M4.8 65L-6 73L1 69L-.5 72ZM4.8 65L-7 67L.5 65.3Z');
    }
    return;
  }
  if(id==='nae'||id==='buzzer'||id==='super'){
    if(!back){
      bar(c,ink,-.32,59,.64,22);
      bar(c,id==='buzzer'?'#F68729':cream,-.15,59,.3,22);
      both(c,()=>{
        if(id==='super'){
          const d='M1.6 75H7.4V69.7L4.5 69L1.6 69.7Z';
          fill(c,seam,d);line(c,light,.14,d);
          fill(c,shirt,'M1.5 75.4H7.5V73.6L4.5 72.9L1.5 73.6Z');
          line(c,edge,.23,'M1.5 73.6L4.5 72.9L7.5 73.6');dot(c,ink,4.5,73.55,.3);
        }else if(id==='buzzer')line(c,edge,.28,'M4 81Q9 75 10 73M4 62L8 67');
      });
    }
    if(id==='nae')both(c,()=>line(c,edge,.6,'M3 65Q2 71 7.2 75'));
    return;
  }
  if(id==='fader'||id==='cue'){
      line(c,'#89F7F8',.2,'M-7 63L4.4 75M-1 62L3 66L6 64');
      fill(c,edge,'M-7 62L5 75L7 68L3 70Z');
      fill(c,id==='cue'?shirt:accent,'M-4 62L3 70L6 66L3 68Z');
  }
  if(id==='ro'||id==='drew'||id==='fader'){
    if(id==='fader')both(c,()=>{
      fill(c,edge,'M7 61L9 74H13V61Z');line(c,accent,.31,'M7 61L9 74');
    });
    if(!back&&id==='drew'){
      fill(c,seam,'M-6 65L-5 69H5L6 65L3 68H-3Z');
    }
    if(id==='ro'){
      weave(c,'M-10 65.7H10V82H-10Z','knit');
      if(back)lockstitch(c,'M-5.3 74Q0 71.34 5.3 74',0,.121);
      both(c,()=>{
        const opening='M5.16 81Q4.66 70 9.6 68L12 80Z';
        fill(c,b.skin,opening);
        clip(c,opening,()=>fill(c,'#E9AC21','M3 72Q7 74 10 76V68H3Z'));
        line(c,cream,.34,opening);
      });
      both(c,()=>rawEdge(c));
      lockstitch(c,'M-10 66.35Q-6 66.21-3 66.35T3 66.35T10 66.35',0,.119);
      band(c,cream,65.66,.38);
      line(c,'#B19F7E',.13,'M-9 66.18H9');
      both(c,()=>{
        fill(c,'#091A1AAC','M9.6 69Q6.13 66.42 1.16 66.39L5.29 67.18L4.74 66.79Q7.12 67.74 9.6 69Z');
        fill(c,'#B5CC9A55','M7.06 70.27Q5.72 68.4 2.76 68.06L5.49 69.13L5.2 68.68Z');
      });
    }
    return;
  }
  both(c,()=>weave(c,'M6.12 73Q4.47 67 5.18 60H12V73Z',id==='flip'||id==='facet'?'shell':'mesh'));
  if(id==='flip'||id==='facet'){
    c.save();if(id==='facet')c.scale(-1,1);
    fill(c,white,'M-10 60L10 78L5 68L9 69L-8 60Z');
    for(let i=0;i<9;i++){
      const x=-8+2*i,y=61.8+1.8*i;
      fill(c,['#B3DAF6','#F6C8EA','#AEAEDE'][i%3],`M${x} ${y}l2 1.8l-1 -3.4Z`);
    }
    fill(c,accent,'M-7 68L-3 74L-2 71ZM2 63L9 67L6 62Z');
    line(c,white,.41,'M-10 60L10 78');
    line(c,'#8FDDEA',.19,'M-6 61L9 71.7');
    fill(c,'#FFFFFFAD','M-6 62L4 71L2 68ZM2 69L6 73L4 69Z');
    fill(c,'#97B4FF','M-6 69L-3 74L-4 70ZM2 63L6 64L6 62Z');
    c.restore();
  }
  if(id==='trip'||id==='relay')both(c,()=>{
    const trace='M9 80L5.2 73L8.9 70L5.7 65L7.2 60';
    fill(c,'#070A1F80','M4 72L8 70L5 66L3.7 68L.4 67L4.8 70Z');
    line(c,'#53627A',.14,'M6 75L4 73L1.1 72M4.9 65L1 64L.4 62');
    for(let i=0;i<3;i++)line(c,accent,.13,`M${2.4+i*.62} 69.4l.35 .6`);
    line(c,'#102239',1.14,trace);line(c,accent,.65,trace);
  });
  if(id==='reef')both(c,()=>line(c,'#88CFC1',.3,'M4 81Q9 77 10 71'));
  if(id==='cue')both(c,()=>{
    const dart='M5.6 60L4.6 64.4L6.2 68.2L5.4 72.1L8.6 76L12 74V60Z';
    fill(c,accent,dart);line(c,ink,.48,dart);
    line(c,edge,.2,'M5.9 60L4.93 64.4L6.56 68.2L5.77 72L8 75.1');
  });
  if(id==='jace'||id==='imani'||id==='rui')both(c,()=>line(c,edge,.24,'M6.4 60Q5.3 68 8.9 73'));
  if(id==='taz')both(c,()=>fill(c,'#F16B21','M6.4 60L9.2 74H12V60Z'));
  const binding=id==='fader'||id==='reef'?shirt:edge;
  const ring=(d:string)=>{
    line(c,seam,1.18,d);line(c,binding,.88,d);
    if(id==='zia'||id==='andre'||id==='imani')line(c,id==='zia'?accent:cream,.28,d);
    lockstitch(c,d,-.094,-.061);
  };
  ring(neck);
  if(!b.shortSleeve||id==='rui'||id==='imani')both(c,()=>ring(vest));
}

export function matchShorts(c:Ctx,id:string,back:boolean,p:Pattern){
  const {edge,accent}=p,h=p.hem??48.43;
  if(id==='nae'||id==='leni')twill(c,'#21162649',.18);
  if(id==='leni'){
    twill(c,'#F4DFB637',.24);
    both(c,()=>{
      fill(c,'#DBC4A531','M1 38L3 53L6 54L8 46L7 48L6 38L4 42Z');
      for(let i=0;i<4;i++)line(c,'#EFCA995A',.17,'M1 '+(54-i*.7)+'l'+(3+i%2)+' '+(.63-i*.44));
      const pocket=back?'M1 56H7.8L7.3 49L4 48L1.6 49Z':'M4 60Q4 55 10 55';
      line(c,'#362335',.51,pocket);line(c,'#DCA976',.13,pocket);
      dot(c,'#B98656',back?1.6:5.1,back?55.5:57,.21);
    });
  }
  both(c,s=>{
    if(id==='nae'||id==='leni'||id==='bly'||id==='kitt'){
      const path=back?'M1 57H6.7V51L3.7 50L1 51Z':'M3.7 60Q4.4 56 10 54';
      line(c,seam,.49,path);line(c,light,.15,path);
      if(id==='leni')for(let i=0;i<32;i++)line(c,'#ECCEB8',.13,'M'+i*.34+' 34.1l.18 '+(.33+.5*Math.sin(i*3.8)));
      if(id==='kitt'){
        const tape='M7.8 60Q5 54 8.5 47';
        weave(c,tape+'H13V60Z','shell');
        line(c,'#161023AE',.49,tape);line(c,cream,.21,tape);
        lockstitch(c,path,0,-.14);
        if(!back)line(c,'#130A21A1',.21,'M3.62 59.24l.83.21M8.2 54.11l.35.58');
      }
      return;
    }
    if(id==='ro'){
      bar(c,cream,7.4,h,6,22);
      for(let i=0;i<14;i++)for(let j=0;j<4;j++)if((i+j)%2===0)bar(c,'#33422E',7.4+1.48*j,h+1.48*i,1.51,1.51);
      weave(c,'M7.4 39H13V61H7.4Z','twill');
      lockstitch(c,'M7.41 39.26V60.87',-.15,0);
      line(c,'#602E1D94',.18,'M7.4 39V61');
      line(c,'#4E301FAD',.16,'M7.08 40.96h.64M7.08 41.21h.64');
      if(back)lockstitch(c,'M.18 59Q4.41 56.76 7.32 56.88',0,.128);
      if(!back){
        fill(c,'#61241161','M.46 56Q4 56.36 7.8 53.71L4.2 54.84L6.52 52.51L1.48 54.47ZM1.1 53.48Q5.51 51.46 6.83 47.03Q5.15 49.02 4.05 49.17L5.3 48L1.2 50.57Z');
        fill(c,'#FFF3BA82','M1.26 53.82L4.93 52.95L7.1 51.47Q4.76 52.71 1.26 53.82ZM2.51 49.33Q4.37 48.74 6.94 44.48L4.6 46.3L5.48 44.76Z');
      }
      line(c,'#67322199',.14,'M.15 40.26H7.3M.21 40.57H7.14');
    }
    if(id==='mako'){
      fill(c,'#241F2B','M2 38L11 51V38Z');line(c,cream,.32,'M2 38L11 51');
    }
    if(id==='zia')line(c,'#286BBD',.89,'M6 61Q5 53 8 49L8 41');
    if(id==='taz'){
      fill(c,'#F16B21','M6.4 41L6 62H11V41Z');
      line(c,'#FFA836',.19,'M6.6 41L6.26 62');
      fill(c,'#7D1C2589','M11 54L6 57L7 55ZM11 47L7 51L9.1 47Z');
    }
    if(id==='buzzer'||id==='super'||id==='reef')line(c,cream,.46,'M7.75 61L8.8 38');
    if(id==='skip'&&s<0)line(c,cream,1.72,'M2 39L12 48');
    if(id==='flip'||id==='facet'){
      fill(c,accent,'M2 38L11 53L11 46L5 38Z');line(c,white,.4,'M2 38L11 53');
    }
    if(id==='trip'||id==='relay')line(c,accent,.68,'M7 59L9.1 51L6.9 47L9 38M0 '+(h+1)+'H6L7.2 '+(h+3)+'L9 '+(h+1)+'H15');
    if(id==='fader'||id==='cue'){
      fill(c,id==='fader'?edge:accent,'M7 36L6.4 62H12V36Z');
      line(c,id==='fader'?accent:edge,.38,'M7 36L6.4 62');
      band(c,ink,h,.42);
      if(!back&&s===(id==='cue'?-1:1))for(let j=0;j<3;j++)bar(c,id==='cue'?accent:'#5ED7DA',3.2+j*.81,h+1.21,.53,[.94,1.61,2.13][j]);
    }
    if(['andre','jace','rui','imani'].includes(id)){
      c.translate(0,h);
      const cut=id==='andre'?'M0 .5H6.8L9.2 4.55L11 .5H13M9.2 4.55L8.9 12L6 23':
        id==='jace'?'M0 .5H7.2L9.6 5.3L11.8 .5H13':
        id==='imani'?'M0 .5H6L9.6 7.7L11 .5H13M9.6 7.7L6.6 18':
        'M0 .5H7.2L9.6 4.2L11.8 .5H13M9.6 4.2L8.28 16';
      line(c,id==='jace'?ink:edge,.94,cut);
      if(id==='andre')line(c,'#F7ECCD',.32,cut);
    }
  });
}

// Keep the wider, softer sweeps on jersey fleece separate from the
// sharper, high contrast creases of shell fabric and washed denim.
export function trainingFolds(c:Ctx,id:string,back:boolean,p:Pattern){
  const shade=p.team?.shadow??'#1D122958',light=p.team?.shine??'#FBE6D02E';
  c.save();
  if(p.team)c.globalAlpha=.44;
  if(id==='kitt'){
    both(c,s=>{
      if(s<0)c.transform(1,.062,0,1,0,-.55);
      fill(c,shade,'M8.51 73.8Q7.91 70.2 3.88 66.1L6.11 67.2L3.06 63.8Q7.95 66 9.71 67.2L6.81 66.2Z');
      fill(c,light,'M7.61 70.8Q6.93 68.2 4.68 67Q6.15 68.05 7.61 70.8ZM3.73 63.49L8.3 65.34L6.44 63.82Z');
      line(c,'#C8AFA781',.11,'M3 62Q5.27 62.41 9 61.88');
    });
    if(back)fill(c,shade,'M-8 68L-1 65L4 68L.5 64.69L4 65.11L-4 63.78L-2 65Z');
  }else if(id==='ro'||id==='drew'||id==='fader'){
    const h=p.crop??61.8;
    c.translate(0,h);
    fill(c,shade,'M-10 7.82Q-6.3 4.81-1.91 4.18Q-6.1 4.51-8.1 5.2L-4.68 3.86Q-7 4.03-10 5.54ZM10 9.2Q7.43 4.1 1.2 2.8L5.31 3.1Q3.6 1.53-2.7 1.13L5.42 1.31L9.8 5.02Z');
    fill(c,light,'M-8.6 5.67Q-5.77 3.74-.48 3.26Q-4.22 3.46-8.6 5.67ZM5.1 4Q7 4.89 8.42 6.43Q7.95 5.12 5.1 4Z');
    if(id==='ro'){
      for(let i=0;i<73;i++){
        const x=i*.26-9.5;
        line(c,i%4?cream:'#CDC499',.088,'M'+x+' .12l.09 '+(.12+.36*Math.sin(i*1.134)**4));
      }
    }
  }else if(id==='cue'||id==='jace'||id==='reef'){
    fill(c,shade,'M-7 70C-5 65-4 66 1 64.18Q-3.7 65.17-6.11 66.3ZM6 66Q3.5 64.6-.36 64.31Q4 64.52 7 65.59Z');
    line(c,light,.11,'M-6.2 65.43Q-3.94 64.33-1.3 64.2');
  }
  c.restore();
}
