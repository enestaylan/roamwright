import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Object3D } from 'three';
import { createDoorwayLights } from '../rendering/towns/doorway-lights.js';

const WARMED = 'doorway lights, warmed';

function town(places, options = {}) {
  const built = new Set(['world']),
    entered = [],
    root = new Group(),
    space = { id: 'world', ground: () => 2 },
    spaces = { world: space, isle: { id: 'isle', origin: { x: 100, z: 0 }, ground: () => 0, group: new Group() } },
    page = { frame: 0, elapsed: 0, mode: 'play', panel: null, fly: false },
    player = { x: 50, y: 3.7, z: 0 },
    here = { space };
  const lights = createDoorwayLights({
    places,
    spaces,
    isBuilt: id => built.has(id),
    getSpace: () => here.space,
    root,
    outlines: new Map([['inn', [0, 6, 0, 4, 6, 0]]]),
    shines: new Map(),
    raisePillar: () => new Object3D(),
    camera: { position: player },
    canvas: { width: 200, height: 100, clientWidth: 100 },
    page,
    player,
    collide: () => false,
    onEnter: (id, how) => entered.push([id, how]),
    ...options,
  });
  const walk = (x, z = 0) => {
    Object.assign(player, { x, z });
    lights.update();
  };
  const lit = (group = root) => group.children.filter(o => o.name !== WARMED);
  return { ...lights, built, entered, root, lit, spaces, page, player, here, walk };
}

test('a doorway takes in whoever walks up to it, and nobody straight back', () => {
  const t = town([{ id: 'inn', enter: 'cellar', x: 0, z: 0, inside: 'stairs', out: [3, 0] }]);
  t.walk(50);
  t.walk(1);
  assert.deepEqual(t.entered, [['cellar', { at: 'stairs', out: { x: 3, y: 3.7, z: 0, yaw: -Math.PI / 2 } }]]);
  t.walk(1);
  t.walk(20);
  t.disarm();
  t.walk(1);
  assert.equal(t.entered.length, 1);
});

test('a closed doorway is dark and takes nobody in, as is any while a scene plays', () => {
  let open = false;
  const t = town([{ id: 'inn', enter: 'cellar', x: 0, z: 0, when: 'unlocked' }], { conditions: { unlocked: () => open } });
  t.walk(50);
  t.walk(1);
  assert.deepEqual([t.entered.length, t.lit().map(o => o.visible)], [0, [false, false]]);
  open = true;
  t.walk(50);
  assert.deepEqual(
    t.lit().map(o => o.visible),
    [true, true],
  );
  t.page.mode = 'scene';
  t.walk(1);
  assert.deepEqual([t.entered.length, t.lit().map(o => o.visible)], [0, [false, false]]);
});

test('the outline dims as the visitor comes close, and one building has one pillar', () => {
  const t = town([
    { id: 'inn', enter: 'cellar', x: 0, z: 0 },
    { id: 'hatch', enter: 'cellar', x: 3, z: 0 },
  ]);
  t.walk(200);
  const line = t.lit().find(o => o.material);
  assert.equal(t.lit().length, 2);
  assert.ok(Math.abs(line.material.uniforms.opacity.value - 0.85) < 1e-9);
  t.walk(10);
  assert.ok(Math.abs(line.material.uniforms.opacity.value - 0.255) < 1e-9);
});

test('the lights of a space let go are raised again with it', () => {
  const t = town([{ id: 'inn', enter: 'cellar', space: 'isle', off: [5, 0] }]),
    { isle } = t.spaces;
  t.build();
  assert.equal(t.lit(isle.group).length, 0);
  t.built.add('isle');
  t.build();
  assert.deepEqual(t.lit(isle.group)[0].position.toArray(), [105, 0, 0]);
  t.release('isle');
  isle.group = new Group();
  t.build();
  assert.equal(t.lit(isle.group).length, 2);
});

test('a space with a doorway draws both its lights before an outline is set down, and keeps their programs', () => {
  const outlines = new Map(),
    shines = new Map(),
    t = town([{ id: 'inn', enter: 'cellar', space: 'isle', off: [5, 0] }], { outlines, shines }),
    { isle } = t.spaces;
  const samples = () => isle.group.children.filter(o => o.name === WARMED);
  t.page.mode = 'title';
  t.build();
  assert.equal(samples().length + t.root.children.length, 0); // no doorway stands in what is built
  t.built.add('isle');
  t.build();
  t.build();
  assert.equal(samples().length, 1);
  const [lines, sheet] = samples()[0].children;
  assert.ok(lines.visible && sheet.visible);
  assert.equal(lines.material.uniforms.width.value, 0);
  assert.ok(sheet.geometry.attributes.position.array.every(v => v === 0));

  // the lights an outline brings later are of the same make: nothing is left to build in the visitor's sight
  outlines.set('inn', [0, 0, 0, 4, 0, 0, 0, 6, 0, 4, 6, 0]);
  shines.set('inn', [0, 6, 0, 4, 6, 0]);
  t.build();
  const makeOf = ({ geometry, material }) => [
    material.vertexShader,
    material.fragmentShader,
    material.side,
    material.blending,
    material.fog,
    material.toneMapped,
    material.defines,
    Object.keys(geometry.attributes),
  ];
  const lit = t.lit(isle.group).filter(o => o.material);
  assert.deepEqual(lit.map(makeOf), [makeOf(lines), makeOf(sheet)]);

  t.release('isle');
  isle.group = new Group();
  t.build();
  assert.equal(samples().length, 1); // a space built afresh has them again
});

const box = (half, top) =>
  [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].flatMap(([x, z]) => [x, 2, z, x, top, z]);

test('a building takes in whoever walks into its walls, with the same arrival and way out as its door', () => {
  const t = town(
    [
      { id: 'inn', enter: 'cellar', x: 0, z: 0, door: [0, 9], inside: 'stairs', out: [0, 12] },
      { id: 'annexe', enter: 'loft', x: 0, z: 0, door: [0, -9] },
    ],
    { outlines: new Map([['inn', box(5, 6)]]), bodies: { inn: { hx: 5, hz: 5, high: 6 }, annexe: 'inn' } },
  );
  const push = (x, frames) => {
    for (let i = 0; i < frames; i++) {
      t.page.elapsed += 1 / 60;
      Object.assign(t.player, { vx: -4, vy: 0, vz: 0 });
      t.walk(x, 0.1);
    }
  };
  push(20, 2);
  assert.equal(t.buildingWithin(15), null);
  assert.equal(t.buildingWithin(25).id, 'inn');
  for (let x = 20; x > 6; x -= 4 / 60) push(x, 1);
  push(6, 10);
  assert.deepEqual(t.entered, []);
  push(6, 20);
  assert.deepEqual(t.entered, [['cellar', { at: 'stairs', out: { x: 0, y: 3.7, z: 12, yaw: Math.atan2(0, -3) } }]]);
  t.page.mode = 'scene';
  push(6, 60);
  t.page.mode = 'play';
  push(6, 60);
  assert.equal(t.entered.length, 1);
});
