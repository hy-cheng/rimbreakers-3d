import { MathUtils } from 'three';
import { type Stage, sides, pi, iron, ice } from './venueStage';
import type { Steel } from './undergroundSteel';

const ink = 0x12162a, steel = 0x61718e, silver = 0x99afc7, lead = 0x343858;
const copper = 0xbe6546, ruby = 0xe85250;
// The wide orbit passes within 6 m of the duct mouths. Return the full
// throat into the end wall, sweeping the trunks forward to the valves.
const rackDepth = .71;
const rack = (x: number) => rackDepth - 1.5 + 1.5 * MathUtils.smoothstep(Math.abs(x),3,7.3);
export const signOffset = 2.35;
export const bayDepth = 3.14;
export const stackDepth = 1.6;

// The grille is in front of a flared intake. The LED ring shines down the
// barrel, behind the spinning rotor, with a gap to the inner diffuser.
export function turbine(s: Stage, skin: Steel, x: number, neon: number) {
  const { add, glow } = s;
  const y=3.86;
  const light = neon===ice ? 0x669dc8 : 0xc36aab;
  add(x,y,-.67,4.54,4.24,1.31,ink);
  skin.panel(x,y,.009,3.55,3.55,neon,2);
  skin.rim(x,y,1.56,.022,1.56,.38,light,.45);
  skin.rim(x,y,1.56,.38,1.61,1.18,lead,.61);
  skin.rim(x,y,1.61,1.18,1.7,1.31,silver);
  skin.rim(x,y,1.7,1.31,1.75,1.31,neon);
  skin.rim(x,y,1.75,1.31,1.91,1.31,lead);
  skin.rim(x,y,1.91,1.31,1.98,1.22,steel);
  skin.rim(x,y,1.98,1.22,1.98,.03,lead,.28);
  for (let k=0;k<10;k++) add(x,y,.66,1.13,1.13,1.13,iron,0,k*pi/5,'blade');
  for (const [diameter,z,paint] of [[.74,.89,steel],[.57,.96,ink],[.28,1.03,light]]) {
    add(x,y,z,diameter,.14,diameter,paint,.24,0,'drum',pi/2);
  }
  for (let j=0;j<16;j++) {
    const a = j*pi/8, u = Math.cos(a), v = Math.sin(a);
    add(x+u*1.83,y+v*1.83,1.32,.084,.084,.075,silver,.1,a);
    if (j%2) add(x+u*.93,y+v*.93,1.27,1.47,.037,.046,iron,0,a);
  }
  for (const r of [.26,.81,1.28]) skin.rim(x,y,r,1.28,r+.031,1.285,0x191f36);
  glow(x,y,1.49,5.6,neon,.33);
  // Open corner braces carry the outer lip above a tiled pump plinth.
  add(x,.91,.32,4.55,1.82,1.27,lead);
  skin.panel(x,.93,.968,4.51,1.78,light,0);
  for (const side of sides) {
    const u=x+side*2.08;
    add(u,3.78,.84,.19,4.06,.51,steel);
    s.line(u,1.81,u-side*.86,2.65,1.06,.16,steel);
    s.line(u,5.77,u-side*.86,4.93,1.06,.16,steel);
  }
  for (const h of [1.79,5.88]) add(x,h,.58,4.52,.15,1.14,steel);
  for (let j=0;j<13;j++) {
    const u = x+(j-6)*.305;
    add(u,1.53,1,.23,.047,.07,neon,1.08,0,'box',0,-.25-Math.abs(u));
  }
}

// Raised castings, concentric collars and a contrasting handwheel turn
// each visible downpipe into a valve assembly at human height.
function valve(s: Stage, skin: Steel, x: number, y: number, z: number, scale=1) {
  const { add } = s;
  for (const k of sides) {
    add(x,y+k*.47*scale,z,.77*scale,.11*scale,.77*scale,steel,.15,0,'drum');
    add(x,y+k*.59*scale,z,.72*scale,.07*scale,.72*scale,silver,.21,0,'drum');
  }
  add(x,y,z,.89*scale,.76*scale,.89*scale,lead,.1,0,'drum');
  add(x,y,z+.46*scale,.55*scale,.56*scale,.55*scale,copper,.13,0,'drum',pi/2);
  const face=z+.79*scale;
  skin.rim(x,y,.42*scale,face,.51*scale,face,ruby,1,18);
  skin.rim(x,y,.51*scale,face,.51*scale,face-.083*scale,0x92264c,1,18);
  for (let k=0;k<3;k++) add(x,y,face,.88*scale,.048*scale,.062*scale,ruby,.47,k*pi/3);
  add(x,y,face,.19*scale,.18*scale,.19*scale,silver,.2,0,'drum',pi/2);
}

