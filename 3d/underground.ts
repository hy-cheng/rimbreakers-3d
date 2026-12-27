import { Color, Mesh, type Object3D } from 'three';
import { addFan, addSilhouette, fanBank } from './arenaFans';
import { Stage, banners, stands, pi, sides, iron, ice } from './venueStage';
import { Steel } from './undergroundSteel';
import { endWorks, sideWorks, turbine, signOffset, bayDepth, stackDepth } from './undergroundWorks';

const hallEnd = 18.39;

function speaker(s: Stage, x: number, neon: number) {
  const { add } = s;
  s.shadow(x,-.01,1.24,1.54,1.8);
  add(x,1.06,1.15,.97,2.12,.86,0x182034);
  for (const h of [.58,1.53]) {
    add(x,h,1.59,.79,.07,.79,0x62748a,0,0,'drum',pi/2);
    add(x,h,1.65,.706,.08,.706,0x131527,0,0,'drum',pi/2);
    add(x,h,1.69,.31,.12,.31,iron,0,0,'drum',pi/2);
  }
  add(x,2,1.6,.52,.028,.034,neon,1.7);
}

// A small live sound desk sits in front of the loading bay. The VU bars
// scale from their feet, sharing the chaser clock with the light strips.
function soundDesk(s: Stage, near: boolean) {
  const { add, shadow, glow } = s;
  const x = near ? .35 : -.35;
  const stage = fanBank(s.group,'z',near?12.13:-11.28);
  // The mixing platform occupies the first 2.5 metres of this passage.
  for (const [u,z] of [[-1.96,-3.05],[-1.21,-3.46],[1.69,-4.52]]) {
    const guest=s.point(u,.027,z);
    addSilhouette(stage,'block-crowd',0,guest.x,guest.y,guest.z,near?pi:0,1.79,.22,u>0);
  }
  const dark = 0x15162f, steel = 0x56617c;
  shadow(0,.013,-.71,6.16,1.85);
  add(0,.12,-1.37,5.6,.21,2.31,0x212640);
  add(0,.76,-.78,4.52,1.1,.71,dark);
  add(0,1.31,-.78,4.63,.079,.76,steel);
  add(0,.76,-.41,4.33,.8,.038,0x090d16);
  for (let j=0; j<40; ++j) {
    const u = (j-19.5)*.103;
    const tint = new Color(0xd344fe).lerp(new Color(ice),j/39);
    add(u,.75,-.376,.074,.66,.02,tint.getHex(),1.47,0,'box',0,.2+Math.abs(u)*4.41);
  }
  // A six-channel mixer between the platters. The recessed fader slots
  // and cue lights have separate silhouettes in the low sideline view.
  add(0,1.41,-.78,1.02,.119,.61,iron);
  for (let i=0;i<6;i++) {
    const u=(i-2.5)*.154;
    add(u,1.473,-.81,.044,.012,.28,dark);
    add(u,1.5,-.87+.043*(i*5%4),.119,.046,.039,0xc2ccdc,.24);
    add(u,1.484,-.56,.095,.027,.057,i<3?0xff83bd:ice,.83);
  }
  const p = s.point(x,.23,-1.4);
  addFan(stage,'block-crowd',near?7:9,p.x,p.y,p.z,near?pi:0,1.91,.93,near,0xccaaff);
  for (const k of sides) {
    const neon = k>0 ? ice : 0xe460e2;
    add(k*1.12,1.38,-.78,.88,.08,.59,dark);
    add(k*1.12,1.44,-.78,.47,.04,.47,steel,.09,0,'drum');
    add(k*1.12,1.47,-.78,.4,.026,.4,dark,.3,0,'drum');
    add(k*1.12,1.49,-.78,.119,.025,.119,neon,1.4,0,'drum');
    add(k*1.44,1.47,-.98,.066,.098,.066,steel);
    add(k*1.365,1.524,-.89,.198,.027,.037,0xc4c8db,.28);
    add(k*1.91,1.42,-.8,.39,.12,.45,iron);
    for (let i=0;i<3;i++) add(k*1.91,1.489,-.94+i*.113,.27,.021,.052,neon,.81);
    for (const y of [.29,1.23]) add(k*2.19,y,-.373,.18,.145,.072,steel);
    add(k*2.38,.85,-1.58,.6,1.26,.63,dark);
    for (const y of [.58,1.12]) {
      add(k*2.38,y,-1.24,.48,.062,.48,steel,.1,0,'drum',pi/2);
      add(k*2.38,y,-1.19,.38,.056,.38,dark,.1,0,'drum',pi/2);
      add(k*2.38,y,-1.15,.15,.055,.15,neon,.35,0,'drum',pi/2);
    }
    add(k*2.19,.75,-.39,.042,.91,.05,neon,1.63);
    glow(k*2.19,.75,-.33,1.43,neon,.34);
  }
}

