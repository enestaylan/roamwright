import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { barrelSkylight, edgeRail, piercedWall } from '../geometry/props/hall-parts.js';
import { drawnCabinet, serviceShelf } from '../geometry/props/lab-parts.js';
import { holedSlab, rodMount } from '../geometry/props/optics-parts.js';
import { roundStair, stepOfRoundStair } from '../geometry/props/round-stair.js';
import { curtainRail, paddedTop } from '../geometry/props/sickroom-parts.js';
import { floorsBoard } from '../geometry/props/telling-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const placeOf = ({ at }) => [...at.elements.slice(12, 15)],
  boundsOf = builder => {
    const { position } = builder.parts(false),
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < position.length; i++) {
      low[i % 3] = Math.min(low[i % 3], position[i]);
      high[i % 3] = Math.max(high[i % 3], position[i]);
    }
    return { low, high };
  };

test('a wall has its openings tier over tier, and all that is not opening is there', () => {
  const area = tiers => {
      const into = new GB();
      piercedWall(into, { wide: 6, high: 8, across: 2, detail: 0, tiers });
      const { position, normal, index } = into.parts(false),
        corners = index ?? Array.from({ length: position.length / 3 }, (_, i) => i);
      let sum = 0;
      for (let i = 0; i < corners.length; i += 3) {
        const [[ax, ay], [bx, by], [cx, cy]] = [0, 1, 2].map(k => position.slice(corners[i + k] * 3, corners[i + k] * 3 + 2));
        if (normal[corners[i] * 3 + 2] > 0.99) sum += ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
      }
      return sum;
    },
    round = [1.2, 4.8].map(foot => ({ foot, high: 2, wide: 1.6 }));
  assert.ok(Math.abs(area([]) - 48) < 1e-3);
  assert.ok(Math.abs(area(round) - (48 - 4 * (1.6 * 1.2 + (Math.PI * 0.8 ** 2) / 2))) < 0.06, `${area(round)} square metres`);
  const { openings } = piercedWall(new GB(), { wide: 6, high: 8, across: 2, tiers: round });
  assert.deepEqual(openings.map(placeOf), [[-1.5, 1.2, 0], [1.5, 1.2, 0], [-1.5, 4.8, 0], [1.5, 4.8, 0]]); // prettier-ignore
  assert.throws(() => piercedWall(new GB(), { tiers: [{ foot: 2, high: 3 }] }), /no room/);
  assert.throws(() => piercedWall(new GB(), { head: 'ogee' }), /no head "ogee"/);
});

test('a wall may end in a round top, and over a long depth it is a vault', () => {
  const vault = new GB();
  piercedWall(vault, { wide: 4, high: 5, thick: 3, detail: 0, tiers: [], top: 'round' });
  const { position, normal, index } = vault.parts(false),
    corners = index ?? Array.from({ length: position.length / 3 }, (_, i) => i),
    { low, high } = boundsOf(vault);
  assert.ok(
    [low[0] + 2, low[1], low[2] + 1.5, high[0] - 2, high[1] - 5, high[2] - 1.5].every(off => Math.abs(off) < 1e-5),
    `${low} to ${high}`,
  );
  let [face, volume] = [0, 0];
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [...position.slice(corners[i + k] * 3, corners[i + k] * 3 + 3)]),
      across = [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]];
    volume += (a[0] * across[0] + a[1] * across[1] + a[2] * across[2]) / 6;
    if (normal[corners[i] * 3 + 2] > 0.99) face += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  }
  const whole = 4 * 3 + (Math.PI * 2 ** 2) / 2; // a square foot and half a round over it
  assert.ok(Math.abs(face - whole) < 0.1, `${face} square metres`);
  assert.ok(Math.abs(volume - face * 3) < 0.02, `${volume} cubic metres, its foot at 0 left open`);
  assert.throws(() => piercedWall(new GB(), { top: 'ogee' }), /no top "ogee"/);
});