// The back of the two connecting galleries is open. Drop a glazed
// operations booth over one corner and carry pipes through the opposite.
function controlRoom(s: Stage, skin: Steel, x: number, y: number, z: number, width: number, light: number) {
  const { add,glow } = s;
  const warm = light===ice ? 0xffaa79 : 0x8edcff;
  const panes=Math.ceil(width/1.26), step=width/panes;
  add(x,y+1.55,z-1.65,width,3.1,3.3,ink);
  for (const h of [.49,2.92]) {
    add(x,y+h,z+.81,width,h===.49?.98:.44,1.79,lead);
    add(x,y+h+.19,z+1.74,width,.069,.11,steel);
  }
  for (let i=0;i<panes;i++) {
    const u=x-width/2+(i+.5)*step;
    skin.panel(u,y+1.82,z+.038,step,1.91,i%3===1?0x727596:warm);
    add(u,y+1.23,z+.92,.78,.53,.43,ink);
    add(u,y+1.26,z+1.13,.68,.37,.04,iron,.2);
    skin.panel(u,y+1.27,z+1.16,.603,.304,i%2?warm:light,3);
    add(u,y+1.04,z+1.18,.65,.05,.27,steel,.24);
    if (i%2===0) {
      add(u+.49,y+1.11,z+1.09,.14,.25,.24,lead);
      add(u+.49,y+1.14,z+1.22,.082,.033,.038,light,1.17);
    }
    add(u,y+2.63,z+.83,step*.76,.044,.19,warm,1.03);
    if (i%2===0) glow(u,y+2.47,z+1.36,2.31,warm,.22);
  }
  for (let k=0;k<=panes;k++) add(x-width/2+k*step,y+1.84,z+1.68,.084,1.85,.15,iron);
  add(x,y+2.28,z+1.71,width,.06,.08,steel);
  for (const a of sides) add(x+a*(width/2-.1),y+1.58,z+.83,.23,3.15,1.84,steel);
}

function rail(s: Stage, x: number, y: number, z: number, width: number) {
  const n = Math.ceil(width/1.34);
  for (let k=0;k<=n;k++) s.add(x+(k/n-.5)*width,y+.49,z,.071,1.02,.082,steel);
  for (const h of [.48,.99]) s.add(x,y+h,z,width+.07,.071,.08,h>.5?silver:steel,.16);
}

// Open risers and two sloping rails. The stairs reverse direction at the
// landing rather than ending in the side of a pipe or the back of a seat.
function flight(s: Stage, x: number, y: number, z: number, sign: number) {
  for (let j=0;j<13;j++) {
    const u=x+sign*.27*(j+.5), v=y+(j+1)*.196;
    s.add(u,v-.043,z,.274,.086,1.07,steel,.19);
    if (j%4===0) s.add(u,v+.47,z+.56,.056,.95,.067,silver);
  }
  for (const a of sides) for (const h of [0,1.08]) {
    s.line(x,y+h,x+sign*3.51,y+h+2.55,z+a*.56,h?.065:.154,h?silver:iron);
  }
}

function entrance(s: Stage, skin: Steel, x: number, neon: number) {
  const { add,glow }=s;
  add(x,1.2,-2.27,3.64,2.48,4.86,ink);
  skin.panel(x,1.23,.18,2.67,2.39,neon);
  for (const a of sides) {
    add(x+a*1.54,1.23,.6,.47,2.51,1.25,lead);
    add(x+a*1.23,1.09,.45,.12,2.27,.25,steel);
    add(x+a*.62,.77,.49,1.19,1.52,.27,ink);
    add(x+a*.62,.73,.65,.95,1.26,.06,lead);
    add(x+a*.62,1.24,.71,.87,.066,.08,silver,.4);
  }
  add(x,1.26,.52,.085,2.47,.22,iron);
  add(x,2.18,1.22,2.76,.23,.29,iron);
  add(x,2.11,1.37,1.24,.089,.081,neon,1.75);
  glow(x,2.03,1.47,3.84,neon,.55);
}

