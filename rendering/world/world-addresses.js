/**
 * The addresses of a world that `createWorld` makes: each of its places at `location/<its name>/` behind the page's own folder, the bar that
 * follows the visitor there, and the way to a place, which is one and the same from an address, the search, the map, a number key and the
 * browser's Back and Forward.
 *
 * ```js
 * const mill = { name: 'The old mill', x: 40, z: -12, reach: 8 },
 *   spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 }),
 *   world = { spaces, visitor: { hover: ({ eye }) => console.log(eye) } }, // `createWorld` hands itself
 *   addresses = createWorldAddresses(world, {
 *     given: { places: [mill] },
 *     name: 'The valley',
 *     start: { x: 0, z: 0, look: [0, 1] },
 *     isIn: () => true,
 *     host: { location: { pathname: '/valley.html' } }, // the browser's window
 *   });
 * addresses.list.pathOf(addresses.list.rows[0]); // 'location/the-old-mill'
 * addresses.isFree(26, -12, 2.6, 0); // no tree about the eye
 * addresses.goTo(mill); // before it, just over the ground, and the bar says so
 * ```
 *
 * @level world
 * @need the address of every place of a world, and the way to a place from wherever it was asked for
 * @module
 */
import { createHouseFronts } from '../../geometry/premises/house-fronts.js';
import { keptBefore } from '../../motion/towns/kept-free.js';
import { createPlaceStands } from '../../motion/visitor/place-stands.js';
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { createAddressBar, worldFolder } from '../../runtime/pages/address-bar.js';
import { addressSlug, createPlaceAddresses } from '../../runtime/pages/place-addresses.js';
import { addressedPlaces } from './world-places.js';

// Of the ground before whoever opens the page at a place, metres and seconds: a step or two about them, so that nobody stands or walks right before their eyes.
const BEFORE_PLACE = Object.freeze({ near: 4, wide: 2, far: 6, seconds: 12 });

/** What the option `addresses` of `createWorld` takes. */
export const ADDRESS_OPTIONS = Object.freeze(['isFree', 'plans', 'words']);

/**
 * Makes them, before anything of the world stands: two places of one address are refused at once.
 *
 * @param {object} world What `createWorld` holds: its parts are asked for when they are there.
 * @param {object} options
 * @param {object} options.given The options of `createWorld`, read: the places are told by them.
 * @param {string} options.name The world's.
 * @param {{ x: number, z: number, look: number[] }} options.start Where the visit begins in a world without views.
 * @param {() => boolean} options.isIn Whether the visitor has entered.
 * @param {(x: number, z: number, room: number, gone: number) => boolean} [options.isFree] As `createPlaceStands` takes it: the author's word on trees that are no solids.
 * @param {object[]} [options.plans] The houses one walks into, as `standWorldPremises` takes them: with them a door is known before its house stands.
 * @param {object} [options.words] Over `ADDRESS_WORDS`.
 * @param {object} options.host The browser's window.
 * @returns {{ list: ReturnType<typeof createPlaceAddresses>, bar: ReturnType<typeof createAddressBar> | null, goTo: (to: { name: string, x: number, z: number }) => void,
 *   isFree: (x: number, z: number, room: number, gone: number) => boolean, view: () => string | null, free: () => ReturnType<typeof keptBefore>, begin: () => void, seen: (view: { place?: string } | null) => void, start: () => void, dispose: () => void }} `goTo` leads to whatever was found or picked, a place or not; `view`: the name of the view the page opens at,
 *   where the place its address says has one; `isFree` checks a point along another view against the same trees as an arrival; `free`: the ground before a place the page opens at, kept free of people for its first seconds as the
 *   people are about to come, null where its view keeps it or there is no such place; `begin` sets the visitor
 *   down where the page's address says, once by the bare land and again when all stands; `seen` is told of a view gone to by its key; `start` lets the bar follow. `bar` is
 *   null for a page behind which no address can stand (`worldFolder`).
 */
