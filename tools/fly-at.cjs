// Flies the page's own visitor at solids, from all sides, and tells where each flight was stopped: whether it ended shut in, how near a
// face it came, and what a step of the world costs with the solids of the space and without them. The first flight at each ends in a still.
//
//   runFlyAt(driver, { places: { 'location/harbour': [['tower', 120, 14, -40]] } })     name, x, y, z of what is flown at, in metres
'use strict';
const path = require('node:path');

const STEPS = 240; // steps of the world whose middle one is its cost

// In the page: the visitor put `away` metres off the target at the bearing `angle`, a little above it, looking at it. Returns his distance
// from the nearest face, below 0 within a solid.
function beginFlight([contract, [x, y, z], angle, away]) {
  const { player, setFly, solids, space } = window[contract],
    from = { x: x + Math.cos(angle) * away, z: z + Math.sin(angle) * away };
  setFly(true);
  from.y = Math.max(space.ground(from.x, from.z) + 3, y + 12);
  Object.assign(player, from, { vx: 0, vy: 0, vz: 0, yaw: Math.atan2(from.x - x, from.z - z) });
  player.pitch = Math.atan2(y - from.y, away);
  return solids.distance(from.x, from.y, from.z);
}

// In the page: where the flight ended.
function endOfFlight(contract) {
  const { player: p, solids, space } = window[contract];
  return {
    land: space.id,
    at: [p.x, p.y, p.z].map(v => +v.toFixed(1)),
    near: +solids.distance(p.x, p.y, p.z).toFixed(2),
    shut: solids.solids.some(s => (!s.active || s.active()) && s.shutIn?.(p.x, p.y, p.z) > -Infinity),
  };
}

// In the page: the middle cost of a step, twice without the solids and twice with them.
function costOfSolids([contract, steps]) {
  const { step, solids } = window[contract],
    median = () => {
      const spent = [];
      for (let i = 0; i < steps; i++) {
        const began = performance.now();
        step(1 / 60);
        spent.push(performance.now() - began);
      }
      return spent.sort((a, b) => a - b)[steps >> 1].toFixed(3);
    };
  const kept = solids.solids.splice(0),
    without = [median(), median()];
  solids.solids.push(...kept);
  return { without, with: [median(), median()] };
}

/**
 * Flies at every target of every place and prints how each flight ended.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {Record<string, [name: string, x: number, y: number, z: number][]>} options.places What is flown at, by the address its land opens at.
 * @param {string} [options.folder] Where the stills go, the driver's own folder when left out.
 * @param {number} [options.sides=8] Flights at each target, from all round.
 * @param {number} [options.away=70] Metres off a flight begins.
 * @param {number} [options.seconds=5] How long it lasts.
 * @param {number} [options.settle=6] Seconds for what is near by to be raised.
 * @returns {Promise<{ address: string, flights: object[], cost: { with: string[], without: string[] } }[]>} A flight is
 *   `{ name, side, land, at, near, shut, within }`; `within` is whether it began in a solid. One that led into another space tells its `land`.
 */
async function runFlyAt(driver, { places, folder = driver.OUT, sides = 8, away = 70, seconds = 5, settle = 6 }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    { contract } = driver,
    flown = [];
  try {
    for (const [address, targets] of Object.entries(places)) {
      const { context, page } = await driver.openWorld(browser, { address }),
        flights = [];
      await page.waitForTimeout(settle * 1000);
      const land = await page.evaluate(d => window[d].space.id, contract);
      for (const [name, ...at] of targets)
        for (let side = 0; side < sides; side++) {
          const angle = (side / sides) * Math.PI * 2 + 0.2,
            within = (await page.evaluate(beginFlight, [contract, at, angle, away])) < 0;
          await page.waitForTimeout(400);
          await page.keyboard.down('KeyW');
          await page.waitForTimeout(seconds * 1000);
          const end = await page.evaluate(endOfFlight, contract);
          if (!side) await page.screenshot({ path: path.join(folder, `fly-at-${name}.jpg`), type: 'jpeg', quality: 85 });
          await page.keyboard.up('KeyW');
          flights.push({ name, side, within, ...end });
          if (end.land !== land) {
            console.log(`${name} side ${side}: went in to ${end.land}`);
            await page.evaluate(d => window[d].leaveVision(), contract);
            await page.waitForTimeout(4000);
          } else
            console.log(
              `${name} side ${side}: at ${end.at}, ${end.near} m from a face, ${end.shut ? 'SHUT IN' : 'outside'}${within ? ' (began within)' : ''}`,
            );
        }
      const cost = await page.evaluate(costOfSolids, [contract, STEPS]);
      console.log(`${address}: a step of the world, ms: ${cost.with} with the solids, ${cost.without} without`);
      flown.push({ address, flights, cost });
      await context.close();
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  return flown;
}

module.exports = { runFlyAt };
