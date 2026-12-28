/** The old city over the water as it is seen from the hill: its great mosques, its houses over one another up to them, the palace and the harbour's wall. */
import { Matrix4 } from 'three';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
import { greatDomedHall } from 'roamwright/geometry/towns/great-domed-hall.js';
import { finishedKitParts } from 'roamwright/geometry/towns/house-kit-frame.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { landAt, shoreAt, shoreLine } from './ground.js';
import { OLD_CITY, seed } from './place.js';

// Of timber gone grey and brown, painted here and there, on stone: as the houses of the near hill.
const HOUSES = {
  walls: [0x6f5d4b, 0x7f7263, 0x84493a, 0x8f7f69, 0xb9a98c, 0xa39885, 0xcdbd9d],
  tiles: [0x9f6d53, 0x8f6049, 0x8c7462, 0xa87a5e, 0x7f6858, 0x9a7a62],
};

// A quarter's outline, the houses' own colours, and the shore where it has one.
function quarter({ shore, away, until, outline, ...words }) {
  const edge = shore ? [...shoreLine(shore, away), ...(until ? shoreLine(shore, until).reverse() : [])] : [];
  return { ...HOUSES, ...words, outline: [...edge, ...outline] };
}

// What belongs to a hall, from its middle as one stands in its door.
const aroundHall = ({ x, z, turn, around = [], tombs = [] }) => {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)],
    at = (aside, ahead) => ({ x: x + aside * cos + ahead * sin, z: z - aside * sin + ahead * cos, turn });
  return [
    ...around.map(([aside, ahead, width, deep]) => ({ kind: 'cells', ...at(aside, ahead), width, deep })),
    ...tombs.map(([aside, ahead, size, height]) => ({ kind: 'domes', ...at(aside, ahead), size, height })),
  ];
};

/**
 * Builds it, a worker's work or the page's.
 *
 * @returns {{ halls: object[], shore: object }} The halls' arrays by the kind of what they are made of, for `kitMeshes`; and the rest, for `cityMesh`.
 */
export function farCityParts() {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew(),
    site = houses.site({ ...kit, groundAt: landAt }, { seed }),
    { halls, domes, things, wall, open } = OLD_CITY;
  for (const { x, z, turn, around: _, tombs: __, ...words } of halls)
    greatDomedHall(site, {
      ...words,
      at: new Matrix4().makeRotationY(turn).setPosition(x, landAt(x, z), z),
      seed,
      detail: 1,
      sunk: 12,
      stuff: 'wall',
      solid: false,
    });
  return {
    halls: finishedKitParts(kit),
    shore: buildFarShore({
      things: [
        ...halls.flatMap(aroundHall),
        ...domes.map(([x, z, size, height, tower], i) => ({
          kind: 'domes',
          x,
          z,
          size,
          height,
          halves: i % 3 ? 0 : 2,
          spires: tower ? [tower] : [],
          turn: halls[0].turn,
        })),
        ...things.map(thing => (thing.kind === 'roofs' ? quarter(thing) : thing)),
        // from the east, so that its teeth look over the water
        { kind: 'wall', ...wall, line: shoreLine([-1560, wall.until], wall.from).reverse() },
      ],
      heightAt: (x, z) => (shoreAt(x, z) > 30 ? landAt(x, z) : Math.max(0.4, landAt(x, z))),
      clear: [...halls.map(({ x, z, dome, court = 0 }) => [x, z, dome * 1.35 + court * 0.6]), ...open],
      seed,
    }),
  };
}

/** The work by its name, for a worker that loads this when it is first asked. */
export const jobs = { 'far city': farCityParts };
