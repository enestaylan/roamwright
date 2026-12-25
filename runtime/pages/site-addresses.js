/**
 * The addresses of a world's scenes, places and people, and what stands behind each: which space a page raises for an address, on
 * which land a space stands, where the address of a room or a scene that is gone leads now, and whether an address names nothing.
 * It reads the world's own lists as they are at that moment, so a part fetched later is found too. `createSitePages` holds one; a
 * world that has no pages of its own can make it alone. Worker-safe.
 *
 * ```js
 * import { createSiteAddresses } from 'roamwright/runtime/pages/site-addresses.js';
 *
 * const addresses = createSiteAddresses({
 *   getLocations: () => [{ id: 'quay', name: 'Northport Quay', space: 'valley' }],
 *   getVisions: () => [{ id: 'cellar', title: 'The Old Cellar' }],
 *   lands: ['valley'],
 *   movedScenes: { 'the-last-bell': { at: 'quay' } },
 * });
 * addresses.pageOfPath('location/northport-quay'); // 'valley'
 * addresses.pageOfPath('location/old-cellar'); // 'cellar': it stands alone
 * addresses.outdoors('scene/the-last-bell'); // 'location/northport-quay'
 * addresses.unknownPlace('location/atlantis'); // true
 * ```
 *
 * @module
 * @level world
 * @need what an address of a world leads to, and where an old one leads now
 */

import { decodeRouteSegment } from './url-router.js';

/**
 * Converts a display name into a clean lowercase URL slug, stripping diacritics and apostrophes. Letters of any alphabet are kept.
 *
 * @param {string} text Display name (e.g. `"Harbour's Edge"` -> `"harbours-edge"`).
 * @returns {string}
 */
export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .normalize('NFC');
}

// The index pages every world has, a person's page beside them: each opens over the title, with no land raised.
const READING_KINDS = ['events', 'map', 'wiki', 'person'];
const LAST_READING_KINDS = ['settings', 'controls'];

/**
 * Makes the addresses of a world and the way back from an address to what it names.
 *
 * @param {object} options
 * @param {() => Array<object>} [options.getEvents] Every scene of the world.
 * @param {() => Array<object>} options.getLocations The named places in its lands and spaces.
 * @param {() => Array<object>} [options.getVisions] The spaces that stand alone: visions and rooms.
 * @param {() => Array<object>} [options.getAtlasPlaces] The map's own entries, which may name such a space (`{ vision, n }`).
 * @param {(character: object) => string} [options.personName] A person's title: their `name`, unless it tells apart two of one name.
 * @param {string[]} [options.lands=['world']] The lands to fly over, by id.
 * @param {Record<string, string>} [options.setHosts={}] The land each such space stands on.
 * @param {(space: string) => string} [options.fallbackHost] The land of a space `setHosts` does not name: the first, unless given.
 * @param {string} [options.defaultLand] The land of an address that names none: the first, unless given.
 * @param {string[]} [options.readingKinds=[]] The first segments of the pages a world adds to the usual ones, all read with no land.
 * @param {(name: string) => object | undefined} [options.outsideOf] The place outside a room that is shut or gone, by the room's id
 *   or its name in an address.
 * @param {Record<string, { at?: string, space?: string, id?: string }>} [options.movedScenes={}] Scenes that are gone, by the name of
 *   their address: the place (`at`) or space each was played in, and its old id.
 * @returns {SiteAddresses} The addresses.
 */
