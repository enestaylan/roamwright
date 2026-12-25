import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { HAIR_FAR, HAIR_NEAR, isHair } from '../geometry/people/hair-tags.js';
import {
  PLAIN_SKIN_TAG,
  SKIN_PATTERN_MAX,
  SKIN_PATTERN_TAG,
  applySkinPattern,
  isSkinPattern,
  skinPatternTag,
} from '../geometry/people/skin-pattern-tags.js';
import { DEFAULT_SKIN_PATTERN, skinPatternShader } from '../rendering/materials/skin-pattern.js';

test('skinPatternTag encodes weights cleanly above near-hair tags without colliding with isHair', () => {
  assert.equal(skinPatternTag(0), SKIN_PATTERN_TAG);
  assert.equal(skinPatternTag(-2), SKIN_PATTERN_TAG);
  assert.equal(skinPatternTag(1), SKIN_PATTERN_TAG + SKIN_PATTERN_MAX);
  assert.equal(skinPatternTag(2), SKIN_PATTERN_TAG + SKIN_PATTERN_MAX);
  assert.ok(Math.abs(skinPatternTag(0.5) - (SKIN_PATTERN_TAG + 0.5)) < 1e-12);

  assert.equal(isSkinPattern(PLAIN_SKIN_TAG), false);
  assert.equal(isSkinPattern(2), false);
  assert.equal(isSkinPattern(HAIR_NEAR + 0.5), false);
  assert.equal(isSkinPattern(skinPatternTag(0)), true);
  assert.equal(isSkinPattern(skinPatternTag(1)), true);

  assert.equal(isHair(HAIR_FAR), true);
  assert.equal(isHair(HAIR_NEAR), true);
  assert.equal(isHair(HAIR_NEAR + 0.95), true);
  assert.equal(isHair(skinPatternTag(0)), false);
  assert.equal(isHair(skinPatternTag(1)), false);
});

test('applySkinPattern tags only plain-skin vertices and honours per-vertex weight callbacks', () => {
  const parts = {
    position: new Float32Array([0, 1.2, 0.1, 0.25, 1.3, 0, 0, 1.65, 0.08, 0, 0.5, 0]),
    aTag: new Float32Array([PLAIN_SKIN_TAG, PLAIN_SKIN_TAG, 2, -3.1]),
  };
  const count = applySkinPattern(parts, (x, y) => (y > 1.25 ? 0.8 : 0.4));
  assert.equal(count, 2);
  assert.ok(Math.abs(parts.aTag[0] - skinPatternTag(0.4)) < 1e-6);
  assert.ok(Math.abs(parts.aTag[1] - skinPatternTag(0.8)) < 1e-6);
  assert.equal(parts.aTag[2], 2, 'eye tags stay untouched');
  assert.ok(Math.abs(parts.aTag[3] + 3.1) < 1e-6, 'garment tags stay untouched');
});

test('skinPatternShader emits generic GLSL gated on vPat and respects custom options', () => {
  const plain = skinPatternShader();
  assert.match(plain.vertexDeclarations, /varying float vPat;/);
  assert.match(plain.vertexAssign, /step\(4\.5000, aTag\)/);
  assert.match(plain.vertexAssign, /vSk = mix\(aTag, 1\.0, isPat\)/);
  assert.match(plain.color, /if \(vPat > 0\.001\)/);
  assert.match(plain.color, /dFdx\(spPhase\)/);
  assert.match(plain.roughness, /roughnessFactor = mix/);
  assert.equal(DEFAULT_SKIN_PATTERN.width < 0.5, true, 'stripes are narrower than their spacing by default');

  const glossy = skinPatternShader({ roughness: 0, colour: [0.1, 0.05, 0.02], spacing: 0.05, width: 0.25 });
  assert.equal(glossy.roughness, '');
  assert.match(glossy.color, /0\.0500/);
  assert.match(glossy.color, /0\.2500/);
  assert.match(glossy.color, /vec3\(0\.1, 0\.05, 0\.02\)/);
});

test('eyeballs with slit pupil add slit triangles without altering default round pupils', () => {
  const { buildBody } = createFigureBuilder();
  const baseLook = { skin: 0xa07850, hair: 0x302418, hairStyle: 'cropped', eye: 0xc29e38 };
  const round = buildBody(baseLook, 7, 0).parts;
  const roundAgain = buildBody(baseLook, 7, 0).parts;
  const slit = buildBody({ ...baseLook, pupil: 'slit' }, 7, 0).parts;

  assert.deepEqual(round.position, roundAgain.position);
  assert.ok(slit.position.length > round.position.length, 'slit pupil adds vertical slit geometry on the eyeballs');
  const eyeVerts = tags => {
    let n = 0;
    for (let i = 0; i < tags.length; i++) if (tags[i] === 2) n++;
    return n;
  };
  const added = slit.aTag.length - round.aTag.length;
  assert.equal(added, 60, 'two 10-triangle vertical slits add 60 vertices');
  assert.equal(eyeVerts(slit.aTag) - eyeVerts(round.aTag), added, 'every added slit vertex carries EYE_TAG (2)');
});
