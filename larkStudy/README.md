# Lark study

A standalone Three.js model following the [Honey Greenhouse prompts](https://github.com/azakhary/honey-greenhouse/blob/main/docs/README.md). Rebuilt from private Lark Figure, HUD, Dialogue and Rare card art. The profile, back and neutral stance are interpretations of posed views.

The 955 px figure sets the scale. The sole sits near 0, ankle at 70, knee near 278, waistband near 580 and chin at 824. Ring rows hold center, lateral radius and separate front and rear radii. Body, head, garment and footwear builders are independent of camera and shaders. The outline shell shares geometry with its source. Both poses are static and have no runtime dependencies on player or match state.

## Reproduce the viewer

From Web with dependencies installed, bundle src/render/larkStudy/viewer.ts using esbuild with bundle enabled and global name Lark. Load the bundle in a WebGL2 page. Call these once per view, saving each canvas as PNG immediately.

```js
const s = Lark.studio()
s.draw(24,205,843,760,790,true).toDataURL() // face.png
s.draw(26,1000,469,510,1200,true).toDataURL() // hero.png
for (const degrees of [0,45,90,180]) {
  s.draw(degrees,1000,469,410,1100).toDataURL()
}
s.draw(0,1000,469,410,1100,false,true).toDataURL() // unlit
```

Run `node src/render/larkStudy/export.cjs <PNG-directory> <output.html>` for an offline viewer. The face stays fixed for comparison as the second panel rotates. Run `node --test src/render/larkStudy/model.test.cjs` for geometry checks. The study has no game entry point. Retopology, rigging, deformation and performance checks are still needed for gameplay.
