// The tall west windows throw one fixed grid of afternoon sun. A softer
// reflection from either end moves with the eye across the varnish.
export const school = `
  float west = 17.5 + stageP.x;
  float high = west * .65;
  float across = abs(mod(stageP.z + west*.37 + 1.51,3.02) - 1.51);
  float bars = smoothstep(.02,.17,across) * (1.-smoothstep(1.25,1.46,across));
  float sun = smoothstep(4.3,4.66,high) * (1.-smoothstep(7.24,7.76,high));
  sun *= (.18 + .82*bars) * (.36 + .64*smoothstep(.01,.16,abs(high-5.86)));
  vec3 ray = vec3(stageP.x-cameraPosition.x,cameraPosition.y,stageP.z-cameraPosition.z);
  float t = (17.5 - sign(ray.x)*stageP.x)/max(abs(ray.x),.001);
  vec3 p = stageP + ray*t;
  float pane = abs(mod(p.z+1.51,3.02)-1.51);
  float image = (1.-smoothstep(.67,2.54,abs(p.y-5.92)))
    * (1.-smoothstep(12.5,14.,abs(p.z))) * (1.-.8*smoothstep(.96,1.6,pane));
  float perimeter = max(smoothstep(6.,9.3,edge.y),smoothstep(11.,14.55,edge.x));
  outgoingLight *= vec3(.66,.765,.88) * (1.-perimeter*.25);
  outgoingLight += reflectance * vec3(.128,.121,.099)*image;
  outgoingLight += (outgoingLight * vec3(.37,.31,.21) + vec3(.077,.046,.025))*sun;
`;
