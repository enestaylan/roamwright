/**
 * The parts `createWorld` makes a world of: the call that makes each, by which it can be had without the whole, and the options it takes
 * there. What a part is given by the world itself (the scene, the ground, the visitor ...) is not among them.
 *
 * ```js
 * WORLD_PARTS.sky.call; // 'createWorldSky'
 * WORLD_PARTS.sky.options.includes('dayMinutes'); // true
 * ```
 * ```js
 * const parts = Object.keys(WORLD_PARTS);
 * ```
 *
 * @level world
 * @need which parts a world is made of, to take one of them alone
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
    'floors',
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
  trees: row('standWorldTrees', 'size', 'count', 'kinds', 'growth', 'canopy', 'at', 'clearAt', 'seed'),
  grass: row('growGrass', 'flowers', 'reach', 'clearAt', 'seed'),
  people: row(
    'standWorldPeople',
    'count',
    'list',
    'clothes',
    'kind',
    'clearAt',
    'seed',
    'crowds',
    'createCrowds',
    'movers',
    'moversInSteps',
    'beasts',
    'bring',
  ),
  sky: row('createWorldSky', 'hour', 'dayMinutes', 'weather', 'clouds', 'sees', 'fill', 'wind', 'palette', 'day', 'seed'),
  picture: row('createWorldPicture', 'light', 'grade', 'bloom', 'post'),
  quality: row('createWorldQuality', 'name', 'level', 'opens', 'levels', 'phone', 'ladder', 'device', 'onChange'),
  visitor: row('createWalkAndFly', 'orbit', 'pace', 'onChange', 'onKey', 'root'),
  bird: row('createVisitorBird', 'kind', 'look', 'size', 'material', 'worn', 'onCall'),
  views: row('createNamedViews', 'views', 'drift', 'onView'),
  tells: row('createWorldTells', 'whatAt', 'looks', 'seconds', 'far'),
  names: row('createWorldNames', 'most', 'font', 'streets'),
  sound: row('createWorldSound', 'surfaceAt', 'also', 'soundscape'),
  films: row('createWorldFilms', 'films', 'stage', 'words', 'mount'),
  title: row(
    'createWorldTitle',
    ...['name', 'over', 'sub', 'parts', 'credits', 'hints', 'links', 'opening', 'light', 'theme', 'look', 'backdrop', 'picture'],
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
  guide: row('createKeyGuide', 'keys', 'joined', 'label'),
  buttons: row('hudButtons', 'buttons', 'names', 'without'),
  warm: row('createShaderWarmup', 'pollIntervalMs'),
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
  picture: 'Making the picture ready',
  first: 'Drawing the first picture',
  arrival: 'Preparing the place',
  views: 'the best views',
  day: 'day or night',
  tells: 'what a thing is',
  onItsSide: 'Hold the phone on its side.',
  again: 'Try again',
  failed: 'The world could not be made.',
});
