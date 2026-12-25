import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { Uniform } from '../2d/teamUniform';
import { courtHeight } from '../../playerProfiles';
import { createPaint } from '../toon/paint';
import { athlete, sides, signatureKit, type Body } from '../toon/roster';
import { along, grip, makeModel, place, reach, rest, torso, yawPitch } from '../toon/rig';
import { Joint, ankleY, armJoint, armLength, foreLength, hipY, kneeY, legJoint, shoulderY, v } from '../toon/mesh';
import fit from '../toon/cuts.json';

// The Studio standing defender, without the Studio replay and demo imports.
function standing(b: Body) {
  const pose = rest(b);
  torso(pose, v(.1,54.89), yawPitch(.001,-.034), yawPitch(.00116,-.103,.005), yawPitch(-.01,.076,.015));
  for (const s of sides) {
    const foot = yawPitch(.078*s), ankle = v(6.61*s,ankleY,.08*s);
    const leg = legJoint(s), arm = armJoint(s);
    reach(pose,leg,along(pose[Joint.Hip],b.hip*s,0),ankle,v(0,0,1).applyQuaternion(foot),
      hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
    place(pose,leg+2,ankle,foot);
    const wrist = reach(pose,arm,along(pose[Joint.Chest],b.shoulder*s,shoulderY-72),
      v(s*16.11,50.35,.45),v(s*.035,-.54,-.91),armLength,foreLength,v(1,0,s*.18));
    grip(pose,arm,wrist,v(.189*s,-1,.02),v(-s,.06,-.04),.902,.015);
  }
  return pose;
}

function studio() {
  const renderer = new WebGLRenderer({alpha:true, antialias:true});
  const scene = new Scene(), paint = createPaint();
  const camera = new OrthographicCamera(-36,36,112,-4,1,400);
  camera.position.z = 200;
  const key = new DirectionalLight(0xfff3ed,1.83);
  key.position.set(-153,233,148);
  const fill = new DirectionalLight(0x91c3ff,1.1);
  fill.position.set(7,6,-4);
  scene.add(key,fill,new HemisphereLight(0xfff6ef,0x9587a6,1.35));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setSize(216,348,false);
  paint.resize(216,348);
  return {
    render(b: Body, colors?: Uniform) {
      if (renderer.getContext().isContextLost()) return;
      const model = makeModel(b, colors ?? signatureKit(b.id), paint, b.jacket ? fit.val : fit.dani);
      try {
        scene.add(model.group);
        model.apply(standing(b));
        renderer.render(scene,camera);
        const image = document.createElement('canvas');
        image.width = renderer.domElement.width;
        image.height = renderer.domElement.height;
        const ctx = image.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(renderer.domElement,0,0);
        return image;
      } finally {
        model.dispose();
        renderer.renderLists.dispose();
      }
    },
    dispose() {
      paint.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// Create one offscreen renderer only when a menu is opened. Cache thumbnails,
// never the fitted skeletons or materials for each swatch.
let preview: ReturnType<typeof studio> | undefined;
const cards = new Map<string, HTMLCanvasElement>();
export function jerseyPreview(c: CanvasRenderingContext2D, id: string, colors?: Uniform): boolean {
  const b = athlete(id);
  if (b.id !== id && courtHeight(id) === undefined) return false;
  const key = [b.id, colors?.primary, colors?.secondary].join('/');
  let card = cards.get(key);
  if (!card) {
    preview ??= studio();
    card = preview.render(b,colors);
    if (!card) return false;
    if (cards.size >= 24) cards.delete(cards.keys().next().value!);
    cards.set(key,card);
  }
  c.drawImage(card,-19.125,-52,38.25,61.625);
  return true;
}

if (import.meta.hot) import.meta.hot.dispose(() => {
  cards.clear();
  preview?.dispose();
});
