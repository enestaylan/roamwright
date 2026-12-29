/**
 * The ground of a dry land, by what its height function noted of each place: stony plain in gravel terraces and salt pans, scrub,
 * sand, a dry basin's floor, desert waste, trodden towns, worked fields and beaches. A part of `land-painter.js`, which lays the
 * land's zones out for it.
 *
 * ```js
 * const [r, g, b] = DRY_LAND_TONES.sand; // 0 to 255; a land's `tones` change them
 * ```
 *
 * @level part
 * @need the colours of a desert, a salt pan or dry scrub on a land's ground
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mountainGround } from './mountain-climate.js';
import { mixTone } from './land-paint-fields.js';

/** The colours of a dry land's ground by what it is, each sRGB [red, green, blue] 0 to 255. */
export const DRY_LAND_TONES = Object.freeze({
  plain: [182, 154, 116],
  ochre: [190, 138, 96],
  scrub: [152, 138, 100],
  sand: [216, 181, 128],
  sandSea: [212, 164, 106], // the sand of the sea a dry basin lies in
  pan: [206, 196, 170],
  rock: [150, 113, 86],
  redDust: [176, 126, 94],
  green: [106, 118, 66],
  wood: [104, 110, 68],
  beach: [222, 207, 172],
  town: [190, 170, 136],
  bed: [118, 142, 128],
  grass: [172, 158, 96], // cured grass
  turf: [146, 142, 92],
  blown: [198, 176, 138], // a mound's top, swept by the wind
  debris: [180, 152, 118], // and its flanks where they are too steep to hold dust: crumbled mud brick, ash and rubble
  chalk: [228, 222, 206], // cobbles under white dust
  gravel: [176, 154, 126],
  terrace: [166, 154, 133],
  pavement: [129, 112, 96], // old stony ground, darkened by desert varnish
  floodplain: [134, 141, 99],
  silt: [224, 206, 170],
  salt: [234, 226, 208],
  redSand: [198, 124, 84], // the sand of desert waste,
  rust: [172, 118, 86], // and its bare ground
  lime: [214, 206, 182], // limestone quarried bare, and its dust
  ditch: [128, 114, 86], // the dark silt of a road's ditch, damp under its tussocks
  scree: [174, 146, 116], // broken rock and wash at a range's foot: paler and greyer than the rock it fell from
  spoil: [222, 204, 172], // a mine's spoil of calcreted rubble and flint chips, warm cream
  reedMud: [100, 89, 68], // fine wet sediment in sheltered reed beds
  oreSilt: [150, 98, 66], // the rust-red silt an ore leaves along a lake's beach,
  lakeBed: [196, 190, 168], // and the pale lime mud of its bed
  canal: [86, 96, 62], // an irrigation canal's water under its weed, and its verge
});

/** How the covers of a dry land give way to each other: shares, but where metres are said. */
export const DRY_LAND_PAINT = Object.freeze({
  /** How much of the scrub trodden ground round a town wears away, scree does without, */
  trodden: 0.6,
  scree: 0.6,
  /** and desert waste, and how far its cracked pans keep the red of the ground under their pale crust. */
  waste: 0.88,
  wastePanRed: 0.3,
  /** Metres over a lake's water that its beach is dark with the wet, and how dark. */
  siltWet: 0.45,
  siltDark: 0.74,
  /** Metres from the middle of the red earth's place over which its dust thins out, and is whole. */
  redDust: Object.freeze([1500, 500]),
  /** The seeds of the noise of the ground's wide patches, its small ones, its pans and its terraces. */
  seeds: Object.freeze({ wide: 311, small: 312, pan: 313, terrace: 314 }),
});

