import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { Scenery } from './outdoorDetail';

const sea = -1.15, steel=0x514466, navy=0x282339, rust=0x984638;
const orange=0xf58029, lamp=0xffd293, white=0xf6d8b3;
type XYZ = [number,number,number];

// A coaster crossing the shipping lane and a larger container ship
// passing the transfer crane. All dimensions are in ship coordinates.
function vessel(s:Scenery, x:number, z:number, heading:number, k:number, cargo:boolean) {
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading);
  const base = new Vector3(x,sea,z);
  const at=(u:number,v:number,w:number)=>new Vector3(u,v,w).multiplyScalar(k).applyQuaternion(turn).add(base);
  function box(u:number,v:number,w:number,l:number,h:number,d:number,color:number) {
    const p=at(u,v,w);
    s.put(p.x,p.y,p.z,l*k,h*k,d*k,color,'box',turn);
  }

  // The chine slopes under the transom and rakes up to a narrow prow.
  // Carry each stripe continuously round both ends, including the deck lip.
  const side=[[-7.8,1.53],[-7.12,1.94],[4.48,1.94],[6.14,1.64],[7.35,.86],[8.2,.035]];
  const outline=side.concat(side.slice().reverse().map(([u,w])=>[u,-w]));
  const points:number[]=[],colors:number[]=[];
  function face(a:XYZ,b:XYZ,c:XYZ,d:XYZ,color:number) {
    points.push(...a,...b,...c,...a,...c,...d);
    const rgb=new Color(color).toArray();
    for(let i=0;i<6;i++)colors.push(...rgb);
  }
  const layers=[[-.2,.875,.86],[.28,.914,.903],[1.48,.987,.993],[1.59,.994,1],[1.77,1,1]];
  function hull(i:number,level:number):XYZ{
    const [u,w]=outline[i], [v,sx,sz]=layers[level];
    return [u*sx,v+Math.max(0,u-4.48)*.128*level/4,w*sz];
  }
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    const flank=[0x383048,0x292846,0x343053,0x3e3553,0x51415b,0x59445d][Math.min(i,11-i)];
    const band=[0xb33c39,flank,0xda814e,0x262038];
    for(let layer=0;layer<4;layer++){
      face(hull(i,layer),hull(j,layer),hull(j,layer+1),hull(i,layer+1),band[layer]);
    }
  }
  for(let i=0;i<side.length-1;i++){
    face(hull(i,4),hull(i+1,4),hull(10-i,4),hull(11-i,4),0x67516a);
  }

  // Broken reflection just outside the keel, with two trailing wake lines.
  for(const sign of [-1,1]){
    for(let j=0;j<12;j++){
      const u=-8+j*1.33, tip=1-Math.max(0,u-4)*.15;
      const w=sign*tip;
      face([u,.013,1.54*w],[u+1.31,.013,1.54*w],[u+1.31,.013,1.86*w],
        [u,.013,(j%2?2.22:2.1)*w],0x704367);
      if(j%3!==2)face([u,.031,1.78*w],[u+1.48,.031,1.83*w],[u+1.15,.031,2.16*w],
        [u+.1,.031,2.23*w],0xffcca9);
      if(j%2)face([u,.022,2.58*w],[u+.95,.022,2.21*w],[u+1.03,.022,2.32*w],
        [u+.21,.022,2.7*w],0xf79b80);
    }
    for(let j=0;j<5;j++){
      const u=-7.62-j*.86, w=sign*(1.98+j*.29);
      face([u,.03,w],[u-.95,.03,w+sign*.19],[u-.68,.03,w+sign*.43],
        [u+.25,.03,w+sign*.23],0xfbc49c);
    }
  }
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(points,3));
  shape.setAttribute('color',new Float32BufferAttribute(colors,3));
  const hullMesh=new Mesh(shape,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false}));
  hullMesh.name=cargo?'Dockyard · outer channel freighter':'Dockyard · harbour launch';
  hullMesh.position.copy(base); hullMesh.quaternion.copy(turn); hullMesh.scale.setScalar(k);
  s.stage.add(hullMesh);

  const bridge=cargo?-5.2:3.78, roof=cargo?4.84:4.15;
  box(bridge,(roof+1.71)/2,0,2.64,roof-1.71,2.62,0xe2b08f);
  box(bridge,roof-.73,0,3.1,.14,3.12,navy);
  box(bridge,roof-.37,0,2.97,.65,2.89,white);
  box(bridge,roof+.014,0,3.3,.16,3.21,navy);
  box(bridge-.72,roof+.46,0,.83,.83,.88,0x8c3839);
  box(bridge-.72,roof+.89,0,.91,.19,.93,navy);
  box(bridge+.33,roof+.86,0,.087,1.68,.081,navy);
  box(bridge+.33,roof+1.22,0,1.32,.094,.107,steel);
  box(bridge+.33,roof+1.69,0,.155,.137,.15,lamp);
  for(const sign of [-1,1]){
    for(let i=0;i<6;i++)box(bridge-1.13+.45*i,roof-.36,1.45*sign,.338,.408,.062,i===2?lamp:navy);
    for(let i=0;i<5;i++)box(bridge+1.49*sign,roof-.36,-1.02+.51*i,.067,.412,.38,navy);
    for(let i=0;i<3;i++)box(bridge-.87+.87*i,2.18,1.324*sign,.25,.245,.076,navy);
    box(-.74,2.117,1.9*sign,12.72,.069,.065,white);
    for(let i=0;i<12;i++)box(-7.06+1.14*i,1.935,1.9*sign,.051,.39,.057,steel);
  }
  box(6.52,2.23,0,1.06,.46,.86,navy);
  if(cargo){
    const paint=[0xad4d39,0x414b7c,0xb06a3f,0x5c557f,0xa64238];
    for(let row=0;row<4;row++)for(let j=0;j<3;j++)for(let i=0;i<(j===1?3:2);i++){
      const u=-2.25+2.54*j, v=2.203+.895*i, w=(row-1.5)*.908;
      box(u,v,w,2.49,.867,.867,paint[(j+2*i+3*row)%5]);
      if(row===3)for(let a=-2;a<=2;a++)box(u+a*.48,v,w+.458,.047,.78,.056,0x553956);
    }
    box(6.61,3.08,0,.086,2.08,.086,navy);
    box(6.61,4.11,0,.19,.15,.2,lamp);
  }else{
    box(-2.38,2.27,0,8.82,1.02,3.31,white);
    box(-2.38,2.833,0,9.01,.114,3.49,navy);
    box(-4.79,3.32,0,1.39,1,.98,rust);
    box(-4.79,3.81,0,1.47,.235,1.08,navy);
    for(let i=0;i<13;i++)for(const a of [-1,1])box(-6.36+i*.655,2.421,1.67*a,.405,.327,.083,navy);
  }
}