// The ceiling of the imported hall is 13 m up. Carry the concrete piers
// and ventilation rack all the way to it so there is no band of sky or
// suspended row of panels when a wide camera looks up into a corner.
function roofRack(s: Stage, skin: Steel, end: boolean) {
  const {add,glow}=s;
  const height=end?7.46:6.45, z=end?-.94:-.58;
  for (const y of [height,9.48,12.32]) {
    add(0,y,z,36.91,.32,1.59,lead);
    add(0,y-.18,z+.79,36.92,.092,.15,steel);
    add(0,y+.18,z+.79,36.92,.078,.15,steel);
  }
  for (let j=-3;j<=3;j++) {
    const x=j*6;
    add(x,9.61,z-.27,.31,6.84,1.29,iron);
    if (j===3) continue;
    const colour = x<0 ? 0x714470 : 0x366185;
    skin.panel(x+3,10.95,z-.76,5.82,2.68,colour);
    skin.panel(x+3,8.12,z-.76,5.82,2.65,colour,0);
    for (const a of sides) {
      s.line(x+3+2.87*a,9.63,x+3,12.19,z+.22,.167,steel);
      add(x+3+a*2.36,9.04,z+.11,.126,.77,.13,iron);
    }
    add(x+3,8.11,z,4.98,1.15,1.15,ink);
    for (let i=0;i<5;i++) add(x+3,7.71+i*.194,z+.58,4.84,.086,.24,steel,.09,0,'box',.51);
    add(x+3,8.73,z+.13,5.21,.17,1.11,lead);
    const light = x<0?0xe471c6:ice;
    add(x+3,8.64,z+.64,2.85,.052,.102,light,.86);
    glow(x+3,8.58,z+.77,4.81,light,.37);
  }
}

