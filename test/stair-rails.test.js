// Stairs and what holds one on them: a stair reaches the walls that stand near beside it, its rails run on in one piece round every turn, and no edge over a drop is without a
// wall or a rail; and from every room a look ends within the house, where its plan narrows and where its walls end.
import assert from 'node:assert/strict';
import test from 'node:test';

import { CityFaces } from '../geometry/builder/city-surface.js';
import { layBoard, layTube, roundLine } from '../geometry/builder/city-tube.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { dressRoom } from '../geometry/premises/room-dressing.js';
import { buildRail, joinRails } from '../geometry/premises/level-faces.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { buildStairRail } from '../geometry/premises/stair-rail-faces.js';
import { railsOfStairs } from '../geometry/premises/stair-rails.js';
import { fallsIn } from './falls-in.js';
import { looksOut } from './looks-out.js';

const close = (a, b, far = 0.02) => Math.abs(a - b) < far;

// Three storeys, a stair house of `wide` by `deep` metres open to a hall, and in it a stair of 3.4 by 5 metres.
function house({ wide = 4.2, deep = 5.6, stair = {}, ...more } = {}) {
  const storey = i => ({
    height: 3.5,
    rooms: { cut: 'z', at: [6], parts: [{ name: 'hall', doors: i ? [] : [{ at: [4, 0], wide: 1.8 }] }, { cut: 'x', at: [wide], parts: [{ name: 'stairs', sides: { hall: 'open' } }, { name: 'room', doors: ['hall'] }] }] }, // prettier-ignore
    stairs: i < 2 ? [{ area: [0.7, 6, 4.1, 11], up: '+z', turns: 1, wide: 1.6, ...stair }] : [],
  });
  return readBuilding({ name: 'House', outline: [[0, 0], [0, 6 + deep], [12, 6 + deep], [12, 0]], storeys: [0, 1, 2].map(storey), ...more }); // prettier-ignore
}

test('a stair reaches the walls near beside and behind it, and the hole over it with it', () => {
  const [stair] = house().stairs,
    [xs, zs] = [0, 1].map(axis => stair.landing.points.map(point => point[axis]));
  // the walls' faces: 0.35 m in from the front, half of 0.15 m from the wall between
  assert.ok(close(Math.min(...xs), 0.35) && close(Math.max(...xs), 4.125), `${xs}`);
  assert.ok(close(Math.max(...zs), 11.25), `${zs}`);
  assert.ok(close(Math.max(...stair.hole.map(([x]) => x)), 4.125));
  // its flights go on to the walls, and are as long as told
  const [first, second] = stair.flights;
  assert.ok(close(first.width + second.width + 0.2, 4.125 - 0.35), `${first.width} ${second.width}`);
  assert.ok(close(Math.hypot(first.to[0] - first.from[0], first.to[1] - first.from[1]), 3.4));
});

test('a stair with a door beside it, or far from any wall, stays as it is told', () => {
  const far = house({ wide: 8, deep: 9 }).stairs[0];
  assert.ok(close(Math.max(...far.landing.points.map(([x]) => x)), 4.1));
  assert.ok(close(Math.max(...far.landing.points.map(([, z]) => z)), 11));
});

for (const [name, told] of Object.entries({
  'between walls': {},
  'that stands free': { wide: 8, deep: 9 },
  'without a turn': { stair: { turns: 0, area: [0.7, 6, 2.9, 12], wide: 2.2 }, deep: 9 },
}))
  // prettier-ignore
  test(`a stair ${name}: nobody can fall from it, nor from the floor round the hole over it`, () => {
    const building = house(told),
      { places, falls } = fallsIn(building);
    assert.deepEqual(falls, []);
    assert.ok(places > 2000, `${places}`);
    for (const { high, body } of railsOfStairs(building)) {
      assert.ok(high >= 0.9 && high <= 1.1, `a hand ${high} m high`);
      // one piece without a kink: from one point of it to the next it turns by less than a quarter of a right angle
      for (let i = 1; i + 1 < body.length; i++) {
        const [a, b] = [body.slice(i - 1, i + 1), body.slice(i, i + 2)].map(([from, to]) => {
            const way = to.map((value, axis) => value - from[axis]),
              long = Math.hypot(...way);
            return way.map(value => value / long);
          }),
          turned = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
        assert.ok(turned < 0.4, `it turns by ${turned.toFixed(2)} at ${body[i].map(value => value.toFixed(2))}`);
      }
    }
  });

