import { CanvasTexture, Color, FrontSide, SRGBColorSpace, type Object3D, type Texture } from 'three';
import { addFan, fanBank } from './arenaFans';
import { Facades } from './facades';

type Venue = 'foundry' | 'halo' | 'pavilion';
type Point = [number,number,number];
type Paint = CanvasRenderingContext2D;
const sides = [-1,1];
const black = 0x090d16, iron = 0x26303d, nickel = 0x92a3b6;
const gold = '#FDD102';

const finishes = {
  foundry: { panel:0x8e2231, cap:0x623929, edge:0xbb724c, light:0xffbd88, cast:0xffeee0 },
  halo: { panel:0x3d5063, cap:0x26272a, edge:0x73767a, light:0xfafaf7, cast:0xfaf8f5 },
  pavilion: { panel:0x124b40, cap:0x634438, edge:0xd78e54, light:0x89e6cd, cast:0xedf8ff },
};

function surface(w:number,h:number,paint:(c:Paint,w:number,h:number)=>void) {
  const canvas = document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  paint(canvas.getContext('2d')!,w,h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Share the worktop finish and its contact shading with the lightbox.
function worktop(c:Paint,id:Venue,w:number) {
  const colors = id==='halo' ? ['#414347','#2c2e31','#525456'] :
    id==='foundry' ? ['#654131','#402e29','#794735'] : ['#9b6444','#6c4631','#aa6d47'];
  const satin = c.createLinearGradient(0,96,0,192);
  satin.addColorStop(0,colors[0]);
  satin.addColorStop(.65,colors[1]);
  satin.addColorStop(1,colors[2]);
  c.fillStyle = satin;
  c.fillRect(0,96,w,96);
  if (id!=='halo') {
    for (let j=0; j<42; j++) {
      const u = (j*193)%w, y = 101+(j*17)%84;
      c.strokeStyle = j%3 ? '#35170844' : '#ffc48631';
      c.beginPath();
      c.moveTo(u,y);
      c.bezierCurveTo(u+38,y+3,u+79,y-2,u+156,y);
      c.stroke();
    }
  }
  for (const x of [149,384,619]) {
    const shade = c.createRadialGradient(x,124,3,x,124,59);
    shade.addColorStop(0,'#080e1ac4');
    shade.addColorStop(1,'#080e1a00');
    c.fillStyle=shade;
    c.fillRect(x-60,96,120,96);
  }
}

// Keep the front a single mipmapped plane, even for the exposed bulbs.
function lightbox(id: Venue) {
  return surface(768,192,(c,w) => {
    worktop(c,id,w);
    const h = 96;
    if (id==='halo') {
      const steel = c.createLinearGradient(0,0,0,h);
      steel.addColorStop(0,'#272b30');
      steel.addColorStop(.64,'#464b50');
      steel.addColorStop(1,'#24262a');
      c.fillStyle = steel;
      c.fillRect(0,0,w,h);
      c.transform(1,0,-.86,1,0,0);
      for (const [i,tint] of ['#454b53','#65717a','#5b96ba','#e8f1f3','#93a3ae','#565d63'].entries()) {
        c.fillStyle = tint;
        c.fillRect(118+i*97,0,98,h);
      }
      return;
    }
    const warm = id==='foundry';
    const field = c.createLinearGradient(0,0,0,h);
    field.addColorStop(0,warm ? '#933421' : '#0b554e');
    field.addColorStop(.47,warm ? '#e57229' : '#2baf99');
    field.addColorStop(1,warm ? '#a1381a' : '#156e60');
    c.fillStyle = field;
    c.fillRect(0,0,w,h);
    const pitch = warm ? 16 : 9.6;
    for (let y=pitch/2; y<h; y+=pitch) {
      for (let x=pitch/2; x<w; x+=pitch) {
        if (warm) {
          c.globalAlpha = .29;
          c.fillStyle = gold;
          c.beginPath();
          c.arc(x,y,pitch*.44,0,2*Math.PI);
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = '#ffe3bd';
          c.beginPath();
          c.arc(x,y,pitch*.256,0,2*Math.PI);
          c.fill();
        } else {
          c.fillStyle = '#99efd9';
          c.fillRect(x-2.5,y-2.5,5,5);
        }
      }
    }
  });
}

// Share two contact shapes between the desks and both baseline banks.
function contactMap() {
  return surface(256,128,(c) => {
    const oval = c.createRadialGradient(64,64,0,64,64,61);
    oval.addColorStop(0,'#020614d8');
    oval.addColorStop(.49,'#030713a8');
    oval.addColorStop(.86,'#03071336');
    oval.addColorStop(1,'#03071300');
    c.fillStyle = oval;
    c.fillRect(0,0,128,128);
    c.fillStyle = '#0307151b';
    for (let i=1; i<=14; i++) c.fillRect(129+i*.36,i,126-i*.72,128-2*i);
  });
}

function contact(shade:Facades,x:number,z:number,w:number,d:number,desk=false) {
  const l=x-w/2, r=x+w/2, a=z-d/2, b=z+d/2;
  shade.quad([l,.001,b],[r,.001,b],[r,.001,a],[l,.001,a],0xffffff,1,
    desk ? [.502,0,.998,1] : [.002,0,.498,1]);
}

function mountContacts(bank:Object3D,shade:Facades,map:Texture) {
  const mesh = shade.mount(bank,'Courtside · contact shadows',map);
  mesh.material.transparent = true;
  mesh.material.side = FrontSide;
  mesh.material.depthWrite = false;
}

// A short cable lies flat on the desk or the rubber floor.
function cord(frame:Facades,y:number,x:number,z:number,u:number,v:number,bend:number) {
  const dx=u-x, dz=v-z, len=Math.hypot(dx,dz);
  const point = (t:number,s:number):Point => {
    const d = (bend*Math.sin(Math.PI*t)+s*.009)/len;
    return [x+dx*t-dz*d,y,z+dz*t+dx*d];
  };
  for (let j=0; j<7; j++) {
    const a=j/7, b=(j+1)/7;
    frame.quad(point(a,1),point(b,1),point(b,-1),point(a,-1),black);
  }
}

function laptop(frame:Facades,x:number,led:number) {
  frame.block(x,1.054,-9.195,.415,.028,.28,iron);
  frame.block(x,1.071,-9.16,.38,.009,.133,black);
  frame.block(x,1.071,-9.283,.135,.008,.067,0x495568);
  // Hinge at the far side of the keyboard, leaning toward the court.
  const p = (u:number,h:number,d:number):Point => [x+u,1.064+h,-9.077+h*.29+d];
  frame.quad(p(-.21,0,0),p(.21,0,0),p(.21,.253,0),p(-.21,.253,0),0x536072);
  frame.quad(p(-.21,0,-.023),p(.21,0,-.023),p(.21,.253,-.023),p(-.21,.253,-.023),black);
  frame.quad(p(-.19,.018,-.027),p(.19,.018,-.027),p(.19,.232,-.027),p(-.19,.232,-.027),led,.36);
  for (const s of sides) {
    const u=s*.21;
    frame.quad(p(u,0,0),p(u,0,-.023),p(u,.253,-.023),p(u,.253,0),iron);
  }
  frame.block(x,1.318,-9.015,.421,.012,.029,nickel);
  frame.block(x+.165,1.096,-9.063,.043,.014,.014,led);
  cord(frame,1.045,x+.192,-9.147,x+.465,-8.943,.067);
  frame.block(x+.463,1.046,-8.946,.074,.01,.06,black);
}

function gooseneck(frame:Facades,x:number) {
  frame.block(x,1.06,-9.269,.129,.04,.106,black);
  frame.block(x,1.128,-9.269,.022,.109,.026,iron);
  frame.quad([x-.012,1.178,-9.269],[x+.012,1.178,-9.269],
    [x+.012,1.25,-9.397],[x-.012,1.25,-9.397],iron);
  frame.quad([x,1.165,-9.278],[x,1.181,-9.256],[x,1.26,-9.394],[x,1.244,-9.416],iron);
  frame.block(x,1.255,-9.404,.058,.056,.102,black);
  frame.block(x,1.242,-9.365,.06,.034,.021,0x964537);
}

function consoleDesk(frame:Facades,x:number,led:number) {
  frame.block(x,1.085,-9.19,.44,.089,.314,iron);
  frame.block(x-.052,1.132,-9.14,.286,.018,.099,led,.55);
  for (let i=0; i<5; i++) {
    frame.block(x-.144+i*.069,1.132,-9.25,.028,.018,.09,black);
    frame.block(x-.144+i*.069,1.148,-9.27+(i%3)*.021,.051,.02,.024,nickel);
  }
  frame.block(x+.154,1.145,-9.121,.074,.042,.066,0xb53a43);
  cord(frame,1.045,x-.139,-9.04,x-.48,-8.931,.052);
}

function scorer(frame:Facades,bank:Object3D,x:number,index:number,led:number,cast:number,station:number) {
  // The seated operator's eye line clears the raised laptop lid.
  frame.block(x,.206,-9.825,.116,.414,.103,black);
  frame.block(x,.035,-9.824,.449,.075,.36,iron);
  frame.block(x,.417,-9.776,.54,.112,.43,iron);
  frame.block(x,.76,-10.044,.543,.69,.115,black);
  frame.block(x,.857,-9.971,.487,.431,.071,0x35445b);
  addFan(bank,'press',index,x,.415,-9.628,-Math.sign(x)*.19,1.096,.88,x<0,cast);
  if (station===2) consoleDesk(frame,x+.17,led);
  else laptop(frame,x+(station===1 ? -.23 : .16),led);
  if (station===1) gooseneck(frame,x+.23);
  else {
    frame.block(x-.339,1.049,-9.185,.245,.018,.285,0x97a5af);
    frame.block(x-.339,1.061,-9.185,.225,.008,.26,0xe4e1d7,.84);
    frame.block(x-.427,1.07,-9.183,.015,.013,.163,iron);
  }
}


function scorerTable(bank:Object3D,frame:Facades,panels:Facades,shade:Facades,
  id:Venue,side:number,accent?:Color) {
  const finish = finishes[id], x = side*6.55;
  const club = accent?.getHex() ?? finish.panel;
  const { cap,edge,light,cast } = finish;
  contact(shade,x,-9.405,5.95,1.45,true);
  frame.block(x,.051,-9.085,5.76,.111,.695,black);
  frame.block(x,.526,-9.108,5.87,.893,.71,iron);
  frame.block(x,1.004,-9.078,5.95,.072,.796,cap);
  panels.quad([x-2.949,1.042,-8.706],[x+2.949,1.042,-8.706],
    [x+2.949,1.042,-9.449],[x-2.949,1.042,-9.449],0xffffff,1,[0,.525,1,.975]);
  frame.block(x,.954,-8.705,5.86,.031,.048,edge);
  frame.block(x,.109,-8.731,5.82,.034,.076,edge);
  for (const y of [.146,.935]) frame.block(x,y,-8.726,5.66,.057,.084,black);
  for (const s of sides) {
    frame.block(x+s*2.884,.505,-9.093,.144,.929,.782,black);
    frame.block(x+s*2.89,.539,-8.697,.104,.785,.026,club);
    frame.block(x+s*2.889,.54,-8.681,.048,.485,.002,light,.81);
    // Bevelled shoulders and venue-specific end returns read in Action Cam.
    const u = x+s*2.961;
    frame.quad([u,.214,-9.412],[u,.214,-8.77],[u,.9,-8.77],[u,.9,-9.412],club,.62);
    if (id==='pavilion') {
      for (let i=0; i<5; i++) {
        frame.block(x+s*2.966,.539,-8.858-i*.115,.018,.669,.067,edge);
      }
    } else if (id==='halo') {
      for (const y of [.265,.809]) frame.block(x+s*2.966,y,-9.09,.018,.035,.54,light);
    } else {
      for (const z of [-9.353,-8.833]) for (const y of [.279,.817]) {
        frame.block(x+s*2.967,y,z,.016,.046,.046,nickel);
      }
    }
  }
  // Leave a dark field behind the separate 5.55 x .71 m home nameplate.
  const face: [Point,Point,Point,Point] = [[x-2.814,.174,-8.702],[x+2.814,.174,-8.702],
    [x+2.814,.908,-8.702],[x-2.814,.908,-8.702]];
  if (side<0 && accent) frame.quad(...face,new Color(black).lerp(accent,.038).getHex());
  else panels.quad(...face,0xffffff,1,[0,.006,1,.494]);

  const team = side<0 ? [0,3,6] : [4,8,2];
  for (const [i,index] of team.entries()) {
    scorer(frame,bank,x+(i-1)*1.807,index,light,cast,side>0 ? 2-i : i);
  }
}

// A compact court camera on a floor plate. The lens hood and the glass
// have their own depth, so the lens reads during an end-to-end orbit.
function remoteCamera(frame:Facades,x:number,led:number) {
  frame.block(x,.045,-.025,.41,.097,.431,black);
  frame.block(x,.104,-.025,.25,.057,.226,iron);
  frame.block(x,.226,-.083,.349,.202,.36,0x222d38);
  frame.block(x,.308,-.117,.282,.096,.279,iron);
  frame.block(x,.383,-.148,.192,.06,.136,black);
  frame.block(x,.334,.035,.098,.035,.027,led);
  for (const s of sides) frame.block(x+s*.179,.223,-.102,.036,.15,.164,0x415061);
  const p = (a:number,r:number,z:number):Point => [x+r*Math.cos(a),.232+r*Math.sin(a),z];
  for (let i=0; i<10; i++) {
    const a = i*Math.PI/5, b=(i+1)*Math.PI/5;
    const tube = (r:number,u:number,z:number,v:number,color:number) =>
      frame.quad(p(a,r,z),p(b,r,z),p(b,u,v),p(a,u,v),color,.86+.27*Math.sin(a));
    tube(.081,.081,.091,.22,iron);
    tube(.086,.086,.18,.21,nickel);
    tube(.087,.12,.21,.335,black);
    tube(.12,.084,.335,.333,0x384353);
    tube(.084,.07,.333,.281,black);
    tube(.07,0,.281,.281,0x193760);
  }
  frame.block(x-.031,.256,.289,.039,.023,.008,0x76a5ba);
}

function kitCase(frame:Facades,x:number,club:number) {
  frame.block(x,.129,-.111,.536,.267,.368,0x19222e);
  frame.block(x,.263,-.111,.548,.072,.379,iron);
  frame.block(x,.222,.076,.484,.041,.022,club);
  frame.block(x,.333,-.124,.218,.029,.05,black);
  for (const s of sides) {
    frame.block(x+s*.092,.317,-.124,.032,.058,.051,black);
    frame.block(x+s*.185,.226,.088,.064,.094,.028,nickel);
    frame.block(x+s*.254,.126,.062,.031,.211,.048,0x3a485a);
  }
}

function endPress(root:Object3D,id:Venue,side:number,map:Texture,accent?:Color) {
  const bank = fanBank(root,'x',side*13.5);
  bank.name = 'Courtside · baseline press ' + side;
  bank.position.x = side*14.2;
  bank.rotation.y = -side*Math.PI/2;
  const gear = new Facades(), shade = new Facades();
  const { panel, light, cast } = finishes[id];
  // Two people per wing, one seated and one kneeling. Leave the central
  // stanchion, both sides of the backboard and the crossing lane clear.
  const crews = side>0 ? [[1,0],[4,9]] : [[5,2],[6,7]];
  for (const [i,wing] of sides.entries()) {
    for (const [j,index] of crews[i].entries()) {
      const x = wing*(j===0 ? 1.935 : 2.997);
      const z = j===0 ? .041 : -.086;
      const height = [1,5,7,9].includes(index) ? 1.098 : .981;
      addFan(bank,'press',index,x,.002,z,-wing*(.37+.13*j),height,.85,
        (wing>0)!==(index===5),cast);
      contact(shade,x,z,1.22,.966);
    }
    const x = wing*3.86;
    contact(shade,x,-.024,.866,.845);
    if (wing===side) {
      remoteCamera(gear,x,light);
      cord(gear,.004,x,-.152,x-wing*.65,-.46,-wing*.117);
    } else kitCase(gear,x,accent?.getHex() ?? panel);
  }
  gear.mount(bank,'Courtside · floor cameras and media cases');
  mountContacts(bank,shade,map);
}

export function courtsidePress(root:Object3D,id:Venue,accent?:Color):void {
  const map = contactMap();
  const sideline = fanBank(root,'z',-8.68);
  sideline.name = 'Courtside · scorer tables';
  const frame = new Facades(), panels = new Facades(), shade = new Facades();
  for (const side of sides) {
    scorerTable(sideline,frame,panels,shade,id,side,accent);
    endPress(root,id,side,map,accent);
  }
  frame.mount(sideline,'Courtside · desks, controls and microphones');
  panels.mount(sideline,'Courtside · LED panels',lightbox(id));
  mountContacts(sideline,shade,map);
}

