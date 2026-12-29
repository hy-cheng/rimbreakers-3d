import {
  BoxGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import type { CourtCamera } from '../court';
import { type Artwork, addFan, fanBank, hallColors, tunnelSide, tunnelGuests } from './arenaFans';
import { parkShell, parkTunnel } from './floodlightPark';
import { foundryShell, foundryTunnel } from './foundry';
import { haloShell, haloTunnel } from './halo';
import { pavilionPlanter, pavilionShell, pavilionTunnel } from './pavilion';
import { courtsidePress } from './courtsidePress';
import { singleBowlFloor } from './singleBowlFloor';

type Hall = keyof typeof hallColors;
type Point = [number, number, number];
const style = {
  foundry: {
    shell:foundryShell, arch:foundryTunnel, chair:0x6d212a, shade:0x241923,
    stone:0x544745, tread:0x71615a, metal:0x39363e, rail:0x998375, light:0xffbe86, wash:0xffbb89,
  },
  halo: {
    shell:haloShell, arch:haloTunnel, chair:0x44474a, shade:0x18191b,
    stone:0x606162, tread:0x868584, metal:0x303134, rail:0x96989b, light:0xfafaf7, wash:0xe4e5e6,
  },
  floodlightpark: {
    shell:parkShell, arch:parkTunnel, chair:0x523686, shade:0x171332,
    stone:0x393457, tread:0x766a94, metal:0x282641, rail:0xabb5d4, light:0xffe4b5, wash:0xa09aff,
  },
  pavilion: {
    shell:pavilionShell, arch:pavilionTunnel, chair:0x185248, shade:0x10242a,
    stone:0x3a4547, tread:0x876b53, metal:0x273d42, rail:0xc78a57, light:0xffe7b7, wash:0x69d2bf,
  },
};
const sides = [-1,1];
// Start the first seats at parquet level. Keep the back row aligned with
// the tunnel roof and turn only the last two chair widths at each corner.
const rows=9, run=.78, low=.012, last=3.30, rise=(last-low)/(rows-1);
const sideLine=10.15, endLine=15.4, curve=1.20;
const door=3.48, lintel=2.86, jamb=door/2+.35;
const portal=3.5; // distance along the corner bisector from the two seating lines
const up=new Vector3(0,1,0);

// One instanced batch per camera cutaway. Steps, chair backs, rails and
// the little pools of aisle light stay attached to the same seating bank.
class Bank {
  private parts: {matrix:Matrix4,color:number}[]=[];
  readonly tone: typeof style[Hall];
  readonly team: number;
  readonly seat: number;
  constructor(readonly group:Group, readonly id:Hall, private seed:number, accent?:Color) {
    const tone = this.tone=style[id];
    this.seed+=hallColors[id];
    this.team=accent?.getHex() ?? hallColors[id];
    this.seat=accent && id!=='halo' ? new Color(tone.chair).lerp(accent,.18).getHex() : tone.chair;
  }
  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0) {
    const matrix=new Matrix4().makeRotationY(yaw).scale(new Vector3(w,h,d)).setPosition(x,y,z);
    this.parts.push({matrix,color});
  }
  bar(from:Point,to:Point,r:number,color:number) {
    const start=new Vector3(...from), delta=new Vector3(...to).sub(start);
    const size=new Vector3(r,delta.length(),r);
    const center=start.addScaledVector(delta,.5);
    const q=new Quaternion().setFromUnitVectors(up,delta.normalize());
    this.parts.push({matrix:new Matrix4().compose(center,q,size),color});
  }
  finish() {
    const cube=new BoxGeometry();
    const normals=cube.getAttribute('normal'), shade:number[]=[];
    for(let i=0;i<normals.count;i++) {
      const l=normals.getY(i)>0 ? 1.15 : normals.getY(i)<0 ? .22
        : .77-.14*normals.getX(i)+.13*normals.getZ(i);
      shade.push(l,l,l+.025);
    }
    cube.setAttribute('color',new Float32BufferAttribute(shade,3));
    const mesh=new InstancedMesh(cube,new MeshBasicMaterial({vertexColors:true,toneMapped:false}),this.parts.length);
    mesh.name=this.group.name+' · fittings';
    const color=new Color();
    for(const [i,p] of this.parts.entries()) {
      mesh.setMatrixAt(i,p.matrix);
      mesh.setColorAt(i,color.setHex(p.color));
    }
    this.group.add(mesh);
  }
}


