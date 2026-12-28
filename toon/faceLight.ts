import { DataTexture, LinearFilter, Mesh, RGFormat, UnsignedByteType, type Object3D } from 'three';

// Sample the neutral face only, before the hair moves. Use skin-tagged
// points on the front half so ears, beards and hat rims cannot shift the
// cheek terminator. Keep the eyelids out of the nose depth measurement.
function landmarks(root?:Object3D){
  const face=root?.children.find(child=>child instanceof Mesh);
  const g=face instanceof Mesh?face.geometry:undefined;
  const p=g?.getAttribute('position'),art=g?.getAttribute('headArt');
  let eyeX=0,eyeY=0,count=0,cheek=0,hinge=0,chin=0,noseY=-3.89,noseZ=0;
  if(p&&art)for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    if(z<.4)continue;
    if((art.getZ(i)===-3||art.getZ(i)===-5)&&y< -1.2&&y> -3&&x<3.9){
      eyeX+=x;eyeY+=y;count++;
    }
    if(art.getY(i)<.99)continue;
    if(Math.abs(y+3.4)<.29)cheek=Math.max(cheek,x);
    if(Math.abs(y+5.64)<.28)hinge=Math.max(hinge,x);
    if(x<.9&&z>2.5)chin=Math.min(chin,y);
    if(x<.53&&y< -3.24&&y> -4.42&&z>noseZ){noseY=y;noseZ=z;}
  }
  const limit=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
  return {
    eye:count?limit(eyeX/count,1.86,2.56):2.15,
    level:count?limit(eyeY/count,-2.34,-1.65):-1.94,
    width:limit(cheek||4,3.6,4.77),jaw:limit(hinge||2.9,2.4,4.37),
    floor:limit(chin||-7.46,-8,-6.8),noseY
  };
}

// Store the light angle that reaches each cheek and the soft occlusion
// around the eyes, lips and jaw. Hair is drawn by each model's own geometry.
export function bakeFaceLight(root?:Object3D) {
  const fit=landmarks(root);
  const resolution=192,data=new Uint8Array(resolution**2*2);
  const saturate=(x:number)=>Math.max(0,Math.min(1,x));
  const spot=(x:number,y:number,w:number,h:number)=>Math.exp(-x*x/(w*w)-y*y/(h*h));
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
    const x=((i+.5)/resolution-.5)*10.4,y=(j+.5)/resolution*11.5-7.75;
    const out=Math.abs(x),index=(j*resolution+i)*2;
    const eye=spot(out-fit.eye,y-fit.level-.12,1.53,.72);
    const cheek=spot(out-fit.width*.63,y-fit.level+1.46,1.4,.88);
    const lip=spot(x,y-.815*fit.floor,.83,.177);
    const jaw=spot(x,y-fit.floor,fit.jaw*.64,.54);
    const nose=spot(x-.31,y-fit.noseY+.09,.282,.424);
    const bridge=spot(x+.14,y-fit.noseY-.44,.22,.83);
    const temple=spot(out-fit.width-.15,y-fit.level-.79,.68,1.74);
    const taper=saturate((-y-3.47)/2.39);
    const edge=x/(fit.width+.34+(fit.jaw-fit.width)*taper-.82*saturate((-y-5.86)/1.54));
    const reach=.593-.338*edge-.073*eye+.047*cheek-.077*temple
      -.218*nose+.086*bridge-.091*jaw-.052*lip;
    const ambient=.145*eye+.25*lip+.55*jaw+.062*temple;
    data[index]=Math.round(saturate(reach)*255);
    data[index+1]=Math.round(saturate(ambient)*255);
  }
  const t=new DataTexture(data,resolution,resolution,RGFormat,UnsignedByteType);
  t.name='Face · light direction and ambient';
  t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true;
  return t;
}
