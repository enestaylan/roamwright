/**
 * The materials of a town of today: one for everything of its houses and streets that is not glass, and one for what is painted on the
 * road, which lies over it. Bricks, joints, patches, stains and puddles are worked out by the pixel in metres, so nothing repeats and
 * nothing is loaded. The faces come from `CityFaces` (`geometry/builder/city-surface.js`).
 *
 * ```js
 * // Seeds 4, 5 and 6 of setts: a fan court, a cobbled lane and a circular mosaic in each panel.
 * const uniforms = cityUniforms({ fans: [{ pattern: 'quarters', panel: 2, trimLight: 0.5 }, { pattern: 'rows', sett: 0.12 }, { pattern: 'rings', panel: 3, sett: 0.04 }] }),
 *   walls = createCityMaterial(uniforms),
 *   markings = createCityMaterial(uniforms, { over: true }); // paint, which lies over the road
 * // createLaidLand and createCityAir set these from the day cycle. For a stand-alone wall:
 * uniforms.uShadeSun.value.set(0, 0.8, 0.6);
 * uniforms.uGroundLoss.value.setRGB(0.4, 0.3, 0.16);
 * uniforms.uWet.value = 1; // it has rained
 * ```
 *
 * @level matter
 * @need brick, stone, paint and asphalt for a town of today, wet or dry
 * @module
 */

import * as THREE from 'three';
import { throughCloth } from '../materials/light-through-cloth.js';
import { createNoise } from '../../math/numbers/noise.js';
import { SURFACE, SURFACES } from '../../geometry/builder/city-surface.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { streetHeightUniforms } from './street-heights.js';
import { floodShader } from '../light/flood-light.js';
import { cityColour, cityDeclarations, cityVertex } from './city-surface-shader.js';
import { wornNormal } from '../materials/worn-edges.js';
import { createProjectedMaterial, projectedVaryings, surfaceRelief } from '../materials/surface-projection.js';
import { onCardOnly } from '../gpu/textures.js';
import { layTownShade, sunShadeRead, sunShadeUniforms } from './city-sun-shade-read.js';
import { screenLightRead, screenLightUniforms } from '../light/screen-light-read.js';

const DETAIL = 256; // texels a side
const CELLS = 5; // cracks part the tile into so many plates a side
// The light of shop windows, of warm signs and of cool ones, a column each, linear: the green, blue and alpha of the lamps' map.
const GLOW_COLOURS = [2.5, 1.9, 0.15, 2.25, 0.3, 0.8, 1.85, 0.12, 1.6];

// How near a point of the tile is to an edge between the plates round it, 0 to 1: a net of cracks that meets itself at the tile's sides.
function crackNet(seed) {
  const random = mulberry32(seed),
    points = Array.from({ length: CELLS * CELLS }, () => [random(), random()]);
  return (u, v) => {
    const x = u * CELLS,
      y = v * CELLS,
      [ix, iy] = [Math.floor(x), Math.floor(y)];
    let first = 9,
      second = 9;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const [px, py] = points[((iy + j + CELLS) % CELLS) * CELLS + ((ix + i + CELLS) % CELLS)],
          far = Math.hypot(ix + i + px - x, iy + j + py - y);
        if (far < first) [first, second] = [far, first];
        else if (far < second) second = far;
      }
    return Math.max(0, 1 - (second - first) * 4);
  };
}

/**
 * The one texture these materials read, made in code: broad clouds, fine grain, blotches and a net of cracks, in its four channels.
 *
 * @param {number} [seed=5] The same seed gives the same texture.
 * @returns {THREE.DataTexture} It repeats both ways.
 */
export function createCityDetail(seed = 5) {
  const { tfbm } = createNoise(seed),
    crack = crackNet(seed + 1),
    spread = value => 255 * Math.max(0, Math.min(1, (value - 0.5) * 1.7 + 0.5)),
    data = fillPixels({
      size: DETAIL,
      make: () => (u, v, out) => {
        const bend = (tfbm(u, v, 6, 3, 31) - 0.5) * 0.09;
        out[0] = spread(tfbm(u, v, 4, 5, 11));
        out[1] = spread(tfbm(u, v, 48, 2, 12));
        out[2] = spread(tfbm(u, v, 3, 4, 13));
        out[3] = 255 * crack(u + bend, v - bend);
      },
    }),
    texture = new THREE.DataTexture(data, DETAIL, DETAIL);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return onCardOnly(texture);
}

