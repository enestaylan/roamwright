/**
 * The parts `createWorld` makes a world of: the call that makes each, by which it can be had without the whole, and the options it takes
 * there. What a part is given by the world itself (the scene, the ground, the visitor ...) is not among them.
 *
 * ```js
 * WORLD_PARTS.sky.call; // 'createWorldSky'
 * WORLD_PARTS.sky.options.includes('dayMinutes'); // true
 * ```
 * @level world
 * @module
 */

const row = (call, ...options) => Object.freeze({ call, options: Object.freeze(options) });

/** Each part by the name of its option in `createWorld`. */
export const WORLD_PARTS = Object.freeze({
  context: row(
    'createRenderContext',
    'antialias',
    'fov',
    'near',
    'far',
    'toneMapping',
    'toneMappingExposure',
    'rotationOrder',
    'enabledLayers',
  ),
  workers: row('createWorldWorkers', 'maxWorkers', 'script', 'createWorker'),
  land: row(
    'createWorldLand',
    'size',
    'heightAt',
    'hills',
    'keepLevel',
    'country',
    'areas',
    'ways',
    'tones',
    'colorAt',
    'shallows',
    'deep',
    'roadColours',
    'sea',
    'bound',
    'rim',
    'seed',
    'material',
  ),
  stuffs: row('createBuildingStuffs', 'seed', 'age', 'looks', 'dust', 'lamplight', 'surface'),
  houses: row('standHomes', 'houses', 'styles', 'walls', 'roofs', 'seed', 'lamplight', 'materials'),
  machines: row('standWorldMachines', 'list', 'meshes'),
  lamps: row('standWorldLamps', 'list', 'every', 'color', 'light', 'reach', 'posts', 'halo', 'iron'),
  trees: row('standWorldTrees', 'size', 'count', 'kinds', 'clearAt', 'seed'),
  grass: row('growGrass', 'flowers', 'reach', 'clearAt', 'seed'),
  people: row('standWorldPeople', 'count', 'list', 'clothes', 'kind', 'clearAt', 'seed', 'crowds', 'createCrowds', 'movers'),
  sky: row('createWorldSky', 'hour', 'dayMinutes', 'weather', 'clouds', 'sees', 'wind', 'palette', 'day', 'seed'),
  picture: row('createWorldPicture', 'light', 'grade', 'bloom', 'post'),
  quality: row('createWorldQuality', 'name', 'level', 'levels', 'phone', 'ladder', 'idle', 'device', 'onChange'),
  visitor: row('createWalkAndFly', 'orbit', 'pace', 'onChange', 'onKey', 'root'),
  bird: row('createVisitorBird', 'kind', 'look', 'size', 'material', 'eye', 'flight', 'onStroke', 'onCall'),
  views: row('createNamedViews', 'views', 'address', 'drift', 'onView'),
  tells: row('createWorldTells', 'whatAt', 'looks', 'seconds', 'far'),
  names: row('createWorldNames', 'most', 'font'),
  sound: row('createWorldSound', 'surfaceAt', 'also', 'soundscape'),
  films: row('createWorldFilms', 'films', 'stage', 'words', 'mount'),
  title: row(
    'createWorldTitle',
    ...['name', 'over', 'sub', 'parts', 'credits', 'hints', 'links', 'opening', 'light', 'theme', 'look', 'backdrop'],
    ...['waits', 'onChoose', 'onFail', 'fadeMs'],
  ),
  map: row('createWorldMap', 'colours', 'atlas', 'legend', 'legendMore', 'shadeOf', 'groups', 'listWords', 'words', 'sheet', 'hooks', 'drawGlyph', 'font', 'key', 'mini', 'credits', 'read', 'hasArticle', 'travel'), // prettier-ignore
  search: row(
    'createWorldSearch',
    'entries',
    'travel',
    'key',
    'anotherKey',
    'button',
    'bannerSeconds',
    'keep',
    'placeOf',
    'limit',
    'words',
  ),
  wiki: row(
    'createWorldWiki',
    ...['kinds', 'articles', 'site', 'key', 'load', 'lists', 'rows', 'show', 'actions', 'targets', 'follow'],
    ...['parts', 'words', 'theme', 'language', 'base', 'address'],
  ),
  settings: row('createSettings', 'rows', 'title', 'sub', 'key', 'onChange', 'frame'),
  controls: row('createControlsPanel', 'controls', 'title', 'key', 'frame'),
  guide: row('createKeyGuide', 'keys', 'touches', 'corner', 'joined', 'label'),
  buttons: row('createPageButtons', 'buttons'),
  warm: row('createShaderWarmup', 'pollIntervalMs'),
});

/**
 * The parts of a page that is all picture: the keys at the bottom left and the small map at the top right, which opens the whole one, and
 * neither words nor buttons once its title has gone. On a phone the keys' corner tells what a finger does. The search and the settings still open by
 * their keys, and a thing is told of when it is tapped or looked at. An author's own options follow it.
 *
 * ```js
 * await createWorld({ ...BARE_PAGE, name: 'The square', views: [{ name: 'square', eye: [0, 1.7, 20], look: [0, 2, 0] }] });
 * ```
 */
export const BARE_PAGE = Object.freeze({
  buttons: false,
  controls: false,
  search: Object.freeze({ button: false }),
  tells: true,
});

/** Those of them that stand on the page (`createWorldPage`). */
export const PAGE_PARTS = Object.freeze(['wiki', 'map', 'search', 'settings', 'controls', 'guide', 'buttons']);

/** What is told while a world is made, step by step, and on its title. */
export const WORLD_WORDS = Object.freeze({
  enter: 'Enter',
  land: 'Laying the land',
  houses: 'Raising the houses',
  machines: 'Setting up the machines',
  trees: 'Planting the trees',
  sky: 'Lighting the sky',
  people: 'Waking the people',
  page: 'Setting out the map',
  build: 'Building the place',
  waiting: 'Weathering walls and leaves',
  settling: 'Raising what stands near',
  picture: 'Making the picture ready',
  first: 'Drawing the first picture',
  views: 'the best views',
  day: 'day or night',
  tells: 'what a thing is',
  again: 'Try again',
  failed: 'The world could not be made.',
});
