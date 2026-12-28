/**
 * The recipes of a sports hall and its changing rooms: courts, hoops, nets, wall bars, weights, a running belt, lockers, benches, showers.
 *
 * @level whole
 * @module
 */
import { courtLines } from './court-lines.js';
import { ballHoop, courtNet, playTable, pressBench, runningBelt, wallBars, weightRack } from './sport-parts.js';
import { changingBench, lockers, shoeRack, showerRow, tapRow } from './washroom-parts.js';

/** @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>} By name, as `buildThing` takes them. */
export const SPORT = {
  courtLines: { title: 'Lines of a playing court', bars: false, recipe: { lines: { part: courtLines } } },
  wallHoop: { title: 'Basketball hoop on a wall', hangs: true, bars: false, recipe: { hoop: { part: ballHoop } } },
  postHoop: { title: 'Basketball hoop on a post', recipe: { hoop: { part: ballHoop, held: 'post' } } },
  volleyballNet: { title: 'Volleyball net', recipe: { net: { part: courtNet } } },
  tennisNet: {
    title: 'Tennis net',
    usual: { wide: 12.8, high: 1.07, deep: 1, sag: 0.155, mesh: 0.09 },
    recipe: { net: { part: courtNet } },
  },
  wallBars: { title: 'Wall bars', recipe: { bars: { part: wallBars } } },
  tableTennis: { title: 'Table for table tennis', recipe: { table: { part: playTable } } },
  weightRack: { title: 'Rack of weights', recipe: { rack: { part: weightRack } } },
  pressBench: { title: 'Bench with a bar of weights', recipe: { bench: { part: pressBench } } },
  runningBelt: { title: 'Running belt', recipe: { belt: { part: runningBelt } } },
  lockers: { title: 'Lockers', recipe: { lockers: { part: lockers } } },
  changingBench: { title: 'Changing bench under pegs', recipe: { bench: { part: changingBench } } },
  showerRow: { title: 'Row of showers', bars: false, recipe: { showers: { part: showerRow } } },
  tapRow: { title: 'Row of taps', recipe: { taps: { part: tapRow } } },
  shoeRack: { title: 'Shoe rack', recipe: { rack: { part: shoeRack } } },
};
