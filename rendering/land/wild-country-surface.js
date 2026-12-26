/**
 * The country of `geometry/land/wild-country.js` as a ground shader draws it, pixel by pixel from the same numbers: the lush and the parched
 * reaches of its ground, its woods with their crowns, and, where a land is farmed, its farms: bent fields in strips between hedges,
 * gathered in some reaches and missing in others. For ground that has no map of its own, as past the edge of a land. Every part fades
 * into its own mean before a pixel grows too wide for it, so nothing shimmers and nothing changes as the eye climbs. Where a pixel is as
 * wide as a point of the country's map, the whole of it is read there, drawn already.
 *
 * ```js
 * const country = createWildCountry({ noise: createNoise(7) }),
 *   tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
 *   glsl = wildCountryGLSL({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
 * ```
 *
 * @level matter
 * @need woods, heath and farms on ground too far off for anything to stand on it
 * @module
 */

import { SRGB2LIN } from '../../math/numbers/color.js';
import { glslFloat as float } from '../gpu/glsl-literal.js';
import { worldNoiseGLSL } from '../materials/world-noise-glsl.js';

/** The farms of a wild country, in metres and shares. */
export const WILD_FARMS = Object.freeze({
  /** Metres to a farmed reach, and how much of the open ground lies in one. */
  reach: 1300,
  share: 0.5,
  /** A field between its hedges, along and across, and how far its lines bend over how many metres. */
  field: Object.freeze([260, 190]),
  bend: Object.freeze([90, 420]),
  /** How many of the fields in a farmed reach are worked, the least and most strips in one, and metres from a hedge's middle to its side. */
  worked: 0.78,
  strips: Object.freeze([2, 6]),
  hedge: 1.7,
  /** The tones of a strip, sRGB, each as likely as another. */
  crops: Object.freeze([
    Object.freeze([112, 98, 74]),
    Object.freeze([164, 148, 104]),
    Object.freeze([94, 110, 66]),
    Object.freeze([110, 120, 74]),
    Object.freeze([144, 134, 90]),
  ]),
  /** The hedges, sRGB. */
  hedges: Object.freeze([48, 62, 36]),
});

const linear = rgb => `vec3(${rgb.map(c => SRGB2LIN[Math.round(c)].toFixed(4)).join(', ')})`;

/** Points to a side of a country's map (`wild-country-map.js`). */
export const WILD_MAP_POINTS = 720;
/** The middle of the map that is drawn a second time, with its points as much closer together: the share of its sides. */
export const WILD_MAP_NEAR = 0.5;
const SUITS = 3; // how far to either side of a wood's least the map tells how well a place suits one

// The two slow noises of a farmed reach.
const reachGLSL = (seed, farm) =>
  `clamp(fieldNoise(at / ${float(farm.reach)}, ${seed + 12}) + 0.16 * (fieldNoise(at / ${float(farm.reach / 6)}, ${seed + 13}) - 0.5), 0.0, 1.0)`;
const chanceGLSL = (seed, [metres, counts], i) => `(fieldNoise(at / ${float(metres)}, ${seed + i}) - 0.5) * ${float(counts)}`;
// What decides a wood: its patches and the lobes and tatters of its edge, each with its place among the noises. The map holds those it
// has points enough for, about three to a noise; the shader works out the rest.
function chancesOf({ patches, edge }, reach) {
  const all = [...patches, ...edge].map((chance, i) => ({ chance, i })),
    wide = ([metres]) => metres >= (5.6 * reach) / WILD_MAP_POINTS;
  return { mapped: all.filter(({ chance }) => wide(chance)), fine: all.filter(({ chance }) => !wide(chance)) };
}
/** Points to a side of the grain (`wild-country-map.js`), chance itself, that the finest of a country is drawn from. */
export const WILD_GRAIN_POINTS = 256;

const FULL = 2; // how much brighter a drawn country is kept in its map, whose tones are all dark
const READ_FROM = [0.4, 0.65]; // the share of a map's point a pixel spans from where the drawn country is read, and where nothing else is

/**
 * The program that draws the slow layer of a country's map (`wild-country-map.js`): in red how lush the ground lies, in green how well it suits a wood, in
 * blue how far it lies in a farmed reach, in alpha the bend of its fields' lines one way (the other way they bend by the blue).
 * @param {object} options
 * @param {{ least: number, look: import('../../geometry/land/wild-country.js').WILD_COUNTRY }} options.country - What `createWildCountry` made.
 * @param {number} options.worldSeed - The seed of its noise.
 * @param {Partial<typeof WILD_FARMS> | null} [options.farms] - Its farms, as the ground's shader has them; none without.
 * @param {{ centre: [number, number], reach: number }} options.map - The square it covers, in metres.
 * @returns {string} The GLSL of the fragment program.
 */
