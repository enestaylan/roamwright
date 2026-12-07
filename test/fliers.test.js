import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshStandardMaterial, PerspectiveCamera, ShaderLib } from 'three';
import { GB } from '../geometry/builder.js';
import { MOTH_LOOK, flierArrays, mothShape, shapeBuilder, wingFan } from '../geometry/flier-shapes.js';
import { addSegmentedTail } from '../geometry/segmented-tail.js';
import { defaultUnitShapes } from '../geometry/primitives.js';
import { CORVID_LOOK, CORVID_TALL, corvidPalette } from '../geometry/flier-corvid-body.js';
import { drawPerchedCorvid } from '../geometry/flier-corvid-wings.js';
import { soaringBirdGeometry } from '../geometry/flier-soaring-bird.js';
import { mulberry32 } from '../math/random.js';
import { corvidPose } from '../motion/flier-corvid-pose.js';
import { SWARM_MANNERS, createSwarmFlight } from '../motion/flier-swarm-flight.js';
import { BIRD_LOOKS } from '../rendering/flier-bird-looks.js';
import { createCorvidFigure } from '../rendering/flier-corvid-figure.js';
import { createRiddenFlierCompany } from '../rendering/flier-company.js';
import { createFlierShapes, createSwarm } from '../rendering/flier-swarm.js';
import { createFlock } from '../rendering/flocks.js';

const finite = array => array.every(Number.isFinite);
// A material's programs as the page would compile them: its patch run over Three's own shader text.
function compile(material) {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader;
}

test("a flier's wings weigh how far out from the hinge each corner lies, and its body nothing", () => {
  const B = shapeBuilder();
  B.spindle(
    [
      [0.1, 0, 0, 0],
      [0, 0.02, 0.02, 0],
      [-0.1, 0, 0, 0],
    ],
    [0.5, 0.4, 0.3],
  );
  const body = B.geometry().attributes.aW.count;
  for (const side of [-1, 1])
    wingFan(
      B,
      side,
      [0.02, 0],
      [
        [0.02, 0.05],
        [0.3, 0.02],
        [0.25, -0.05],
      ],
      () => [1, 1, 1],
      0.02,
    );
  const { position, aW, normal, color } = flierArrays(B.geometry());
  assert.equal(position.length, aW.length * 3);
  assert.equal(normal.length, position.length);
  assert.equal(color.length, position.length);
  for (let i = 0; i < body; i++) assert.equal(aW[i], 0);
  for (let i = body; i < aW.length; i++) assert.ok(Math.abs(Math.abs(position[i * 3]) - 0.02 - aW[i]) < 1e-6 || aW[i] === 0);
  assert.ok(Math.max(...aW) > 0.25);
});

test('a moth spans its look, mirrored about its middle', () => {
  for (const span of [MOTH_LOOK.span, 0.11]) {
    const { position } = flierArrays(mothShape({ ...MOTH_LOOK, span }));
    let least = Infinity,
      most = -Infinity;
    for (let i = 0; i < position.length; i += 3) {
      least = Math.min(least, position[i]);
      most = Math.max(most, position[i]);
    }
    assert.ok(Math.abs(most - span / 2) < 1e-6 && Math.abs(least + span / 2) < 1e-6, `span ${span}`);
  }
});

