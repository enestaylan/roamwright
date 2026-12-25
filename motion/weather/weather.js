/**
 * Advance regional rain, dampness, dust and dawn mist for a world clock.
 *
 * @level world
 * @need weather that comes and goes
 * @module
 */

import { sstep, stepTowards } from '../../math/numbers/scalar.js';

/**
 * What a kind of spell does to the air. A spell that `wets` gathers cloud, then rains and dampens the ground; one that `gusts`
 * also raises the wind with its cloud; one that `dusts` raises a storm of dust instead of cloud.
 * @typedef {object} WeatherSpell
 * @property {boolean} [wets] - Gathers cloud and rain.
 * @property {boolean} [gusts] - Its wind rises with its cloud.
 * @property {boolean} [dusts] - Raises dust, not cloud.
 * @property {number} [gather] - Seconds its cloud takes to gather in full (the timings' `gather` if not given).
 */
/** The spells a region may name by default; a name not in the table is a plain rain. */
export const WEATHER_SPELLS = Object.freeze({
  rain: Object.freeze({ wets: true }),
  squall: Object.freeze({ wets: true, gusts: true, gather: 22 }),
  dust: Object.freeze({ dusts: true }),
});

/**
 * How long the weather takes to change, in seconds from nothing to full or back.
 * @typedef {object} WeatherTimes
 * @property {number} gather - Cloud gathering (under a minute).
 * @property {number} breakUp - Cloud breaking up, more slowly.
 * @property {number} rainStarts - Rain coming on, once the cloud is in.
 * @property {number} rainStops - Rain stopping, before the cloud breaks.
 * @property {number} dampens - The ground getting wet under rain.
 * @property {number} dries - The ground drying after it.
 * @property {number} mistTurns - The dawn mist following its curve.
 */
/** The default {@link WeatherTimes}. */
export const WEATHER_TIMES = Object.freeze({
  gather: 40,
  breakUp: 70,
  rainStarts: 14,
  rainStops: 8,
  dampens: 45,
  dries: 240,
  mistTurns: 6,
});

/** The weather of a land with none of its own, under a staged rain. */
const NO_WEATHER = Object.freeze({});

/**
 * Create an independent weather clock. The returned function advances the region’s
 * spell timer and writes atmospheric intensities into a caller-owned state object.
 * Keep that object between frames so cloud cover can build before rain and the
 * ground can dry after it stops. Changing the region identity restarts its timer.
 * @param {object} [options] - Weather timing and random source.
 * @param {() => number} [options.random] - Random stream in [0, 1). Supply a seeded generator for repeatable spell timing.
 * @param {number} [options.dawn] - Time of peak morning mist as a fraction of the day.
 * @param {number} [options.mistWidth] - Width of the dawn mist curve in fractions of a day.
 * @param {number} [options.fullReach] - Fraction of a local spell’s radius inside which it has full strength.
 * @param {number} [options.dustRise] - Seconds for storm dust to rise from zero to full strength.
 * @param {number} [options.dustSettle] - Seconds for storm dust to settle from full strength to zero.
 * @param {Partial<WeatherTimes>} [options.times] - How long cloud, rain, wet ground and mist take to change.
 * @param {Record<string, WeatherSpell>} [options.spells] - The spells a region may name ({@link WEATHER_SPELLS}).
 * @example
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { createWeather } from 'roamwright/motion/weather/weather.js';
 * import { createWind } from 'roamwright/motion/weather/wind.js';
 *
 * const updateWeather = createWeather({ random: mulberry32(42) });
 * const wind = createWind({ speed: 3 });
 * const state = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: -1 };
 * const coast = { spell: 'squall', every: [30, 60], lasts: [15, 25], mist: true };
 * function frame(elapsedSeconds, deltaSeconds, dayFraction) {
 *   updateWeather(state, deltaSeconds, dayFraction, { region: 'coast', weather: coast, x: 0, z: 0 });
 *   wind.update(elapsedSeconds, state.gust);
 * }
 * frame(1, 1, 0.25);
 * ```
 */
