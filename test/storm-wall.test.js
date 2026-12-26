import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { stormWallArrays } from '../geometry/land/storm-wall.js';
import { createStormWall, STORM_WALL_COLORS, stormWallGeometry, stormWallNoise, stormWallNoiseWork } from '../rendering/sky/storm-wall.js';
import { withCanvasStub } from './canvas-stub.js';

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
  // Each vertex carries its column's ground, unsunk: 8 m over its foot.
  assert.equal(arrays.aFoot.length, expectedVerts);
  assert.ok(Math.abs(arrays.aFoot[0] - arrays.position[1] - 8) < 1e-4);
});

test('stormWallArrays packs its rows towards the foot with footCurve, and keeps its crest', () => {
  const even = stormWallArrays({ layers: 1, along: 2, up: 4 }),
    packed = stormWallArrays({ layers: 1, along: 2, up: 4, footCurve: 2 });
  assert.ok(Math.abs(packed.position[1 * 3 + 1] - packed.position[1] - 300 / 16) < 1e-4); // the first row a sixteenth up
  assert.ok(packed.position[1 * 3 + 1] < even.position[1 * 3 + 1]);
  assert.equal(packed.position[4 * 3 + 1], even.position[4 * 3 + 1]);
});

test('createStormWall thins its foot into dust only when asked', () => {
  withCanvasStub(() => {
    const plain = createStormWall({ layers: 1, along: 4, up: 2 }),
      dusty = createStormWall({ layers: 1, along: 4, up: 2, footFade: 18 });
    assert.ok(!plain.material.fragmentShader.includes('dustFoot'));
    assert.ok(dusty.material.fragmentShader.includes('dustFoot'));
    assert.ok(!plain.material.fragmentShader.includes('behind'), 'and lets the ground behind it through only then');
    assert.ok(/behind = .*cameraPosition\.y - vHigh/.test(dusty.material.fragmentShader));
    assert.equal(dusty.geometry.attributes.aFoot.count, 5 * 3);
    plain.dispose();
    dusty.dispose();
  });
});

test('createStormWall sizes its billows by uvScale', () => {
  withCanvasStub(() => {
    const wide = createStormWall({ layers: 1, along: 4, up: 2, radius: 100, sweep: 0.5 }),
      close = createStormWall({ layers: 1, along: 4, up: 2, radius: 100, sweep: 0.5, uvScale: 5 }),
      span = wall => {
        const u = wall.geometry.attributes.uv;
        return u.getX(u.count - 1) - u.getX(0);
      };
    assert.ok(Math.abs(span(wide) - 100 / 210) < 1e-6);
    assert.ok(Math.abs(span(close) - 100 / 5) < 1e-6);
    wide.dispose();
    close.dispose();
  });
});

test('createStormWall brings its fade in nearer and thickens its curtains near the eye only when asked', () => {
  withCanvasStub(() => {
    const plain = createStormWall({ layers: 1, along: 4, up: 2 }),
      near = createStormWall({ layers: 1, along: 4, up: 2, nearFade: [3, 30], nearBody: { reach: [40, 160], gain: 2 } });
    assert.ok(plain.material.fragmentShader.includes('smoothstep(12.0, 90.0, vDist)'), 'the default fade from 12 to 90 metres');
    assert.ok(near.material.fragmentShader.includes('smoothstep(3.0, 30.0, vDist)'), 'the fade brought in to 3 to 30 metres');
    assert.ok(!plain.material.fragmentShader.includes('smoothstep(40.0, 160.0, vDist)'), 'no thickening by default');
    assert.ok(near.material.fragmentShader.includes('1.0 + 2.0 * (1.0 - smoothstep(40.0, 160.0, vDist))'), 'thicker near the eye');
    plain.dispose();
    near.dispose();
  });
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

    // A wall brought to nothing at once is not drawn, and eases back up from there; one eased down is hidden once spent.
    wall.setStrength(0);
    assert.equal(wall.mesh.visible, false);
    assert.equal(wall.mesh.userData.warmWhenEmpty, true, 'warmed while hidden');
    wall.update(23, 1, 1);
    assert.ok(wall.mesh.visible && Math.abs(wall.material.uniforms.uStrength.value - 0.02) < 1e-9);
    wall.setStrength(1);
    for (let k = 0; k < 60; k++) wall.update(24 + k, 1, 0);
    assert.equal(wall.mesh.visible, false);

    const geo = stormWallGeometry({ layers: 2, along: 8, up: 2 });
    assert.ok(geo.attributes.aEdge.count === 2 * 9 * 3);
    geo.dispose();

    wall.dispose();
    assert.equal(parent.children.length, 0);
  });
});

test('createStormWall rises to a share of its built height, its foot where it was, and the inside readout with it', () => {
  withCanvasStub(() => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 150, -400); // on the ring, above the wall as built (100 m) but within it risen twice as tall
    const wall = createStormWall({
      x: 0,
      z: 0,
      radius: 400,
      width: 60,
      height: 100,
      layers: 1,
      along: 8,
      up: 2,
      camera,
      ambientRatio: () => 1,
    });
    assert.equal(wall.material.uniforms.uRise.value, 1, 'as built');
    assert.ok(wall.material.vertexShader.includes('p.y = aFoot + vAbove'), 'the height above the foot scaled in the shader');
    const low = wall.update(0, 1);
    wall.setRise(2);
    assert.equal(wall.material.uniforms.uRise.value, 2);
    const high = wall.update(0, 1);
    assert.equal(low, 0, 'the eye above the wall as built is not inside it');
    assert.ok(high > 0.5, `inside it once it stands twice as tall (${high})`);
    wall.setRise(-1);
    assert.equal(wall.material.uniforms.uRise.value, 0, 'never below its foot');
    wall.dispose();
  });
});

test('noise made over frames is the noise made at once, and a wall given it makes none', () => {
  withCanvasStub(() => {
    const work = stormWallNoiseWork({ size: 32 });
    let steps = 0,
      step = work.next();
    for (; !step.done; step = work.next()) steps++;
    assert.ok(steps > 0);
    const once = stormWallNoise({ size: 32 });
    assert.deepEqual(step.value.image.pixels.data, once.image.pixels.data);
    const wall = createStormWall({ layers: 1, along: 4, up: 2, noiseTexture: step.value });
    assert.equal(wall.noiseTexture, step.value);
    wall.dispose();
    once.dispose();
  });
});

test('a twin is the same cloud again, and one that shines has a light of its own', () => {
  withCanvasStub(() => {
    const wall = createStormWall({ layers: 1, along: 4, up: 2 }),
      [again, lit] = [wall.twin(), wall.twin({ shines: [2, 1, 0.5] })];
    assert.ok(again.geometry === wall.geometry && again.material === wall.material);
    assert.ok(lit.geometry === wall.geometry && lit.material !== wall.material);
    assert.equal(lit.material.uniforms.uNoise.value, wall.noiseTexture, 'one noise for all of them');
    assert.deepEqual(lit.material.uniforms.uLight.value.toArray(), [2, 1, 0.5]);
    assert.notDeepEqual(wall.material.uniforms.uLight.value.toArray(), [2, 1, 0.5]);
    assert.equal(lit.material.blending, THREE.AdditiveBlending);
    wall.dispose();
    lit.material.dispose();
  });
});
