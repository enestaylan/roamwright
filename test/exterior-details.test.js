/** The open end of a flue, the backs of wall fittings and the ends of shades. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { tileSeed } from '../geometry/builder/stuff-seeds.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { buildFront } from '../geometry/premises/front-faces.js';
import { offsetWindows } from '../geometry/premises/slab-house.js';
import { standing } from '../geometry/props/craft.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing, THINGS } from '../geometry/props/thing-kinds.js';

const near = (a, b) => Math.abs(a - b) < 1e-5;

test('the lip of an open vent surrounds a recessed throat, inside the width of the fixing flange', () => {
  for (const detail of [0, 1, 2]) {
    const into = new GB(),
      told = { detail, hood: false, high: 17, wide: 1, neck: 0.8, seam: 3 },
      { vent } = buildThing(into, 'ventHood', told),
      { position } = into.parts(false);
    assert.equal(vent.top.at.elements[13], told.high);
    assert.equal(vent.top.wide, 0.8);
    let mouth = false,
      throat = false,
      foot = false,
      seam = false;
    for (let i = 0; i < position.length; i += 3) {
      const r = Math.hypot(position[i], position[i + 2]),
        y = position[i + 1];
      assert.ok(r <= 0.50001 && y >= 0 && y <= told.high);
      if (near(y, told.high)) {
        assert.ok(r > 0.36 && r <= 0.40001);
        mouth = true;
      }
      if (r === 0 && y > 16 && y < 17) throat = true;
      if (near(y, 0) && near(r, 0.5)) foot = true;
      if (near(y, 3) && r > 0.4) seam = true;
    }
    assert.ok(mouth && throat && foot);
    assert.equal(seam, detail === 0);
  }
});

test('a wall dome turns with its wall and the louvres sit in front of it at every distance', () => {
  for (const detail of [0, 1, 2]) {
    const told = { detail, onWall: true, at: standing(1, 3, 2, Math.PI / 2) },
      { head } = buildThing(new GB(), 'domeCamera', told),
      room = roomOf(THINGS.domeCamera, told);
    assert.equal(room.back, 0);
    assert.ok(near(head.foot.at.elements[12], 1 + room.deep));
    assert.ok(near(head.foot.at.elements[13], 3));
    for (const thing of ['slatScreen', 'slatPanel']) {
      const metal = new GB(),
        cloth = new GB();
      buildThing({ metal, cloth }, thing, { detail, wide: 2, high: 1.3, broad: 0.14, deep: 0.04, lying: true, metal: 0xb3b7b9 });
      const { position } = metal.parts(false);
      assert.ok(position.length);
      assert.equal(cloth.drawn > 0, thing === 'slatPanel');
      for (let i = 0; i < position.length; i += 3) {
        assert.ok(Math.abs(position[i]) <= 1.00001);
        assert.ok(position[i + 1] >= -0.00001 && position[i + 1] <= 1.30001);
        assert.ok(position[i + 2] >= -0.00001 && position[i + 2] <= 0.07001);
      }
    }
  }
});

test('a shade splays at its free ends but never over the opening through it', () => {
  const faces = new CityFaces(),
    words = { thick: 0.3, bands: [{ low: 1, high: 1.2, out: 0.8, tip: 0.3 }] },
    holes = [{ kind: 'door', u0: 2, u1: 4, v0: 0, v1: 2.2 }];
  buildFront(faces, { from: [0, 0], to: [6, 0], levels: [0, 3], holes, words }, { foot: 0, crowned: false });
  const edge = new Set();
  for (let i = 0; i < faces.faces * 12; i += 3) {
    if (near(faces.position[i + 2], 0.8)) edge.add(Math.round(faces.position[i] * 10));
    else assert.ok(faces.position[i] >= 0 && faces.position[i] <= 6);
  }
  assert.deepEqual(
    [...edge].sort((a, b) => a - b),
    [-3, 20, 40, 63],
  );
});

test('a metal shade starts at its recessed pane and spans only its own opening', () => {
  for (const upright of [false, true]) {
    const faces = new CityFaces(),
      blade = { upright, at: 0.3, thick: 0.06, out: 0.17 },
      holes = [{ kind: 'window', u0: 2, u1: 4, v0: 0.5, v1: 2.5, sunk: 0.42, blade }],
      extents = [[], [], []];
    buildFront(faces, { from: [0, 0], to: [6, 0], levels: [0, 3], holes, words: { thick: 0.5 } }, { foot: 0, crowned: false });
    for (let i = 0; i < faces.faces; i++) {
      if (faces.kind[4 * i] !== SURFACE.metal) continue;
      for (let j = 0; j < 12; j++) extents[j % 3].push(Math.round(faces.position[i * 12 + j] * 100));
    }
    assert.deepEqual(
      extents.map(values => [Math.min(...values), Math.max(...values)]),
      [upright ? [257, 263] : [200, 400], upright ? [50, 250] : [107, 113], [-42, 17]],
    );
  }
});

test('staggered windows keep a given pane pattern and leave space between adjacent openings', () => {
  const window = { width: 1.8, panes: [1, 3], head: 2.6, blade: { at: 0.3, upright: true } },
    [{ windows }] = offsetWindows({ near: [0, 0], long: 6.6 }, 1, i => i % 2, 0, { window, spacing: 2.2 });
  assert.equal(windows.at.length, 3);
  assert.deepEqual(windows.blade, window.blade);
  for (const [i, opening] of windows.at.entries()) {
    assert.deepEqual(opening.panes, window.panes);
    assert.equal(opening.width, window.width);
    assert.deepEqual(opening.slits.at, []);
    assert.ok(Math.abs(opening.at - (i + 0.5) * 2.2) < 0.051);
  }
});

test('a surround stands proud all round its window and leaves the hole itself open', () => {
  const faces = new CityFaces(),
    holes = [{ kind: 'window', u0: 2, u1: 4, v0: 1, v1: 2, surround: { wide: 0.2, out: 0.12 } }];
  buildFront(faces, { from: [0, 0], to: [6, 0], levels: [0, 3], holes, words: { thick: 0.3 } }, { foot: 0, crowned: false });
  const proud = { x: [], y: [] };
  for (let i = 0; i < faces.faces; i++) {
    const corners = [0, 3, 6, 9].map(k => [...faces.position.slice(i * 12 + k, i * 12 + k + 3)]);
    if (!corners.every(([, , z]) => near(z, 0.12))) continue;
    for (const [x, y] of corners) (proud.x.push(x), proud.y.push(y));
    const [x, y] = [0, 1].map(axis => corners.reduce((sum, corner) => sum + corner[axis] / 4, 0));
    assert.ok(x < 2 || x > 4 || y < 1 || y > 2, `${x}, ${y} lies over the glass`);
  }
  const span = values => [Math.min(...values), Math.max(...values)].map(value => Math.round(value * 100) / 100);
  assert.deepEqual([span(proud.x), span(proud.y)], [[1.8, 4.2], [0.8, 2.2]]); // prettier-ignore
});

test('tile joints keep their spacing round a corner and skipped uprights leave the next finish in place', () => {
  assert.deepEqual([undefined, 0.006, 0.123, 4].map(tileSeed), [10, 2, 12, 255]);
  const wall = { surface: 'tile', tile: 0.14 },
    words = { wall, thick: 0.3, piers: { every: 2, ends: false, finishes: { 2: { surface: 'panel' } } } },
    holes = [{ kind: 'door', u0: 1, u1: 3, v0: 0, v1: 2.1 }];
  for (const number of [1, 11]) {
    const faces = new CityFaces();
    buildFront(faces, { number, from: [0, 0], to: [8, 0], levels: [0, 3], holes, words }, { foot: 0, crowned: false });
    const piers = new Map();
    for (let i = 0; i < faces.faces * 4; i++) {
      const surface = faces.kind[4 * i];
      if (surface === SURFACE.tile) assert.equal(faces.kind[4 * i + 1], 14);
      if (faces.position[3 * i + 2] > 0.1) piers.set(Math.round(faces.position[3 * i]), surface);
    }
    assert.deepEqual(
      piers,
      new Map([
        [4, SURFACE.panel],
        [6, SURFACE.tile],
      ]),
    );
  }
});

test('a cover follows the turn of a house and lies just above its entrance paving', () => {
  const plan = {
      at: [3, 5],
      y: 4,
      turn: Math.PI / 2,
      outline: [
        [0, 0],
        [0, 2],
        [4, 2],
        [4, 0],
      ],
    },
    apron = {
      outline: [
        [0, 2],
        [0, 6],
        [4, 6],
        [4, 2],
      ],
      y: -1,
      covers: [{ at: [1, 3], square: true, turn: 0.3 }],
    },
    {
      areas: [flags, rim, seam, iron],
      grades,
    } = groundAround(plan, { aprons: [apron] });
  assert.equal(grades.length, 1);
  assert.equal(flags.y, 3);
  assert.ok(flags.y < rim.y && rim.y < seam.y && seam.y < iron.y && iron.y - flags.y < 0.01);
  const angle = Math.PI * 0.75 + 0.3;
  assert.ok(near(rim.points[0][0], 6 + Math.sin(angle) * 0.37 * Math.SQRT2));
  assert.ok(near(rim.points[0][1], 4 + Math.cos(angle) * 0.37 * Math.SQRT2));
});

test('an apron that follows the land has no height of its own and works nothing into the ground', () => {
  const plan = { name: 'house', at: [3, 5], y: 4, turn: Math.PI / 2, outline: [[0, 0], [0, 2], [4, 2], [4, 0]] }, // prettier-ignore
    outline = [[0, 2], [0, 6], [4, 6], [4, 2]], // prettier-ignore
    { areas, grades } = groundAround(plan, {
      aprons: [
        { outline, follows: true },
        { outline, y: -1, blend: 9 },
      ],
    });
  assert.equal(areas[0].y, undefined);
  assert.equal(areas[0].points.length, 4);
  assert.deepEqual(
    grades.map(({ y, blend }) => [y, blend]),
    [[3, 9]],
  );
  assert.throws(() => groundAround(plan, { aprons: [{ outline, follows: true, covers: [{ at: [1, 3] }] }] }), /covers/);
});
