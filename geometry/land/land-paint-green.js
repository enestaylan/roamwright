/**
 * The ground of a green land, by what its height function noted of each place: meadow and heath, woods and the dark floor of
 * conifers, bogs, snow and glaciers on its mountains, reed beds, worked fields and a gravel shore. It writes the same covers as a
 * dry land's, so both are drawn by one ground. A part of `land-painter.js`.
 *
 * ```js
 * const meadow = GREEN_LAND_TONES.meadow; // 0 to 255
 * ```
 *
 * @level part
 * @need the colours of meadows, heath, bog and the floor of woods on a land's ground
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mountainGround } from './mountain-climate.js';
import { mixTone } from './land-paint-fields.js';

/** The colours of a green land's ground by what it is, each sRGB [red, green, blue] 0 to 255. */
export const GREEN_LAND_TONES = Object.freeze({
  meadow: [102, 112, 65],
  grass: [108, 112, 72],
  heath: [152, 142, 100],
  dryTurf: [155, 139, 98],
  forest: [54, 70, 48],
  needles: [36, 46, 37], // the floor of a dark conifer wood, over its fallen needles
  swale: [79, 93, 54],
  reedBed: [82, 95, 62],
  dirt: [124, 110, 90],
  quarry: [176, 166, 142],
  spoil: [222, 204, 172],
  shoreMud: [90, 84, 65],
  sand: [172, 160, 130],
  shoreGravel: [150, 139, 119],
  bed: [70, 84, 78],
  seaBed: [118, 142, 128], // the one tone that lies under all the sea
  rock: [68, 66, 63],
  scree: [78, 76, 72], // the loose rock under a range,
  freshScree: [118, 112, 103], // and what fell from its faces last, broken open and paler than the weathered rock
});

/** The figures of {@link createGreenGround}. */
export const GREEN_LAND_PAINT = Object.freeze({
  /** How much of the meadow trodden ground round a town wears away. */
  trodden: 0.6,
  /** The seeds of the noise of the ground's wide patches and its small ones. */
  seeds: Object.freeze({ wide: 311, small: 312 }),
});

/**
 * Makes the painter of a green land's ground.
 * @param {object} context - What `createLandPainter` shares between its parts.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} context.fbm - Seeded fractal noise, 0 to 1.
 * @param {import('./land-site.js').LandSite} context.site - What the height function noted of the place.
 * @param {ReturnType<import('./land-paint-fields.js').createFieldPaint>} context.fields - The worked ground's painter.
 * @param {(zones: object[], x: number, z: number) => number} context.cover - How far a place lies in woods or meadows.
 * @param {(zones: object[], x: number, z: number) => number} context.within - How far it lies in plain ellipses.
 * @param {object} context.laid - The land laid out: its sea and its zones.
 * @param {typeof GREEN_LAND_TONES} context.greens - The land's colours.
 * @param {(x: number, z: number) => { cover: number, melt: number }} context.glacierAt - How far a place lies in glacier ice, and how thin its snow is there.
 * @param {(x: number, z: number) => number} context.greenAt - How far it is grass grown inside a town's walls.
 * @param {Partial<typeof GREEN_LAND_PAINT>} [shape] - Changes to {@link GREEN_LAND_PAINT}.
 * @returns {(sheet: object, k: number, x: number, z: number, height: number, land: number) => void} Writes the colour and cover of point k into a sheet.
 */
