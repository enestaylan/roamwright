/**
 * The light of a town of today under its world's own sky, at any hour and in any weather: when its lamps burn, how much daylight falls in
 * at a window and lies on the house over the way, which windows are alight, how wet the streets are, and what panes and cars mirror. It
 * reads all of it from the sky, so a town has no hours of its own to set.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   glassUniforms = cityGlassUniforms(uniforms, null),
 *   sky = createWorldSky({ scene, camera, renderer, hour: 17 }), // or the `sky` of a `createWorld`
 *   air = createCityAir({ sky, uniforms: glassUniforms });
 * air.update(); // each frame, after the sky's own
 * ```
 *
 * @level world
 * @need the light of a town of today under a world's own sky, at any hour and in any weather
 * @cost a few sums a frame; and a picture of the sky, 512 x 256 points, whenever the sky has changed enough to be seen
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { lampsAt } from '../light/lamp-light.js';
import { awakeAt } from './city-glass.js';

/**
 * How a town takes its sky's light. `front`: the colour of its house fronts, on the whole, linear; `open`: the share of a front that stands
 * in the sun and not in a neighbour's shade; `inside`: how bright a room by a window looks against the light before it; `shut`: how much
 * of that is lost to the eye by night, beside the lamps; `lamps`: the share of a street lamp's light that lies on the fronts. `shade`: how much more of the
 * sky's light by day everything has that stands between its fronts, for they throw it to and fro (`env.fill` of the sky), and `dull`: as much
 * again under a closed cloud, when the eye opens. `skylight`: what the sky's own light on walls and roofs is multiplied by, by day: warm where it comes off other fronts down in
 * narrow streets, near to white or blue for a city of towers one looks at from above, whose shaded sides see the open sky. `window`: how far up the sky the light comes
 * from that falls in at a window, from the horizon (0) to over one's head (1), and `opposite`: that on the fronts that a pane mirrors. The higher, the bluer both are when
 * the sun is low. `clears`: how far (0 to 1) whatever is turned away from a low sun loses the colour of its glow and stands in the blue of the sky overhead: 0 in a narrow
 * street, where all is thrown to and fro, near to 1 among towers. `spill`: the share of what lamps and shop windows lay on a street that comes back up from it and off
 * its fronts, by which nothing between two lamps is black; `gleam`: how many times as strongly a wet street
 * mirrors by night, and `rooms`: how many times as bright as by day a lit room looks then; `lampColour`: the colour and strength of the street lamps, linear, if not as the town's
 * uniforms have it.
 */
export const CITY_AIR = Object.freeze({
  front: Object.freeze([0.5, 0.43, 0.36]),
  open: 0.6,
  inside: 1.5,
  shut: 0.6,
  lamps: 0.0045,
  shade: 2,
  dull: 2,
  skylight: Object.freeze([1.5, 1.24, 0.96]),
  window: 0.35,
  opposite: 0,
  clears: 0,
  spill: 0.7,
  gleam: 1,
  rooms: 1.35,
  lampColour: null,
});

/**
 * The night sky over a great town, for `palette` of the world's sky: its lamps light the haze low down, and by rain the whole cloud, so
 * that behind the roofs it is never black.
 *
 * ```js
 * import { GLOW_OVER_TOWN } from 'roamwright/rendering/towns/city-air.js';
 *
 * const sky = { hour: 21, palette: GLOW_OVER_TOWN }; // as `createWorld` takes it
 * ```
 */
export const GLOW_OVER_TOWN = Object.freeze({
  nightHor: Object.freeze([0.044, 0.042, 0.054]),
  ovNight: Object.freeze([0.15, 0.122, 0.112]),
});

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const PALE = 0.56, // of the sky's blue overhead is white by the time it lies on a wall
  NIGHTLY = 0.4, // of the clearing is gone when it is quite dark
  LOW = [0.12, 0.42], // the sine of the sun's height up to which it glows, and from which it does no more
  ROAD = 0.18, // the share of the sun's light a street throws back
  SUN_ON_WATER = 0.3, // of its strength
  NOON = 12; // the count of a night's hours goes on past midnight, to where no window's light is seen

const EVENING = [6, 17]; // before the first hour and after the second it is night to those who stay up
// Who is up as everywhere, but for those who are always up by night.
const awakeWith = late => (hour, out) => {
  awakeAt(hour, out);
  if (hour < EVENING[0] || hour > EVENING[1]) for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i], late);
  return out;
};