export function wildCountryMapGLSL({ country: { least, look }, worldSeed, farms = null, map: { centre, reach } }) {
  const { swells, lush, seed } = look,
    farm = farms && { ...WILD_FARMS, ...farms };
  return /* glsl */ `precision highp float; precision highp int;
      ${worldNoiseGLSL(worldSeed)}
      void main() {
        vec2 at = vec2(${float(centre[0])}, ${float(centre[1])}) + (gl_FragCoord.xy * ${float(2 / WILD_MAP_POINTS)} - 1.0) * ${float(reach)};
        float hollow = 0.5 - fieldFbm(at / ${float(swells.across)}, ${swells.octaves}, ${swells.seed});
        float lies = hollow * ${float(lush.hollow)} + (fieldFbm(at / ${float(lush.soil)}, 2, ${seed + 8}) - 0.5) * ${float(lush.counts)};
        float suits = hollow * ${float(swells.counts)} + ${chancesOf(look, reach)
          .mapped.map(({ chance, i }) => chanceGLSL(seed, chance, i))
          .join(' + ')} - ${float(least)};
        float farmed = ${farm ? reachGLSL(seed, farm) : '0.0'};
        float bend = ${farm ? `fieldNoise(at / ${float(farm.bend[1])}, ${seed + 14})` : '0.5'};
        gl_FragColor = vec4(0.5 + 0.5 * lies, 0.5 + suits * ${float(0.5 / SUITS)}, farmed, bend);
      }`;
}

/**
 * The program that draws another layer of the map, the country itself as a pixel as wide as a point of it sees it: in red, green and
 * blue the root of what it adds to the ground, in alpha how much of the ground's own colour it leaves.
 * @param {object} options - What {@link wildCountryGLSL} asks.
 * @param {number} [share] - How much of the map's sides the layer covers, round its middle.
 * @returns {string} The GLSL of the fragment program; it reads the slow layer and the grain.
 */
export function wildCountryDrawnGLSL(options, share = 1) {
  const { centre } = options.map,
    reach = options.map.reach * share,
    point = (2 * reach) / WILD_MAP_POINTS;
  return /* glsl */ `precision highp float; precision highp int; precision highp sampler2DArray;
      ${wildCountryGLSL(options)}
      void main() {
        vec2 at = vec2(${float(centre[0])}, ${float(centre[1])}) + (gl_FragCoord.xy * ${float(2 / WILD_MAP_POINTS)} - 1.0) * ${float(reach)};
        vec4 drawn = vec4(0.0);
        for (int i = 0; i < 4; i++) drawn += 0.25 * wildCountryOver(at + (vec2(i & 1, i >> 1) - 0.5) * ${float(point / 2)}, ${float(point / 2)}, 1.0);
        float dither = (fieldHash(int(gl_FragCoord.x), int(gl_FragCoord.y), 5) - 0.5) / 255.0;
        gl_FragColor = vec4(sqrt(drawn.rgb * ${float(FULL)}) + dither, drawn.a);
      }`;
}

/**
 * The shader's part.
 * @param {object} options
 * @param {{ least: number, look: import('../../geometry/land/wild-country.js').WILD_COUNTRY }} options.country - What `createWildCountry` made.
 * @param {number} options.worldSeed - The seed of its noise.
 * @param {{ lush: number[], dry: number[], floor: number[], canopy?: number[], strength: number }} options.tones - The ground's tones where
 *   it lies lush and parched and under its woods, and its woods' crowns from above (the floor's if none), sRGB, and how far the first two take the place of its own (0 to 1).
 * @param {(at: string) => string} [options.bare] - GLSL for how much less a wood's ground lies at the `vec2` `at` (the page's `bare`).
 * @param {(at: string) => string} [options.settled] - GLSL for how far farms may lie at the `vec2` `at`, 0 to 1.
 * @param {Partial<typeof WILD_FARMS> | null} [options.farms] - Its farms, as changes to {@link WILD_FARMS}; none without.
 * @param {{ centre: [number, number], reach: number }} options.map - The square its map covers (`wild-country-map.js`), in metres.
 * @returns {string} GLSL that declares `uniform sampler2DArray uWildMap`, `uniform sampler2D uWildGrain` and `vec3 wildCountry(vec2 at, vec3 ground, float px, float farmed)`: the ground's colour at world X and
 *   Z `at`, in linear light, `ground` its own, `px` the metres a pixel spans and `farmed` how much of its farms lies there, 0 to 1.
 */
