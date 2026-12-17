import { TAU } from '../math/scalar.js';
import { createDarkFire } from './particle-dark-fire.js';
import { SPARK_BURST, createLightBursts } from './particle-light-bursts.js';

/**
 * The colours a burst of light may be asked for by name, linear and brighter than white (they are light): a world passes its
 * own table to `createParticleBursts` to add to these or replace them.
 */
export const BURST_GLOWS = {
  white: [2.8, 2.8, 3.0],
  fire: [3.6, 1.25, 0.25],
  gold: [3.4, 2.3, 0.6],
  ice: [1.0, 2.2, 3.4],
  green: [0.7, 2.8, 0.9],
  violet: [2.2, 0.7, 3.2],
  teal: [0.4, 2.6, 2.1],
  earth: [1.7, 0.85, 0.3],
};

// Dark smoke: a cold dark grey (linear albedo, lit like any smoke, so never a flat black), and how many puffs and torn wisps
// at its edge it is thrown out as, for each particle asked for
const DARK_SMOKE = [0.06, 0.062, 0.08],
  DARK_PUFFS = 2,
  DARK_WISPS = 1;
// Blood is no light: dark drops (linear albedo, lit by the sun and sky like anything else) and a faint mist of it.
const BLOOD_DROP = [0.2, 0.012, 0.01],
  BLOOD_MIST = [0.13, 0.018, 0.016],
  FALL = -9.8, // metres a second squared
  DROP_FLAG = -1; // e2 of the alpha pool: a drop, which neither swells nor drifts (see `createParticleSystem`)
// A smoke burst's grey (linear albedo), and how much paler than the ground under it the dust it throws up is
const SMOKE_GREY = 0.1,
  DUST_PALE = 1.12,
  ASH_TINT = [0.22, 0.21, 0.2],
  _soil = [0, 0, 0];
// Vapour (breath, steam off a lathered horse or a hot spring): a pale near-white (linear albedo, a little cool), lit evenly as the
// dust is, never with smoke's dense dark heart, so by night it reads as pale wisps in the moon and firelight, never as dark balls;
// thin, so a breath shows what stands behind it.
const VAPOUR = [0.78, 0.8, 0.84],
  VAPOUR_THIN = 0.2;

/**
 * The speed, in metres a second, a burst of each kind of stuff is thrown out at when it is given none: a blow's blood, a
 * footfall's or a fall's dust, a fire's flare, smoke rolling off. How long each particle lasts is its kind's own whatever the
 * speed. A burst of light (a colour of `glows`) has none, since how far it throws is the scale of what gave it: given no speed
 * it is only its flash.
 */
export const BURST_SPEEDS = Object.freeze({
  blood: 2.5,
  flies: 0.4,
  dust: 3,
  ash: 3,
  mud: 4,
  smoke: 3,
  spray: 4,
  vapour: 0.5,
  darkSmoke: 1.5,
  fire: 2.5,
  darkFire: 1.2,
});

/**
 * Bursts: what is thrown out at a point in one moment, for a particle system such as `createParticleSystem`: blood, a swarm of
 * flies thrown apart, dust and ash in the colour of the ground they rise from, mud flecks, smoke, water spray, pale vapour, a fireball, dark
 * smoke, dark fire (`createDarkFire`: it burns black and gives no light), and bursts of coloured light with their sparks. Each
 * fills the system's `spawn` record and hands it over with `put(pool)`, once per particle; nothing is allocated.
 *
 * A burst's kind is one of `blood`, `flies`, `dust`, `ash`, `mud`, `smoke`, `spray`, `vapour`, `darkSmoke`, `fire`, `darkFire`, or the name
 * of a colour in `glows` (an unknown name is `white`). Given no speed, a burst is thrown at its kind's `BURST_SPEEDS`; a burst of light
 * given none, or a count of 0, is only its flash: its bright core and the light it throws round it.
 *
 * @param {object} options
 * @param {object} options.spawn The particle system's spawn record.
 * @param {(pool: object) => void} options.put Hands the spawn record to a pool.
 * @param {{ alpha: object, additive: object }} options.pools The system's two pools, read at each burst (so they may be made
 *   after this): `alpha` for what is lit (smoke, dust, drops), `additive` for what gives light (flames, sparks, glows).
 * @param {(x: number, z: number, out: number[]) => void} options.groundColor Writes the ground's linear colour at (x, z) into
 *   `out`: dust, ash and mud take it.
 * @param {(x: number, y: number, z: number, tint: number[], strength: number, seconds: number) => void} [options.flash] Lights
 *   what is round a burst of light for a moment: its place, its colour (greatest channel 1), its strength in units of a small
 *   fire's light, and how long it lasts. Without it bursts throw no light on their surroundings.
 * @param {Record<string, number[]>} [options.glows=BURST_GLOWS] The colours of the bursts of light, by name; it needs `white`
 *   and `fire`.
 * @param {string[]} [options.flashless=['earth']] Colours whose bursts light nothing round them.
 * @param {() => number} [options.share] The share of the particles asked for that are made, for a quality setting (1: all).
 * @param {() => number} [options.random=Math.random]
 * @returns {{ burst: Function, darkPuff: Function, whirl: Function, pall: Function }}
 */