export function createWorldAddresses(world, { given, name, start, isIn, host, ...options }) {
  const isClear = (x, z, room) => !world.trees?.places?.some?.(tree => Math.hypot(tree.x - x, tree.z - z) < room),
    { isFree = isClear, plans, words } = checkOptions('createWorld: addresses', options, ADDRESS_OPTIONS),
    list = createPlaceAddresses(addressedPlaces(given), { call: 'createWorld' }),
    views = given.views?.views ?? [],
    byPlace = new Map();
  for (const view of views) {
    if (!view.place) continue;
    const row = list.find(`location/${addressSlug(view.place)}`) ?? list.rows.find(place => place.name === view.place);
    if (!row) throw new TypeError(`createWorld: views: "${view.name}" is the view of "${view.place}", and there is no such place`);
    if (!byPlace.has(row)) byPlace.set(row, view);
  }
  const placeOf = view => [...byPlace.keys()].find(row => byPlace.get(row) === view) ?? null;

  // What several houses are together, as the search finds it, has no door of its own.
  const fronts = plans ? createHouseFronts(plans) : null,
    doorOf = place => (place.isPiece || place.sight ? null : ((fronts ?? world.premises)?.doorOf?.(place) ?? null));
  let standAt = null, // once there is a land
    isOver = false;
  function standOf(place) {
    const view = byPlace.get(place);
    if (view && !doorOf(place) && world.views?.standAt) return world.views.standAt(view);
    standAt ??= createPlaceStands({
      spaces: world.spaces,
      towards: views[0] ? { x: views[0].eye[0], z: views[0].eye[2] } : start,
      doorOf,
      isFree,
    });
    return standAt(place);
  }
  function home() {
    if (views[0] && world.views?.standAt) return world.views.standAt(views[0]);
    const [x, z] = start.look,
      over = (px, pz, up) => [px, world.spaces.space.ground(px, pz) + up, pz];
    return { eye: over(start.x, start.z, start.up ?? 1.8), look: over(x, z, 1.7) };
  }
  // Sets the visitor down, by the engine's own visitor just over the ground, and by another as that arrives.
  function lead(place, stand = place ? standOf(place) : home()) {
    const { visitor } = world;
    const lookout = place?.sight && byPlace.get(place);
    if (lookout) world.views.hover(lookout);
    else if (stand && visitor.hover) visitor.hover(stand);
    else visitor.arrive?.(place ?? start);
  }
  // Where the land is laid finely and the things of a street are made only as somebody comes near, that is done before they stand there: they are where they were for that moment. Whoever asks again meanwhile goes there instead.
  let onWay = null;
  function whenLaid({ x, y, z, look, place }, go) {
    const way = (onWay = {}),
      ready = (world.comeTo ?? world.readyBefore)?.({ x, y, z, look, place });
    function arrive(current) {
      if (onWay !== way || isOver) return;
      onWay = null;
      if (current !== false) go();
    }
    if (ready) void ready.then(arrive);
    else arrive();
  }
  function travel(place, then = () => {}) {
    const stand = place ? standOf(place) : home(),
      [x, y, z] = stand?.eye ?? [(place ?? start).x, undefined, (place ?? start).z],
      look = stand?.look && { x: stand.look[0], y: stand.look[1], z: stand.look[2] };
    whenLaid({ x, y, z, look, place: place?.name }, () => {
      lead(place, stand);
      then();
    });
  }

  const base = worldFolder(host.location),
    bar =
      base === null
        ? null
        : createAddressBar({
            ...{ name, places: list, base, words, host, lead: place => travel(place) },
            where: () => (onWay ? null : (world.visitor?.where?.() ?? null)), // (it says where they go to, meanwhile)
            counts: place => !place.sight, // passing under a lookout is not a visit to what it looks at
            within: () =>
              placeOf(world.views?.now?.()) ?? (world.premises?.isIn?.() ? (list.rows.find(world.premises.isOf) ?? null) : null),
            say: line => world.page?.edges.say(line, 6),
            isActive: () =>
              isIn() && !!world.visitor && !world.page?.element.hidden && !world.films?.isPlaying?.() && !world.wiki?.isOpen?.(),
          });
  return {
    list,
    bar,
    isFree,
    goTo(to) {
      const place = (to.place?.name ? list.rowOf(to.place) : null) ?? list.rowOf(to); // the map hands the place itself, the search what it is of
      if (place) return travel(place, () => bar?.travelled(place));
      whenLaid(to, () => {
        world.visitor.arrive(to);
        bar?.travelled(place);
      });
    },
    view: () => byPlace.get(bar?.opened)?.name ?? null,
    free() {
      const place = bar?.opened;
      if (!place || (byPlace.has(place) && !doorOf(place))) return null;
      const stand = standOf(place);
      if (!stand) return null;
      const [x, y, z] = stand.eye;
      return keptBefore({ eye: [x, y - world.spaces.space.ground(x, z), z], look: stand.look }, BEFORE_PLACE);
    },
    begin() {
      if (bar?.opened && world.visitor) lead(bar.opened);
    },
    seen: view => bar?.travelled(placeOf(view)),
    start: () => world.visitor && bar?.start(),
    dispose() {
      isOver = true;
      bar?.dispose();
    },
  };
}
