import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  UNSIGNED_HDR_SENTINEL,
  createMatchedRenderTarget,
  createMatchingRenderTarget,
  describeRenderTargetFormat,
  isUnsignedFloatInternalFormat,
} from '../rendering/gpu/target-format.js';

test('isUnsignedFloatInternalFormat flags packed unsigned HDR formats only', () => {
  assert.equal(isUnsignedFloatInternalFormat('R11F_G11F_B10F'), true);
  assert.equal(isUnsignedFloatInternalFormat('RGB9_E5'), true);
  assert.equal(isUnsignedFloatInternalFormat('RGBA16F'), false);
  assert.equal(isUnsignedFloatInternalFormat(null), false);
  assert.equal(isUnsignedFloatInternalFormat(undefined), false);
});

test('describeRenderTargetFormat and createMatchingRenderTarget mirror R11F_G11F_B10F + DepthTexture', () => {
  const sceneRT = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    format: THREE.RGBFormat,
    samples: 4,
  });
  sceneRT.texture.internalFormat = 'R11F_G11F_B10F';
  sceneRT.depthTexture = new THREE.DepthTexture(16, 16);
  sceneRT.depthTexture.type = THREE.UnsignedIntType;

  const desc = describeRenderTargetFormat(sceneRT);
  assert.equal(desc.type, THREE.HalfFloatType);
  assert.equal(desc.format, THREE.RGBFormat);
  assert.equal(desc.internalFormat, 'R11F_G11F_B10F');
  assert.equal(desc.depthBuffer, true);
  assert.equal(desc.depthTexture, true);
  assert.equal(desc.depthTextureType, THREE.UnsignedIntType);
  assert.equal(desc.unsignedFloat, true);

  const mirrorRT = createMatchingRenderTarget(8, 8, sceneRT);
  assert.equal(mirrorRT.width, 8);
  assert.equal(mirrorRT.height, 8);
  assert.equal(mirrorRT.samples, 0, 'secondary target defaults to single-sampled even when source is multisampled');
  assert.equal(mirrorRT.texture.type, THREE.HalfFloatType);
  assert.equal(mirrorRT.texture.format, THREE.RGBFormat);
  assert.equal(mirrorRT.texture.internalFormat, 'R11F_G11F_B10F');
  assert.ok(mirrorRT.depthTexture instanceof THREE.DepthTexture);
  assert.equal(mirrorRT.depthTexture.type, THREE.UnsignedIntType);
  assert.equal(describeRenderTargetFormat(mirrorRT).key, desc.key);

  sceneRT.dispose();
  mirrorRT.dispose();
});

test('describeRenderTargetFormat falls back to signed RGBA16F + depth renderbuffer when source is null', () => {
  const fallback = describeRenderTargetFormat(null);
  assert.equal(fallback.type, THREE.HalfFloatType);
  assert.equal(fallback.format, THREE.RGBAFormat);
  assert.equal(fallback.internalFormat, null);
  assert.equal(fallback.depthBuffer, true);
  assert.equal(fallback.depthTexture, false);
  assert.equal(fallback.unsignedFloat, false);

  const rt = createMatchingRenderTarget(4, 4, fallback);
  assert.equal(rt.depthTexture, null);
  assert.equal(rt.texture.internalFormat, null);
  assert.equal(UNSIGNED_HDR_SENTINEL, 61440);
  rt.dispose();
});

test('createMatchedRenderTarget recreates only when the reference format changes and selects the sentinel colour', () => {
  const sceneRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, format: THREE.RGBFormat });
  sceneRT.texture.internalFormat = 'R11F_G11F_B10F';
  sceneRT.depthTexture = new THREE.DepthTexture(16, 16);
  sceneRT.depthTexture.type = THREE.UnsignedIntType;

  let active = sceneRT;
  const holder = createMatchedRenderTarget(() => active);
  assert.equal(holder.target, null);
  assert.equal(holder.sync(), true, 'makes the target on first use');
  const first = holder.target;
  assert.equal(first.texture.internalFormat, 'R11F_G11F_B10F');
  assert.equal(first.depthTexture.type, THREE.UnsignedIntType);
  assert.equal(holder.sentinelColor.r, UNSIGNED_HDR_SENTINEL);
  assert.equal(holder.sync(), false, 'keeps the target while the format is unchanged');
  assert.equal(holder.target, first);

  // A new reference object with the same formats keeps the target.
  const twin = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, format: THREE.RGBFormat });
  twin.texture.internalFormat = 'R11F_G11F_B10F';
  twin.depthTexture = new THREE.DepthTexture(32, 32);
  twin.depthTexture.type = THREE.UnsignedIntType;
  active = twin;
  assert.equal(holder.sync(), false);
  assert.equal(holder.target, first);

  // A format changed in place on the reference is seen.
  twin.texture.internalFormat = null;
  twin.texture.format = THREE.RGBAFormat;
  assert.equal(holder.sync(), true);
  assert.notEqual(holder.target, first);
  assert.equal(holder.sentinelColor.r, -1);

  active = null;
  assert.equal(holder.sync(), true, 'falls back to the signed default');
  assert.equal(holder.target.depthTexture, null);
  assert.equal(holder.sentinelColor.r, -1);

  holder.dispose();
  assert.equal(holder.target, null);
  sceneRT.dispose();
  twin.dispose();
});
