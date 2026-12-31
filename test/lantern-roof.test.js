/** Halls of worship and of reading of today: a lantern with its dome over a room, a slim tower beside it, an eave on ribs, slanting piers. */
import * as THREE from 'three';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWalkInKit } from '../rendering/premises/walk-in-kit.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { CityFaces, SURFACE, SKY_GLASS } from '../geometry/builder/city-surface.js';
import { C } from '../geometry/builder/primitives.js';
import { layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids, railsOf } from '../geometry/premises/building-solids.js';
import { layCladTower } from '../geometry/premises/clad-tower.js';
import { layColonnade } from '../geometry/premises/colonnade.js';
import { layRibbedEave } from '../geometry/premises/ribbed-eave.js';
import { prepareInteriorBake } from '../math/light/interior-bake.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { buildCell } from '../geometry/premises/room-faces.js';

const plan = (lantern, more = {}) => ({
    name: 'Hall',
    outline: [[0, 0], [0, 18], [18, 18], [18, 0]],
    storeys: [{ height: 6, rooms: { name: 'hall', lantern, doors: [{ at: [9, 18] }] } }],
    ...more,
  }), // prettier-ignore
  FORMS = {
    mosque: { foot: 7, eye: 3.4, rise: 4, star: 3, dome: { high: 3.4, braced: true } },
    chapel: { sides: 4, foot: 5, eye: 1.8, rise: 5, tiers: 1, dome: { high: 4.5, point: 0.6, ribs: 8, rings: 4 } },
    market: { sides: 12, foot: 8, eye: 5, rise: 2.5, tiers: 3, dome: null },
  };

// Each face with its middle, the way it looks by its corners' order, and the way it says it looks.
function facesOf(faces) {
  const { position, normal, faces: count } = faces.parts();
  return Array.from({ length: count }, (_, face) => {
    const [a, b, c, d] = [0, 1, 2, 3].map(k => [0, 1, 2].map(axis => position[(face * 4 + k) * 3 + axis])),
      minus = (p, q) => p.map((v, i) => v - q[i]),
      [p, q] = [minus(d, a), minus(c, b)], // over both diagonals, for two of its corners may be one
      looks = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
      size = Math.hypot(...looks),
      told = [0, 1, 2].map(axis => normal[face * 16 + axis] / 127);
    return {
      corners: [a, b, c, d],
      middle: a.map((v, i) => (v + b[i] + c[i] + d[i]) / 4),
      looks: looks.map(v => v / (size || 1)),
      told,
      size,
    };
  });
}
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0),
  agree = (faces, what) => {
    for (const { looks, told, size, middle } of facesOf(faces))
      if (size > 1e-4) assert.ok(dot(looks, told) > 0.3, `${what}: a face at ${middle.map(v => v.toFixed(1))} is wound against its light`);
  };

function overhead(seen, x, z, sign, low) {
  return seen.some(({ corners: [a, b, c, d], looks, middle }) => {
    if (sign * looks[1] < 0.02 || middle[1] < low) return false;
    const inside = [[a, b], [b, d], [d, c], [c, a]].map(([p, q]) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])); // prettier-ignore
    return inside.every(v => v >= -1e-6) || inside.every(v => v <= 1e-6);
  });
}

for (const [name, lantern] of Object.entries(FORMS))
  test(`the lantern of a ${name} closes over its hall, and lets light in`, () => {
    const building = readBuilding(plan(lantern)),
      { faces, windows, bounds } = buildCell(building, building.cells[0]),
      { ceiling, ring, top, eye } = building.rooms[0].lantern,
      seen = facesOf(faces).filter(({ size }) => size > 1e-4);
    agree(faces, name);
    agree(buildOutside(building).faces, name);
    assert.ok(ring > ceiling && top > ring);
    assert.ok(bounds.y1 >= top);
    assert.equal(windows.filter(({ ny }) => ny === -1).length, 1);
    // straight up from any place of the floor there is something over one's head
    for (const [x, z] of [
      [9, 9],
      [9 + eye * 0.7, 9],
      [9, 9 + (eye + lantern.foot) / 2],
      [3, 3],
      [15.5, 4],
    ])
      assert.ok(overhead(seen, x, z, -1, 2), `${name}: open to the sky at ${x}, ${z}`);
  });

