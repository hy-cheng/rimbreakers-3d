import {Color,type BufferGeometry} from 'three';
import {smooth} from '../../../toon/mesh';
import type {Body} from '../../../toon/roster';
import type {Pair} from './pairs';
import {roll} from './warmers';

// Only the ankle mesh is knitted here. At both ends leave the original
// ring and blended foot/shin influences intact, including trouser cuffs.
export function knit(g:BufferGeometry,b:Body,d:Pair,id:string){
  if(id==='seoyun'||id==='vivi'||id==='jun'){
    roll(g,b,id);
    return;
  }
  const {position:p,color,tailoring:t,normal:n,uv}=g.attributes;
  const [ground,stripe,rib]=d.sock.map(hex=>new Color(hex));
  const folds=id==='lux'||id==='indy'||id==='ro'||id==='drew';
  const wrap=d.cut==='ninja'&&!b.mens;
  const white=new Color('#FFFAF5'),black=new Color('#332B33'),copper=new Color(d.hardware);
  const gauze=new Color('#FFF0FB');
  const skin=new Color(b.skin);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const dx=x-Math.sign(x)*b.hip,dz=z+.28;
    let dye:Color|undefined,shade=1;
    if(wrap){
      // Lay the two existing turned edges across the opposite diagonals
      // of the shin wrap. The narrow rib crosses the broader upper fold.
      const binding=uv.getX(i)===0&&uv.getY(i)===0;
      const lower=binding&&y<13.29;
      const wave=smooth((y-7.42)/2)*smooth((14.75-y)/1.88);
      const lift=(lower?-.92:.77)*Math.sign(x)*dx/1.92*wave-(lower?.85:0);
      p.setXYZ(i,x+.034*dx*lift,y+lift,z+.028*dz*lift);
      if(y>=(id==='yori'?10.73:10.13)){
        dye=gauze;
        shade=1-.37*Math.max(0,Math.cos((y-9.59)*Math.PI*2/1.53))**3;
        if(lower)shade=y>12.96&&y<13.05?.52:.91;
        else if(binding)shade=y<13.39?.57:y>14.51?1:.95;
      }
    }else if(folds){
      // Diagonal changes in the silhouette give the wool weight. Taper
      // gently back to the sewn cuff at the top of the ankle piece.
      const angle=Math.atan2(dx,dz);
      const h=y+.31*Math.sin(angle*2+.93*y)+.17*Math.sin(angle);
      const wave=Math.cos(h*2.5);
      const fade=smooth((y-7.62)/1.33)*smooth((14.81-y)/1.16);
      const puff=(id==='drew'?.53:id==='ro'?.77:1)*fade*(.451+.164*wave+.056*Math.cos(angle*3));
      const depth=fade*(.273+.116*wave+.032*Math.cos(angle*3));
      p.setXYZ(i,x+dx*puff,y+.17*fade*Math.cos(angle+1.54*y),z+dz*depth);
      shade=1-.177*fade*(1-wave);
      dye=y>13.95?ground:y>13.43?stripe:y>12.7?rib:ground;
    }else if(id==='reina'){
      dye=y<11.43?black:y<12.28?white:y<12.98?stripe:y<13.77?white:stripe;
    }else if(d.cut==='security'){
      dye=y>14.01?ground:y>13.24?stripe:y>12.47?copper:y>11.73?stripe:ground;
    }else if(id==='bree'||id==='zuri'||id==='tank'){
      dye=y>14.13?ground:y>13.47?stripe:y>12.73?rib:y>12.19?stripe:ground;
      if(id==='tank'&&y<12.73)dye=ground;
    }else if(id==='ember'){
      dye=y>12.73?skin:y>11.68?white:y>10.81?copper:ground;
    }else if(id==='rhea'||id==='luz'){
      if(y>(id==='rhea'?8.72:11.77))dye=skin;
    }
    if(dye===skin){
      // Continue the shin's smooth plane across the unused cuff above
      // a low sock. Leave the sewn rim, leg material and UVs untouched.
      const q=smooth((y-11.54)/3.33);
      const nx=dx-Math.sign(x)*.15*q,nz=(dz+.1*q)*.64,ny=-.23;
      const len=Math.hypot(nx,ny,nz);
      n.setXYZ(i,nx/len,ny/len,nz/len);
      t.setXYZW(i,1,.023,.019,y>12.69?0:.47);
    }
    if(dye)color.setXYZ(i,dye.r*shade,dye.g*shade,dye.b*shade);
  }
  if(folds||wrap)g.computeVertexNormals();
}
