import { DataTexture, LinearFilter, RGFormat, UnsignedByteType } from 'three';

// Store the light angle that reaches each cheek and the soft occlusion
// around the eyes, lips and jaw. Hair is drawn by each model's own geometry.
export function bakeFaceLight() {
  const resolution=384,data=new Uint8Array(resolution**2*2);
  const saturate=(x:number)=>Math.max(0,Math.min(1,x));
  const spot=(x:number,y:number,w:number,h:number)=>Math.exp(-x*x/(w*w)-y*y/(h*h));
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
    const x=((i+.5)/resolution-.5)*10.4,y=(j+.5)/resolution*11.5-7.75;
    const out=Math.abs(x),index=(j*resolution+i)*2;
    const eye=spot(out-2.15,y+1.84,1.62,.79);
    const cheek=spot(out-2.5,y+3.51,1.44,.91);
    const lip=spot(x,y+5.96,.83,.177);
    const jaw=spot(x,y+7.46,1.9,.52);
    const nose=spot(x-.30,y+3.89,.285,.49);
    const bridge=spot(x+.14,y+3.46,.215,.88);
    const temple=spot(out-4.18,y+1.17,.68,1.74);
    const edge=x/(4.37-1.86*saturate((-y-4.02)/3.05));
    const reach=.593-.338*edge-.073*eye+.047*cheek-.077*temple
      -.218*nose+.086*bridge-.091*jaw-.052*lip;
    const ambient=.15*eye+.31*lip+.68*jaw+.062*temple;
    data[index]=Math.round(saturate(reach)*255);
    data[index+1]=Math.round(saturate(ambient)*255);
  }
  const t=new DataTexture(data,resolution,resolution,RGFormat,UnsignedByteType);
  t.name='Face · light direction and ambient';
  t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true;
  return t;
}