test('the roof outside lies over the lining within', () => {
  const building = readBuilding(plan(FORMS.mosque)),
    roof = facesOf(buildOutside(building).faces),
    { rings } = building.rooms[0].lantern;
  for (const [x, y, z] of rings.slice(0, -1).flat()) {
    const near = roof
      .filter(({ told, middle }) => told[1] > 0.3 && middle[1] > 5)
      .reduce((best, face) =>
        Math.hypot(face.middle[0] - x, face.middle[2] - z) < Math.hypot(best.middle[0] - x, best.middle[2] - z) ? face : best,
      );
    assert.ok(near.middle[1] > y - 0.5, `${near.middle[1]} over ${y}`);
  }
});

test('the lining bows up no higher than the roof over it, however flat that is', () => {
  for (const lantern of [...Object.values(FORMS), { foot: 8.4, eye: 2.2, rise: 5, tiers: 3, drum: 0.6 }]) {
    const building = readBuilding(plan(lantern)),
      roof = facesOf(buildOutside(building).faces).filter(({ looks, size }) => size > 1e-4 && looks[1] > 0.1),
      { rings, ceiling } = building.rooms[0].lantern;
    let many = 0;
    for (const [x, y, z] of rings.slice(1, -1).flat()) {
      const over = roof.filter(({ corners: [a, b, c, d], middle }) => {
        const inside = [[a, b], [b, d], [d, c], [c, a]].map(([p, q]) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])); // prettier-ignore
        return middle[1] > ceiling && (inside.every(v => v >= -1e-6) || inside.every(v => v <= 1e-6));
      });
      if (!over.length) continue;
      many++;
      const up = Math.max(...over.map(({ corners: [a], looks }) => a[1] - ((x - a[0]) * looks[0] + (z - a[2]) * looks[2]) / looks[1]));
      assert.ok(up > y + 0.1, `the roof at ${x.toFixed(1)}, ${z.toFixed(1)} is ${up.toFixed(2)} m high, the lining ${y.toFixed(2)}`);
    }
    if (rings.length > 2) assert.ok(many > 3, `${many} measured`);
  }
});

test('nothing of the roof outside comes through the lining', () => {
  for (const [name, lantern] of Object.entries(FORMS)) {
    const building = readBuilding(plan(lantern)),
      { at, eye, ceiling, ring } = building.rooms[0].lantern,
      lining = facesOf(buildCell(building, building.cells[0]).faces).filter(
        ({ looks, middle, size }) => size > 1e-4 && looks[1] < -0.02 && middle[1] > ceiling + 0.05 && middle[1] < ring,
      ),
      lowest = (x, z) => {
        const over = lining.filter(({ corners: [a, b, c, d] }) => {
          const inside = [[a, b], [b, d], [d, c], [c, a]].map(([p, q]) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0])); // prettier-ignore
          return inside.every(v => v >= -1e-6) || inside.every(v => v <= 1e-6);
        });
        return Math.min(...over.map(({ corners: [a], looks }) => a[1] - ((x - a[0]) * looks[0] + (z - a[2]) * looks[2]) / looks[1]));
      };
    let many = 0;
    for (const { corners } of facesOf(buildOutside(building).faces))
      for (const [x, y, z] of corners) {
        const off = Math.hypot(x - at[0], z - at[1]);
        if (off < eye || off > eye + 0.3 || y < ceiling || y > ring + 0.5) continue;
        const under = lowest(x, z);
        if (under === Infinity) continue;
        many++;
        assert.ok(
          y > under - 0.02,
          `${name}: at ${x.toFixed(1)}, ${z.toFixed(1)} the drum begins ${(under - y).toFixed(2)} m under the lining`,
        );
      }
    assert.ok(many > 8, `${name}: ${many} corners measured`);
  }
});

test('over a court a gallery has a rail, and a wall with its windows has none', () => {
  const rooms = sides => [
      { name: 'walk', outline: [[0, 0], [0, 4], [12, 4], [12, 0]], sides, doors: [{ at: [0, 2] }] },
      { name: 'court', outline: [[0, 4], [0, 12], [12, 12], [12, 4]], sky: true },
    ], // prettier-ignore
    railed = sides =>
      railsOf(
        readBuilding({
          name: 'Round a court',
          outline: [[0, 0], [0, 12], [12, 12], [12, 0]],
          storeys: [
            { height: 3.5, rooms: rooms() },
            { height: 3.5, rooms: rooms(sides).map(({ doors: _, ...room }) => (room.sky ? { ...room, over: 'court' } : room)) },
          ],
        }), // prettier-ignore
      ).length;
  assert.equal(railed({ court: 'open' }), 1);
  assert.equal(railed(), 0);
  assert.equal(railed({ court: 'glass' }), 0);
});