test('without its rail one falls from the same stair', () => {
  assert.ok(fallsIn(house({ wide: 8, deep: 9, stair: { rail: null } })).falls.length > 3);
});

test('the rail between two flights is one piece, and goes on into that of the storey above', () => {
  const building = house({ wide: 8, deep: 9 }),
    ends = railsOfStairs(building).flatMap(({ body }) => [body[0], body.at(-1)]),
    inner = railsOfStairs(building).filter(
      ({ body }) => close(body[0][1], 1.16, 0.05) && [body[0], body.at(-1)].every(([x]) => close(x, 2.4, 0.3)),
    );
  assert.equal(inner.length, 1);
  // its end is where another begins
  assert.equal(ends.filter(end => end.every((value, axis) => close(value, inner[0].body.at(-1)[axis]))).length, 2);
});

test('the bars of each flight stop on its posts even where the hand turns back above the landing', () => {
  for (const up of ['+z', '-z']) {
    const building = house({ wide: 8, deep: 9, stair: { up } }),
      inner = railsOfStairs(building).filter(({ body, posts }) => posts.length && body.at(-1)[1] - body[0][1] > 3);
    assert.equal(inner.length, 2);
    for (const rail of inner) {
      const facesOf = bars => {
        const faces = new CityFaces();
        buildStairRail(faces, { ...rail, look: { ...rail.look, bars } });
        return faces;
      };
      // Only the bar faces follow the posts. A bend would take these ends past the supports.
      const bare = facesOf(0),
        full = facesOf(5),
        points = full.position.subarray(bare.faces * 12, full.faces * 12),
        zs = rail.posts.map(({ at }) => at[1]);
      assert.equal(points.length, 2 * 5 * 5 * 12, 'two flights of five straight five-sided bars');
      for (let k = 0; k < points.length; k += 3) {
        assert.ok(
          points[k + 2] >= Math.min(...zs) - 0.008 && points[k + 2] <= Math.max(...zs) + 0.008,
          `bar beyond its post at ${points[k + 2]}`,
        );
        assert.ok(
          rail.posts.some(({ at }) => close(at[0], points[k], 0.008)),
          'a bar curls across the landing',
        );
      }
    }
  }
});

// The metres of two lines that lie in one another.
function sharedBy(one, other) {
  let shared = 0;
  for (let i = 1; i < one.length; i++) {
    const [from, to] = [one[i - 1], one[i]],
      way = to.map((value, axis) => value - from[axis]),
      long = Math.hypot(...way);
    if (long < 1e-6) continue;
    const place = point => {
      const along = point.reduce((sum, value, axis) => sum + ((value - from[axis]) * way[axis]) / long, 0);
      return { along, off: Math.hypot(...point.map((value, axis) => value - from[axis] - (way[axis] / long) * along)) };
    };
    for (let k = 1; k < other.length; k++) {
      const [a, b] = [place(other[k - 1]), place(other[k])];
      if (a.off < 0.002 && b.off < 0.002)
        shared += Math.max(0, Math.min(long, Math.max(a.along, b.along)) - Math.max(0, Math.min(a.along, b.along)));
    }
  }
  return shared;
}

test('the rail of the floor over a stair and the hand on the wall of its flight meet, and do not lie in one another', () => {
  let hands = 0;
  for (const told of [
    {},
    { wide: 8, deep: 9 },
    { wide: 4.2, deep: 9 },
    { wide: 4.2, deep: 9, stair: { turns: 0, area: [0.7, 6, 2.9, 12] } },
    { wide: 2.8, deep: 9, stair: { turns: 0, area: [0.7, 6, 2.6, 12] } },
  ]) {
    const rails = railsOfStairs(house(told));
    hands += rails.filter(({ byWall }) => byWall).length;
    for (const [i, { line }] of rails.entries())
      for (const other of rails.slice(i + 1))
        assert.ok(sharedBy(line, other.line) < 0.005, `${JSON.stringify(told)}: ${sharedBy(line, other.line).toFixed(3)} m`);
  }
  assert.ok(hands > 3, `${hands} hands on walls`);
});