export function underground(s: Stage, root: Object3D) {
  // Retain the slab, treads and cut metal type from the installed hall.
  // The old solid wall and shutter close off the new service passages.
  root.getObjectByName('Underground')?.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node.material.name === 'Faded') {
      // Bring just SECTOR 06 forward onto the lintel, below the HUD.
      // Stencilled bay numbers 01 and 02 stay on their original walls.
      const p=node.geometry.getAttribute('position');
      for (let i=0;i<p.count;i++) {
        if (Math.abs(p.getX(i))<3) p.setZ(i,p.getZ(i)+signOffset);
      }
      p.needsUpdate=true;
      node.geometry.computeBoundingBox();
      node.geometry.computeBoundingSphere();
    } else if (node.material.name !== 'Slab' && node.material.name !== 'Wood') node.visible=false;
  });
  // The exported broadcast shell also carries the old upper walls. Keep
  // the ceiling truss and lighting, but open the return side of the hall.
  root.getObjectByName('BroadcastCutawayUnderground')?.traverse(node => {
    if (node instanceof Mesh && ['Wall','Ash'].includes(node.material.name)) node.visible=false;
  });
  const skin = new Steel(s);
  const { add, glow } = s;
  const pink = 0xf666cc, steel = 0x62748a, dark = 0x182034;
  banners(s, false);
  stands(s, false);
  for (const side of sides) {
    s.wall(side * hallEnd, 0, -side * pi / 2);
    const bank = fanBank(s.group,'x',side*15.19);
    endWorks(s,skin,side);
    for (const a of sides) {
      const neon = a === side ? pink : ice;
      // Seat the projecting rotor and inner stack inside the reveal.
      // This clears the near baseline on a turn from the backcourt.
      s.wall(side * (hallEnd + bayDepth), 0, -side * pi / 2);
      turbine(s,skin,a*4.5,neon);
      s.wall(side * (hallEnd + bayDepth + 1.14), 0, -side * pi / 2);
      speaker(s,a*1.74,neon);
      s.wall(side * (hallEnd + stackDepth), 0, -side * pi / 2);
      for (const x of [8.41,9.47]) speaker(s,a*x,neon);
      glow(a*8.96,2.43,1.75,4.3,neon,.42);
      // Steel crowd rails align with the turbine bays.
      s.wall(side * hallEnd, 0, -side * pi / 2);
      const railX = a*5.4;
      s.shadow(railX,-.01,3.15,7.8,1.6);
      add(railX,.07,3.15,5.81,.15,1.4,0x25223c);
      for (let i=0; i<7; ++i) {
        const x = a*(3.08+.76*i) + (s.random()-.5)*.12;
        const z = 3.19 + (s.random()-.5)*.31;
        const p = s.point(x,.145,z);
        const n = (i*7 + (side>0?2:5) + (a>0?2:0))%10;
        const height = (i%2 ? 1.9 : 1.68)+s.random()*.15;
        addFan(bank,i%2?'rally':'block-crowd',n,p.x,p.y,p.z,-side*pi/2,height,.86,s.random()>.5,
          a===side?0xffc8f4:0xb8e6ff);
        s.shadow(x,.145,z,.9,.48,bank);
      }
      for (const i of [-2,-1,0,1,2]) {
        add(railX+i*1.38,.54,3.86,.077,1.05,.074,steel);
        add(railX+i*1.38,.09,3.86,.24,.18,.21,dark);
      }
      add(railX,1.07,3.86,5.64,.067,.087,iron);
      add(railX,.31,3.86,5.64,.09,.07,steel);
      add(railX,.32,3.91,5.5,.037,.04,neon,1.45);
    }
  }
  for (const z of sides) {
    sideWorks(s,skin,z < 0);
    const position = z > 0 ? 11.02 : -10.17;
    const yaw = z > 0 ? pi : 0;
    s.wall(0, position, yaw);
    // The near rail overlaps the Broadcast cut. Draw the complete strip
    // with its own bank so it leaves with the first row of spectators.
    const rail = z > 0 ? new Stage(s.clock) : s;
    rail.wall(0,position,yaw);
    const frontRow=fanBank(s.group,'z',position);
    soundDesk(s,z>0);
    for (let j = -2; j <= 2; j++) {
      add(j * 1.19, .002, -2.17, 1.16, .024, 2.97, 0x455269);
      for (const a of sides) add(j * 1.19 + a * .41, .023, -.81, .11, .02, .064, steel);
    }
    add(0, .002, -.43, 5.96, .024, .42, dark);
    for (let j = -18; j <= 18; j++) add(j * .16, .025, -.43, .071, .024, .39, steel);
    for (const a of sides) {
      const neon = a < 0 ? pink : ice;
      // Guard the shutter guides with banded bollards on bolted feet.
      for (const u of [-.54, -2.61]) {
        add(a * 3.41, .053, u, .48, .126, .47, iron);
        add(a * 3.41, .58, u, .26, 1.08, .26, 0x344153);
        for (const y of [.73, .94]) add(a * 3.41, y, u, .272, .096, .272, 0xfdd102, .17);
        add(a * 3.41, 1.13, u, .29, .069, .29, steel);
      }
      add(a * 3.41, .53, -1.58, .11, .12, 2.07, steel);
      // Return rails, power cabinets and pipe collars at the outer bays.
      for (const x of [3.54, 15.34]) {
        add(a * x, .28, -3.32, .69, .56, .63, dark);
        add(a * x, .57, -3.32, .68, .1, .62, steel);
      }
      if (z < 0) {
        // Support the six imported oak treads from the concrete floor.
        for (let j=0;j<6;j++) {
          const height=.39+j*.31;
          add(a*9.4,height*.5,-.83-j*.49,10.1,height,.48,iron);
        }
      }
      for (const x of [4.38,14.42]) {
        for (const end of [0,1]) add(a*x,.89+end*1.55,-.82-end*2.45,.07,1.19,.07,iron);
        add(a*x,2.25,-2.045,.084,.084,2.91,steel,0,0,'box',.564);
      }
      const cabinet = a * 16.08;
      add(cabinet, .58, -3.25, 1.04, 1.18, .72, iron);
      add(cabinet, .61, -2.87, .92, 1.02, .056, 0x55617a);
      for (let k = 0; k < 4; k++) add(cabinet, .29 + k * .102, -2.82, .64, .043, .07, dark);
      add(cabinet, .93, -2.82, .17, .065, .07, neon, 1.3);
      rail.add(a * 9.37, .294, .25, 10.11, .588, .44, dark);
      // The low neon fascia doubles as the front lip of the bleachers.
      // Keep the chasing strip visible below the shoes and stop at the
      // service aisles either side of the sound desk.
      rail.add(a*9.37,.617,.204,10.1,.058,.56,steel);
      rail.add(a*9.37,.094,.705,10.11,.188,.49,iron);
      for(let i=0;i<14;i++) {
        const x=a*(4.76+i*.71);
        const p=s.point(x,.191,.68);
        const n=(3*i+4+a+2*z)%10;
        addFan(frontRow,'bleachers',n,p.x,p.y,p.z,yaw-a*.16,
          1.26+.064*Math.sin(1.9*x),.87,i%3===0,a<0?0xffc2f2:0xc9ddff);
        s.shadow(x,.188,.68,.98,.48,frontRow);
      }
      rail.shadow(a*9.37,-.01,.88,11.16,.95);
      for (let j = 0; j < 34; j++) {
        rail.add(a * (4.55 + .29 * j), .093, .962, .148, .123, .04, neon, 1.64, -.4, 'box', 0, -j * .32 - .1);
      }
      for (const x of [5, 8, 11, 14]) rail.glow(x * a, .115, 1.02, 1.77, neon, .4);
      for (const x of [3.54, 15.34]) {
        add(x * a, 2.6, -3.32, .34, 5.2, .32, iron);
        add(x * a, 2.86, -3.13, .145, 4, .04, neon, 2.16);
        glow(x * a, 2.48, -3, 3.8, neon, .45);
      }
    }
    if (rail !== s) {
      rail.finish(false,false);
      fanBank(s.group,'z',11.85).add(rail.group);
    }
  }
  skin.mount();
}