test('a lantern that cannot stand is refused by name', () => {
  assert.throws(() => readBuilding(plan({ foot: 12 })), /does not stand all over/);
  assert.throws(() => readBuilding(plan({ foot: 3, eye: 4 })), /no narrower/);
  assert.throws(() => readBuilding(plan({ height: 3 })), /no word "height"/);
  assert.throws(() => readBuilding(plan(FORMS.mosque, { roof: { kind: 'pitched' } })), /flat roof/);
  const [ground] = plan(FORMS.mosque).storeys;
  assert.throws(() => readBuilding(plan(FORMS.mosque, { storeys: [ground, { height: 3, rooms: { name: 'attic' } }] })), /storey above/);
});

test('a clad tower is a minaret, a bell tower or a stair, whole on every side', () => {
  for (const told of [
    { wide: 3.3, stages: [{ to: 16, wide: 2.8, step: 0.2, slots: [{ from: 4, to: 12 }, { from: 12, to: 13, wide: 0.7 }] }, { to: 30, wide: 1.8 }], balconies: [{ up: 17 }], cap: { high: 5, tip: 0.42 } }, // prettier-ignore
    { wide: 4, cut: 0, turn: 0.4, stages: [{ to: 14, wide: 4, slots: [{ from: 10, to: 13, wide: 2 }] }], cap: { high: 3, ends: 'cross' } },
    { wide: 3, stages: [{ to: 12, wide: 3 }], cap: null },
  ]) {
    const faces = new CityFaces(),
      { top, build, solids } = layCladTower({ at: [5, 7], ...told });
    build(faces);
    agree(faces, `tower of ${told.wide} m`);
    const highest = Math.max(...facesOf(faces).flatMap(({ corners }) => corners.map(([, y]) => y)));
    assert.ok(highest >= top - 0.01 && solids[0].y1 === told.stages.at(-1).to);
    // the four sides are alike
    const sides = facesOf(faces).filter(({ middle, told: [x, y, z] }) => middle[1] < told.stages.at(-1).to && Math.abs(y) < 0.2 && Math.hypot(x, z) > 0.9),
      many = [0, 1, 2, 3].map(k => sides.filter(({ told: [x, , z] }) => Math.sin(Math.PI / 2 * k + (told.turn ?? 0)) * x + Math.cos(Math.PI / 2 * k + (told.turn ?? 0)) * z > 0.99).length); // prettier-ignore
    assert.ok(many[0] > 0 && many.every(count => count === many[0]), `${many}`);
  }
  assert.throws(() => layCladTower({ at: [0, 0], stages: [] }), /needs `stages`/);
  assert.throws(() => layCladTower({ at: [0, 0], stages: [{ to: 3, wide: 1 }], cap: { ends: 'hat' } }), /ends in crescent/);
});

test('an eave follows a court, a platform and a veranda, its ribs within it', () => {
  const court = [[0, 0], [0, -20], [12, -20], [12, 0]]; // prettier-ignore
  for (const told of [
    { line: court, closed: true, y: 7, out: 2.4, back: 0.5, fall: 0.2, glow: {} },
    {
      line: [
        [0, 0],
        [30, 0],
      ],
      y: 4,
      out: 4,
      fall: -0.08,
      ribs: { every: 3 },
    },
    {
      line: [
        [0, 0],
        [10, 0],
        [10, 8],
      ],
      y: 3,
      out: 2,
      surface: 'pantiles',
      colour: 0xa85a3c,
    },
  ]) {
    const faces = new CityFaces(),
      { build, solids } = layRibbedEave(told),
      { y, out, fall = 0.2, back = 0 } = told;
    build(faces);
    agree(faces, 'eave');
    assert.equal(solids.length, told.line.length - (told.closed ? 0 : 1));
    for (const { corners } of facesOf(faces)) for (const [, up] of corners) assert.ok(up < y + Math.abs(fall) * Math.max(out, back) + 0.2 && up > y - Math.abs(fall) * out - 0.5); // prettier-ignore
  }
  // into the court, not out of it
  const [{ points }] = layRibbedEave({ line: court, closed: true, out: 2 }).solids;
  assert.ok(points.every(([x]) => x >= -1e-6));
  assert.throws(() => layRibbedEave({ line: [[0, 0]] }), /two points/);
});