export function createGreenGround(context, shape = {}) {
  const { fbm, site, greens: TONE, fields, cover: growthCover, within, glacierAt, greenAt, laid } = context,
    settings = { ...GREEN_LAND_PAINT, ...shape },
    { trodden: TRODDEN } = settings,
    { wide: WIDE, small: SMALL } = settings.seeds,
    rgb = [0, 0, 0];
  const mix = (tone, share) => mixTone(rgb, tone, share);

  // What lies on the ground of the place in hand, 0 to 1 each: its tussocks, and the cracked pan between them.
  const lies = { scrub: 0, pan: 0 };
  function cover(wide, small, dry) {
    let scrub = clamp((0.5 + 0.32 * wide + 0.2 * small) * dry * sstep(12, 70, site.shore), 0, 1),
      // no hardpan dries on a range's scree: it is loose rock, read as talus (the mineral channel), as in a dry land
      pan = sstep(0.8, 0.93, small) * dry * (1 - scrub) * 0.12 * (1 - site.scree);
    if (site.field > 0) {
      scrub = lerp(scrub, fields.crop() * (0.8 + 0.4 * small), site.field);
      pan *= 1 - site.field;
    }
    if (site.ditch > 0) {
      scrub = lerp(scrub, 0.76 + 0.2 * small, site.ditch);
      pan *= 1 - site.ditch;
    }
    if (site.cut > 0) {
      scrub *= 1 - site.cut;
      pan *= 1 - site.cut;
    }
    lies.scrub = scrub;
    lies.pan = pan;
  }

  return function paintGreen(sheet, k, x, z, height, land) {
    const { mountain, spoils, sea } = laid,
      wide = fbm(x * 0.0046, z * 0.0046, 3, WIDE),
      small = fbm(x * 0.017, z * 0.017, 2, SMALL),
      woodland = growthCover(laid.forests, x, z),
      grassland = laid.grasslands ? growthCover(laid.grasslands, x, z) : 0,
      needles = laid.conifers.length ? growthCover(laid.conifers, x, z) : 0, // a conifer wood is unbroken: no glades open in it
      wood = Math.max(woodland * sstep(0.28, 0.55, wide + 0.3 * small), needles * (0.85 + 0.15 * small)),
      sand = clamp(site.sand, 0, 1),
      worn = 1 - greenAt(x, z), // a town's grassed ground is coloured as the meadow, not trodden or paved
      town = site.town * worn;
    cover(wide, small, (1 - sand) * (1 - Math.max(town * TRODDEN, site.paved * worn)));
    for (let c = 0; c < 3; c++) rgb[c] = lerp(TONE.meadow[c], TONE.grass[c], wide);
    mix(TONE.heath, sstep(0.55, 0.86, small) * (1 - site.wet) * (1 - site.worked) * 0.12);
    mix(TONE.meadow, grassland * (0.35 + 0.45 * small));
    mix(TONE.dryTurf, Math.max(site.turf, site.bare) * 0.35);
    mix(TONE.scree, site.scree * (0.48 + 0.35 * small));
    mix(TONE.forest, wood * 0.82);
    mix(TONE.needles, needles * wood * 0.85);
    const ice = glacierAt(x, z),
      snow = mountain ? mountainGround(rgb, mountain, height, within(mountain.bogs, x, z), small, ice.cover, ice.melt) : 0;
    if (site.worked > 0) fields.paint(rgb, site.field);
    mix(TONE.swale, site.wet * 0.62 * (0.6 + 0.4 * small));
    mix(TONE.reedBed, site.mud * 0.85);
    mix(TONE.dirt, Math.max(town, site.track * 0.6) * 0.82);
    if (site.cut > 0) mix(TONE.quarry, site.cut * (0.5 + 0.25 * wide));
    if (spoils) mix(TONE.spoil, within(spoils, x, z) * (0.7 + 0.27 * small));
    if (site.silt > 0) mix(TONE.shoreMud, site.silt * 0.8);
    mix(TONE.sand, sand * (0.8 + 0.2 * small));
    mix(TONE.shoreGravel, sstep(45, 6, site.shore) * land * (1 - sand));
    const shingle = mountain?.shingle ? within(mountain.shingle, x, z) * sstep(site.water + 8, site.water + 2, height) : 0;
    if (mountain && site.water > sea) mix(TONE.bed, sstep(site.water + 0.3, site.water - 3, height));
    mix(mountain?.shingleTone ?? TONE.shoreGravel, shingle * (0.9 + 0.1 * small));
    mix(TONE.bed, 1 - land);
    // and under the water that wet edge passes into the one tone that lies under all the sea, so no line shows between them
    if (land < 1) mix(TONE.seaBed, (1 - land) * sstep(sea, sea - 0.2, height));
    mix(TONE.rock, site.chasm * (0.85 + 0.15 * small));
    const { colors, cover: covers } = sheet,
      wetBank = 1 - 0.22 * sstep(sea + 0.8, sea + 0.1, height) * land * (site.water > sea ? 0 : 1),
      covered = land * (1 - site.silt) * (1 - site.chasm);
    for (let c = 0; c < 3; c++) colors[k * 3 + c] = clamp(rgb[c] * wetBank, 0, 255);
    covers[k * 4] = 255 * sand * covered;
    covers[k * 4 + 1] = 255 * Math.max(lies.scrub, wood, site.wet * 0.7) * covered * (1 - snow) * (1 - shingle);
    covers[k * 4 + 2] = 255 * lies.pan * covered; // shingle is kept out of it: the ground draws it as cracked dry mud
  };
}
