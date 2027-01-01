const { test } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { buildSync } = require('esbuild');

const bundle = buildSync({
  entryPoints: [join(__dirname, 'cardFire.ts')], platform: 'node', format: 'cjs',
  bundle: true, write: false, loader: { '.webp': 'empty' },
});
const api = {}, motion = { matches: false };
new Function('module', 'Image', 'globalThis', bundle.outputFiles[0].text)(
  api, class { naturalWidth = 1920; }, { matchMedia: () => motion });
const { fireFrame, beginCardBurn } = api.exports;

test('the displayed HOT transition drives ignition, a repeatable loop, then smoke', () => {
  const card = {};
  const frame = (tick, hot = true) => fireFrame(card, hot, tick / 60);
  assert.equal(frame(2874, false), undefined);
  for (let i = 0; i < 540; i++) {
    const n = i < 24 ? i : 24 + (i - 24) % 96;
    assert.equal(frame(2875 + i), n);
    assert.equal(frame(2875 + i), n, 'a paused paint holds the flame');
  }
  for (let i = 0; i < 40; i++) assert.equal(frame(3415 + i, false), 120 + i);
  assert.equal(frame(3455, false), undefined);
});

test('no smoke survives a reset, a seek or a player change', () => {
  const card = {};
  assert.equal(fireFrame(card, true, 7), 0);
  assert.equal(fireFrame({}, false, 7), undefined);
  assert.equal(fireFrame(card, false, 7.1), 120);
  assert.equal(fireFrame(card, true, 7.2), 0);
  assert.equal(fireFrame(card, false, 5), undefined);
  assert.equal(fireFrame(card, true, 5.1), 0);
  assert.equal(fireFrame(card, true, 10), 24);
  assert.equal(fireFrame(card, false, 11), undefined);
});

test('reduced motion keeps a static edge, no sparks or smoke, with the Live card opacity', () => {
  const slot = { paintedHeight: 55 }, p = { hot: true, index: 4 };
  const images = [], stack = [];
  const c = {
    globalAlpha: .08, save() { stack.push(this.globalAlpha); },
    restore() { this.globalAlpha = stack.pop(); },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, clip() {}, transform() {},
    drawImage(...args) { images.push([this.globalAlpha, ...args.slice(1)]); },
  };
  motion.matches = true;
  try {
    for (let i = 0; i < 60; i++) beginCardBurn(c, slot, p, i / 60, 47, 4, true)();
    for (const image of images) assert.deepEqual(image, images[0]);
    assert.equal(images.length, 60);
    assert.ok(images[0][0] <= .08);
    assert.equal(c.globalAlpha, .08);
    assert.equal(stack.length, 0);
    p.hot = false;
    assert.equal(beginCardBurn(c, slot, p, 1, 47, 4, true), undefined);
  } finally { motion.matches = false; }
});