export function createParticleBursts({
  spawn,
  put,
  pools,
  groundColor,
  flash = null,
  glows = BURST_GLOWS,
  flashless: flashlessNames = ['earth'],
  share = () => 1,
  random = Math.random,
}) {
  const rnd = random,
    flashless = new Set(flashlessNames),
    light = createLightBursts({ spawn, put, pools, glows, random }),
    darkFire = createDarkFire({ spawn, put, pools, random });

  /**
   * Throws out `n` particles of a kind at (x, y, z), `size` metres across, at `speed` metres a second (left out: the kind's
   * `BURST_SPEEDS`, and a burst of light only flashes). `dx`, `dz` (a unit direction on the ground, or zeros) is the way a blow
   * drives the blood. `lit` false keeps a burst of light from flashing on its surroundings.
   */
  function burst(kind, x, y, z, n, size, speed, dx = 0, dz = 0, lit = true) {
    n = Math.ceil(n * share());
    speed ??= BURST_SPEEDS[kind];
    if (kind === 'blood') {
      bloodSpray(x, y, z, n, size, speed, dx, dz);
      return;
    }
    if (kind === 'flies') {
      // a swarm thrown apart: specks that dart outward, slow, and wink out
      for (let i = 0; i < n; i++) {
        const u = rnd() * 2 - 1,
          th = rnd() * TAU,
          s = Math.sqrt(1 - u * u),
          sp = speed * (0.3 + rnd() * 1.1),
          r = size * Math.cbrt(rnd()) * 0.5;
        spawn.x = x + s * Math.cos(th) * r;
        spawn.y = y + u * r * 1.6;
        spawn.z = z + s * Math.sin(th) * r;
        spawn.vx = s * Math.cos(th) * sp;
        spawn.vy = u * sp * 0.7 + 0.3;
        spawn.vz = s * Math.sin(th) * sp;
        spawn.life = 0.7 + rnd() * 1.6;
        spawn.size = 0.035 + rnd() * 0.03;
        spawn.r = 0.006;
        spawn.g = 0.006;
        spawn.b = 0.005;
        spawn.drag = 1.8;
        spawn.grav = -0.1;
        spawn.e1 = 0.95;
        spawn.e2 = 0;
        spawn.e3 = 0;
        put(pools.alpha);
      }
      return;
    }
    if (kind === 'darkSmoke') {
      darkSmoke(x, y, z, n, size, speed);
      return;
    }
    if (kind === 'darkFire') {
      darkFire(x, y, z, n, size, speed); // lit, not light: no flash
      return;
    }
    if (kind === 'dust') {
      dustBurst(x, y, z, n, size, speed);
      return;
    }
    if (kind === 'ash') {
      ashBurst(x, y, z, n, size, speed);
      return;
    }
    if (kind === 'mud') {
      mudFlecks(x, y, z, n, size, speed);
      return;
    }
    if (kind === 'smoke') {
      for (let i = 0; i < n; i++) {
        const k = SMOKE_GREY * (0.8 + rnd() * 0.4);
        puff(x, y, z, size, speed);
        spawn.r = k;
        spawn.g = k;
        spawn.b = k * 1.1;
        spawn.grav = 0.3;
        spawn.e1 = 0.3 + rnd() * 0.2;
        put(pools.alpha);
      }
      return;
    }
    if (kind === 'spray') {
      spraySplash(x, y, z, n, size, speed);
      return;
    }
    if (kind === 'vapour') {
      vapourBurst(x, y, z, n, size, speed);
      return;
    }
    if (lit && flash && !flashless.has(kind) && size >= SPARK_BURST) flashOf(kind, x, y, z, size);
    if (kind === 'fire') light.fire(x, y, z, n, size, speed);
    else if (speed == null)
      light.glow(glows[kind] || glows.white, x, y, z, 0, size, 0); // only its flash
    else light.glow(glows[kind] || glows.white, x, y, z, n, size, speed);
  }

  // A puff of a smoke or dust burst, thrown out low and wide from its foot: place, velocity, life, size, drag and the wind's hold.
  function puff(x, y, z, size, speed) {
    const a = rnd() * TAU,
      sp = speed * (0.3 + rnd());
    spawn.x = x + (rnd() - 0.5) * size * 0.4;
    spawn.y = y + rnd() * size * 0.2;
    spawn.z = z + (rnd() - 0.5) * size * 0.4;
    spawn.vx = Math.cos(a) * sp;
    spawn.vy = (0.15 + rnd()) * sp * 0.6;
    spawn.vz = Math.sin(a) * sp;
    spawn.life = 2.2 + rnd() * 2.6;
    spawn.size = size * (0.4 + rnd() * 0.45);
    spawn.drag = 0.9;
    spawn.e2 = 0;
    spawn.e3 = 0.35;
  }
  // Dust is the ground thrown up: the colour of the ground it rises from (a little paler, its fine grains loose), lit as the
  // ground is, and settling back slowly. Its opacity goes as a negative e1, which marks it as dust there.
  function dustBurst(x, y, z, n, size, speed) {
    groundColor(x, z, _soil);
    for (let i = 0; i < n; i++) {
      const k = DUST_PALE * (0.9 + rnd() * 0.2);
      puff(x, y, z, size, speed);
      spawn.r = Math.min(_soil[0] * k, 1);
      spawn.g = Math.min(_soil[1] * k, 1);
      spawn.b = Math.min(_soil[2] * k, 1);
      spawn.grav = -0.5;
      spawn.e1 = -(0.3 + rnd() * 0.2);
      put(pools.alpha);
    }
  }

  // Fine pale soot and ash kicked up from scorched ground: lighter than sand so it hangs briefly in the air.
  function ashBurst(x, y, z, n, size, speed) {
    groundColor(x, z, _soil);
    for (let i = 0; i < n; i++) {
      const k = 0.82 + rnd() * 0.34;
      puff(x, y, z, size, speed);
      spawn.life = 1.9 + rnd() * 2.2;
      spawn.r = (_soil[0] * 0.35 + ASH_TINT[0] * 0.65) * k;
      spawn.g = (_soil[1] * 0.35 + ASH_TINT[1] * 0.65) * k;
      spawn.b = (_soil[2] * 0.35 + ASH_TINT[2] * 0.65) * k;
      spawn.grav = -0.16;
      spawn.e1 = -(0.28 + rnd() * 0.18);
      spawn.e3 = 0.5;
      put(pools.alpha);
    }
  }

  // Wet clods and mud droplets kicked outward by boots, hooves, or falling bodies on soaked earth and river margins.
  function mudFlecks(x, y, z, n, size, speed) {
    groundColor(x, z, _soil);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        out = 0.35 + 0.65 * Math.sqrt(rnd()),
        sp = speed * (0.45 + rnd() * 0.8),
        k = 0.26 + rnd() * 0.16;
      spawn.x = x + Math.cos(a) * size * 0.24 * rnd();
      spawn.y = y + 0.03;
      spawn.z = z + Math.sin(a) * size * 0.24 * rnd();
      spawn.vx = Math.cos(a) * out * sp * 0.65;
      spawn.vy = sp * (0.55 + 0.45 * rnd());
      spawn.vz = Math.sin(a) * out * sp * 0.65;
      spawn.life = 0.38 + rnd() * 0.42;
      spawn.size = Math.max(0.022, size * (0.06 + rnd() * 0.08));
      spawn.r = Math.max(0.018, _soil[0] * k);
      spawn.g = Math.max(0.014, _soil[1] * k);
      spawn.b = Math.max(0.01, _soil[2] * k);
      spawn.drag = 0.45;
      spawn.grav = FALL;
      spawn.e1 = 0.92;
      spawn.e2 = DROP_FLAG;
      spawn.e3 = 0;
      put(pools.alpha);
    }
  }

  // Water thrown up (a wave over the bow, a shallow ford splash, a body or a coin into the sea): no light, but lit drops that arc
  // and fall, streaked by their speed, and a white mist that hangs a moment and thins.
  const SPRAY_DROP = [0.5, 0.56, 0.6], // linear albedo: water lit by the sky
    SPRAY_MIST = [0.72, 0.76, 0.8];
  function spraySplash(x, y, z, n, size, speed) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        out = Math.sqrt(rnd()),
        sp = speed * (0.4 + rnd() * 0.8),
        k = 0.85 + rnd() * 0.3;
      spawn.x = x + Math.cos(a) * out * size * 0.3;
      spawn.y = y;
      spawn.z = z + Math.sin(a) * out * size * 0.3;
      spawn.vx = Math.cos(a) * out * sp * 0.45;
      spawn.vy = sp * (0.6 + 0.5 * (1 - out));
      spawn.vz = Math.sin(a) * out * sp * 0.45;
      spawn.life = 0.5 + rnd() * 0.6;
      spawn.size = Math.max(0.022, size * (0.02 + rnd() * 0.05));
      spawn.r = SPRAY_DROP[0] * k;
      spawn.g = SPRAY_DROP[1] * k;
      spawn.b = SPRAY_DROP[2] * k;
      spawn.drag = 0.6;
      spawn.grav = FALL;
      spawn.e1 = 0.8;
      spawn.e2 = DROP_FLAG;
      put(pools.alpha);
    }
    for (let i = 0; i < n / 3; i++) {
      const a = rnd() * TAU,
        sp = speed * (0.1 + rnd() * 0.25),
        k = 0.9 + rnd() * 0.2;
      spawn.x = x + (rnd() - 0.5) * size * 0.4;
      spawn.y = y + rnd() * size * 0.3;
      spawn.z = z + (rnd() - 0.5) * size * 0.4;
      spawn.vx = Math.cos(a) * sp;
      spawn.vy = sp * 0.8;
      spawn.vz = Math.sin(a) * sp;
      spawn.life = 0.8 + rnd() * 0.9;
      spawn.size = size * (0.2 + rnd() * 0.25);
      spawn.r = SPRAY_MIST[0] * k;
      spawn.g = SPRAY_MIST[1] * k;
      spawn.b = SPRAY_MIST[2] * k;
      spawn.drag = 2;
      spawn.grav = -1.5;
      spawn.e1 = 0.3;
      spawn.e3 = 0.3;
      put(pools.alpha);
    }
  }

  // Vapour breathed or steaming off something warm in cold air: soft pale wisps that leave a body `size` across at `speed`, rise
  // slowly as warm air does, swell, thin and are gone in a few seconds, and lean with the wind. Its opacity is given as a negative
  // e1, which lights it evenly, as dust is lit, and its wind's hold as a negative e3, which keeps it from falling below the system's
  // `vapourFloor` (see `createParticleSystem`): the night's fires light no particle, and its pale white must hold at night.
  function vapourBurst(x, y, z, n, size, speed) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        sp = speed * (0.4 + rnd() * 0.8),
        k = 0.92 + rnd() * 0.16;
      spawn.x = x + (rnd() - 0.5) * size * 0.5;
      spawn.y = y + rnd() * size * 0.25;
      spawn.z = z + (rnd() - 0.5) * size * 0.5;
      spawn.vx = Math.cos(a) * sp * 0.5;
      spawn.vy = sp * (0.5 + rnd() * 0.5);
      spawn.vz = Math.sin(a) * sp * 0.5;
      spawn.life = 1.6 + rnd() * 1.6;
      spawn.size = size * (0.25 + rnd() * 0.2);
      spawn.r = VAPOUR[0] * k;
      spawn.g = VAPOUR[1] * k;
      spawn.b = VAPOUR[2] * k;
      spawn.drag = 1.4;
      spawn.grav = 0.35; // warm air carries it up
      spawn.e1 = -VAPOUR_THIN * (0.8 + rnd() * 0.5);
      spawn.e2 = 0;
      spawn.e3 = -0.6;
      put(pools.alpha);
    }
  }

  // A dark smoke that wells up in a shell `size` across, rolls outward and up, thins and drifts away on the air, its
  // edge torn into wisps, and what stands within it still seen through it. Many small, thin puffs and none at the heart: a few big
  // dark puffs grown fourfold, or many filling the ball, read as a flat black disc.
  function darkSmoke(x, y, z, n, size, speed) {
    const puffs = n * DARK_PUFFS,
      wisps = n * DARK_WISPS;
    for (let i = 0; i < puffs + wisps; i++) {
      const wisp = i >= puffs,
        u = rnd() * 2 - 1,
        th = rnd() * TAU,
        s = Math.sqrt(1 - u * u),
        r = size * 0.5 * (0.4 + 0.6 * Math.sqrt(rnd())), // in a shell, thinning toward the heart
        sp = speed * (wisp ? 0.6 + rnd() * 0.7 : 0.2 + rnd() * 0.35),
        k = 0.8 + rnd() * 0.4;
      spawn.drag = wisp ? 1.4 : 0.8;
      darkPuff(
        x + s * Math.cos(th) * r,
        y + u * r * 0.6,
        z + s * Math.sin(th) * r,
        s * Math.cos(th) * sp,
        Math.abs(u) * sp * 0.4 + speed * 0.1,
        s * Math.sin(th) * sp,
        size * (wisp ? 0.05 + rnd() * 0.05 : 0.08 + rnd() * 0.1),
        (wisp ? 1 : 1.5) + rnd() * 1.4,
        (wisp ? 0.2 : 0.22 + rnd() * 0.14) * k,
      );
    }
  }
  // One puff of dark smoke at a point, moving off at a velocity, of a size (metres, swelling fourfold as it thins), a life
  // (seconds) and an opacity; it rises a little, as smoke does, and the air carries it off. Its drag is set by the caller.
  function darkPuff(x, y, z, vx, vy, vz, size, life, opacity) {
    const k = 0.85 + rnd() * 0.3;
    spawn.x = x;
    spawn.y = y;
    spawn.z = z;
    spawn.vx = vx;
    spawn.vy = vy;
    spawn.vz = vz;
    spawn.life = life;
    spawn.size = size;
    spawn.r = DARK_SMOKE[0] * k;
    spawn.g = DARK_SMOKE[1] * k;
    spawn.b = DARK_SMOKE[2] * k;
    spawn.grav = 0.22;
    spawn.e1 = opacity;
    spawn.e2 = 0;
    spawn.e3 = 0.55;
    put(pools.alpha);
  }

  // A burst's flash lights what is round it for a moment, in the burst's own colour, the stronger and longer the bigger the
  // burst: handed to the caller's `flash`, which may give it one of its real lights while it lasts.
  const FLASH = { least: 3, more: 3, most: 9, last: 0.45, longer: 0.3 }, // strength in units of a small fire's light; seconds
    tints = {};
  function flashOf(kind, x, y, z, size) {
    const c = glows[kind] || glows.white,
      big = Math.min(size, 2);
    tints[kind] ??= c.map(v => v / Math.max(...c));
    flash(x, y + 0.3, z, tints[kind], Math.min(FLASH.most, FLASH.least + FLASH.more * big), FLASH.last + FLASH.longer * big);
  }
  // A wound's spray: drops thrown out along the blow and falling in arcs, streaked by their speed, and a little mist that hangs.
  function bloodSpray(x, y, z, n, size, speed, dx, dz) {
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1,
        th = rnd() * TAU,
        s = Math.sqrt(1 - u * u),
        sp = speed * (0.35 + rnd() * 0.85),
        k = 0.75 + rnd() * 0.45;
      spawn.x = x + (rnd() - 0.5) * size * 0.3;
      spawn.y = y + (rnd() - 0.5) * size * 0.3;
      spawn.z = z + (rnd() - 0.5) * size * 0.3;
      spawn.vx = (dx * 0.85 + s * Math.cos(th) * 0.55) * sp;
      spawn.vy = (u * 0.4 + 0.35) * sp;
      spawn.vz = (dz * 0.85 + s * Math.sin(th) * 0.55) * sp;
      spawn.life = 0.6 + rnd() * 0.5;
      spawn.size = size * (0.04 + rnd() * 0.09);
      spawn.r = BLOOD_DROP[0] * k;
      spawn.g = BLOOD_DROP[1] * k;
      spawn.b = BLOOD_DROP[2] * k;
      spawn.drag = 0.3;
      spawn.grav = FALL;
      spawn.e1 = 0.95;
      spawn.e2 = DROP_FLAG;
      put(pools.alpha);
    }
    for (let i = 0; i < n / 5; i++) {
      const a = rnd() * TAU,
        sp = speed * (0.15 + rnd() * 0.3);
      spawn.x = x;
      spawn.y = y;
      spawn.z = z;
      spawn.vx = dx * sp + Math.cos(a) * sp * 0.5;
      spawn.vy = sp * 0.2;
      spawn.vz = dz * sp + Math.sin(a) * sp * 0.5;
      spawn.life = 0.5 + rnd() * 0.5;
      spawn.size = size * (0.25 + rnd() * 0.2);
      spawn.r = BLOOD_MIST[0];
      spawn.g = BLOOD_MIST[1];
      spawn.b = BLOOD_MIST[2];
      spawn.drag = 2.5;
      spawn.grav = -1.2;
      spawn.e1 = 0.3;
      put(pools.alpha);
    }
  }

  /**
   * Dust drawn up into a turning column, as a herd's or a storm's dust corkscrews skyward: `n` puffs at the foot of a column at
   * (x, y, z), `radius` metres across there, each thrown up at `rise` metres a second and round the column, the faster the wider;
   * the column widens as it climbs and the wind takes it. Called again and again with `turn` (radians) moved on each time, the
   * puffs born at each turn climb in a helix, and the column corkscrews.
   */
  function whirl(x, y, z, n, radius, rise, turn) {
    n = Math.ceil(n * share());
    groundColor(x, z, _soil);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + (rnd() - 0.5) * 0.4,
        r = radius * (0.7 + 0.3 * rnd()),
        round = rise * (0.45 + 0.25 * rnd()), // round the column, the way it turns
        k = DUST_PALE * (0.9 + rnd() * 0.2);
      spawn.x = x + Math.cos(a) * r;
      spawn.y = y + rnd() * radius * 0.2;
      spawn.z = z + Math.sin(a) * r;
      spawn.vx = -Math.sin(a) * round + Math.cos(a) * rise * 0.12;
      spawn.vy = rise * (0.8 + 0.4 * rnd());
      spawn.vz = Math.cos(a) * round + Math.sin(a) * rise * 0.12;
      spawn.life = 4.5 + rnd() * 2.5;
      spawn.size = radius * (0.7 + rnd() * 0.5);
      spawn.drag = 0.35;
      spawn.r = Math.min(_soil[0] * k, 1);
      spawn.g = Math.min(_soil[1] * k, 1);
      spawn.b = Math.min(_soil[2] * k, 1);
      spawn.grav = 0.6; // warm air carries it on up
      spawn.e1 = -(0.3 + rnd() * 0.16);
      spawn.e2 = 0;
      spawn.e3 = 0.7;
      put(pools.alpha);
    }
  }

  /**
   * Dust raised into a hanging pall, as a running herd or a marching host raises it: `n` broad puffs at (x, y, z), each about
   * `size` metres across, thrown up at about `rise` metres a second, slow to settle and long carried by the wind, so that a stream
   * of them laid along a herd's path hangs over it as one cloud and rolls away downwind once the herd has passed or stopped.
   */
  function pall(x, y, z, n, size, rise) {
    n = Math.ceil(n * share());
    groundColor(x, z, _soil);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        k = DUST_PALE * (1.05 + rnd() * 0.15);
      spawn.x = x + Math.cos(a) * size * 0.3 * rnd();
      spawn.y = y + rnd() * size * 0.25;
      spawn.z = z + Math.sin(a) * size * 0.3 * rnd();
      spawn.vx = Math.cos(a) * rise * 0.4;
      spawn.vy = rise * (0.5 + rnd() * 0.7);
      spawn.vz = Math.sin(a) * rise * 0.4;
      spawn.life = 7 + rnd() * 4;
      spawn.size = size * (0.6 + rnd() * 0.6);
      spawn.drag = 0.55;
      spawn.r = Math.min(_soil[0] * k, 1);
      spawn.g = Math.min(_soil[1] * k, 1);
      spawn.b = Math.min(_soil[2] * k, 1);
      spawn.grav = -0.08; // the finest of it hangs
      spawn.e1 = -(0.34 + rnd() * 0.18);
      spawn.e2 = 0;
      spawn.e3 = 0.8;
      put(pools.alpha);
    }
  }

  return { burst, darkPuff, whirl, pall };
}