test('a capped wall follows the stair opening without moving the hand, closing the flights or changing a guard', () => {
  const parapet = { colour: 0xb7ac93, gap: 0.28 },
    rails = rail => railsOfStairs(house({ wide: 8, deep: 9, stair: { rail } })),
    plain = rails({}),
    capped = rails({ parapet });
  assert.equal(capped.length, plain.length);
  assert.ok(capped.some(edge => edge.parapet));
  for (const [i, edge] of capped.entries()) {
    assert.deepEqual(edge.guards, plain[i].guards);
    assert.deepEqual(edge.line, plain[i].line);
    assert.equal(plain[i].parapet, undefined);
    if (!edge.parapet) continue;
    assert.deepEqual(edge.parapet, parapet);
    assert.ok(edge.body.every(point => point[1] >= 3.5 + edge.high));
    const faces = new CityFaces();
    buildStairRail(faces, edge);
    const cap = Math.min(...edge.body.map(point => point[1])) - parapet.gap;
    assert.ok(faces.position.subarray(0, faces.faces * 12).some((value, k) => k % 3 === 1 && close(value, cap, 1e-5)));
  }
});

test('a closed parapet and panes in place of bars', () => {
  const count = rail => {
    const building = house({ wide: 8, deep: 9, stair: { rail } }),
      { faces, panes } = buildCell(
        building,
        building.cells.find(({ rooms }) => rooms[0].name === 'stairs'),
      );
    return [faces.faces, panes.faces];
  };
  const [bars, filled, glass] = [{}, { filled: true }, { glass: true }].map(count);
  assert.ok(filled[0] < bars[0] && glass[0] < bars[0]);
  assert.ok(glass[1] > bars[1]);
});

// That each face looks the way its corners tell, so that nothing is seen from within.
function looksOutwards(faces, what) {
  for (let i = 0; i < faces.faces; i++) {
    const at = k => [...faces.position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)],
      [a, b, c, d] = [0, 1, 2, 3].map(at),
      [e, f] = [d, c].map((v, k) => v.map((value, axis) => value - [a, b][k][axis])),
      flat = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      told = [...faces.normal.subarray(i * 16, i * 16 + 3)];
    assert.ok(flat[0] * told[0] + flat[1] * told[1] + flat[2] * told[2] > 0, `${what}: face ${i} looks inwards`);
  }
}

test('a line with round corners, and a tube along it and a board that look outwards everywhere', () => {
  const line = roundLine([[0, 0, 0], [2, 1, 0], [2, 1, 0.3], [0, 2, 0.3]], 0.15), // prettier-ignore
    faces = new CityFaces();
  assert.ok(line.length > 12);
  assert.deepEqual([line[0], line.at(-1)], [[0, 0, 0], [0, 2, 0.3]]); // prettier-ignore
  layTube(faces, line, 0.03);
  layBoard(faces, [0, 1], [0, 0.05], [0, 0.07]);
  looksOutwards(faces, 'tube and board');
});

test('the rail of a gallery goes round its corners in one piece, and along a round hole as a curve', () => {
  const side = (from, to) => ({ from, to, y: 3 }),
    [joined, ...others] = joinRails([side([4, 0], [4, 3]), side([9, 9], [9, 12]), side([0, 0], [4, 0]), side([4, 3], [8, 3])]); // prettier-ignore
  assert.equal(others.length, 1);
  assert.equal(Math.max(joined.line.length, others[0].line.length), 4);
  const edge = { line: Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.3) * 2, Math.sin(i * 0.3) * 2]), y: 3 };
  for (const [name, look] of Object.entries({ bars: {}, filled: { filled: true } }))
    for (const { line, y } of [joined, edge]) {
      const faces = new CityFaces();
      buildRail(faces, { line, y }, { high: 1, colour: 0xffffff, hand: 0x6b4a30, ...look });
      looksOutwards(faces, `${name} of ${line.length}`);
      const up = Array.from({ length: faces.faces * 4 }, (_, i) => faces.position[i * 3 + 1]);
      assert.ok(Math.abs(Math.max(...up) - 4.03) < 1e-3);
      if (line !== edge.line) continue;
      // its hand is as far from the middle all along
      const far = Array.from({ length: faces.faces * 4 }, (_, i) => i).filter(i => up[i] > 4.02).map(i => Math.hypot(faces.position[i * 3], faces.position[i * 3 + 2])); // prettier-ignore
      assert.ok(Math.max(...far) - Math.min(...far) < 0.19, `${Math.min(...far)} to ${Math.max(...far)}`);
    }
});

