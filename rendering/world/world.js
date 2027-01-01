/**
 * A whole world in one call: from the data of a place its land, houses, trees and people, a sky with day, night and weather, the picture,
 * someone to walk and fly there, sound, films, the page round it, and what keeps it fast (work on workers, a quality that fits the device,
 * programs made ready before they are seen, frames that rest while nobody looks).
 *
 * ```js
 * const world = await createWorld({
 *   name: 'The valley',
 *   seed: 7,
 *   roads: [{ name: 'The street', line: [[-50, 0], [50, 0]] }],
 *   houses: 10,
 *   people: 20,
 * });
 * world.sky.setHour(21);
 * ```
 *
 * Each part is on from the start. `false` leaves it out; an object changes its options; a function makes another in its stead, from what the
 * engine's own would have been given. Each can be had without the whole, by the call named beside it in {@link WORLD_PARTS}.
 *
 * @level page
 * @need a whole world from its data, in one call
 * @module
 */
import { homeOutlines } from '../../geometry/towns/home-rows.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { createSpaces } from '../../motion/solids/spaces.js';
import { createWalkAndFly } from '../../motion/visitor/walk-and-fly.js';
import { partOf } from '../../runtime/kinds/check-options.js';
import { watchContextLost } from '../../runtime/device/context-lost.js';
import { readDevice } from '../../runtime/device/device.js';
import { pictureLimit } from '../../runtime/device/picture-limits.js';
import { openedByHand } from '../../runtime/device/quality-store.js';
import { painted } from '../../runtime/frames/frame-yield.js';
import { pageShare } from '../../runtime/frames/frame-share.js';
import { createWorldLoop } from '../../runtime/frames/world-loop.js';
import { cardFinishes } from '../gpu/gpu-fence.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { createArrivalWait } from '../../runtime/loading/arrival-wait.js';
import { createLoadingBar } from '../../runtime/loading/loading-page.js';
import { createNamedViews, viewInAddress } from '../../runtime/visitor/named-views.js';
import { createWorldSound, soundFromFirstTouch } from '../../runtime/sound/world-sound.js';
import { createVisitorBird } from '../animals/visitor-bird.js';
import { createRenderContext } from '../gpu/context.js';
import { disposeUniqueMeshRoots } from '../gpu/dispose-meshes.js';
import { createViewportSizer } from '../gpu/viewport.js';
import { GRASS_WHOLE, growGrass } from '../plants/grass-about.js';
import { createNewcomers } from '../loading/newcomers.js';
import { createSentAhead } from '../loading/sent-ahead.js';
import { createBehindOthers } from '../picture/behind-others.js';
import { createShaderWarmup } from '../loading/shader-warmup.js';
import { sightRanges } from './world-places.js';
import { freeBefore, offRoads, openGround, openingView } from './open-ground.js';
import { createWorldAddresses } from './world-addresses.js';
import { createWorldComers, keepWith } from '../../motion/visitor/world-comers.js';
import { worldContract } from './world-contract.js';
import { createWorldFilms, raiseWorldStage } from './world-films.js';
import { rowsOf, worldData } from './world-data.js';
import { birdIn, flyerIn } from './world-flyer.js';
import { raiseHouses } from './world-homes.js';
import { standWorldLamps } from './world-lamps.js';
import { ROAD_WIDTH, createWorldLand } from './world-land.js';
import { standWorldMachines } from './world-machines.js';
import { createWorldNames } from './world-names.js';
import { createWorldTells } from './world-tells.js';
import { createWorldWarmup } from './world-warmup.js';
import { createWorldTitle } from './world-title.js';
import { createWorldPage, layPageGround, newCanvas } from './world-page.js';
import { PAGE_PARTS, WORLD_PARTS, WORLD_WORDS } from './world-parts.js';
import { layWorldPeople, sendAheadForPeople } from './world-people.js';
import { settlePlaces } from './settled-places.js';
import { createWorldLevels } from './world-levels.js';
import { createWorldPicture } from './world-picture.js';
import { createWorldProgress } from './world-progress.js';
import { createWorldQuality } from './world-quality.js';
import { createWorldSky } from './world-sky.js';
import { createBuildingStuffs } from '../towns/building-stuffs.js';
import { createWorldReadout } from './world-readout.js';
import { standOnStage } from './world-stage.js';
import { worldSteps } from './world-steps.js';
import { standWorldTrees } from './world-trees.js';
import { createWorldWorkers } from './world-workers.js';

const LAST_STEPS = ['page', 'waiting', 'picture', 'first'], // of making a world, whatever its parts
  EYES = 1.7, // metres
  HOVER = 0.1, // over a walker's eyes, where one begins on the wing
  FIRST_FRAMES = 3; // drawn behind the title, so that all is on the card when it opens

const STILL_AIR = { day: 1, rain: 0 };

const breath = () => new Promise(done => setTimeout(done)); // the page draws and hears between two steps

