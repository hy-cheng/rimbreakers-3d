import { addFan, fanBank } from './arenaFans';
import { Stage, sides, brass, iron, pi, amber } from './venueStage';
import { SchoolPrint } from './retroGymPrint';
import type { Texture } from 'three';

const oak=0x965637, chestnut=0x532e2b, cream=0xffebca, navy=0x21334a;

// The old gallery projects over the walkway behind the return stands.
// Desks and doors are visible through the observation windows.
function balcony(s:Stage, print:SchoolPrint, wine:number) {
  const { add, glow }=s;
  s.wall(0,19.68,pi);
  for(let i=-4;i<=4;i++) {
    const x=i*3.82;
    print.panel('brick',x,5.98,0,3.82,3.4,.68);
    print.panel('brick',x,9.44,0,3.82,3.52,.63);
    print.panel('brick',x,12.98,0,3.82,3.56,.46);
    add(x,11.21,.031,3.82,.131,.26,oak);
    add(x,4.47,1.07,3.82,.31,2.41,chestnut);
    add(x,4.66,2.18,3.82,.19,.36,oak);
    add(x,5.17,2.13,3.82,.89,.16,wine);
    add(x,5.64,2.12,3.82,.116,.31,brass);
    add(x,7.61,1.09,3.82,.28,2.38,chestnut);
    add(x,7.53,2.15,3.85,.18,.32,oak);
    add(x,7.41,1.4,2.81,.082,.23,cream,1.42);
    glow(x,7.17,1.42,2.47,amber,.44);
    for(const k of sides) {
      add(x+k*.91,6.07,.09,1.44,2.57,.11,oak);
      const u=x+k*.91, bay=i*2+(k>0?1:0)+8;
      const shutter=bay%5===0;
      print.panel(shutter?'vent':'glass',u,6.07,.158,1.32,2.43,.72+.17*(bay%4));
      add(u,6.01,.17,1.37,.051,.12,oak);
      add(x+k*.91,6.52,2.06,.083,1.87,.19,oak);
      add(u,5.71,.79,1.12,.09,.37,0x99563b);
      if (bay%3===0) {
        add(u,6.24,.79,1.08,1.04,.13,chestnut);
        print.panel('notices',u,6.24,.872,.97,.93,.81);
      } else if (bay%3===1) {
        for(let n=0;n<6;n++) {
          const h=.23+.069*((n+bay)%5);
          add(u-.34+n*.128,5.75+h/2,.76,.119,h,.3,[navy,wine,cream,0x50726c][n%4]);
        }
      } else {
        add(u,5.98,.79,.63,.43,.075,navy);
        add(u,5.97,.84,.52,.33,.054,0x567f87,.42);
      }
    }
    add(x,6.52,2.06,.1,1.87,.18,oak);
    add(x,6.92,2.046,3.69,.092,.154,oak);
    if(Math.abs(i)===2 || i===0) {
      add(x,5.13,2.26,2.61,.76,.15,chestnut);
      // This wall faces -Z, so local +X is the home bench at world -X.
      print.panel(i===0?'field':i>0?'home':'visitor',x,5.13,2.35,2.38,.63,1.19);
    } else if(Math.abs(i)!==4) {
      print.panel('pennant',x,4.74,2.42,.69,1.4,.99);
    }
  }
  for(let i=-4.5;i<=4.5;i++) {
    const x=i*3.82;
    add(x,6.35,2.06,.24,12.7,.39,chestnut);
    add(x,6.37,2.266,.14,12.41,.053,oak);
    for(const y of [3.94,7.64]) {
      add(x,y,2.12,.44,.286,.5,oak);
      add(x,y-.16,2.15,.46,.068,.52,brass);
    }
    s.shadow(x,-.017,2.1,1.54,1.24);
  }
}

