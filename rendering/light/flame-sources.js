/**
 * What gives light by burning: candles, lamps, torches, hearths and fires, each with its colour, strength and flicker, for the few
 * real lights a scene can afford.
 *
 * ```js
 * const { sourceOf, flicker } = createFlameSources(),
 *   hearth = sourceOf(createFireSite({ x: 0, y: 0.4, z: 0, size: 0.6 }), 'fire', 0.5);
 * flicker(hearth, 3.2); // how bright it is just then
 * ```
 *
 * @level part
 * @need a candle, a lantern, a torch or a hearth that gives light
 * @module
 */
import { turnedAbout } from '../../math/plane/turned.js';

/**
 * What a kind of small light is: its linear colour, its strength at night in candela, the share of that it keeps by day, how
 * it flickers (0 steady, 1 a fire, 2 a lantern's wick) and whether it lays a pool on the ground where no real light lights it
 * (`createFirePools`). A world passes its own table to `createFlameSources` to add kinds of its own.
 */
export const FLAME_KINDS = {
  fire: { col: [1, 0.54, 0.23], power: 60, day: 0.13, flicker: 1, pool: true },
  brazier: { col: [1, 0.5, 0.2], power: 40, day: 0.1, flicker: 1, pool: true },
  lantern: { col: [1, 0.68, 0.36], power: 7, day: 0, flicker: 2, pool: false },
  glow: { col: [0.7, 0.75, 1], power: 40, day: 1, flicker: 0, pool: false }, // a steady light that is as strong by day
  flash: { col: [0.7, 0.75, 1], power: 40, day: 0.15, flicker: 0, pool: false }, // a brief burst: by day the sun all but drowns it
};

/**
 * Makes the records `createLightBudget` chooses among, one of one shape for every fire, brazier, lantern and flash that lights
 * what is round it. A site (any object with x, y, z in metres) says its kind and, if it wants, its strength (`light`: a number
 * of `lightUnit`s; a fire is otherwise as strong as its flames are big, by `size`), its height over the site (`lift`), how far its light stands from
 * it over the ground (`out`, `[x, z]` metres: off a wall it burns close to, which would else be burnt out to white), its colour
 * (`tint`: three numbers), that it lays no pool (`pool: false`), how far the lamp it burns in reaches round it (`clear`, metres: that throws
 * no shadow in its light), the space it is in (`space`), and, for one that dies away by
 * itself, when it was lit (`born`, seconds of the caller's clock) and for how long (`life`).
 *
 * @param {object} [options]
 * @param {Record<string, { col: number[], power: number, day: number, flicker: number, pool: boolean }>} [options.kinds=FLAME_KINDS]
 * @param {number} [options.poolSpread=1.3] A pool's radius, in metres, over the square root of its flame's strength in candela.
 * @param {number} [options.lightUnit=30] Candela: a site's own strength (`light`) is in these, the light of a small fire.
 * @param {number} [options.sizeOne=0.6] Metres: a fire whose flames are this size has its kind's own strength; a smaller or
 *   larger fire less or more.
 * @param {string} [options.space='world'] The space of a site that names none.
 * @returns {{ sourceOf: (site: object, kind: string, lift: number) => object, flicker: (source: object, t: number) => number,
 *   hourShare: (source: object, night: number) => number }}
 */
