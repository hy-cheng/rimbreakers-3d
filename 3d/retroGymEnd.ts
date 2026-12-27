import { InstancedMesh, MeshLambertMaterial, Object3D, SphereGeometry } from 'three';
import { gold } from '../2d/ink';
import { type Stage, sides, pi, brass, iron, amber } from './venueStage';
import type { SchoolPrint } from './retroGymPrint';

const oak=0x925237, walnut=0x512f2e, cream=0xffe5c3, navy=0x233045;

// Trophies of different heights share one instanced pass with the oak.
function trophyCase(s: Stage, x: number) {
  const { add, glow } = s;
  const rim = Number.parseInt(gold.slice(1),16);
  const oak = 0x683a2e;
  add(x,1.13,.61,3.32,2.23,.36,oak);
  add(x,.13,.876,3.29,.279,.718,walnut);
  add(x,1.2,.82,3.12,1.75,.07,0x39262a);
  for (const i of sides) add(x + i*1.59,1.13,1,.1,2.23,.51,oak);
  for (let row = 0; row<2; ++row) {
    const y = .31 + row*.9;
    add(x,y,.98,3.27,.09,.58,0x9c6645);
    add(x,y+.82,.99,3.06,.036,.19,0xffead3,1.55);
    for (let j=-2; j<=2; ++j) {
      const u = x+j*.59;
      const c = (j+row)%2 ? 0xcaced3 : rim;
      const h = .44+s.random()*.19;
      add(u,y+.11,1.06,.34,.13,.29,0x402c2b);
      add(u,y+.125,1.212,.21,.069,.011,brass);
      add(u,y+.21,1.06,.17,.08,.17,c,.13,0,'drum');
      add(u,y+h*.6,1.06,.065,h*.6,.065,c,.18,0,'drum');
      add(u,y+h,1.06,.26,.22,.26,c,.22,0,'round');
      add(u,y+h+.085,1.06,.28,.035,.28,c,.33,0,'drum');
      for (const k of sides) {
        add(u+.154*k,y+h+.026,1.06,.091,.027,.027,c,.31);
        add(u+.15*k,y+h-.047,1.06,.024,.16,.024,c,.31,-.54*k);
      }
    }
    glow(x,y+.71,1.12,2.4,amber,.16);
  }
  for (const k of [-1,1]) add(x+k*.87,1.2,1.26,.024,1.79,.023,brass);
  add(x,2.22,.95,3.48,.13,.78,oak);
  s.shadow(x,.002,1.2,4.7,1.33);
}

