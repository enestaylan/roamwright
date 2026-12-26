import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, createFigureBuilder } from '../index.js';
import { chestStrap, pendant, slungAtChest } from '../geometry/people/chest-gear.js';
import { eyeEmbers } from '../geometry/people/eye-embers.js';
import { cheekTrim, helmWings, raisedVisor } from '../geometry/people/helm-crests.js';
import { lamedHelm } from '../geometry/people/lamed-helm.js';
import { createRareGear } from '../geometry/people/rare-gear.js';
import { barkTint, coilShare, dyeHands, frontShare, mixSkin, tintSkin } from '../geometry/people/skin-paint.js';
import { isSkinPattern } from '../geometry/people/skin-pattern-tags.js';
import { tornBanner } from '../geometry/people/torn-banner.js';
import { bandRound } from '../geometry/people/worn-bands.js';

const LOOK = { garb: 'leather', skin: 0xb98f6e, c1: 0x445566, c2: 0x332211, item: 'spear' },
  points = body => body.parts.position.length / 3,
  wearing = (worn, look = LOOK, lod = 0) => createFigureBuilder({ worn }).buildBody(look, 7, lod);

test('each thing is built onto the figure being made, takes other numbers, and is refused nothing', () => {
  const plain = points(wearing(null));
  for (const [name, wear, other] of [
    ['a strap', fig => chestStrap(fig), fig => chestStrap(fig, { side: -1, rows: 3 })],
    ['a knife slung', fig => slungAtChest(fig, 'knife'), fig => slungAtChest(fig, 'knife', { sheathed: false })],
    [
      'a pendant',
      fig => pendant(fig),
      fig =>
        pendant(fig, {
          rings: [
            [0, 0.01, 0.01],
            [0.02, 0.01, 0.01],
          ],
        }),
    ],
    [
      'a visor',
      fig => raisedVisor(fig),
      fig =>
        raisedVisor(fig, {
          rings: [
            [0, 0.02, 0.02],
            [0.05, 0.01, 0.01],
          ],
        }),
    ],
    ['a rim', fig => cheekTrim(fig, 1), null],
    [
      'wings',
      fig => helmWings(fig),
      fig =>
        helmWings(fig, { joints: { root: [0.08, 0.04, 0], elbow: [0.15, 0.13, 0], tips: [[0.3, 0.2, -0.1]], back: [0.08, 0, -0.04] } }),
    ],
    ['a helm', fig => lamedHelm(fig), fig => lamedHelm(fig, { lames: { many: 2 } })],
    ['embers', fig => eyeEmbers(fig), null],
    ['a banner', fig => tornBanner(fig), fig => tornBanner(fig, { bands: [0x224466] })],
  ]) {
    const made = points(wearing(wear)) - plain;
    assert.ok(made > 0, name);
    assert.ok(points(wearing(wear, LOOK, 1)) > points(wearing(null, LOOK, 1)), `${name}, far off`);
    if (other) assert.notEqual(points(wearing(other)) - plain, made, `${name}, told otherwise`);
  }
});

test('paint lies on bare skin alone, where its pattern says', () => {
  const { parts } = wearing(null, { ...LOOK, bare: 1, garb: 'tunic' }),
    { color, aTag, position, skinIndex } = parts,
    fresh = () => ({ position, skinIndex, color: color.slice(), aTag: aTag.slice() }),
    changed = after => aTag.reduce((n, _, v) => n + ([0, 1, 2].some(c => after.color[v * 3 + c] !== color[v * 3 + c]) ? 1 : 0), 0);
  const front = fresh();
  mixSkin(front, 0xffffff, frontShare());
  assert.ok(changed(front) > 0);
  aTag.forEach((tag, v) => {
    if (tag === 1 && position[v * 3 + 2] > -0.02) return;
    assert.equal(front.color[v * 3], color[v * 3], 'cloth and the back keep their colour');
  });
  const coils = fresh(),
    bark = fresh();
  mixSkin(coils, 0x263e69, coilShare());
  tintSkin(bark, barkTint());
  assert.ok(changed(coils) > 0 && changed(bark) > changed(coils));
  const hands = fresh();
  dyeHands(hands, { colour: 0x77987b, patterned: true });
  assert.ok(changed(hands) > 0 && hands.aTag.some(isSkinPattern));
});

