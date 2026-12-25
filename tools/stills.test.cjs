'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PHONE_USER_AGENT,
  SWEEP_QUARTERS,
  SWEEP_STANDS,
  parseOption,
  parseTaps,
  phoneContextOptions,
  sheetDimensions,
  slugify,
} = require('./stills.cjs');

test('phoneContextOptions configures landscape and portrait mobile emulation', () => {
  const land = phoneContextOptions();
  assert.deepEqual(land.viewport, { width: 932, height: 430 });
  assert.equal(land.deviceScaleFactor, 3);
  assert.equal(land.hasTouch, true);
  assert.equal(land.isMobile, true);
  assert.equal(land.userAgent, PHONE_USER_AGENT);

  const portrait = phoneContextOptions({ upright: true });
  assert.deepEqual(portrait.viewport, { width: 430, height: 932 });
});

test('option, tap, slug, and contact sheet layout helpers are deterministic', () => {
  assert.equal(parseOption(['town', '--hour=0.72', '--name=out.jpg'], 'hour', ''), '0.72');
  assert.equal(parseOption(['town'], 'hour', '0.5'), '0.5');
  assert.deepEqual(parseTaps('100,200;45,80'), [
    [100, 200],
    [45, 80],
  ]);
  assert.deepEqual(parseTaps(''), []);
  assert.equal(slugify('Harbour Dawn #2'), 'harbour-dawn-2');

  assert.equal(SWEEP_STANDS.length, 4);
  assert.equal(SWEEP_QUARTERS.length, 4);
  assert.deepEqual(sheetDimensions(20, 5, { cellWidth: 760, cellHeight: 428, labelHeight: 26, pad: 8 }), {
    rows: 4,
    width: 3848,
    height: 1856,
  });
  assert.deepEqual(sheetDimensions(7, 4, { cellWidth: 480, cellHeight: 270, labelHeight: 0, pad: 0 }), {
    rows: 2,
    width: 1920,
    height: 540,
  });
});