test('piers of slanting section stand in a colonnade, and a house takes tower and eave from its words', () => {
  const { columns, solids } = layColonnade({ line: [[0, 0], [12, 0]], every: 4, pair: 1, column: { kind: 'slant', broad: 0.3, deep: 0.9 } }); // prettier-ignore
  assert.equal(columns.length, 8);
  const xs = solids[0].points.map(([x]) => x),
    zs = solids[0].points.map(([, z]) => z);
  assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - 0.9) < 1e-6 && Math.max(...xs) - Math.min(...xs) > 1);
  const building = readBuilding(plan(undefined)),
    laid = layAround(building, { towers: [{ at: [24, 4], stages: [{ to: 9, wide: 2 }] }], eaves: [{ line: [[0, 18], [18, 18]], y: 3 }] }); // prettier-ignore
  assert.equal(laid.solids.length, 2);
});

test('a projecting beam spans the whole walk with the paired supports set back at both ends', () => {
  const row = { line: [[0, 0], [0, 18]], every: 6, pair: 1, column: { broad: 0.6 } }; // prettier-ignore
  const { columns, solids } = layColonnade({ ...row, overhang: 3 });
  assert.deepEqual(
    columns.map(({ z }) => Number(z.toFixed(1))),
    [3.3, 4.3, 8.5, 9.5, 13.7, 14.7],
  );
  assert.deepEqual(solids.at(-1), layColonnade(row).solids.at(-1));
  assert.throws(() => layColonnade({ ...row, overhang: 8 }), /overhang/);
});

test('the colours between the ribs belong to the inner glass alone', () => {
  const hall = panes => readBuilding(plan({ ...FORMS.mosque, dome: { ribs: 12, rings: 3, panes } })),
    clear = hall(null),
    stained = hall([
      [0x184987, 0x449acf],
      [0x192350, 0x184987],
    ]),
    { faces } = buildCell(stained, stained.cells[0]),
    { kind, paint, position } = faces.parts(),
    { ring } = stained.rooms[0].lantern,
    colours = new Set();
  // The lamps under the ceiling also shine by day. Only the glass sits above the ring.
  for (let face = 0; face < faces.faces; face++) {
    const i = face * 16;
    if (kind[i] !== SURFACE.signal) continue;
    const isGlass = position[face * 12 + 1] >= ring;
    if (isGlass) colours.add(paint.slice(i, i + 3).join());
    assert.equal(paint[i + 3], isGlass ? Math.round(SKY_GLASS * 255) : 0, 'the night takes the light from the glass, not from the lamps');
  }
  const packed = colour =>
    C(colour)
      .map(channel => Math.round(channel * 255))
      .join();
  assert.deepEqual(colours, new Set([0x184987, 0x449acf, 0x192350].map(packed)));
  agree(faces, 'stained glass');
  assert.deepEqual(buildOutside(stained).faces.parts().paint, buildOutside(clear).faces.parts().paint);
  assert.throws(() => hall([[]]), /dome.panes/);
  assert.throws(() => hall([[0x113763], [0x184987, 0x449acf]]), /dome.panes/);
});

test('the outer lattice and glass change independently of the stained dome inside', () => {
  const hall = finish => {
      const dome = { ...FORMS.mosque.dome, panes: [[0x184987, 0x449acf]], ...finish },
        building = readBuilding(plan({ ...FORMS.mosque, dome }));
      return { inside: buildCell(building, building.cells[0]).faces.parts(), outside: buildOutside(building).faces.parts() };
    },
    original = hall({});
  for (const finish of [{ colour: 0x57493a }, { glass: 0x253858 }]) {
    const changed = hall(finish);
    assert.deepEqual(changed.inside, original.inside);
    assert.deepEqual(changed.outside.position, original.outside.position);
    assert.notDeepEqual(changed.outside.paint, original.outside.paint);
  }
});