export function wildCountryGLSL({
  country: { least, look },
  worldSeed,
  tones,
  bare = () => '0.0',
  settled = () => '1.0',
  farms = null,
  map: { centre, reach },
}) {
  const { seed, thins } = look,
    { fine } = chancesOf(look, reach),
    farm = farms && { ...WILD_FARMS, ...farms },
    ragged = fine.reduce((sum, { chance: [, counts] }) => sum + counts / 2, 0), // how far the edge's tatters may move it
    widest = Math.max(1, ...fine.map(({ chance: [metres] }) => metres)),
    point = (2 * reach) / WILD_MAP_POINTS,
    laid = (tone, share) => `over = mix(over, vec4(${tone}, 0.0), ${share});`, // a tone laid over what is there, and over the ground
    near = reach * WILD_MAP_NEAR,
    offMiddle = at => `(${at} - vec2(${float(centre[0])}, ${float(centre[1])}))`;
  const FARMS = farm
    ? /* glsl */ `
        farmed *= (${settled('at')}) * smoothstep(${float(0.5 + (0.5 - farm.share) * 0.5)} - 0.03, ${float(0.5 + (0.5 - farm.share) * 0.5)} + 0.03, slow.b);
        if (farmed > 0.0 && wood < 1.0) { // under a closed wood no field is seen
          vec2 bend = slow.ab; // one way by a noise of its own, the other by the farmed reach's, wide and at hand
          vec2 plan = (at + (bend - 0.5) * ${float(2 * farm.bend[0])}) / vec2(${float(farm.field[0])}, ${float(farm.field[1])});
          ivec2 id = ivec2(floor(plan)); vec2 within = plan - floor(plan);
          vec3 draw = fract(fieldHash(id.x, id.y, ${seed + 16}) * vec3(1.0, 61.0, 3571.0)); // three chances of a field from one
          float strips = floor(mix(${float(farm.strips[0])}, ${float(farm.strips[1] + 1)}, draw.x));
          bool turned = draw.y > 0.62;
          float acrossIt = (turned ? within.x : within.y) * strips, strip = floor(acrossIt);
          float stripWide = (turned ? ${float(farm.field[0])} : ${float(farm.field[1])}) / strips;
          float told = 1.0 - smoothstep(stripWide * 0.3, stripWide * 0.8, px);
          vec3 crop = ${linear([0, 1, 2].map(c => farm.crops.reduce((sum, rgb) => sum + rgb[c], 0) / farm.crops.length))}; // the strips' mean
          if (told > 0.0) {
            float drawn = fieldHash(id.x * 7 + int(strip), id.y, ${seed + 18}), pick = drawn * ${float(farm.crops.length)};
            vec3 own = ${farm.crops.map((c, i) => (i < farm.crops.length - 1 ? `pick < ${float(i + 1)} ? ${linear(c)} : ` : linear(c))).join('')};
            crop = mix(crop, own * (0.86 + 0.28 * fract(drawn * 61.0)), told);
          }
          float worked = step(draw.z, ${float(farm.worked)});
          ${laid('crop', 'farmed * worked * 0.8')}
          vec2 side = min(within, 1.0 - within) * vec2(${float(farm.field[0])}, ${float(farm.field[1])});
          float d = min(side.x, side.y);
          if (d < ${float(farm.hedge * 1.55)} + 0.5 * px) { // a hedge has its gaps, and is a row of bushes: broader and thinner from one to the next
            float grown = smoothstep(0.2, 0.42, wildGrain(at, 26.0, px)) * (px < 2.5 ? mix(0.45 + 1.1 * wildGrain(at + 71.0, 4.5, px), 1.0, smoothstep(0.8, 2.5, px)) : 1.0);
            float half1 = ${float(farm.hedge)} * grown;
            float cover = clamp((min(d + 0.5 * px, half1) - max(d - 0.5 * px, -half1)) / max(px, 1e-3), 0.0, 1.0);
            ${laid(linear(farm.hedges), 'cover * farmed')}
          }
        }`
    : '';
  return /* glsl */ `${worldNoiseGLSL(worldSeed)}
      uniform highp sampler2DArray uWildMap; uniform sampler2D uWildGrain;
      // chance, so many metres from one of its points to the next, 0 to 1, going over into its mean before a pixel is wider than that
      float wildGrain(vec2 at, float metres, float px) {
        vec2 p = at / metres, i = floor(p), u = p - i;
        return textureLod(uWildGrain, (i + u * u * (3.0 - 2.0 * u) + 0.5) * ${float(1 / WILD_GRAIN_POINTS)}, log2(max(2.0 * px / metres, 1.0))).r;
      }
      // the country over a ground of any colour: what it adds, and in alpha how much of the ground's own it leaves
      vec4 wildCountryOver(vec2 at, float px, float farmed) {
        vec2 place = ${offMiddle('at')} * ${float(0.5 / reach)} + 0.5; float mip = log2(max(px, 1e-3) * ${float(1 / point)});
        vec4 slow = textureLod(uWildMap, vec3(place, 0.0), mip), over = vec4(0.0, 0.0, 0.0, 1.0);
        float lies = slow.r * 2.0 - 1.0;
        ${laid(`lies > 0.0 ? ${linear(tones.lush)} : ${linear(tones.dry)}`, `abs(lies) * ${float(tones.strength)}`)}
        float suits = (slow.g - 0.5) * ${float(2 * SUITS)} - ${bare('at')}, close = ${float(thins)} + 0.02 * px;
        // the tatters of its edge, where they can still tell a wood from the open and while a pixel shows them
        if (abs(suits - 0.5 * close) < ${float(ragged)} + 0.5 * close && px < ${float(widest)})
          suits += ${fine.map(({ chance: [metres, counts], i }) => `(wildGrain(at + ${float(37 * i)}, ${float(metres)}, px) - 0.5) * ${float(counts)}`).join(' + ') || '0.0'};
        float wood = smoothstep(0.0, close, suits);
        ${FARMS}
        if (wood > 0.0) {
          // near by it is the floor its trees stand on; from high up, where no trunk is told, the crowns over it, each lit on its top and
          // dark at its rim, and duller or brighter by the stand
          float crown = px < 6.0 ? wildGrain(at, 7.0, px) : 0.5, stand = 0.78 + 0.44 * wildGrain(at + 13.0, 41.0, px);
          vec3 canopy = ${linear(tones.canopy ?? tones.floor)} * mix(0.3 + 1.4 * crown, 1.0, smoothstep(2.0, 6.0, px)) * stand;
          ${laid(`mix(${linear(tones.floor)} * stand, canopy, smoothstep(0.12, 0.6, px))`, 'wood * 0.92')}
        }
        return over;
      }
      vec3 wildCountry(vec2 at, vec3 ground, float px, float farmed) {
        // the drawn country, but where fewer farms lie than were drawn: from the middle's closer points as far as those go
        vec2 off = ${offMiddle('at')}; float aside = max(abs(off.x), abs(off.y));
        float wide = px / mix(${float(point * WILD_MAP_NEAR)}, ${float(point)}, smoothstep(${float(near * 0.9)}, ${float(near)}, aside));
        float far = farmed < 1.0 ? 0.0 : smoothstep(${float(READ_FROM[0])}, ${float(READ_FROM[1])}, wide);
        vec4 over = far < 1.0 ? wildCountryOver(at, px, farmed) : vec4(0.0);
        if (far > 0.0) {
          vec3 read = aside < ${float(near)} ? vec3(${float(0.5 / near)}, ${float(1 / (point * WILD_MAP_NEAR))}, 2.0) : vec3(${float(0.5 / reach)}, ${float(1 / point)}, 1.0);
          vec4 drawn = textureLod(uWildMap, vec3(off * read.x + 0.5, read.z), log2(px * read.y));
          over = mix(over, vec4(drawn.rgb * drawn.rgb * ${float(1 / FULL)}, drawn.a), far);
        }
        return ground * over.a + over.rgb;
      }`;
}

/**
 * The step that lays the country over a ground's `diffuseColor`, whose own colour stands at each corner and has been worked over by a grain
 * already: the country's light and dark take that grain with them.
 * @param {object} [names]
 * @param {string} [names.at] - GLSL for world X and Z, a `vec2`.
 * @param {string} [names.ground] - GLSL for the ground's own colour before its grain, a `vec3` in linear light.
 * @param {string} [names.farmed] - GLSL for how much of its farms lies there, 0 to 1.
 * @returns {string} The GLSL, after {@link wildCountryGLSL}'s declarations.
 */
export const wildCountryOverGrainGLSL = ({ at = 'vWP.xz', ground = 'vColor.rgb', farmed = '1.0' } = {}) => `/* glsl */
      diffuseColor.rgb *= wildCountry(${at}, ${ground}, length(fwidth(${at})), ${farmed}) / max(${ground}, vec3(1e-3));`;