/**
 * Makes a world and begins to draw it.
 *
 * @param {object} [options]
 * @param {string} [options.name='A small world']
 * @param {number} [options.seed=0] Decides all that is left to chance.
 * @param {object | Function} [options.land] For `createWorldLand`: `size`, `heightAt`, `hills`, `sea`, `colorAt` ... Without a height of its own
 *   the land is a valley, level where the roads and the houses are. A function may give another land, or a promise of one (`createLaidLand`,
 *   `quarterLand`): `groundAt`, `seaLevel`, `size`, `bound`, `roads`; `border`, in place of `bound` one that follows the ways (`borderBeside`); `softBorder`,
 *   metres before either over which whoever goes on out slackens; if it does not lie round the origin, `extent`, `{ cx, cz, bx, bz }`, the middle and
 *   half the sides of what one can reach; and `map`, what the world's map is told of it over the usual (`streets`, `houses`, `reach` ...);
 *   `told`, a promise kept once it is known what stands there, if that is still worked out: page and `build` go on meanwhile, and people come then;
 *   it is told a `breathe` to wait for between two parts of it, which gives a frame back only after a long slice, as none shows anything yet.
 * @param {{ line: number[][], name?: string, width?: number, surface?: 'earth' | 'cobbles' | 'fieldstones' | 'ruts', riser?: number }[]} [options.roads=[]]
 * @param {number | object[] | object | false | Function} [options.houses] How many, along the roads; or rows of `HOME_FIELDS`; or the options of
 *   `planHomes`, with `houses` and `materials`. None unless given.
 * @param {object | false | Function} [options.stuffs] For `createBuildingStuffs`, what they are built of: `age`, how weathered, and `looks`. Without it
 *   they stand in plain colours.
 * @param {Record<string, object>} [options.styles] Styles for `createHouseKit`, over `HOME_STYLES`; the houses then stand in these.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds (`createKindList`), where a page has more than one
 *   world; else the page's, which `defineKind` tells. A house's `form` and a person's `kind` may name one, and the search finds where it stands.
 * @param {object[] | object | false | Function} [options.machines] Cranes, gates, bridges, engines that work by themselves: rows of
 *   `MACHINE_FIELDS`, or for `standWorldMachines`. None unless given.
 * @param {{ x: number, z: number }[] | object | true | Function} [options.lamps] Street lamps, lit at dusk: `true` for some along the roads, rows of
 *   `LAMP_FIELDS`, or for `standWorldLamps`. None unless given.
 * @param {object | false | Function} [options.grass] For `growGrass`: `flowers`, `clearAt` ... It grows about the visitor on natural land; `false` for none.
 * @param {number | object | false | Function} [options.trees] How many, or for `standWorldTrees`. They keep off the roads, the houses and what the
 *   visitor sees first; `clearAt` adds to that.
 * @param {number | object[] | object | false | Function} [options.people] How many, or rows of `PERSON_FIELDS`, or for `standWorldPeople`: a `list` of
 *   rows and a `count` of how many more. Twenty unless given, where there are roads.
 * @param {{ name: string, x: number, z: number, kind?: string, desc?: string, called?: string, aliases?: string[] }[]} [options.places=[]] What has a name, for the map and the search.
 *   Each has an address, `location/<its name>/` behind the page's, which the bar shows while the visitor is there, and at which the world opens.
 * @param {false | { isFree?: (x: number, z: number, room: number, gone: number) => boolean, plans?: object[], words?: object }} [options.addresses] `false` leaves the address bar alone; `isFree` tells
 *   of trees that the world knows nothing of, so that nobody is set down in one,
 *   and `plans`, those of `standWorldPremises`, of the doors before which somebody will be, so that nobody stands in their way.
 * @param {{ x: number, z: number, up?: number, look?: number[], fly?: boolean }} [options.start] Where the visitor begins, looking at
 *   `look` (`[x, z]`): on the wing just over the ground, or `up` metres over it, and with `fly: false` on foot. At the first road's end, looking along it, unless given.
 * @param {object | false | Function} [options.sky] For `createWorldSky`: `hour`, `dayMinutes`, `weather` ... Without a sky `build` brings the light, and
 *   there is neither `picture` nor `quality`.
 * @param {object | false | Function} [options.picture] For `createWorldPicture`; without it the scene is drawn as it is.
 * @param {object | false | Function} [options.quality] For `createWorldQuality`; without it the middle level holds.
 * @param {object | false | Function} [options.workers] For `createWorldWorkers`; without them the page does all the work itself.
 * @param {object | false | Function} [options.visitor] For `createWalkAndFly`; without one the camera is the world's own to move.
 * @param {string | object | false | Function} [options.bird] What bird the visitor is while they fly: its kind, or for `createVisitorBird`. A golden eagle unless given; with `false`
 *   they fly as an eye alone.
 * @param {object[] | object | Function} [options.views] Named views, rows of `VIEW_FIELDS`, or for `createNamedViews`: the world opens at the first. At another
 *   (by its number key, or `#view=` and its name behind the address) the camera drifts until the visitor takes it. None unless given.
 * @param {true | object | Function} [options.tells] For `createWorldTells`: a card says what a thing is when it is tapped or looked at. None unless given.
 * @param {false | object | Function} [options.names] For `createWorldNames`: the `places` are named over their roofs. `false` leaves them out.
 * @param {object | false | Function} [options.sound] For `createWorldSound`; it begins with the visitor's first touch or key.
 * @param {object[] | object | false | Function} [options.films] The films, or for `createWorldFilms`, with more for `createFilmStage` as `stage`: their camera, their
 *   lines, and in one with a `cast` who acts in it and what they do. None unless given.
 * @param {object | false | Function} [options.title] For `createWorldTitle`: `over`, `sub`, `light`, `theme`, `backdrop` ...; `waits` for a visitor who presses to
 *   come in. A title that the page opened on (`openTitle`) is taken as it stands. Without it the bar alone tells what is made.
 * @param {object | false | Function} [options.map] The page's parts, as `createWorldPage` takes them: so too `wiki`, `search`, `settings`, `controls`, `guide`
 *   and `buttons`.
 * @param {object | Function} [options.wiki] For `createWorldWiki`: `kinds`, `articles` ... None unless given.
 * @param {object | false | Function} [options.search]
 * @param {object | false | Function} [options.settings]
 * @param {object | false | Function} [options.controls]
 * @param {object | false | Function} [options.guide]
 * @param {object | false | Function} [options.buttons]
 * @param {object | false | Function} [options.warm] For `createShaderWarmup`; without it programs are made as they are first seen.
 * @param {object | Function} [options.context] For `createRenderContext`: `fov`, `far` ...
 * @param {(world: object, tell: (text: string) => Promise<void>) => void | Promise<void>} [options.build] Adds what is the world's own, once the rest
 *   stands and before it is shown. `await tell('Raising the towers')` says on the bar what comes next, and resolves once that has been drawn.
 * @param {(seconds: number, world: object) => void} [options.onFrame] Once a frame, before it is drawn. A world that goes on raising houses there tells how much
 *   of them stands, `world.tellRaised({ 'Raising the houses': 0.4 })`: the title stays, and its bar goes on, till all is told as 1
 *   or nothing more of it comes for twenty seconds. What need not all be there at first is told as `{ all: 0.4, inSight: 1 }`: the title waits for what
 *   is in sight. The engine tells of the world's own people.
 * @param {Array<[string, string, (() => void)?]>} [options.keys=[]] Keys of the world's own, told with the others: the key, what it does in words, and, for a
 *   letter, the function that does it: `[['R', 'rain', () => letItRain()]]`.
 * @param {object} [options.words] Over `WORLD_WORDS` and `PAGE_WORDS`.
 * @param {HTMLCanvasElement} [options.canvas] The page's first, or a new one that fills it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {Promise<object>} Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`,
 *   `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `tellRaised(parts)`, `comers` (`createWorldComers`: what is held
 *   only while somebody is near it), `readyBefore(at)`, a promise of all that is made only near the visitor made round a place before they are set down there, null where it is, `comeTo(at)`, the same with a bar over the page if it takes longer than a moment (resolves to false when superseded), `followLevel(parts, told, crowds)` and `crowdsAbout()` (`createWorldLevels`), `farLand`, for a `build` that adds a `createFarCountry` to set: a visit to a place with a `sight` waits for that country, as does its name, `free`, what is kept free of people as it opens (`keptBefore`), `nearby`, who walks near the lens, `took`, how many milliseconds
 *   each step of making it lasted (your own `build` and the `waiting` for textures and workers among them), `breathe()`, to be awaited between the steps of long work (`createBreather`), `opensWith(promise)`, for a `build` that has something made meanwhile
 *   which the first picture shall wait for, `loop` and `dispose()`.
 * @throws {TypeError} In one line, for an option that is not there or holds what it cannot.
 */