// Mark the bleacher stair openings at spectator height. The riser-edge
// lights and the brass handrails follow the exported tread spacing.
function banks(s: Stage, print: SchoolPrint, near: boolean) {
  const { add, shadow }=s;
  s.wall(0,near?11.85:-10.23,near?pi:0);
  for(const k of sides) {
    for(const end of [1.11,8.02,15.42]) {
      const x=k*end;
      if(near || end===8.02) {
        for(let j=0;j<9;j+=2) {
          add(x,.735+j*.32,-j*.49,.058,1.02,.058,iron);
          add(x,.321+j*.32,-j*.49,.092,.13,.095,brass);
        }
        add(x,2.513,-1.96,.079,.078,4.72,iron,0,0,'box',.58);
      }
      add(x,2.568,-1.96,.06,.035,4.72,brass,0,0,'box',.58);
      add(x,1.177,0,.104,.105,.103,brass);
    }
    for(let j=0;j<9;j++) {
      const y=.28+j*.32,z=-j*.49;
      if(near) add(k*8.25,y*.5,z,.476,y,.48,0x704236);
      add(k*8.25,y+.006,z+.205,.467,.025,.07,cream);
      if (!(j%2)) add(k*8.25,y-.126,z+.261,.26,.05,.04,cream,.75);
    }
    add(k*8.02,1.75,-.98,.101,1.98,.097,iron);
    add(k*8.02,2.44,-.98,.64,.64,.093,chestnut);
    print.panel(k<0?'sectionA':'sectionB',k*8.02,2.44,-.921,.594,.594);
    for(let j=0;j<3;j++) {
      const x=k*15.484, z=-2.69-j*.527;
      add(x,1.26,z,.07,2.36,.486,chestnut);
      print.panel('oak',x+k*.05,1.24,z,.482,2.34,.81,-k*pi/2);
    }
    shadow(k*15.474,-.02,-2.74,.84,4.28);
  }
}

function aisle(s:Stage,print:SchoolPrint,near:boolean,wine:number) {
  const { add, glow } = s;
  s.wall(0,near?17.14:-13.44,near?pi:0);
  const front=near?6.05:3.64;
  add(0,-.009,front/2,1.88,.022,front,wine);
  for(const k of sides) {
    add(k*.831,.013,front/2,.05,.019,front-.12,brass);
    add(k*.88,1.72,0,.172,3.48,1.21,chestnut);
    add(k*.88,1.67,.654,.091,3.37,.14,oak);
    for(const y of [.26,2.96,3.53]) add(k*.88,y,.631,.2,.12,.24,brass);
    add(k*.88,2.47,.78,.17,.59,.166,cream,1.87);
    glow(k*.88,2.51,.94,1.66,amber,.47);
  }
  add(0,3.51,.01,1.99,.218,1.52,chestnut);
  add(0,3.399,.646,1.83,.058,.291,brass);
  add(0,3.335,.426,1.45,.053,.124,cream,1.66);
  if(near) {
    // Continue the walkway through the open portal to a lit exit.
    print.rug('tile',0,-.01,-1.12,2.48,2.24,.92);
    add(0,1.46,-2.21,2.67,2.97,.191,chestnut);
    for(const k of sides) {
      print.panel('door',k*.619,1.37,-2.098,1.197,2.736,1.26);
      add(k*.619,1.202,-2.048,.932,.076,.137,iron);
      add(k*1.31,1.53,-2.165,.112,3.079,.288,oak);
      s.shadow(k*.88,.008,.58,.86,1.52);
    }
    add(0,3.118,-2.152,.94,.44,.246,iron);
    print.panel('exit',0,3.118,-2.022,.831,.379,1.61);
    glow(0,2.41,-1.769,3.04,amber,.46);
    return;
  }
  add(0,1.74,-.34,1.66,3.54,.22,navy);
  print.panel('oak',0,1.72,-.21,1.6,3.34,.76);
  add(0,2.86,.23,1.31,.446,.348,oak);
  print.panel('press',0,2.86,.424,1.25,.42);
  add(0,1.88,.25,1.44,.22,1.44,chestnut,0,0,'drum',pi/2);
  print.panel('seal',0,1.88,.371,1.43,1.43,1.22);
  add(0,.44,.121,1.61,.89,.741,oak);
  print.panel('oak',0,.45,.503,1.59,.88);
  add(0,.947,.147,1.72,.092,.889,brass);
  s.shadow(0,.008,.71,2.28,1.95);
}