// Positive depth points up the bleachers. A fan's nominal position is
// their shoes, just in front of the chair. Vary the occupied silhouette,
// never the depth or direction of the stand, when the camera moves.
function chair(b: Bank, x:number, y:number, z:number, nx:number, nz:number, row:number) {
  const yaw=Math.atan2(-nx,-nz);
  const idx=Math.floor(b.random()*10);
  const near=row<2, outer=row>=6;
  const empty=b.random() < (outer ? .066 : .034);
  const depth=z*tunnelSide(b.id);
  const besideTunnel=x>11 && depth>6 && Math.abs(x-depth-endLine+sideLine)<5;
  const standing=!empty && b.random() < (near ? .06 : outer ? .32 : .16) && !(besideTunnel && row<4);
  const width=row < 0 ? .58 : .52;
  b.box(x+nx*.264,y+.558,z+nz*.264,width,.498,.098,b.seat,yaw);
  if(empty || near || standing) {
    b.box(x+nx*.113,y+.368,z+nz*.113,width,.101,.37,b.seat,yaw);
    if(row<0) {
      // Folding chairs out on the floor. The feet straddle the seat pan.
      for (const s of sides) {
        const leg=(d:number,h:number):Point=>[x+nx*d+s*nz*.213,y+h,z+nz*d-s*nx*.213];
        b.bar(leg(-.103,0),leg(.262,.349),.039,b.tone.metal);
        b.bar(leg(.328,0),leg(-.046,.349),.039,b.tone.metal);
      }
    } else if(row===0) b.box(x+nx*.118,y+.175,z+nz*.118,.29,.35,.115,b.tone.metal,yaw);
  }
  if(empty) return;
  const sheet=standing ? b.random()<.68 ? 'rally' : 'block-crowd'
    : near && b.random()<.53 ? 'curbside' : 'bleachers';
  const stature=(standing ? sheet==='rally' ? 1.986 : 1.692 : 1.26) + b.random()*.148;
  // Reduce the spill into the audience, leaving the court, press and
  // backboards under the original game lights. Shade is linear RGB.
  const shade=.82*(1-.036*row)*(.86+b.random()*.22);
  addFan(b.group,sheet,idx,x-nx*.102,y+.009,z-nz*.102,yaw,stature,shade,b.random()<.5);
}

