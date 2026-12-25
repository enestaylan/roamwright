import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshBasicMaterial, PerspectiveCamera, ShaderLib } from 'three';
import { HideBuilder } from '../geometry/animals/hide-builder.js';
import { HIDE } from '../geometry/animals/hide-tags.js';
import { plateShade, platedBody } from '../geometry/animals/plated-body.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createSwarmFlight } from '../motion/animals/flier-swarm-flight.js';
import { createRiddenFlierCompany } from '../rendering/animals/flier-company.js';
import { createFlierShapes, createSwarm } from '../rendering/animals/flier-swarm.js';
import { createFlock } from '../rendering/animals/flocks.js';
import { wingedLook } from './winged-shape.js';

const smallShape = () => wingedLook().shape;
const finite = array => array.every(Number.isFinite);
// A material's programs as the page would compile them: its patch run over Three's own shader text.
function compile(material) {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader;
}

test('a swarm that flaps from perch to perch keeps near them and is the same from the same seed', () => {
  const anchors = [0, 5, 0, 20, 8, 4];
  {
    const manner = 'hop',
      run = () => {
        const flight = createSwarmFlight({
            count: 12,
            anchors,
            random: mulberry32(7),
            bow: [1, 0],
          }),
          matrices = new Float32Array(12 * 16),
          out = [];
        for (let step = 0; step < 50; step++) {
          flight.place(step * 0.4, matrices);
          out.push(...matrices, ...flight.flap);
        }
        return { out, matrices, flap: flight.flap };
      };
    const first = run(),
      again = run();
    assert.deepEqual(first.out, again.out, manner);
    assert.ok(finite(first.out), manner);
    for (let i = 0; i < 12; i++) {
      const x = first.matrices[i * 16 + 12],
        z = first.matrices[i * 16 + 14],
        near = Math.min(Math.hypot(x - anchors[0], z - anchors[2]), Math.hypot(x - anchors[3], z - anchors[5]));
      assert.ok(near < 12, `${manner}: flier ${i} strayed ${near.toFixed(1)} m`);
    }
    assert.ok(
      [...first.flap].some((v, i) => i % 2 && v < 0),
      'some hoppers sit with their wings folded',
    );
  }
});

test('a swarm draws nothing until its shape comes, and its kinds share one program', async () => {
  const time = { value: 0 },
    shapes = createFlierShapes({ build: smallShape }),
    shape = shapes('moth');
  assert.equal(shapes('moth'), shape, 'a kind is bound once');
  const pending = createFlierShapes({
    build: smallShape,
    pooled: () => true,
    run: async () => smallShape(),
  });
  const later = createSwarm({ shape: pending('moth'), time, count: 5, manner: 'hop', anchors: [0, 0, 0], random: mulberry32(1) });
  assert.equal(later.mesh.count, 0);
  await pending('moth');
  assert.equal(later.mesh.count, 5);
  const swarm = createSwarm({
    shape,
    wings: { beat: 40, swing: 0.6, cup: 0.05 },
    time,
    count: 5,
    manner: 'hop',
    anchors: [0, 0, 0],
    random: mulberry32(2),
  });
  swarm.update(1.5);
  assert.ok(finite([...swarm.mesh.instanceMatrix.array]));
  const sh = compile(swarm.mesh.material);
  assert.equal(sh.uniforms.uTime, time);
  assert.equal(sh.uniforms.uBeat.value, 40);
  assert.match(sh.vertexShader, /aFlap/);
  assert.equal(swarm.mesh.material.customProgramCacheKey(), later.mesh.material.customProgramCacheKey());
});

test('a plated body follows its path, each rim standing out over the root of the next plate', () => {
  const path = [
      [0, 0, 2, 0.4, 0.4, 0.4],
      [0, 0.1, 0.5, 0.3, 0.3, 0.3],
      [0, 0.4, -1, 0.1, 0.1, 0.1],
    ],
    made = o => {
      const builder = new HideBuilder(),
        roots = platedBody(builder, path, {
          plates: [1, 2, 1, 1],
          color: (plate, a, t) => [plate / 4, plateShade(t), 0],
          hide: () => [40, 0.5, HIDE.chitin, 0.4],
          ...o,
        });
      return { roots, ...builder.parts({ skinned: false }) };
    },
    near = made(),
    far = made({ plain: true, sides: 6 }),
    // how wide the widest point near z is
    wide = (z, plate) => {
      let most = 0;
      for (let i = 0; i < near.position.length; i += 3)
        if (Math.abs(near.position[i + 2] - z) < 0.04 && near.color[i] === Math.round((plate / 4) * 255))
          most = Math.max(most, near.position[i]);
      return most;
    };
  assert.ok(finite(near.position) && finite(near.normal));
  assert.ok(far.index.length < near.index.length / 4);
  assert.equal(near.roots.length, 4);
  assert.deepEqual(
    near.roots.map(({ along }) => +along.toFixed(3)),
    [0, 0.2, 0.6, 0.8],
  );
  for (const plate of [1, 2, 3]) {
    const z = near.roots[plate].at[2];
    assert.ok(wide(z, plate - 1) > 1.08 * wide(z, plate), `plate ${plate}`);
  }
});