export function createWeather({
  random = Math.random,
  dawn: DAWN = 0.25,
  mistWidth: MIST_HOURS = 0.032,
  fullReach: SPELL_FADE = 0.55,
  dustRise: DUST_RISES = 18,
  dustSettle: DUST_SETTLES = 30,
  times = {},
  spells = WEATHER_SPELLS,
} = {}) {
  const { gather, breakUp, rainStarts, rainStops, dampens, dries, mistTurns } = { ...WEATHER_TIMES, ...times };
  const plainRain = WEATHER_SPELLS.rain;
  const clock = { land: null, on: false, next: 0 };
  const between = ([least, most]) => least + random() * (most - least);

  /**
   * @param {{wet: number, rain: number, damp: number, gust: number, dust: number, dustStorm: number, mist: number, storm?: number}} weatherState -
   *   Mutable intensities. Use storm = -1 for the region’s automatic cycle, or 0–1 to override the spell strength.
   * @param {number} deltaSeconds - Seconds since the previous update.
   * @param {number} hour - Fraction of one day, from 0 to 1.
   * @param {object} location - Observer and region for this frame.
   * @param {unknown} location.region - Stable identity for the current region.
   * @param {{spell?: string, every?: [number, number], lasts?: [number, number], mist?: boolean, reach?: number, x?: number, z?: number} | null} location.weather -
   *   Set spell to one of the spells' names (rain, squall or dust by default) and supply minimum/maximum seconds in every and lasts.
   *   For a local spell, set its centre (x, z) and reach in world units. Null clears the weather.
   * @param {number} location.x - Observer’s world X.
   * @param {number} location.z - Observer’s world Z.
   * @param {boolean} [location.running] - Advance the spell timer while true.
   * @param {boolean} [location.quiet] - Suppress spells and dawn mist while true.
   * @param {number} [location.ambientDust] - Local background dust intensity.
   * @param {number} [location.rain] - Staged rain, 0–1: rain a story calls for, whatever the region's spells or quiet say,
   *   and even where the region has no weather. Cloud and rain come on together, without waiting for each other.
   * @param {number} [location.rainComes] - Seconds the staged rain takes to come on fully; 0 brings it at once, the ground wet too.
   */
  function updateWeather(
    weatherState,
    deltaSeconds,
    hour,
    { region, weather: regionWeather, x, z, running = true, quiet = false, ambientDust = 0, rain: staged = 0, rainComes = 3 },
  ) {
    if (!regionWeather && staged > 0) regionWeather = NO_WEATHER; // a staged rain falls even where the land has none of its own
    if (!regionWeather) {
      weatherState.wet = weatherState.rain = weatherState.damp = weatherState.gust = weatherState.dustStorm = weatherState.mist = 0;
      weatherState.dust = ambientDust;
      return;
    }
    if (clock.land !== region) {
      // a land just come to: its first spell is a while off
      clock.land = region;
      clock.on = false;
      clock.next = regionWeather.spell ? between(regionWeather.every) * (0.5 + 0.5 * random()) : 0;
    }
    if (regionWeather.spell && running) {
      clock.next -= deltaSeconds;
      if (clock.next <= 0) {
        clock.on = !clock.on;
        clock.next = between(clock.on ? regionWeather.lasts : regionWeather.every);
      }
    }
    let spell = !regionWeather.spell || quiet ? 0 : weatherState.storm >= 0 ? weatherState.storm : clock.on ? 1 : 0;
    if (spell && regionWeather.reach)
      spell *= sstep(regionWeather.reach, regionWeather.reach * SPELL_FADE, Math.hypot(x - regionWeather.x, z - regionWeather.z));
    const kind = regionWeather.spell ? (spells[regionWeather.spell] ?? plainRain) : plainRain,
      dusty = !!kind.dusts,
      wetGoal = dusty || !kind.wets ? 0 : spell,
      raining = wetGoal > 0.5 && weatherState.wet > 0.75;
    const { wet: wasWet, rain: wasRain } = weatherState;
    // clouds gather (a squall's sooner) and break up more slowly; the rain waits for the cloud, and stops before it breaks
    weatherState.wet = stepTowards(
      weatherState.wet,
      wetGoal,
      deltaSeconds / (wetGoal > weatherState.wet ? (kind.gather ?? gather) : breakUp),
    );
    weatherState.rain = stepTowards(weatherState.rain, raining ? 1 : 0, deltaSeconds / (raining ? rainStarts : rainStops));
    if (staged > 0) {
      // a story's rain: the cloud and the rain come on together, in rainComes seconds or at once
      const step = rainComes > 0 ? deltaSeconds / rainComes : 1;
      weatherState.wet = Math.max(weatherState.wet, stepTowards(wasWet, staged, step));
      weatherState.rain = Math.max(weatherState.rain, stepTowards(wasRain, staged, step));
      if (rainComes <= 0) weatherState.damp = Math.max(weatherState.damp, staged);
    }
    weatherState.damp = stepTowards(
      weatherState.damp,
      weatherState.rain > 0.3 ? 1 : 0,
      deltaSeconds / (weatherState.rain > 0.3 ? dampens : dries),
    );
    weatherState.gust = kind.gusts ? weatherState.wet : 0;
    // dust: the storm's, what the viewer stands in already (local airborne dust), or a scene's own
    weatherState.dustStorm = stepTowards(
      weatherState.dustStorm,
      dusty ? spell : 0,
      deltaSeconds / (dusty && spell > weatherState.dustStorm ? DUST_RISES : DUST_SETTLES),
    );
    weatherState.dust = Math.max(weatherState.dustStorm, ambientDust);
    const clear = (1 - weatherState.wet) * (1 - weatherState.dust),
      apart = (hour - DAWN) / MIST_HOURS;
    weatherState.mist = stepTowards(
      weatherState.mist,
      regionWeather.mist && !quiet ? Math.exp(-apart * apart) * clear : 0,
      deltaSeconds / mistTurns,
    );
  }
  return updateWeather;
}