export async function createWorld(options = {}) {
  const { name, seed, roads, places, styles, kinds, keys, host, build, onFrame, given, start } = worldData(options),
    say = { ...WORLD_WORDS, ...options.words },
    doc = host.document,
    part = (of, make) => partOf('createWorld', of, given[of], make, WORLD_PARTS[of].options);
  // Every part is settled before any is made, so that what is wrong is told at once and not when half the world stands.
  const makes = {
    context: part('context', ({ canvas, ...more }) => createRenderContext(canvas, more)),
    workers: part('workers', createWorldWorkers),
    land: part('land', createWorldLand),
    stuffs: part('stuffs', createBuildingStuffs),
    houses: part('houses', raiseHouses),
    machines: part('machines', standWorldMachines),
    lamps: part('lamps', standWorldLamps),
    grass: part('grass', ({ clearAt = () => true, openAt = () => true, ...more }) =>
      growGrass({ ...more, clearAt: (x, z) => openAt(x, z) && clearAt(x, z) }),
    ),
    // the author's rule and the world's own hold together
    trees: part('trees', ({ openAt, clearAt, ...more }) => standWorldTrees({ ...more, clearAt: (x, z) => openAt(x, z) && clearAt(x, z) })),
    people: part('people', layWorldPeople),
    sky: part('sky', createWorldSky),
    picture: part('picture', createWorldPicture),
    quality: part('quality', createWorldQuality) ?? (more => createWorldQuality({ ...more, level: 'medium' })),
    visitor: part('visitor', createWalkAndFly),
    bird: part('bird', createVisitorBird),
    sound: part('sound', createWorldSound),
    films: part('films', createWorldFilms),
    views: part('views', createNamedViews),
    tells: part('tells', createWorldTells),
    names: part('names', createWorldNames),
    title: part('title', createWorldTitle),
    warm: part('warm', createShaderWarmup),
  };
  for (const each of PAGE_PARTS) part(each, () => {}); // made by the page, once there is one
  for (const needed of ['context', 'land'])
    if (!makes[needed]) throw new TypeError(`createWorld: a world has a ${needed}: give its options, or a function that makes it`);

  layPageGround(doc);
  const canvas = options.canvas ?? doc.querySelector('canvas:not([aria-hidden])') ?? newCanvas(doc, name);
  canvas.classList.add('wd-canvas');
  const id = name.toLowerCase().replace(/\W+/g, '-'),
    world = { name, seed, kinds, canvas, homes: [], ...makes.context({ canvas }) },
    { renderer, scene, camera, worldGroup, fxScene } = world,
    device = readDevice(host),
    undo = [settlePlaces(scene)];
  if (renderer.renderLists) {
    const behind = (world.behindOthers = createBehindOthers({ renderer, scene }));
    behind.watch(camera);
    undo.push(behind.dispose);
  }
  for (const each of Object.keys(WORLD_PARTS)) world[each] ??= null;
  world.addresses =
    given.addresses === false
      ? null
      : createWorldAddresses(world, { ...given.addresses, given, name, start, isIn: () => hasEntered && !isOver, host });

  // ── What is told while it is made ──
  const steps = ['land', 'houses', 'machines', 'trees', 'sky', 'people', 'page', 'build', 'waiting', 'picture', 'first', 'settling'].filter(
    step => LAST_STEPS.includes(step) || makes[step] || (['build', 'settling'].includes(step) && options.build),
  );
  let bar = null,
    hasEntered = false,
    drawn = 0,
    hasCome = false,
    pictureCame,
    arrivalError;
  const firstPicture = new Promise(resolve => (pictureCame = resolve)); // what is told stays until then
  const progress = createWorldProgress({ steps, words: say, id, storage: host }),
    { begin, clock, tell } = progress;
  world.took = progress.took;
  const levels = createWorldLevels(),
    isWhole = !!openedByHand(id, { storage: host }); // the page was opened on a level that holds nothing back
  const inHurry = ask => (world.workers?.hurry ? world.workers.hurry(ask) : ask());
  // `nearby`: who walks near the lens, a `createNearWalkers` of each crowd system
  Object.assign(world, {
    followLevel: levels.follow,
    crowdsAbout: levels.crowds,
    nearby: new Set(),
    comers: createWorldComers({ hurry: inHurry }),
  });
  keepWith(worldGroup, world.comers);
  world.breathe = createBreather({ unseen: () => !drawn, share: pageShare }); // while no frame shows anything, one given back is only waited for
  const before = []; // what the first picture is not drawn without
  world.opensWith = made => {
    before.push(made);
    made.catch(() => {}); // (told where it is waited for)
  };
  const overlooks = target => world.farLand && target && places.some(place => place.name === target && place.sight);
  world.readyBefore = at => {
    const waits = [world.land?.laidBefore?.(at), world.comers.readyBefore(at)].filter(Boolean);
    if (overlooks(at.place)) {
      // The last trees can be hung but still hidden while the card links their material.
      const country = world.farLand,
        visible = country.beforeView(!hasCome),
        linked = () => world.newcomers?.whenLinked(country.group),
        ready = visible ? visible.then(linked) : linked();
      if (ready) waits.push(ready);
    }
    return waits.length ? Promise.all(waits).then(() => {}) : null;
  };
  const arrivalWait = createArrivalWait({ text: say.arrival, doc });
  undo.push(arrivalWait.dispose);
  world.comeTo = at => arrivalWait(world.readyBefore(at));
  const foresee = at => {
    world.land?.foresee?.(at);
    world.comers.foresee(at);
  };
  function enter() {
    hasEntered = true;
    drawn = 0;
    world.free?.begin();
    world.page?.show();
    fillPhone();
    if (!world.views?.now() && !world.visitor?.going?.()) world.visitor?.begin?.(!!start.fly);
    world.addresses?.start();
  }
  // A phone's browser gives its bars' room to a page that asks as it is pressed.
  function fillPhone() {
    if (device.kind !== 'phone' || host.navigator?.userActivation?.isActive === false) return;
    void stage.frame.requestFullScreen();
    if (stage.view.view.rot) world.page?.edges.say(say.onItsSide, 4);
  }
  const page = { mode: 'play', elapsed: 0, frame: 0 };
  /** How much stands of all that the world goes on raising by its frames, each by the words that tell it, from 0 to 1. */
  const raised = {};
  world.tellRaised = parts => {
    Object.assign(raised, parts);
    canvas.dataset.settled = String(progress.raised(raised)); // what a tool that draws stills waits for
  };
  // whoever is near in the first view stands there before the title goes, whether the world tells of them or not
  let isPeopled = false;
  function tellPeople() {
    const stands = isPeopled ? null : world.people?.raised?.();
    if (!stands) return;
    isPeopled = stands.all >= 1;
    world.tellRaised({ [say.people]: stands });
  }
  // Both rooms and the country beyond a lookout may need frames to finish. Keep drawing behind the title.
  let isArriving = false;
  function firstArrival() {
    const { x, y, z } = camera.position,
      place = world.views?.now?.()?.place;
    if (!overlooks(place) && !world.comers.isWithin({ x, y, z })) return;
    const ahead = camera.getWorldDirection(camera.position.clone()),
      ready = world.readyBefore({ x, y, z, place, look: ahead.add(camera.position) });
    if (!ready) return;
    isArriving = true;
    world.tellRaised({ [say.arrival]: 0 });
    void ready.then(
      () => {
        isArriving = false;
        world.tellRaised({ [say.arrival]: 1 });
      },
      error => {
        arrivalError = error;
        pictureCame();
      },
    );
  }
  host.ROAMWRIGHT = worldContract(world, { page, isShown: () => hasEntered && drawn >= FIRST_FRAMES && !isArriving, draw: drawPicture });
  undo.push(() => delete host.ROAMWRIGHT);
  const begins = { start, named: viewInAddress(host) ?? world.addresses?.view() };
  world.free = freeBefore(given.views, begins);
  const standing = make();
  world.title =
    makes.title?.({
      ...{ name, host, enter: say.enter, again: say.again, failed: say.failed },
      async go(loading) {
        progress.show(loading);
        await standing;
        await firstPicture;
        if (arrivalError) throw arrivalError;
      },
      onEnter: enter,
    }) ?? null;
  const door = world.title?.element?.querySelector?.('.tt-way');
  if (door) door.id ||= 'start'; // what a ready tool presses
  if (!world.title) {
    bar = createLoadingBar({ doc });
    undo.push(bar.dispose);
    progress.show(bar);
  }

  async function make() {
    await breath(); // the title is there first
    world.workers = (await makes.workers?.({ host })) ?? null;
    if (makes.people && typeof given.people !== 'function') sendAheadForPeople(world.workers, { kinds, ...given.people });
    const shared = { parent: worldGroup, camera, seed, workers: world.workers };

    let hasNothingElse = true; // to do but wait: the page then helps its workers with the ground
    await begin('land');
    world.stuffs = makes.stuffs?.({ seed, workers: world.workers }) ?? null;
    const rows = [...rowsOf(given.houses, 'houses'), ...rowsOf(given.machines, 'list')];
    const land = (world.land = await makes.land({
        parent: worldGroup,
        roads,
        seed,
        workers: world.workers,
        surfaces: world.stuffs?.uniforms,
        keepLevel: rows.map(({ x, z }) => [x, z]),
        whole: isWhole,
        breathe: world.breathe,
        isIdle: () => hasNothingElse,
        ...{ renderer, camera },
      })),
      waterLevel = land.seaLevel ?? undefined,
      spaces = (world.spaces = createSpaces({
        id,
        name, // where one stands, far from any place that has a name
        ...{ flyable: true, ground: land.groundAt },
        rim: land.rim ?? land.size / 2,
        ...{ bound: land.bound, border: land.border, softBorder: land.softBorder },
        ...(land.border?.extent ?? land.extent), // of a land that does not lie round the origin
        waterLevel,
        water: waterLevel !== undefined, // which holds one who flies, and is not waded into over the knee
      }));
    hasNothingElse = false;
    world.ground = spaces.worldSpace.ground;
    spaces.worldSpace.lookouts = sightRanges(places, rowsOf(given.views, 'views'), world.ground);
    if (land.solids) spaces.addSolids(spaces.worldSpace, land.solids);

    if (makes.houses) {
      await begin('houses');
      world.houses = makes.houses({
        parent: worldGroup,
        stuffs: world.stuffs,
        roads,
        ground: land.groundAt,
        seed,
        waterLevel,
        kit: styles,
        kinds,
      });
      world.homes = world.houses.homes ?? [];
      addHouses(spaces, homeOutlines(world.homes));
    }
    if (makes.machines) {
      await begin('machines');
      world.machines = await makes.machines({ parent: worldGroup, groundAt: land.groundAt, kinds });
      addHouses(spaces, world.machines.outlines, { room: 0.25 });
    }
    if (makes.lamps) {
      world.lamps = makes.lamps({ parent: worldGroup, camera, renderer, roads, groundAt: land.groundAt, homes: world.homes });
      if (world.lamps.outlines) addHouses(spaces, world.lamps.outlines, { room: 0 });
    }
    const posts = (world.lamps?.lamps ?? []).map(({ x, z }) => ({ x, z, w: 0, d: 0 })),
      engines = (world.machines?.machines ?? []).map(({ x, z, wide }) => ({ x, z, w: wide, d: wide })),
      isOpen = openGround(land, [...world.homes, ...posts, ...engines], roads, start, rowsOf(given.views, 'views'));
    const settled = land.settle?.([...homeOutlines(world.homes), ...(world.machines?.outlines ?? [])]);
    if (makes.trees) {
      await begin('trees');
      const lot = { groundAt: land.groundAt, size: land.size, openAt: isOpen, clearAt: isOpen };
      world.trees = makes.trees({ ...shared, ...lot, wind: () => world.sky?.wind, sun: () => world.sky?.sun }); // once there is a sky
    }
    if (makes.sky) {
      await begin('sky');
      world.sky = makes.sky({
        scene,
        camera,
        renderer,
        space: spaces.worldSpace,
        seed,
        workers: world.workers,
        surfaces: world.stuffs?.uniforms,
      });
    }
    if (makes.grass && land.cover)
      world.grass = makes.grass({
        ...{ parent: worldGroup, camera, seed, waterLevel: land.seaLevel, wind: world.sky?.wind },
        ...{ cover: land.cover, groundAt: land.groundAt, openAt: land.growsAt ?? offRoads(roads, ROAD_WIDTH) },
        ...(isWhole && { reach: GRASS_WHOLE }),
      });
    // Who is about goes round all that stands there. Where that is still worked out (`land.told`), the page and its builder go on meanwhile, and make way for them once it is known: the
    // workers must hear early whom to dress.
    async function setOut(breathe) {
      world.free = world.addresses?.free() ?? world.free; // the houses and the trees stand, and those who come go round it
      const town = { groundAt: land.groundAt, roads, homes: world.homes, kinds, indoors: () => world.premises };
      const own = { flyer: () => flyerIn(world), free: world.free, breathe, isOpening: () => !hasCome };
      const { eye, look, level } = openingView(given.views, begins); // whoever is in view first is made first
      camera.position.set(eye[0], (level ?? land.groundAt(eye[0], eye[2])) + eye[1], eye[2]);
      camera.lookAt(look[0], (level ?? land.groundAt(look[0], look[2])) + look[1], look[2]);
      world.people = await makes.people({ ...shared, ...town, renderer, spaces, ...own });
      if (world.people?.crowds?.near) world.nearby.add(world.people.crowds.near);
      if (world.picture) followPeople();
    }
    if (makes.people && !land.told) {
      await begin('people');
      await setOut(world.breathe);
    }
    await begin('page');
    stand(land.groundAt);
    makePicture();
    makeVisitor();
    await world.films?.ready;
    makePage();
    if (makes.people && land.told) setOutMeanwhile(land.told, setOut);
    world.loop = makeLoop();
    if (options.build) await begin('build');
    else clock('build');
    await build(world, async text => {
      tell(text);
      await painted();
    });
    await world.peopled;
    world.addresses?.begin(); // by the houses and the trees that stand now
    const underfoot = world.readyBefore(camera.position);
    const programs = makes.warm && createWorldWarmup({ renderer, scene, camera, picture: world.picture, make: makes.warm });
    if (programs) undo.push(programs.dispose);
    // the card makes its shaders while the page waits for its workers; not yet where lamps are still to shine, which changes them
    const begun = world.lamps?.shineOn ? null : programs?.all();
    begun?.catch(() => {}); // (it is told of below)
    await begin('waiting');
    hasNothingElse = true;
    await progress.everyOne({
      ground: Promise.all([settled, underfoot, land.stands?.()]),
      map: world.map?.paintAhead?.(world.breathe), // while the workers are still at the ground
      stuffs: world.stuffs?.ready,
      trees: world.trees?.ready,
      sky: world.sky?.ready,
      people: world.people?.ready,
      houses: Promise.all([world.premises?.ready, ...before]),
    });
    world.lamps?.shineOn?.(worldGroup); // on whatever stands there by now, before any of it is drawn
    await begin('picture');
    if (programs) {
      world.newcomers = createNewcomers({ root: scene, link: programs.link });
      undo.push(world.newcomers.dispose);
      await Promise.all([begun, programs.all()]);
      if (world.picture) linkLevel = programs.levels(world.sky.cycle.sun);
    }
    await begin('first');
    viewport.resize();
    world.loop.start();
    // what nobody has seen yet goes to the card before they do
    const ahead = createSentAhead({ renderer, scene, camera, mayGo: () => !page.measuring && !host.document?.hidden });
    undo.push(ahead.dispose);
    void firstPicture.then(ahead.start);
    void firstPicture.then(() => (world.toCard = ahead.send));
    void firstPicture.then(pageShare.shareOut); // from now on somebody sees a frame that comes late
    // raised by all the cores there are, and walked in with some of them left to the frame
    if (world.workers?.keepFewer)
      Promise.all([firstPicture, world.land?.farther]).then(
        () => world.workers.keepFewer(),
        () => {},
      );
    clock('shown');
    return world;
  }

  // ── The picture ──
  const viewport = createViewportSizer({
    renderer,
    width: () => canvas.clientWidth || stage.view.width() || 1,
    height: () => canvas.clientHeight || stage.view.height() || 1,
    limit: pictureLimit(device),
    density: () => host.devicePixelRatio || 1,
    size(width, height, ratio) {
      if (world.picture) return world.picture.size(width, height, ratio);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    onResize: () => world.quality?.rest?.(),
  });
  const stage = standOnStage({
    ...{ device, host, onResize: viewport.resize },
    onTurn: () => world.visitor?.letGo?.(),
    onFullScreen: isFull => world.page?.edges.full?.show(isFull),
  });
  undo.push(stage.dispose);
  let linkLevel = () => null; // before a picture is shown a level may change at once
  function makePicture() {
    const { sky } = world;
    if (!sky || !makes.picture) return;
    const view = { renderer, camera, sky };
    const picture = (world.picture = makes.picture({ ...view, scene, fxScene, whole: isWhole }));
    if (world.people) followPeople();
    if (world.trees) levels.follow({}, level => world.trees.follow?.(level));
    if (world.grass) levels.follow({}, level => world.grass.follow?.(level));
    levels.follow({}, level => world.land.follow?.(level));
    const quality = (world.quality = makes.quality({
      ...view,
      picture,
      name: id,
      renew: () => host.location.reload(), // behind the page's own loading, and not in the middle of a picture
      device,
      resize(share) {
        viewport.setShare(share);
        viewport.resize();
      },
      link: (level, signal) => linkLevel(level, signal),
      onLevel: levels.tell,
      idle: levels.idle,
    }));
    quality.start?.();
    undo.push(
      watchContextLost({
        canvas,
        host,
        getQuality: quality.levelNow ?? (() => 'medium'),
        isInWorld: () => false, // there is nothing to go back to but the page itself, loaded again
        keepOnce: level => quality.store?.keepOnce?.(level),
        keepFit: level => quality.store?.keepFit?.(level),
        hasManualChoice: () => !!quality.chosenQuality?.(),
        onRenew() {},
      }).dispose,
    );
  }
  const followPeople = () => levels.follow({ people: true, crowd: true }, level => world.people.follow?.(level));
  // ── Who is there, and the page ──
  // Has people set out as soon as `told` is kept: whoever builds then waits at their next breath until all are there.
  function setOutMeanwhile(told, setOut) {
    const { breathe } = world;
    let isSettingOut = false;
    world.peopled = told.then(async () => {
      isSettingOut = true;
      const seen = [camera.position.clone(), camera.quaternion.clone()];
      try {
        await setOut(breathe);
      } finally {
        camera.position.copy(seen[0]);
        camera.quaternion.copy(seen[1]);
        world.breathe = breathe;
        isSettingOut = false;
      }
    });
    world.peopled.catch(() => {}); // (told where it is waited for)
    world.breathe = Object.assign(() => (isSettingOut ? world.peopled : breathe()), breathe);
  }
  function stand(groundAt) {
    camera.position.set(start.x, groundAt(start.x, start.z) + (start.up ?? (start.fly ? EYES + HOVER : EYES)), start.z);
    const [x, z] = start.look;
    camera.lookAt(x, groundAt(x, z) + EYES, z);
  }
  // The world's own keys, then the page's; true if it was one of them.
  function press(event) {
    const does = event.repeat ? null : keys.find(([key, , act]) => act && event.code === `Key${key}`)?.[2];
    does?.();
    return !!does || !!world.page?.press(event);
  }
  // The keys of the views: one that leads to a view leads to its place too.
  function turnTo(event) {
    if (!world.views?.press?.(event)) return false;
    if (world.views.now?.()) world.addresses?.seen(world.views.now());
    return true;
  }
  function makeVisitor() {
    const { spaces, land, homes, sky } = world;
    world.visitor =
      makes.visitor?.({
        camera,
        canvas,
        spaces,
        host,
        stage: stage.view,
        bird: makes.bird && birdIn(world, makes.bird, { parent: worldGroup }),
        onKey: event => turnTo(event) || press(event),
        onChange: () => world.page?.edges.fly?.show(),
        onMouse(isTaken, isByBrowser) {
          if (!world.page) return;
          world.page.edges.at('cross').hidden = !isTaken;
          if (isByBrowser) world.page.mouseFreed();
        },
      }) ?? null;
    world.bird = world.visitor?.bird ?? null;
    world.films =
      makes.films?.({
        camera,
        groundAt: land.groundAt,
        host,
        readyBefore: world.readyBefore,
        raiseStage: (films, more) => raiseWorldStage(films, more, { world, renderer, fxScene, camera, worldGroup, kinds, seed }),
        onChange: film => (film ? world.page.hide() : world.page.show()),
      }) ?? null;
    world.views =
      makes.views?.({
        camera,
        canvas,
        ...{ groundAt: land.groundAt, waterLevel: land.seaLevel },
        solids: spaces.solids,
        visitor: world.visitor,
        host,
        readyBefore: world.comeTo,
        ...(sky?.setHour && { setHour: sky.setHour }),
        ...(sky?.holdRain && { setRain: sky.holdRain }),
      }) ?? null;
    world.views?.open?.();
    world.addresses?.begin();
    world.tells =
      makes.tells?.({
        ...{ camera, canvas, places, host, groundAt: land.groundAt, solids: spaces.solids, stage: stage.view },
        isAbout: () => !!world.visitor?.going?.(),
        mayTell: () => !world.page.element.hidden && !world.map?.isOpen?.(),
      }) ?? null;
    if (!makes.sound) return;
    world.sound = makes.sound({
      camera,
      groundAt: land.groundAt,
      air: sky?.env ?? STILL_AIR,
      player: world.visitor?.player ?? null,
      homes,
      seaLevel: land.seaLevel,
    });
    undo.push(soundFromFirstTouch(world.sound, host, { after: firstPicture }));
  }
  function makePage() {
    const { spaces, visitor, land, homes, sky, quality, sound, films, views } = world,
      pageParts = Object.fromEntries(PAGE_PARTS.map(each => [each, options[each]]));
    world.page = createWorldPage({
      ...pageParts,
      ...(visitor?.arrive && world.addresses && { arrive: world.addresses.goTo }),
      ...{ name, spaces, visitor, land, places, roads, homes, sky, sound, films, camera, id, host, words: options.words },
      ...{ stage, foresee },
      title: world.title?.joinSearch ? world.title : null,
      numbers: readout.page,
      people: rowsOf(given.people, 'list').map(row => ({ kind: given.people.kind, ...row })),
      machines: world.machines?.machines,
      kinds,
      indoors: () => world.premises,
      quality: makes.quality && given.quality !== false ? quality : null,
      keys: [
        ...(views?.views ? [[views.views.length > 1 ? `1 – ${Math.min(9, views.views.length)}` : '1', say.views]] : []),
        ...(sky?.turnTo ? [['N', say.day]] : []),
        ...keys.map(([key, does]) => [key, does]),
      ],
      touches: options.tells ? [['Tap', say.tells]] : [],
    });
    for (const each of PAGE_PARTS) world[each] = world.page[each];
    world.title?.tellKeys?.(world.page.keys);
    world.names =
      (places.length &&
        makes.names?.({
          ...{ renderer, camera, canvas, spaces, places, host, stage: stage.view },
          ...(land.bareAt && { groundAt: land.bareAt }),
          mayShow: () => !world.page.element.hidden && !world.map?.isOpen?.(),
          farGround: (x, z) => world.farLand?.heightAt(x, z) ?? null,
          farStands: () => world.farLand?.stands() ?? true,
          getNight: () => (sky ? 1 - sky.env.day : 0),
          keepClear: () => ['compass', 'locname', 'btns', 'minimap', 'quality', 'debug', 'keys'].map(world.page.edges.at),
          add: world.picture?.pipeline?.drawnAtFullSize ?? (sprite => scene.add(sprite)),
        })) ||
      null;
  }

  // ── The frame ──
  const readout = createWorldReadout(world);
  let isOver = false;
  const isBehind = () => world.title?.isOpen() && hasCome;
  function drawPicture(seconds) {
    if (world.picture) {
      world.bird?.carriedIn?.(world.picture.pipeline.temporalAA.carryHistory);
      world.picture.pipeline.temporalAA.carryWalkers(world.nearby);
      world.picture.draw(seconds);
    } else renderer.render(scene, camera);
  }
  const makeLoop = () =>
    createWorldLoop({
      page,
      doc,
      steps: worldSteps(world, { page, onFrame }),
      requestFrame: run => host.requestAnimationFrame(run),
      isPaused: () => isBehind() || isOver,
      render(seconds) {
        drawPicture(seconds);
        tellPeople();
        if (!drawn) {
          canvas.dataset.drawn = ''; // a notice that the page opens can go
          firstArrival();
        }
        if (++drawn === FIRST_FRAMES && hasEntered) world.quality?.settle?.();
        if (hasCome || drawn < FIRST_FRAMES || progress.isRaising() || isArriving) return;
        hasCome = true;
        progress.end();
        // what the card is still at would stand still before the visitor
        void cardFinishes(renderer).then(() => isOver || pictureCame());
      },
      fit: world.quality?.timing,
      ...readout.loop,
    });
  world.dispose = () => {
    if (isOver) return;
    isOver = true;
    world.loop?.dispose();
    for (const each of undo) each();
    for (const each of ['addresses', 'tells', 'names', 'page', 'title', 'films', 'views', 'visitor', 'picture', 'sky', 'lamps', 'machines'])
      world[each]?.dispose?.();
    world.people?.crowds?.dispose?.();
    disposeUniqueMeshRoots([...worldGroup.children], scene);
    renderer.dispose?.();
  };

  try {
    await standing;
  } catch (error) {
    if (!world.title) bar.fail(say.failed);
    throw error;
  }
  if (!world.title) {
    void firstPicture.then(() => (arrivalError ? bar.fail(say.failed) : bar.hide()));
    enter();
  }
  return world;
}
