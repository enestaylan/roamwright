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
 * @level world
 * @need a whole world from its data, in one call
 * @module
 */
import * as THREE from 'three';
import { checkHomes, homeOutlines, nearestOnRoads, planHomes } from '../../geometry/towns/home-rows.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { createSpaces } from '../../motion/solids/spaces.js';
import { checkPeople } from '../../motion/towns/people-rows.js';
import { createWalkAndFly } from '../../motion/visitor/walk-and-fly.js';
import { checkRows, checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { checkOptions, partOf } from '../../runtime/kinds/check-options.js';
import { watchContextLost } from '../../runtime/device/context-lost.js';
import { createFrameLoop } from '../../runtime/frames/frame-loop.js';
import { createLoadingBar } from '../../runtime/loading/loading-page.js';
import { createTitlePage } from '../../runtime/loading/title-page.js';
import { createFirstUse } from '../../runtime/loading/first-use.js';
import { createWorldSound } from '../../runtime/sound/world-sound.js';
import { createRenderContext } from '../gpu/context.js';
import { disposeUniqueMeshRoots } from '../gpu/dispose-meshes.js';
import { MACHINE_FIELDS } from '../machines/machine-fields.js';
import { createShaderWarmup } from '../loading/shader-warmup.js';
import { createWorldFilms } from './world-films.js';
import { standHomes } from './world-homes.js';
import { LAMP_FIELDS, standWorldLamps } from './world-lamps.js';
import { ROAD_FIELDS, createWorldLand } from './world-land.js';
import { standWorldMachines } from './world-machines.js';
import { PLACE_FIELDS, createWorldPage, layPageGround } from './world-page.js';
import { PAGE_PARTS, WORLD_PARTS, WORLD_WORDS } from './world-parts.js';
import { standWorldPeople } from './world-people.js';
import { createWorldPicture } from './world-picture.js';
import { createWorldQuality } from './world-quality.js';
import { createWorldSky } from './world-sky.js';
import { standWorldTrees } from './world-trees.js';
import { createWorldWorkers } from './world-workers.js';

const DATA = ['name', 'seed', 'roads', 'places', 'start', 'styles', 'kinds', 'keys', 'words', 'canvas', 'host', 'build', 'onFrame'],
  START_FIELDS = ['x', 'z', 'up', 'look', 'fly'];

const LAST_STEPS = ['page', 'picture', 'first'], // of making a world, whatever its parts
  EYES = 1.7, // metres
  BREAST = 1.2, // metres over the ground at which a wall stops one who acts, and a film's lens
  FLIGHT = 12, // over the ground, where one begins on the wing
  FIRST_FRAMES = 3, // drawn behind the title, so that all is on the card when it opens
  NOON = 12, // the hour of a world without a sky
  SHORE = 1.5, // metres over the sea from which trees grow
  VERGE = 7, // metres from the middle of a road
  CROWN = 3.5, // and from a house
  GLADE = 16, // and from where the visitor begins
  VIEW = { far: 45, side: 5 }, // what no tree stands in of what they first look at, and to either side of it
  DAY = [6, 19], // the hours it is light, for the key that turns the day
  NOON_AND_NIGHT = [11, 23];

const UP = new THREE.Vector3(0.3, 0.9, 0.3).normalize(), // where the light comes from in a world without a sky
  STILL_AIR = { day: 1, rain: 0 };

const byNumber = (given, field) => (typeof given === 'number' || Array.isArray(given) ? { [field]: given } : given);
const rowsOf = (part, field) => (Array.isArray(part?.[field]) ? part[field] : []); // an author's own, where there are any
const breath = () => new Promise(done => setTimeout(done)); // the page draws and hears between two steps

/**
 * Makes a world and begins to draw it.
 *
 * @param {object} [options]
 * @param {string} [options.name='A small world']
 * @param {number} [options.seed=0] Decides all that is left to chance.
 * @param {object | Function} [options.land] For `createWorldLand`: `size`, `heightAt`, `hills`, `sea`, `colorAt` ... Without a height of its own
 *   the land is a valley, level where the roads and the houses are.
 * @param {{ line: number[][], name?: string, width?: number, surface?: 'earth' | 'cobbles' }[]} [options.roads=[]]
 * @param {number | object[] | object | false | Function} [options.houses] How many, along the roads; or rows of `HOME_FIELDS`; or the options of
 *   `planHomes`, with `houses` and `materials`. None unless given.
 * @param {Record<string, object>} [options.styles] Styles for `createHouseKit`, over `HOME_STYLES`; the houses then stand in these.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds (`createKindList`), where a page has more than one
 *   world; else the page's, which `defineKind` tells. A house's `form` and a person's `kind` may name one, and the search finds where it stands.
 * @param {object[] | object | false | Function} [options.machines] Cranes, gates, bridges, engines that work by themselves: rows of
 *   `MACHINE_FIELDS`, or for `standWorldMachines`. None unless given.
 * @param {{ x: number, z: number }[] | object | true | Function} [options.lamps] Street lamps, lit at dusk: `true` for some along the roads, rows of
 *   `LAMP_FIELDS`, or for `standWorldLamps`. None unless given.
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
 * @param {object | false | Function} [options.sound] For `createWorldSound`; it begins with the visitor's first touch or key.
 * @param {object[] | object | false | Function} [options.films] The films, or for `createWorldFilms`, with more for `createFilmStage` as `stage`: their camera, their
 *   lines, and in one with a `cast` who acts in it and what they do. None unless given.
 * @param {object | false | Function} [options.title] For `createTitlePage`: `over`, `sub`, `links`, `backdrop` ... Without it the bar alone tells what is made.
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
 * @param {(world: object) => void | Promise<void>} [options.build] Adds what is the world's own, once the rest stands and before it is shown.
 * @param {(seconds: number, world: object) => void} [options.onFrame] Once a frame, before it is drawn.
 * @param {Array<[string, string]>} [options.keys=[]] Keys of the world's own, for the controls.
 * @param {object} [options.words] Over `WORLD_WORDS` and `PAGE_WORDS`.
 * @param {HTMLCanvasElement} [options.canvas] The page's first, or a new one that fills it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {Promise<object>} Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`,
 *   `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `loop` and `dispose()`.
 * @throws {TypeError} In one line, for an option that is not there or holds what it cannot.
 */
export async function createWorld(options = {}) {
  checkOptions('createWorld', options, [...DATA, ...Object.keys(WORLD_PARTS)]);
  const {
      name = 'A small world',
      seed = 0,
      roads = [],
      places = [],
      styles,
      kinds,
      keys = [],
      host = globalThis,
      build = () => {},
      onFrame = () => {},
    } = options,
    say = { ...WORLD_WORDS, ...options.words },
    doc = host.document,
    given = {
      ...options,
      houses: byNumber(options.houses ?? false, 'houses'),
      machines: Array.isArray(options.machines) ? { list: options.machines } : (options.machines ?? false),
      lamps: Array.isArray(options.lamps) ? { list: options.lamps } : (options.lamps ?? false),
      trees: byNumber(options.trees, 'count'),
      people: byNumber(options.people ?? (roads.length ? {} : false), Array.isArray(options.people) ? 'list' : 'count'),
      films: byNumber(options.films ?? false, 'films'),
    },
    part = (of, make) => partOf('createWorld', of, given[of], make, WORLD_PARTS[of].options);
  checkWholeRows('createWorld', 'roads', roads, ROAD_FIELDS);
  checkWholeRows('createWorld', 'places', places, PLACE_FIELDS);
  checkWholeRows('createWorld', 'machines', rowsOf(given.machines, 'list'), MACHINE_FIELDS);
  checkWholeRows('createWorld', 'lamps', rowsOf(given.lamps, 'list'), LAMP_FIELDS);
  if (kinds !== undefined && !(kinds instanceof Map))
    throw new TypeError(
      "createWorld: kinds is a list of createKindList(), told by defineKind(family, name, row, { list }); a page's one world needs none",
    );
  checkPeople('createWorld', rowsOf(given.people, 'list'), { kinds, kind: given.people?.kind, looks: given.people?.crowds?.looks });
  checkHomes('createWorld', rowsOf(given.houses, 'houses'), {
    styles: given.houses?.styles ?? (styles && Object.keys(styles)),
    kinds,
  });
  const start = startOf(options.start, roads);
  // Every part is settled before any is made, so that what is wrong is told at once and not when half the world stands.
  const makes = {
    context: part('context', ({ canvas, ...more }) => createRenderContext(canvas, more)),
    workers: part('workers', createWorldWorkers),
    land: part('land', createWorldLand),
    houses: part('houses', raiseHouses),
    machines: part('machines', standWorldMachines),
    lamps: part('lamps', standWorldLamps),
    // the author's rule and the world's own hold together
    trees: part('trees', ({ openAt, clearAt, ...more }) => standWorldTrees({ ...more, clearAt: (x, z) => openAt(x, z) && clearAt(x, z) })),
    people: part('people', standWorldPeople),
    sky: part('sky', createWorldSky),
    picture: part('picture', createWorldPicture),
    quality: part('quality', createWorldQuality) ?? (more => createWorldQuality({ ...more, level: 'medium' })),
    visitor: part('visitor', createWalkAndFly),
    sound: part('sound', createWorldSound),
    films: part('films', createWorldFilms),
    title: part('title', createTitlePage),
    warm: part('warm', createShaderWarmup),
  };
  for (const each of PAGE_PARTS) part(each, () => {}); // made by the page, once there is one
  for (const needed of ['context', 'land'])
    if (!makes[needed]) throw new TypeError(`createWorld: a world has a ${needed}: give its options, or a function that makes it`);

  layPageGround(doc);
  const canvas = options.canvas ?? doc.querySelector('canvas') ?? newCanvas(doc, name);
  canvas.classList.add('wd-canvas');
  const id = name.toLowerCase().replace(/\W+/g, '-'),
    world = { name, seed, kinds, canvas, homes: [], ...makes.context({ canvas }) },
    { renderer, scene, camera, worldGroup, fxScene } = world,
    undo = [];
  for (const each of Object.keys(WORLD_PARTS)) world[each] ??= null;

  // ── What is told while it is made ──
  const steps = ['land', 'houses', 'machines', 'trees', 'sky', 'people', 'page', 'picture', 'first'].filter(
    step => LAST_STEPS.includes(step) || makes[step],
  );
  let step = 0,
    bar = null,
    hasEntered = false,
    drawn = 0,
    pictureCame;
  const firstPicture = new Promise(resolve => (pictureCame = resolve)); // what is told stays until then
  const tell = () => bar?.show(step + 1, steps.length, say[steps[step]]);
  async function begin(what) {
    step = Math.max(0, steps.indexOf(what));
    tell();
    await breath();
  }
  function enter() {
    hasEntered = true;
    drawn = 0;
    world.page?.show();
    world.visitor?.begin?.(!!start.fly);
  }
  // What a ready tool finds the world by (`npx roamwright tool`): it waits for `state.mode` to be `play`, then looks at the rest.
  host.ROAMWRIGHT = {
    world,
    renderer,
    scene,
    camera,
    state: {
      get mode() {
        return hasEntered && drawn >= FIRST_FRAMES ? 'play' : 'title';
      },
      get quality() {
        return world.quality?.getName?.() ?? '';
      },
    },
  };
  undo.push(() => delete host.ROAMWRIGHT);
  const standing = make();
  world.title =
    makes.title?.({
      title: name,
      mount: doc.body,
      doc,
      ways: [
        {
          name: say.enter,
          async go(loading) {
            bar = loading;
            tell();
            await standing;
            await firstPicture;
          },
        },
      ],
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
    const shared = { parent: worldGroup, camera, seed, workers: world.workers };

    await begin('land');
    const rows = [...rowsOf(given.houses, 'houses'), ...rowsOf(given.machines, 'list')];
    const land = (world.land = makes.land({ parent: worldGroup, roads, seed, keepLevel: rows.map(({ x, z }) => [x, z]) })),
      waterLevel = land.seaLevel ?? undefined,
      spaces = (world.spaces = createSpaces({
        id,
        flyable: true,
        ground: land.groundAt,
        bound: land.bound,
        rim: land.size / 2,
        waterLevel,
      }));
    world.ground = spaces.worldSpace.ground;

    if (makes.houses) {
      await begin('houses');
      world.houses = makes.houses({ parent: worldGroup, roads, ground: land.groundAt, seed, waterLevel, kit: styles, kinds });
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
      isOpen = openGround(land, [...world.homes, ...posts, ...engines], roads, start);
    if (makes.trees) {
      await begin('trees');
      world.trees = makes.trees({ ...shared, groundAt: land.groundAt, size: land.size, openAt: isOpen, clearAt: isOpen });
    }
    if (makes.sky) {
      await begin('sky');
      world.sky = makes.sky({ scene, camera, renderer, space: spaces.worldSpace, seed, workers: world.workers });
    }
    if (makes.people) {
      await begin('people');
      world.people = makes.people({ ...shared, renderer, spaces, groundAt: land.groundAt, roads, homes: world.homes, kinds });
    }
    await begin('page');
    stand(land.groundAt);
    makePicture();
    makeVisitor();
    await world.films?.ready;
    makePage();
    world.loop = makeLoop();
    await build(world);
    await Promise.all([world.trees?.ready, world.sky?.ready, world.people?.ready]);
    world.lamps?.shineOn?.(worldGroup); // on whatever stands there by now, before any of it is drawn
    await begin('picture');
    await warm();
    await begin('first');
    fitPage();
    host.addEventListener('resize', fitPage);
    undo.push(() => host.removeEventListener('resize', fitPage));
    host.requestAnimationFrame(world.loop.frame);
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
    const picture = (world.picture = makes.picture({ renderer, scene, camera, fxScene, sky }));
    const quality = (world.quality = makes.quality({
      renderer,
      sky,
      picture,
      camera,
      name: id,
      resize(to) {
        share = to;
        fitPage();
      },
      onLevel: level => world.people?.follow?.(level),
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
    await Promise.all([
      warmup.compiledPaced(scene, camera, scene, picture?.post.on ? picture.post.sceneRT : null),
      picture && warmup.warmPostPasses(),
      warmup.warmShadowPass(scene),
    ]);
  }

  // ── Who is there, and the page ──
  function stand(groundAt) {
    camera.position.set(start.x, groundAt(start.x, start.z) + (start.up ?? (start.fly ? FLIGHT : EYES)), start.z);
    const [x, z] = start.look;
    camera.lookAt(x, groundAt(x, z) + EYES, z);
  }
  /** The stage of the films whose people act, fetched only for a world that has one. */
  async function raiseStage(films, { effects, ...more }) {
    const { createFilmStage } = await import('../films/film-stage.js'),
      { land, spaces, sky, picture, sound, people, workers } = world;
    return createFilmStage({
      ...{
        films,
        parent: worldGroup,
        camera,
        renderer,
        fxScene,
        kinds,
        seed,
        sound,
        workers,
        groundAt: land.groundAt,
        space: spaces.worldSpace,
      },
      // what stops a walker, and the walls that keep a flyer out, felt a little over the ground
      collide: (x, z, radius) =>
        spaces.collide(x, z, radius) || spaces.solids.distance(x, land.groundAt(x, z) + BREAST, z, radius) < radius,
      ...(sky && { air: sky.env, sun: sky.sun, hemi: sky.hemi, wind: sky.wind?.wind }),
      crowds: people?.crowds?.crowds ?? [],
      ...more,
      effects: { ...(picture && { sceneDepth: picture.pipeline.sceneDepth }), ...effects },
    });
  }
  const canTurnDay = () => !!world.sky?.turnTo;
  function turnDay() {
    const hour = world.sky.getHour(),
      isLight = hour > DAY[0] && hour < DAY[1];
    world.sky.turnTo(NOON_AND_NIGHT[isLight ? 1 : 0]);
  }
  function makeVisitor() {
    const { spaces, land, homes, sky } = world;
    world.visitor =
      makes.visitor?.({
        camera,
        canvas,
        spaces,
        host,
        onKey: event => event.code === 'KeyN' && !event.repeat && canTurnDay() && (turnDay(), true),
      }) ?? null;
    world.films =
      makes.films?.({
        camera,
        groundAt: land.groundAt,
        host,
        raiseStage,
        onChange: film => (film ? world.page.hide() : world.page.show()),
      }) ?? null;
    if (!makes.sound) return;
    const sound = (world.sound = makes.sound({
        camera,
        groundAt: land.groundAt,
        air: sky?.env ?? STILL_AIR,
        player: world.visitor?.player ?? null,
        homes,
        seaLevel: land.seaLevel,
      })),
      touches = ['click', 'pointerup', 'keydown'],
      still = () => touches.forEach(touch => host.removeEventListener(touch, wake, true));
    function wake() {
      still();
      sound.mute?.(false);
    }
    // a browser lets a page sound once it was touched; the way in may have been chosen before there was a sound
    if (host.navigator?.userActivation?.hasBeenActive) sound.mute?.(false);
    else touches.forEach(touch => host.addEventListener(touch, wake, true));
    undo.push(still, () => {
      sound.mute?.(true);
      void sound.ctx?.close?.();
    });
  }
  function makePage() {
    const { spaces, visitor, land, homes, sky, quality, sound, films } = world,
      pageParts = Object.fromEntries(PAGE_PARTS.map(each => [each, options[each]]));
    world.page = createWorldPage({
      ...pageParts,
      ...{ name, spaces, visitor, land, places, roads, homes, sky, sound, films, id, host, words: options.words },
      people: rowsOf(given.people, 'list').map(row => ({ kind: given.people.kind, ...row })),
      machines: world.machines?.machines,
      kinds,
      quality: makes.quality && given.quality !== false ? quality : null,
      keys: [...(visitor && canTurnDay() ? [['N', say.day]] : []), ...keys],
    });
    for (const each of PAGE_PARTS) world[each] = world.page[each];
  }

  // ── The frame ──
  let elapsed = 0,
    isOver = false;
  const moment = { hour: NOON, breeze: null }; // what the machines are told of it
  const isBehind = () => world.title?.isOpen() && drawn >= FIRST_FRAMES;
  const makeLoop = () =>
    createFrameLoop({
      requestFrame: run => host.requestAnimationFrame(run),
      isPaused: () => doc.hidden || isBehind() || isOver,
      step(seconds) {
        const { sky, visitor, films, people, trees, land, houses, machines, lamps, page, sound } = world;
        elapsed += seconds;
        if (!films?.update(seconds)) visitor?.update(seconds);
        sky?.update(seconds);
        land.update?.(elapsed);
        houses?.update?.(elapsed, sky?.wind);
        if (machines) {
          moment.hour = sky?.getHour?.() ?? NOON;
          moment.breeze = sky?.wind ?? null;
          machines.update(elapsed, moment);
        }
        if (sky) {
          houses?.light?.(1 - sky.env.day);
          lamps?.update?.(seconds, 1 - sky.env.day);
        }
        people?.update(seconds, sky ? sky.env.lightDir : UP, sky?.getHour?.(), sky?.wind?.wind);
        trees?.update();
        onFrame(seconds, world);
        page.update(seconds, sky ? sky.env.day : 1);
        sound?.update(seconds);
        return true;
      },
      render(seconds) {
        if (world.picture) world.picture.draw(seconds);
        else renderer.render(scene, camera);
        if (!drawn) canvas.dataset.drawn = ''; // a notice that the page opens can go
        if (++drawn !== FIRST_FRAMES) return;
        pictureCame();
        if (hasEntered) world.quality?.settle?.();
      },
      fit: world.quality?.timing,
    });
  world.dispose = () => {
    if (isOver) return;
    isOver = true;
    for (const each of undo) each();
    for (const each of ['page', 'title', 'films', 'visitor', 'picture', 'sky', 'lamps', 'machines']) world[each]?.dispose?.();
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

function startOf(given, roads) {
  const [from, to] = roads[0]?.line ?? [
      [0, 0],
      [0, -20],
    ],
    start = { x: from[0], z: from[1], look: to, ...(given && checkOptions('createWorld: start', given, START_FIELDS)) };
  checkRows('createWorld', 'start', [start], { x: 'number', z: 'number', 'up?': 'number' });
  if (start.up !== undefined && !start.fly)
    throw new TypeError('createWorld: start.up is how high one begins who flies: fly: true goes with it');
  if (!start.look.slice(0, 2).every(Number.isFinite) || start.look.length !== 2)
    throw new TypeError(`createWorld: start looks at a point of the ground, look: [x, z] (it is ${JSON.stringify(start.look)})`);
  return start;
}

function newCanvas(doc, name) {
  const canvas = doc.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', name);
  doc.body.append(canvas);
  return canvas;
}

function raiseHouses({ parent, houses, roads, ground, seed, waterLevel, kit, kinds, lamplight, materials, ...more }) {
  const styles = kit && Object.keys(kit),
    homes = planHomes({ houses, roads, ground, seed, waterLevel, kinds, ...(styles && { styles }), ...more });
  return { homes, ...standHomes({ parent, homes, styles: kit, kinds, lamplight, materials }) };
}

/** Whether a tree may stand at a point: off the roads and the houses, out of the sea, and not before the visitor's eyes as they begin. */
function openGround({ groundAt, seaLevel }, homes, roads, start) {
  const dry = seaLevel === null || seaLevel === undefined ? -Infinity : seaLevel + SHORE,
    [lookX, lookZ] = [start.look[0] - start.x, start.look[1] - start.z],
    away = Math.hypot(lookX, lookZ) || 1;
  function isInView(x, z) {
    const [dx, dz] = [x - start.x, z - start.z],
      ahead = (dx * lookX + dz * lookZ) / away,
      aside = Math.abs(dx * lookZ - dz * lookX) / away;
    return Math.hypot(dx, dz) < GLADE || (ahead > 0 && ahead < VIEW.far && aside < VIEW.side);
  }
  return (x, z) =>
    groundAt(x, z) > dry &&
    !isInView(x, z) &&
    !(roads.length && nearestOnRoads(roads, x, z).away < VERGE) &&
    !homes.some(home => Math.hypot(home.x - x, home.z - z) < Math.hypot(home.w, home.d) / 2 + CROWN);
}
