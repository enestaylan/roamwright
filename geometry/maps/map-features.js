/**
 * Open map data as the plain lists the makers take. Such data comes as features (GeoJSON is the usual form): a shape in
 * degrees or metres with a few words about it. {@link readMapFeatures} sorts them into shores, rivers, lakes, streets, houses,
 * trees and quays and leaves what it does not know. The world loads the file; nothing is fetched here.
 *
 * ```js
 * const street = { type: 'LineString', coordinates: [[0, 0], [40, 12]] };
 * const { data, unread } = readMapFeatures({ features: [{ geometry: street, properties: { highway: 'residential' } }] });
 * const river = readMapLine('0,0 30,12 80,20'); // a line written short, for a smaller file
 * ```
 *
 * @level place
 * @need streets, rivers and houses out of a GeoJSON file of a real place
 * @module
 */

/**
 * The data of a place, all of it optional but `heights`. Points are `[x, z]` in metres of the world, X to the east and Z to the
 * south. What a field leaves out is made by rule from the seed.
 * @typedef {object} MapData
 * @property {import('./map-heights.js').HeightRaster} heights - The measured heights; its edges are the edges of the place.
 * @property {[number, number][][]} [coast] - The land's outline and its islands', each closed, the land inside. No sea when neither this nor `shores` is given.
 * @property {[number, number][][]} [shores] - The shore as lines instead, the land on the left of each as it runs.
 * @property {MapRiver[]} [rivers] - Rivers, each drawn from its source down.
 * @property {MapLake[]} [lakes] - Lakes and ponds.
 * @property {MapStreet[]} [streets] - Streets, roads and paths.
 * @property {MapFootprint[]} [footprints] - The ground plans of buildings.
 * @property {MapTree[]} [trees] - Single trees.
 * @property {MapQuay[]} [quays] - Where the shore is a wall of stone.
 * @property {MapSpot[]} [spots] - Single measured heights between the grid's points, as a map prints them beside a square or a stair.
 */
/** @typedef {{ line: [number, number][], width?: number, depth?: number, name?: string }} MapRiver - A river's middle line, its width (8 m if not said) and its depth (a sixth of its width, 0.8 to 5 m), metres. */
/** @typedef {{ outline: [number, number][], level?: number, depth?: number, name?: string }} MapLake - A lake's shore, the height of its water (just under the lowest ground on its shore if not said) and its depth in the middle (3 m), metres. */
/** @typedef {{ line: [number, number][], kind?: string, width?: number, bridge?: boolean, name?: string }} MapStreet - A street's middle line, its kind (a key of `STREET_WIDTHS`) and its width in metres (by its kind if not said). */
/** @typedef {{ outline: [number, number][], holes?: [number, number][][], height?: number, storeys?: number, kind?: string, name?: string }} MapFootprint - A building's outer wall, its courts, its height to the eaves in metres, its storeys, and what it is, in the data's own word. */
/** @typedef {{ x: number, z: number, height?: number }} MapTree - A tree, and how tall it is in metres. */
/** @typedef {{ line: [number, number][], height?: number }} MapQuay - The water's edge of a quay, the land on its left, and how high its top stands over the sea, metres (1.8 if not said). */
/** @typedef {{ x: number, z: number, height: number, reach?: number }} MapSpot - A measured height, and over how many metres the ground is drawn to it (15 if not said). */

/** The lists of a {@link MapData} that hold features. */
export const MAP_PARTS = Object.freeze(['coast', 'shores', 'rivers', 'lakes', 'streets', 'footprints', 'trees', 'quays']);

/**
 * A line of a data file written short, as `x,z x,z ...`, the way vector drawings write theirs: a file of streets is a third as long so.
 * @param {string} text - The points, a comma within each and a space between them.
 * @returns {[number, number][]} The points.
 * @throws {RangeError} If a point is not two numbers.
 */
export function readMapLine(text) {
  return text
    .trim()
    .split(/\s+/)
    .map(pair => {
      const [x, z, more] = pair.split(',').map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(z) || more !== undefined)
        throw new RangeError(`readMapLine: "${pair}" is not a point; a line reads "x,z x,z"`);
      return [x, z];
    });
}

const WATERWAYS = new Set(['river', 'stream', 'canal', 'ditch', 'drain']);

/**
 * Which list a feature belongs in, by the words most open map data uses. Its own `kind` comes first if that names a list.
 * @param {object} properties - The words about the feature.
 * @param {string} shape - Its GeoJSON geometry type.
 * @returns {string | null} One of {@link MAP_PARTS}, or null for what is not built.
 */
