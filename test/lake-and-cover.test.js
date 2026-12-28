// Boats that lie at a pier and come home to it, roots that seize a burnt body, trees fitted to the view, and an arrival told as a list.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { burntRemains, graspingRoots } from '../geometry/props/grasping-roots.js';
import { along, course } from '../math/plane/ways.js';
import { berthAt, wayHomeTo, wayOutOf } from '../motion/ships/pier-berths.js';
import { coverViewOf, createCoverFit } from '../rendering/batches/cover-fit.js';
import { kindsOfForms } from '../rendering/plants/plant-shade-trees.js';
import { inTurn } from '../runtime/loading/in-turn.js';

test('a boat lies bow out beside her pier, leaves it and comes home to it', () => {
  const pier = { ex: 0, ez: 0, dir: 0 }, // it runs out to the west
    berth = berthAt(pier, { inward: 7, off: 4.4 }),
    other = berthAt(pier, { inward: 7, off: -4.4 });
  assert.ok(Math.abs(berth.x - 7) < 1e-9 && Math.abs(berth.z + other.z) < 1e-9 && Math.abs(berth.z) === 4.4);
  const round = course([[-80, 0], [-120, 30], [-90, 60]]), // prettier-ignore
    out = wayOutOf(berth, round, 10, 1),
    home = wayHomeTo(berth, -90, 20, 1, 0),
    first = along(out, 0, {}),
    joined = along(out, out.length, {}),
    joins = along(round, 10, {}),
    last = along(home, home.length, {});
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.6;
  assert.ok(near(first, berth) && near(joined, joins) && near(last, berth));
});

test('roots weave out to what they seize, and a burnt body lies in their grasp', () => {
  const wood = new GB(),
    char = new GB(),
    flame = new GB();
  const joints = graspingRoots({ wood }, { reach: 12, count: 5 });
  burntRemains({ cloth: char, flame }, {});
  for (const builder of [wood, char, flame]) assert.ok(builder.parts(false).position.length > 0);
  assert.ok(joints.grasp);
});

test('trees are fitted when the view turns, and held through a shot', async () => {
  const fitted = [],
    camera = new PerspectiveCamera(68),
    model = { geometry: {} },
    cells = [{ impostor: model }, { impostor: model }, { impostor: 2 }, {}],
    shot = { inShot: false, isCut: false },
    lod = { batch: () => ['far'], update: (...told) => fitted.push(told.at(-1).holdHandover), flushImpostors() {} },
    cover = createCoverFit({
      lod,
      cells,
      camera,
      reach: () => ({ mid: 1, high: 1, density: 1, scale: 1 }),
      shot: () => shot,
      atlas: async models => ({ models }),
    });
  cover.fit();
  assert.deepEqual(fitted, [], 'nothing is fitted before the far copies stand');
  assert.deepEqual(await cover.batch({}), ['far']);
  assert.deepEqual(cells.map(cell => cell.impostor), [0, 0, 2, undefined]); // prettier-ignore
  cover.fit();
  cover.fitOnTurn();
  camera.rotation.y = 0.2;
  camera.updateMatrixWorld();
  shot.inShot = true;
  cover.fitOnTurn();
  cover.refit();
  assert.deepEqual(fitted, [false, true, false]);
});

test('kinds of tree take their models by form, and an arrival runs in its order', async () => {
  const [kind] = kindsOfForms([{ form: 1, upTo: 2, scale: 3 }], { near: [[], ['n']], far: [[], ['f']], impostor: [[], ['i']] });
  assert.deepEqual(kind, { upTo: 2, scale: 3, models: [{ near: 'n', far: 'f', impostor: 'i' }] });
  const done = [];
  await inTurn([
    async () => void done.push(1),
    () => void done.push(2),
    () => Promise.resolve().then(() => done.push(3)),
    () => void done.push(4),
  ])();
  assert.deepEqual(done, [1, 2, 3, 4]);
});

test('a page tells the cover of its shadows and its shots, the watch asked before it is read', () => {
  let range = 80,
    preparing = false;
  const cuts = {
      inScene: false,
      poll() {
        this.inScene = true;
        return false;
      },
    },
    view = coverViewOf({ camera: {}, reach: () => ({ mid: 400 }), shadows: () => range, cuts, isPreparing: () => preparing });
  assert.deepEqual(view.reach(), { shadowRange: 100, mid: 400 });
  range = 0;
  assert.equal(view.reach().shadowRange, 0, 'no shadows, none further off');
  assert.deepEqual(view.shot(), { isCut: false, inShot: true });
  preparing = true;
  assert.ok(view.shot().isCut, 'a scene being prepared is a cut');
});
