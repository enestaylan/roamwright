/**
 * The ground of a land painted from its data: what grows and lies on each point of its sheet and in which colour, worked out from what
 * the land's height function noted of the place (`land-site.js`). A land says which climate it has and where its woods, meadows, wastes,
 * storm sand, screes, glaciers and snow lie; two painters take it from there, one for a dry land and one for a green one, and a third
 * lays bare rock, scree and old snow by the slope once the heights are finished. The covers are the ones `createSheetGround`
 * (`rendering/land/sheet-ground.js`) draws. Plain arithmetic, the same on a page and in a worker.
 *
 * ```js
 * import { createLandPainter } from 'roamwright/geometry/land/land-painter.js';
 * import { createLandSite } from 'roamwright/geometry/land/land-site.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const site = createLandSite();
 * const painter = createLandPainter({ noise: createNoise(7), site });
 * painter.layOut({ climate: 'temperate', waterLevel: 0, forests: [{ x: 0, z: 0, rx: 300, rz: 200 }] });
 *
 * const sheet = { colors: new Uint8Array(3), cover: new Uint8Array(4) };
 * site.shore = 900; // metres inland
 * painter.paint(sheet, 0, 40, 20, 12, 1); // point 0, at (40, 20), 12 m up, clear of the water: a wood's floor
 * ```
 *
 * @level place
 * @need the colours and covers of a land's ground from its data: meadow, desert, woods, scree, snow
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { ellipticalCover } from './land-clearings.js';
import { createLandGrowth } from './land-growth.js';
import { DRY_LAND_TONES, createDryGround } from './land-paint-dry.js';
import { createFieldPaint } from './land-paint-fields.js';
import { GREEN_LAND_TONES, createGreenGround } from './land-paint-green.js';
import { createSlopePaint } from './land-paint-slope.js';
import { createRaggedPatches } from './ragged-outline.js';

/** The figures of {@link createLandPainter}. */
export const LAND_PAINTER = Object.freeze({
  /** Within which share of its radii a plain ellipse (a waste, a bog, a bed of shingle) is whole, and past which it is gone. */
  zone: Object.freeze([0.7, 1.15]),
  /** Metres a dry land's snow line is raised away from its cold heights (`snow.near`), so its other ranges stay bare. */
  snowAway: 2000,
  /** The seed of the glaciers' ragged edges. */
  glacierSeed: 611,
  /** The town channel of the cover: trodden earth up to `trodden`, the tracks worn through it up to `tracks`, paving from `paved` up. */
  trodden: 0.4,
  tracks: 0.5,
  paved: 0.56,
});

const NO_BASIN = Object.freeze({ gravel: 0, silt: 0, salt: 0, rock: 0, shade: 1, scrub: 0 }),
  NO_FIELD = Object.freeze({ use: 'crop', tone: 0.5, canal: 0, net: 0 });

/**
 * What of a land's data its ground is painted by. A zone is an ellipse, `{ x, z, rx, rz }` in metres.
 * @typedef {object} PaintedLand
 * @property {number} waterLevel - The sea's level.
 * @property {'temperate' | string} [climate] - `temperate` for a green land; any other is a dry one.
 * @property {(object & { kind?: string })[]} [forests] - Its woods; one of `kind` `conifer` or `redwood` has a dark, unbroken floor.
 * @property {object[]} [grasslands] - Its grassland.
 * @property {object[]} [wastes] - Its desert waste.
 * @property {object[]} [sandPatches] - Sand a storm has blown over a green land.
 * @property {object[]} [greens] - Grass inside a town's walls: rectangles, `rx` by `rz` metres to either side of their middle.
 * @property {(object & { spoil?: boolean })[]} [screes] - Beds of broken rock; a `spoil` one is a mine's heap.
 * @property {Record<string, { x: number, z: number }>} [places] - Its places, which woods leave free.
 * @property {string} [redDust] - The place among them that stands on red earth.
 * @property {'bedded' | string} [rock] - `bedded` for level-bedded sandstone, bare only on its cliffs.
 * @property {object} [mountain] - A green land's mountains (`mountainGround`), with its `glaciers`, `glacierEdge`, `iceHolds`, `iceCover`, `bogs`, `shingle`, `shingleTone` and `lowTurf`.
 * @property {object} [snow] - A dry land's snow on its high range (`mountainGround`): about `near` ({ x, z, r }) alone where it says so, and nothing green over `bare` metres.
 */

