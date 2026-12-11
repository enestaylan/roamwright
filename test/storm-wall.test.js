import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { stormWallArrays } from '../geometry/storm-wall.js';
import { createStormWall, STORM_WALL_COLORS, stormWallGeometry, stormWallNoise } from '../rendering/storm-wall.js';

function withCanvasStub(fn) {
  const previous = globalThis.document;
  globalThis.document = {
    createElement() {
      const canvas = { width: 0, height: 0, pixels: null };
      const ctx = {
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData(img) {
          canvas.pixels = img;
        },
      };
      canvas.getContext = () => ctx;
      return canvas;
    },
  };
  try {
    return fn();
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

test('stormWallArrays builds indexed concentric curtains conforming to ground', () => {
  const arrays = stormWallArrays({
    x: 100,
    z: -50,
    radius: 400,
    sweep: 1.2,
    width: 80,
    height: 120,
    layers: 3,
    along: 20,
    up: 4,
    ground: (x, z) => 5 + Math.sin(x * 0.01) * Math.cos(z * 0.01),
  });
  const expectedVerts = 3 * 21 * 5;
  assert.equal(arrays.position.length, expectedVerts * 3);
  assert.equal(arrays.uv.length, expectedVerts * 2);
  assert.equal(arrays.aEdge.length, expectedVerts * 2);
  assert.equal(arrays.index.length, 3 * 20 * 4 * 6);
  assert.ok(arrays.index instanceof Uint16Array);
  // First vertex sits 8 m below local ground, crest vertex sits height metres above foot.
  assert.ok(arrays.position[1] < 0);
  assert.ok(Math.abs(arrays.position[4 * 3 + 1] - arrays.position[1] - 120) < 1e-4);
});

test('stormWallNoise builds a 3-channel repeating CanvasTexture', () => {
  withCanvasStub(() => {
    const tex = stormWallNoise({ size: 32 });
    assert.ok(tex instanceof THREE.CanvasTexture);
    const { width, height, data } = tex.image.pixels;
    assert.equal(width, 32);
    assert.equal(height, 32);
    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      min = Math.min(min, data[i]);
      max = Math.max(max, data[i]);
    }
    assert.ok(max > min + 30);
    tex.dispose();
  });
});

test('createStormWall builds shader mesh, updates light and inside-wall density, and disposes cleanly', () => {
  withCanvasStub(() => {
    const parent = new THREE.Group();
    const camera = new THREE.PerspectiveCamera();
    let observed = -1;
    const wall = createStormWall({
      parent,
      x: 0,
      z: 0,
      radius: 500,
      sweep: 1.0,
      width: 100,
      height: 200,
      layers: 3,
      along: 16,
      up: 4,
      camera,
      colors: { ...STORM_WALL_COLORS, lit: [0.9, 0.92, 0.96] },
      onInside: value => {
        observed = value;
      },
      layer: 1,
    });
    assert.equal(parent.children.length, 1);
    assert.equal(wall.mesh.frustumCulled, false);
    assert.equal(wall.mesh.layers.mask, 2);
    assert.ok(wall.material.fragmentShader.includes('vec3(0.9, 0.92, 0.96)'));

    // Outside the wall by day: full light, inside density 0.
    camera.position.set(800, 30, 0);
    const out = wall.update(10, 1, 1);
    assert.equal(out, 0);
    assert.equal(observed, 0);
    assert.ok(wall.material.uniforms.uLight.value.r > 0.9);

    // Inside the wall at low altitude by night: density near 1, dimmed blue-shifted light.
    camera.position.set(500, 40, 0);
    const inside = wall.update(15, 0, 1);
    assert.ok(inside > 0.95);
    assert.equal(observed, inside);
    assert.ok(wall.material.uniforms.uLight.value.r < 0.2);

    // Above the wall crest: inside density drops back to 0.
    camera.position.set(500, 260, 0);
    assert.equal(wall.update(18, 0.5, 1), 0);

    // A tint multiplies the light from the next update on, and no tint puts the palette's own back.
    camera.position.set(800, 30, 0);
    wall.update(20, 1, 1);
    const plain = wall.material.uniforms.uLight.value.clone();
    wall.setTint([1, 0.6, 0.5]);
    wall.update(21, 1, 1);
    const tinted = wall.material.uniforms.uLight.value;
    assert.ok(Math.abs(tinted.r - plain.r) < 1e-9);
    assert.ok(Math.abs(tinted.g - plain.g * 0.6) < 1e-9 && Math.abs(tinted.b - plain.b * 0.5) < 1e-9);
    wall.setTint();
    wall.update(22, 1, 1);
    assert.ok(wall.material.uniforms.uLight.value.equals(plain));

    // a whole ring (no end fade) still writes its fade as a float: an integer 0 does not compile in GLSL
    const ring = createStormWall({ radius: 500, sweep: Math.PI, layers: 2, along: 8, up: 2, endFade: 0 });
    assert.ok(!/smoothstep\(0\.0, 0[ ,)]/.test(ring.material.fragmentShader));
    assert.ok(ring.material.fragmentShader.includes('smoothstep(0.0, 0.001,'));
    ring.dispose();

    const geo = stormWallGeometry({ layers: 2, along: 8, up: 2 });
    assert.ok(geo.attributes.aEdge.count === 2 * 9 * 3);
    geo.dispose();

    wall.dispose();
    assert.equal(parent.children.length, 0);
  });
});
