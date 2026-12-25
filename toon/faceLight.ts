import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from 'three';

// Head-space light atlas. Red is the light azimuth that reaches a point
// on the cheek, green the indirect occlusion, blue and alpha the individual
// fringe shapes. A single threshold moves a deliberate shadow line over the
// drawing as the head turns. Small nose triangles cannot make a second nose.
export function bakeFaceLight() {
  const resolution=384,data=new Uint8Array(resolution**2*4);
  const saturate=(x:number)=>Math.max(0,Math.min(1,x));
  const ramp=(v:number,soft:number)=>saturate(.5+v/soft);
  const spot=(x:number,y:number,w:number,h:number)=>Math.exp(-x*x/(w*w)-y*y/(h*h));
  const fringe=(x:number,keys:number[][])=>{
    let j=1;
    while(j<keys.length-1&&x>keys[j][0])j++;
    const [x0,y0]=keys[j-1],[x1,y1]=keys[j];
    return y0+(y1-y0)*saturate((x-x0)/(x1-x0));
  };
  // The centre bang and the swept lock cast separate tapered shadows.
  // The visor shadow crosses the forehead and its plaster together.
  const val=[[-5,-2.86],[-4.07,-1.39],[-3.77,-.51],[-2.64,.08],[-2.16,.69],
    [-1.64,-.59],[-.87,-1.51],[-.36,-1.878],[-.045,-1.35],
    [.452,-.14],[.78,.29],[1.26,-.013],[2.16,-.226],[3.56,-.177],[4.29,-1.78],[5,-2.53]];
  const dani=[[-5,-2.46],[-3.86,-1.41],[-2.99,-.87],[-1.58,-.58],
    [-.87,-.45],[-.26,-.46],[1.07,-.28],[2.47,.04],[3.14,.32],[3.65,.49],
    [4.32,-1.2],[5,-2.73]];
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
    const x=((i+.5)/resolution-.5)*10.4,y=(j+.5)/resolution*11.5-7.75;
    const out=Math.abs(x),index=(j*resolution+i)*4;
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
    data[index+2]=Math.round(ramp(y-fringe(x,val),.11)*255);
    data[index+3]=Math.round(ramp(y-fringe(x,dani),.17)*255);
  }
  const t=new DataTexture(data,resolution,resolution,RGBAFormat,UnsignedByteType);
  t.name='Face · light direction and fringe';
  t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true;
  return t;
}