// Receding edge of the dry dock, steel cap, rubber fenders and pairs of
// mooring bitts. Keep everything below the waist-high public guard.
function quay(s:Scenery){
  for(const end of [false,true]){
    const lip=(a:number,v:number,t:number,l:number,h:number,d:number,c:number,round=false)=>{
      if(end)s.put(24+t,v,a,d,h,l,c,round?'round':'box');
      else s.put(a,v,-24-t,l,h,d,c,round?'round':'box');
    };
    const start=end?-23.91:-24, length=end?45.91:48;
    lip(start+length/2,-.07,0,length,.21,.24,navy);
    lip(start+length/2,.05,0,length,.048,.26,0xa46c53);
    for(let i=0;i<8;i++){
      const a=start+2+i*5.88;
      lip(a,-.649,.138,1.39,1.31,.29,navy);
      lip(a,.091,-.42,1.34,.18,.59,steel);
      for(const n of [-1,1]){
        lip(a+.365*n,.295,-.42,.268,.375,.268,navy,true);
        lip(a+.365*n,.49,-.42,.428,.101,.428,orange,true);
      }
      for(let j=0;j<3;j++)lip(a+.66+j*1.49,.087,0,.71,.042,.23,0xf8a357);
    }
  }
}

// A piling-supported jetty with lit sheds at different setbacks. Only
// the distant hills, lights and sky are painted above this working port.
function terminal(s:Scenery) {
  for(const sign of [-1,1]){
    // Run the entire quay and its return into the far bank. A dark toe
    // extends below the surface, with an overhanging slab and fender piles.
    const z=sign*31.2;
    s.put(84.6,-.47,z,26.8,1.59,30,0x211a38);
    s.put(84.25,.385,z,27.5,.216,30.58,0x4f384f);
    s.put(70.44,.263,z,.19,.177,30.58,navy);
    s.put(70.46,.487,z,.26,.115,30.58,0xae6556);
    s.put(84.25,.33,sign*15.9,27.5,.335,.17,navy);
    for(let j=0;j<14;j++){
      const b=sign*(16.57+2.22*j);
      s.put(70.54,-.28,b,.68,2,.51,0x17182b);
      s.put(70.49,.646,b,.674,.175,.56,rust);
      if(j<13)s.beam(70.68,-1.09,b,70.68,.266,b+2.22*sign,.147,steel);
      if(j%4===1){
        s.put(71.39,2.41,b,.099,3.91,.12,navy);
        s.put(71.39,4.34,b,.305,.254,.59,lamp);
      }
    }
    for(let j=0;j<10;j++){
      const a=71+2.62*j;
      s.put(a,-.31,sign*15.94,.41,1.94,.46,navy);
      s.put(a,.605,sign*15.94,.57,.16,.55,rust);
    }

    // Working sheds have pitched metal roofs, stepped ridges, deep door
    // reveals and a lit loading canopy. Offset them along the wharf.
    for(const n of [0,1]){
      const a=76+2.06*n, b=sign*(22.65+10.58*n), h=n?3.11:2.23;
      const wall=n?0x765378:0x584269;
      s.put(a,.46+h/2,b,6.83,h,9.82,wall);
      for(let i=0;i<3;i++)s.put(a,.567+h+.264*i,b,5.855-2.24*i,.28,9.8,wall);
      for(const t of [-1,1]){
        const slope=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-t*.213);
        s.put(a+t*1.86,h+.88,b,3.88,.162,10.3,n?0x5d3a54:0x322941,'box',slope);
        s.put(a+t*1.86,h+.87,b-5.16*sign,3.93,.2,.092,navy,'box',slope);
      }
      s.put(a,h+1.332,b,.224,.17,10.47,rust);
      s.put(a-3.968,h+.058,b,1.33,.15,9.96,navy);
      s.put(a-4.615,h+.172,b,.123,.088,9.96,0xe28a5d);
      for(let j=-2;j<3;j++){
        const u=b+1.81*j;
        s.put(a-3.442,1.263,u,.14,1.49,1.45,navy);
        s.put(a-3.531,1.264,u,.073,1.31,1.19,(j+n)%2?steel:0xb06448);
        s.put(a-3.584,1.722,u,.047,.232,1.025,j===1?navy:lamp);
        if(n)s.put(a-3.51,2.69,u,.084,.369,1.32,j===-1?0xdf7e4e:navy);
      }
      for(const i of [-1,0,1]){
        s.put(a-4.484,.235+h/2,b+i*4.614,.126,h-.47,.132,navy);
        s.put(a+i*1.65,1.416,b-4.925*sign,1.206,1.82,.11,navy);
      }
      s.put(a+1.23,h+1.56,b+n*2,.93,1.26,.99,rust);
      s.put(a+1.23,h+2.217,b+n*2,1.08,.177,1.13,navy);
    }
    for(let j=0;j<3;j++){
      const b=sign*(40.14+2.37*j), h=[4.61,5.62,5.2][j];
      s.put(75.2,.46+h/2,b,2.23,h,2.23,0x805976,'round');
      s.put(75.2,.464+h,b,2.33,.22,2.33,navy,'round');
      s.put(75.2,.945+h,b,.55,.82,.55,steel,'round');
      s.put(75.2,h*.56,b,2.28,.139,2.28,0xaa6766,'round');
      s.put(74.085,.41+h/2,b,.15,h,.126,navy);
    }
  }
}