function grandstand(b:Bank, end:boolean, sign:number) {
  const extent=end ? endLine : sideLine;
  const half=end ? sideLine-curve : endLine-curve;
  const nx=end ? sign : 0, nz=end ? 0 : sign;
  const {stone,metal,light,rail,shade,tread}=b.tone;
  const far=!end && sign<0;
  const entranceSide=tunnelSide(b.id);
  const cutsLeft=end && sign>0 && entranceSide<0;
  const cutsRight=end ? sign>0 && entranceSide>0 : sign===entranceSide;
  const aisle=end ? 4.32 : 7.1, step=.58;
  const pos=(u:number,y:number,d:number):Point=>end ? [sign*(extent+d),y,u] : [u,y,sign*(extent+d)];
  const fill=(u:number,y:number,d:number,w:number,h:number,t:number,c:number)=>{
    b.box(...pos(u,y,d),end?t:w,h,end?w:t,c);
  };
  function section(a:number,e:number) {
    // Each successive row reaches farther into the corner. Its cut end
    // tucks inside the sloping sidewall without crossing the passage.
    const cutStart=cutsLeft && a===-half;
    const cutEnd=cutsRight && e===half;
    const edge=(depth:number)=>half+curve+depth-Math.SQRT2*jamb;
    for(let row=0;row<rows;row++) {
      const y=low+rise*row,d=run*(row+.5);
      // A full tread corner projects through the narrow wall. Split the
      // two adjacent banks into half-depth runs to stay inside its width.
      const slices=cutStart || cutEnd ? 2 : 1;
      for(let k=0;k<slices;k++){
        const limit=edge(row*run+(k+1)*run/slices);
        const left=cutStart?-limit:a, right=cutEnd?limit:e;
        const mid=(left+right)*.5, length=right-left;
        fill(mid,y/2-.015,(row+(k+.5)/slices)*run,length,y+.03,run/slices,stone);
        if(!k) fill(mid,y-.068,d-.394,length,.115,.025,shade);
      }
      const first=cutStart?-edge(d)+.22:a, endSeat=cutEnd?edge(d)-.22:e;
      const count=Math.max(1,Math.round((endSeat-first)/.626)),delta=(endSeat-first)/count;
      for(let i=0;i<count;i++) {
        const u=first+delta*(i+.5)+.046*(b.random()-.5);
        chair(b,...pos(u,y,d),nx,nz,row);
      }
    }
    if(!end) {
      const p=far && a>0 ? Math.max(a,9.68) : far && e>0 ? -3.15 : a;
      const q=cutEnd ? edge(-1.07) : far && e<0 ? Math.min(e,-9.68) : far && a<0 ? 3.15 : e;
      const n=Math.floor((q-p)/.732);
      for(let i=0;i<n;i++) chair(b,...pos(p+(q-p)*(i+.5)/n,.002,-1.07),nx,nz,-1);
    }
  }
  section(-aisle+step,aisle-step);
  for (const s of sides) {
    section(s<0?-half:aisle+step,s<0?-aisle-step:half);
    const u=s*aisle;
    for(let i=0;i<rows*2;i++) {
      const y=low+Math.max(0,i-1)*rise/2,d=(i+.5)*run/2;
      fill(u,y/2-.015,d,step*2,y+.03,run/2,tread);
      if(i<2) continue;
      fill(u,y-.032,d-run/4-.012,step*2,.064,.024,metal);
      if(i%2===0) fill(u,y-.028,d-run/4-.026,.37,.034,.012,light);
    }
    for(const first of [0,3,6]) {
      const y=low+rise*first, d=run*first;
      for(const i of [0,2]) b.bar(pos(u,y+i*rise,d+(i+.5)*run),pos(u,y+i*rise+.815,d+(i+.5)*run),.047,metal);
      b.bar(pos(u,y+.76,d+.35*run),pos(u,y+.76+rise*2.3,d+2.65*run),.056,rail);
    }
  }
  const top=rows*run, outer=9.93;
  const extra=curve+top-Math.SQRT2*jamb;
  const left=cutsLeft ? -half-extra : -half, right=cutsRight ? half+extra : half;
  fill((left+right)/2,last/2,(top+outer)*.5,right-left,last,outer-top,stone);
  if (end && b.id==='floodlightpark') {
    const mid=(left+right)/2;
    fill(mid,last+.51,top+.715,right-left,1.02,.20,metal);
    fill(mid,last+.83,top+.595,right-left,.16,.04,b.team);
    fill(mid,last+1.04,top+.715,right-left,.075,.235,rail);
    for(let u=left;u<=right;u+=1.6) fill(u,last+.55,top+.579,.071,1.08,.065,stone);
    return;
  }
  fill((left+right)/2,last+.54,top+.715,right-left,.064,.076,rail);
  for(let u=left+.1;u<right;u+=1.85)fill(u,last+.255,top+.715,.06,.518,.06,metal);
}