test('a skylight is as wide, long and high as it is told', () => {
  for (const pitched of [false, true]) {
    const into = new GB(),
      { ridge } = barrelSkylight(into, { wide: 4, long: 9, rise: 1.5, kerb: 0.2, pitched }),
      { low, high } = boundsOf(into);
    assert.ok(Math.abs(high[1] - 1.7) < 0.03 && Math.abs(high[2] - low[2] - 9.24) < 0.03 && low[1] > -0.001);
    assert.ok(Math.abs(placeOf(ridge)[1] - 1.7) < 1e-6);
  }
});

test('the edge of a gallery keeps its height round corners and up a stair', () => {
  const line = [[0, 0, 0], [3, 0, 0], [3, 1.5, 3]]; // prettier-ignore
  for (const make of ['solid', 'rails', 'bars', 'glass']) {
    const into = new GB(),
      { posts, rail } = edgeRail(into, { line, make, high: 1.1 }),
      { high } = boundsOf(into);
    assert.ok(Math.abs(high[1] - 2.6) < 0.02, `${make}: ${high[1]}`);
    assert.equal(rail.length, 2);
    assert.ok(posts.some(post => placeOf(post).every((value, i) => Math.abs(value - line[1][i]) < 1e-6)));
  }
  assert.throws(() => edgeRail(new GB(), { make: 'hedge' }), /no make "hedge"/);
});

test('whoever climbs a round stair goes up step by step to the floor above, whichever way it winds', () => {
  for (const turn of [5, -5]) {
    const told = { high: 3.3, well: 0.5, wide: 1.2, turn, steps: 20 },
      { foot, top } = roundStair(new GB(), told),
      heights = Array.from({ length: 200 }, (_, i) => {
        const at = ((i + 0.5) / 200) * turn;
        return stepOfRoundStair(told, Math.sin(at) * 1.1, Math.cos(at) * 1.1);
      });
    assert.ok(Math.abs(heights[0] - 0.165) < 1e-9 && Math.abs(heights.at(-1) - 3.3) < 1e-9);
    assert.ok(heights.every((height, i) => !i || (height - heights[i - 1] < 0.166 && height >= heights[i - 1])));
    assert.ok(Math.abs(placeOf(foot)[1]) < 1e-9 && Math.abs(placeOf(top)[1] - 3.3) < 1e-9);
    assert.equal(stepOfRoundStair(told, 0, 0.2), null);
    assert.equal(stepOfRoundStair(told, Math.sin(turn * 1.1) * 1.1, Math.cos(turn * 1.1) * 1.1), null);
    // one looks up the stair at its foot
    const [ahead, , side] = foot.at.elements.slice(8, 11);
    assert.ok(Math.sign(ahead) === Math.sign(turn) && Math.abs(side) < 1e-9);
  }
});

test('the pane of a cabinet leaves as much open as it is told, and its floor has room under it', () => {
  const paneAt = open => placeOf(drawnCabinet(new GB(), { open }).pane)[1];
  assert.ok(paneAt(0) < 0.05 && paneAt(1) > 0.9 && paneAt(0.5) > paneAt(0.2));
  const { floor, flame } = drawnCabinet(new GB(), {});
  assert.ok(floor.wide > 1.2 && floor.high > 0.8 && flame);
  assert.equal(drawnCabinet(new GB(), { lit: false }).flame, undefined);
});

test('a shelf over a bench is as long as the bench and says where its tiers are', () => {
  const { tiers } = serviceShelf(new GB(), { fits: { wide: 3 }, tiers: 3, high: 1 });
  assert.equal(tiers.length, 3);
  assert.ok(Math.abs(tiers[0].wide - 2.94) < 1e-9 && Math.abs(placeOf(tiers[2])[1] - 1) < 1e-9);
});

test('a slab has no more holes drawn than the eye can use, and a mount refuses what it cannot hold', () => {
  const into = new GB();
  holedSlab(into, { wide: 4, deep: 2, pitch: 0.025 });
  assert.ok(into.drawn / 3 < 4000);
  assert.throws(() => rodMount(new GB(), { holds: 'candle' }), /holds no "candle"/);
});

