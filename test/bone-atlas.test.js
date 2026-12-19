import assert from 'node:assert/strict';
import test from 'node:test';
import { Bone, BufferGeometry, Group, MeshBasicMaterial, MeshDepthMaterial, Skeleton, SkinnedMesh } from 'three';
import { compileBoneAtlasAhead, createBoneAtlas } from '../rendering/bone-atlas.js';
import { skinAboutMesh } from '../rendering/skin-about-mesh.js';

function rig(material) {
  const group = new Group(),
    bone = new Bone(),
    near = new SkinnedMesh(new BufferGeometry(), material),
    far = new SkinnedMesh(near.geometry, material);
  near.add(bone);
  near.bind(new Skeleton([bone]));
  far.bind(near.skeleton, near.bindMatrix);
  skinAboutMesh(near.skeleton, near, [far]);
  group.add(near, far);
  return { group, bone, near, far, skeleton: near.skeleton };
}

test('one upload holds independent mesh-space poses for colour and shadow users, and releases every slice', () => {
  const material = new MeshBasicMaterial(),
    a = rig(material),
    b = rig(material);
  const write = b.skeleton.update,
    key = material.customProgramCacheKey,
    before = b.far.onBeforeRender;
  let frame = 0,
    disposed = 0;
  a.skeleton.computeBoneTexture().boneTexture.addEventListener('dispose', () => disposed++);
  assert.equal(
    createBoneAtlas([a.group], () => frame),
    null,
  );
  assert.equal(
    createBoneAtlas([a.group, b.group], () => frame, 2),
    null,
  );
  const atlas = createBoneAtlas([a.group, b.group, a.far], () => frame);
  assert.equal(disposed, 1);
  assert.equal(a.skeleton.boneTexture, b.skeleton.boneTexture);
  assert.equal(a.skeleton.boneMatrices.buffer, b.skeleton.boneMatrices.buffer);
  assert.equal(b.skeleton.boneMatrices.byteOffset, 64);
  a.bone.position.x = 2;
  b.bone.position.z = 7;
  a.group.updateMatrixWorld(true);
  b.group.updateMatrixWorld(true);
  a.skeleton.update();
  // The second skeleton is only in the shadow list. Its first draw can follow the first upload.
  const shadowArgs = [null, a.near, null, null, a.near.geometry, material, null];
  a.near.onBeforeShadow(...shadowArgs);
  a.near.onAfterShadow(...shadowArgs);
  assert.equal(a.skeleton.boneMatrices[12], 2);
  assert.equal(b.skeleton.boneMatrices[14], 7);
  const version = atlas.texture.version,
    args = [null, null, null, b.far.geometry, material, null];
  b.skeleton.update();
  b.far.onBeforeRender(...args);
  assert.equal(b.far.bindMatrixInverse.elements[3], 1);
  b.far.onAfterRender(...args);
  assert.equal(b.far.bindMatrixInverse.elements[3], 0);
  assert.equal(atlas.texture.version, version);
  frame++;
  b.bone.position.z = 5;
  b.group.updateMatrixWorld(true);
  b.far.onBeforeRender(...args);
  b.far.onAfterRender(...args);
  assert.equal(b.skeleton.boneMatrices[14], 5);
  assert.equal(atlas.texture.version, version + 1);
  atlas.texture.addEventListener('dispose', () => disposed++);
  atlas.dispose();
  atlas.dispose();
  assert.equal(disposed, 2);
  assert.equal(b.skeleton.boneTexture, null);
  assert.notEqual(a.skeleton.boneMatrices.buffer, b.skeleton.boneMatrices.buffer);
  assert.equal(b.skeleton.boneMatrices[14], 5);
  assert.equal(b.skeleton.update, write);
  assert.equal(b.far.onBeforeRender, before);
  assert.equal(material.customProgramCacheKey, key);
});

test('an atlas patches its skins colour and shadow materials when made, and leaves materials of no skin alone', () => {
  const material = new MeshBasicMaterial(),
    own = new MeshDepthMaterial(),
    shared = new MeshDepthMaterial(),
    a = rig(material),
    b = rig(material);
  a.near.customDepthMaterial = own;
  const key = material.customProgramCacheKey(),
    ownKey = own.customProgramCacheKey(),
    sharedKey = shared.customProgramCacheKey();
  const atlas = createBoneAtlas([a.group, b.group], () => 0);
  assert.equal(material.customProgramCacheKey(), key + ':bone-atlas');
  assert.equal(own.customProgramCacheKey(), ownKey + ':bone-atlas');
  // a skin with no shadow material of its own casts through one the atlas gives it: Three's shared one stays unpatched
  const given = b.near.customDepthMaterial;
  assert.ok(given?.isMeshDepthMaterial);
  assert.notEqual(given, own);
  assert.ok(given.customProgramCacheKey().endsWith(':bone-atlas'));
  assert.ok(b.near.customDistanceMaterial.customProgramCacheKey().endsWith(':bone-atlas'));
  assert.equal(shared.customProgramCacheKey(), sharedKey);
  atlas.dispose();
  assert.equal(material.customProgramCacheKey(), key);
  assert.equal(own.customProgramCacheKey(), ownKey);
  assert.equal(b.near.customDepthMaterial, given);
  assert.ok(!given.customProgramCacheKey().endsWith(':bone-atlas'));
});

test('compileBoneAtlasAhead hands the atlas programs over while patched and casting, and puts everything back', () => {
  const material = new MeshBasicMaterial(),
    a = rig(material),
    b = rig(material);
  a.near.castShadow = false;
  const key = material.customProgramCacheKey(),
    version = material.version;
  let seen = null;
  const out = compileBoneAtlasAhead([a.group, b.group], roots => {
    seen = {
      roots: roots.length,
      key: material.customProgramCacheKey(),
      depth: a.near.customDepthMaterial.customProgramCacheKey(),
      casts: a.near.castShadow,
    };
    return 'submitted';
  });
  assert.equal(out, 'submitted');
  assert.deepEqual(seen, {
    roots: 2,
    key: key + ':bone-atlas',
    depth: a.near.customDepthMaterial.customProgramCacheKey() + ':bone-atlas',
    casts: true,
  });
  assert.equal(material.customProgramCacheKey(), key);
  assert.ok(material.version > version); // Three looks for the program again on the next draw: the unpatched one, made already
  assert.equal(a.near.castShadow, false);
  assert.ok(!a.near.customDepthMaterial.customProgramCacheKey().endsWith(':bone-atlas'));
  // the atlas made afterwards draws with the same patched keys
  const atlas = createBoneAtlas([a.group, b.group], () => 0);
  assert.equal(material.customProgramCacheKey(), seen.key);
  assert.equal(a.near.customDepthMaterial.customProgramCacheKey(), seen.depth);
  atlas.dispose();
  // one skeleton makes no atlas, so nothing is compiled for one
  let called = false;
  assert.equal(
    compileBoneAtlasAhead([rig(material).group], () => (called = true)),
    undefined,
  );
  assert.equal(called, false);
});
