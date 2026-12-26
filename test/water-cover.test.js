import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OCCLUSION_REACH } from '../rendering/picture/post-shaders.js';
import { tintedWater } from '../rendering/water/water-variants.js';
import { coversBed, createWaterCover } from '../rendering/picture/water-cover.js';

const drawnBy = (mesh, camera) => mesh.material.onBeforeRender(null, null, camera, mesh.geometry, mesh, null);

// What one draw of the cover puts over the target: the sheets, by their geometry and place.
function laid(cover, target) {
  const drawn = [];
  cover.draw(
    {
      autoClear: true,
      setRenderTarget: at => assert.equal(at, target),
      render(scene) {
        assert.equal(this.autoClear, false, 'what is in the target stays');
        for (const mesh of scene.children) if (mesh.visible) drawn.push([mesh.geometry, mesh.matrixWorld]);
      },
    },
    target,
    new THREE.Vector2(0.01, 0.01),
  );
  return drawn;
}

test('the sheets of water a frame drew, and only those, are laid over its occlusion', () => {
  const camera = new THREE.PerspectiveCamera(),
    mirror = new THREE.PerspectiveCamera(),
    cover = createWaterCover(camera, new THREE.Texture()),
    target = { width: 50, height: 50 },
    material = coversBed(new THREE.MeshBasicMaterial({ transparent: true })),
    river = new THREE.Mesh(new THREE.PlaneGeometry(), material),
    pond = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  drawnBy(river, camera); // no cover watches yet
  assert.deepEqual(laid(cover, target), []);
  cover.watch(() => {
    drawnBy(river, camera);
    drawnBy(pond, camera);
    drawnBy(pond, mirror);
  });
  const both = laid(cover, target);
  assert.equal(both.length, 2);
  assert.ok(both[0][0] === river.geometry && both[0][1] === river.matrixWorld);
  assert.ok(both[1][0] === pond.geometry && both[1][1] === pond.matrixWorld);
  cover.watch(() => drawnBy(pond, camera));
  const one = laid(cover, target);
  assert.ok(one.length === 1 && one[0][0] === pond.geometry);
  cover.watch(() => {});
  assert.deepEqual(laid(cover, target), []);
});

test('water that lies wholly past the reach of the occlusion is not drawn again', () => {
  const camera = new THREE.PerspectiveCamera(),
    cover = createWaterCover(camera, new THREE.Texture()),
    material = coversBed(new THREE.MeshBasicMaterial()),
    sheetAt = (z, length) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4, length).rotateX(-Math.PI / 2), material);
      sheet.position.z = z;
      sheet.updateMatrixWorld();
      return sheet;
    },
    far = sheetAt(-OCCLUSION_REACH - 20, 10),
    longRiver = sheetAt(-OCCLUSION_REACH - 20, 100),
    laidOf = (...sheets) => {
      cover.watch(() => sheets.forEach(sheet => drawnBy(sheet, camera)));
      return laid(cover, { width: 50, height: 50 }).map(([geometry]) => sheets.findIndex(sheet => sheet.geometry === geometry));
    };
  assert.deepEqual(laidOf(far, longRiver), [0, 1], 'sheets with no bounds yet are taken in');
  for (const { geometry } of [far, longRiver]) geometry.computeBoundingSphere();
  assert.deepEqual(laidOf(far, longRiver), [1], 'by their balls');
  for (const { geometry } of [far, longRiver]) {
    geometry.computeBoundingBox();
    geometry.attributes.position.array = null; // it is on the card
  }
  assert.deepEqual(laidOf(far, longRiver), [1], 'by their boxes');
});

test('a scene that fails to draw leaves no cover watching', () => {
  const camera = new THREE.PerspectiveCamera(),
    cover = createWaterCover(camera, new THREE.Texture()),
    pond = new THREE.Mesh(new THREE.PlaneGeometry(), coversBed(new THREE.MeshBasicMaterial()));
  assert.throws(() =>
    cover.watch(() => {
      throw new Error('lost');
    }),
  );
  drawnBy(pond, camera);
  assert.deepEqual(laid(cover, { width: 1, height: 1 }), []);
});

test("a variant of the water's material covers its bed as the first does", () => {
  const source = coversBed(new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color() }, uTurb: { value: 0 } } })),
    variant = tintedWater(source, [0.2, 0.4, 0.3]);
  assert.notEqual(variant, source);
  assert.equal(variant.onBeforeRender, source.onBeforeRender);
});

test('the cover is one program for a sheet of water and for the quad it is warmed on', () => {
  const { material } = createWaterCover(new THREE.PerspectiveCamera(), new THREE.Texture());
  assert.ok(material.isRawShaderMaterial, 'three keys a plain one by the attributes of what it is drawn on');
  for (const declared of ['uniform mat4 modelViewMatrix, projectionMatrix', 'attribute vec3 position'])
    assert.ok(material.vertexShader.includes(declared));
  for (const shader of [material.vertexShader, material.fragmentShader]) assert.ok(shader.includes('precision highp float'));
});