/**
 * Makes the painter of a dry land's ground.
 * @param {object} context - What `createLandPainter` shares between its parts.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} context.fbm - Seeded fractal noise, 0 to 1.
 * @param {import('./land-site.js').LandSite} context.site - What the height function noted of the place.
 * @param {{ gravel: number, silt: number, salt: number, rock: number, shade: number, scrub: number }} context.basin - What lies on a dry basin's ground there (`createDryBasin`'s `ground`).
 * @param {typeof DRY_LAND_TONES} context.tones - The land's colours.
 * @param {ReturnType<import('./land-paint-fields.js').createFieldPaint>} context.fields - The worked ground's painter.
 * @param {(zones: object[], x: number, z: number) => number} context.cover - How far a place lies in woods or meadows.
 * @param {(zones: object[], x: number, z: number) => number} context.within - How far it lies in plain ellipses.
 * @param {(height: number, x: number, z: number) => number} context.snowHeight - The height the snow reads at a place.
 * @param {object} context.laid - The land laid out: its sea and its zones.
 * @param {Partial<typeof DRY_LAND_PAINT>} [shape] - Changes to {@link DRY_LAND_PAINT}.
 * @returns {(sheet: object, k: number, x: number, z: number, height: number, land: number) => void} Writes the colour and cover of
 *   point k into a sheet. Its six values stand in a row, as it is called for every point of a land, over a million times.
 */