// Lattice loading arms on the opposite quay, to the west of the sun.
function cranes(s:Scenery){
  s.put(-39,-.41,-61,36,1.83,10,steel);
  s.put(-39,.47,-56,36,.35,.38,navy);
  for(let j=0;j<12;j++)s.put(-22.5-3*j,-.39,-55.91,.61,2.39,.74,navy);
  for(const x of [-45,-32]){
    for(const k of [-1,1]){
      const a=x+k*1.58;
      s.beam(a,.52,-56.9,a,7.66,-58.66,.46,rust);
      s.beam(a,.52,-62.74,a,7.66,-60.55,.46,rust);
      s.beam(a,7.66,-60.55,a,12.05,-59.13,.24,navy);
      s.beam(a,12.05,-59.13,a,7.66,-49.27,.088,navy);
      s.beam(a,12.05,-59.13,a,7.66,-63.3,.088,navy);
      s.put(a,7.69,-56.32,.37,.46,14.1,rust);
      s.put(a,12.18,-59.13,.18,.18,.18,lamp);
      for(let j=0;j<2;j++)s.put(a*.94+x*.06,6.04,-53.52+j*1.83,.057,3.29,.058,navy);
    }
    s.put(x,4.44,-52.6,3.11,.37,2.33,orange);
    s.put(x,7.77,-61.07,3.69,1.65,4.32,0xa0504d);
    s.put(x,8.08,-58.89,3.26,.58,.18,navy);
    s.put(x,7.69,-49.36,3.64,.47,.34,navy);
    s.put(x,12.03,-59.13,3.44,.25,.32,navy);
  }
}

export function dockShips(s:Scenery){
  quay(s);
  terminal(s);
  cranes(s);
  vessel(s,55,-11.95,-1.39,.55,false);
  vessel(s,35,-54,-.52,1.6,true);
}
