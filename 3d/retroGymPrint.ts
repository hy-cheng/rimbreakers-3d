import { CanvasTexture, Color, Group, Mesh, SRGBColorSpace, type Texture } from 'three';
import { gold } from '../2d/ink';
import type { HomeClub } from './homeCourt';
import { Paint, type Point } from './platformMesh';
import type { Stage } from './venueStage';

// All four walls share one sheet. Leave room for the smaller mip levels
// around lettering and the tiny slats seen through the lobby.
const sheets = {
  brick: [0,0,512,256], oak: [512,0,256,256], pad: [768,0,128,256], locker: [896,0,128,256],
  seal: [0,256,256,256], notices: [256,256,256,256], tile: [512,256,256,256], door: [768,256,128,256],
  vent: [896,256,128,128], drills: [896,384,128,128],
  desk: [0,512,512,96], champions: [0,608,512,80], gear: [0,688,512,80],
  home: [512,512,256,80], visitor: [768,512,256,80], exit: [512,592,128,64], press: [640,592,128,64],
  sectionA: [768,592,128,128], sectionB: [896,592,128,128], field: [512,656,256,64],
  ribbon: [512,720,256,48], honors: [768,720,256,48], glass: [0,768,256,256], clock: [256,768,256,256],
  jersey: [512,768,192,256], poster: [704,768,192,256], pennant: [896,768,128,256],
} as const;
type Sheet = keyof typeof sheets;
const ebony = '#192333', chalk = '#fff2d9';

