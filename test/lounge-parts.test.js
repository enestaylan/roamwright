/** Woven chairs, slats, beds of pebbles and lifts: that each is as large as it is told, and that a few words make another thing of it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { deckTiles } from '../geometry/props/deck-tiles.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { GB } from '../geometry/builder/builder.js';
import { liftButtons, liftFront } from '../geometry/props/lift-parts.js';
import { pebbleBed } from '../geometry/props/pebble-bed.js';
import { slatPanel } from '../geometry/props/slat-parts.js';
import { wovenChair } from '../geometry/props/woven-seat.js';

// What a part comes to: how many corners are drawn, how far it reaches each way, and its joints.
function built(part, told) {
  const into = new GB(),
    joints = part(into, told),
    { position, index } = into.parts(false),
    reach = [0, 1, 2].map(axis => {
      const all = Array.from(position).filter((_, i) => i % 3 === axis);
      return [Math.min(...all), Math.max(...all)];
    });
  assert.ok(reach.flat().every(Number.isFinite), 'every corner is a place');
  return {
    joints,
    faces: (index ?? position).length / (index ? 3 : 9),
    wide: reach[0][1] - reach[0][0],
    high: reach[1][1],
    low: reach[1][0],
  };
}

// each part, three forms of it by words alone, and how wide and how high each should be
const FORMS = [
  [wovenChair, [{}, 0.64, 0.84], [{ wide: 1.7, back: 0.5, arms: 1, skirt: 0, cushion: 0xeeeeee }, 1.7, 0.94], [{ wide: 0.4, deep: 0.38, high: 0.3, back: 0.2 }, 0.42, 0.52]], // prettier-ignore
  [slatPanel, [{}, 3, 2.6], [{ wide: 8, high: 1.8, broad: 0.12, gap: 0.02, lying: true, board: false }, 8, 1.8], [{ wide: 0.6, high: 2, broad: 0.02, gap: 0.02 }, 0.6, 2]], // prettier-ignore
  [deckTiles, [{}, 3, 0.025], [{ wide: 4, deep: 2, high: 0.12, woven: false, slats: 3, wood: 0xa98a63, frame: 0 }, 4, 0.12], [{ wide: 6, deep: 4, open: [[1, 0, 1, 1]] }, 6, 0.025]], // prettier-ignore
  [pebbleBed, [{}, 2, 0.08], [{ wide: 9, deep: 0.5, stone: 0.05, kerb: 0 }, 9, 0.05], [{ wide: 3, deep: 3, heap: 1.2, kerb: 0, stone: 0.2, colors: [0x1c1c1e] }, 3, 1.25]], // prettier-ignore
  [liftFront, [{}, 1.08, 2.19], [{ wide: 2.2, high: 2.4, leaves: 4, frame: 0.14 }, 2.48, 2.54], [{ wide: 0.85, high: 2.05, fill: 'lattice', aside: true, leaves: 1 }, 1.03, 2.14]], // prettier-ignore
  [liftButtons, [{}, 0.09, 0.11], [{ ways: 12, across: 2 }, 0.15, 0.42], [{ ways: 3, round: 0.05, step: 0.09, lit: [1] }, 0.11, 0.32]], // prettier-ignore
];

for (const [part, ...forms] of FORMS)
  test(`${part.partName ?? part.name}: three forms by words alone, each as large as told and lighter from afar`, () => {
    for (const [told, wide, high] of forms) {
      const [near, , far] = [0, 1, 2].map(detail => built(part, { ...told, detail }));
      assert.ok(Math.abs(near.wide - wide) < 0.05, `${near.wide} wide, not ${wide}`);
      assert.ok(Math.abs(near.high - high) < 0.05, `${near.high} high, not ${high}`);
      assert.ok(near.low > -0.05, 'it stands on its foot');
      assert.ok(far.faces <= near.faces, `${far.faces} faces from afar, ${near.faces} close by`);
    }
  });

test('staggered bars leave gaps down each row, keep their cuts at middle distance and stay inside the board', () => {
  for (const lying of [true, false]) {
    const wide = lying ? 12 : 1.2,
      high = lying ? 1.2 : 12,
      panel = (detail, more = {}) => {
        const into = new GB();
        slatPanel(into, { wide, high, lying, detail, broad: 0.2, gap: 0.12, metal: 0x585d65, run: 2.5, pause: 1, ...more });
        return into.build();
      },
      positions = mesh => mesh.getAttribute('position').array,
      profile = geometry => {
        const mesh = new Mesh(geometry);
        return Array.from({ length: 48 }, (_, i) => {
          const v = (i + 0.5) / 4,
            eye = lying ? new Vector3(v - wide / 2, 0.1, 1) : new Vector3(0.1 - wide / 2, v, 1);
          return new Raycaster(eye, new Vector3(0, 0, -1)).intersectObject(mesh)[0].point.z > 0.02;
        });
      },
      first = profile(panel(0));
    assert.ok(first.includes(true) && first.includes(false));
    assert.deepEqual(profile(panel(1)), first);
    assert.notDeepEqual(profile(panel(0, { seed: 2 })), first);
    for (const detail of [0, 1, 2]) {
      const geometry = panel(detail);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      assert.ok(min.x >= -wide / 2 - 1e-6 && max.x <= wide / 2 + 1e-6 && min.y >= -1e-6 && max.y <= high + 1e-6);
      assert.deepEqual(positions(geometry), positions(panel(detail)));
      assert.deepEqual(positions(panel(detail, { run: 0 })), positions(panel(detail, { pause: 0 })));
      assert.deepEqual(positions(panel(detail, { board: false })), positions(panel(detail, { board: false, run: 0 })));
    }
  }
});

test('the weave turns at each tile and the tree pit stays open, even from afar', () => {
  for (const detail of [0, 1, 2]) {
    const into = new GB(),
      { top, open } = deckTiles(into, {
        wide: 3.4,
        deep: 2.4,
        side: 1,
        frame: 0.2,
        gap: 0.02,
        slats: 2,
        open: [[1, 0.1, 0.48, 0.64]],
        detail,
      }),
      mesh = new Mesh(into.build()),
      height = (x, z) => new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
    assert.deepEqual(open[0].at.elements.slice(12, 15), [1, 0, 0.1]);
    assert.equal(height(1, 0.1), undefined);
    assert.equal(height(0.77, -0.21), undefined);
    assert.ok(Math.abs(height(0.7, 0.1) - top.at.elements[13]) < 1e-6, 'stone flush with wood');
    if (detail < 2) {
      assert.ok(height(-1.2, -0.5) < height(-1, -0.7));
      assert.ok(height(0, -0.7) < height(-0.2, -0.5));
    }
  }
  assert.throws(
    () =>
      deckTiles(new GB(), {
        open: [
          [0, 0, 1, 1],
          [0.9, 0, 0.2, 0.2],
        ],
      }),
    /overlap/,
  );
});

test('one can cross the decking and pass beneath the boughs, but the trunk bars the way', () => {
  const room = startRoom('court', { x: 0, z: 0 }),
    { deck } = furnish(room, 'deckTiles', { wide: 7, deep: 5, open: [[1, 0, 1.2, 1.2]] }),
    { trunk, limbs } = furnish(room, 'courtTree', { x: 1, high: 5, limbs: { forks: 4 } });
  assert.equal(room.solid.length, 1);
  assert.equal(room.solid[0].x, deck.open[0].at.elements[12]);
  assert.equal(room.solid[0].hx, trunk.body.wide / 2);
  assert.ok(room.solid[0].hx < 0.1);
  assert.equal(limbs.length, 22);
  assert.ok(limbs.every(limb => limb.tips.length === 5));
});
