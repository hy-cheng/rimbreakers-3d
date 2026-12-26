// From Web: node --experimental-transform-types src/render/3d/previewCourts.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
import { TextureLoader, Texture, SRGBColorSpace } from 'three';
import { isPreviewCourt, previewCourts } from './previewCourts.ts';
import { venues } from './venues.mjs';

// Resolve Vite-style local imports and atlas JSON in Node 24.
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx);
  },
  load(url, ctx, next) {
    return next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx);
  },
});

const expected = {
  platform: ['backdrop', 'express', 'station', 'concourse'],
  nightstore: ['backdrop', 'stock', 'street'],
  dockyard: ['backdrop', 'steel', 'terminal'],
  waterfront: ['backdrop', 'terminal', 'shops'],
};
assert.deepEqual(Object.keys(previewCourts).sort(), Object.keys(expected).sort());
for (const id of [...venues.map(([id]) => id), '', 'constructor', '__proto__']) {
  assert.equal(isPreviewCourt(id), false, id);
}

// Read the actual assets selected by the loader. Only browser decoding is stubbed.
globalThis.document = { baseURI: new URL('../../../public/', import.meta.url).href };
mock.method(TextureLoader.prototype, 'loadAsync', async url => {
  const data = readFileSync(new URL(url));
  assert.equal(data.toString('ascii', 0, 4), 'RIFF', url);
  assert.equal(data.readUInt32LE(4), data.length - 8, url);
  assert.equal(data.toString('ascii', 8, 12), 'WEBP', url);
  return new Texture();
});
try {
  const { loadCityArt } = await import('./cityArenas.ts');
  for (const [id, paintings] of Object.entries(expected)) {
    const { art, buildVenue } = await loadCityArt(id);
    assert.equal(typeof buildVenue, 'function', id);
    const sheets = ['park-crowd', 'block-crowd', ...paintings.map(p => id + '-' + p)];
    if (id === 'platform') sheets.push('summer-park');
    assert.deepEqual(new Set(art.keys()), new Set(sheets), id);
    for (const map of art.values()) assert.equal(map.colorSpace, SRGBColorSpace);
  }
  for (const [id, key] of [['cage','brick-row'], ['projects','block-wall'], ['penthouse','lounge']]) {
    const { art, buildVenue } = await loadCityArt(id);
    assert.equal(buildVenue, undefined);
    assert.ok(art.has(key));
    assert.ok([...art.keys()].every(name => !name.endsWith('-backdrop')));
  }
  console.log('PASS four isolated preview courts and three existing city venues');
} finally {
  mock.restoreAll();
  delete globalThis.document;
  hooks.deregister();
}