/**
 * Makes the painter of a land's ground.
 * @param {object} options
 * @param {{ fbm: (x: number, z: number, octaves: number, seed: number) => number, vnoise: (x: number, z: number, seed: number) => number }} options.noise - The world's seeded noise (`createNoise`).
 * @param {import('./land-site.js').LandSite} options.site - The record the land's height function fills.
 * @param {object} [options.basin] - What lies on the ground of the land's dry basin (`createDryBasin`'s `ground`), where it has one.
 * @param {object} [options.field] - What its fields say of the parcel under a place (`createIrrigatedFields`' `field`), where it has any.
 * @param {Partial<typeof DRY_LAND_TONES>} [options.tones] - Changes to a dry land's colours ({@link geometry/land/land-paint-dry!DRY_LAND_TONES | DRY_LAND_TONES}),
 * @param {Partial<typeof GREEN_LAND_TONES>} [options.greens] - and to a green one's ({@link geometry/land/land-paint-green!GREEN_LAND_TONES | GREEN_LAND_TONES}).
 * @param {Record<string, { tone: number[], cover: number }>} [options.uses] - What the uses of a field's parcels look like (`FIELD_USES`).
 * @param {{ dry?: object, green?: object, slope?: object, field?: object, growth?: object } & Partial<typeof LAND_PAINTER>} [options.shape] -
 *   Changes to {@link LAND_PAINTER}, and to the figures of its parts by name.
 * @returns {{ layOut: (land: PaintedLand) => void, paint: Function, slope: Function, tones: typeof DRY_LAND_TONES,
 *   townCover: () => number, wasteAt: (x: number, z: number) => number, sandAt: (x: number, z: number) => number,
 *   greenAt: (x: number, z: number) => number, woodAt: (x: number, z: number) => number, growthCover: Function }}
 *   `layOut` takes a land; `paint(sheet, k, x, z, height, land)` writes the colour and cover of point k, `land` 0 at the water's edge
 *   to 1 clear of it; `slope` is `createLand`'s; `townCover` the cover's town channel of the place in the record. The others say how
 *   far a place lies in the land's waste, blown sand, town grass, woods, or in zones of one's own (`growthCover(zones, x, z)`).
 */
export function createLandPainter({ noise, site, basin = NO_BASIN, field = NO_FIELD, tones = {}, greens = {}, uses, shape = {} }) {
  const { fbm, vnoise } = noise,
    { zone, snowAway, glacierSeed, trodden, tracks, paved } = { ...LAND_PAINTER, ...shape },
    growth = createLandGrowth({ noise: vnoise, shape: shape.growth }),
    dryTones = Object.freeze({ ...DRY_LAND_TONES, ...tones }),
    iceHere = { cover: 0, melt: 0 }; // one record, read at once
  // The land laid out, as its painters read it.
  const laid = {
    sea: 0,
    forests: [],
    conifers: [],
    grasslands: null,
    wastes: null,
    sandPatches: null,
    greens: null,
    redDust: null,
    spoils: null,
    mountain: null,
    snowLine: null,
    bedded: false,
    temperate: false,
  };
  let glacierSnow = null;

  const listed = list => (list?.length ? list : null),
    within = (zones, x, z) => ellipticalCover(zones, x, z, zone[0], zone[1]);
  // The height the snow reads: about a dry land's cold heights the ground's own, its snow fading out over the last third of the way to
  // their edge; elsewhere far too high for snow.
  function snowHeight(height, x, z) {
    const near = laid.snowLine?.near;
    return near ? height - snowAway * sstep(near.r * 0.66, near.r, Math.hypot(x - near.x, z - near.z)) : height;
  }
  function glacierAt(x, z) {
    if (glacierSnow) return glacierSnow(x, z, iceHere);
    iceHere.cover = iceHere.melt = 0;
    return iceHere;
  }
  // Only the colour of a town's grass is a meadow's: its cover stays the town's, so no wild plant or stone comes up through it.
  function greenAt(x, z) {
    let most = 0;
    if (laid.greens)
      for (const g of laid.greens) most = Math.max(most, sstep(1.04, 0.9, Math.max(Math.abs(x - g.x) / g.rx, Math.abs(z - g.z) / g.rz)));
    return most;
  }

  function layOut(land) {
    const { mountain = null, forests = [], screes = [], places = {} } = land;
    growth.layOut(land);
    glacierSnow = mountain?.glaciers
      ? createRaggedPatches({ patches: mountain.glaciers, noise: vnoise, seed: glacierSeed, look: mountain.glacierEdge })
      : null;
    Object.assign(laid, {
      sea: land.waterLevel,
      mountain,
      forests,
      conifers: forests.filter(({ kind }) => kind === 'conifer' || kind === 'redwood'),
      grasslands: listed(land.grasslands),
      wastes: listed(land.wastes),
      sandPatches: listed(land.sandPatches),
      greens: listed(land.greens),
      redDust: places[land.redDust] ?? null,
      spoils: listed(screes.filter(({ spoil }) => spoil)),
      snowLine: land.snow ?? null,
      bedded: land.rock === 'bedded',
      temperate: land.climate === 'temperate',
    });
  }

  const context = {
      ...{ fbm, site, basin, laid, within, snowHeight, glacierAt, greenAt },
      cover: growth.cover,
      tones: dryTones,
      greens: { ...GREEN_LAND_TONES, ...greens },
      fields: createFieldPaint({ field, uses, canalTone: dryTones.canal, shape: shape.field }),
    },
    paintDry = createDryGround(context, shape.dry),
    paintGreen = createGreenGround(context, shape.green);

  return {
    layOut,
    paint: (sheet, k, x, z, height, land) =>
      laid.temperate ? paintGreen(sheet, k, x, z, height, land) : paintDry(sheet, k, x, z, height, land),
    slope: createSlopePaint(context, shape.slope),
    tones: dryTones,
    townCover: () =>
      site.paved > 0.02
        ? paved + (1 - paved) * site.paved
        : Math.max(Math.min(site.town, 1) * trodden, site.track > 0.02 ? trodden + (tracks - trodden) * site.track : 0),
    wasteAt: (x, z) => (laid.wastes ? within(laid.wastes, x, z) : 0),
    sandAt: (x, z) => (laid.sandPatches ? within(laid.sandPatches, x, z) : 0),
    greenAt,
    woodAt: (x, z) => growth.cover(laid.forests, x, z),
    growthCover: growth.cover,
  };
}