test('a swarm of each manner keeps near its anchors, faces where it flies and is the same from the same seed', () => {
  const anchors = [0, 5, 0, 20, 8, 4];
  for (const manner of [...Object.keys(SWARM_MANNERS), 'hop']) {
    const run = () => {
      const flight = createSwarmFlight({
          count: 12,
          manner,
          anchors,
          spread: 2,
          random: mulberry32(7),
          bow: manner === 'hop' ? [1, 0] : null,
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
      assert.ok(near < (manner === 'hop' ? 12 : 8), `${manner}: flier ${i} strayed ${near.toFixed(1)} m`);
    }
    if (manner === 'hop')
      assert.ok(
        [...first.flap].some((v, i) => i % 2 && v < 0),
        'some hoppers sit with their wings folded',
      );
  }
});

test('a swarm draws nothing until its shape comes, and its kinds share one program', async () => {
  const time = { value: 0 },
    shapes = createFlierShapes({ build: () => flierArrays(mothShape()) }),
    shape = shapes('moth');
  assert.equal(shapes('moth'), shape, 'a kind is bound once');
  const pending = createFlierShapes({
    build: () => flierArrays(mothShape()),
    pooled: () => true,
    run: async () => flierArrays(mothShape()),
  });
  const later = createSwarm({ shape: pending('moth'), time, count: 5, manner: 'cloud', anchors: [0, 0, 0], random: mulberry32(1) });
  assert.equal(later.mesh.count, 0);
  await pending('moth');
  assert.equal(later.mesh.count, 5);
  const swarm = createSwarm({
    shape,
    wings: { beat: 40, swing: 0.6, cup: 0.05 },
    time,
    count: 5,
    manner: 'jitter',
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

test('a segmented tail follows the caller’s length, taper and joint count', () => {
  const shapes = defaultUnitShapes();
  const tail = segments => {
    const body = new GB();
    addSegmentedTail(
      body,
      {
        from: 2,
        to: -1,
        radii: [0.4, 0.1],
        height: [0, 0.4],
        segments,
        hues: [0x9a5555, 0xa5a557],
        ringColour: 0x333333,
        ringWidth: 0.1,
        tipLength: 0.5,
      },
      shapes,
    );
    const parts = body.parts(false);
    body.release();
    return parts.position;
  };
  const near = tail(5),
    far = tail(2);
  assert.ok(finite(near) && finite(far));
  assert.ok(far.length < near.length / 2);
  const depth = axis => near.filter((_, index) => index % 3 === axis);
  assert.equal(Math.min(...depth(2)), -1.5);
  assert.ok(Math.abs(Math.max(...depth(2)) - 2.05) < 1e-6);
});

test('a company binds the supplied shapes, follows its phase split and keeps stable detail ranges', () => {
  const body = new GB();
  body.box(0, 0, 0, 1, 1, 1, [1, 1, 1]);
  const nearParts = body.parts(false);
  body.release();
  const shapes = { near: nearParts, far: nearParts, wings: flierArrays(mothShape()) };
  const camera = new PerspectiveCamera();
  const company = createRiddenFlierCompany({ count: 3, shapes, time: { value: 0 }, tailRoot: -1.25, splitZ: 0.5, near: [10, 12] });
  const [near, far, wings] = company.group.children;
  for (let i = 0; i < 3; i++) company.place(i, { x: i * 40, y: 0, z: 0, ry: 0, rx: 0, rz: 0 }, i / 2);
  const counts = () => {
    company.draw(camera);
    return [near.count, far.count, wings.count];
  };
  assert.deepEqual(counts(), [1, 2, 3]);
  camera.position.x = 11;
  assert.deepEqual(counts(), [1, 2, 3], 'the near body holds until its exit distance');
  camera.position.x = 13;
  assert.deepEqual(counts(), [0, 3, 3]);
  camera.position.x = 11;
  assert.deepEqual(counts(), [0, 3, 3], 'the far body holds until the enter distance');
  camera.position.x = 31;
  assert.deepEqual(counts(), [1, 2, 3]);
  assert.deepEqual(
    Array.from(wings.geometry.attributes.aFlap.array).filter((_, i) => i % 2 === 1),
    [0, 0.5, 1],
  );
  assert.equal(near.material, far.material);
  assert.match(compile(near.material).vertexShader, /transformed\.z < -1\.25/);
  assert.match(compile(wings.material).vertexShader, /transformed\.z > 0\.5/);
  const other = createRiddenFlierCompany({ count: 1, shapes, time: { value: 0 }, tailRoot: -1, splitZ: -0.25 });
  assert.notEqual(other.group.children[0].material.customProgramCacheKey(), near.material.customProgramCacheKey());
  assert.notEqual(other.group.children[2].material.customProgramCacheKey(), wings.material.customProgramCacheKey());
});

test('a corvid stands its height, perches into a builder, and its pose beats on the wing and hops on the ground', () => {
  const figure = createCorvidFigure({ look: { feathers: 0x202024, horn: 0x303030, height: 2 }, material: new MeshStandardMaterial() });
  assert.equal(figure.height, CORVID_TALL * 2);
  const [folded, spread] = figure.armL.children;
  assert.ok(folded.visible && !spread.visible);
  const roost = new GB();
  drawPerchedCorvid(roost, new Matrix4().makeTranslation(3, 10, 0));
  const { position } = roost.parts(false);
  assert.ok(position.length > 1000 && finite([...position]));
  const actor = { ...figure, seed: 0.5, pose: 'fly' },
    w = {};
  corvidPose(actor, w, 0.05, 0.3);
  assert.ok(spread.visible && !folded.visible);
  assert.equal(w.outL, -w.outR);
  actor.pose = 'stand';
  let bobbed = 0;
  for (let t = 1; t < 120; t += 0.05) {
    corvidPose(actor, w, 0.05, t);
    bobbed = Math.max(bobbed, w.bob);
  }
  assert.ok(folded.visible);
  assert.ok(bobbed > 0, 'it hops now and then');
  const speakingAt = Math.PI / 2 / 6.5;
  corvidPose(actor, {}, 0.05, speakingAt);
  const silentPitch = actor.head.rotation.x;
  corvidPose(actor, { talking: true }, 0.05, speakingAt);
  assert.ok(Math.abs(actor.head.rotation.x - silentPitch - 0.14) < 1e-6, 'speech adds its croaking nod');
});

test('a corvid collar changes only its neck bands', () => {
  const plain = corvidPalette(CORVID_LOOK),
    collared = corvidPalette({ ...CORVID_LOOK, collar: 0xd8d4c8 }),
    before = [0, 0, 0, 0],
    after = [0, 0, 0, 0];
  plain.coat(before, 0, 0.55, 0, 0, 1);
  collared.coat(after, 0, 0.55, 0, 0, 1);
  assert.notDeepEqual(before, after, 'the body collar is coloured');
  assert.ok(after[0] > before[0] && after[1] > before[1]);
  plain.coat(before, 0, 0.3, 0, 0, 1);
  collared.coat(after, 0, 0.3, 0, 0, 1);
  assert.deepEqual(before, after, 'plumage outside the collar is unchanged');
});

test('every bird look flocks and a soaring bird weighs its wings from the shoulder out', () => {
  for (const look of Object.values(BIRD_LOOKS)) {
    const flock = createFlock({
      count: 4,
      color: 0x222222,
      size: 1,
      look,
      time: { value: 0 },
      lens: new PerspectiveCamera(),
      random: mulberry32(3),
    });
    flock.update(0, 50, 0, 40, 10, 1, 8);
    flock.update(0, 50, 0, 40, 10, 1.1, 8);
    assert.ok(finite([...flock.mesh.instanceMatrix.array]));
  }
  const bird = soaringBirdGeometry(),
    aW = bird.attributes.aW.array;
  assert.ok(Math.min(...aW) === 0 && Math.max(...aW) === 1);
});

test('a flock with showNear hides and skips updates beyond its range and resumes when approached', () => {
  const lens = new PerspectiveCamera();
  lens.position.set(0, 10, 0);
  const flock = createFlock({
    count: 4,
    color: 0x222222,
    size: 0.6,
    look: BIRD_LOOKS.gull,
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

test('plain, monochrome, coloured, and under-tinted flocks share one shader program', () => {
  const lens = new PerspectiveCamera();
  const time = { value: 0 };
  const flocks = [
    createFlock({ count: 3, color: 0x111111, size: 1, time, lens, random: mulberry32(1) }),
    createFlock({ count: 3, color: 0x111111, size: 1, look: BIRD_LOOKS.crow, time, lens, random: mulberry32(2) }),
    createFlock({ count: 3, color: 0xffffff, size: 1, look: BIRD_LOOKS.gull, time, lens, random: mulberry32(3) }),
    createFlock({ count: 3, color: 0xffffff, size: 1, look: BIRD_LOOKS.vulture, time, lens, random: mulberry32(4) }),
  ];
  const keys = flocks.map(f => f.mesh.material.customProgramCacheKey());
  assert.deepEqual(keys, ['flock', 'flock', 'flock', 'flock']);
  for (const f of flocks) {
    assert.equal(f.mesh.material.vertexColors, true);
    assert.ok(f.mesh.geometry.attributes.color);
    assert.ok(f.mesh.geometry.attributes.aUnder);
    assert.ok(f.mesh.geometry.attributes.aFlap);
  }
});