/**
 * How the sky's light falls where no street hems it in, a campus or a park, for `cityUniforms`: walls and paving have it in its own colour,
 * and what lies deep under trees or eaves has instead what leaves and sunlit ground beside it throw in: less, and warm enough to take the blue
 * out of it again. Under a grey sky there is none to take out and no sunlit ground: the leaves alone tinge it (`overcast`).
 */
export const OPEN_PLACE = Object.freeze({
  skylight: Object.freeze([1.07, 1.07, 1.07]),
  covered: Object.freeze([0.636, 0.54, 0.299]),
  overcast: Object.freeze([0.49, 0.57, 0.44]),
});

const STREET = [0.62, 0.53, 0.44]; // what the fronts across a narrow street leave of the sky's light where they hide the sky, linear
const [BLUE, GREY] = [0.16, 0.67]; // red over blue overhead, linear, under a clear sky and under a closed one
const LAMPS = [3.8, 3.15, 2.35]; // the colour and strength of street lamps, linear, unless a town has its own: head lamps are as bright beside them

/**
 * A map of light, or a mirror's picture, with nothing in it: what a material reads that no lamp shines on.
 *
 * @returns {THREE.DataTexture}
 */
export function darkMap() {
  const dark = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  dark.needsUpdate = true;
  return dark;
}

/**
 * Stone cubes laid in overlapping fans, mirrored quarter circles, rows or concentric rings, or cast pavers, six-sided or interlocked, for `setts` of the seeds 4 to 9: one row for each seed. A row changes what it names and has the rest from here.
 *
 * @type {{ wide: number, sett: number, joint: number, low: number, dark: number, relief: number, spread: number, hues: number, panel: number, band: number, pale: number, rosy: number, trimLight: number, pattern: 'fans' | 'quarters' | 'rows' | 'rings' | 'hexagons' | 'interlocked', trim: number, length: number, moss: number }}
 */
export const SETT_FANS = Object.freeze({
  wide: 0.8, // metres across a fan
  sett: 0.056, // metres across a stone, flat to flat for hexagons, and the breadth of an interlocked paver, which is twice as long
  joint: 0.007, // metres between two at the least: no stone is quite its full size
  low: 0.6, // how far under a fan's middle its rings have their own, of half its breadth: 0 whole rings, 1 flat arcs
  dark: 0.24, // how much darker the sand in a joint is than the stones, 0 to 1
  relief: 0.003, // metres the stones stand over the joints
  spread: 0.3, // how much lighter and darker one stone is than the next, 0 to 1
  hues: 0.5, // how far they go from warm to cold, 0 to 1
  panel: 0, // metres from one smooth band to the next where the fans are laid in square panels, both ways; 0 for none
  band: 0.35, // the breadth of such a band, metres
  pale: 1.12, // how much lighter its stone is than the setts
  rosy: 0.4, // warmth of the strips flanking the centre course, 0 to 1
  trimLight: 1, // brightness of the flanks relative to the centre stone, in linear light
  pattern: 'fans', // quarters turn about alternate panel corners, rings about each panel centre or the origin, hexagons are `sett` metres broad, interlocked pavers step aside at mid-length
  trim: 0.22, // each flank as a share of the full band width, 0 to less than half
  length: 0.65, // approximate length of a stone in the centre course, metres
  moss: 0, // growth between stones on worn ground, 0 to 1
});
const LAYING = { fans: 0, quarters: 1, rows: 2, rings: 3, hexagons: 4, interlocked: 5 },
  FANS = 6; // the seeds that name one

/**
 * The courses and borders of the setts as the ground's material reads them (`uSettFans`).
 *
 * @param {Partial<typeof SETT_FANS>[]} [rows=[]] At most six, for the seeds 4 to 9.
 * @returns {THREE.Vector4[]}
 */
