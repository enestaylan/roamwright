import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createTownCivic, deckLanding, GeometryBuilder as GB, mulberry32, openGrounds } from '../index.js';
import { defaultUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';

function makePlan() {
  return {
    wall: 0xcbb99b,
    plaster: [0xdccfb4, 0xd0be9e],
    keep: { u: 0, v: 90, w: 120, d: 90, col: 0xc29e74, terrace: 6, steps: 20 },
    concourse: { u: 0, v: -60, w: 50, d: 44 },
    parade: { u: 80, v: -30, w: 90, d: 70 },
    column: { u: -70, v: -20, h: 28 },
    cemetery: { u: -90, v: 40, w: 34, d: 26 },
  };
}

function makeKit(plan, houseKit) {
  return {
    p: plan,
    f: { yaw: 0.25, world: (u, v) => [u, -v] },
    sp: { decks: [] },
    stone: new GB(),
    grey: new GB(),
    wood: new GB(),
    rock: new GB(),
    kit: houseKit.kitNew(),
    doors: [],
    solids: [],
    orders: [],
    Y: () => 2,
    solid(u, v, hx, hz, rot = 0) {
      this.solids.push({ u, v, hx, hz, rot });
    },
  };
}

test('openGrounds collects footprints for concourse, parade, cemetery, column and terraced keep', () => {
  const grounds = openGrounds(makePlan());
  assert.equal(grounds.length, 5);
  assert.deepEqual(grounds[0], { u: 0, v: -60, w: 50, d: 44, paved: true });
  assert.deepEqual(grounds[3], { u: -70, v: -20, w: 34, d: 34 });
  assert.deepEqual(grounds[4], { u: 0, v: 82, w: 144, d: 120, paved: true });
  assert.deepEqual(openGrounds({}), []);
});

test('deckLanding computes world center and frame orientation', () => {
  const K = { f: { yaw: Math.PI / 2, world: (u, v) => [u * 2, -v] } };
  const landing = deckLanding(K, 5, 10, 8, 3);
  assert.equal(landing.x, 10);
  assert.equal(landing.z, -10);
  assert.equal(landing.hx, 8);
  assert.equal(landing.hz, 3);
  assert.ok(Math.abs(landing.c) < 1e-6);
  assert.ok(Math.abs(landing.s - 1) < 1e-6);
});

test('createTownCivic builds palace, concourse, paradeGround, spiralColumn and invokes cemetery', () => {
  const shapes = defaultUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ shapes, houseKit, vnoise: () => 0.5 });
  const calls = { courtWalls: 0, flights: 0, palaceHouses: 0, genHouses: 0, wears: 0, setDowns: 0, cemeteries: 0 };

  const civic = createTownCivic({
    shapes,
    genHouse: () => {
      calls.genHouses++;
    },
    kitWear: () => {
      calls.wears++;
    },
    courtWall: () => {
      calls.courtWalls++;
    },
    flight: () => {
      calls.flights++;
    },
    palaceHouse: () => {
      calls.palaceHouses++;
    },
    setDown: (K, R, u, v, yaw, fn) => {
      calls.setDowns++;
      fn(K.kit, R);
    },
    cemetery: () => {
      calls.cemeteries++;
    },
    props,
  });

  const K = makeKit(makePlan(), houseKit);
  const rng = mulberry32(42);
  civic.palace(K, rng);
  civic.cityWorks(K, rng);

  assert.equal(calls.courtWalls, 1);
  assert.equal(calls.flights, 1);
  assert.equal(calls.palaceHouses, 12);
  assert.equal(calls.genHouses, 3, 'parade ground places three barracks');
  assert.ok(calls.wears > 40, 'drill ground lays down wear patches');
  assert.ok(calls.setDowns > 30, 'places concourse, parade and column props');
  assert.equal(calls.cemeteries, 1);
  assert.equal(K.doors.length, 1, 'palace porch registers door lamps');
  assert.equal(K.sp.decks.length, 2, 'palace landing and parade dais register decks');
  assert.ok(K.stone.parts().position.length > 0, 'colonnade, dais and spiral column add masonry');
  assert.equal(K.solids.length, 4, 'registers solids for the three barracks and spiral column');
});
