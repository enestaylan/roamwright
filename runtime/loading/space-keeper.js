/**
 * Keeps the spaces of a world of which a page holds one land: a room or a vision is built when it is first gone to and let go
 * when it is left, one at a time and behind the loading bar, and another land is a crossing to another page
 * (`runtime/visitor/crossing.js`).
 *
 * ```js
 * const spaces = { north: { id: 'north' } },
 *   built = new Set(['north']);
 * const keeper = createSpaceKeeper({
 *   registry: { spaces, current: () => spaces.north, isBuilt: id => built.has(id), markBuilt: id => built.add(id), markUnbuilt: id => built.delete(id) },
 *   ...{ lands: ['north'], stepsOf: id => [['Building', () => (spaces[id] = { id })]], standsAlone: () => false, hostOf: () => 'north', cross() {} },
 *   ...{ visitor: player, screen: { progress() {}, handOn() {}, done() {} } },
 *   ...{ nextFrame: async () => {}, warm: async () => {} },
 * });
 * await keeper.ensure('hut'); // it stands now
 * keeper.release('hut');
 * ```
 *
 * @level page
 * @need rooms of a world that are built when entered and freed when left
 * @module
 */
import { runLoadingSteps } from './loading-steps.js';

const AHEAD = 10; // metres in front of a visitor whose page is renewed, for the way they will face
const never = () => new Promise(() => {}); // the page is on its way out: nothing that was to follow happens

/**
 * @param {object} options
 * @param {object} options.registry The spaces (`motion/solids/spaces.js`): `spaces` by id, `current()`, `isBuilt(id)`, `markBuilt(id)`,
 *   `markUnbuilt(id)`.
 * @param {string[]} options.lands The ids of the lands, of which a page holds one.
 * @param {(id: string) => (Array<[string, () => any]> | Promise<Array<[string, () => any]>>)} options.stepsOf What builds a
 *   space, as `runLoadingSteps` takes it.
 * @param {(id: string) => any} [options.shapeLand] Shapes a land's ground: begun with the page, before its first step asks for it (`ground`).
 * @param {(id: string) => boolean} options.standsAlone Whether a space can be a page's only one, with no land behind it.
 * @param {(id: string) => string} options.hostOf The land on whose page a space is built.
 * @param {() => boolean} [options.holdsNone] Whether the page is still a title page, which a land is never raised under.
 * @param {(land: string, arrival: object) => void} options.cross Leaves for another page (`createCrossing`).
 * @param {{ x: number, z: number, yaw: number }} options.visitor
 * @param {{ progress: Function, handOn: () => void, done: () => void }} options.screen The loading bar.
 * @param {() => Promise<any>} options.nextFrame
 * @param {(space: object) => Promise<any>} options.warm Compiles what a built space draws.
 * @param {(id: string) => void} [options.onBuilt] A space stands.
 * @param {(id: string, space: object) => void} [options.onReleased] A space was let go: what was made for it goes with it.
 * @param {(id: string, error: Error) => void} [options.onFailed] It could not be built.
 * @param {string} [options.warming='Preparing shaders'] The bar's words while `warm` runs.
 * @returns {{ begin: (id: string) => void, ground: (id: string) => Promise<any>, alone: () => (string | null), isLand: (id: string) => boolean,
 *   ensure: (id: string, arrival?: object) => Promise<any>, finish: (id: string) => void, release: (id: string) => boolean,
 *   renew: () => void }}
 *   - `begin(id)`: the page will hold this land, or this space alone. `alone()`: that space, on such a page.
 *   - `ground(id)`: what `shapeLand` gives of a land, shaped once and again only after a failure, for the land's own steps to wait for.
 *   - `ensure(id, arrival)` resolves once the space stands. `arrival` (`{ kind, ... }`, by default `'spawn'`) says what to do on the
 *     far side when that is another page: then the promise is never settled, nor is it when the space fails, which `onFailed` tells.
 *   - `finish(id)`: its builders have run, so it stands. `release(id)`: lets it go once left; its next `ensure` builds it afresh.
 *   - `renew()`: loads the page afresh where the visitor is (a newer build is out).
 */
export function createSpaceKeeper({
  registry,
  lands,
  stepsOf,
  shapeLand = () => {},
  standsAlone,
  hostOf,
  holdsNone = () => false,
  cross,
  visitor,
  screen,
  nextFrame,
  warm,
  onBuilt = () => {},
  onReleased = () => {},
  onFailed = () => {},
  warming = 'Preparing shaders',
}) {
  const { spaces, current, isBuilt } = registry,
    isLand = id => lands.includes(id);
  const grounds = new Map(); // by land, once begun
  let alone = null,
    building = Promise.resolve();

  function ground(id) {
    if (!grounds.has(id)) {
      const shaping = Promise.resolve(shapeLand(id));
      grounds.set(id, shaping);
      shaping.catch(() => grounds.delete(id)); // a land chosen again after a failure is begun again
    }
    return grounds.get(id);
  }
  function begin(id) {
    if (isLand(id)) ground(id);
    else alone = id; // a space alone has no ground to shape: its own builders make it
  }
  function finish(id) {
    registry.markBuilt(id);
    onBuilt(id);
  }
  function release(id) {
    if (isLand(id) || current().id === id || !isBuilt(id)) return false;
    const space = spaces[id];
    if (!space) return false;
    registry.markUnbuilt(id);
    onReleased(id, space);
    delete spaces[id];
    return true;
  }
  async function build(id) {
    const steps = await stepsOf(id),
      count = steps.length + 1;
    await runLoadingSteps(steps, {
      count,
      progress: screen.progress,
      drawn: () => nextFrame().then(() => nextFrame()),
    });
    screen.progress(count, count, warming);
    await nextFrame();
    finish(id);
    await warm(spaces[id]);
    screen.handOn(); // whoever asked goes on behind the dark, and ends the bar as the view opens
  }
  function crossTo(land, arrival) {
    cross(land, arrival);
    return never();
  }
  function ensure(id, arrival = { kind: 'spawn' }) {
    if (isBuilt(id)) return building;
    const landStands = lands.some(isBuilt);
    if (isLand(id)) {
      if (landStands || holdsNone() || alone) return crossTo(id, arrival);
    } else {
      const into = arrival.kind === 'spawn' ? { kind: 'set', id } : arrival;
      if (standsAlone(id) && !landStands) return crossTo(id, into);
      const host = hostOf(id);
      if (!isBuilt(host)) return crossTo(host, into);
    }
    const built = building.then(() => (isBuilt(id) ? undefined : build(id)));
    building = built.catch(() => {}); // a space that could not be built does not hold up the next
    return built.catch(error => {
      onFailed(id, error);
      return never();
    });
  }
  function renew() {
    const here = current().id;
    if (!isLand(here)) return cross(here === alone ? here : hostOf(here), { kind: 'set', id: here });
    const { x, z, yaw } = visitor;
    cross(here, { kind: 'travel', x, z, lx: x - Math.sin(yaw) * AHEAD, lz: z - Math.cos(yaw) * AHEAD, name: 'where you were' });
  }
  return { begin, ground, alone: () => alone, isLand, ensure, finish, release, renew };
}
