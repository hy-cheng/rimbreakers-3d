import { DoubleSide, ShaderMaterial } from 'three';

// Diamond counts are in metres and respect the true pitch in perspective.
// Integrate the two wire directions separately. Let diamonds disappear once
// their projected pitch drops below two pixels, without masking the faces.
export function chainLink() {
  const wire = new ShaderMaterial({
    transparent:true, side:DoubleSide, depthWrite:false, toneMapped:false, clipping:true,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      varying vec2 field;
      void main(){
        field = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec2 field;
      void main(){
        #include <clipping_planes_fragment>
        vec2 cell = field / vec2(.17,.219);
        vec2 run = vec2(cell.x+cell.y,cell.x-cell.y);
        vec2 pixel = max(fwidth(run),vec2(.001));
        vec2 dist = abs(fract(run+.5)-.5);
        vec2 stroke = clamp(pixel*.17,.038,.073);
        vec2 fill = clamp(.5+(stroke-dist)/pixel,vec2(0.),min(vec2(1.),2.*stroke/pixel));
        fill *= 1.-smoothstep(.23,.55,pixel);
        gl_FragColor = vec4(.062,.076,.118,.84*max(fill.x,.92*fill.y));
      }`,
  });
  wire.forceSinglePass = true;
  return wire;
}