export const settFans = (rows = []) =>
  Array.from({ length: FANS }, (_, i) => ({ ...SETT_FANS, ...rows[i] })).flatMap(
    ({ wide, sett, joint, low, dark, relief, spread, hues, panel, band, pale, rosy, pattern, trim, length, moss }) => [
      new THREE.Vector4(wide / 2, sett, joint / 2, low),
      new THREE.Vector4(dark, relief, spread, hues),
      new THREE.Vector4(panel, band / 2, pale, rosy),
      new THREE.Vector4(LAYING[pattern], band * (0.5 - trim), length, moss),
    ],
  );

/**
 * Paving for a separate court sharing the town's light. Spread these over the town uniforms in createCityMaterial.
 * @param {Partial<typeof SETT_FANS>[]} [rows=[]] The same courses as settFans.
 * @returns {object} The fan courses and the brightness of their edges close up and at a distance.
 */
export function settUniforms(rows = []) {
  const trim = Array.from({ length: FANS }, (_, i) => {
    const { panel, band, trim, trimLight } = { ...SETT_FANS, ...rows[i] };
    // The centre strips cross one another. Count the square at each crossing only once.
    const area = width => width * (2 * panel - width);
    const share = panel > band && band > 0 ? 1 - area(band * (1 - 2 * trim)) / area(band) : 0;
    return new THREE.Vector2(trimLight, 1 + share * (trimLight - 1));
  });
  return { uSettFans: { value: settFans(rows) }, uSettTrim: { value: trim } };
}

/** How sawn travertine is matched from slab to slab: `hues`, how far slabs go from warm to cool, 0 to 1; `veins`, how strongly soft beds wander over many of them, 0 to 1. */
export const TRAVERTINE = Object.freeze({ hues: 1, veins: 0 });

/**
 * Travertine of one house's own among the town's, for `travertine` and `mottledTravertine`. Spread it over the town uniforms in createCityMaterial.
 *
 * @example
 * import { travertineUniforms } from 'roamwright/rendering/towns/city-material.js';
 * const { uTravertine } = travertineUniforms({ hues: 0.2, veins: 0.4 }); // all of one quarry, its veins seen from afar
 * @param {Partial<typeof TRAVERTINE>} [look={}] What it does not name is as in {@link TRAVERTINE}.
 * @returns {object} The look as the shader reads it.
 */
export function travertineUniforms(look = {}) {
  const { hues, veins } = { ...TRAVERTINE, ...look };
  return { uTravertine: { value: new THREE.Vector2(hues, veins) } };
}

