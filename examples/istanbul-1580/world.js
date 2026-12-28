/** Istanbul 1580: the town of Galata under its tower, with the Golden Horn and the old city beyond. */
import { createWorld } from 'roamwright';
import { heightAt, layFarLands, outsideWall, shoreAt, SIZE } from './ground.js';
import { raiseHarbour } from './harbour.js';
import { LANES, name, seed, TRACKS, VIEWS } from './place.js';
import { raiseTown } from './town.js';

const first = VIEWS[0],
  near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < 130));

let sail = () => {};
const world = await createWorld({
  name,
  seed,
  title: false,
  people: 0,
  land: {
    size: SIZE,
    heightAt,
    sea: 0,
    country: 'steppe',
    bound: 90,
    ways: [...TRACKS, ...near.map(({ line, width }) => ({ line, width, soft: 0.6 }))],
    areas: [{ name: 'the yard of the tower', x: 2, z: 2, radius: 20, worn: 0.85 }],
  },
  context: { far: 7000 },
  trees: { count: 420, kinds: ['cypress', 'olive', 'fruitTree'], clearAt: (x, z) => outsideWall(x, z) > 24 && shoreAt(x, z) > 20 },
  sky: { hour: 7.2, dayMinutes: 0 },
  start: { x: first.x, z: first.z, up: first.up, look: first.look.filter((_, axis) => axis !== 1), fly: true },
  async build(made) {
    layFarLands(made.worldGroup);
    made.town = raiseTown(made);
    sail = await raiseHarbour(made);
  },
  onFrame: () => sail(performance.now() / 1000),
});
window.world = world; // to try things from the browser's console: world.sky.setHour(21)