test('a company stands in its bodies by distance and the lens, and its motion beats the wings and curls the tail', () => {
  const skin = () => {
      const builder = new HideBuilder();
      builder.loft(
        [
          [0, 0, 1, 0.2, 0.2, 0.2],
          [0, 0, -3, 0.1, 0.1, 0.1],
        ],
        { color: () => [1, 1, 1], hide: () => [1, 0, 1, 0] },
      );
      return builder.parts({ skinned: false, limbs: true });
    },
    camera = new PerspectiveCamera(),
    time = { value: 0 },
    motions = [],
    company = createRiddenFlierCompany({
      count: 3,
      bodies: [skin(), skin(), skin()],
      material: motion => (motions.push(motion), new MeshBasicMaterial()),
      time,
      tailRoot: -1.25,
      tailJoint: { y: 0.1, z: -2 },
      splitZ: 0.5,
      within: 12,
      beyond: 60,
      lens: viewer => viewer.zoom,
      beat: { rate: 4, swing: 0.5, lag: 1, glide: 0.05, lift: 0.2 },
    }),
    [near, middle, far] = company.group.children,
    counts = () => (company.draw(camera), [near.count, middle.count, far.count]);
  for (let i = 0; i < 3; i++) company.place(i, { x: i * 40, y: 0, z: 0, ry: 0, rx: 0, rz: 0, curl: i / 4 }, i / 2);
  assert.deepEqual(counts(), [1, 1, 1]);
  assert.deepEqual(Array.from(far.geometry.attributes.aFlier.array.slice(1, 3)), [1, 0.5]);
  assert.ok(near.castShadow && !middle.castShadow);
  camera.zoom = 4;
  assert.deepEqual(counts(), [2, 1, 0], 'a long lens brings them nearer');
  const [{ uniforms, vertex, thin }] = motions,
    text = vertex('#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>');
  assert.equal(uniforms.uTime, time);
  assert.deepEqual(uniforms.uStroke.value.toArray(), [0.5, 0.2, 0.05, 1]);
  assert.deepEqual(uniforms.uJoint.value.toArray(), [0.1, -2]);
  assert.ok(thin);
  assert.match(text, /crowdMove\(movedAt, objectNormal\)/);
});

test("a company's clear wings are drawn apart from the bodies, blended, in the same places", () => {
  const builder = new HideBuilder(),
    color = () => [1, 1, 1];
  const nose = [0, 0, 1, 0.2, 0.2, 0.2],
    tail = [0, 0, -3, 0.1, 0.1, 0.1];
  builder.loft([nose, tail], { color, hide: () => [1, 0, HIDE.scale, 0] });
  const root = [0, 1].map(z => [0, 0, z]),
    tip = [0, 1].map(z => [2, 0, z]);
  builder.grid([root, tip], { color, hide: () => [0, 0, HIDE.wing, 0.2], limb: 1 });
  const films = [],
    company = createRiddenFlierCompany({
      count: 2,
      bodies: [builder.parts({ skinned: false, limbs: true })],
      material: motion => {
        const material = new MeshBasicMaterial();
        films.push([motion.sheer, material]);
        return material;
      },
      time: { value: 0 },
      tailRoot: -1,
    }),
    [body, wings] = company.group.children;
  company.place(0, { x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0 }, 1);
  company.place(1, { x: 5, y: 0, z: 0, ry: 0, rx: 0, rz: 0 }, 1);
  company.draw(new PerspectiveCamera());
  assert.equal(wings.count, 2);
  assert.ok(wings.visible && !wings.castShadow);
  assert.equal(wings.instanceMatrix, body.instanceMatrix);
  assert.equal(wings.geometry.index.count, 6);
  assert.equal(wings.geometry.attributes.aFlier, body.geometry.attributes.aFlier);
  const film = films.find(([sheer]) => sheer === 'alone')[1];
  assert.equal(wings.material, film);
  assert.ok(film.transparent && !film.depthWrite);
});

test('a flock with showNear hides and skips updates beyond its range and resumes when approached', () => {
  const lens = new PerspectiveCamera();
  lens.position.set(0, 10, 0);
  const flock = createFlock({
    count: 4,
    size: 0.6,
    look: wingedLook(),
    time: { value: 0 },
    lens,
    random: mulberry32(11),
    showNear: 120,
  });
  flock.update(0, 20, 0, 25, 4, 1, 8);
  assert.equal(flock.mesh.visible, true);
  const nearSnapshot = flock.mesh.instanceMatrix.array.slice();
  lens.position.set(300, 10, 0);
  flock.update(0, 20, 0, 25, 4, 2, 8);
  assert.equal(flock.mesh.visible, false);
  assert.deepEqual(flock.mesh.instanceMatrix.array, nearSnapshot, 'matrices unchanged when skipped past showNear');
  lens.position.set(20, 10, 0);
  flock.update(0, 20, 0, 25, 4, 3, 8);
  assert.equal(flock.mesh.visible, true);
  assert.notDeepEqual(flock.mesh.instanceMatrix.array, nearSnapshot, 'matrices advance again inside showNear');
});