/**
 * What the light of a town does to all its materials, as uniforms that they share.
 *
 * @param {object} [o]
 * @param {THREE.Texture} [o.detail] The texture of {@link createCityDetail}; made if not given.
 * @param {number[]} [o.skylight=[1.5, 1.24, 0.96]] What `uSkylight` begins with: a narrow street's; near white where the place lies open to its sky.
 * @param {number[]} [o.covered=[0.62, 0.53, 0.44]] What `uCovered` begins with: a narrow street's; warmer where leaves or eaves hide a clear sky ({@link OPEN_PLACE}).
 * @param {number[]} [o.overcast] The same under a grey sky, for {@link coverUnderSky}: `covered` again unless given.
 * @param {Partial<typeof SETT_FANS>[]} [o.fans] How the setts are laid, as {@link settFans} takes them.
 * @param {Partial<typeof TRAVERTINE>} [o.travertine] How its sawn travertine is matched, as {@link travertineUniforms} takes it.
 * @returns {{ uDetail: object, uCovered: object, uLampMap: object, uLampRect: object, uLampColour: object, uGlowColours: object, uBeamMap: object, uBeamRect: object, uWet: object, uNight: object, uSpill: object, uGleam: object, uStreet: object, uStreetMap: object, uStreetRect: object,
 *   uGroundLoss: object, uMirror: object, uMirrorAt: object, uMirrorOn: object, uPolish: object, uPlain: object, uDamp: object, uIndoors: object, uSkyDark: object }} `uWet`: 0 dry
 *   to 1 in the rain; `uNight`: 0 by day to 1; `uSpill`: the share of its lamps' light that a street throws back (`lampSpillRead`, lamp-light.js), none unless set; `uGleam`: how many times as
 *   strongly a wet street mirrors by night, for a lamp is brighter by far than a picture holds, 1 unless set; `uLampMap` and `uLampRect`: the lamps' light over the ground (`lampTexels`,
 *   `lampMapTexture`), its red the street lamps' in the colour `uLampColour`, linear, its green, blue and alpha that of shop windows and
 *   of signs in the columns of `uGlowColours` (`glowTexels`); `uBeamMap` and `uBeamRect`: the lamps of what drives by
 *   (`street-beams.js`); `uStreet`: the height of
 *   the streets, metres, over which the lamps hang, and `uStreetMap` and `uStreetRect` how it changes on a hill (`street-heights.js`); `uMirror`, `uMirrorAt` and `uMirrorOn`: the street as wet
 *   ground mirrors it, the matrix from the world to that picture, and 1 while there is one (`city-wet-mirror.js`);
 *   `uPolish`: how smooth many feet and wheels have worn the ground, 0 to 1: so much of that picture it shows when it is dry, blurred;
 *   `uPlain`: 1 while the town is drawn for that picture, where nobody sees the grain of a wall or what stands in a room, and 0 else;
 *   `uDamp`: how much its ground shows of a day's use when it has not rained, 0 to 1: patches hosed or spilt that have not dried, gum and stains; none unless set;
 *   `uIndoors`: 1 for what stands under a roof, where walls are rubbed by chairs and shoes and no rain runs down them;
 *   `uSkyDark`: 0 by day to 1, for rooms alone, whose `uNight` stays 0: how dark the glass in their roofs is (`SKY_GLASS`, city-surface.js);
 *   `uUnglow`: what the sky's light on a wall turned away from a low sun is multiplied by besides, which takes the glow of the dusk out of it (`clears` of `CITY_AIR`);
 *   `uSkylight`: what the sky's light on walls and streets is multiplied by, by day: warm in narrow streets, where most of it comes off other fronts;
 *   `uGroundLoss`: the share of indirect daylight lost to shaded ground at a wall, linear RGB from `sky.env.groundLoss` (zero without a sky).
 *   The loss falls away over two storeys. In the first, the wall also screens the sky from the ground beside it. Returns and sunward faces keep their light.
 *   `uCovered`: what of that light is left by day where no sky is seen; by night it is a street's;
 *   the light of screens on the town's fronts, dark until there is some (`screenLightUniforms`), and the wide shadow of its houses (`sunShadeUniforms`).
 */
export function cityUniforms({
  detail = createCityDetail(),
  fans,
  travertine,
  skylight = [1.5, 1.24, 0.96],
  covered = STREET,
  overcast = covered,
} = {}) {
  const dark = darkMap();
  return {
    uDetail: { value: detail },
    ...settUniforms(fans),
    ...travertineUniforms(travertine),
    uLampMap: { value: dark },
    uLampRect: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLampColour: { value: new THREE.Vector3(...LAMPS) },
    uGlowColours: { value: new THREE.Matrix3().set(...GLOW_COLOURS) },
    uBeamMap: { value: dark },
    uBeamRect: { value: new THREE.Vector3(0, 0, 0) },
    uWet: { value: 0 },
    uNight: { value: 0 },
    uSpill: { value: 0 },
    uGleam: { value: 1 },
    ...streetHeightUniforms(),
    uMirror: { value: dark },
    uMirrorAt: { value: new THREE.Matrix4() },
    uMirrorOn: { value: 0 },
    uPolish: { value: 0 },
    uPlain: { value: 0 },
    uDamp: { value: 0 },
    uIndoors: { value: 0 },
    uSkyDark: { value: 0 },
    uSkylight: { value: new THREE.Vector3(...skylight) },
    uCovered: { value: new THREE.Vector3(...covered), clear: new THREE.Vector3(...covered), overcast: new THREE.Vector3(...overcast) },
    uGroundLoss: { value: new THREE.Color(0, 0, 0) },
    uUnglow: { value: new THREE.Vector3(1, 1, 1) },
    ...screenLightUniforms(),
    ...sunShadeUniforms(dark),
  };
}

/**
 * Gives what is hidden from the sky the light it has under the sky of the moment: call it once a frame where a town's uniforms follow the hour.
 *
 * @param {ReturnType<typeof cityUniforms>} uniforms
 * @param {{ r: number, b: number }} zenith The sky's colour overhead, linear (`sky.env.zenith`).
 */