test('folds on a returning eave stop at its mitres, with a strip of light in front of the facing', () => {
  const line = [
      [0, 0],
      [0, -8],
      [10, -8],
      [10, 0],
    ],
    eave = layRibbedEave({ line, closed: true, y: 6, out: 2, seams: 0.5, thick: 0.16, fall: 0.2, glow: { offset: 0.7 } }),
    faces = new CityFaces();
  eave.build(faces);
  agree(faces, 'folded roof');
  assert.deepEqual(eave.lights[0].from, [0.7, -0.7]);
  const ridges = facesOf(faces).filter(({ corners }) =>
    corners.some(([x, y, z]) => y > 6.16 - 0.2 * Math.min(x, 10 - x, -z, 8 + z) + 0.01),
  );
  assert.equal(ridges.length, (2 * (8 + 10 + 8 + 10)) / 0.5);
  for (const { corners } of ridges)
    for (const [x, y, z] of corners) {
      const depth = Math.min(x, 10 - x, -z, 8 + z);
      assert.ok(depth >= 0 && depth <= 2 && y >= 6.16 - 0.2 * depth - 1e-5 && y <= eave.solids[0].y1 + 1e-5);
    }
});

for (const [name, turn, foot, eye, long, rise] of [
  ['passage', 0, 2, 0.6, 11, 1],
  ['station', Math.PI / 2, 4, 1.2, 8, 3],
  ['winter garden', 0.67, 3.6, 2.2, 9, 4],
])
  test(`the barrel of a ${name} closes both ways and lights the length of the hall`, () => {
    const building = readBuilding(plan({ turn, foot, eye, rise, barrel: { long, every: 3.2, bars: 2 } })),
      { faces, windows, bounds } = buildCell(building, building.cells[0]),
      { top, ceiling, roofFoot, frame } = building.rooms[0].lantern,
      outside = buildOutside(building).faces,
      under = facesOf(faces),
      above = facesOf(outside),
      solids = buildingSolids(building),
      lights = windows.filter(win => win.ny === -1),
      { winData } = prepareInteriorBake({ windows: lights });
    assert.equal(lights.length, 1);
    assert.ok(Math.abs(winData[6] - frame.ax * long) < 1e-5 && Math.abs(winData[8] - frame.az * long) < 1e-5);
    assert.ok(Math.abs(winData[12] - long * eye * 2) < 1e-5);
    assert.ok(bounds.y1 >= top && Math.abs(top - roofFoot - rise) < 0.02);
    agree(faces, name);
    agree(outside, name);
    for (const [x, z] of [
      [0, 0],
      [long / 3, eye],
      [0, foot * 0.99],
      [-long / 2 - foot * 0.8, 0],
      [long / 2 + foot * 0.65, -foot * 0.5],
      [1, foot + 0.4],
    ]) {
      const px = frame.x + x * frame.ax + z * frame.nx,
        pz = frame.z + x * frame.az + z * frame.nz;
      assert.ok(overhead(under, px, pz, -1, ceiling - 0.01), `open from below at ${x},${z}`);
      assert.ok(overhead(above, px, pz, 1, roofFoot - 0.01), `open from above at ${x},${z}`);
      const lids = solids.filter(p => p.floor && p.y1 >= roofFoot && insidePolygon(p.points, px, pz));
      assert.ok(lids.length, `no solid over ${x},${z}`);
      if (x === 0 && z === 0) {
        assert.ok(lids.every(p => p.y0 > ceiling + rise - 0.33 && Math.abs(p.y1 - top) < 1e-6));
        assert.ok(
          !overhead(
            above.filter(face => face.middle[1] < roofFoot + rise * 0.5),
            px,
            pz,
            1,
            roofFoot - 0.01,
          ),
          'flat roof left inside',
        );
      }
    }
  });
test('a barrel needs room for both half domes and a narrower strip of glass', () => {
  const vaulted = { foot: 3, eye: 1, barrel: { long: 10 } };
  const overlap = plan(vaulted);
  overlap.storeys[0].rooms.rooflights = [[9, 9, 2, 2]];
  assert.throws(() => readBuilding(overlap), /crosses/);
  assert.throws(() => readBuilding(plan({ ...vaulted, at: [6, 9] })), /does not stand/);
  assert.throws(() => readBuilding(plan({ ...vaulted, eye: 3 })), /narrower/);
  assert.throws(() => readBuilding(plan({ ...vaulted, barrel: { bars: 0 } })), /whole bars/);
  assert.throws(() => readBuilding(plan({ ...vaulted, dome: { high: 1 } })), /barrel or a dome/);
  assert.throws(() => readBuilding(plan({ ...vaulted, barrel: { length: 10 } })), /no word/);
});