export function createSiteAddresses({
  getEvents = () => [],
  getLocations,
  getVisions = () => [],
  getAtlasPlaces = () => [],
  personName = ({ name }) => name,
  lands = ['world'],
  setHosts = {},
  fallbackHost = () => lands[0] ?? 'world',
  defaultLand = lands[0] ?? 'world',
  readingKinds = [],
  outsideOf = () => undefined,
  movedScenes = {},
}) {
  // each page asks for the addresses of every place and scene it could be, so a name's is worked out once
  const slugs = new Map();
  function slug(text) {
    if (!slugs.has(text)) slugs.set(text, slugify(text));
    return slugs.get(text);
  }
  const visionName = id => getAtlasPlaces().find(p => p.vision === id)?.n ?? getVisions().find(v => v.id === id)?.title ?? id;
  const scenePath = scene => 'scene/' + slug(scene.title);
  const placePath = place => 'location/' + slug(place.name);
  const visionPath = id => 'location/' + slug(visionName(id));
  const personPath = person => 'person/' + slug(personName(person));
  const pageKinds = [...READING_KINDS, ...readingKinds, ...LAST_READING_KINDS];

  // An address in its kind and its name, with a test whether a text is that name: an address may leave out the first "the".
  function readAddress(path) {
    const [kind, name = ''] = (path || '').split('/').filter(Boolean);
    const raw = decodeRouteSegment(name);
    const id = slug(raw);
    return { kind, raw, id, isNamed: (...texts) => texts.some(text => text && [id, 'the-' + id].includes(slug(text))) };
  }
  const sceneAt = ({ isNamed }) => getEvents().find(scene => isNamed(scene.id, scene.title));
  const visionAt = ({ raw, isNamed }) =>
    getVisions().find(({ id }) => id === raw) ?? getVisions().find(({ id, title }) => isNamed(id, title, visionName(id)));
  const locationAt = ({ isNamed }) => getLocations().find(place => isNamed(place.id, place.name));

  const landOfSpace = space => (lands.includes(space) ? space : (setHosts[space] ?? fallbackHost(space)));
  const standsAlone = space => !!space && !lands.includes(space) && getVisions().some(({ id }) => id === space);
  const pageOfSpace = space => (standsAlone(space) ? space : landOfSpace(space));
  const pageForSet = (space, here) => (standsAlone(space) && here) || landOfSpace(space);

  function landOfPath(path) {
    const address = readAddress(path);
    let space;
    if (address.kind === 'scene') space = sceneAt(address)?.space;
    else if (address.kind === 'location') {
      const vision = visionAt(address);
      space = vision ? (vision.space ?? vision.id) : locationAt(address)?.space;
    }
    return landOfSpace(space ?? defaultLand);
  }

  // Where a scene that is gone was played, by the name of its address or its old id.
  function placeOfMoved({ raw, id }) {
    const moved =
      movedScenes[id] ??
      movedScenes['the-' + id] ??
      Object.values(movedScenes).find(scene => scene.id && (scene.id === raw || slug(scene.id) === id));
    const place = moved?.at && getLocations().find(location => location.id === moved.at);
    if (place) return placePath(place);
    if (!moved?.space) return null;
    const outside = outsideOf(moved.space);
    if (outside) return placePath(outside);
    return lands.includes(moved.space) ? 'location/' + moved.space : visionPath(moved.space);
  }

  function outdoors(path) {
    const address = readAddress(path);
    if (address.kind === 'location') {
      const outside = outsideOf(address.raw);
      return outside ? placePath(outside) : path;
    }
    const moved = address.kind === 'scene' && !sceneAt(address) && placeOfMoved(address);
    return moved ? outdoors(moved) : path;
  }

  function pageOfPath(path) {
    const open = outdoors(path);
    const address = readAddress(open);
    let space;
    if (address.kind === 'scene') space = sceneAt(address)?.space;
    else if (address.kind === 'location') space = visionAt(address)?.id ?? locationAt(address)?.space; // a place may lie within a vision
    return standsAlone(space) ? space : landOfPath(open);
  }

  function unknownPlace(path) {
    const address = readAddress(outdoors(path));
    if (!address.kind || address.kind === 'scene' || pageKinds.includes(address.kind)) return false;
    return address.kind !== 'location' || !(lands.includes(address.raw) || visionAt(address) || locationAt(address));
  }

  return {
    slug,
    visionName,
    scenePath,
    placePath,
    visionPath,
    personPath,
    pageKinds,
    landOfSpace,
    standsAlone,
    pageOfSpace,
    pageForSet,
    landOfPath,
    outdoors,
    pageOfPath,
    unknownPlace,
  };
}

/**
 * @typedef {object} SiteAddresses
 * @property {(text: string) => string} slug A name as an address writes it.
 * @property {(id: string) => string} visionName What a space that stands alone is called.
 * @property {(scene: object) => string} scenePath A scene's address.
 * @property {(place: object) => string} placePath A place's address.
 * @property {(id: string) => string} visionPath The address of a space that stands alone.
 * @property {(person: object) => string} personPath A person's address.
 * @property {string[]} pageKinds The first segments of the addresses that are read with no land raised.
 * @property {(space: string) => string} landOfSpace The land a space stands on, a land itself among them.
 * @property {(space: string) => boolean} standsAlone Whether a space is a small world of its own, raised with no land around it.
 * @property {(space: string) => string} pageOfSpace What a page raises to show a space: the space where it stands alone, else its land.
 * @property {(space: string, here?: string) => string} pageForSet The land on whose page a set is raised: the one the visitor is on
 *   (`here`) for a space that stands alone, else its own.
 * @property {(path: string) => string} landOfPath The land an address lies on.
 * @property {(path: string) => string} outdoors The address to open for another: the place outside a room that is shut, the place where
 *   a scene that is gone was played, else the same one.
 * @property {(path: string) => string} pageOfPath What a page raises for an address: a space that stands alone, else a land.
 * @property {(path: string) => boolean} unknownPlace Whether an address names no place of the world and no kind of page.
 */