test('the wall below the edge of a gallery stands out before it, and its top is closed', () => {
  const building = readBuilding({
      ...{ name: 'House', outline: [[0, 0], [0, 8], [12, 8], [12, 0]] }, // prettier-ignore
      storeys: [
        { height: 3.5, rooms: { cut: 'x', at: [6], parts: [{ name: 'hall', doors: [{ at: [3, 0], wide: 1.8 }] }, { name: 'room', doors: ['hall'] }] } }, // prettier-ignore
        {
          height: 3.5,
          rooms: { cut: 'x', at: [6], parts: [{ name: 'void', over: 'hall', sides: { gallery: 'open' } }, { name: 'gallery' }] },
        },
      ],
    }),
    {
      faces: { position, normal, faces },
    } = buildCell(
      building,
      building.cells.find(({ rooms }) => rooms.some(({ name }) => name === 'void')),
    );
  const tops = Array.from({ length: faces }, (_, i) => [0, 1, 2, 3].map(k => [...position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)]))
    .filter((corners, i) => normal[i * 16 + 1] > 0.99 && corners.every(([x, y]) => x > 5.9 && x < 6.01 && close(y, 3.2)))
    .map(corners => corners.map(([, , z]) => z));
  const long = tops.reduce((sum, zs) => sum + Math.max(...zs) - Math.min(...zs), 0);
  assert.ok(long > 7.2, `${long.toFixed(2)} m of it are closed`);
});

test('a porch may stand open before the doors of a house, and a hall with a stair may not', () => {
  const told = (first, stairs = []) =>
    readBuilding({
      ...{ name: 'House', outline: [[0, 0], [0, 12], [8, 12], [8, 0]] }, // prettier-ignore
      storeys: [
        { height: 3.5, rooms: { cut: 'z', at: [3], parts: [{ name: 'porch', doors: [{ at: [4, 0], wide: 2, kind: 'open' }] }, { name: 'hall', ...first }] }, stairs }, // prettier-ignore
        { height: 3.5, rooms: { name: 'upper' } },
      ],
    });
  const stairs = [{ area: [0.7, 6, 4.1, 11], up: '+z', turns: 1, wide: 1.6 }];
  assert.deepEqual(looksOut(told({ doors: ['porch'] }, stairs)), []);
  const open = looksOut(told({ sides: { porch: 'open' } }, stairs));
  assert.ok(open.length && open.every(({ what }) => what === 'no door in the wall porch|out'));
});

test('where a room narrows to less than its wall, a doorway into it stands beside, and no look goes out of the house', () => {
  const plan = door => ({
    name: 'Kinked',
    // on its left a corner stands into the upper room
    outline: [[0, 0], [0, 5], [2.4, 5.3], [2.4, 10], [10, 10], [10, 0]], // prettier-ignore
    storeys: [{ height: 3.4, rooms: { cut: 'z', at: [5], parts: [{ name: 'low', doors: [{ at: [6, 0] }, { to: 'high', wide: 2, high: 2.6, kind: 'open', ...door }] }, { name: 'high' }] } }], // prettier-ignore
  });
  const building = readBuilding(plan({ at: [1.4, 5] })),
    [way] = building.doors.filter(({ isOuter }) => !isOuter);
  assert.ok(way.x - 1 > 2.4 + 0.34, `its left side is at ${way.x - 1}`);
  assert.deepEqual(looksOut(building), []);
});

test('pictures climb with the flights, one hangs over the landing, and the storey stands on the wall', () => {
  const building = house({ wide: 6, front: { windows: null } }),
    floors = new Map(building.cells.flatMap(cell => [...buildCell(building, cell).floors])),
    rules = [
      { thing: 'wallName', at: 'wall', in: 'stairs', up: 1.8, most: 1, storey: 'letters' },
      { thing: 'framedPicture', at: 'stair', part: 'flight', every: 1.5, joint: 'middle', up: 1.7, told: { wide: 0.5, high: 0.4 } },
      { thing: 'noticeBoard', at: 'stair', part: 'landing', up: 1, told: { wide: 1 } },
    ],
    dressed = name => {
      const room = building.rooms.find(each => each.name === name);
      return dressRoom(building, room, floors.get(room.id), { rules });
    },
    here = dressed('stairs'),
    ofKind = kind => here.filter(({ thing }) => thing === kind);
  assert.equal(ofKind('wallName')[0].told.letters.text, building.storeys[0].name);
  const heights = ofKind('framedPicture').map(({ y }) => y);
  assert.ok(heights.length >= 2 && Math.max(...heights) - Math.min(...heights) > 0.5, `${heights}`);
  for (const { y, x, z } of ofKind('framedPicture')) assert.ok(y > 1.9 && y < 3.5 && x < 0.5 && z < 9.6, `${[x, y, z]}`);
  const [board] = ofKind('noticeBoard');
  assert.ok(close(board.y, 1.75 + 1, 0.12) && board.z > 9.4, `${board.y} ${board.z}`);
  assert.deepEqual(dressed('room'), []);
});