test('a couch keeps its length as its head is raised, and a curtain has a rail for each side', () => {
  const flat = boundsOf(made({ raised: 0 })),
    up = boundsOf(made({ raised: 1 }));
  assert.ok(up.high[1] > flat.high[1] + 0.4 && up.low[1] > -0.03);
  assert.ok(Math.abs(up.high[2] - flat.high[2]) < 1e-6);
  const { spans } = curtainRail(new GB(), { runs: [[0, 0], [0, 2], [1.5, 2]] }); // prettier-ignore
  assert.deepEqual(
    spans.map(({ wide }) => wide.toFixed(2)),
    ['1.87', '1.37'],
  );

  function made(told) {
    const into = new GB();
    paddedTop(into, { wide: 0.7, deep: 1.9, ...told });
    return into;
  }
});

test('what is built both ways of a bench stands within its depth, and castors carry a frame at the same height', () => {
  const height = told => {
    const into = new GB();
    buildThing(into, 'trolley', told);
    return boundsOf(into).high[1];
  };
  assert.ok(Math.abs(height({}) - height({ frame: { castors: false } })) < 1e-6);
  const into = new GB();
  buildThing(into, 'labIsland', { wide: 2, deep: 1.4 });
  const { low, high } = boundsOf(into);
  assert.ok(high[2] - low[2] < 1.47 && Math.abs(high[2] + low[2]) < 0.01);
});

test("a board of a house's floors grows by its rows, and is a bare plate from afar", () => {
  const board = (floors, detail = 0) => {
      const into = new GB(),
        { top } = floorsBoard(into, { title: 'HALL', wide: 1.2, each: 0.08, detail, floors });
      return { tall: placeOf(top)[1], ...boundsOf(into), faces: into.parts(false).position.length };
    },
    one = [{ name: 'Ground floor', rooms: ['DESK'] }],
    two = [{ name: 'First floor', tag: 'East', rooms: ['REGISTRY', 'ARCHIVE'] }, ...one],
    [low, high, far] = [board(one), board(two), board(two, 2)];
  assert.ok(Math.abs(high.tall - low.tall - 3 * 0.08) < 1e-9);
  assert.ok(high.low[0] >= -0.6001 && high.high[0] <= 0.6001 && high.low[1] >= -1e-6 && high.high[1] <= high.tall + 1e-6);
  assert.ok(far.faces < high.faces / 10);
});

test('a pierced wall stops a walker at each pier and above the door, but leaves the way through', () => {
  const doorway = { foot: 0, high: 2.3, wide: 2, head: 'flat' };
  const solids = (more, detail = 0) => {
    const room = startRoom('arcade', { x: 0, z: 0 }, { detail });
    furnish(room, 'piercedWall', { x: 2, z: 10, yaw: Math.PI / 2, wide: 6, thick: 0.24, high: 3, across: 2, tiers: [doorway], ...more });
    return room.solid;
  };
  const boxes = solids({});
  assert.equal(boxes.length, 5);
  for (const box of boxes) {
    assert.ok(Math.abs(box.x - 2) < 1e-6 && Math.abs(box.rot - Math.PI / 2) < 1e-6);
    assert.equal(box.hz, 0.12);
    assert.equal(box.top, 3);
  }
  assert.deepEqual(
    boxes.filter(box => !box.foot).map(box => [box.z, box.hx]),
    [
      [12.75, 0.25],
      [10, 0.5],
      [7.25, 0.25],
    ],
  );
  assert.deepEqual(
    boxes.filter(box => box.foot).map(box => [box.z, box.hx, box.foot]),
    [
      [11.5, 1, 2.3],
      [8.5, 1, 2.3],
    ],
  );
  const arch = { tiers: [{ ...doorway, head: 'round' }] },
    rounded = solids(arch);
  assert.deepEqual(rounded, solids(arch, 2));
  assert.ok(rounded.some(box => box.foot > 2.1 && box.foot < doorway.high));
  for (const sealed of [{ bars: [2, 3] }, { tiers: [] }, { tiers: [{ ...doorway, foot: 0.5 }] }]) {
    const wall = solids(sealed);
    assert.equal(wall.length, 1);
    assert.equal(wall[0].hx, 3);
    assert.ok(!wall[0].foot);
  }
});
