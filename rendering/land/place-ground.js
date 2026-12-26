/**
 * The ground of a place made from map data (`openMapPlace`), drawn: the sheet in chunks that grow finer towards the eye, the country
 * round it, its waters, and its streets.
 *
 * ```js
 * const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
 * const place = await openMapPlace({ data: { heights, streets: [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }] }, seed: 7 });
 * const ground = drawPlaceGround(place, { parent: scene, camera, PieceBatch: createPieceBatch({ renderer, camera }) });
 * await ground.ready;
 * ground.update(seconds); // each frame
 * ```
 *
 * @level place
 * @need the ground, waters and streets of a place from its map, drawn
 * @module
 */

import * as THREE from 'three';
import { groundBatches } from '../batches/ground-batch.js';
import { terrainChunks } from '../../geometry/land/terrain-chunks.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createOpenGroundMaterial } from './open-ground.js';
import { layRoads } from './road-ribbons.js';
import { createStreetSurfaces } from './street-surfaces.js';
import { createSimpleWater } from '../water/water-simple.js';
import { waterShape } from '../water/water-shape.js';

/** The kinds of street that are cobbled where a place is not told otherwise. */
const COBBLED = new Set(['main', 'street', 'lane', 'alley', 'pedestrian', 'living_street', 'steps']);

// A mesh of plain arrays; a colour of four numbers carries the share of it that is shown.
function surface({ position, index, color }, material, parent) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  if (color) geometry.setAttribute('color', new THREE.BufferAttribute(color, (color.length * 3) / position.length));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  parent.add(mesh);
  return mesh;
}

const RIVER_SEEN = 5000, // metres from which a river is still to be seen in its bed
  RIVER_PIECE = 24; // rows of its surface to a piece

// A coarse ground steps over a narrow bed and buries its water. So under each piece of a river the ground is held at a level whose points
// lie closer than a third of its width.
function* heldUnder(rivers, spacing) {
  for (const { position } of rivers) {
    const row = 12, // four points across the river
      across = position.length ? Math.hypot(position[9] - position[0], position[11] - position[2]) : 0,
      level = Math.max(0, Math.min(3, Math.floor(Math.log2(across / 3 / spacing))));
    for (let from = 0; from < position.length; from += row * RIVER_PIECE) {
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = from; i < Math.min(position.length, from + row * (RIVER_PIECE + 1)); i += 3) {
        box[0] = Math.min(box[0], position[i]);
        box[1] = Math.min(box[1], position[i + 2]);
        box[2] = Math.max(box[2], position[i]);
        box[3] = Math.max(box[3], position[i + 2]);
      }
      yield { box, range: RIVER_SEEN, level };
    }
  }
}

/**
 * Draw a place's ground, its country, its waters and its streets.
 * @param {import('../../geometry/maps/map-place.js').MapPlace} place - The place.
 * @param {object} options
 * @param {THREE.Object3D} options.parent - Where the meshes are added.
 * @param {THREE.Camera} options.camera - The viewer.
 * @param {new (material: THREE.Material) => THREE.Object3D} options.PieceBatch - The renderer's batch class (`createPieceBatch`).
 * @param {THREE.Material} [options.ground] - What the ground and the country are drawn with; `createOpenGroundMaterial`'s if not given.
 * @param {THREE.Material} [options.freshWater] - What rivers and lakes are drawn with: transparent, and reading vertex colours, for a river
 *   fades out in the sea by them.
 * @param {object} [options.sea] - Options of the sea's surface (`createSimpleWater`).
 * @param {(kind: string) => boolean} [options.isCobbled] - Whether a street of this kind is cobbled; the others are of earth.
 * @param {[number, number, number]} [options.distances] - Metres from the eye within which the ground is drawn whole, at half and
 *   at a quarter of its points.
 * @param {{ position: { x: number, y: number, z: number } }} [options.from=options.camera] - Where the ground is first drawn for.
 * @returns {{ update: (seconds?: number) => void, ready: Promise<void> }} `update`, for each frame; `ready`, when every street lies there.
 */
export function drawPlaceGround(
  place,
  {
    parent,
    camera,
    PieceBatch,
    ground = createOpenGroundMaterial(),
    freshWater = new THREE.MeshStandardMaterial({
      color: 0x3f7078,
      vertexColors: true,
      roughness: 0.2,
      metalness: 0.08,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
    sea = {},
    isCobbled = kind => COBBLED.has(kind),
    distances = [420, 900, 1800],
    from = camera,
  },
) {
  const { area, heightAt } = place,
    updateChunks = terrainChunks(parent, place.sheet, ground, {
      camera,
      createBatch: groundBatches(PieceBatch),
      distances,
      held: [...heldUnder(place.rivers, place.sheet.spacing)],
      initialPosition: from.position,
      runFine: place.runFine,
    });
  surface(place.surroundings, ground, parent);

  let seaTime = null;
  if (place.sea) {
    const [x, z] = [area.x0 + area.wide / 2, area.z0 + area.high / 2],
      side = area.size * 4.6, // past the country round the place
      { mesh, timeUniform } = createSimpleWater({
        width: side,
        depth: side,
        segs: 300,
        middle: area.size * 1.1, // the shores lie on the mapped ground
        // past the country it is as deep as anywhere
        depthAt: (alongX, alongZ) => {
          const height = heightAt(x + alongX, z + alongZ);
          return Number.isNaN(height) ? 20 : Math.max(0, -height);
        },
        shallowColor: 0x6b9c98,
        deepColor: 0x235465,
        opacity: 0.9,
        ...sea,
      });
    mesh.position.set(x, 0, z);
    parent.add(mesh);
    seaTime = timeUniform;
  }
  for (const river of place.rivers) if (river.index.length) surface(river, freshWater, parent).renderOrder = 1; // over the sea's surface, into which it fades
  for (const { water, level } of place.lakes) {
    const { attributes, index } = waterShape(water),
      position = attributes.position.array;
    for (let i = 1; i < position.length; i += 3) position[i] = level;
    surface({ position, index, color: new Float32Array(position.length).fill(1) }, freshWater, parent);
  }

  // The trodden ground is in the land's own colours, and over it lies a strip with a clean edge, which ends where a bridge carries the street.
  const { cobbles, earth, verge } = createStreetSurfaces();
  function* streets() {
    for (const { kind, w: width, stretches } of place.streets) {
      const { material, tone } = isCobbled(kind) ? cobbles : earth;
      for (const pts of stretches) {
        layRoads({
          roads: [{ pts, w: width, surface: material }],
          parent,
          ground: heightAt,
          soil: () => tone,
          verge: () => verge,
        });
        yield;
      }
    }
  }
  return {
    ready: overFrames(streets()),
    update(seconds = 0) {
      updateChunks();
      if (seaTime) seaTime.value = seconds;
    },
  };
}
