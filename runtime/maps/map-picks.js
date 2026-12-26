/**
 * What a visitor picked on a map, as the map's card tells it: a place of a land, a mark of the sheet that shows the whole world, or a bare
 * spot of ground; whether there is a way there, what its button says, and how near the sheet opens on it.
 *
 * ```js
 * const mill = { name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, ax: 44, az: -12, desc: 'It grinds for the whole shore.' },
 *   picked = pickOfPlace(mill, 'haven', 'Landmark');
 * leadsThere(picked); // true: the place says where one arrives
 * wayWords(picked); // 'Travel here'
 * const isle = pickOfMark({ x: 310, y: 120, name: 'The Far Isle', kind: 'Island', go: 'farIsle' });
 * leadsThere(isle); // true: it leads to a place
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a map's card that says what was picked and offers the way there
 * @module
 */

/** What the card's button says of the way, each to be replaced by a world's own: to a place, to one that is come to flying, to a scene. */
export const PICK_WORDS = Object.freeze({ go: 'Travel here', fly: 'Fly here', scene: 'Go to this scene' });

/** How near a land's sheet opens on a place, by its kind; `other` for the rest. */
export const PLACE_ZOOMS = Object.freeze({ region: 2, city: 3, other: 5 });

/**
 * @typedef {object} MapPick The subject of a map's card.
 * @property {string} name
 * @property {string} kind What it is said to be.
 * @property {string} [desc]
 * @property {number} x In metres on a land's own sheet; on the world's sheet (`world`) in that sheet's units, and so `z`.
 * @property {number} z
 * @property {boolean} [world] It was picked on the world's sheet.
 * @property {string} [land] The land whose sheet it was picked on.
 * @property {number} [ax] Where a visitor is set down before it, and `az`.
 * @property {number} [az]
 * @property {object} [ref] The place of the world's data.
 * @property {string} [go] On the world's sheet: the id of the place it leads to,
 * @property {string} [vision] or of the space of its own that it is,
 * @property {string} [chart] or of the framed land that is come to flying.
 * @property {boolean} [voyage] It is a line on the sheet, and leads nowhere.
 * @property {boolean} [scene] A scene is played there.
 * @property {object} [spot] A bare spot of ground, as `describeMapSpot` gives it.
 */

/**
 * A place of a land's own sheet as the card's subject.
 *
 * @param {object} place The place, or a mark that names it as its `ref`.
 * @param {string} land The land's id.
 * @param {string} kind What it is said to be.
 * @returns {MapPick}
 */
export function pickOfPlace(place, land, kind) {
  const { x, z, name, ax, az, desc, ref = place } = place;
  return { x, z, name, ax, az, desc, kind, ref, land };
}

/**
 * A mark of the world's sheet as the card's subject. One that leads nowhere by itself (a town that has no place built yet) takes the spot of
 * ground it stands on.
 *
 * @param {{ x: number, y: number, name: string }} at What the mark tells (`sheetMark`, `atlasMark`), in the sheet's units.
 * @param {(x: number, y: number) => ({ spot?: object } | null)} [spotAt] What stands at a spot of the world's sheet.
 * @returns {MapPick}
 */
export function pickOfMark({ x, y, ...told }, spotAt = () => null) {
  const isPlain = !(told.go || told.vision || told.chart || told.voyage);
  return { ...told, x, z: y, world: true, spot: isPlain ? spotAt(x, y)?.spot : undefined };
}

/**
 * Whether the card offers the way there: to a spot of ground; to a mark of the world's sheet that leads somewhere else than to where the
 * visitor is; to a place of a land that says where one arrives.
 *
 * @param {MapPick} pick
 * @param {object} [options]
 * @param {string | null} [options.here=null] The space the visitor is in.
 * @param {(pick: MapPick) => boolean} [options.moves] Whether a place has a way there though it says no spot, as one that never stands still.
 * @returns {boolean}
 */
export function leadsThere(pick, { here = null, moves = () => false } = {}) {
  if (pick.spot) return true;
  if (pick.world) return !!(pick.go || (pick.vision && pick.vision !== here));
  return pick.ax !== undefined || moves(pick);
}

/**
 * What the card's button says.
 *
 * @param {MapPick} pick
 * @param {typeof PICK_WORDS} [words]
 * @returns {string}
 */
export const wayWords = (pick, words = PICK_WORDS) => (pick.scene ? words.scene : pick.chart || pick.ref?.fly ? words.fly : words.go);

/**
 * How near a land's sheet opens on a place.
 *
 * @param {string} [kind] The place's kind.
 * @param {Record<string, number>} [zooms]
 * @returns {number}
 */
export const zoomOn = (kind, zooms = PLACE_ZOOMS) => zooms[kind] ?? zooms.other;