export function coverUnderSky({ uCovered }, { r, b }) {
  const grey = Math.min(1, Math.max(0, (r / Math.max(b, 1e-5) - BLUE) / (GREY - BLUE)));
  uCovered.value.lerpVectors(uCovered.clear, uCovered.overcast, grey);
}

const relief = surfaceRelief({ height: 'cityHeight', strength: '(1.0 - uPlain)', fadeStart: '10.0', fadeEnd: '46.0' });

// How the film of water on the ground bends and draws out what it mirrors, as shares of the mirror's picture.
const RIPPLE = { puddle: 0.004, film: 0.022, spread: 0.3, calms: 0.05 }, // the bend, how much more each of the reads takes, less by the metre
  READS = 7,
  APART = 0.011; // up the picture, from one read to the next, where the film is thin

/** What of the mirror's picture the ground reads beside the place itself, for the mirror to know what it need not draw (`planar-reflection.js`):
 * the bend at a distance as the share it takes of a river's, and how far the reads are drawn out up and down. */
export const WET_GROUND_READS = Object.freeze({
  // half of the ripple either way, by the farthest read, on a picture two wide; a river's bend is a tenth of that
  bendAt: away => (RIPPLE.film * (1 + (READS - 1) * RIPPLE.spread)) / 0.1 / (1 + away * RIPPLE.calms),
  smear: 2 * APART * ((READS - 1) / 2) + 0.004,
});

const glslOf = number => number.toFixed(4);

/**
 * What the sky does not give a wall the houses opposite throw back, warmer and dimmer: the statement that says so to a shader after its lights, which knows `uSkylight`, `uCovered`, `uUnglow`, `uShadeSun` and `uNight`.
 *
 * @param {string} sky The share of the sky the point sees, as the shader knows it.
 * @param {number[] | null} [cloth=null] What a stretched cloth overhead makes of the light, where it is that which hides the sky (`createCityMaterial`).
 * @returns {string} Shader text.
 */
export const backLight = (sky, cloth = null) => /* glsl */ `{
    float open = ${sky} * (0.55 + 0.45 * ${sky});
    reflectedLight.indirectDiffuse *= mix(mix(${cloth ? throughCloth(cloth) : 'uCovered'}, vec3(${STREET.map(glslOf)}), uNight), vec3(1.0), open) * mix(uSkylight, vec3(1.1, 1.0, 0.88), uNight) * unglow(normalize(vLN));
  }`;

// The grain stays on each piece. A flood stands in the frame shared by all
// copies, so rotate the face and undo its stretch before measuring incidence.
const floodVaryings = /* glsl */ `
varying vec3 vFloodPosition, vFloodNormal;
`;
const floodVertex = {
  declarations: cityVertex.declarations + floodVaryings,
  assign:
    cityVertex.assign +
    /* glsl */ `
#ifdef USE_INSTANCING
  vFloodPosition = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  vFloodNormal = mat3(instanceMatrix) * (vLN / (iS * iS));
#else
  vFloodPosition = vL;
  vFloodNormal = vLN;
#endif
`,
};

// Use the finish rather than the span of a face: a single wall is often cut into narrow strips by windows.
const masonry = [
  'brick',
  'stone',
  'concrete',
  'render',
  'rubble',
  'precast',
  'granite',
  'travertine',
  'travertinePanels',
  'mottledTravertine',
  'honedTravertine',
  'slabPanels',
  'marble',
]
  .map(name => `kind == ${SURFACE[name]}`)
  .join(' || ');
const ABOVE_SHADOW = 7, // metres, about two storeys above the street
  FIRST_STOREY = 3;

