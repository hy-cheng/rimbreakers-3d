import { BackSide, BoxGeometry, Mesh, Object3D, ShaderMaterial } from 'three';
import { finishCarsbrookSurface } from './carsbrookSurface';
import { detailCarsbrookTrees } from './carsbrookTrees';
import { detailCarsbrookCorner } from './carsbrookCorner';
import { detailCarsbrookDistance } from './carsbrookDistance';
import { dressGameDay } from './carsbrookGameDay';

// Distant tree lines and the wispy bands of cloud sit beyond the last block.
// Evaluate them only where the street and its actual canopy leave sky visible.
function summerSky() {
  const sky = new Mesh(new BoxGeometry(), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise2d(vec2 p){
        vec2 i=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main() {
        vec3 d=normalize(direction);
        vec2 cloud=d.xz/max(.08,d.y+.12);
        cloud=vec2(cloud.x-.27*cloud.y,cloud.y+.27*cloud.x)*vec2(3.,.72);
        float light=noise2d(cloud)*.6+noise2d(cloud*2.3)*.25+noise2d(cloud*5.2)*.15;
        vec3 air=mix(vec3(.905,.94,.947),vec3(.48,.735,.918),smoothstep(-.02,.48,d.y));
        air=mix(air,vec3(.995,.988,.977),.76*smoothstep(.49,.86,light));
        vec2 bearing=normalize(d.xz);
        float trees=.033+.045*noise2d(bearing*15.)+.023*noise2d(bearing*63.);
        vec2 canopy=vec2(atan(d.z,d.x), d.y);
        float leaf=noise2d(canopy*331.)*.56+noise2d(canopy*127.)*.44;
        vec3 ridge=mix(vec3(.218,.32,.282),vec3(.51,.59,.406),leaf+min(0.,d.y));
        float h=trees+.026*(leaf-.5)-d.y;
        gl_FragColor=vec4(mix(air,ridge,smoothstep(-.002,.002,h)),1.);
      }`,
  }));
  sky.name = 'Carsbrook summer sky';
  sky.frustumCulled = false;
  sky.renderOrder = 5;
  return sky;
}

export function detailCarsbrook(root: Object3D) {
  finishCarsbrookSurface(root);
  // The street lies just below the paint. Its long road triangles should
  // receive canopy shade without projecting a second stippled shadow.
  root.traverse(node => {
    if (node instanceof Mesh && ['Road', 'Lawn', 'Pave', 'Joints'].includes(node.material.name)) {
      node.castShadow = false;
    }
  });
  detailCarsbrookTrees(root);
  detailCarsbrookCorner(root);
  detailCarsbrookDistance(root);
  dressGameDay(root);
  root.add(summerSky());
}