export function endWorks(s: Stage, skin: Steel, side: number) {
  const { add,glow }=s;
  // Service room behind the two turbines. The goal and clock are seen
  // against the dark central bay, clear of the lit pipe risers.
  add(0,6.57,-5.61,43,13.24,.42,ink);
  add(0,-.17,-3.2,41,.28,5.3,lead);
  add(0,6.31,-2.68,20.9,.96,3,ink);
  add(0,9.28,-2.92,29,6.1,.38,lead);
  roofRack(s,skin,true);
  skin.panel(0,3.02,-4.68,4.56,6.2,side<0?0x325678:0x694670,0);
  for (const a of sides) {
    const neon=side===a ? 0xf666cc : ice;
    const lamp=side===a ? 0x97628b : 0x407c99;
    const gate=a<0;
    // Return the outer jamb into the duct. The inner loudspeakers sit
    // flush in the gate piers with the two light strips directly above.
    add(a*6.88,3,-2.08,.32,6,2.47,lead);
    for (let j=0;j<3;j++) add(a*6.71,3.98,-1.14-.81*j,.058,3.7,.092,lamp,.29);
    add(a*1.74,4.06,-3.29,.98,3.89,1.29,lead);
    add(a*1.58,4.06,-2.63,.37,3.88,.12,steel);
    add(a*1.58,3.94,-2.54,.078,3.53,.064,neon,1.92);
    glow(a*1.58,3.87,-2.44,2.98,neon,.43);
    for (const z of [-4.27,-3.07]) {
      add(a*1.22,2.93,z,.16,5.86,.28,lead);
      add(a*1.22,2.83,z+.16,.05,3.91,.07,lamp,.35);
    }
    // Forward signboard and full-depth cabinets sit between the fan
    // ducts and the stairs. Retain the Sector 06 artwork on both banks.
    add(a*8.94,3.59,.19-stackDepth/2,3.08,2.19,.79+stackDepth,ink);
    for (const x of [7.21,10.69]) {
      // Step the inner pier back with the speaker stack. The outer
      // pier stays flush with the stair landing.
      const inset=x<8 ? stackDepth : 0;
      add(a*x,3.34,.44-inset,.36,6.66,.82,lead);
      add(a*x,3.74,.88-inset,.072,2.78,.063,neon,1.66);
      for (const h of [.23,2.37,5.38]) add(a*x,h,.46-inset,.52,.17,.99,steel);
    }
    add(a*8.96,2.33,.38-stackDepth,3.76,.19,1.57,steel);
    add(a*8.96,2.24,1.09-stackDepth,2.34,.056,.19,neon,1.47);
    for (let i=0;i<2;i++) {
      const y=5.03+i*.43;
      skin.pipe([[a*7.48,5.96],[a*7.48,y],[a*10.41,y],[a*10.41,5.96]],.86,.12,i===0?copper:steel);
    }
    // One true flight up from the side of the floor, a separate flight
    // beyond the steelwork and a shared corner landing.
    add(a*13.36,2.4,-.46,5.79,.29,3.15,lead);
    add(a*13.36,2.49,1.15,5.86,.15,.17,steel);
    if (gate) rail(s,a*13.36,2.53,1.13,5.66);
    else rail(s,a*13.79,2.53,1.13,4.84);
    for (const x of [10.68,15.65]) {
      add(a*x,3.68,.06,.35,7.36,.55,iron);
      s.line(a*x,1.55,a*(x+(x<13?1:-1)),2.34,.32,.17,steel);
    }
    if (gate) {
      entrance(s,skin,a*12.48,neon);
      flight(s,a*11.3,2.5,-1.34,a);
      add(a*15.42,4.97,-1.35,1.43,.13,1.37,steel);
      rail(s,a*15.44,5.04,-.69,1.39);
    } else {
      flight(s,a*14.64,0,1.77,-a);
      add(a*10.57,2.47,1.73,1.16,.15,1.47,steel);
      controlRoom(s,skin,a*13.42,2.54,-2.23,4.86,neon);
    }
    // A large supply, a smaller return and a copper line share the
    // horizontal rack. Stagger the elbows clear of the landing.
    for (let j=0;j<3;j++) {
      const h=6.09+j*.49, u=11.74+j*.58, r=j===0?.206:.164;
      const paint=j===1?copper:j===0?lamp:steel;
      skin.pipe([[-.02,h],[u*a,h],[u*a,gate?2.52:0]],rack,r,paint,.48);
      // A closed coupling sits just inside the near Broadcast cut.
      for (const x of [1.57,4.48,7.23,10.45,11.12]) {
        add(x*a,h,rack(x),r*2.44,.13,r*2.44,iron,0,pi/2,'drum');
      }
      for (const y of [2.67,5.12]) add(a*u,y,rackDepth,r*2.52,.16,r*2.52,silver,.1,0,'drum');
    }
    valve(s,skin,a*11.74,4.12,rackDepth,.93);
    glow(a*11.74,4.12,rackDepth+.88,2.85,0xff875d,.21);
    add(a*15.5,5.72,-.4,1.35,.21,3.12,steel);
    add(a*15.1,4.4,.41,.12,2.76,.063,neon,1.42);
    glow(a*15.1,4.43,.67,3.14,neon,.45);
  }
  for (let j=0;j<3;j++) add(0,6.09+j*.49,rack(0),.486,.31,.486,iron,0,pi/2,'drum');
  for (let j=0;j<7;j++) add(0,5.04+j*.145,-3.36,2.32,.072,.28,steel,.07,0,'box',.38);
  for (let j=0;j<3;j++) add(0,1.2+j*1.04,-3.66,2.47,.089,.21,lead);
  if (side<0) {
    for (const a of sides) s.line(a*1.21,2.26,-a*1.21,4.82,-3.23,.13,steel);
  } else {
    add(0,5.14,-3.06,2.24,.28,1.22,lead);
    add(0,5.27,-3.06,2.36,.097,1.34,steel);
    for (const x of [-.63,.63]) {
      skin.pipe([[x,0],[x,5.07]],-2.86,.29,0x4f597c);
      for (const v of [1.11,2.78,4.34,4.96]) add(x,v,-2.86,.71,.139,.71,iron,0,0,'drum');
    }
  }
}