// The light: less of the sky where houses hide it, what they throw back instead, and the lamps' by night; `floods`: the floodlights' besides.
const lightOf = (floods, cloth) => /* glsl */ `
#include <lights_fragment_end>
  {
    ${layTownShade('vL', 'normalize(vLN)')}
    ${backLight('citySky', cloth)}
    // The probe sees the street at a distance. Close to the foot, the wall's shadow
    // fills the view below it. A return sees sunlit ground and a covered corner has already lost its sky.
    if (uIndoors < 0.5 && abs(vLN.y) < 0.2 && vL.y - vStreet < ${glslOf(ABOVE_SHADOW)}) {
      int kind = int(vMade.x + 0.5);
      if (${masonry}) {
        float away = smoothstep(0.0, 0.45, -dot(vLN.xz, uShadeSun.xz));
        float height = vL.y - vStreet, exposed = away * citySky * citySky;
        float nearGround = 1.0 - smoothstep(0.0, ${glslOf(ABOVE_SHADOW)}, height);
        // The ground beside the wall sees less sky too. Bound this second loss by
        // the part common to all channels so it cannot tint the foot of the wall.
        float commonLoss = min(uGroundLoss.r, min(uGroundLoss.g, uGroundLoss.b));
        float screened = commonLoss * (1.0 - smoothstep(0.0, ${glslOf(FIRST_STOREY)}, height));
        reflectedLight.indirectDiffuse *= (1.0 - uGroundLoss * (exposed * nearGround)) * (1.0 - exposed * screened);
      }
    }
    // by night a roof lies over the lamps, and under a dark sky
    reflectedLight.indirectDiffuse *= 1.0 - 0.62 * uNight * step(0.7, vLN.y) * smoothstep(6.0, 14.0, vL.y - vStreet);
    // low over a wet street the houses are mirrored, not the sky
    float mirroredUp = reflect(normalize(vL - cameraPosition), normalize(vLN)).y;
    reflectedLight.indirectSpecular *= mix(0.2, 1.0, citySky * citySky) * (vLN.y > 0.9 ? mix(0.4, 1.0, cityWetness) : 1.0) * mix(0.3, 1.0, smoothstep(0.03, 0.5, abs(mirroredUp) + citySky - 0.75));
    if (uMirrorOn > 0.0 && vLN.y > 0.9 && max(cityWetness, uPolish) > 0.05) {
      // what stands along the street, drawn out downward by the film of water, clear in a puddle
      vec4 at = uMirrorAt * vec4(vL, 1.0); vec2 spot = at.xy / at.w; float away = length(vViewPosition), film = 1.0 - cityPool, gleam = mix(1.0, uGleam, uNight);
      vec2 ripple = (texture2D(uDetail, vL.xz * 0.9).rg - 0.5) * mix(${glslOf(RIPPLE.puddle)}, ${glslOf(RIPPLE.film)}, film) / (1.0 + away * ${glslOf(RIPPLE.calms)}); vec3 seen = vec3(0.0);
      for (int i = 0; i < ${READS}; i++) seen += min(texture2D(uMirror, clamp(spot + ripple * (1.0 + float(i) * ${glslOf(RIPPLE.spread)}) + vec2(0.0, (float(i) - ${glslOf((READS - 1) / 2)}) * ${glslOf(APART)} * film), 0.002, 0.998)).rgb, vec3(6.0));
      float facing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), share = min(1.0, gleam * mix(0.035, 1.0, pow(1.0 - facing, 5.0)));
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, seen / ${glslOf(READS)} * share * mix(0.5, 1.0, cityPool), max(cityWetness, uPolish) * uMirrorOn);
    }
    {
      // the screens on the fronts light what is round them by day and by night; metal and glazed stone mirror them, as a road does far off
      vec3 way = normalize(vLN), shine = reflect(normalize(vL - cameraPosition), way);
      reflectedLight.directDiffuse += diffuseColor.rgb * (1.0 - 0.7 * cityPool) * screenLightAt(vL + way * 0.3, way);
      float graze = 1.0 - abs(dot(normalize(vL - cameraPosition), way));
      reflectedLight.directSpecular += screenLightAt(vL + shine * 1.5, shine) * mix(vec3(0.03 + 0.25 * pow(graze, 5.0)), diffuseColor.rgb, metalnessFactor) * (1.0 - 0.7 * roughnessFactor);
    }
    if (uNight > 0.0) {
      vec3 way = normalize(vLN);
      vec4 glow = texture2D(uLampMap, (vL.xz + way.xz * 0.9 - uLampRect.xy) * uLampRect.zw);
      float height = max(0.0, vL.y - vStreet), low = exp(-height * 0.55), up = max(way.y, 0.0);
      float hangs = mix(0.62 * exp(-pow(max(0.0, height - 4.5) * 0.24, 2.0)), 1.0 - smoothstep(6.0, 8.5, height), smoothstep(0.0, 0.7, way.y)) * mix(1.0, 0.4, smoothstep(0.2, 0.9, -way.y)); // nothing falls up on a ledge over the lamps
      vec3 shone = uLampColour * glow.r * hangs + uGlowColours * glow.gba * mix(0.3, 1.0, up) * low;
      // head lamps lie low: they rake the road and wash what stands beside it
      if (uBeamRect.z > 0.0) {
        vec2 spot = (vL.xz + way.xz * 0.3 - uBeamRect.xy) * uBeamRect.z;
        if (abs(spot.x - 0.5) < 0.5 && abs(spot.y - 0.5) < 0.5) {
          vec4 beam = texture2D(uBeamMap, spot); float ends = smoothstep(0.5, 0.44, max(abs(spot.x - 0.5), abs(spot.y - 0.5)));
          shone *= 1.0 - min(beam.a, 0.9) * up * ends;
          shone += (vec3(2.6, 2.5, 2.25) * beam.r + vec3(3.4, 0.11, 0.06) * beam.g + vec3(2.4, 0.9, 0.06) * beam.b) * uLampColour.g * ${glslOf(1 / LAMPS[1])} * exp(-height * 0.9) * mix(0.7, 1.0, up) * ends;
        }
      }
      ${floods ? `shone += ${floods.light('vFloodPosition', 'normalize(vFloodNormal)')};` : ''}
      shone *= uNight;
      reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * (1.0 - 0.7 * cityPool) * (1.0 - 0.35 * cityWetness) * (shone + (vec3(0.13, 0.14, 0.2) * mix(0.5, 1.0, citySky) + lampSpillAt(vL, height, way)) * uNight);
      reflectedLight.directSpecular += shone * 0.012 * (1.0 - roughnessFactor);
    }
  }`;