export function schoolAtlas(rand: () => number, club?: HomeClub) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  const accent = club?.color ?? gold;
  const base = club ? new Color('#091322').lerp(new Color(accent),.19).getStyle() : '#862937';
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color; c.fillRect(x,y,w,h);
  };
  const lettering = (text: string, x: number, y: number, size: number, width: number, color = chalk) => {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.font = '900 ' + size + 'px "Big Shoulders", sans-serif';
    c.fillText(text,x,y,width);
  };
  const vignette = (w: number, h: number) => {
    const g = c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#2f17295e'); g.addColorStop(.15,'#2f172900');
    g.addColorStop(.69,'#67342e00'); g.addColorStop(1,'#24182e80');
    c.fillStyle = g; c.fillRect(0,0,w,h);
  };
  const paint = (name: Sheet, f: (w: number,h: number) => void) => {
    const [x,y,w,h] = sheets[name];
    c.save(); c.translate(x,y); c.beginPath(); c.rect(0,0,w,h); c.clip();
    f(w,h);
    c.restore();
  };

  paint('brick',(w,h) => {
    rect('#cc9778',0,0,w,h);
    for (let j=0;j<16;j++) for (let i=-1;i<10;i++) {
      const x = i*52+(j%2)*26, y=j*16;
      rect(['#b86248','#c17251','#a85241','#ba6448','#c76d52'][Math.floor(rand()*5)],x,y,51,15);
      rect('#76363491',x,y+13,51,1.7); rect('#f6ad857d',x,y,50,1);
      for (let k=0;k<10;k++) rect(k%2 ? '#57263d29' : '#f4ad8544',x+rand()*44,y+rand()*13,rand()*9,2);
    }
    vignette(w,h);
  });
  paint('oak',(w,h) => {
    for (let i=0;i<8;i++) {
      const x = i*32;
      rect(['#9c5538','#8a4b35','#925131'][i%3],x,0,32,h);
      rect('#5c352a',x,0,2,h); rect('#d3854d',x+2,0,1,h);
      for (let j=0;j<55;j++) {
        const y=rand()*h, u=x+rand()*30;
        c.strokeStyle=j%2?'#61252443':'#f4aa6c36'; c.beginPath(); c.moveTo(u,y);
        c.quadraticCurveTo(u+3,y-36,u,y-90); c.stroke();
      }
    }
    vignette(w,h);
  });
  paint('pad',(w,h) => {
    rect(base,0,0,w,h);
    for (let i=0;i<6;i++) {
      c.strokeStyle = '#3b24383b'; c.lineWidth = 2;
      c.strokeRect(i,i,w-2*i,h-2*i);
    }
    c.strokeStyle='#fff5e888'; c.lineWidth=2; c.setLineDash([3,3]); c.strokeRect(8,9,w-16,h-18);
    rect('#ffebd650',10,8,w-20,4);
    for(let i=0;i<1500;i++) rect('#f8bd8d13',rand()*w,rand()*h,1.5,1.5);
    vignette(w,h);
  });
  paint('locker',(w,h) => {
    rect('#447276',0,0,w,h); rect('#74a19c',5,5,w-10,h-10); rect('#54888b',7,8,w-10,h-10);
    rect('#24434f',38,18,52,23); rect('#f3e3be',40,20,48,18);
    for (const y of [52,206]) for(let j=0;j<4;j++) {
      rect('#97c4b7',24,y+j*8,80,5); rect('#254057',24,y+j*8,80,3);
    }
    rect('#203145',12,118,22,38); rect('#bac6bf',16,126,14,10);
    vignette(w,h);
  });
  paint('tile',(w,h) => {
    rect('#957278',0,0,w,h);
    for(let i=0;i<8;i++) for(let j=0;j<8;j++) {
      rect((i+j)%2?'#e7cfa8':'#b69982',32*i,32*j,31,31);
      rect('#fffce194',32*i,32*j,31,1);
    }
    vignette(w,h);
  });
  paint('door',(w,h) => {
    c.drawImage(canvas,512,0,256,256,0,0,w,h);
    rect('#3d2431',17,20,w-34,100); rect('#ffe7bd',21,24,w-42,92);
    rect('#41202e',61,22,5,96); rect('#563226',10,167,w-20,74);
    rect('#854332',13,171,w-26,68); rect('#b37658',9,229,w-18,19);
  });
  paint('vent',(w,h) => {
    rect('#202b37',0,0,w,h);
    for(let y=5;y<h;y+=14) {
      rect('#60717b',6,y,w-12,8); rect('#acada6',6,y,w-12,2);
    }
  });
  paint('drills',(w,h) => {
    rect('#244f50',0,0,w,h);
    c.strokeStyle=chalk; c.lineWidth=2;
    c.strokeRect(11,12,106,104); c.strokeRect(43,12,42,33);
    c.beginPath(); c.arc(64,45,21,0,Math.PI); c.stroke();
    c.beginPath(); c.arc(64,20,46,0,Math.PI); c.stroke();
    for(const [x,y] of [[29,57],[81,31],[69,96]]) {
      c.beginPath(); c.arc(x,y,6,0,Math.PI*2); c.stroke();
    }
    c.strokeStyle=gold;
    c.stroke(new Path2D('M29 63 Q41 84 61 92 L54 80 M61 92 L47 95 M100 80 L110 90 M110 80 L100 90'));
  });
  paint('glass',(w,h) => {
    const g=c.createLinearGradient(0,0,w*.67,h);
    g.addColorStop(0,'#f5e3c2'); g.addColorStop(.39,'#a3c2c9'); g.addColorStop(.4,'#ffebce');
    g.addColorStop(.54,'#dbdbcf'); g.addColorStop(.56,'#7b9cae'); g.addColorStop(1,'#445571');
    c.fillStyle=g; c.fillRect(0,0,w,h);
    rect('#232d4940',0,0,w,31);
  });
  paint('seal',() => {
    const ring=(r:number,color:string) => {
      c.fillStyle=color; c.beginPath(); c.arc(128,128,r,0,Math.PI*2); c.fill();
    };
    ring(123,ebony); ring(115,chalk); ring(109,base); ring(99,accent); ring(94,ebony);
    if (club) {
      c.save(); c.translate(53,53); c.scale(4.7,4.7); c.fillStyle=accent;
      c.fill(new Path2D(club.mark),'evenodd'); c.restore();
    } else {
      lettering('V',128,191,175,162,chalk);
      for(const k of [-1,1]) for(let i=0;i<3;i++) rect(accent,128+k*74,95+14*i,-k*(33+i*5),7);
    }
  });
  paint('notices',(w,h) => {
    rect('#90563c',0,0,w,h);
    for(let i=0;i<3000;i++) rect('#ffc07c36',rand()*w,rand()*h,2,2);
    for(let j=0;j<2;j++) for(let i=0;i<3;i++) {
      c.save(); c.translate(44+i*83,65+j*122); c.rotate((rand()-.5)*.29);
      rect('#472031',-33,-42,73,103); rect([chalk,'#95c4b7','#f7b29a'][(i+j)%3],-36,-50,72,103);
      rect('#9d4137',-28,-40,56,21); rect(ebony,-5,-49,10,8);
      for(let n=0;n<6;n++) rect('#47343b',-28,-10+n*9,23+rand()*30,3);
      c.restore();
    }
    vignette(w,h);
  });
  paint('clock',() => {
    c.translate(128,128); c.fillStyle=chalk; c.beginPath(); c.arc(0,0,125,0,Math.PI*2); c.fill();
    for(let i=0;i<12;i++) { c.rotate(Math.PI/6); rect(ebony,-5,-113,10,20); }
    c.rotate(-1.1); rect(ebony,-7,-64,14,75); c.rotate(2.31); rect(ebony,-5,-89,10,99);
    c.rotate(.83); rect(base,-2,-98,4,107);
  });
  paint('jersey',(w,h) => {
    rect(ebony,0,0,w,h);
    c.fillStyle=base;
    c.fill(new Path2D('M18 227 V98 Q37 88 35 30 L67 19 Q97 68 125 19 L157 30 Q155 88 174 98 V227 Z'));
    lettering('VARSITY',96,93,29,116,accent); lettering('23',96,187,96,140);
    rect(chalk,18,205,156,7); rect(accent,18,216,156,5);
  });
  paint('poster',(w,h) => {
    rect(chalk,0,0,w,h);
    for(let i=0;i<3;i++) rect(i===1?base:ebony,0,10+i*10,w,7);
    lettering('GAME',96,103,68,161,ebony); lettering('DAY',96,177,83,161,base);
    rect(ebony,12,191,w-24,50); lettering('VARSITY',96,229,37,145);
  });
  paint('pennant',(w,h) => {
    rect(base,0,0,w,h*.83);
    c.fillStyle=base; c.fill(new Path2D('M0 211 H128 L64 254 Z'));
    rect(accent,0,19,w,7); rect(chalk,0,31,w,4);
    c.drawImage(canvas,0,256,256,256,5,49,118,118);
    rect(accent,11,181,w-22,7);
  });
  paint('ribbon',(w,h) => {
    rect(base,0,0,w,h);
    for (const y of [5,40]) rect(accent,0,y,w,3);
    for(let i=-1;i<16;i++) {
      c.save(); c.translate(i*36+12,24); c.rotate(.6); rect(chalk,-5,-12,10,24); c.restore();
    }
  });
  for (const [key,text] of [
    ['desk',club?.name.toUpperCase() ?? 'VARSITY BASKETBALL'],['champions','HALL OF FAME'],['gear','EQUIPMENT'],
    ['home','HOME'],['visitor','VISITORS'],['exit','EXIT'],['press','PRESS'],['sectionA','A'],['sectionB','B'],
    ['field','FIELD HOUSE'],['honors','VARSITY HONORS'],
  ] as const) paint(key,(w,h)=>{
    rect(key==='exit'?'#a7272e':key==='desk'||key.startsWith('section')?base:ebony,0,0,w,h);
    c.lineWidth=3; c.strokeStyle=key==='exit'?chalk:accent; c.strokeRect(6,6,w-12,h-12);
    lettering(text,w/2,h*.79,h*.75,w*.81);
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// All of the facing, side and floor prints in a cutaway share one draw.
export class SchoolPrint {
  private mesh = new Paint();
  constructor(private stage: Stage, private atlas: Texture) {}

  panel(key: Sheet, x:number,y:number,z:number,w:number,h:number, light = 1, yaw = 0) {
    const dx = Math.cos(yaw)*w*.5, dz = Math.sin(yaw)*w*.5;
    this.quad(key,[x-dx,y-h*.5,z-dz],[x+dx,y-h*.5,z+dz],
      [x+dx,y+h*.5,z+dz],[x-dx,y+h*.5,z-dz],light);
  }

  rug(key: Sheet, x:number,y:number,z:number,w:number,d:number, light = 1) {
    this.quad(key,[x-w*.5,y,z+d*.5],[x+w*.5,y,z+d*.5],[x+w*.5,y,z-d*.5],[x-w*.5,y,z-d*.5],light);
  }

  private quad(key: Sheet, a:Point,b:Point,c:Point,d:Point,light:number) {
    const [x,y,w,h] = sheets[key];
    const place = (p:Point):Point => this.stage.point(...p).toArray();
    this.mesh.skin(place(a),place(b),place(c),place(d),
      (x+3)/1024,(y+3)/1024,(x+w-3)/1024,(y+h-3)/1024,light);
  }

  mount() {
    this.mesh.mount(this.stage.group,'Retro Gym / varsity prints and joinery',this.atlas);
  }

  // Solid wood on the cut faces of the roof and the vertical window
  // frame. The orbit slices these at an angle. Intersect the section
  // profile with the near plane, then trim it to the depth of the wing.
  section(side:number) {
    const profile = new Paint();
    const [x,y,w,h] = sheets.oak;
    function timber(l:number,r:number,b:number,t:number,light:number) {
      profile.skin([l*side,b,0],[r*side,b,0],[r*side,t,0],[l*side,t,0],
        (x+4)/1024,(y+4)/1024,(x+w-4)/1024,(y+h-4)/1024,light);
    }
    timber(17.08,17.63,-.02,8.2,.52);
    timber(17.63,17.81,-.02,8.2,.32);
    timber(17.81,21.86,2.57,2.69,.34);
    timber(17.81,21.86,2.69,4.14,.74);
    timber(17.81,21.86,4.14,4.37,.45);
    const section=new Group();
    profile.mount(section,'Retro Gym / cut timber',this.atlas);
    for(const part of section.children) if(part instanceof Mesh) {
      part.frustumCulled=false;
      part.material.onBeforeCompile = (shader: {vertexShader:string; fragmentShader:string}) => {
        const depth='varying float sectionZ;\n';
        shader.vertexShader=depth+shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float d=projectionMatrix[3].z/(projectionMatrix[2].z-1.)+.0002;
          float dz=modelViewMatrix[2].z;
          float eyeZ=(modelViewMatrix*vec4(position,1.)).z;
          sectionZ=dz>.2 ? (-d-eyeZ)/dz : -100.;
          transformed.z=sectionZ;
        `);
        shader.fragmentShader=depth+shader.fragmentShader.replace('#include <color_fragment>', `
          if(sectionZ < -1.49 || sectionZ > 10.55) discard;
          #include <color_fragment>
        `);
      };
    }
    this.stage.group.add(section);
  }
}