// Use the adjacent straight bank's cutaway at each half of the curve.
// Draw the rise as a quarter annulus so the aisles and risers meet cleanly.
function corner(end:Bank,side:Bank,sx:number,sz:number) {
  const x=sx*(endLine-curve), z=sz*(sideLine-curve);
  const bank=(theta:number)=>theta<Math.PI*.25?end:side;
  const arc=Math.PI/2;
  const radius=curve+run*rows;
  for(let row=0;row<rows;row++) {
    const y=low+row*rise, r=curve+run*(row+.5);
    const count=Math.round(arc*r/.63);
    for(let i=0;i<count;i++) {
      const t=(i+.5)*arc/count;
      const nx=sx*Math.cos(t), nz=sz*Math.sin(t);
      chair(bank(t),x+nx*r,y,z+nz*r,nx,nz,row);
    }
  }
  const steps=16, delta=arc/steps;
  for(let i=0;i<steps;i++) {
    const t=delta*(i+.5), b=bank(t);
    const nx=sx*Math.cos(t), nz=sz*Math.sin(t);
    const yaw=Math.atan2(-nx,-nz);
    const put=(r:number,y:number,w:number,h:number,d:number,c:number)=>
      b.box(x+nx*r,y,z+nz*r,w,h,d,c,yaw);
    const span=(r:number)=>2*r*Math.tan(delta/2);
    for(let row=0;row<rows;row++) {
      const y=low+row*rise, r=curve+run*(row+.5);
      put(r,y/2-.015,span(r+.39)+.012,y+.03,run,b.tone.stone);
    }
    const outer=(curve+9.94)/Math.max(Math.abs(nx),Math.abs(nz))+.47;
    put((outer+radius)*.5,last/2-.008,span(outer),last,outer-radius,b.tone.stone);
    if (b.id==='floodlightpark') {
      put(radius+.715,last+.51,span(radius+.84),1.02,.20,b.tone.metal);
      put(radius+.595,last+.83,span(radius+.62),.16,.04,b.team);
      put(radius+.715,last+1.04,span(radius+.85),.075,.235,b.tone.rail);
      continue;
    }
    put(radius+.715,last+.54,span(radius+.8),.064,.076,b.tone.rail);
    if(i%2) put(radius+.715,last+.255,.063,.518,.063,b.tone.metal);
  }
}

// A cantilevered second tier on the long sides only. Keep each balcony
// with the lower bank so a camera cut never leaves a floating rail or fan.
function upperDeck(b:Bank,s:number) {
  const {light,metal,stone,rail}=b.tone;
  const front=sideLine+rows*run+.18;
  const box=(x:number,y:number,d:number,w:number,h:number,t:number,c:number)=>
    b.box(x,y,s*(front+d),w,h,t,c);
  box(0,4.02,0,34,.96,.4,metal);
  box(0,4.06,-.22,34,.63,.05,b.team);
  for(const y of [3.7,4.42]) box(0,y,-.25,34,.044,.06,0xd7bcff);
  for(let x=-17;x<=17;x+=1.7) box(x,4.87,0,.045,.88,.05,rail);
  for(const y of [4.76,5.29]) box(0,y,0,34,.04,.045,rail);
  for(let i=0;i<9;i++){
    const d=.65+i*run, y=4.52+i*.52;
    box(0,y-.46,d,34,.92,run,stone);
    for(let j=-26;j<=26;j++){
      const x=j*.63;
      if(Math.abs(j)===12 || Math.abs(j)===13){
        box(x,y+.128,d+.19,.63,.255,.39,metal);
        box(x,y+.228,d-.01,.47,.038,.03,light);
      } else chair(b,x,y,s*(front+d),0,s,i+5);
    }
    for(const x of [-17,17]){
      const edge=(offset:number,h:number):Point=>[x,y+h+offset*.52,s*(front+d+offset*run)];
      box(x,y+.55,d,.075,1.1,.075,rail);
      for(const h of [.39,.73,1.12]){
        b.bar(edge(-.5,h),edge(.5,h),h===1.12 ? .082 : .045,rail);
      }
      for(const k of [-.33,.33]) b.bar(edge(k,.06),edge(k,1.12),.035,metal);
    }
  }
  box(0,9.22,7.4,34,1.1,.22,metal);
  box(0,9.52,7.27,34,.15,.04,b.team);
  box(0,9.79,7.4,34,.076,.28,rail);
  for(let x=-17;x<=17;x+=1.7) box(x,9.15,7.4,.05,1,.05,rail);
}

