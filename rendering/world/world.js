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
import { openedByHand } from '../../runtime/device/quality-store.js';
import { painted } from '../../runtime/frames/frame-yield.js';
import { createWorldLoop } from '../../runtime/frames/world-loop.js';
import { cardFinishes } from '../gpu/gpu-fence.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { createLoadingBar } from '../../runtime/loading/loading-page.js';
import { createFirstUse } from '../../runtime/loading/first-use.js';
import { createNamedViews } from '../../runtime/visitor/named-views.js';
import { createWorldSound, soundFromFirstTouch } from '../../runtime/sound/world-sound.js';
import { createVisitorBird } from '../animals/visitor-bird.js';
import { createRenderContext } from '../gpu/context.js';
import { disposeUniqueMeshRoots } from '../gpu/dispose-meshes.js';
import { growGrass } from '../plants/grass-about.js';
import { createNewcomers } from '../loading/newcomers.js';
import { createShaderWarmup } from '../loading/shader-warmup.js';
import { offRoads, openGround } from './open-ground.js';
import { worldContract } from './world-contract.js';
import { createWorldFilms, raiseWorldStage } from './world-films.js';
import { rowsOf, worldData } from './world-data.js';
import { birdIn, flyerIn, flyerKeys } from './world-flyer.js';
import { raiseHouses } from './world-homes.js';
import { standWorldLamps } from './world-lamps.js';
import { ROAD_WIDTH, createWorldLand } from './world-land.js';
import { standWorldMachines } from './world-machines.js';
import { createWorldNames } from './world-names.js';
import { createWorldTells } from './world-tells.js';
import { createWorldTitle } from './world-title.js';
import { createWorldPage, layPageGround, newCanvas } from './world-page.js';
import { PAGE_PARTS, WORLD_PARTS, WORLD_WORDS } from './world-parts.js';
import { sendAheadForPeople, standWorldPeople } from './world-people.js';
import { createWorldPicture } from './world-picture.js';
import { createWorldQuality } from './world-quality.js';
import { createWorldSky } from './world-sky.js';
import { createBuildingStuffs } from '../towns/building-stuffs.js';
import { worldSteps } from './world-steps.js';
import { standWorldTrees } from './world-trees.js';
import { createWorldWorkers } from './world-workers.js';