export function createDryGround(context, shape = {}) {
  const { fbm, site, basin, tones: TONE, fields, cover: growthCover, within, snowHeight, laid } = context,
    settings = { ...DRY_LAND_PAINT, ...shape },
    { trodden: TRODDEN, scree: SCREE, waste: WASTE, wastePanRed: PAN_RED, siltWet: SILT_WET, siltDark: SILT_DARK } = settings,
    { wide: WIDE, small: SMALL, pan: PAN, terrace: TERRACE } = settings.seeds,
    [DUST_FAR, DUST_NEAR] = settings.redDust,
    rgb = [0, 0, 0],
    loose = [0, 0, 0]; // the colour of the sand here
  const mix = (tone, share) => mixTone(rgb, tone, share);

  // The basin's own colours over the plain's, `share` of the way: gravel, a wadi's silt, salt and rock; its sand lighter on the crests,
  // darker in the hollows.
  function basinTones(share) {
    mix(TONE.gravel, share * basin.gravel * 0.85);
    mix(TONE.silt, share * basin.silt * 0.9);
    mix(TONE.salt, share * basin.salt);
    mix(TONE.rock, share * basin.rock * 0.8);
    const shade = lerp(1, basin.shade, share);
    for (let c = 0; c < 3; c++) rgb[c] *= shade;
  }
  // A flight crosses old gravel terraces, finer wash, and shallow pans. The broad gravel field runs along the plain; its edges
  // meander at the smaller scale already sampled for scrub. Salts collect only on dry low ground.
  function plainTones(x, z, height, wide, growth) {
    const deposit = fbm(x * 0.00062 + z * 0.00013, z * 0.0008, 2, TERRACE) + 0.12 * (wide - 0.5),
      gravel = sstep(0.43, 0.64, deposit),
      pavement = Math.max(sstep(0.61, 0.78, deposit) * gravel, sstep(24, 120, site.relief)),
      floodplain = sstep(440, 50, site.riverD) * sstep(30, 4, site.relief),
      inland = sstep(110, 430, site.shore);
    site.saltFlat =
      inland *
      sstep(0.43, 0.28, deposit) *
      sstep(laid.sea + 18, laid.sea + 12, height) *
      (1 - Math.max(growth, floodplain, site.wet, site.worked, site.sand, site.town, site.desert, site.waste));
    mix(TONE.ochre, 0.45 * (1 - gravel));
    mix(TONE.terrace, gravel * 0.9);
    mix(TONE.pavement, pavement * inland * 0.83);
    mix(TONE.salt, site.saltFlat * 0.85);
    mix(TONE.floodplain, floodplain * (0.43 + 0.32 * wide));
  }

  // What lies on the ground of the place in hand, 0 to 1 each: the scrub that grows there and the cracked pan between it.
  const lies = { scrub: 0, pan: 0 };
  function cover(x, z, { wide, small, dry, grass, barren }) {
    const { desert, waste } = site;
    let scrub = lerp(sstep(0.4, 0.62, wide * 0.7 + small * 0.3) * dry * sstep(30, 160, site.shore), basin.scrub, desert),
      pan =
        desert < 1
          ? lerp(sstep(0.6, 0.74, fbm(x * 0.0031, z * 0.0031, 2, PAN)) * dry * (1 - scrub * 0.7), basin.gravel, desert)
          : basin.gravel;
    if (grass > 0 || site.turf > 0 || site.bare > 0) {
      // grassland and the turf of an earthwork carry tussocks, not hardpan; a wind-blown top is loose dust and rubble, cracked
      // only where rain has stood in its hollows
      const green = Math.max(grass, site.turf);
      scrub = lerp(Math.max(scrub, green * (0.55 + 0.4 * small)), scrub * 0.15, site.bare);
      pan = lerp(pan * (1 - green), sstep(0.6, 0.9, small) * 0.3, site.bare);
    }
    if (site.ditch > 0) {
      // the floor of a road's ditch holds the rain that runs off the road: tussocks thicker than on the dykes, and no hardpan
      scrub = lerp(scrub, 0.7 + 0.3 * small, site.ditch);
      pan *= 1 - site.ditch;
    }
    if (site.scree > 0) {
      // little grows on scree and a wash's gravel, and no hardpan dries on them
      scrub *= 1 - SCREE * site.scree;
      pan *= 1 - site.scree;
    }
    scrub *= 1 - barren;
    if (waste > 0) {
      // desert waste grows next to nothing, and where its sand lies thin the ground is cracked pan
      scrub *= 1 - WASTE * waste;
      pan = Math.max(pan, waste * dry * sstep(0.35, 0.6, small * 0.5 + wide * 0.5));
    }
    if (site.field > 0) {
      // a worked parcel grows its crop where the plain grows scrub, and is watered too often for hardpan
      scrub = lerp(scrub, fields.crop() * (0.8 + 0.4 * small), site.field);
      pan *= 1 - site.field;
    }
    if (site.cut > 0) {
      // nothing grows on quarried rock, and no hardpan forms on it, in a waste or out of one
      scrub *= 1 - site.cut;
      pan *= 1 - site.cut;
    }
    lies.scrub = scrub;
    lies.pan = pan;
  }
  // A lake's beach: the ore's rust-red silt in drifts, dark with the wet along the water, and its bed of pale mud.
  function siltTones(height, wide, small) {
    mix(TONE.oreSilt, site.silt * sstep(0.25, 0.75, small) * (0.35 + 0.35 * wide));
    mix(TONE.lakeBed, 0.8 * sstep(site.water, site.water - 1.5, height));
    // under the water its own colour takes over
    const wet =
      1 - (1 - SILT_DARK) * sstep(site.water + SILT_WET, site.water - 0.05, height) * sstep(site.water - 1.2, site.water - 0.3, height);
    for (let c = 0; c < 3; c++) rgb[c] *= wet;
  }

  const found = { wide: 0, small: 0, dry: 0, grass: 0, barren: 0 };
  return function paintDry(sheet, k, x, z, height, land) {
    const { redDust, spoils, snowLine, sea } = laid,
      wide = fbm(x * 0.0046, z * 0.0046, 3, WIDE),
      small = fbm(x * 0.017, z * 0.017, 2, SMALL),
      { desert, waste } = site,
      woodland = growthCover(laid.forests, x, z),
      grassland = laid.grasslands ? growthCover(laid.grasslands, x, z) : 0,
      wood = woodland * sstep(0.3, 0.55, wide + 0.3 * small),
      sand = clamp(site.sand, 0, 1),
      dry = (1 - sand) * (1 - Math.max(site.town * TRODDEN, site.paved)), // trodden ground round a town keeps some scrub, paving none
      grass = grassland * sstep(0.2, 0.5, wide * 0.6 + small * 0.4) * dry * sstep(20, 120, site.shore),
      // a cold height's ground over its barren line (`snow.bare`, metres): nothing green grows there, by water or not
      barren = snowLine?.bare ? sstep(snowLine.bare, snowLine.bare + 20, snowHeight(height, x, z)) : 0;
    found.wide = wide;
    found.small = small;
    found.dry = dry;
    found.grass = grass;
    found.barren = barren;
    cover(x, z, found);
    const { scrub, pan } = lies;
    rgb[0] = TONE.plain[0] + 20 * (wide - 0.5) + 10 * (small - 0.5);
    rgb[1] = TONE.plain[1] + 18 * (wide - 0.5) + 9 * (small - 0.5);
    rgb[2] = TONE.plain[2] + 12 * (wide - 0.5) + 6 * (small - 0.5);
    plainTones(x, z, height, wide, Math.max(woodland, grassland));
    if (redDust) mix(TONE.redDust, 0.5 * sstep(DUST_FAR, DUST_NEAR, Math.hypot(x - redDust.x, z - redDust.z)) * (0.5 + wide * 0.6));
    if (waste > 0) mix(TONE.rust, waste * (0.55 + 0.3 * wide));
    mix(TONE.pan, pan * 0.8 * (1 - desert) * (1 - PAN_RED * waste));
    if (site.scree > 0) mix(TONE.scree, site.scree * (1 - sand) * (0.45 + 0.4 * small));
    if (spoils) mix(TONE.spoil, within(spoils, x, z) * (1 - sand) * (0.55 + 0.35 * small));
    mix(TONE.scrub, scrub * 0.75);
    if (grass > 0) mix(TONE.grass, grass * (0.5 + 0.4 * small) * (1 - barren));
    if (site.turf > 0) mix(TONE.turf, site.turf * (0.45 + 0.4 * wide));
    if (site.bare > 0) mix(TONE.blown, site.bare * 0.7);
    if (site.ditch > 0) {
      mix(TONE.ditch, site.ditch * (0.6 + 0.25 * small));
      mix(TONE.green, site.ditch * 0.2 * (0.5 + small));
    }
    if (site.worked > 0) fields.paint(rgb, site.field);
    mix(TONE.wood, wood * 0.8);
    for (let c = 0; c < 3; c++) loose[c] = lerp(TONE.sand[c], TONE.sandSea[c], site.sandSea);
    if (waste > 0) mixTone(loose, TONE.redSand, waste * (0.8 + 0.2 * small));
    mix(loose, sand * (0.75 + 0.25 * wide));
    if (desert > 0) basinTones(desert);
    // a dry range high enough to hold snow: the snow wanders with the ground's patches, and buries the scrub and the crust
    const snow = snowLine ? mountainGround(rgb, snowLine, snowHeight(height, x, z), 0, small) : 0;
    mix(TONE.green, site.wet * 0.6 * (0.5 + small) * (1 - barren));
    mix(TONE.town, site.town * 0.85);
    if (site.chalk > 0) mix(TONE.chalk, site.chalk * 0.8);
    // quarried rock in drifts of its own pale dust, with the desert's blown over it in patches: a bench's top is never one even grey
    if (site.cut > 0) mix(TONE.lime, site.cut * (0.56 + 0.22 * wide + 0.2 * small));
    if (site.silt > 0) siltTones(height, wide, small);
    if (site.mud > 0) mix(TONE.reedMud, site.mud * 0.9);
    mix(TONE.beach, sstep(70, 8, site.shore) * land);
    mix(TONE.bed, 1 - land);
    const { colors, cover: covers } = sheet,
      wetSand = 1 - 0.28 * sstep(sea + 0.9, sea + 0.1, height) * land * (site.water > sea ? 0 : 1), // the sea's wet sand, never a sunk lake's bed
      covered = land * (1 - site.silt) * (1 - snow); // a lake's silt lies smooth, and snow buries: no sand, scrub or crust on either
    for (let c = 0; c < 3; c++) colors[k * 3 + c] = clamp(rgb[c] * wetSand, 0, 255);
    covers[k * 4] = 255 * sand * covered;
    covers[k * 4 + 1] = 255 * Math.max(scrub, wood, site.wet * 0.7 * (1 - barren)) * covered;
    covers[k * 4 + 2] = 255 * pan * covered;
  };
}
