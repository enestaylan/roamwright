/**
 * Where the door and the windows of a round wall are. `drumWall` (house-parts.js) asks one of these functions, or a world's own, which is told
 * the house and the drum and gives the openings in the order they are built: `{ turn, up, wide, high, lit, arched }`, a window `turn` radians
 * round from the front with its sill `up` metres over the floor, or `{ turn, door }`, `door` what the kit's door takes. Worker-safe.
 *
 * @level part
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { ROUND_TOWER } from './house-kit-frame.js';
import { DRUM_WINDOW_LIGHT } from './window-dress.js';

const WINDOW_GAP = 3.4; // metres of wall round a low house to each window

/**
 * A round tower's openings, drawn from its house's stream as its near build lays them: the facet its lowest ring of windows
 * starts from, its door's colour and whether it has a canopy, and for each storey's four windows (a storey at a time) whether
 * it stands and its light (window-dress.js's DRUM_WINDOW_LIGHT). Its far version draws the same plan from a stream of its
 * own, so it shows the windows the near tower builds; both read it here, so neither can drift from the other's draws.
 * @param {object} house - The house's values (house-kit.js's houseOf): its stream `R`, its style, its share of lit windows.
 * @param {number} n - The tower's storeys.
 * @returns {{ first: number, door: { colour: number[], canopy: boolean }, lights: number[] }} `first`, the facet 0..15;
 *   `lights`, `n * 4` numbers.
 */
export function roundTowerOpenings(house, n) {
  const rand = house.R,
    lights = [],
    first = (rand() * ROUND_TOWER.facets) | 0,
    door = { colour: C(house.st.door, 0.2, rand), canopy: rand() < 0.3 };
  for (let i = 0; i < n; i++)
    for (let q = 0; q < 4; q++) {
      // the door takes the first place on the ground storey; each of that storey's other windows stands by half
      if (i === 0 && (q === 0 || rand() >= 0.5)) lights.push(DRUM_WINDOW_LIGHT.none);
      else
        lights.push(
          rand() < house.litP
            ? DRUM_WINDOW_LIGHT.dark + 1 + ((rand() * ROUND_TOWER.lights) | 0) // three lamplights, as its two bits in the far dressing hold
            : DRUM_WINDOW_LIGHT.dark,
        );
    }
  return { first, door, lights };
}

/**
 * A tower's: four windows to a storey, each odd storey's ring turned on from the one below, and a door in the lowest ring.
 *
 * @param {object} house The house.
 * @param {{ storeys: number, storeyHigh: number, radius: number, lamplight: number[][] }} drum The drum in metres, and the lights of lit windows.
 * @returns {object[]} The openings.
 */
export function towerOpenings(house, { storeys, storeyHigh, radius, lamplight }) {
  const plan = roundTowerOpenings(house, storeys),
    openings = [];
  for (let i = 0; i < storeys; i++)
    for (let q = 0; q < 4; q++) {
      const facet = (plan.first + q * (ROUND_TOWER.facets / 4) + (i % 2) * ROUND_TOWER.stagger) % ROUND_TOWER.facets,
        turn = ((facet + 0.5) * TAU) / ROUND_TOWER.facets,
        light = plan.lights[i * 4 + q];
      if (i === 0 && q === 0) openings.push({ turn, door: { w: 0.85, ...plan.door } });
      else if (light !== DRUM_WINDOW_LIGHT.none)
        openings.push({
          turn,
          up: i * storeyHigh + 1.0,
          wide: Math.min(0.62, radius * 0.3),
          high: Math.min(1.3, storeyHigh - 1.6),
          lit: light === DRUM_WINDOW_LIGHT.dark ? null : lamplight[light - DRUM_WINDOW_LIGHT.dark - 1],
        });
    }
  return openings;
}

/**
 * A low round house's: a door to the front, and small windows of the house's style evenly round it.
 *
 * @param {object} house The house.
 * @param {{ storeys: number, storeyHigh: number, radius: number, lamplight: number[][] }} drum The drum in metres, and the lights of lit windows.
 * @returns {Generator<object>} The openings, each drawn when it is asked for: the door draws from the same stream before the windows do.
 */
export function* roundHouseOpenings(house, { storeys, storeyHigh, radius, lamplight }) {
  const rand = house.R,
    style = house.st,
    count = Math.max(3, Math.round((TAU * radius) / WINDOW_GAP)),
    wide = Math.min(style.windowW ?? 0.8, 0.75, radius * 0.3),
    high = Math.min(style.windowH ?? 1.2, 1.2, storeyHigh - 1.5);
  for (let i = 0; i < storeys; i++)
    for (let q = 0; q < count; q++) {
      const turn = ((q + (i % 2) * 0.5) * TAU) / count;
      if (i === 0 && q === 0) yield { turn, door: { w: 0.9 } };
      else
        yield {
          turn,
          up: i * storeyHigh + 1.05,
          wide,
          high,
          lit: rand() < house.litP ? lamplight[(rand() * 3) | 0] : null,
          arched: house.arched,
        };
    }
}