test('courses, a border and raised rosettes follow the lining alone', () => {
  const hall = lining => {
      const building = readBuilding(plan({ ...FORMS.mosque, lining }));
      return { inside: buildCell(building, building.cells[0]).faces, outside: buildOutside(building).faces.parts() };
    },
    plain = hall({}),
    lined = hall({ surface: 'veneer', course: 0.6, border: 0x733820, rosette: 0x824022 }),
    paints = lined.inside.parts().paint,
    count = colour => {
      const packed = C(colour).map(c => Math.round(255 * c));
      return paints.filter((_, i) => i % 16 === 0 && packed.every((c, j) => paints[i + j] === c)).length;
    };
  assert.ok(count(0x733820) >= 16);
  assert.ok(count(0x824022) >= 32);
  const ground = C(0x824022).map(c => Math.round(255 * c * 0.34));
  assert.ok(paints.some((_, i) => i % 16 === 0 && ground.every((c, j) => paints[i + j] === c)));
  agree(lined.inside, 'inlaid lantern');
  assert.deepEqual(lined.outside, plain.outside);
  assert.deepEqual(hall({ course: 0, border: null, rosette: null }).inside.parts(), plain.inside.parts());
  assert.throws(() => hall({ course: -1 }), /lining.course/);
});

test('a backed window keeps its outer pane across both storeys and leaves the room wall whole', () => {
  const hall = backed =>
      readBuilding({
        name: 'Gallery',
        outline: [
          [0, 0],
          [0, 10],
          [10, 10],
          [10, 0],
        ],
        storeys: [
          { height: 4, rooms: { name: 'hall', doors: [{ at: [5, 0] }], ceiling: 'open' } },
          { height: 4, rooms: { name: 'above', over: 'hall' } },
        ],
        front: { windows: null },
        fronts: [{ near: [5, 10], storeys: [0], windows: { at: [5], sill: 1, head: 2, span: 2, backed } }],
      }),
    lined = hall(true),
    open = hall(false),
    panes = building => buildOutside(building).panes.filter(pane => !pane.isDoor),
    openings = building => building.walls.flatMap(wall => wall.holes.filter(hole => hole.kind === 'window'));
  assert.equal(openings(open).length, 2);
  assert.equal(openings(lined).length, 0);
  assert.deepEqual(
    panes(lined).map(pane => pane.cells),
    [[]],
  );
  assert.ok(panes(open)[0].cells.length);
  assert.deepEqual(buildOutside(lined).painted.parts(), buildOutside(open).painted.parts());
  const light = building => buildCell(building, building.cells[0]).windows.filter(window => window.z > 5);
  assert.equal(light(lined).length, 0);
  assert.equal(light(open).length, 2);
});

test('the glass in a roof darkens with the sky over it, though no street lamp burns in a room', () => {
  const kit = createWalkInKit({ mirrored: new THREE.Texture() }),
    { vertexShader, fragmentShader } = THREE.ShaderLib.physical,
    shader = { uniforms: {}, vertexShader, fragmentShader },
    tint = new THREE.Color(1, 1, 1),
    sky = { dusk: 0, wet: 0, dust: 0, nightSky: 1, window: tint, sunDir: new THREE.Vector3(0, 1, 0), sunColor: tint, time: 0 };
  kit.inside.city.onBeforeCompile(shader);
  const darkAt = day => {
    kit.update(0.1, { ...sky, day });
    return [shader.uniforms.uSkyDark.value, shader.uniforms.uNight.value];
  };
  assert.deepEqual([1, 0.25, 0].map(darkAt), [[0, 0], [0.75, 0], [1, 0]]); // prettier-ignore
  assert.match(shader.fragmentShader, /1\.0 - wear \* uSkyDark/);
  assert.equal(cityUniforms().uSkyDark.value, 0, 'out of doors the sky does not dim what shines of itself');
  kit.dispose();
});
