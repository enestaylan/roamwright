import { rampart } from 'roamwright/geometry/towns/rampart.js';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { Matrix4 } from 'three';
import { greatTower } from 'roamwright/geometry/towns/great-tower.js';
import { slenderTower } from 'roamwright/geometry/towns/slender-tower.js';
import { gabledHall } from 'roamwright/geometry/towns/gabled-hall.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { openGraves } from 'roamwright/geometry/towns/open-graves.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';
import { LOOKS, SKINS, HAIR, DYES } from '../../examples/istanbul-1580/people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
const flat = { country: 'meadow', heightAt: () => 0 };
export const OLD = {
  wide: 16.45,
  high: 40,
  narrows: 0.955,
  wall: 0x9c9284,
  sunk: 4,
  bands: [
    { up: 13.2, high: 0.55 },
    { up: 17.17, high: 0.9 },
  ],
  windows: [
    { up: 9, count: 7, wide: 0.3, high: 1.5, stray: 2.4 },
    { up: 21, count: 6, turn: 0.4, wide: 0.42, high: 1.7, stray: 1.4, head: 'round' },
    { up: 29, count: 11, wide: 1, high: 2.5, head: 'pointed', trim: 0xa06a52 },
    { up: 34.4, count: 11, turn: 0.28, wide: 0.75, high: 0.75, head: 'hole', trim: 0xb0a490 },
  ],
  out: 1.05,
  drum: 4.2,
  setBack: 1.3,
  drumWindows: [{ up: 1.5, count: 16, wide: 0.7, high: 1.4, head: 'round', trim: 0xa06a52 }],
  cone: 17,
  doorTurn: 0.2,
  stairFrom: 1.5,
  parts: {
    shaft: { stretches: [{ from: 18.07, stone: 0xbbaf9b }] },
    cone: { dormers: [{ up: 1.6, count: 6 }] },
    gallery: { corbels: 1.1 },
  },
};
const hill = (x, z) => -0.07 * x - 0.03 * z;
const rows = [
  [-16, 'overhung', 7, 8, { upper: { wall: 0x8a7f72, bay: { wide: 2.8, out: 0.6 } } }],
  [-8.4, 'tallStone', 7.6, 9, { ground: { wall: 0xa39885 } }],
  [-0.4, 'overhung', 8, 8, { upper: { storeys: 2, wall: 0x84493a, clad: 'upright' } }],
  [7.6, 'lowStone', 7, 7, {}],
  [15.4, 'overhung', 7.4, 8, { upper: { clad: 'plaster', wall: 0xcdbd9d, struts: 'straight', shutters: 0x4d5a4a }, roof: { hipped: 0.6 } }],
  [23.4, 'tallStone', 6.4, 9, { ground: { storeys: 2, arched: false } }],
];
export const SETS = {
  long: {
    at: [6, 1.7, 36, 8, 9, 0, 64],
    land: { country: 'waste', heightAt: () => 0 },
    build(into) {
      gabledHall(into, { aside: -18, wide: 9, deep: 20, high: 7.5, bells: 1, apse: true, wall: 0xb9a98c });
      gabledHall(into, {
        aside: 2,
        wide: 11,
        deep: 26,
        high: 4,
        pitch: 0.75,
        stuff: 'wood',
        wall: 0x6b5844,
        doorWide: 3.6,
        doorHigh: 3.4,
        courses: null,
        ends: 'none',
      });
      gabledHall(into, { aside: 22, wide: 12, deep: 16, high: 5, storeys: 2, bells: 2, ends: 'vane', roof: 0x565a60 });
      slenderTower(into, { aside: -6, ahead: 12, high: 16 });
      slenderTower(into, {
        aside: 11,
        ahead: 6,
        high: 26,
        wide: 2.6,
        sides: 16,
        balconies: [],
        head: 0,
        cap: 0,
        crown: 0.7,
        foot: 5,
        stuff: 'brick',
        wall: 0x8c4c38,
      });
      slenderTower(into, {
        aside: 32,
        ahead: 10,
        high: 12,
        wide: 3.4,
        sides: 8,
        narrows: 0.7,
        footWide: 4.4,
        head: 2.2,
        headStuff: 'glass',
        cap: 1.4,
        ends: 'ball',
      });
    },
  },
  halls: {
    at: [-4, 1.7, 34, 6, 7, 0, 62],
    land: { country: 'waste', heightAt: () => 0 },
    build(into) {
      domedHall(into, { aside: -18, wide: 10, porch: 3, tower: 19, wall: 0xb8ac98 });
      domedHall(into, { aside: 2, wide: 9, deep: 14, drumHigh: 3.4, ends: 'cross', wall: 0xcbbda0 });
      domedHall(into, { aside: 20, wide: 13, high: 4, drumHigh: 0, lights: 40, ends: 'none' });
      domedHall(into, { aside: 33, wide: 4, high: 3.4, drumHigh: 0.8, drumWindows: 0, courses: null });
      wallFountain(into, { aside: -9, ahead: 20, wide: 2.8, tablet: true, eaves: 0.55 });
      wallFountain(into, { aside: -3, ahead: 20, wide: 1.5, high: 1.6, pointed: 0, trough: 0.4 });
      wallFountain(into, { aside: 5, ahead: 20, wide: 7, high: 2, spouts: 4, trough: 5.6, pointed: 0 });
      openGraves(into, { aside: -34, ahead: 14, wide: 18, count: 34 });
      openGraves(into, { aside: 24, ahead: 17, wide: 12, count: 16, stones: { cross: 2, round: 3 }, foot: 0, mound: 0.3 });
      openGraves(into, { aside: 42, ahead: 14, wide: 12, count: 7, stones: { none: 1 }, cairn: 1, apart: 3 });
    },
  },
  people: {
    at: [0, 1.65, 6.4, 0, 1.0, 0, 60],
    land: { country: 'waste', heightAt: () => 0 },
    workers: { script: new URL('../../examples/istanbul-1580/worker.js', import.meta.url) },
    people: {
      list: LOOKS.map(({ name }, i) => ({
        does: ['talk', 'sell', 'buy', 'wait'][i % 4],
        x: ((i % 8) - 3.5) * 0.95,
        z: i < 8 ? 0 : 1.6,
        look: name,
      })),
      clothes: DYES,
      createCrowds: dressedPeople({ looks: LOOKS, skins: SKINS, hair: HAIR }),
    },
    build() {},
  },
  houses: {
    at: [-6, 1.7, 17, 3, 3.6, 0, 62],
    land: { country: 'waste', heightAt: x => -0.06 * x },
    build(into, world, ground) {
      rows.forEach(([x, kind, wide, deep, parts], i) =>
        oldTownHouse(into, { at: new Matrix4().makeTranslation(x, ground(x, 0), 0), kind, wide, deep, seed: i * 13 + 2, parts }),
      );
    },
  },
  walls: {
    at: [-20, 9, 48, 6, 7, 0, 52],
    land: { country: 'waste', heightAt: hill },
    build(into) {
      townWall(into, {
        line: [
          [-70, 6],
          [0, 0],
          [62, 16],
        ],
        high: 9,
        wall: 0x9c9284,
        courses: {},
        trim: 0xb9ad98,
        roof: 0x5f666b,
        towers: [{ at: 14, roof: 'cone' }, { at: 47, form: 'half', roof: 'cone' }, { at: 98, form: 'round', wide: 8 }, { at: 128 }],
        gates: [{ at: 74 }],
      });
      rampart(into, {
        line: [
          [-40, 34],
          [-14, 30],
          [-2, 36],
        ],
        high: 2.4,
        thick: 0.6,
        parapet: 'none',
        ruin: 0.6,
        wall: 0x8c8478,
      });
    },
  },
  towers: {
    at: [30, 9, 88, 33, 24, 0, 52],
    land: flat,
    build(into) {
      greatTower(into, OLD);
      greatTower(into, {
        aside: 38,
        wide: 8,
        high: 24,
        narrows: 0.72,
        wall: 0xe4ded0,
        stuff: 'wall',
        bands: [
          { up: 8, high: 3.4, out: 0.01, stone: 0x9a3b30, stuff: 'wall' },
          { up: 15, high: 3.2, out: 0.01, stone: 0x9a3b30, stuff: 'wall' },
        ],
        windows: [{ up: 4, count: 3, wide: 0.6, high: 1.3, trim: 0xb9b2a4 }],
        parapet: 'rail',
        drum: 3.2,
        setBack: 1.1,
        drumWindows: [{ up: 0.7, count: 9, wide: 1, high: 2, back: 0xffe2a0, deep: 0.2 }],
        cone: 2.2,
        roof: 0x7c3a30,
        doorHigh: 0.2,
        parts: { cone: { over: 0.3, seams: 0.5 } },
      });
      greatTower(into, {
        aside: 66,
        wide: 15,
        high: 15,
        cone: 0,
        drum: 0,
        doorHigh: 4,
        stairStuff: 'stone',
        windows: [{ up: 8, count: 9, wide: 0.24, high: 1.6 }],
        wall: 0x8c8a80,
        parts: { gallery: { out: 0.6, merlon: 1.5 } },
      });
    },
  },
};
