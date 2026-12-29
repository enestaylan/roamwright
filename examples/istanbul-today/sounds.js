/** What is heard in Galata today and by its water, from where, and at which hours. @module */
import { polygonCentre } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { FAR } from './far.js';
import { SHRINES } from './outlines.js';
import { quayThings } from './quay.js';
import { players, things } from './square.js';

const ROAD = 260; // metres within which a horn in the traffic is heard

// Phrases of a long-necked lute in two scales of the country, in half tones over its string; a half is a quarter tone.
const PHRASES = [
  [7, 5, 4, 1, 4, 5, 7, 8.5, 7, 5, 4, 1, 0],
  [0, 1, 4, 5, 7, 5, 4, 5, 4, 1, 0],
  [0, 1.5, 3, 5, 7, 5, 3, 1.5, 3, 1.5, 0],
  [12, 10, 8.5, 7, 8.5, 7, 5, 4, 5, 4, 1, 0],
  [5, 7, 8.5, 10, 8.5, 7, 5, 3, 1.5, 0],
];
// The hours at which it is called from the minarets, about: before dawn, noon, afternoon, sunset, night. By day it is fainter in the noise of the town.
const CALLS = [[5.6, 6.1, 0.7], [13, 13.4, 0.35], [16.4, 16.8, 0.4], [19.1, 19.7, 1], [20.9, 21.3, 0.8]]; // prettier-ignore
const SUNG = [
  [[0, 1.1], [5, 3.2], [7, 1], [5, 1.6]], // prettier-ignore
  [[5, 1], [7, 2.8], [8.5, 0.6], [7, 1.2], [5, 1.8]], // prettier-ignore
  [[7, 0.8], [10, 2.6], [8.5, 0.6], [7, 0.8], [5, 0.7], [4, 0.6], [5, 2]], // prettier-ignore
];

const pick = (list, random) => list[Math.floor(random() * list.length)],
  spots = (rows, up, heightAt) => rows.map(({ x, z }) => [x, heightAt(x, z) + up, z]),
  middle = outline => polygonCentre(readMapLine(outline));

/**
 * @param {{ heightAt: (x: number, z: number) => number, life: () => ({ ferries: object[], traffic: object } | null) }} o The ground, and what goes about once it is there.
 * @returns {ReturnType<typeof createSoundPlaces>}
 */
export function soundsOfTown({ heightAt, life }) {
  const tables = [...things, ...quayThings].filter(({ kind }) => kind === 'tables'),
    // each mosque has its own voice and begins a little after the others
    minarets = [
      ...SHRINES.filter(({ kind }) => kind === 'mosque').map(({ outline }) => middle(outline)),
      ...FAR.filter(({ kind }) => kind === 'domes').map(({ x, z }) => [x, z]),
    ].filter(([x, z]) => Math.hypot(x, z) < 1500),
    // a ferry that goes so fast now, on her way out or back
    horned = isSuch => {
      const under = life()?.ferries.filter(({ at }) => isSuch(Math.abs(at.pace))) ?? [],
        at = under.length && pick(under, Math.random).at;
      return at ? { x: at.x, y: 8, z: at.z } : null;
    },
    some = kinds => () => {
      const traffic = life()?.traffic,
        vehicles = traffic?.vehicles.filter(({ kind }) => kinds(kind.name)) ?? [],
        at = vehicles.length && traffic.behind(pick(vehicles, Math.random), 0, {});
      return at ? { x: at.x, y: heightAt(at.x, at.z) + 2, z: at.z } : null;
    };
  return createSoundPlaces([
    // a ferry as she casts off or comes in, and one far out on her way
    { voice: 'shipHorn', at: () => horned(pace => pace > 0.15 && pace < 1), every: [9, 13], heard: 1300, strength: 1.2, with: random => ({ pitch: 112 + 12 * random(), blasts: pick([[1.9], [0.7, 0.7], [1.2, 0.4]], random) }) }, // prettier-ignore
    { voice: 'shipHorn', at: () => horned(pace => pace > 3), every: [40, 90], heard: 1300, with: random => ({ pitch: 105 + 70 * random(), blasts: [1.1 + random()] }) }, // prettier-ignore
    // gulls over the quay and round the tower, pigeons are silent
    { voice: 'gull', at: [[-60, 9, 425], [-20, 8, 420], [40, 10, 440], [90, 9, 452], [-140, 8, 430]], every: [1.6, 5], heard: 190, hours: [5.5, 20.5], strength: 1.5 }, // prettier-ignore
    { voice: 'gull', at: [[20, 62, 14], [-22, 58, -16], [8, 70, -30], [-30, 50, 30]], every: [5, 15], heard: 160, hours: [5.5, 21] }, // prettier-ignore
    // tram and traffic
    {
      voice: 'bell',
      at: some(name => name === 'tram'),
      every: [9, 26],
      heard: 220,
      strength: 1.3,
      with: random => ({ pitch: 1180, strokes: random() < 0.5 ? 2 : 3 }),
    },
    { voice: 'carHorn', at: some(name => name !== 'tram'), every: [7, 22], heard: ROAD, with: random => ({ pitch: 330 + 190 * random(), taps: pick([[0.12], [0.1, 0.12], [0.4]], random) }) }, // prettier-ignore
    // at the tables
    { voice: 'glass', at: spots(tables, 0.8, heightAt), every: [0.25, 1.1], heard: 34, strength: 1.4, hours: [8, 24] },
    // the two before the tower, by turns
    ...players.map((player, i) => ({
      voice: 'lute',
      at: [player.x, heightAt(player.x, player.z) + 0.9, player.z],
      ...{ every: [3.2, 5.6], heard: 75, strength: 1.6, hours: [9.5, 23.5] },
      with: random => ({ root: i ? 147 : 110, notes: pick(PHRASES, random), pace: 0.17 + 0.09 * random() }),
    })),
    // from the minarets, one after the other
    ...minarets.flatMap(([x, z], i) =>
      CALLS.map(([from, to, loud]) => ({
        voice: 'farSong',
        at: [x, Math.max(0, heightAt(x, z)) + 28, z],
        ...{ every: [9, 13], heard: 1600, strength: 2.2 * loud, hours: [from + 0.01 * i, to + 0.01 * i] },
        with: random => ({ root: 165 * 2 ** (((i * 5) % 7) / 12), line: pick(SUNG, random) }),
      })),
    ),
  ]);
}
