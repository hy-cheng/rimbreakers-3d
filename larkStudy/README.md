# Lark study

A standalone Three.js model following the [Honey Greenhouse prompts](https://github.com/azakhary/honey-greenhouse/blob/main/docs/README.md). Rebuilt from private Lark Figure, HUD, Dialogue and Rare card art. The profile, back and neutral stance are interpretations of posed views.

The 955 px figure sets the scale. The sole sits near 0, ankle at 70, knee near 278, waistband near 580 and chin at 824. Ring rows hold center, lateral radius and separate front and rear radii. Body, head, garment and footwear builders are independent of camera and shaders. The outline shell shares geometry with its source. Both outfits are static and have no runtime dependencies on player or match state.

## Anatomical base

Study 03 uses the connected MakeHuman female head and body. Source assets are [CC0](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md). From [the pinned data tree](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) place 3dobjs/base.obj and targets/macrodetails/caucasian-female-young.target in a scratch directory. Run fit.py there with Python and NumPy. Copy anatomy.json back here. The output preserves the full source body, normalized to 930 units, rounded to three decimals. The dressed view clips feet below 65 inside the shoes. Pass true as the sixth argument to draw for a bare comparison.

## Reproduce the viewer

From Web with dependencies installed, bundle src/render/larkStudy/viewer.ts using esbuild with bundle enabled and global name Lark. Load the bundle in a WebGL2 page. Call these once per view, saving each canvas as PNG immediately.

```js
const s = Lark.studio()
s.draw(20,205,843,660,690,true).toDataURL() // face.png
s.draw(26,1000,469,800,1200).toDataURL() // hero.png
for (const degrees of [0,45,90,180]) {
  s.draw(degrees,1000,469,730,1100).toDataURL()
}
s.draw(0,1000,469,730,1100,false,true).toDataURL() // unlit
```

Run `node src/render/larkStudy/export.cjs <PNG-directory> <output.html>` for an offline viewer. The face stays fixed for comparison as the second panel rotates. Run `node --test src/render/larkStudy/model.test.cjs` for geometry checks. The study has no game entry point. Retopology, rigging, deformation and performance checks are still needed for gameplay.
