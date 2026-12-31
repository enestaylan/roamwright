import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { buildFront } from '../geometry/premises/front-faces.js';
import { FRONT_DEFAULTS, planFront, windowsOfBays } from '../geometry/premises/front-plan.js';

const LEVELS = [0, 3.5, 7],
  LENGTH = 20,
  wall = words => ({
    ...{ from: [0, 0], to: [LENGTH, 0], length: LENGTH, levels: LEVELS, lowest: 0, storeys: [0, 1], number: 0, holes: [] },
    words: { ...FRONT_DEFAULTS, windows: null, crown: { kind: 'none' }, ...words },
  }),
  cornersOf = words => {
    const faces = new CityFaces();
    buildFront(faces, wall(words), { foot: 0 });
    const { position } = faces.parts();
    return Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]);
  };

test('a bay has windows of its own, and every other one has them the other way round', () => {
  const of = [{ at: 1, width: 0.8 }, { at: 3.2, width: 2.4 }], // prettier-ignore
    plain = windowsOfBays({ every: 5, of }, LENGTH),
    mirrored = windowsOfBays({ every: 5, of, mirror: true }, LENGTH);
  assert.deepEqual(plain.map(({ at }) => at), [1, 3.2, 6, 8.2, 11, 13.2, 16, 18.2]); // prettier-ignore
  assert.deepEqual(mirrored.map(({ width }) => width), [0.8, 2.4, 2.4, 0.8, 0.8, 2.4, 2.4, 0.8]); // prettier-ignore
  const holes = planFront({ windows: { every: 5, of, mirror: true } }, { length: LENGTH, levels: LEVELS });
  assert.equal(holes.length, 16);
  assert.ok(Math.abs(holes.filter(({ storey }) => storey === 0)[2].u0 - (10 - 3.2 - 1.2)) < 1e-9);
});

test('piers stand where they are told and rise past the wall', () => {
  const highest = words => Math.max(...cornersOf(words).map(([, y]) => y)),
    piers = { at: [0, 4, 13, 20], width: 0.4, out: 0.9 },
    before = new Set(cornersOf({ piers }).filter(([, , z]) => Math.abs(z) > 0.8).map(([x]) => Math.round(x))); // prettier-ignore
  assert.deepEqual(
    [...before].sort((a, b) => a - b),
    [0, 4, 13, 20],
  );
  assert.ok(highest({ piers: { ...piers, past: 0.9 } }) > highest({ piers }) + 0.85);
});

test('a parapet stands off its wall in pieces between the piers, their ends cut back', () => {
  const piers = { every: 5, width: 0.4, out: 1 },
    band = { low: -0.4, high: 1, back: 1.1, out: 1.3, storeys: [1] },
    far = (words, off) => cornersOf(words).filter(([, , z]) => Math.abs(Math.abs(z) - off) < 0.01).map(([x]) => x), // prettier-ignore
    pieces = { slant: 0.2, gap: 0.02 };
  assert.ok(far({ piers, bands: { ...band, pieces } }, 1.3).length >= 16, 'four pieces');
  const fronts = far({ piers, bands: { ...band, pieces } }, 1.3).filter(x => x > 2.5 && x < 7.5),
    backs = far({ piers, bands: { ...band, pieces } }, 1.1).filter(x => x > 2.5 && x < 7.5);
  assert.ok(Math.min(...fronts.map(x => Math.abs(x - 5))) > Math.min(...backs.map(x => Math.abs(x - 5))) + 0.15);
  // it may rise over the wall's top
  const top = bands => Math.max(...cornersOf({ bands }).map(([, y]) => y));
  assert.ok(top({ ...band, storeys: [2], past: true }) > 7.9);
  assert.ok(top({ ...band, storeys: [2] }) < 7.2);
});

test('sheets go on in line from a wall over its piers, bands and crown', () => {
  const seedsOf = words => {
    const faces = new CityFaces();
    buildFront(
      faces,
      wall({
        piers: { every: 5, width: 0.4, out: 0.1 },
        bands: { low: -0.4, high: 0, out: 0.1, storeys: [1] },
        crown: { kind: 'parapet', high: 0.9 },
        ...words,
      }),
      { foot: 0 },
    );
    const { kind } = faces.parts(),
      seeds = new Map();
    for (let i = 0; i < kind.length; i += 4) {
      const surface = kind[i] % SURFACES;
      seeds.set(surface, (seeds.get(surface) ?? new Set()).add(kind[i + 1]));
    }
    return seeds;
  };
  const sheets = { surface: 'cladding', seed: 105 },
    alike = seedsOf({ wall: sheets, bands: { low: -0.4, high: 0, out: 0.1, storeys: [1], surface: 'cladding' } });
  assert.deepEqual([...alike.get(SURFACE.cladding)], [105]);
  const mixed = seedsOf({ wall: sheets, piers: { at: [2, 7, 13], past: 0.2, finishes: { 1: { surface: 'tile', tile: 0.16 } } } });
  assert.deepEqual([...mixed.get(SURFACE.tile)], [16]);
  assert.deepEqual([...mixed.get(SURFACE.cladding)], [105]);
  const slabs = seedsOf({ wall: { surface: 'slabPanels', slab: [3, 2.7] } });
  assert.deepEqual([...slabs.get(SURFACE.slabPanels)], [10 * 16 + 9]);
  assert.ok(!slabs.has(SURFACE.cladding));
  // what is of another stuff keeps its own stains
  assert.ok(!seedsOf({ wall: sheets }).get(SURFACE.concrete).has(105));
});

test('the edges of a pier recede and a raised band turns on the wall above it', () => {
  const points = cornersOf({
    piers: { at: [4], width: 2, out: 0.4, slant: 0.25, to: 1 },
    reliefs: [
      {
        left: 2,
        bottom: 4,
        runs: [
          {
            line: [
              [0, 0],
              [2, 0],
              [2, 1],
            ],
            width: 0.2,
            out: 0.1,
          },
        ],
      },
    ],
  });
  const at = (x, y, z) => points.some(([u, v, w]) => Math.hypot(x - u, y - v, z - w) < 1e-5);
  assert.ok(at(3.25, 3.5, 0.4) && at(4.75, 3.5, 0.4));
  assert.ok(at(3.9, 4.1, 0.1) && at(4.1, 3.9, 0.1));
  assert.ok(at(3.9, 5, 0) && at(4.1, 5, 0.1));
});

test('a sill sheds water at its lip while the rear keeps its full height', () => {
  const points = cornersOf({ bands: { low: 0.1, high: 0.5, out: 0.6, fall: 0.12, storeys: [1] } });
  assert.ok(points.some(([, y, z]) => Math.abs(y - 3.88) < 1e-5 && z > 0.59));
  assert.ok(points.some(([, y, z]) => y === 4 && z === 0));
});