function entrance(root:Object3D,id:Hall,accent?:Color) {
  // The passage is still visible along the sideline after the near
  // baseline seats cut away during a change of possession.
  const side=tunnelSide(id);
  const group=fanBank(root,'z',side*sideLine);
  group.position.set(endLine,0,side*sideLine);
  group.rotation.y=side>0 ? -3*Math.PI/4 : -Math.PI/4;
  group.name='Players tunnel';
  tunnelGuests(group,door/2-.57);
  const b=new Bank(group,id,1,accent);
  const {metal,light,stone,shade,wash,rail}=b.tone;
  const deep=9.1, length=deep-portal, center=-(deep+portal)*.5;
  const reveal=jamb-door/2;
  for (const s of sides) {
    b.box(s*(door/2+reveal/2),lintel*.5,center,reveal,lintel,length,stone);
    b.box(s*(door/2-.022),.13,center,.042,.26,length,shade);
    b.box(s*(door/2-.046),.227,center,.012,.039,length,wash);
    b.box(s*(door/2-.026),lintel-.171,center,.052,.34,length,metal);
    b.box(s*.732,1.22,-deep+.083,1.441,2.44,.12,metal);
    b.box(s*.732,1.692,-deep+.148,.702,.629,.02,rail);
    b.box(s*.732,1.692,-deep+.161,.634,.558,.018,shade);
    b.box(s*.72,1.015,-deep+.17,1.25,.093,.072,rail);
    b.box(s*1.49,1.263,-deep+.041,.073,2.525,.186,rail);
  }
  b.box(0,lintel+.149,center,jamb*2,.298,length,metal);

  b.box(0,1.562,-deep,door,3.125,.11,shade);
  b.box(0,2.501,-deep+.041,3.05,.077,.186,rail);
  b.box(0,2.773,-deep+.042,1.17,.11,.209,light);
  // From Broadcast the floor is the most visible part of the tunnel.
  // Paint the pools cast by the sconces into a single static surface.
  const start=-jamb, floorLength=deep-start;
  const ground=new PlaneGeometry(door,floorLength,16,90).rotateX(-Math.PI/2);
  const p=ground.getAttribute('position'),rgb:number[]=[];
  const surface=new Color(metal), lamp=new Color(wash), pigment=new Color(), bounce=new Color();
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),d=start+floorLength*.5-p.getZ(i)-portal;
    const spill=Math.exp(-Math.max(0,d)*1.48);
    let highlights=0;
    for(const at of [1.1,3.24,5.6]) highlights+=Math.exp(-((at-d)**2*2.23));
    const shine=highlights*(.017+.18*Math.exp(-((x-door/2)**2*2.42)));
    pigment.copy(surface).multiplyScalar(.128+.83*spill).add(bounce.copy(lamp).multiplyScalar(shine+.029*spill));
    if(d<0) pigment.multiplyScalar((.69+.31*Math.exp(d))*(1-.58*(x/(door/2))**5));
    rgb.push(pigment.r,pigment.g,pigment.b);
  }
  ground.setAttribute('color',new Float32BufferAttribute(rgb,3));
  const passage=new Mesh(ground,new MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  passage.position.z=-(deep+start)*.5;
  group.add(passage);
  for(const d of [.99,3.21]){
    b.box(0,lintel-.024,-portal-d,2.832,.048,.36,shade);
    b.box(0,lintel-.056,-portal-d,2.556,.02,.195,light);
    for(const s of sides)b.box(s*(door/2-.22),.003,-portal-d,.152,.006,.045,light);
  }

  // The open cut rises from floor level to the portal. Shear a unit
  // box so the top tracks the rake while the bottom stays on the floor.
  const end=portal-.31, span=end-start, toe=.54, crown=2.65;
  const wall=new BoxGeometry(reveal,crown,span);
  const vertices=wall.getAttribute('position');
  for(let i=0;i<vertices.count;i++){
    const t=.5-vertices.getZ(i)/span;
    vertices.setY(i,vertices.getY(i)>0 ? toe+(crown-toe)*t : -.04);
  }
  wall.computeVertexNormals();
  const finish=new MeshBasicMaterial({color:metal,toneMapped:false});
  for(const s of sides){
    const x=s*(door/2+reveal/2);
    const panel=new Mesh(wall,finish);
    panel.position.set(x,0,-(start+end)/2);
    group.add(panel);
    const cap=(dx:number,h:number,size:number,color:number)=>
      b.bar([x+s*dx,toe+h,-start],[x+s*dx,crown+h,-end],size,color);
    cap(-reveal/2+.045,0,.105,stone);
    if(id==='floodlightpark') cap(-reveal/2+.045,.068,.036,0xc8bbff);
    cap(-reveal/2-.005,-.112,.044,b.team);
    for(let i=0;i<=4;i++){
      const t=i/4, z=-start-span*t, y=toe+(crown-toe)*t;
      b.bar([x,y,z],[x,y+.53,z],.045,metal);
    }
    const edge=s*(door/2-.014);
    b.bar([edge,.11,-start],[edge,.11,-end],.17,shade);
    for(const d of [-1.3,.55,2.4]){
      b.box(s*(door/2-.105),.127,-d,.018,.054,.42,light);
    }
    cap(0,.53,.065,rail);
  }
  // Carry the corner seating across the lintel, facing the hardwood.
  const deck=lintel+.50, roof=lintel+.298;
  for(let row=0;row<3;row++){
    const y=deck+row*.29, d=portal+run*(row+.5);
    b.box(0,(roof+y)/2,-d,2*jamb,y-roof,run,stone);
    for(let i=0;i<6;i++) chair(b,(i-2.5)*.64,y,-d,0,-1,row);
  }
  for(const x of [-2,0,2]) b.box(x,deck+.30,-portal,.045,.60,.045,metal);
  b.box(0,deck+.60,-portal,2*jamb,.053,.055,rail);
  if(id==='floodlightpark'){
    for(const x of [-2,0,2]) b.box(x,deck+.83,-portal,.046,.47,.046,rail);
    b.box(0,deck+1.07,-portal,2*jamb,.055,.055,rail);
  }
  const rear=portal+3*run;
  b.box(0,(roof+last)/2,-(deep+rear)/2,2*jamb,last-roof,deep-rear,stone);
  if(id==='floodlightpark'){
    // Return the parapet to both raked banks across the diagonal roof.
    for(const s of sides){
      const x=s*(jamb-.035);
      b.box(x,last+.51,-deep+.48,.14,1.02,.96,metal);
      b.box(x,last+1.04,-deep+.48,.19,.075,.96,rail);
      for(const h of [.61,1.07]){
        b.bar([x,deck+h,-portal],[x,deck+.58+h,-rear],.056,rail);
      }
      for(let i=0;i<=3;i++){
        b.box(x,deck+.53+i*.58/3,-portal-i*run,.055,1.08,.055,rail);
      }
    }
    b.box(0,last+.51,-deep,2*jamb,1.02,.2,metal);
    b.box(0,last+1.04,-deep,2*jamb,.075,.23,rail);
  } else b.box(0,last+.54,-deep,2*jamb,.064,.076,rail);
  for(const x of [-2,0,2]) b.box(x,last+.27,-deep,.06,.54,.06,metal);
  b.finish();
  style[id].arch(group,door,lintel,-portal);
}