// Put the complete bench inside the Broadcast cut at z=10.7 m.
// Low stands also keep the dispenser lids below the near camera plane
// as the Action lens crosses the sideline.
function benches(s:Stage, wine:number) {
  const { add } = s;
  s.wall(0,11.85,pi);
  for(const side of sides) {
    // Low wooden benches leave a clear aisle between the court and the seats.
    const x = side * 6.95;
    s.shadow(x,-.02,1.64,5.43,1.24);
    add(x, .44, 1.64, 4.14, .104, .45, 0xc5854d);
    add(x, .32, 1.64, 3.62, .14, .13, oak);
    for (const offset of [-1.75, 0, 1.75]) {
      add(x + offset, .195, 1.64, .13, .41, .35, iron);
      add(x + offset, .03, 1.64, .21, .08, .5, iron);
    }
    // Folded towels and insulated drink dispensers on painted stands.
    for (let j = 0; j < 3; j++) {
      add(x + side * (1.3 - .05 * j), .524 + j * .062, 1.64, .54, .061, .4, j === 1 ? wine : 0xffecd1);
    }
    const jug = side * 4.35;
    add(jug,.064,1.64,.61,.161,.58,wine);
    add(jug,.17,1.64,.64,.07,.61,oak);
    add(jug,.51,1.64,.5,.61,.5,0xe66529,.08,0,'drum');
    add(jug,.84,1.64,.55,.096,.55,cream,0,0,'drum');
    add(jug,.34,1.93,.1,.11,.13,cream);
    add(jug,.265,1.64,.53,.061,.53,cream,0,0,'drum');
    add(jug,.622,1.64,.5,.109,.51,cream,0,0,'drum');
    add(jug,.925,1.64,.18,.074,.092,iron);
    s.shadow(jug,-.016,1.64,1.34,1.08);
    for(let j=0;j<3;j++) {
      const u=x-side*(1.23+j*.15);
      add(u,.634,1.64,.102,.28,.102,j===1?cream:navy,0,0,'drum');
      add(u,.798,1.64,.067,.051,.067,wine,0,0,'drum');
      add(u,.658,1.64,.104,.058,.106,0x76a6a3,0,0,'drum');
    }
    for(let n=0;n<3;n++) add(x+side*1.235,.531+n*.062,1.848,.38,.022,.024,n===1?cream:wine);
  }
}

