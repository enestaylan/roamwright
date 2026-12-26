/**
 * The village of longhouses behind a palisade, for the camps and villages page.
 * @module
 */

import * as THREE from 'three';
import {
  GeometryBuilder,
  addFlame,
  buildBeehiveStoreRow,
  buildLogPalisade,
  buildLonghouseHearth,
  mulberry32,
  planVillagePalisade,
} from 'roamwright';

import { campWalker } from 'roamwright/geometry/towns/camp-primitives.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { tellLandHouses } from 'roamwright/geometry/towns/land-houses.js';

tellLandHouses(['longhouse']);

/** Where the village stands on the page's ground, metres. */
export const LONGHOUSE_VILLAGE = { x: 114, z: 108 };

/**
 * Builds a fortified northern timber-and-stone longhouse village behind a towering log palisade
 * with a roofed gate tunnel, overhanging-eaves longhouses (shingle & bark roofs, under-eaves bones
 * and wall trophy shields), a row of segmented brick beehive storage domes, and a central hearthstone.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.worldGroup What the village is put into.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height.
 * @param {object} options.houseKit The page's house kit.
 * @param {Function} options.kitMeshes Turns what a kit was given into meshes.
 * @param {object} options.props The page's props.
 * @param {Function} options.addCrowd Adds people.
 * @param {object} options.shapes The unit shapes.
 * @param {number} options.seed Which village.
 */
export function buildLonghouseVillage({ worldGroup, groundAt, houseKit, kitMeshes, props, addCrowd, shapes, seed }) {
  const group = new THREE.Group();
  worldGroup.add(group);

  const rng = mulberry32(seed * 67 + 19);
  const { x: cx, z: cz } = LONGHOUSE_VILLAGE;
  const linear = hex => C(hex);

  // Longhouse village kit (great hall + three clan longhouses)
  const lhKit = houseKit.kitNew();
  const longhouses = [
    {
      dx: 0,
      dz: -12,
      w: 9.2,
      d: 21,
      h: 3.4,
      rise: 3.8,
      rot: 0,
      bays: 6,
      roof: 'shingle',
      hangings: { bones: true, shields: true, arch: true },
      col: 0x7c6852,
      rc: 0x6b5a4b,
    },
    {
      dx: -17,
      dz: 4,
      w: 8.0,
      d: 16.5,
      h: 3.0,
      rise: 3.2,
      rot: Math.PI * 0.44,
      bays: 5,
      roof: 'bark',
      hangings: 'bones',
      col: 0x725f4c,
      rc: 0x5c4d40,
    },
    {
      dx: 17,
      dz: 2,
      w: 8.2,
      d: 17.5,
      h: 3.1,
      rise: 3.3,
      rot: -Math.PI * 0.42,
      bays: 5,
      roof: 'shingle',
      hangings: 'shields',
      col: 0x826e58,
      rc: 0x746252,
    },
    {
      dx: -14,
      dz: -21,
      w: 7.4,
      d: 14.5,
      h: 2.9,
      rise: 2.9,
      rot: 0.28,
      bays: 4,
      roof: 'bark',
      hangings: 'both',
      col: 0x74624e,
      rc: 0x605042,
    },
  ];

  const homes = [];
  for (let i = 0; i < longhouses.length; i++) {
    const lh = longhouses[i];
    const hx = cx + lh.dx;
    const hz = cz + lh.dz;
    homes.push({ x: hx, z: hz, w: lh.w, d: lh.d });
    houseKit.genHouse(lhKit, {
      x: hx,
      y: groundAt(hx, hz),
      z: hz,
      w: lh.w,
      d: lh.d,
      h: lh.h,
      rise: lh.rise,
      rot: lh.rot,
      form: 'longhouse',
      bays: lh.bays,
      eaves: 1.35,
      roof: lh.roof,
      hangings: lh.hangings,
      style: 'plain',
      col: linear(lh.col),
      rc: linear(lh.rc),
      seed: seed * 71 + i,
      found: 0.9,
    });
  }

  // Row of segmented brick beehive storage chambers along the eastern inner compound
  const brickGb = new GeometryBuilder();
  const stoneGb = new GeometryBuilder();
  const doorGb = new GeometryBuilder();
  const storeX = cx + 17;
  const storeZ = cz - 19;
  buildBeehiveStoreRow(
    { brick: brickGb, stone: stoneGb, wood: doorGb },
    { x: storeX, z: storeZ, yaw: -0.45, count: 5, radius: 2.25, height: 4.0, groundAt, seed: seed + 29, shapes },
  );
  homes.push({ x: storeX, z: storeZ, r: 10 });

  // Central stone-kerbed assembly hearthstone in front of the chief's longhouse
  const hearthX = cx;
  const hearthZ = cz + 5;
  const emberGb = new GeometryBuilder();
  const hearthRes = buildLonghouseHearth(
    { stone: stoneGb, wood: doorGb, ember: emberGb },
    { x: hearthX, y: groundAt(hearthX, hearthZ), z: hearthZ, width: 2.2, length: 3.0, lit: true, shapes },
  );
  if (hearthRes.fireSite) {
    addFlame(group, {
      x: hearthRes.fireSite.x,
      y: hearthRes.fireSite.y + 0.12,
      z: hearthRes.fireSite.z,
      size: 0.42,
      shapes,
    });
  }

  // Supporting village props (drying racks, woodpiles, goods)
  for (const [dx, dz, fn] of [
    [-7, 10, props.propWoodpile],
    [8, 11, props.propRack],
    [10, -8, props.propWoodpile],
    [-8, -4, props.propGoods],
  ]) {
    const px = cx + dx,
      pz = cz + dz;
    houseKit.kitAt(lhKit, px, groundAt(px, pz), pz, rng() * Math.PI * 2, false, fn, rng);
  }

  // Towering cedar-log palisade enclosing the village with a deep roofed gate tunnel facing south-west
  const palisadePlan = planVillagePalisade({
    center: [cx, cz - 4],
    radius: 34,
    homes,
    margin: 7.5,
    sides: 16,
    gateAngles: [-0.45],
    gateWidth: 4.8,
    gateTunnel: true,
    seed: seed + 53,
  });
  const palisadeGb = new GeometryBuilder();
  buildLogPalisade(palisadeGb, {
    points: palisadePlan.points,
    gates: palisadePlan.gates,
    groundAt,
    height: 5.5,
    walkway: true,
    seed: seed + 59,
    shapes,
  });

  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const brickMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const emberMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0xd04010,
    emissiveIntensity: 0.9,
    roughness: 0.8,
  });

  kitMeshes.kitStatic(lhKit, group);
  palisadeGb.mesh(woodMat, group);
  brickGb.mesh(brickMat, group);
  stoneGb.mesh(stoneMat, group);
  doorGb.mesh(woodMat, group);
  emberGb.mesh(emberMat, group, false);

  // Villagers moving through the longhouse yard
  const folk = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r = 6 + rng() * 14;
    return campWalker(rng, cx + Math.cos(a) * r, cz + Math.sin(a) * r, {
      dx: (rng() - 0.5) * 12,
      dz: (rng() - 0.5) * 12,
      pace: i % 3 ? 0.8 : 0,
    });
  });
  addCrowd(folk, { tones: [0x4c4640, 0x5e5244, 0x3b4448, 0x6b5846], x: cx, z: cz, range: 260, kind: 'city' });

  return {
    radius: palisadePlan.radius,
    view: {
      eye: [cx - 24, groundAt(cx - 24, cz + 39) + 12.5, cz + 39],
      target: [cx + 2, groundAt(cx, cz) + 3.0, cz - 8],
    },
  };
}