const LAST_STEPS = ['page', 'waiting', 'picture', 'first'], // of making a world, whatever its parts
  EYES = 1.7, // metres
  FLIGHT = 12, // over the ground, where one begins on the wing
  FIRST_FRAMES = 3, // drawn behind the title, so that all is on the card when it opens
  SETTLE_MS = 10000, // the longest a title waits for what a world raises after its first frame
  DAY = [6, 19], // the hours it is light, for the key that turns the day
  NOON_AND_NIGHT = [11, 23];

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
 *   `quarterLand`): `groundAt`, `seaLevel`, `size`, `bound`, `roads`; if it does not lie round the origin, `extent`, `{ cx, cz, bx, bz }`, the middle and
 *   half the sides of what one can reach; and `map`, what the world's map is told of it over the usual (`streets`, `houses`, `reach` ...);
 *   it is told a `breathe` to wait for between two parts of it, which gives a frame back only after a long slice, as none shows anything yet.
 * @param {{ line: number[][], name?: string, width?: number, surface?: 'earth' | 'cobbles' }[]} [options.roads=[]]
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
 * @param {{ name: string, x: number, z: number, kind?: string, desc?: string }[]} [options.places=[]] What has a name, for the map and the search.
 * @param {{ x: number, z: number, up?: number, look?: number[], fly?: boolean }} [options.start] Where the visitor begins, looking at
 *   `look` (`[x, z]`): on foot, or with `fly` on the wing, `up` metres over the ground. At the first road's end, looking along it, unless given.
 * @param {object | false | Function} [options.sky] For `createWorldSky`: `hour`, `dayMinutes`, `weather` ... Without a sky `build` brings the light, and
 *   there is neither `picture` nor `quality`.
 * @param {object | false | Function} [options.picture] For `createWorldPicture`; without it the scene is drawn as it is.
 * @param {object | false | Function} [options.quality] For `createWorldQuality`; without it the middle level holds.
 * @param {object | false | Function} [options.workers] For `createWorldWorkers`; without them the page does all the work itself.
 * @param {object | false | Function} [options.visitor] For `createWalkAndFly`; without one the camera is the world's own to move.
 * @param {string | object | false | Function} [options.bird] What bird the visitor is while they fly: its kind, or for `createVisitorBird`. A golden eagle unless given; with `false`
 *   they fly as an eye alone.
 * @param {object[] | object | Function} [options.views] Named views, rows of `VIEW_FIELDS`, or for `createNamedViews`: the world opens at the first, or at the
 *   one its address names (`#view=square`), and the camera drifts there until the visitor takes it. None unless given.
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
 * @param {(seconds: number, world: object) => void} [options.onFrame] Once a frame, before it is drawn. A world that goes on raising houses there says so on
 *   its canvas, `world.canvas.dataset.settled = 'false'` until all stands and `'true'` then: the title stays till then.
 * @param {Array<[string, string, (() => void)?]>} [options.keys=[]] Keys of the world's own, told with the others: the key, what it does in words, and, for a
 *   letter, the function that does it: `[['R', 'rain', () => letItRain()]]`.
 * @param {object} [options.words] Over `WORLD_WORDS` and `PAGE_WORDS`.
 * @param {HTMLCanvasElement} [options.canvas] The page's first, or a new one that fills it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {Promise<object>} Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`,
 *   `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `took`, how many milliseconds
 *   each step of making it lasted (your own `build` and the `waiting` for textures and workers among them), `loop` and `dispose()`.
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
    people: part('people', standWorldPeople),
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
    world = { name, seed, kinds, canvas, homes: [], took: {}, ...makes.context({ canvas }) },
    { renderer, scene, camera, worldGroup, fxScene } = world,
    undo = [];
  for (const each of Object.keys(WORLD_PARTS)) world[each] ??= null;

  // ── What is told while it is made ──
  const steps = ['land', 'houses', 'machines', 'trees', 'sky', 'people', 'page', 'build', 'waiting', 'picture', 'first', 'settling'].filter(
    step => LAST_STEPS.includes(step) || makes[step] || (['build', 'settling'].includes(step) && options.build),
  );
  let step = 0,
    bar = null,
    hasEntered = false,
    drawn = 0,
    settlingSince = null, // when what the world still raises by its frames began to be waited for
    hasCome = false,
    pictureCame;
  const firstPicture = new Promise(resolve => (pictureCame = resolve)); // what is told stays until then
  const tell = (text = say[steps[step]]) => bar?.show(step + 1, steps.length, text);
  let since = performance.now(),
    timed = 'start';
  // What has gone by since the last was called belongs to that one.
  function clock(what) {
    const now = performance.now();
    world.took[timed] = Math.round((world.took[timed] ?? 0) + now - since);
    [since, timed] = [now, what];
  }
  async function begin(what) {
    clock(what);
    step = Math.max(0, steps.indexOf(what));
    tell();
    await breath();
  }
  // Waits for all of them; `took.waits` says how long each was waited for, so that it is seen which one keeps the page.
  function everyOne(parts) {
    const from = performance.now(),
      waits = (world.took.waits = {});
    return Promise.all(
      Object.entries(parts).map(async ([part, ready]) => (await ready, (waits[part] = Math.round(performance.now() - from)))),
    );
  }
  function enter() {
    hasEntered = true;
    drawn = 0;
    world.page?.show();
    if (!world.views?.now()) world.visitor?.begin?.(!!start.fly);
  }
  const page = { mode: 'play', elapsed: 0, frame: 0 };
  host.ROAMWRIGHT = worldContract(world, { page, isShown: () => hasEntered && drawn >= FIRST_FRAMES, draw: drawPicture });
  undo.push(() => delete host.ROAMWRIGHT);
  const standing = make();
  world.title =
    makes.title?.({
      ...{ name, host, enter: say.enter, again: say.again, failed: say.failed },
      async go(loading) {
        bar = loading;
        tell();
        await standing;
        await firstPicture;
      },
      onEnter: enter,
    }) ?? null;
  const door = world.title?.element?.querySelector?.('.tt-way');
  if (door) door.id ||= 'start'; // what a ready tool presses
  if (!world.title) {
    bar = createLoadingBar({ doc });
    undo.push(bar.dispose);
    tell();
  }

  async function make() {
    await breath(); // the title is there first
    world.workers = (await makes.workers?.({ host })) ?? null;
    if (makes.people && typeof given.people !== 'function') sendAheadForPeople(world.workers, { kinds, ...given.people });
    const shared = { parent: worldGroup, camera, seed, workers: world.workers };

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
        breathe: createBreather({ unseen: () => !drawn }), // no frame shows anything yet: one given back is only waited for
      })),
      waterLevel = land.seaLevel ?? undefined,
      spaces = (world.spaces = createSpaces({
        id,
        flyable: true,
        ground: land.groundAt,
        bound: land.bound,
        rim: land.rim ?? land.size / 2,
        ...land.extent, // of a land that does not lie round the origin
        waterLevel,
        water: waterLevel !== undefined, // which holds one who flies, and is not waded into over the knee
      }));
    world.ground = spaces.worldSpace.ground;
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
      world.trees = makes.trees({ ...shared, ...lot, crowns: spaces.crowns });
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
      });
    if (makes.people) {
      await begin('people');
      const town = { groundAt: land.groundAt, roads, homes: world.homes, kinds };
      world.people = makes.people({ ...shared, ...town, renderer, spaces, flyer: () => flyerIn(world) });
    }
    await begin('page');
    stand(land.groundAt);
    makePicture();
    makeVisitor();
    await world.films?.ready;
    makePage();
    world.loop = makeLoop();
    if (options.build) await begin('build');
    else clock('build');
    await build(world, async text => {
      tell(text);
      await painted();
    });
    await begin('waiting');
    await everyOne({
      ground: settled,
      stuffs: world.stuffs?.ready,
      trees: world.trees?.ready,
      sky: world.sky?.ready,
      people: world.people?.ready,
    });
    world.lamps?.shineOn?.(worldGroup); // on whatever stands there by now, before any of it is drawn
    await begin('picture');
    await warm();
    await begin('first');
    fitPage();
    host.addEventListener('resize', fitPage);
    undo.push(() => host.removeEventListener('resize', fitPage));
    host.requestAnimationFrame(world.loop.frame);
    clock('shown');
    return world;
  }

  // ── The picture ──
  let share = 1; // of the screen's own texels
  function fitPage() {
    const width = canvas.clientWidth || host.innerWidth || 1,
      height = canvas.clientHeight || host.innerHeight || 1,
      ratio = Math.min(2, host.devicePixelRatio || 1) * share;
    if (world.picture) world.picture.size(width, height, ratio);
    else {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    world.quality?.rest?.();
  }
  function makePicture() {
    const { sky } = world;
    if (!sky || !makes.picture) return;
    const picture = (world.picture = makes.picture({
      renderer,
      scene,
      camera,
      fxScene,
      sky,
      whole: !!openedByHand(id, { storage: host }),
    }));
    const quality = (world.quality = makes.quality({
      renderer,
      sky,
      picture,
      camera,
      name: id,
      renew: () => host.location.reload(), // behind the page's own loading, and not in the middle of a picture
      resize(to) {
        share = to;
        fitPage();
      },
      onLevel(level) {
        world.people?.follow?.(level);
        world.grass?.follow?.(level);
      },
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
  async function warm() {
    if (!makes.warm) return;
    const { picture } = world,
      // a program's first use asks the card for all its uniforms: as each has linked, not all in the first frame
      { useProgram } = createFirstUse({ renderer }),
      warmup = makes.warm({ renderer, scene, camera, useProgram, ...(picture && { postMaterials: picture.materials }) });
    undo.push(warmup.dispose);
    const link = those =>
      Promise.all([
        warmup.compiledPaced(those, camera, scene, picture?.post.on ? picture.post.sceneRT : null),
        warmup.warmShadowPass(those),
      ]);
    world.newcomers = createNewcomers({ root: scene, link });
    undo.push(world.newcomers.dispose);
    await Promise.all([
      link(scene),
      picture && warmup.warmPostPasses(),
      // the names over the picture are drawn last, straight to the page
      picture?.pipeline?.overlay?.children.length && warmup.compiledPaced(picture.pipeline.overlay, camera, picture.pipeline.overlay, null),
    ]);
  }

  // ── Who is there, and the page ──
  function stand(groundAt) {
    camera.position.set(start.x, groundAt(start.x, start.z) + (start.up ?? (start.fly ? FLIGHT : EYES)), start.z);
    const [x, z] = start.look;
    camera.lookAt(x, groundAt(x, z) + EYES, z);
  }
  const canTurnDay = () => !!world.sky?.turnTo;
  function turnDay() {
    const hour = world.sky.getHour(),
      isLight = hour > DAY[0] && hour < DAY[1];
    world.sky.turnTo(NOON_AND_NIGHT[isLight ? 1 : 0]);
  }
  // The world's own keys, and N for the day; true if it was one of them.
  function pressOwn(code) {
    const does = keys.find(([key, , act]) => act && code === `Key${key}`)?.[2] ?? (code === 'KeyN' && canTurnDay() ? turnDay : null);
    does?.();
    return !!does;
  }
  function makeVisitor() {
    const { spaces, land, homes, sky } = world;
    world.visitor =
      makes.visitor?.({
        camera,
        canvas,
        spaces,
        host,
        bird: makes.bird && birdIn(world, makes.bird, { parent: worldGroup, name: id }),
        onKey: event => world.views?.press?.(event) || (!event.repeat && pressOwn(event.code)),
      }) ?? null;
    world.bird = world.visitor?.bird ?? null;
    world.films =
      makes.films?.({
        camera,
        groundAt: land.groundAt,
        host,
        raiseStage: (films, more) => raiseWorldStage(films, more, { world, renderer, fxScene, camera, worldGroup, kinds, seed }),
        onChange: film => (film ? world.page.hide() : world.page.show()),
      }) ?? null;
    world.views =
      makes.views?.({
        camera,
        canvas,
        groundAt: land.groundAt,
        solids: spaces.solids,
        visitor: world.visitor,
        host,
        ...(sky?.setHour && { setHour: sky.setHour }),
        ...(sky?.holdRain && { setRain: sky.holdRain }),
      }) ?? null;
    world.views?.open?.();
    world.tells =
      makes.tells?.({
        ...{ camera, canvas, places, host, groundAt: land.groundAt, solids: spaces.solids },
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
      ...{ name, spaces, visitor, land, places, roads, homes, sky, sound, films, id, host, words: options.words },
      people: rowsOf(given.people, 'list').map(row => ({ kind: given.people.kind, ...row })),
      machines: world.machines?.machines,
      kinds,
      quality: makes.quality && given.quality !== false ? quality : null,
      keys: [
        ...(views?.views ? [[views.views.length > 1 ? `1 – ${Math.min(9, views.views.length)}` : '1', say.views]] : []),
        ...flyerKeys(world),
        ...(visitor && canTurnDay() ? [['N', say.day]] : []),
        ...keys.map(([key, does]) => [key, does]),
      ],
      touches: options.tells ? [['Tap', say.tells]] : [],
    });
    for (const each of PAGE_PARTS) world[each] = world.page[each];
    world.title?.tellKeys?.(world.page.keys);
    world.names =
      (places.length &&
        makes.names?.({
          ...{ renderer, camera, canvas, spaces, places, host },
          mayShow: () => !world.page.element.hidden && !world.map?.isOpen?.(),
          getNight: () => (sky ? 1 - sky.env.day : 0),
          keepClear: () => [world.map?.elements?.mini, world.guide?.element],
          add: world.picture?.pipeline?.drawnAtFullSize ?? (sprite => scene.add(sprite)),
        })) ||
      null;
  }

  // ── The frame ──
  let isOver = false;
  const isBehind = () => world.title?.isOpen() && hasCome;
  // What a world goes on raising frame by frame is waited for, as long as it says on its canvas that not all of it stands.
  function isSettling() {
    if (canvas.dataset.settled !== 'false') return false;
    if (settlingSince === null) {
      settlingSince = performance.now();
      step = steps.indexOf('settling');
      if (step >= 0) tell();
    }
    return performance.now() - settlingSince < SETTLE_MS;
  }
  function drawPicture(seconds) {
    if (world.picture) world.picture.draw(seconds);
    else renderer.render(scene, camera);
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
        if (!drawn) canvas.dataset.drawn = ''; // a notice that the page opens can go
        if (++drawn === FIRST_FRAMES && hasEntered) world.quality?.settle?.();
        if (hasCome || drawn < FIRST_FRAMES || isSettling()) return;
        hasCome = true;
        world.took.settling = settlingSince === null ? 0 : Math.round(performance.now() - settlingSince);
        // what the card is still at would stand still before the visitor
        void cardFinishes(renderer).then(() => isOver || pictureCame());
      },
      fit: world.quality?.timing,
    });
  world.dispose = () => {
    if (isOver) return;
    isOver = true;
    world.loop?.dispose();
    for (const each of undo) each();
    for (const each of ['tells', 'names', 'page', 'title', 'films', 'views', 'visitor', 'picture', 'sky', 'lamps', 'machines'])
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
    void firstPicture.then(bar.hide);
    enter();
  }
  return world;
}
