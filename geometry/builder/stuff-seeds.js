/**
 * How large the slabs, tiles and boards of a stuff are: told in metres, and carried by its faces as one byte, their seed. A stuff that has none of its own size refuses to be told one.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { slabSeed, stuffOver, stuffSeed, tileSeed } from 'roamwright/geometry/builder/stuff-seeds.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.marble, [0.6, 0.55, 0.46], 0.05, slabSeed([0.6, 0.3]));
 * faces.use(SURFACE.tile, [0.9, 0.9, 0.9], 0.1, tileSeed(0.15));
 * stuffSeed({ surface: 'parquet', tile: 0.19 }); // 19
 * // stuffSeed({ surface: 'paint', slab: [1.2, 0.6] }) throws: paint has no slabs
 * stuffOver({ surface: 'marble', slab: [0.6, 0.3], wear: 0.1 }, { surface: 'paint' }); // { surface: 'paint', wear: 0.1 }
 * ```
 *
 * @level matter
 * @need the size of a floor's slabs, tiles or boards
 * @module
 */
const SLAB_UNIT = 0.3, // metres
  SLABS = [1.2, 0.6]; // of a stuff laid in slabs, unless told

/** Which stuffs can be told a size: in `slab`, the breadth and height of one, and in `tile`, one side of a square, a board's breadth or a tray's; with the metres it has where none is told. */
export const SIZED = Object.freeze({
  slab: Object.freeze({ slabPanels: SLABS, marble: SLABS, honedTravertine: SLABS }),
  tile: Object.freeze({ tile: 0.1, parquet: 0.07, flags: null, seamed: null, cladding: null }), // null: as its seed has it
});

/**
 * The seed that tells a stuff in slabs how large they are. Low broad ones lie in courses, each begun elsewhere; of `slabPanels` upright ones stand side by side, their heads at no one height, and
 * panels over two metres both ways stand in line.
 *
 * @param {number[]} size `[wide, high]`, metres, taken to the next 30 cm, 4.5 at the most.
 * @returns {number} 17 to 255.
 */
export function slabSeed(size) {
  const [wide, high] = size.map(metres => Math.max(1, Math.min(15, Math.round(metres / SLAB_UNIT))));
  return wide * 16 + high;
}

/**
 * On tiled faces the material reads the seed as a length. Keep the joints at the same spacing round corners.
 * @param {number} [tile=0.1] Side of a square tile, metres.
 * @returns {number} Centimetres in one byte, as `faces.use(SURFACE.tile, colour, wear, tileSeed(0.15))` takes them.
 */
export function tileSeed(tile = 0.1) {
  return Math.max(2, Math.min(255, Math.round(tile * 100)));
}

/**
 * The seed of a stuff told in words: the size of its slabs or tiles where it is one of {@link SIZED}, of anything else what it was given.
 *
 * @param {{ surface?: string, slab?: number[] | null, tile?: number | null }} stuff Its name in `SURFACE`, and `[wide, high]` of its slabs or the side of a tile, metres.
 * @param {number} [seed=0] 0 to 255.
 * @returns {number} 0 to 255.
 * @throws {RangeError} Where it is told a size that it cannot show.
 */
export function stuffSeed({ surface = 'paint', slab, tile }, seed = 0) {
  for (const [word, size] of Object.entries({ slab, tile }))
    if (size != null && !(surface in SIZED[word]))
      throw new RangeError(`"${surface}" cannot show a \`${word}\`. These can: ${Object.keys(SIZED[word]).join(', ')}.`);
  if (slab != null) return slabSeed(slab);
  if (tile != null) return tileSeed(tile);
  const usual = SIZED.slab[surface];
  if (seed && !(usual && seed < 17)) return seed; // no slabs are told by less
  return usual ? slabSeed(usual) : SIZED.tile[surface] ? tileSeed(SIZED.tile[surface]) : 0;
}

/**
 * A stuff that goes over another and has from it all that it does not say itself; but of another surface not the size of its slabs or tiles, nor a seed that is
 * one.
 *
 * @param {object} under Its `surface`, `colour`, `wear`, `slab`, `tile`, `seed` and whatever else it is told.
 * @param {object} [over] What is otherwise.
 * @returns {object}
 */
export function stuffOver(under, over) {
  const was = under.surface ?? 'paint',
    is = over?.surface ?? was;
  if (is === was) return { ...under, ...over };
  const { slab: _, tile: __, seed, ...rest } = under;
  return { ...rest, ...(seed === undefined || was in SIZED.slab || is in SIZED.slab ? {} : { seed }), ...over };
}
