/**
 * Runs every example the docs print: the README, the pages of docs/ and of its catalogue, the `@example` parts of the modules' comments, and the block
 * each component's opening comment shows, which the catalogue reprints as that component's example. A reprint that is word for word its module's block
 * is one example, named by both: a change to either runs it.
 * The guide docs/make-a-world.md begins with the files `npx roamwright new` lays, word for word; what follows them changes that place.
 * An example may name what the page around it has (a scene, a figure, a clock); `AROUND` stands in for that and nothing else, so a
 * name the engine no longer exports, or an option it no longer takes, is found here.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { afterEach, beforeEach, describe } from 'node:test';
import * as THREE from 'three';
import * as engine from '../index.js';
import { importPaths, readComponents, withImports } from '../scripts/catalogue.mjs';
import { fakePage } from '../tools/fake-page.mjs';
import { todayJobs } from '../geometry/people/crowd-today-jobs.js';
import { GB } from '../geometry/builder/builder.js';
import { oarPorts } from '../geometry/ships/ship-oars.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { createKitFrame } from '../geometry/towns/house-kit-frame.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { townFrame } from '../geometry/towns/town-frame.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { createCampPart } from '../rendering/props/camp-parts.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { vehicleJobs } from '../geometry/vehicles/vehicle-jobs.js';
import { FIGURE_ACTS } from '../motion/people/figure-acts.js';
import { houseJobs } from '../motion/towns/house-people.js';
import { createWorld } from '../rendering/world/world.js';
import { standWorldPeople } from '../rendering/world/world-people.js';
import * as place from '../examples/small-place/place.js';
import { WORLD_FILES, layWorld } from '../scripts/roamwright.mjs';
import { LOOK, people } from './figure-stage.js';
import { contextOf, crowdsOf, rendererOf, skyOf, withoutCard } from './world-around.js';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const Script = Object.getPrototypeOf(async () => {}).constructor;

const worlds = []; // that an example made: one not let go looks for new meshes for ever, and the run never ends
async function makeWorld(options) {
  const made = await createWorld(withoutCard(options));
  worlds.push(made);
  return made;
}

// Who does nothing, whatever is asked of them; and uniforms that take any value.
const nobody = () => new Proxy(() => {}, { get: (_, name) => (name === 'then' || typeof name === 'symbol' ? undefined : nobody()) }),
  valuesOf = () => new Proxy({}, { get: (kept, name) => (kept[name] ??= { value: Object.assign(new THREE.Vector4(), { setRGB() {} }) }) });

// What a page around an example has. Each is made anew for every example.
const groundAt = () => 0,
  roads = [{ line: [[-50, 0], [50, 0]] }]; // prettier-ignore
// The delayed crowd reads a storey from the worker, including its doors and the walls people walk around.
const refectory = {
  name: 'refectory',
  plan: {
    name: 'Refectory',
    at: [40, 12],
    outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
    storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'refectory', doors: [{ at: [0, 6], wide: 1.4 }] } }],
  },
  rows: [{ room: 'hall', does: 'eat', many: 6 }],
};
const todays = { ...todayJobs(), ...vehicleJobs(), ...houseJobs([refectory]) };
const AROUND = {
  canvas: () => document.querySelector('canvas'),
  panel: () => document.body,
  scene: () => new THREE.Scene(),
  seconds: () => 1.5,
  onFrame: () => work => work(1.5),
  temporalAA: () => ({ carryHistory() {} }),
  assert: () => assert,
  beetles: () => ({ begin() {}, place() {}, end() {} }),
  town: () => ({ stone: new GB(), Y: groundAt }),
  plan: () => ({
    ...{ depth: 60, wall: 0x8a8072, gates: [{ side: 'back', u: 0 }] },
    outline: [
      { a: [-40, 60], b: [40, 60] },
      { a: [40, 60], b: [40, 0] },
    ],
  }),
  body: () => Object.assign(new THREE.BoxGeometry(), { userData: { grip: { hands: [0, 0.9, 0.4] } } }),
  boat: () => ({
    group: new THREE.Group(),
    ports: oarPorts({ oars: { banks: [0.6], n: 1, z: 0, gap: 1, reach: [0.6, 2] } }, { frame: () => [0.7], uAt: () => 0 }),
  }),
  night: () => 0,
  country: () => ({ heightAt: groundAt, edgesAhead: () => false }), // a laid land with no kerb left to lay
  eye: () => ({ x: 0, y: 1.6, z: 0 }),
  barrier: () => new THREE.Object3D(),
  family: () => ({ id: 'family' }),
  crowd: () => ({ createUpdater: ({ isGateOpen }) => ({ updateCrowds: () => assert.equal(typeof isGateOpen, 'function') }) }),
  kit: () => createKitFrame().kitNew(),
  // a town's kit, as the land that has it gives its builders: the house kit's, the land's own among them (rock, grey, strata, cliff,
  // rig), in the frame of a plan with a cleft and a cliff
  city: () => {
    const plan = { yaw: 0, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [], waterline: [[-160, 0], [160, 0]], cleft: { pts: [[0, -40], [0, 60]], width: 30 }, cliff: { off: 7 } }, // prettier-ignore
      kit = createKitFrame().kitNew();
    for (const name of ['rock', 'grey', 'strata', 'cliff', 'rig']) Object.assign((kit[name] = new GB()), { M: kit.stone.M });
    return {
      ...kit,
      p: plan,
      f: townFrame({ id: 'port', plan, x: 0, z: 0, water: 0 }),
      Y: groundAt,
      solid() {},
      herds: [],
      sp: { decks: [] },
      G: groundAt,
    };
  },
  // a page's figure builder and assembler
  buildBody: () => engine.createFigureBuilder().buildBody,
  assembleFigure: () => engine.createFigureAssembler({ material: new THREE.MeshStandardMaterial({ vertexColors: true }) }).assembleFigure,
  // a camp's part: the house kit's meshes in a space, at a spot, as a page that lays a camp has made it; and the world's own prop builders its lines ask for
  part: () => {
    const houseKit = createHouseKit({ shapes: createUnitShapes() }),
      mat = new THREE.MeshBasicMaterial();
    return createCampPart({
      space: { id: 'camp', group: new THREE.Group(), nearGroups: [], ticks: [] },
      spot: { x0: 0, z0: 0, Y: groundAt },
      getEye: () => new THREE.Vector3(),
      ...createHouseKitMeshes({ materials: { stone: mat, rubble: mat, wood: mat }, kitNew: houseKit.kitNew }),
    });
  },
  cookfire: () => () => {},
  woodpile: () => () => {},
  drawStakes: () => () => {},
  into: () => new GB(), // the builder a part writes into
  groundAt: () => (x, z) => 0.02 * (x + z),
  // a straight cut with a level bed, and one figure that stands in it
  route: () => {
    const half = 1.3,
      stations = [0, 10].map(z => ({ x: 0, z, floor: 0, half }));
    return engine.createPassageRoute([engine.createPassageSurface(engine.buildPassage({ stations }))]);
  },
  actor: () => people()(LOOK),
  renderer: () => rendererOf(),
  camera: () => new THREE.PerspectiveCamera(),
  geometry: () => new THREE.BoxGeometry(),
  material: () => new THREE.MeshStandardMaterial(),
  texture: () => new THREE.Texture(),
  highlightMaterial: () => new THREE.MeshBasicMaterial(),
  // what a world has made by the time it makes the next of its parts
  worldGroup: () => new THREE.Group(),
  groundAt: () => groundAt,
  land: () => ({ groundAt, size: 900, seaLevel: null }),
  spaces: () => engine.createSpaces({ id: 'world', ground: groundAt, bound: 400 }),
  roads: () => roads,
  homes: () => [],
  places: () => [...place.places],
  workers: () => null,
  sky: () => skyOf(),
  visitor: () => ({
    player: { grounded: true, vx: 0, vz: 0 },
    going: () => null,
    where: () => ({ x: 0, y: 0, z: 0, yaw: 0 }),
    arrive() {},
  }),
  resize: () => () => {},
  // the whole of it, for what is stood in it and for whoever measures it
  world: () => ({
    ...{ worldGroup: new THREE.Group(), land: { groundAt } },
    ...{
      stuffs: { materials: { cloth: new THREE.MeshStandardMaterial(), glass: new THREE.MeshStandardMaterial() } },
      ground: groundAt,
      workers: null,
    },
    ...{ camera: new THREE.PerspectiveCamera(), canvas: document.querySelector('canvas'), renderer: rendererOf() },
    ...{ picture: { memory: () => ({ meshes: 0, textures: 0, targets: 0 }) }, quality: { byHand: { steps: [], start: {}, use() {} } } },
  }),
  step: () => () => true,
  render: () => () => {},
  quality: () => null,
  picture: () => ({
    post: { on: true, sceneRT: new THREE.WebGLRenderTarget(), maskScene: new THREE.Scene(), maskRT: new THREE.WebGLRenderTarget() },
    materials: () => [],
    pipeline: { overlay: new THREE.Scene() },
  }),
  // what most pages have made by themselves
  dt: () => 1 / 60,
  frame: () => 1,
  heightAt: () => groundAt,
  room: () => startRoom('room', { x: 0, z: 0 }),
  sun: () => new THREE.DirectionalLight(),
  hemi: () => new THREE.HemisphereLight(),
  openLight: () => new THREE.PointLight(),
  direction: () => new THREE.Vector3(0.3, 0.9, 0.3),
  dome: () => new THREE.Mesh(),
  skyMaterial: () => ({ uniforms: valuesOf() }),
  fxScene: () => new THREE.Scene(),
  skyMask: () => new THREE.Mesh(),
  rock: () => new THREE.Texture(),
  stone: () => new THREE.Texture(),
  blocks: () => new THREE.Texture(),
  plaster: () => new THREE.Texture(),
  weave: () => new THREE.Texture(),
  skyTexture: () => new THREE.Texture(),
  walkers: () => [],
  // the sky's light now, as `updateRoomLight` takes it
  daylight: () => ({
    ...{ day: 1, dusk: 0, wet: 0, dust: 0, nightSky: 1, time: 0 },
    ...{ horizon: new THREE.Color(), zenith: new THREE.Color(), sunColor: new THREE.Color(), sunDir: new THREE.Vector3(0, 1, 0) },
  }),
  // a rock's strata, as `createStrataMaterial` tells them
  palette: () =>
    Object.fromEntries(['dark', 'light', 'iron', 'shale', 'dust', 'lichen', 'crust', 'snow'].map(name => [name, [0.3, 0.25, 0.2]])),
  crumple: () => new THREE.Texture(),
  tree: () => new THREE.ConeGeometry().setAttribute('color', new THREE.BufferAttribute(new Float32Array(300), 3)),
  sea: () => ({ uniforms: valuesOf() }),
  uniforms: () => valuesOf(),
  river: () => ({ level: -4.2, wide: 190, edge: 0, wakes: nobody() }),
  water: () => ({ material: { uniforms: valuesOf() } }),
  harbour: () => new THREE.Group(),
  matrix: () => new THREE.Matrix4(),
  rigging: () => new THREE.Object3D(),
  hinge: () => new THREE.Object3D(),
  player: () => ({ x: 0, z: 0 }),
  wind: () => ({ x: 1, z: 0, speed: 2 }),
  env: () => ({ ...skyOf().env, fog: new THREE.Color(), ambIntensity: 0.5 }),
  sites: () => [],
  cuts: () => [],
  // workers that do their jobs at once, where the page is
  pool: () => ({
    pooled: () => false,
    poolSize: () => 0,
    run: async (job, input) => (todays[job] ? todays[job](input) : [{ data: new Uint8Array(2), width: 1, height: 1 }]),
  }),
  self: () => ({ addEventListener() {}, postMessage() {} }),
  state: () => ({ quality: 'high' }),
  // a level of quality, as `createQualityLevels` and `createLevelFit` have given it
  levels: () => ({ device: { aim: 'performance' }, presets: { high: {} } }),
  fit: () => ({ cardTime: () => 8 }),
  figures: () => ({ worldScale: 1, worldLeast: 0.7 }),
  store: () => ({ keptChoice: () => null, keptFit: () => null, keptOnce: () => null, keptScale: () => null }),
  sceneDepth: () => ({ uSoft: { value: 0 } }),
  // the guides'
  place: () => place,
  jug: () => ({
    name: 'The jug',
    ...{ x: -27, z: 2 },
    cast: { livia: { p: [-1, 0], face: [6, 0] } },
    steps: [
      [0, 'prop', 'jug', 'hand', 'livia'],
      [1, 'act', 'livia', 'give'],
    ],
  }),
  createWorld: () => makeWorld,
};

// And what only a page of a world's own can do is done by nobody here.
for (const name of [
  ...['spawn', 'put', 'emit', 'pools', 'emitters', 'schedule', 'fx', 'flush', 'direct', 'bar', 'layGround', 'goTo', 'openingView', 'post'],
  ...['createComposer', 'getFrame', 'postMaterials', 'useProgram', 'putToUse', 'names', 'renderMirror', 'setMist', 'drawnSize'],
  ...['deviceQuality', 'applyQuality', 'setDrawScale', 'warmShaders', 'getQuality', 'isInWorld', 'keepOnce', 'keepFit', 'hasManualChoice'],
  ...['onRenew', 'onReload', 'page', 'lands', 'notes', 'stand', 'journey', 'stage', 'prepare', 'isBuilt', 'current', 'ensure', 'pageOf'],
  ...['pathOf', 'view', 'enter', 'show', 'arrival'],
])
  AROUND[name] = nobody;

// These need a card to draw on: what they are given is what stands in for them.
const CARDLESS = {
  'rendering/world/world.js': { createWorld: makeWorld },
  'rendering/gpu/context.js': { createRenderContext: () => contextOf() },
  'rendering/world/world-sky.js': { createWorldSky: skyOf },
  'rendering/world/world-quality.js': { createWorldQuality: () => ({ start() {}, settle() {}, timing: null }) },
  'rendering/world/world-people.js': { standWorldPeople: options => standWorldPeople({ ...options, createCrowds: crowdsOf() }) },
};

// A crowd whose people all share the first body that is made: a body is a second's work here, and a crowd has some twenty.
let sharedLook = null;
const createCrowdSystem = options => {
  const { buildBody } = engine.createFigureBuilder(),
    buildCrowdLook = (look, seed) => (sharedLook ??= createCrowdLookBuilder({ buildBody })(look, seed));
  return engine.createCrowdSystem({ ...options, buildCrowdLook });
};

// Where an example's imports lead: the engine by its package's name, Three.js by its own, and the guide's place by its file's.
async function from(path) {
  if (path === './place.js') return place;
  if (path === 'roamwright') return { ...engine, createRenderContext: () => contextOf(), createCrowdSystem, createWorld: makeWorld };
  if (!path.startsWith('roamwright/')) return import(path);
  const name = path.slice(11);
  return { ...(await import(`../${name}`)), ...CARDLESS[name] };
}

async function run(code) {
  const names = new Map(Object.entries({ document: globalThis.document, window: globalThis }));
  for (const [, all, some, path] of code.matchAll(/^import (?:\* as (\w+)|\{([^}]*)\}) from '([^']+)';$/gm)) {
    const module = await from(path);
    if (all) names.set(all, module);
    else
      for (const name of some.split(',').map(word => word.trim())) {
        assert.ok(name in module, `${path} exports no ${name}`);
        names.set(name, module[name]);
      }
  }
  const body = code
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
    .replaceAll('import.meta.url', "'file:///world.js'");
  // the text around an example names the function it shows; and what a page around it has
  for (const word of new Set(body.replaceAll('...', ' ').match(/(?<![.\w'])[a-zA-Z]\w*/g)))
    if (!names.has(word) && !new RegExp(`(?:const|let|function)\\s+(?:\\{[^}]*)?\\b${word}\\b`).test(body)) {
      if (AROUND[word]) names.set(word, AROUND[word]());
      else if (engine[word]) names.set(word, engine[word]);
    }
  // in a block of its own: what an example makes stands before what the page has
  await new Script(...names.keys(), `'use strict';\n{${body}\n}`)(...names.values());
}

