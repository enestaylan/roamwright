/**
 * The land of the small world: how a height function, water, rocks and plants become a valley.
 * @module
 */

import * as THREE from 'three';
import { buildFenceRing, createSimpleWater, GeometryBuilder, scatterTrees, scatterTussocks } from 'roamwright';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { C, TRS } from 'roamwright/geometry/builder/primitives.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';

/**
 * Builds the coastal valley terrain, river mouth, bay water, stone harbour quay,
 * pasture fence, coastal rocks, woodland, tussocks and reeds for the Small World showcase.
 *
 * @param {object} options
 * @param {object} options.world The world's own data (`examples/small-world.js`).
 * @param {THREE.Object3D} options.worldGroup What it is put into.
 * @param {number} options.seed Which world.
 * @param {() => number} options.rng A number from 0 to 1.
 * @param {object} options.noise The world's noise.
 * @param {Function} options.hash The world's hash.
 * @param {object} options.shapes The unit shapes.
 */
export function buildSmallWorldLand({ world, worldGroup, seed, rng, noise, hash, shapes }) {
  function groundAt(x, z) {
    const shore = world.coastZ - z + 8 * Math.sin(x * 0.014 + seed * 0.2);
    const inTown = (1 - sstep(46, 62, Math.abs(x))) * (1 - sstep(36, 52, Math.abs(z + 23)));
    const riverDist = Math.abs(x - world.riverX(z));
    const riverCut = (1 - sstep(6, 18, riverDist)) * sstep(-22, 16, shore) * -2.6;
    if (shore < 0) return Math.max(-7.5, shore * 0.14);
    const apron = 1.8 * sstep(0, 14, shore);
    const inland = sstep(35, 165, shore) * (1 - inTown * 0.92);
    const hills = inland * (36 * noise.fbm(x * 0.0052, z * 0.0052, 4, 17) + 22 * noise.ridged(x * 0.0038, z * 0.0038, 4, 29));
    const gentle = 0.55 * Math.sin(x * 0.02) * Math.cos(z * 0.018) * (1 - inTown);
    return apron + hills + gentle + riverCut;
  }

  const sandCol = new THREE.Color(0xd5c49a),
    grassCol = new THREE.Color(0x6b7f4b),
    meadowCol = new THREE.Color(0x88935b),
    rockCol = new THREE.Color(0x7c7970),
    plazaCol = new THREE.Color(0xc2b599),
    bedCol = new THREE.Color(0x5c6d64);
  const terrain = createHeightfieldMesh({
    size: 960,
    segs: 200,
    heightAt: groundAt,
    colorAt: (x, y, z, up, out) => {
      const g = noise.fbm(x * 0.022, z * 0.022, 3, 7);
      const inTown = (1 - sstep(46, 54, Math.abs(x))) * (1 - sstep(36, 44, Math.abs(z + 23)));
      const riverBank = 1 - sstep(7, 15, Math.abs(x - world.riverX(z)));
      out.copy(grassCol).lerp(meadowCol, g);
      out.lerp(sandCol, 1 - sstep(0.6, 4.2, y));
      out.lerp(rockCol, Math.max(1 - sstep(0.64, 0.88, up), sstep(22, 36, y) * 0.65));
      out.lerp(bedCol, Math.max(1 - sstep(-1.2, 0.4, y), riverBank * (1 - sstep(-0.3, 1.4, y))));
      out.lerp(plazaCol, inTown * 0.85);
      out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.1, z * 0.1, 13));
    },
  });
  worldGroup.add(terrain);

  const { mesh: seaMesh, timeUniform: waterTime } = createSimpleWater({
    width: 1400,
    depth: 1400,
    segs: 140,
    level: world.sea,
    depthAt: (x, z) => Math.max(0, world.sea - groundAt(x, z)),
    shallowColor: 0x62a19d,
    deepColor: 0x1d5266,
    opacity: 0.92,
  });
  worldGroup.add(seaMesh);

  // Stone harbour quay and coastal rocks.
  const stoneBuild = new GeometryBuilder();
  stoneBuild.box(0, -1.6, 21.5, 108, 3.55, 11, C(0xa39886, 0.04, rng));
  stoneBuild.box(0, 1.9, 26.7, 108.4, 0.34, 0.85, C(0xbab09b, 0.04, rng));
  for (let bx = -50; bx <= 50; bx += 8) {
    stoneBuild.box(bx, -0.5, 27.1, 0.32, 2.4, 0.28, C(0x4b3a2b, 0.08, rng));
    stoneBuild.box(bx, 2.15, 26.0, 0.34, 0.5, 0.34, C(0x424446, 0.08, rng));
  }
  const rocks = [];
  for (let i = 0; i < 42; i++) {
    const rx = -140 + rng() * 280,
      rz = 8 + rng() * 34;
    if (Math.abs(rx) < 58 && rz < 30) continue;
    const ry = groundAt(rx, rz);
    if (ry < -0.5 || ry > 6) continue;
    const s = 0.7 + rng() * 1.9;
    stoneBuild.add(shapes.rock, C(0x827d73, 0.16, rng), TRS(rx, ry - 0.15, rz, s * 1.4, s * 0.8, s, rng() * Math.PI));
    rocks.push({ x: rx, z: rz, r: 1.4 * s });
  }
  const quayMesh = stoneBuild.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), worldGroup);
  quayMesh.castShadow = quayMesh.receiveShadow = true;

  // Timber paddock fence enclosing the grazing pasture east of the town.
  buildFenceRing({
    parent: worldGroup,
    groundAt,
    cx: world.pasture.x,
    cz: world.pasture.z,
    radius: world.pasture.r,
    posts: 26,
    random: rng,
    postHeight: 1.3,
  });

  // Woodland, meadow tussocks and swaying river reeds.
  const { material: leafMat } = scatterTrees({
    parent: worldGroup,
    noise,
    hash,
    seed,
    random: rng,
    groundAt,
    attempts: 420,
    maxPerSpecies: 95,
    scaleRange: [1.0, 0.85],
    sink: 0.18,
    sample: () => {
      const tx = (rng() - 0.5) * 460;
      const tz = -210 + rng() * 235;
      const ty = groundAt(tx, tz);
      if (ty < 1.8) return null;
      if (Math.abs(tx) < 62 && tz > -72 && tz < 30) return null;
      if (Math.hypot(tx - world.pasture.x, tz - world.pasture.z) < world.pasture.r + 6) return null;
      if (Math.abs(tx - world.riverX(tz)) < 14) return null;
      return [tx, tz];
    },
  });

  scatterTussocks({
    parent: worldGroup,
    seed: seed * 13,
    random: rng,
    groundAt,
    count: 120,
    attempts: 200,
    scaleRange: [0.9, 0.65],
    material: leafMat,
    sample: () => {
      const tx = (rng() - 0.5) * 260;
      const tz = -95 + rng() * 115;
      const ty = groundAt(tx, tz);
      return ty < 1.2 || (Math.abs(tx) < 54 && tz > -66 && tz < 26) ? null : [tx, tz];
    },
  });

  const reedTime = new THREE.Uniform(0);
  const { shrubBatchMaterial } = createSmallPlants({
    seed,
    uTime: reedTime,
    uWind: new THREE.Uniform(new THREE.Vector3(1.0, 0, 0.4)),
    uWindAxis: new THREE.Uniform(new THREE.Vector2(1, 0)),
  });
  const reedBed = [];
  for (let i = 0; i < 65; i++) {
    const rz = -95 + rng() * 120;
    const side = i % 2 ? 1 : -1;
    const rx = world.riverX(rz) + side * (7 + rng() * 4);
    const ry = groundAt(rx, rz);
    if (ry > 1.8) continue;
    reedBed.push([rx, Math.max(-0.2, ry), rz, 0.9 + rng() * 0.55, rng() * 6.28, 0.8 + rng() * 0.2]);
  }
  createPlantBeds({ material: shrubBatchMaterial, seed }).standRows(worldGroup, [
    { names: ['reed', 'reed', 'reedmace', 'rush', 'reed', 'sedge'], rows: reedBed },
  ]);

  return { groundAt, waterTime, reedTime, rocks };
}