// Behind each DJ a separate passage extends six metres into the back of
// the hall. Keep the gangway clear between the loading bar and the deck.
function passage(s: Stage, skin: Steel, far: boolean) {
  const { add,glow } = s;
  const h=far?2.31:3.68;
  add(0,-.057,-3.13,6.68,.12,6.28,lead);
  skin.gangway();
  add(0,h+.18,-3.16,6.72,.34,6.48,ink);
  if (far) {
    add(0,2.66,signOffset/2-.09,6.61,.71,signOffset+.24,ink);
    add(0,2.67,signOffset+.017,5.41,.59,.052,lead);
    for (const v of [2.33,3.01]) add(0,v,signOffset+.068,6.71,.073,.14,steel);
    for (const a of sides) {
      add(a*3.18,1.18,signOffset-.14,.23,2.36,.29,steel);
      add(a*3.18,1.33,signOffset+.023,.091,1.89,.048,a>0?ice:0xf666cc,1.29);
    }
    // Above the original cut metal letters is the operator's window.
    controlRoom(s,skin,0,2.89,-2.47,6.28,ice);
  } else {
    add(0,3.99,-.46,6.8,.51,1.64,lead);
    rail(s,0,4.24,.37,6.77);
    for (let i=-2;i<=2;i++) {
      const x=i*1.24;
      skin.panel(x,5.15,-1.23,1.2,2.36,i%2?0x616a98:0x8e597b);
    }
  }
  for (const a of sides) {
    const neon=a>0 ? ice : 0xf666cc;
    add(a*3.19,h/2,-3.11,.29,h,6.32,lead);
    // Side guards and receding pools of light on the jambs.
    add(a*2.67,.77,-3.07,.08,.088,6.11,silver);
    for (let j=0;j<4;j++) {
      const z=-j*1.63;
      add(a*2.86,h/2,z,.31,h,.33,iron);
      add(a*2.68,h*.47,z,.052,h*.68,.094,neon,1.08-j*.21);
      add(a*2.67,.38,z,.082,.78,.078,silver);
      for (const y of [.09,h-.09]) add(a*2.61,y,z,.94,.15,.32,steel);
      add(a*1.57,h-.06,z,2.58,.09,.24,lead);
      add(a*1.57,h-.14,z,1.26,.045,.067,neon,.97-j*.14);
      glow(a*2.61,h*.5,z+.06,2.42,neon,.37);
    }
    for (let i=0;i<11;i++) {
      const z=.73-i*.59;
      add(a*1.73,.049,z,.091,.029,.43,neon,.54);
      if (i%3===0) glow(a*1.73,.11,z,1.72,neon,.23);
    }
    skin.panel(a*1.49,h/2,-5.99,2.93,h,far?0x6c4777:0x315772,0);
    add(a*1.81,1.08,-5.79,.19,2.19,.31,steel);
    add(a*.86,1.04,-5.81,1.67,2.14,.18,lead);
    skin.panel(a*.864,.58,-5.711,1.55,1.04,0x627392);
    add(a*.86,1.55,-5.697,1.3,.74,.08,iron);
    add(a*.86,1.55,-5.647,1.12,.53,.077,far?0xff9e7b:ice,.44);
    for (const y of [.18,1.08]) add(a*.86,y,-5.61,1.51,.075,.078,silver,.21);
    for (const x of [.58,1.15]) add(a*x,1.55,-5.59,.059,.55,.053,steel);
    add(a*.26,1.08,-5.55,.086,.43,.08,silver,.62);
    glow(a*.86,1.47,-5.35,3.77,far?0xff875d:ice,.33);
  }
  add(0,2.19,-5.67,3.89,.13,.45,steel);
  add(0,2.11,-5.57,2.27,.063,.14,ice,.85);
  // Cases wait by the wall. Their protected corners pick up the floor
  // guides, underneath the higher console and the tubes on the jambs.
  for (const [x,z,y] of [[-1.93,-2.42,0],[-1.93,-2.42,.67],[1.91,-4.41,0]]) {
    add(x,y+.34,z,1.29,.62,.85,ink);
    for (const h of [.069,.51,.64]) add(x,y+h,z,1.31,.046,.88,steel,.22);
    for (const k of sides) add(x+k*.587,y+.33,z+.43,.058,.58,.045,silver,.12);
    add(x,y+.35,z+.441,.36,.16,.06,steel,.23);
    add(x,y+.35,z+.48,.27,.088,.031,ink);
  }
}