export function gymSeats(s: Stage, atlas:Texture, wine:number, club:boolean) {
  const print=new SchoolPrint(s,atlas);
  const { add }=s;
  for(const near of [false,true]) {
    banks(s,print,near);
    aisle(s,print,near,wine);
  }
  balcony(s,print,wine);
  benches(s,wine);

  // Brackets over the championship panels, and an oak post between bays.
  s.wall(0,-14.88);
  for(let j=-4;j<=4;j++) {
    const x=j*4;
    add(x,7.71,.14,.27,9.47,.29,chestnut);
    add(x,7.71,.299,.16,9.38,.056,oak);
    for(const y of [4.19,8.29]) add(x,y,.18,.46,.18,.45,brass);
    add(x,5.86,.34,.32,.89,.19,iron);
    add(x,5.86,.465,.222,.66,.12,cream,1.51);
    s.glow(x,5.89,.79,2.81,amber,.62);
    if(j===4) continue;
    print.panel('brick',x+2,6.28,.062,4,4.15,.69);
    print.panel('brick',x+2,10.39,.062,4,4.03,.7);
    print.panel('brick',x+2,13.61,.062,4,2.42,.54);
    add(x+2,8.27,.241,3.84,.154,.37,oak);
    add(x+2,8.17,.349,2.49,.077,.11,brass);
    add(x+2,4.275,.172,3.83,.14,.28,oak);
  }
  add(0,12.381,.194,34.8,.21,.36,chestnut);
  for(const k of sides) {
    for(let j=0;j<3;j++) print.panel('brick',k*16.72,5.983+j*3.54,.062,1.44,3.54,.58);
    add(k*17.281,7.19,.223,.257,10.4,.421,chestnut);
    add(k*17.184,7.19,.456,.081,10.4,.103,oak);
    // Continue this wall past the removable baselines. The wide turn
    // looks down the aisle for a moment as the end room leaves frame.
    const u=k*20.92;
    add(u,2.083,-.085,7.14,4.21,.184,wine);
    add(u,3.56,.019,7.15,.54,.055,brass);
    add(u,.24,.062,7.14,.52,.153,chestnut);
    add(u,.522,.081,7.14,.055,.202,oak);
    for(const offset of [-1.775,1.775]) {
      for(let j=0;j<3;j++) print.panel('brick',u+offset,5.942+j*3.54,.031,3.56,3.54,.58);
    }
    add(u,4.19,.124,7.17,.17,.314,oak);
    add(u,6.27,.105,.26,12.58,.3,chestnut);
  }
  // A permanent honors board hangs above the championship banners.
  add(0,11.036,.419,6.17,1.51,.42,chestnut);
  add(0,11.036,.626,5.92,1.36,.094,brass);
  print.panel('honors',0,11.036,.688,5.78,1.255,1.12);
  for(const k of sides) {
    add(k*2.351,12.08,.435,.089,.854,.102,iron);
    add(k*2.351,11.881,.43,.154,.25,.15,brass);
  }
  s.wall(0, -9.51);
  const table = fanBank(s.group,'z',-9.83);
  s.shadow(0,-.02,.02,6,1.36);
  for (const side of sides) {
    addFan(table,'bleachers',side===1?6:3,side*.52,.282,-9.97,0,1.27,.85,side>0,0xffecd6);
    const row=side*11.84;
    add(row,.428,-.059,4.2,.094,.436,oak);
    add(row,.354,-.059,4.16,.061,.284,wine);
    for(const u of [-1.74,0,1.74]) add(row+u,.18,-.059,.11,.36,.327,iron);
    for(let i=0;i<6;i++) {
      const x=row+side*(i-2.5)*.69;
      addFan(table,'bleachers',(3*i+4+side)%10,x,.002,-9.25,-side*.24,
        1.27+.055*Math.cos(x*3),.89,i%2===0,0xffebdf);
      s.shadow(x,-.009,.25,1,.88,table);
    }
    s.shadow(side*7,-.02,-.17,5,1.14,table);
    for(let i=0;i<3;++i) {
      const x = side*(6.18 + .68*i);
      addFan(table,'bleachers',i*3+(side>0?1:2),x,0,-9.39,0,1.34,.87,i===1,0xffe7cf);
    }
    add(.45*side,1.101,.11,.55,.019,.32,0xfff3e0);
    add(.45*side,1.118,.162,.33,.017,.025,wine);
  }
  add(0, .53, 0, 4.4, .95, .52, wine);
  add(0, 1.04, 0, 4.5, .105, .72, oak);
  for (const y of [.16, .9]) add(0, y, .275, 4.38, .06, .035, brass);
  if (!club) print.panel('desk',0,.53,.302,4.26,.627,1.25);
  print.rug('oak',0,1.1,0,4.46,.699,.9);
  for (const side of sides) {
    add(side * 1.25, 1.23, 0, .52, .31, .05, iron, 0, 0, 'box', -.18);
    add(side*1.25,1.217,.041,.481,.244,.012,0x364762,0,0,'box',-.18);
    add(side*1.25,1.217,.061,.136,.051,.024,cream);
    add(side*1.259,1.109,-.138,.59,.023,.353,navy);
    add(side*1.81,1.199,.03,.143,.208,.143,cream,0,0,'drum');
    add(side*1.81,1.224,.03,.145,.048,.145,wine,0,0,'drum');
    add(side*2.139,.541,.283,.113,.955,.073,oak);
    add(side*4.34,.138,0,.691,.08,.433,wine);
    add(side*4.34,.327,.207,.239,.09,.044,cream);
    s.shadow(side*4.34,-.019,.04,1.43,.93);
    add(side * 4.34, .22, 0, .64, .44, .39, 0xc53e2d);
    add(side * 4.34, .46, 0, .66, .08, .42, 0xffefd3);
    for(let i=0;i<4;i++) {
      const x=side*(4.16+.12*i);
      add(x,.62,0,.087,.24,.087,cream,0,0,'drum');
      add(x,.758,0,.066,.051,.066,wine,0,0,'drum');
      add(x,.626,0,.091,.062,.091,0x528389,0,0,'drum');
    }
  }
  print.mount();
}