export function mountSingleBowl(root:Object3D,id:Hall,accent?:Color,art?:Artwork) {
  const goalShadows=singleBowlFloor(root,id,accent);
  const under=new Mesh(new PlaneGeometry(50.6,40.1).rotateX(-Math.PI/2),
    new MeshBasicMaterial({color:style[id].shade,toneMapped:false}));
  under.name='Bowl foundation';
  under.position.y=-.045;
  root.add(under);
  style[id].shell(root,accent,art);
  entrance(root,id,accent);
  courtsidePress(root,id,accent);
  function seating(end:boolean) {
    return sides.map(s=>{
      const group=fanBank(root,end?'x':'z',s*(end?endLine:sideLine));
      group.name=(end?'End seating ':'Sideline seating ')+s;
      const bank=new Bank(group,id,(end?3203:9721)+s*283,accent);
      grandstand(bank,end,s);
      if (!end && id==='floodlightpark') upperDeck(bank,s);
      if(end && id==='pavilion') for(const z of [-5.83,5.83]) pavilionPlanter(group,14.33*s,0,z,.96);
      return bank;
    });
  }
  const ends=seating(true), flanks=seating(false);
  for (const [i,end] of ends.entries()) for(const [j,side] of flanks.entries()) {
    if(sides[i]===1 && sides[j]===tunnelSide(id)) continue;
    corner(end,side,sides[i],sides[j]);
  }
  for(const b of [...ends,...flanks]) b.finish();
  const roof=root.getObjectByName('Pro roof');
  return (cam:CourtCamera)=>{
    // The contact patches leave with the stanchions on a possession turn.
    goalShadows.set(+cam.isGoalVisible(-1),+cam.isGoalVisible(1));
    if (roof) roof.visible=cam.getCameraMode()!=='sideline' && cam.lens.position.y<11.58;
  };
}