/**
 * Makes one of the materials.
 *
 * @param {ReturnType<typeof cityUniforms>} uniforms What the town's materials share.
 * @param {object} [options]
 * @param {boolean} [options.over=false] For faces that lie on others, as paint on a road: drawn a hair nearer to the eye.
 * @param {readonly import('../light/flood-light.js').Flood[]} [options.floods] The floodlights that wash the surface by night. Place them in mesh coordinates. Each instance catches the light at its own position and angle.
 * @param {readonly number[] | null} [options.cloth=null] For what stands under a stretched, light cloth: red, green and blue, linear, that the cloth lets through or throws back of the
 *   light that falls on it. What is laid with `roofed` (geometry/builder/roofed-faces.js) then has the cloth's own even light in place of the sky it cannot see, whatever the sky's colour is.
 * @returns {THREE.MeshStandardMaterial} The material, for geometry with `aPaint`, `aAlong` and `aKind`.
 */
export function createCityMaterial(uniforms, { over = false, floods, cloth = null } = {}) {
  const flooded = floods && floodShader(floods);
  // both sides throw a shadow: the sunny side of a roof keeps the light from the foot of the wall behind it
  const parameters = { roughness: 1, metalness: 1, color: 0xffffff, shadowSide: THREE.DoubleSide };
  if (over) Object.assign(parameters, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const material = createProjectedMaterial(parameters, {
    cacheKey: `city-surface${flooded ? `-flooded-${floods.length}` : ''}${cloth ? `-cloth-${cloth}` : ''}`,
    uniforms: flooded ? { ...uniforms, ...flooded.uniforms } : uniforms,
    vertex: flooded ? floodVertex : cityVertex,
    declarations:
      projectedVaryings + cityDeclarations + screenLightRead + sunShadeRead + (flooded ? floodVaryings + flooded.declarations : ''),
    color: cityColour,
    normal: `float cityHeight = gH * cityStands * (1.0 - cityPool);${relief}${wornNormal}`,
    finish(shader) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(cityRough, 0.045, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cityMetal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vPaint.rgb * cityGlow * 3.4;')
        .replace('#include <lights_fragment_end>', lightOf(flooded, cloth));
    },
  });
  // where its corners say which edges are worn, and what their other numbers mean: read by tools/natural-forms.cjs
  Object.assign(material.userData, { wornMarks: 'aKind', surfaces: SURFACE, surfaceCount: SURFACES });
  return material;
}