export function createFlameSources({ kinds = FLAME_KINDS, poolSpread = 1.3, lightUnit = 30, sizeOne = 0.6, space = 'world' } = {}) {
  /**
   * The record of a site: `kind` is the kind it is unless the site names its own (`site.kind`), `lift` the height of its light
   * over the site unless the site names its own (`site.lift`).
   */
  function sourceOf(site, kind, lift) {
    const k = kinds[site.kind ?? kind],
      sized = kind === 'fire' && site.size ? Math.min(1.8, Math.max(0.25, site.size / sizeOne)) : 1,
      power = typeof site.light === 'number' ? site.light * lightUnit : k.power * sized,
      tint = site.tint ?? k.col;
    return {
      space: site.space || space,
      x: site.x + (site.out?.[0] ?? 0),
      y: site.y + (site.lift ?? lift),
      z: site.z + (site.out?.[1] ?? 0),
      clear: site.clear ?? 0, // metres round it that throw no shadow in its light: the lamp's own frame
      base: site.y, // the site's own height: where its flames are
      r: tint[0],
      g: tint[1],
      b: tint[2],
      power,
      day: k.day,
      flicker: k.flicker,
      phase: (Math.abs(site.x * 0.37 + site.z * 0.23) % 6.283) + 0.5,
      reach: Math.min(40, Math.max(10, Math.sqrt(power) * 5)), // metres: where its real light is cut off
      pool: k.pool && site.pool !== false ? 1 : 0, // 1: it may lay a pool, not yet placed; 2: placed; 0: none
      poolR: Math.sqrt(power) * poolSpread,
      poolY: 0, // where its pool lies, and the ground's slope there
      nx: 0,
      nz: 0,
      on: 1, // the share of its strength it gives: a flash dies away
      born: site.born ?? 0,
      life: site.life ?? 0, // seconds, or 0: it burns until it is taken away
      pick: -1, // the round of choosing that last chose it for a real light
      held: -1, // the real light that holds it, or -1
      score: 0, // how much light it throws on what is in view, as last reckoned
      share: 0, // how far up that light is faded: its pool fades out as the light fades in
    };
  }

  /**
   * How bright a flame is now, as a share of its strength: a few smooth waves, never a new random value each frame (which reads
   * as shaking). `t` in seconds.
   */
  function flicker(source, t) {
    const phase = source.phase;
    if (source.flicker === 1)
      return (
        0.8 + 0.2 * (0.5 * Math.sin(t * 7.1 + phase) + 0.3 * Math.sin(t * 12.7 + phase * 1.7) + 0.2 * Math.sin(t * 19.3 + phase * 2.9))
      );
    if (source.flicker === 2) return 0.93 + 0.07 * (0.6 * Math.sin(t * 5.3 + phase) + 0.4 * Math.sin(t * 8.9 + phase * 2));
    return 1;
  }

  /** The share of its strength a flame gives at this hour (`night`: 0 by day, 1 at night) and as `on` has it. */
  const hourShare = (source, night) => source.on * (source.day + (1 - source.day) * night);

  return { sourceOf, flicker, hourShare };
}

/**
 * Create a fire effect-site record consumed by `createFlameSources` and particle emitters.
 * Only optional keys that are explicitly provided are attached to the returned object.
 *
 * @param {object} options
 * @param {string} [options.space='world'] - Host space id.
 * @param {number} options.x - World X in metres.
 * @param {number} options.y - World Y in metres.
 * @param {number} options.z - World Z in metres.
 * @param {string} [options.kind] - Optional flame kind override (e.g. `'brazier'`).
 * @param {number} [options.rate=6] - Particle emission rate per second.
 * @param {number} [options.size=0.45] - Flame size in metres.
 * @param {number} [options.hot=1] - Heat buoyancy factor.
 * @param {number} [options.soot=0.15] - Soot share.
 * @param {number} [options.lift] - Optional light elevation override in metres.
 * @param {number} [options.light] - Optional light strength override in `lightUnit`s.
 * @param {[number, number]} [options.out] - How far its light stands from it over the ground, `[x, z]` metres: off a wall it burns close to.
 * @returns {object} Fire site record.
 */
export function createFireSite({ space = 'world', x, y, z, kind, rate = 6, size = 0.45, hot = 1, soot = 0.15, lift, light, out }) {
  const site = { space, type: 'fire', x, y, z, rate, size, hot, soot };
  if (kind !== undefined) site.kind = kind;
  if (lift !== undefined) site.lift = lift;
  if (light !== undefined) site.light = light;
  if (out !== undefined) site.out = out;
  return site;
}

/**
 * Create a rising smoke effect-site record paired with a fire or chimney.
 *
 * @param {object} options
 * @param {string} [options.space='world'] - Host space id.
 * @param {number} options.x - World X in metres.
 * @param {number} options.y - World Y in metres.
 * @param {number} options.z - World Z in metres.
 * @param {number} [options.rate=0.8] - Puff emission rate per second.
 * @param {number} [options.size=2] - Puff size in metres.
 * @param {number} [options.heat=0.4] - Rise speed factor.
 * @param {number} [options.dark=0.4] - Smoke darkness factor.
 * @param {number} [options.thin] - Optional opacity multiplier.
 * @returns {object} Smoke site record.
 */
export function createSmokeSite({ space = 'world', x, y, z, rate = 0.8, size = 2, heat = 0.4, dark = 0.4, thin }) {
  const site = { space, type: 'smoke', x, y, z, rate, size, heat, dark };
  if (thin !== undefined) site.thin = thin;
  return site;
}