test('a band lies round the outermost of what it goes round, and bends with it', () => {
  const limb = (radius, bone) =>
      Array.from({ length: 2000 }, (_, i) => {
        const a = i * 0.7,
          down = 0.4 + (i / 2000) * 0.2;
        return { at: [0.2 + radius * Math.cos(a), 1.5 - down, radius * Math.sin(a)], bones: [bone, 1], down };
      }),
    into = new GeometryBuilder();
  into.sk = []; // as a body has it: it keeps the bones
  assert.ok(bandRound(into, [...limb(0.03, 3), ...limb(0.04, 5)], { down: 0.5, wide: 0.02, thick: 0.004, colour: 0xc8c4b8 }));
  const { position, skinIndex } = into.parts(true);
  for (let i = 0; i < position.length; i += 3) {
    const out = Math.hypot(position[i] - 0.2, position[i + 2]);
    assert.ok(out > 0.038 && out < 0.046, `${out}`);
    assert.ok(Math.abs(position[i + 1] - 1) < 0.013);
    assert.equal(skinIndex[(i / 3) * 4], 5);
  }
  assert.equal(bandRound(into, limb(0.03, 3), { down: 0.9, wide: 0.02, colour: 0 }), false);
});

test('a person with a face of their own has the bands and rings of their look too', () => {
  const { buildBody } = createFigureBuilder(),
    look = { person: {}, garb: 'tunic', skin: 0xb98f6e },
    silver = { color: 0xcecabd, of: 'plate' },
    more = said => points(buildBody({ ...look, ...said }, 3, 0)) - points(buildBody(look, 3, 0));
  assert.equal(more({ armBands: { left: { heights: [-0.6, -0.636], width: 0.01, colour: silver } } }), 160);
  assert.equal(more({ fingerRings: { left: { 1: silver }, right: { 0: silver, 3: silver } } }), 168);
});

test('a band lies on the sleeve as it is drawn and faces out', () => {
  const { buildBody } = createFigureBuilder(),
    band = { heights: [-0.35, -0.5, -0.6], width: 0.01, colour: { color: 0xcecabd, of: 'plate' } };
  for (const garb of ['robe', 'leather', 'armor']) {
    const look = { person: {}, garb, skin: 0xb98f6e, fem: 1 },
      three = (values, i) => Array.from(values.slice(i * 3, i * 3 + 3)),
      all = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => three(position, i)),
      bare = all(buildBody(look, 3, 0).parts),
      drawn = new Set(bare.map(String)),
      { position, normal, index } = buildBody({ ...look, armBands: { left: band, right: band } }, 3, 0).parts,
      banded = all({ position }).map(at => !drawn.has(String(at))),
      arm = bare.filter(([x, y]) => Math.abs(x) > 0.08 && y < 1.3 && y > 0.6);
    let checked = 0;
    for (let t = 0; t < index.length; t += 3) {
      const corners = [0, 1, 2].map(k => index[t + k]);
      if (!corners.every(i => banded[i])) continue;
      const [a, b, c] = corners.map(i => three(position, i)),
        [u, v] = [b.map((value, k) => value - a[k]), c.map((value, k) => value - a[k])],
        facing = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        told = three(normal, corners[0]);
      assert.ok(facing.reduce((sum, value, k) => sum + value * told[k], 0) >= -1e-9, `${garb}: a side of a band faces in`);
      assert.ok(
        Math.min(...arm.map(p => Math.hypot(...p.map((value, k) => value - a[k])))) < 0.04,
        `${garb}: a band beside the arm, at ${a}`,
      );
      checked++;
    }
    assert.equal(checked, 720);
  }
});

test('rare gear is fetched with the first who wears it, once, and asked for again after a failure', async () => {
  let asked = 0;
  const built = [],
    gear = createRareGear({
      words: ['clan', 'crown'],
      load: async () => {
        if (!asked++) throw new Error('the line is down');
        gear.tell({
          worn: { crown: (fig, told) => built.push([fig.L.garb, told]) },
          finish: { clan: (parts, told) => built.push(told) },
          paints: { a: 1 },
        });
      },
    });
  assert.equal(gear.ahead({ garb: 'robe' }), null);
  assert.throws(() => gear.worn({ L: { crown: 1 } }), /"crown".*not fetched/);
  await assert.rejects(gear.ahead({ crown: 1 }));
  await gear.ahead({ crown: 1 });
  assert.equal(gear.ahead({ crown: 1 }), null);
  gear.worn({ L: { garb: 'robe', crown: 'gold' } });
  gear.finish({}, { clan: 'hawk' });
  gear.worn({ L: { garb: 'robe' } });
  assert.deepEqual(built, [['robe', 'gold'], 'hawk']);
  assert.deepEqual(gear.paints, { a: 1 });
});
