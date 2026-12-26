/**
 * The small, world-neutral surface shared by a built page and Roamwright's headless tools.
 *
 * ```js
 * const contract = createPageContract({
 *   scenes: [{ id: 'flood', space: 'haven', duration: 40, label: 'The flood', group: 'story:1' }],
 *   places: [{ id: 'mill', at: { x: 40, z: -20 }, label: 'The Old Mill' }],
 *   startScene: scene => console.log('playing ' + scene.label),
 * });
 * console.log(contract.findPlace('mill').label, sceneInGroup(contract.findScene('flood'), 'story')); // true
 * ```
 *
 * @level page
 * @need one way for tools and tests to find a world's scenes and places
 * @module
 */

/**
 * Tests whether a scene belongs to a group or one of its colon-separated subgroups.
 * An empty group selects every scene.
 *
 * @param {{ group: string }} scene Normalized scene catalog entry.
 * @param {string|number|null|undefined} group Group to match, such as `story` or `story:2`.
 * @returns {boolean} Whether the scene is in the requested group.
 */
export function sceneInGroup(scene, group) {
  if (group === undefined || group === null || group === '' || group === 0) return true;
  const wanted = String(group);
  return scene.group === wanted || scene.group.startsWith(wanted + ':');
}

/**
 * Creates the generic page contract used by Roamwright's tools. Rendering and runtime handles passed in
 * `options` are retained by reference; world-specific catalog fields are normalized here instead.
 *
 * Each scene accepts `{ id, order, space, duration, label, group, set?, cast? }`. `order` is one-based
 * and defaults to the array position. Each place accepts `{ id, at, label }`; `at` is the world's live
 * anchor object and is not copied. Pass `places` as a function when builders add anchors after startup.
 *
 * @param {object} options Contract options and generic runtime handles.
 * @param {Array<object>} [options.scenes=[]] Scene records to normalize.
 * @param {Array<object>|() => Array<object>} [options.places=[]] Place records, or a live catalog reader.
 * @param {(scene: object) => unknown} options.startScene Starts the normalized scene passed to it.
 * @param {(id: string) => unknown} [options.goToPlace] Travels to a place id when the world supports it.
 * @param {() => string[]} [options.loadedSceneIds] Reports currently fetched lazy scene scripts.
 * @returns {object} The page contract, including `findScene`, `findPlace`, and normalized catalogs.
 */
export function createPageContract(options) {
  const { scenes = [], places = [], startScene, goToPlace, loadedSceneIds = () => [] } = options;
  if (typeof startScene !== 'function') throw new TypeError('createPageContract: startScene must be a function');
  const catalog = scenes.map((scene, index) => ({
    id: String(scene.id),
    order: scene.order ?? index + 1,
    space: scene.space ?? '',
    duration: Number(scene.duration) || 0,
    label: String(scene.label ?? scene.id),
    group: String(scene.group ?? ''),
    ...(scene.set === undefined ? {} : { set: scene.set }),
    cast: [...(scene.cast ?? [])],
  }));
  const readPlaces = () => (typeof places === 'function' ? places() : places);
  const normalizePlace = place => ({
    id: String(place.id),
    at: place.at,
    label: String(place.label ?? place.id),
  });

  /** Finds a scene by exact id, exact label, or label substring, in that order. */
  function findScene(query) {
    const text = String(query);
    return catalog.find(scene => scene.id === text || scene.label === text) || catalog.find(scene => scene.label.includes(text));
  }

  /** Finds one place by id from the live catalog. */
  function findPlace(id) {
    const place = readPlaces().find(candidate => String(candidate.id) === String(id));
    return place ? normalizePlace(place) : undefined;
  }

  const contract = {
    scenes: catalog,
    get places() {
      return readPlaces().map(normalizePlace);
    },
    findScene,
    findPlace,
    startScene(query) {
      // Synthetic scene objects (motion benches, custom tools) need no catalog lookup; ordinary queries still find by name.
      if (query && typeof query === 'object' && query.steps) return startScene(query);
      const scene = findScene(query);
      if (!scene) throw new Error(`No scene called ${query}`);
      return startScene(scene);
    },
    loadedSceneIds,
  };
  // Copy descriptors, not values: live handles such as the active space must not be frozen at publication.
  const handles = Object.getOwnPropertyDescriptors(options);
  for (const key of ['scenes', 'places', 'startScene', 'goToPlace', 'loadedSceneIds']) delete handles[key];
  Object.defineProperties(contract, handles);
  if (goToPlace) contract.goToPlace = goToPlace;
  return contract;
}