// Use the seam layout of the live ball in play/leather.ts. These practice
// balls share one lower resolution sphere without the live ball's halo.
function ballRacks(s: Stage) {
  const material = new MeshLambertMaterial({color:0xe97a3d,emissive:0x331511});
  material.onBeforeCompile = shader => {
    const local = 'varying vec3 leather;\n';
    shader.vertexShader = local + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nleather=normal;');
    shader.fragmentShader = local + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = normalize(leather);
      float bend = .37 + .25*(p.x*p.x-p.z*p.z)/max(.001,dot(p.xz,p.xz));
      float d = min(min(abs(p.x),abs(p.z)),abs(abs(p.y)-bend));
      float aa = max(.006,.66*fwidth(d));
      diffuseColor.rgb *= .069 + .931*smoothstep(.039-aa,.039+aa,d);
    `);
  };
  const balls = new InstancedMesh(new SphereGeometry(.128,12,8),material,30);
  balls.name = 'Retro Gym / practice balls';
  const ball = new Object3D();
  let n=0;
  for (const [x,z] of [[-6.41,1.13],[-7.18,-1.74]]) {
    ballRack(s,x,z);
    for(const y of [.26,.62,.98]) for(let j=-2;j<=2;j++) {
      ball.position.copy(s.point(x+j*.274,y+.158,z));
      ball.rotation.set(s.random()*pi,s.random()*pi,s.random()*pi);
      ball.updateMatrix();
      balls.setMatrixAt(n++,ball.matrix);
    }
  }
  s.group.add(balls);
}

function ballRack(s: Stage, x: number, z: number) {
  const { add } = s;
  s.shadow(x,z>0?-.018:-.004,z,2.3,1.07);
  for (const k of sides) {
    for(const u of sides) {
      add(x+k*.73,.66,z+u*.205,.054,1.13,.054,0x7c8893);
      add(x+k*.71,.102,z+u*.16,.209,.093,.209,iron,0,0,'drum',pi/2);
      add(x+k*.71,.102,z+u*.16+.05,.084,.012,.084,0xb8cbcb,0,0,'drum',pi/2);
    }
    add(x+k*.73,1.22,z,.062,.061,.48,0xa2adac);
  }
  for(const y of [.26,.62,.98]) {
    add(x,y,z,1.49,.059,.42,iron);
    add(x,y+.063,z+.2,1.46,.042,.042,0xbdc1ba);
  }
}

function doors(s: Stage, print: SchoolPrint, x:number, z:number) {
  const { add, glow } = s;
  add(x,1.34,z,2.52,2.68,.14,walnut);
  for(const k of sides) {
    const u=x+k*.59;
    print.panel('door',u,1.31,z+.079,1.14,2.58);
    add(u,1.05,z+.154,.95,.069,.075,0xc8c2ae);
    for(const j of sides) add(u+j*.452,1.05,z+.108,.12,.17,.135,iron);
    add(x+1.26*k,1.38,z+.09,.12,2.76,.21,oak);
    add(u,2.43,z+.1,.4,.078,.078,iron);
  }
  add(x,2.71,z+.11,2.73,.15,.34,oak);
  add(x,2.96,z+.14,.8,.37,.23,iron);
  print.panel('exit',x,2.96,z+.264,.73,.32,1.47);
  glow(x,2.96,z+.35,1.48,amber,.39);
}

// Look past the lintel into a room extending four metres beyond the court
// wall. The oak case and the upright pads sit forward of the back corridor.
function entry(s: Stage, print: SchoolPrint, side: number, wine: number) {
  const { add, glow, shadow } = s;
  const hall=side>0, x=side*7.08;
  const finish=hall?oak:0x3d6168;
  add(x,-.104,-2.03,7.6,.178,4.62,walnut);
  for(const k of sides) print.rug('tile',x+k*1.85,-.007,-1.86,3.71,4.37,hall?1.14:.61);
  add(x,3.39,-2.14,7.5,.16,4.29,0xb98c71);
  add(x,1.69,-4.22,7.61,3.38,.2,hall?0xc78254:0x466674);
  print.panel('brick',x,1.77,-4.097,7.38,3.3,hall?1:.58);
  for (const k of sides) {
    const u=x+k*3.73;
    add(u,1.67,-1.96,.24,3.34,4.46,finish);
    print.panel(hall?'oak':'brick',u-k*.139,1.66,-1.98,4.04,3.14,.76,k*pi*.5);
    add(u-k*.17,.124,-1.97,.12,.243,4.14,walnut);
    add(x+k*1.73,3.22,-2.13,2.36,.119,.34,cream,1.76);
    glow(x+k*1.73,3.08,-2.12,3.16,cream,.56);
    add(x+k*3.54,1.47,.13,.19,2.94,.49,finish);
    add(x+k*3.54,1.47,.39,.072,2.94,.06,brass);
    shadow(x+k*3.53,-.02,.39,1.03,1.16);
  }
  add(x,2.88,.1,7.25,.16,.69,walnut);
  add(x,2.78,.28,7.19,.067,.19,brass);
  add(x,2.73,-.17,6.74,.066,.124,cream,1.63);
  const sign=side*9.12;
  add(sign,3.41,.243,2.84,.73,.21,walnut);
  print.panel(hall?'champions':'gear',sign,3.41,.36,2.75,.64,1.3);
  add(sign,3.85,.266,2.99,.12,.48,oak);
  add(sign,3.798,.49,2.82,.058,.073,cream,1.17);
  add(x,-.008,.42,7.03,.028,.17,brass);
  add(side*8.24,-.006,1.12,3.16,.027,1.25,wine);
  print.rug('ribbon',side*8.24,.014,1.58,2.98,.19,.8);
  shadow(x,-.017,.48,8.31,1.62);

  if(hall) {
    // Tall glazing casts warm shafts onto the tiled landing. Leave the
    // entries into the cross hall clear around the recessed trophy case.
    for(let i=0;i<5;i++) {
      const u=x-2.84+i*1.43;
      add(u,1.88,-3.941,1.38,2.55,.15,walnut);
      add(u,1.88,-3.848,1.18,2.31,.079,0xffcea7,.76);
      add(u,1.16,-3.784,1.21,.064,.073,oak);
      add(u,2.46,-3.784,1.21,.081,.073,oak);
      add(u,1.88,-3.78,.055,2.37,.073,oak);
      glow(u,1.9,-3.6,2.6,amber,.42);
    }
    s.wall(19.49,0,-pi/2);
    trophyCase(s,5.52);
    print.panel('oak',5.52,.177,1.249,3.22,.194,.88);
    s.wall(17.5,0,-pi/2);
    add(9.68,1.33,-1.77,1.08,2.66,.22,walnut);
    print.panel('jersey',9.68,1.52,-1.645,.97,1.34,1.63);
    add(9.68,.49,-1.54,1.16,.98,.73,oak);
    add(9.68,1.02,-1.54,1.28,.088,.87,brass);
    add(9.68,2.66,-1.68,1.22,.127,.56,brass);
    for(const u of [5.52,9.68]) shadow(u,-.003,-.75,3.52,1.42);
    for(const u of [4.11,6.83,9.04,10.08]) {
      add(u,.44,.81,.069,.86,.069,brass,.21,0,'drum');
      add(u,.055,.81,.38,.081,.38,iron,0,0,'drum');
      add(u,.91,.81,.138,.131,.138,cream,.02,0,'round');
      shadow(u,-.019,.81,.76,.58);
    }
    for(const [left,right] of [[4.11,6.83],[9.04,10.08]]) {
      const height=(t:number)=>.81-(right-left)*.33*t*(1-t);
      for(let j=0;j<8;j++) {
        const a=j/8, b=a+.125;
        s.line(left+(right-left)*a,height(a),left+(right-left)*b,height(b),.81,.055,wine);
      }
    }
  } else {
    for(let i=0;i<11;i++) {
      const u=x-3.15+i*.625;
      add(u,1.22,-3.56,.607,2.34,.84,0x284354);
      print.panel('locker',u,1.22,-3.129,.6,2.27,.82+.13*(i%3));
      add(u-.19,1.2,-3.096,.067,.24,.093,0x92afa9);
    }
    add(x,.128,-3.44,7.11,.21,1.18,iron);
    add(x,2.49,-3.52,7.11,.18,1.03,navy);
    add(x,2.398,-3.025,6.91,.036,.093,cream,1.8);
    for(let i=0;i<4;i++) {
      const u=-9.92+i*.535, h=1.45+.18*(i%3);
      add(u,h/2,-1.06,.53,h,.53,[wine,navy,0x286475,0xb54f32][i],0,0,'drum');
      for(const y of [.36,1.13]) add(u,y,-1.06,.55,.1,.55,0xe8caba,0,0,'drum');
      add(u,h,-1.06,.23,.016,.23,iron,0,0,'drum');
      shadow(u,-.003,-1.03,1.05,.97);
    }
    for(let j=0;j<5;j++) {
      add(-5.16,.135+j*.215,-1.6,2.67,.21,1.37,j%2?0x35475e:wine);
      add(-5.16,.135+j*.215,-.904,2.49,.031,.041,cream);
    }
    shadow(-5.16,-.003,-1.06,3.52,1.45);
    ballRacks(s);
    for(const u of [-9.55,-8.87]) {
      add(u,.068,.91,.44,.068,.44,0xad4028);
      for(let j=0;j<5;j++) add(u,.15+.09*j,.91,.34-.045*j,.1,.34-.045*j,j===3?cream:0xe76434,0,0,'drum');
      shadow(u,.009,.91,.94,.71);
    }
  }
}

function windows(s: Stage, print: SchoolPrint, side:number) {
  const { add, glow } = s;
  // The jambs are deeper than the muntins so the panes close up in
  // perspective. Suspend the retired jerseys from the header above them.
  for(let j=-4;j<=4;j++) {
    const u=j*3.02;
    add(u,4.35,.047,3.03,.22,.61,walnut);
    add(u,4.49,.146,3.05,.087,.41,0xd19462);
    add(u,5.93,-.075,.082,3.04,.27,oak);
    add(u,5.86,-.018,2.98,.109,.27,walnut);
    for(const k of sides) {
      add(u+k*1.41,5.93,-.01,.185,3.14,.46,walnut);
      add(u+k*1.349,5.93,.212,.051,3.06,.049,0xbb7450);
      add(u+k*.69,7.11,.029,.043,.69,.079,oak);
    }
    add(u,6.78,.021,2.83,.063,.107,walnut);
    add(u,7.55,.04,3.04,.25,.59,walnut);
    add(u,7.41,.17,3.04,.073,.32,0xc58256);
    add(u,11.24,-.15,3.025,7.21,.37,0xc29578,.16);
    for(let i=0;i<2;i++) print.panel('brick',u,9.36+i*3.63,.046,3.02,3.63,.68);
    glow(u,5.66,.8,5.51,0xffe7b1,side<0?.32:.24);
  }
  for(const k of sides) {
    for(const x of [2.22,4.44,6.66]) {
      add(k*x,5.76,.45,1.72,.085,.085,brass);
      for(const offset of [-.57,.57]) {
        add(k*x+offset,6.59,.448,.034,1.65,.034,brass);
        add(k*x+offset,7.436,.24,.074,.14,.49,walnut);
      }
    }
    const extent = k===side ? 20.06 : 15.016;
    const width=extent-13.59, x=k*(13.59+width*.5);
    add(x,9.56,-.157,width,10.62,.381,0xbb8a73);
    for(let n=0;n<3;n++) print.panel('brick',x,6.07+3.51*n,.045,width,3.51,.79);
  }
}

function sconce(s:Stage,x:number) {
  const { add, glow } = s;
  add(x,3.37,.51,.345,.89,.203,walnut);
  add(x,3.36,.664,.247,.667,.145,0xffe2b6,2.31);
  for(const y of [3.02,3.71]) add(x,y,.664,.319,.116,.256,brass);
  for(const k of sides) add(x+k*.114,3.36,.741,.028,.68,.029,brass);
  glow(x,3.39,.81,2.42,amber,.78);
}

// The two end rooms occupy a side wing. Continue its cross walls from
// the clerestory mullions, so both the close orbit and the Broadcast
// cut at z=10.7 look into finished brick and timber.
function wing(s:Stage, print:SchoolPrint, side:number, wine:number) {
  const { add }=s;
  print.section(side);
  const x=20.87*side;
  for(const z of [-1.51,10.55]) {
    s.wall(x,z);
    add(0,7.36,-.113,6.91,14.78,.193,walnut);
    for(const k of sides) {
      for(let j=0;j<4;j++) {
        const y=1.821+3.69*j;
        print.panel('brick',k*1.73,y,.004,3.466,3.696,.65);
        print.panel('brick',k*1.73,y,-.226,3.466,3.696,.56);
      }
    }
    for(const h of [3.49,7.41,11.03]) {
      add(0,h,.027,6.94,.233,.268,walnut);
      add(0,h-.105,.104,6.92,.082,.082,oak);
    }
    add(0,.31,.032,6.9,.684,.168,walnut);
    add(0,.664,.053,6.91,.071,.18,oak);
    for(const u of [-3.32,0,3.32]) {
      add(u,6.33,.018,.214,12.71,.241,walnut);
      add(u,6.4,.14,.126,12.44,.02,oak);
      for(const y of [3.51,7.43]) add(u,y,.05,.354,.29,.183,oak);
    }
  }

  // The roof of the lobby doubles as the sill of the light well.
  // Its inner wall meets the tiled portal just beyond the door jamb.
  s.wall(side*19.57,3.47);
  add(0,3.41,3.52,4.47,.23,7.32,walnut);
  add(0,3.562,3.52,4.49,.081,7.34,oak);
  for(let i=0;i<2;i++) print.rug('oak',0,3.61,1.78+3.52*i,4.38,3.5,.65);
  add(0,3.763,-.012,4.48,.67,.196,wine);
  add(0,4.104,-.012,4.51,.107,.257,oak);
  add(0,4.178,-.012,4.44,.041,.209,brass);
  add(0,2.83,.116,4.44,.184,.22,walnut);
  add(0,2.718,.161,4.42,.073,.154,oak);
  for(const u of [-2.08,2.08]) {
    add(u,1.767,.107,.193,3.561,.194,walnut);
    add(u,1.84,.221,.109,3.37,.043,oak);
  }
}

export function endWall(s:Stage, print:SchoolPrint, side:number, wine:number) {
  const { add, glow, shadow } = s;
  wing(s,print,side,wine);
  s.wall(side*17.5,0,-side*pi/2);
  windows(s,print,side);
  // Keep the middle quiet behind the clock and glass.
  add(0,1.38,-.094,6.86,2.76,.5,walnut);
  for(let j=-3;j<=3;j++) {
    const u=j*.91;
    add(u,1.27,.306,.892,2.36,.276,wine);
    print.panel('pad',u,1.27,.456,.892,2.36,.73+.065*Math.abs(j));
    shadow(u,-.019,.53,2.28,1.01);
  }
  add(0,.072,.28,6.68,.144,.37,walnut);
  add(0,2.51,.217,6.69,.14,.32,oak);
  add(0,2.6,.28,6.68,.043,.18,brass);
  for(const k of sides) {
    add(k*6.81,3.55,-.12,13.63,1.58,.52,wine);
    print.panel('oak',k*3.79,3.44,.157,7.56,1.44,.77);
    add(k*6.84,4.18,.196,13.67,.175,.22,oak);
    add(k*6.83,4.023,.176,13.64,.064,.11,brass);
    const extent=k===side?20.05:15.02, width=extent-10.69, x=k*(extent+10.69)/2;
    add(x,1.435,-.14,width,2.87,.551,wine);
    for(let j=0;j<2;j++) {
      const offset=k*(10.69+width*(.25+.5*j));
      print.panel('brick',offset,1.68,.149,width*.5,2.14,.85);
    }
    add(x,.341,.167,width,.68,.146,walnut);
    add(x,.715,.174,width,.065,.239,oak);
    add(x,.079,.235,width,.157,.159,navy);
    add(k*(13.59+extent)/2,3.53,-.19,extent-13.59,1.55,.55,wine);
    add(k*(13.59+extent)/2,3.56,.119,extent-13.59,.43,.054,brass);
    const outer=k*12.14;
    add(outer,1.73,.218,1.93,1.47,.165,walnut);
    print.panel(k>0?'notices':'vent',outer,1.73,.311,1.79,1.31,.85);
    add(outer,2.533,.282,2.02,.11,.47,oak);
    add(outer,2.461,.464,1.81,.041,.092,cream,.86);
    glow(outer,2.343,.55,1.61,amber,.36);
    for (const u of [3.35,7.55,10.76,13.67]) {
      // The lintel spans the widest opening without an intermediate column.
      const floor = u===7.55 && k===side ? 2.83 : 0;
      add(k*u,6.28+floor*.5,.25,.329,12.56-floor,.316,walnut);
      add(k*u,6.16+floor*.5,.397,.219,12.32-floor,.055,oak);
      for(const y of [4.14,7.48]) {
        add(k*u,y,.279,.475,.31,.41,oak);
        add(k*u,y-.18,.287,.457,.061,.418,brass);
      }
      if (!floor) {
        add(k*u,.296,.283,.453,.59,.442,walnut);
        add(k*u,.595,.298,.471,.084,.441,brass);
        shadow(k*u,-.019,.61,1.34,1.22);
      }
      sconce(s,k*u);
    }
    add(k*12.15,3.48,.233,.83,.146,.829,iron,0,0,'drum',pi/2);
    print.panel(k===side?'clock':'seal',k*12.15,3.48,.319,.8,.8,1.28);
  }

  entry(s,print,side,wine);
  const sign=-side;
  add(sign*7.03,1.382,-.117,7.16,2.765,.52,walnut);
  print.panel('brick',sign*5.48,1.38,.156,3.91,2.76,.82);
  print.panel('oak',sign*9.04,1.38,.156,2.96,2.76,.75);
  add(sign*5.46,.154,.219,4.02,.307,.21,oak);
  doors(s,print,sign*9.1,.17);
  add(sign*9.1,-.005,1.18,2.74,.029,1.37,wine);
  add(sign*9.1,.012,1.725,2.58,.019,.051,brass);
  shadow(sign*5.49,-.019,.57,5.84,1.61);
  if (side>0) {
    for(let i=0;i<3;i++) {
      const u=-4.33-i*1.166;
      add(u,1.63,.227,1.067,1.59,.121,walnut);
      add(u,1.63,.303,.986,1.485,.041,brass);
      print.panel(i===1?'jersey':i===2?'drills':'poster',u,1.63,.337,.919,1.42,.91);
    }
    add(-5.48,.468,.827,3.17,.114,.46,oak);
    for(const u of [-6.73,-4.23]) add(u,.215,.842,.174,.422,.414,iron);
    shadow(-5.48,-.016,.861,4.24,1.29);
  } else {
    // Climbing bars on the training end. Stowed folding mats under them.
    for(let i=0;i<4;i++) add(3.84+i*1.065,1.476,.348,.134,2.54,.28,oak);
    for(let i=0;i<9;i++) add(5.44,.54+i*.249,.408,3.19,.074,.078,0xd89d64);
    for(let i=0;i<3;i++) {
      add(5.53,.091+i*.156,.92,2.93,.151,.89,i%2?0x183248:wine);
      for(const k of sides) add(5.53+k*.92,.091+i*.156,1.369,.249,.034,.047,0xbc9d81);
    }
    shadow(5.51,-.017,1.23,4.78,1.24);
  }
}