/**
 * Append a fire effect site (and an optional paired smoke plume site) to `sites`.
 *
 * @param {object[]} sites - Mutable effect-sites array.
 * @param {object} options
 * @param {string} [options.space='world'] - Host space id.
 * @param {number} options.x - World X in metres.
 * @param {number} options.y - Base ground/hearth elevation in metres.
 * @param {number} options.z - World Z in metres.
 * @param {number} [options.fireY=0.15] - Vertical offset of the fire site above `y` in metres.
 * @param {number} [options.size=0.5] - Flame size in metres.
 * @param {number} [options.rate] - Fire emission rate (defaults to `4 + size * 10`).
 * @param {string} [options.kind] - Optional flame kind override.
 * @param {number} [options.hot=1] - Fire buoyancy factor.
 * @param {number} [options.soot=0.15] - Fire soot share.
 * @param {number} [options.lift] - Optional light height override.
 * @param {number} [options.light] - Optional light strength override.
 * @param {[number, number]} [options.out] - How far its light stands from it over the ground, `[x, z]` metres: off a wall it burns close to.
 * @param {number | false | { y?: number, rate?: number, size?: number, heat?: number, dark?: number }} [options.smoke=1]
 *   - Smoke scale (`> 0`), explicit smoke config object, or `false` / `0` for no smoke site.
 * @returns {{ fire: object, smoke: object | null }}
 */
export function addFireSites(
  sites,
  { space = 'world', x, y, z, fireY = 0.15, size = 0.5, rate = 4 + size * 10, kind, hot = 1, soot = 0.15, lift, light, out, smoke = 1 },
) {
  const fire = createFireSite({ space, x, y: y + fireY, z, kind, rate, size, hot, soot, lift, light, out });
  sites.push(fire);
  let smokeSite = null;
  if (smoke !== false && smoke !== null && smoke !== 0) {
    if (typeof smoke === 'number') {
      smokeSite = createSmokeSite({
        space,
        x,
        y: y + 1.2,
        z,
        rate: 0.8 * smoke,
        size: 1.6 + size * 2 * smoke,
        heat: 0.4,
        dark: 0.4,
      });
    } else {
      smokeSite = createSmokeSite({
        space,
        x,
        y: y + (smoke.y ?? 1.2),
        z,
        rate: smoke.rate ?? 0.8,
        size: smoke.size ?? 1.6 + size * 2,
        heat: smoke.heat ?? 0.4,
        dark: smoke.dark ?? 0.4,
        thin: smoke.thin,
      });
    }
    sites.push(smokeSite);
  }
  return { fire, smoke: smokeSite };
}

/**
 * Fires strewn along a line, the greatest at its middle, with smoke off some of them: a ship alight from end to end, a burning roof or rampart.
 *
 * ```js
 * for (const site of fireSitesAlong({ x: 0, y: 2, z: 0, turn: 0.4, long: 14 })) sites.push(site);
 * ```
 *
 * @param {object} options
 * @param {number} options.x The line's middle, metres.
 * @param {number} options.y How high its fires burn, metres.
 * @param {number} options.z
 * @param {number} [options.turn=0] Which way it runs, radians: at nought along +z.
 * @param {number} [options.long=10] How long it is, metres.
 * @param {number} [options.count=6] How many fires.
 * @param {number} [options.wide=1.2] How far they stray from it to either side together, metres.
 * @param {number[]} [options.size=[2.75, 1.45]] How big the flames are at its middle and at its ends, metres.
 * @param {number} [options.uneven=0.5] How much bigger or smaller one is than its place has it, both together, metres.
 * @param {() => number} [options.chance] Random numbers from 0 to 1.
 * @param {number} [options.smokes=3] One in how many gives smoke; 0 for none.
 * @param {object} [options.fire] What else `createFireSite` takes, for each.
 * @param {object} [options.smoke] What else `createSmokeSite` takes, and `up`, how far over its fire the smoke is.
 * @param {object} [options.more] What each site carries besides: `{ far: 260 }`.
 * @param {string} [options.space='world'] The space they are in.
 * @returns {object[]} The sites.
 */
export function fireSitesAlong({
  x,
  y,
  z,
  turn = 0,
  long = 10,
  count = 6,
  wide = 1.2,
  size: [greatest, least] = [2.75, 1.45],
  uneven = 0.5,
  chance = Math.random,
  smokes = 3,
  fire = {},
  smoke: { up = 3, ...smoke } = {},
  more = {},
  space = 'world',
}) {
  const place = turnedAbout(x, z, turn);
  return Array.from({ length: count }, (_, i) => {
    const share = (i + 0.5) / count - 0.5,
      [fireX, fireZ] = place((chance() - 0.5) * wide, share * long),
      size = greatest + (least - greatest) * 2 * Math.abs(share) + (chance() - 0.5) * uneven,
      burning = { ...createFireSite({ space, x: fireX, y, z: fireZ, rate: 9, size, soot: 0.3, ...fire }), ...more };
    if (!smokes || i % smokes !== Math.floor(smokes / 2)) return [burning];
    return [burning, { ...createSmokeSite({ space, x: fireX, y: y + up, z: fireZ, rate: 1.5, size: 3.4, heat: 0.8, dark: 0.8, ...smoke }), ...more }]; // prettier-ignore
  }).flat();
}