const GUIDE = 'docs/make-a-world.md';
const BY_CHANCE = 15; // examples of the files a change does not name
const pagesOf = folder =>
  readdirSync(new URL(`../${folder}/`, import.meta.url))
    .filter(file => file.endsWith('.md'))
    .map(file => `${folder}/${file}`);
const pages = ['README.md', ...pagesOf('docs'), ...pagesOf('docs/catalogue')];
const codeOf = text => [...text.matchAll(/^```js\n([\s\S]*?)^```$/gm)].map(([, code]) => code);

beforeEach(() => {
  const { document, addEventListener, removeEventListener, location, history, Path2D } = fakePage(),
    canvas = document.createElement('canvas');
  document.body.append(canvas);
  Object.assign(globalThis, {
    document,
    addEventListener,
    removeEventListener,
    requestAnimationFrame: work => setTimeout(() => work(performance.now()), 0).unref(), // later, as in a browser
    cancelAnimationFrame: clearTimeout,
    location,
    history,
    Path2D,
    window: globalThis,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    screen: { width: 1280, height: 800 },
  });
});
afterEach(() => {
  for (const made of worlds.splice(0)) made.dispose();
});

test(`${GUIDE}: it begins with the files that are laid, and says how much they are`, () => {
  const folder = mkdtempSync(join(tmpdir(), 'guide-')),
    text = read(GUIDE);
  try {
    const files = layWorld(folder),
      laid = name => readFileSync(join(folder, name), 'utf8');
    for (const name of WORLD_FILES) assert.ok(text.includes(`\n${laid(name)}\`\`\`\n`), `${GUIDE} does not show ${name} as it is laid`);
    const own = files.filter(name => !/^\.|\.md$/.test(name)), // the rules are nobody's to write
      lines = own.flatMap(name => laid(name).split('\n')).filter(line => /\S/.test(line)),
      [, ownLines, ownFiles] = text.match(/^\| This guide[^|]*\|\s*(\d+)[^|]*\|\s*(\d+)/m);
    assert.deepEqual([Number(ownLines), Number(ownFiles)], [lines.length, own.length]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('what the docs name in their text is there', () => {
  const code = ['geometry', 'math', 'motion', 'rendering', 'runtime', 'scripts', 'tools']
      .flatMap(folder => readdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true }).map(name => `${folder}/${name}`))
      .filter(name => /\.[cm]?js$/.test(name))
      .map(read),
    known = new Set(code.join('\n').match(/[A-Za-z_$][\w$]*/g));
  for (const file of pages) {
    const text = read(file)
        .replace(/^```[\s\S]*?^```$/gm, '')
        .replace(/^### What is not there yet$[\s\S]*?(?=^## )/m, ''),
      named = [...text.matchAll(/`([a-z]+[A-Z]\w*)(?:\([^`]*)?`/g)].map(found => found[1]);
    assert.deepEqual(
      [...new Set(named)].filter(name => !known.has(name)),
      [],
      `${file} names what no module has`,
    );
  }
});

// Every example by its code, with the files that print it: a page, a module, or the two where the catalogue reprints a component's block.
const written = new Map(),
  root = fileURLToPath(new URL('../', import.meta.url)),
  components = readComponents(root),
  sourceOf = importPaths(root, components), // where each exported name is imported from
  keep = (file, said) => {
    const code = said.trimEnd(); // a page's block ends in the newline before its fence; a module's does not
    const one = written.get(code);
    if (one) one.files.push(file);
    else written.set(code, { files: [file], code });
  };
// the guide's `place.js` is data and is read by `./place.js`
for (const file of pages) for (const code of codeOf(read(file)).filter(each => !each.includes('\nexport const'))) keep(file, code);
for (const component of components) if (component.example) keep(component.path, withImports(component, sourceOf)); // as the catalogue prints it
for (const folder of ['geometry', 'math', 'motion', 'rendering', 'runtime'])
  for (const name of readdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true }).filter(name => name.endsWith('.js'))) {
    const file = `${folder}/${name}`,
      source = read(file);
    if (!source.includes('@example')) continue;
    for (const [comment] of source.matchAll(/\/\*\*[\s\S]*?\*\//g)) {
      const example = comment.replace(/^\s*\* ?/gm, '').match(/@example\n([\s\S]*?)(?=^@|\/$|$(?![\s\S]))/m)?.[1];
      if (example) keep(file, example.replace(/^```.*$/gm, ''));
    }
  }
const examples = [...written.values()].map(({ files, code }) => ({
  files,
  // named by the first file that prints it, as ever: a failure of main's own is told from the lane's by name (main_then.py)
  name: `${files[0]}: ${code.match(/^(?!import).*\w.*$/m)[0].slice(0, 70)}`,
  code,
}));

/** All of `all` whose files `words` names, and `BY_CHANCE` of the others, the same ones for the same words. */
function drawn(all, words) {
  const named = all.filter(one => one.files.some(file => words.split(' ').includes(file))),
    rank = one =>
      createHash('sha1')
        .update(`${words} ${all.indexOf(one)}`)
        .digest('hex');
  return [
    ...named,
    ...all
      .filter(one => !named.includes(one))
      .sort((a, b) => (rank(a) < rank(b) ? -1 : 1))
      .slice(0, BY_CHANCE),
  ];
}

// EXAMPLES="<any word> <changed file> ...": a change's own check runs every example of the files it names and few others; without it all are run
// All of them take minutes, so their run is shared out among processes that run side by side; those a change asks for run here.
const SHARES = 4;
const { EXAMPLES, SHARE } = process.env;
if (EXAMPLES || SHARE)
  for (const { name, code } of EXAMPLES ? drawn(examples, EXAMPLES) : examples.filter((_, i) => i % SHARES === +SHARE))
    test(name, () => run(code));
else
  describe('every example of the docs runs', { concurrency: SHARES }, () => {
    for (let share = 0; share < SHARES; share++)
      test(`share ${share + 1} of ${SHARES}`, async () => {
        const { NODE_TEST_CONTEXT, ...env } = process.env, // without it the share tells its faults in words
          { failed, said } = await new Promise(resolve =>
            execFile(
              process.execPath,
              [fileURLToPath(import.meta.url)],
              { env: { ...env, SHARE: String(share) }, maxBuffer: 2 ** 28 },
              (error, stdout, stderr) => resolve({ failed: error, said: stdout + stderr }),
            ),
          );
        assert.ok(!failed, said.slice(said.indexOf('failing tests')));
        assert.ok(
          +said.match(/^. tests (\d+)$/m)[1] >= Math.floor(examples.length / SHARES),
          'a share ran fewer examples than are its own',
        );
      });
  });

test('a change runs every example of the files it names and few others, the same for the same words', () => {
  // a component's block, as the catalogue reprints it word for word: one example, named by the page and by the module
  const reprint = examples.find(one => one.files.some(file => file.endsWith('.md')) && one.files.some(file => file.endsWith('.js')));
  assert.ok(reprint, 'the catalogue reprints no block as its module has it: run node scripts/catalogue.mjs');
  for (const file of reprint.files) {
    const few = drawn(examples, `a1b2 ${file}`),
      named = examples.filter(one => one.files.includes(file));
    assert.ok(named.length > 0 && few.slice(0, named.length).every(one => named.includes(one)), `${file}: every example of it is drawn`);
    assert.ok(few.slice(named.length).length <= BY_CHANCE, `${file}: few others are drawn`);
    assert.deepEqual(drawn(examples, `a1b2 ${file}`), few);
  }
  assert.notDeepEqual(drawn(examples, 'c3d4'), drawn(examples, 'a1b2'));
});

test('the acts the docs start are there, or told on the spot', () => {
  const missing = [];
  for (const name of readdirSync(new URL('../docs/', import.meta.url)).filter(one => one.endsWith('.md'))) {
    const page = read(`docs/${name}`);
    for (const [, act] of page.matchAll(/startAct\(\w+, '(\w+)'/g))
      if (!FIGURE_ACTS[act] && !page.includes(`defineKind('movement', '${act}'`)) missing.push(`${name}: ${act}`);
  }
  assert.deepEqual(missing, []);
});

test('the modules the docs name are there', () => {
  for (const file of pages)
    for (const [, path] of read(file).matchAll(
      /`((?:geometry|math|motion|rendering|runtime|scripts|tools|examples)\/(?:[\w-]+\/)?[\w-]+\.\w+)`/g,
    ))
      assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), `${file} names ${path}, which is not there`);
});