export function mapPartOf(properties, shape) {
  const { kind, building, highway, waterway, natural, water } = properties,
    isArea = shape.endsWith('Polygon');
  if (MAP_PARTS.includes(kind)) return kind;
  if (building && building !== 'no') return isArea ? 'footprints' : null;
  if (properties.man_made === 'quay' || properties.man_made === 'pier') return isArea ? null : 'quays';
  if (highway) return shape.endsWith('LineString') ? 'streets' : null;
  if (natural === 'coastline') return isArea ? 'coast' : 'shores';
  if (natural === 'water' || water) return isArea ? 'lakes' : null;
  if (WATERWAYS.has(waterway)) return isArea ? null : 'rivers';
  if (natural === 'tree') return shape.endsWith('Point') ? 'trees' : null;
  return null;
}

// The number a word of the data begins with ("7.5 m", "3"), or undefined.
function numberIn(word) {
  const number = Number.parseFloat(word);
  return Number.isFinite(number) ? number : undefined;
}
const firstNumber = (...words) => words.map(numberIn).find(number => number !== undefined);

// What the words about a feature say of it, for the list it goes into. What they do not say stays undefined.
const DETAILS = {
  rivers: words => ({ width: firstNumber(words.width), depth: firstNumber(words.depth) }),
  lakes: words => ({ level: firstNumber(words.level, words.ele), depth: firstNumber(words.depth) }),
  streets: words => ({
    kind: words.street ?? words.highway,
    width: firstNumber(words.width),
    bridge: words.bridge !== undefined && words.bridge !== 'no' && words.bridge !== false,
  }),
  footprints: words => ({
    kind: words.use ?? (words.building === 'yes' ? undefined : words.building),
    height: firstNumber(words.height),
    storeys: firstNumber(words.storeys, words['building:levels']),
  }),
  trees: words => ({ height: firstNumber(words.height) }),
  quays: words => ({ height: firstNumber(words.height) }),
};

// The single shapes of a geometry, a collection's or a many-part one's each on its own.
function singleShapes(geometry) {
  if (!geometry) return [];
  const { type, coordinates, geometries } = geometry;
  if (type === 'GeometryCollection') return geometries.flatMap(singleShapes);
  if (type.startsWith('Multi')) return coordinates.map(one => ({ type: type.slice('Multi'.length), coordinates: one }));
  return [{ type, coordinates }];
}

/**
 * Sort a collection of map features into the lists the makers take.
 * @param {{ features: { geometry: object, properties?: object }[] }} collection - The features, as GeoJSON has them.
 * @param {object} [options]
 * @param {{ toWorld: (longitude: number, latitude: number) => [number, number] }} [options.projection] - The world's sheet
 *   (`createMapProjection`) for coordinates in degrees; without it they are taken as `[x, z]` in metres.
 * @param {(properties: object, shape: string) => string | null} [options.partOf] - Which list a feature belongs in
 *   ({@link mapPartOf} when omitted), for data with words of its own.
 * @returns {{ data: MapData, unread: number }} The lists, without `heights`, and how many features belong in none.
 */
export function readMapFeatures(collection, { projection, partOf = mapPartOf } = {}) {
  const data = Object.fromEntries(MAP_PARTS.map(part => [part, []]));
  let unread = 0;
  const place = ([first, second]) => (projection ? projection.toWorld(first, second) : [first, second]),
    line = coordinates => coordinates.map(place);
  for (const { geometry, properties } of collection.features) {
    const words = properties ?? {};
    let used = false;
    for (const { type, coordinates } of singleShapes(geometry)) {
      const part = partOf(words, type);
      if (!part) continue;
      used = true;
      const details = { ...DETAILS[part]?.(words), ...(words.name && { name: words.name }) };
      for (const key in details) if (details[key] === undefined) delete details[key];
      if (part === 'coast') data.coast.push(line(coordinates[0]));
      else if (part === 'shores') data.shores.push(line(coordinates));
      else if (part === 'trees') {
        const [x, z] = place(coordinates);
        data.trees.push({ x, z, ...details });
      } else if (part === 'lakes' || part === 'footprints') {
        const [outline, ...holes] = coordinates.map(line);
        data[part].push({ outline, ...(holes.length && part === 'footprints' && { holes }), ...details });
      } else data[part].push({ line: line(coordinates), ...details });
    }
    if (!used) unread++;
  }
  return { data, unread };
}
