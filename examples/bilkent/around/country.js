/**
 * What truly stands round the campus, out to thirteen kilometres, as `farCountryJobs` takes it: hills from open height data, woods, fields, roads and houses by the map. Only the workers
 * read this.
 * @module
 */
import { insideFootprints, PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { countryTrees } from 'roamwright/geometry/land/country-patches.js';
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { LAND_COVERS } from 'roamwright/geometry/land/land-cover-picture.js';
import { nestedHeights } from 'roamwright/geometry/maps/nested-heights.js';
import { FAR_GROWTH, FAR_PLANTED } from 'roamwright/geometry/plants/far-woods.js';
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { readPackedLines } from 'roamwright/math/plane/packed-lines.js';
import { BOXES, COVER, CRESTS, OUTLINES, RELIEF, ROADS, SQUARES } from '../data/around.js';
import { SITE_COVER } from '../data/since-the-map.js';
import { bareLand } from '../levels.js';
import { FAR_ROADS, PLAIN, ROUND_ROADS, openPlaces } from '../outskirts.js';
import { PLANTATIONS, SCATTER, STEPPE_COVER, TREE_ROOM, isHere, openFields } from './fields.js';
import { BORDER, COUNTRY } from './hold.js';
import { LANDMARKS } from './landmarks.js';
import { QUARTERS } from './skyline.js';

const LOOKS = ['villa', 'flats', 'tower', 'office', 'public', 'works', 'mosque'], // as the data numbers them
  LAMPS = { road: 42, street: 60 }, // metres from one street lamp to the next
  CARS = { road: 9, street: 1.6 }, // on a kilometre of it
  TRACK = 0xb09c80,
  // measured in photographs from the boulevard and from the air: brown earth that shows through sparse dry grass, olive in the hollows
  STEPPE = { dry: 0x9b8569, sere: 0x86785c, green: 0x737058, bare: 0x9c8572, worn: 0xa38a77 },
  // the map's greens round the campus are slopes planted with young pines, no lawns
  KINDS = { ...LAND_COVERS, green: { tones: [0x77785a, 0x858060, 0x6a7050], every: 45, ragged: 14, glow: 0 } },
  TIERS = [2600, 4500], // metres from the middle of the campus's land, whose corners lie 1900 m from it
  NEAREST = 60, // metres: so far from whoever stands at the border a tree may be a picture of itself
  SEAM = 380; // metres over which the land goes from the campus's own heights to these

const lines = (text, axes = 2, unit = 2) => readPackedLines(text, axes, 1).map(line => line.map(at => at.map(value => value * unit))),
  rows = (text, axes) => readPackedLines(text, axes, 1)[0];

// Within the campus's own land, past where one can go: the open slopes among its roads and houses are planted too.
function openSlopes(onSite) {
  const { away, reach } = BORDER.border,
    outlines = [...PLAIN.map(({ points }) => points), ...openPlaces(), ...PLANTATIONS.map(({ points }) => points)],
    // The verge has its own row four metres off the asphalt. Leave two metres round those trees and the lone ones.
    singles = new PointBuckets(countryTrees({ ...SCATTER, inside: () => false }), 32),
    isClear = clearGround({
      verge: 4 + TREE_ROOM,
      roads: [...ROUND_ROADS, ...FAR_ROADS],
      houses: outlines.map(footprint => ({ footprint })),
    });
  return (x, z, kind) =>
    kind !== 'wood' &&
    away(x, z) > reach + NEAREST &&
    !onSite(x, z) &&
    isClear(x, z) &&
    !singles.some(x, z, TREE_ROOM, tree => Math.hypot(x - tree.x, z - tree.z) < TREE_ROOM);
}

/**
 * Reads the packed data and gives the hills, the ground's cover, the roads, the houses and the horizon, in metres from the main square.
 *
 * @returns {import('roamwright/geometry/towns/far-country.js').FarCountry}
 */
export function aroundCampus() {
  const { hole, reach, colour } = COUNTRY,
    onSite = insideFootprints(SITE_COVER.map(({ points }) => points)),
    wide = nestedHeights(
      RELIEF.map(({ step, values, ...grid }) => ({ ...grid, values: Float32Array.from(readPackedLines(values, 1, 1).flat(2), value => value * step) })), // prettier-ignore
    ),
    offHole = (x, z) => Math.max(hole.x0 - x, x - hole.x1, hole.z0 - z, z - hole.z1);
  function heightAt(x, z) {
    const off = offHole(x, z);
    if (off <= 0) return bareLand(x, z);
    if (off >= SEAM) return wide.heightAt(x, z);
    const share = sstep(0, SEAM, off);
    return bareLand(x, z) * (1 - share) + wide.heightAt(x, z) * share;
  }
  return {
    ...{ hole, reach, colour, heightAt, land: STEPPE, kinds: KINDS, tiers: TIERS, seed: 11 },
    edgeCover: () =>
      createNaturalCover({
        ...STEPPE_COVER,
        areas: openFields().filter(({ points, soft }) => points.some(point => !isHere(point, 2 * soft))),
      }),
    // The ground under construction south of the dormitories continues past the near land.
    isFree: (x, z) => !onSite(x, z),
    covers: Object.fromEntries(Object.entries(COVER).map(([kind, text]) => [kind, lines(text)])),
    roads: ROADS.map(({ kind, width, lines: text }) => ({
      ...{ width, lines: lines(text), lamps: LAMPS[kind], cars: CARS[kind] },
      ...(kind === 'track' && { colour: TRACK, glow: 0 }),
    })),
    houses: {
      marks: LANDMARKS,
      skyline: QUARTERS,
      boxes: rows(BOXES, 7).map(([x, z, w, d, turn, storeys, look]) => {
        const [wide_, deep, lies] = w >= d ? [w, d, 0] : [d, w, Math.PI / 2];
        return { x: x * 2, z: z * 2, long: wide_ * 2, deep: deep * 2, turn: (turn / 32) * Math.PI + lies, storeys, look: LOOKS[look] };
      }),
      outlines: readPackedLines(OUTLINES, 2, 1).map(([[look, storeys], ...points]) => ({ points, storeys, look: LOOKS[look] })),
      squares: rows(SQUARES, 6).map(([i, j, count, half, storeys, turn]) => ({
        ...{ x: i * 150, z: j * 150, side: 150, count, size: half * 2, storeys, turn: (turn / 16) * (Math.PI / 2) },
      })),
    },
    woods: {
      inside: openSlopes(onSite),
      growth: { ...FAR_GROWTH, green: 0.05 },
      // young black pines, knee-high to some six metres, in the plantings of many years (around/42, 44, 53)
      planted: { ...FAR_PLANTED, share: 0.62, from: 0, on: ['scrub', 'green'], ages: [1.6, 6.5], broken: 0.3 },
    },
    // Dust over the basin leaves a grey-violet succession of ridges against the blue sky.
    horizon: { colour: 0x897668, clear: 0.28, scatter: [0.85, 0.68, 0.55] },
    crests: CRESTS.map(({ to, slopes }) => ({
      from: Math.min(13500 + to / 12, 18500),
      slopes: rows(slopes, 1).map(([slope]) => slope * 1e-4),
    })),
  };
}