/**
 * Joins a town to its sky.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('../world/world-sky.js').createWorldSky>} options.sky The world's sky.
 * @param {object} options.uniforms What its windows share (`cityGlassUniforms`), which holds what its walls and streets do; for a town
 *   without windows or cars, `cityUniforms` alone.
 * @param {number} [options.late=0] The share of its rooms, 0 to 1, that is alight all night at the least: a town that does not sleep.
 * @param {(hour: number, out: number[]) => number[]} [options.awake] The share of homes and of offices alight at an hour, 0 to 24, as
 *   {@link rendering/towns/city-glass!awakeAt | awakeAt} gives it: a town that never sleeps, or one that goes to bed with the sun, says so here.
 * @param {(darkness: number) => number} [options.lampsBurn] How brightly the lamps burn, 0 to 1, when it is so dark, 0 by day to 1.
 * @param {Partial<typeof CITY_AIR>} [options.light] Figures over {@link CITY_AIR}.
 * @param {number} [options.mirrored=512] Points across the picture of the sky in its panes and cars.
 * @returns {{ update: () => void, isDark: () => boolean, water: { sun: object, colour: object, horizon: number[], zenith: number[], rain: number } }}
 *   `isDark`: whether cars have their lamps on; `water`: the hour as `createCityRiver`'s `light` takes it, kept up to date in place.
 */
export function createCityAir({ sky, uniforms, late = 0, awake = awakeWith(late), lampsBurn = lampsAt, light = {}, mirrored = 512 }) {
  const {
      front,
      open,
      inside,
      shut,
      lamps,
      shade,
      dull,
      skylight,
      window: into,
      opposite,
      clears,
      spill,
      gleam,
      rooms,
      lampColour,
    } = { ...CITY_AIR, ...light },
    { env, sun } = sky,
    { uNight, uWet, uDaylight, uFacing, uFacingSun, uHour, uAwake, uSkyMap, uLampColour, uSpill, uGleam, uRooms } = uniforms,
    water = { sun: env.lightDir, colour: sun.color.clone(), horizon: [0, 0, 0], zenith: [0, 0, 0], rain: 0 };
  const clear = [1, 1, 1],
    shone = [0, 0, 0]; // the sun's colour, for the sums
  uniforms.uSkylight.value.fromArray(skylight);
  uSpill.value = spill;
  uGleam.value = gleam;
  if (uRooms) uRooms.value = rooms;
  if (lampColour) uLampColour.value.fromArray(lampColour);
  if (uSkyMap) uSkyMap.value = sky.skyPicture(mirrored);

  function update() {
    const night = lampsBurn(1 - clamp(env.day, 0, 1)),
      low = env.horizon.toArray(water.horizon),
      above = env.zenith.toArray(water.zenith),
      sunlight = sun.color.toArray(shone),
      up = clamp(env.lightDir.y, 0, 1),
      given = sky.lightOfSky(),
      // fronts face every way: the mean of the sun's light over them all, and what the road throws up at them
      onFronts = (sun.intensity / Math.PI) * ((Math.sqrt(1 - up * up) / Math.PI) * open + up * ROAD * 0.5),
      straight = (sun.intensity / Math.PI) * Math.sqrt(1 - up * up) * open;
    env.fill = shade * (1 + (dull - 1) * env.wet);
    uNight.value = night;
    uWet.value = env.damp;
    water.colour.copy(sun.color).multiplyScalar(sun.intensity * SUN_ON_WATER);
    water.rain = env.rain;
    uniforms.uShadeSun.value.copy(env.lightDir);
    if (env.groundLoss) uniforms.uGroundLoss.value.copy(env.groundLoss);
    else uniforms.uGroundLoss.value.setRGB(0, 0, 0);
    // by day the sky is blue all round: there is a glow to take out while the sun is low
    const glows = 1 - clamp((up - LOW[0]) / (LOW[1] - LOW[0]), 0, 1);
    // the sky's light as a wall has it from all round, against the same strength of what comes from overhead
    const [round, over] = [luminance(low) * 0.6 + luminance(above) * 0.4, luminance(above)];
    for (let i = 0; i < 3; i++) {
      const pure = ((above[i] * (1 - PALE) + over * PALE) * round) / Math.max(over, 1e-5),
        ratio = pure / Math.max(low[i] * 0.6 + above[i] * 0.4, 1e-5);
      clear[i] = 1 + (ratio - 1) * clears * glows * (1 - night * night * NIGHTLY);
    }
    uniforms.uUnglow.value.fromArray(clear);
    if (!uFacing) return;
    for (let i = 0; i < 3; i++) {
      const facing =
        front[i] * (sunlight[i] * onFronts + (low[i] + (above[i] - low[i]) * opposite) * clear[i] * given * 0.5) +
        uLampColour.value.getComponent(i) * lamps * night;
      uFacing.value[i] = facing;
      uFacingSun.value[i] = front[i] * sunlight[i] * straight;
      uDaylight.value[i] = ((low[i] + (above[i] - low[i]) * into) * clear[i] * given + facing * 0.5) * inside * (1 - shut * night);
    }
    const hour = sky.getHour();
    uHour.value = hour < NOON ? hour + 24 : hour;
    awake(hour, uAwake.value);
  }
  update();
  return { update, isDark: () => uNight.value > 0.5, water };
}
