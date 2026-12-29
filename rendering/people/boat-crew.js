/**
 * Those who sit in a small boat, as one set of arrays in her own frame, worker-safe: men at her oars, passengers on her thwarts. A moored fleet carries them on
 * every boat of a kind with no more work a frame (`createMooredFleet`, `aboard`). A man whose stroke is to be seen from beside him is `createRower`.
 *
 * ```js
 * import { boatCrew } from 'roamwright/rendering/people/boat-crew.js';
 * import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
 *
 * const crew = boatCrew({
 *   ship: SHIP_PRESETS.waterSkiff,
 *   people: [
 *     { thwart: 1, does: 'rowing', look: { h: 1, w: 1, skin: 0xc99a7b, hair: 0x211914, wears: [{ cut: 'tunic', colour: 0x9c8f78 }] } },
 *     { thwart: 3, does: 'seated', looksAft: false, look: { h: 1, w: 1, skin: 0xd6a784, hair: 0x2d2420, garb: 'robe', c1: 0x69352c, c2: 0x2b2520 } },
 *   ],
 * });
 * crew.near; // some 3,000 triangles each; crew.far, forty
 * ```
 *
 * @level place
 * @need rowers and passengers in the small boats of a harbour
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { C, createUnitShapes, TRS } from '../../geometry/builder/primitives.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { createFigureAssembler } from './figure-skeleton.js';
import { SHIP_PRESETS } from '../../geometry/ships/ship-presets.js';
import { createFigureBuilder } from '../../geometry/people/figure-body.js';
import { posedFigureGeometry } from './posed-figure.js';

/** How they may sit in a boat, their legs out before them on her boards, as `posedFigureGeometry` takes an attitude. */
export const AFLOAT = Object.freeze({
  rowing: { arms: [-1.15, -1.15], fore: [-0.4, -0.4], legs: [-1.5, -1.46], shins: [0.18, 0.12], lean: 0.16 },
  seated: { arms: [-0.55, -0.6], fore: [-0.9, -0.8], legs: [-1.52, -1.42], shins: [0.25, 0.1], lean: 0.04, nod: 0.12 },
  poling: { arms: [-1.5, -0.7], fore: [-0.4, -0.7], legs: [-0.12, 0.2], shins: [0.1, 0.12], lean: 0.12 },
});
const SEAT = [-0.2, 0.12], // metres behind and before his middle, between which he sits on it
  THWART = 0.55, // of the rail's height, where a boat's thwarts lie (ship-decks.js)
  ACROSS = 0.05;

/**
 * @typedef {object} Aboard
 * @property {number} thwart Which of the boat's thwarts, from her bow; the last if there are fewer.
 * @property {keyof typeof AFLOAT} [does='seated']
 * @property {boolean} [looksAft=true] He faces her stern, as one who rows does.
 * @property {number} [aside=0] Metres to her side.
 * @property {object} look As a figure builder takes it: what he wears, his skin and hair.
 */

/**
 * @param {object} options
 * @param {object} options.ship The boat, a row such as `SHIP_PRESETS.waterSkiff`: open, with `thwarts`.
 * @param {Aboard[]} options.people
 * @param {number} [options.seed=0]
 * @returns {{ near: object, far: object }} Arrays for `geometryOf`, in the boat's frame, her bow to -z, with the colours at their corners.
 */
export function boatCrew({ ship, people, seed = 0 }) {
  const { buildBody } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial(), head: () => ({}) }),
    seat = ship.waist + ship.rail * THWART + 0.04,
    near = [],
    far = new GeometryBuilder(),
    shapes = createUnitShapes();
  people.forEach(({ thwart, does = 'seated', looksAft = true, aside = 0, look }, i) => {
    if (!Object.hasOwn(AFLOAT, does)) throw new Error(`boatCrew: nobody can be "${does}": ${Object.keys(AFLOAT).join(', ')}`);
    const z = ship.thwarts[Math.min(thwart, ship.thwarts.length - 1)] * ship.L,
      turn = looksAft ? 0 : Math.PI,
      stands = does === 'poling',
      built = buildBody(look, seed + i * 7 + 5, 1),
      body = posedFigureGeometry(assembleFigure(look, 'human', { ...built, geo: geometryOf(built.parts) }, null), AFLOAT[does]),
      foot = stands ? ship.waist + 0.07 : seat - sitsAt(body);
    near.push(body.applyMatrix4(TRS(aside, foot, z, 1, 1, 1, turn)));
    plainOne(far, shapes, look, TRS(aside, stands ? foot + 0.5 : seat, z, 1, 1, 1, turn));
  });
  return { near: joined(near), far: far.parts() };
}

// One of them from across the water: a trunk, a lap, two arms and a head with what is on it.
function plainOne(into, shapes, { skin, hair, c1, wears = [], has = [] }, at) {
  const cloth = wears.filter(({ cut }) => !['hose', 'boots', 'belt'].includes(cut)).at(-1)?.colour ?? c1 ?? 0x7f7462,
    legs = wears.find(({ cut }) => cut === 'hose')?.colour ?? cloth,
    before = into.M;
  into.M = at;
  into.add(shapes.taper, C(cloth), TRS(0, 0, ACROSS, 0.44, 0.62, 0.3, 0, 0.14));
  into.add(shapes.box, C(legs), TRS(0, 0.09, 0.32, 0.34, 0.17, 0.62));
  for (const side of [-1, 1]) into.add(shapes.box, C(cloth), TRS(side * 0.23, 0.4, 0.3, 0.1, 0.11, 0.5));
  into.add(shapes.box, C(skin), TRS(0, 0.72, 0.12, 0.17, 0.22, 0.19));
  into.add(shapes.box, C(has[0]?.[1] ?? hair), TRS(0, 0.88, 0.1, 0.25, 0.13, 0.26));
  into.M = before;
}

// How high the lowest of him is where he sits: his seat, and not his feet or a hem.
function sitsAt(body) {
  const { array } = body.attributes.position;
  let low = Infinity;
  for (let i = 0; i < array.length; i += 3) if (array[i + 2] > SEAT[0] && array[i + 2] < SEAT[1]) low = Math.min(low, array[i + 1]);
  return low;
}

// Several geometries of positions, normals and colours as the arrays of one.
function joined(all) {
  const out = {};
  for (const name of ['position', 'normal', 'color']) {
    const arrays = all.map(geometry => geometry.attributes[name].array);
    out[name] = new Float32Array(arrays.reduce((sum, { length }) => sum + length, 0));
    arrays.reduce((from, array) => (out[name].set(array, from), from + array.length), 0);
  }
  all.forEach(geometry => geometry.dispose());
  return out;
}

/**
 * The same of a boat by its kind's name, as a worker can be asked it.
 *
 * @param {{ kind: string, people: Aboard[], seed?: number }} asked `kind` a name of `SHIP_PRESETS`.
 * @returns {ReturnType<typeof boatCrew>}
 */
export const crewOfKind = ({ kind, people, seed }) => boatCrew({ ship: SHIP_PRESETS[kind], people, seed });

/** That work by its name, for the `loaders` of a world's worker. */
export const jobs = { 'boat crew': crewOfKind };
