/**
 * What truly stands round the campus, out to thirteen kilometres, as `farCountryJobs` takes it: hills from open height data, woods, fields, roads and houses by the map. Only the workers
 * read this.
 * @module
 */
import { nestedHeights } from 'roamwright/geometry/maps/nested-heights.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { readPackedLines } from 'roamwright/math/plane/packed-lines.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BOXES, COVER, CRESTS, OUTLINES, RELIEF, ROADS, SQUARES } from '../data/around.js';
import { HOUSES } from '../data/houses.js';
import { bareLand } from '../levels.js';
import { COUNTRY } from './hold.js';

const LOOKS = ['villa', 'flats', 'tower', 'office', 'public', 'works', 'mosque'], // as the data numbers them
  FROM = { houses: 420, trees: 480 }, // metres from the square: what stands nearer is the campus's own
  LAMPS = { road: 42, street: 60 }, // metres from one street lamp to the next
  CARS = { road: 9, street: 1.6 }, // on a kilometre of it
  TRACK = 0xb9a580,
  SEAM = 380; // metres over which the land goes from the campus's own heights to these

const lines = (text, axes = 2, unit = 2) => readPackedLines(text, axes, 1).map(line => line.map(at => at.map(value => value * unit))),
  rows = (text, axes) => readPackedLines(text, axes, 1)[0];

/**
 * Reads the packed data and gives the hills, the ground's cover, the roads, the houses and the horizon, in metres from the main square.
 *
 * @returns {import('roamwright/geometry/towns/far-country.js').FarCountry}
 */
export function aroundCampus() {
  const { hole, reach, colour } = COUNTRY,
    wide = nestedHeights(
      RELIEF.map(({ step, values, ...grid }) => ({ ...grid, values: Float32Array.from(readPackedLines(values, 1, 1).flat(2), value => value * step) })), // prettier-ignore
    ),
    offHole = (x, z) => Math.max(hole.x0 - x, x - hole.x1, hole.z0 - z, z - hole.z1);
  const own = HOUSES.map(({ line }) => readMapLine(line)),
    isFree = (x, z) => Math.hypot(x, z) > FROM.houses && !own.some(points => insidePolygon(points, x, z));
  function heightAt(x, z) {
    const off = offHole(x, z);
    if (off <= 0) return bareLand(x, z);
    if (off >= SEAM) return wide.heightAt(x, z);
    const share = sstep(0, SEAM, off);
    return bareLand(x, z) * (1 - share) + wide.heightAt(x, z) * share;
  }
  return {
    ...{ hole, reach, colour, heightAt, seed: 11 },
    covers: Object.fromEntries(Object.entries(COVER).map(([kind, text]) => [kind, lines(text)])),
    roads: ROADS.map(({ kind, width, lines: text }) => ({
      ...{ width, lines: lines(text), lamps: LAMPS[kind], cars: CARS[kind] },
      ...(kind === 'track' && { colour: TRACK, glow: 0 }),
    })),
    houses: {
      boxes: rows(BOXES, 7).map(([x, z, w, d, turn, storeys, look]) => {
        const [wide_, deep, lies] = w >= d ? [w, d, 0] : [d, w, Math.PI / 2];
        return { x: x * 2, z: z * 2, long: wide_ * 2, deep: deep * 2, turn: (turn / 32) * Math.PI + lies, storeys, look: LOOKS[look] };
      }),
      outlines: readPackedLines(OUTLINES, 2, 1).map(([[look, storeys], ...points]) => ({ points, storeys, look: LOOKS[look] })),
      squares: rows(SQUARES, 6).map(([i, j, count, half, storeys, turn]) => ({
        ...{ x: i * 150, z: j * 150, side: 150, count, size: half * 2, storeys, turn: (turn / 16) * (Math.PI / 2) },
      })),
    },
    isFree,
    woods: { from: FROM.trees, isFree },
    crests: CRESTS.map(({ to, slopes }) => ({
      from: Math.min(13500 + to / 12, 18500),
      slopes: rows(slopes, 1).map(([slope]) => slope * 1e-4),
    })),
  };
}