export function sideWorks(s: Stage, skin: Steel, far: boolean) {
  const { add,glow }=s;
  // The old lettering is part of the glTF. Its front faces are 14.04 m
  // and 14.55 m from centre. Set the new metalwork just behind the ink.
  s.wall(0,far?-14.1:14.95,far?0:pi);
  add(0,6.46,-6.38,44.5,13.15,.35,ink);
  add(0,9.54,-1.78,38,6.4,.46,lead);
  roofRack(s,skin,false);
  passage(s,skin,far);
  for (const a of sides) {
    const neon=a>0?ice:0xf666cc;
    const light=a>0?0x4782ac:0xae638e;
    // Wrap the end gallery behind the bleacher bank. The last landing
    // has steps to the higher gallery and a railing facing the floor.
    add(a*9.12,1.86,-.34,11.42,.27,2.41,iron);
    for (let j=0;j<3;j++) {
      add(a*(14.75+j*.285),2+j*.18,-.51,.3,.17,1.22,steel);
    }
    add(a*16.33,2.41,-.52,1.95,.24,1.53,lead);
    rail(s,a*16.24,2.53,.28,1.79);
    for (const u of [4.02,9.88,14.65]) {
      add(a*u,3.23,-.13,.35,6.48,.63,lead);
      add(a*u,4.32,.199,.108,3.01,.099,silver,.1);
      for (const h of [.19,2.1,5.89]) add(a*u,h,-.08,.54,.23,.82,steel);
      for (let j=0;j<3;j++) add(a*u,2.6+j*.26,.24,.34,.097,.041,0xfdd102,.08,.44);
    }
    const gate=a*7;
    if (far) {
      add(gate,4.12,-.88,5.37,4.28,.75,lead);
      skin.panel(gate,4.12,-.476,5.33,4.27,light,0);
      for (const x of [4.51,9.49]) {
        add(a*x,4.13,-.35,.2,4.13,.28,iron);
        add(a*x,4.31,-.17,.055,2.42,.08,neon,1.17);
      }
      add(gate,6.13,-.09,5.6,.29,1.14,steel);
      add(gate,5.94,.37,3.26,.064,.18,neon,1.08);
      glow(gate,5.91,.46,3.99,neon,.48);
    } else {
      controlRoom(s,skin,gate,1.92,-2.79,5.46,neon);
      rail(s,gate,2.01,-.11,5.72);
      for (const h of [5.43,5.83]) {
        skin.pipe([[a*4.28,6.64],[a*4.28,h],[a*9.56,h],[a*9.56,6.64]],-.27,.12,steel);
      }
    }
    // Each riser seats inside the overhead louver, behind its lower lip.
    // The ladders and tanks stand in front of a second wall.
    const bay=a*12.27;
    skin.panel(bay,3.4,-3.26,5.82,6.81,light,0);
    for (let j=0;j<3;j++) {
      const x=a*(10.46+j*.49), u=a*(13.34+j*.41);
      skin.pipe([[x,1.38],[x,5.22+j*.51],[u,5.22+j*.51],[u,7.84]],
        -.77,.174,j===1?copper:light);
      add(u,7.49,-.77,.404,.14,.404,iron,0,0,'drum');
      for (const v of [2.35,4.85]) add(x,v,-.77,.45,.13,.45,steel,.2,0,'drum');
    }
    valve(s,skin,a*10.95,3.79,-.77,.82);
    add(a*12.67,3.59,-1.28,1.51,3.32,1.51,steel,.17,0,'drum');
    for (const y of [2.28,4.7,5.18]) add(a*12.67,y,-1.28,1.67,.14,1.67,iron,.13,0,'drum');
    for (const x of [13.55,14.18]) add(a*x,4.16,-.17,.068,4.41,.073,silver,.14);
    for (let j=0;j<13;j++) add(a*13.865,2.17+j*.332,-.17,.65,.06,.08,steel,.21);
    rail(s,bay,2.01,.13,4.39);
    add(a*16.08,3.61,-2.69,2.81,7.31,1.12,lead);
    skin.panel(a*16.08,3.63,-2.1,2.75,7.19,light);
    add(a*16.05,4.64,-.97,1.91,.081,.31,neon,1.4);
    glow(a*16.08,4.33,-.57,3.39,neon,.45);
  }
}
