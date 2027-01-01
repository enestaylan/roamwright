/**
 * The town of the map page: its houses, plain from afar and in detail near by, its bridges, quays, lamps and boats, and the trees round it.
 * @module
 */

import * as THREE from 'three';
import {
  createHouseKit,
  createHouseKitMaterials,
  createShipKit,
  createShipMeshes,
  createStainMaterial,
  createStreetLamps,
  GeometryBuilder,
  mulberry32,
  SHIP_PRESETS,
} from 'roamwright';
import { buildStoneBridge } from 'roamwright/geometry/towns/bridge-masonry.js';
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { buildMapQuays } from 'roamwright/geometry/maps/map-works.js';
import { createPlantTints } from 'roamwright/geometry/plants/plant-tints.js';
import { createTrees } from 'roamwright/geometry/plants/plant-trees.js';
import { oneOf } from 'roamwright/geometry/ships/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ships/ship-lateen.js';
import { spacedCurve } from 'roamwright/math/plane/curve.js';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';
import { standPlaceTown } from 'roamwright/rendering/towns/place-town.js';
import { OAK, OAK_FORMS, SPRUCE } from 'roamwright/geometry/plants/tree-species.js';
import { shadeStandardMesh, shadeUnderTrees } from 'roamwright/rendering/towns/canopy-light.js';
import { standPlaceTrees } from 'roamwright/rendering/plants/place-trees.js';
import { TIGHT } from 'roamwright/rendering/batches/piece-batch.js';
import { createPlainHouseMaterials } from 'roamwright/rendering/towns/plain-houses.js';

const STYLES = {
  house: {
    material: 'wall',
    storey: 2.9,
    timber: 0.35,
    shutters: 0.6,
    shops: 0.18,
    windowW: 0.85,
    windowH: 1.25,
    frame: 0x4a3524,
    door: 0x35241a,
    trim: 0xb9ae98,
  },
  hall: { material: 'stone', storey: 4, timber: 0, shutters: 0, windowW: 1, windowH: 2.2, frame: 0x3b2c20, door: 0x3a2618, trim: 0xb8b09c },
};

/**
 * Stand what stands on the ground.
 * @param {import('../geometry/maps/map-place.js').MapPlace} place - The place.
 * @param {object} stage - What the page began with (`initExample`), with its `PieceBatch`, frame `budget` and `handOver`, and `shaded`, how
 *   many metres about the view the sun casts shadows.
 * @returns {object} `update(seconds)` for each frame, `setNight(night)`, `grown`, when no long step is left, and `ready`, with the number of `houses` and `trees`.
 */
export function standTown(place, stage) {
  const { worldGroup, camera, seed, shapes, hash, noise, PieceBatch, budget, handOver } = stage,
    ground = place.heightAt,
    uniforms = { night: { value: 0 }, time: { value: 0 }, sky: { value: new THREE.Color(0x223344) } },
    materials = createHouseKitMaterials({ roughness: 0.9 }),
    glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0xffb058, emissiveIntensity: 0 });
  materials.glass = glass;
  materials.stain = createStainMaterial();
  camera.layers.enable(1);
  const town = standPlaceTown(place, {
    parent: worldGroup,
    camera,
    shapes,
    houseKit: createHouseKit({ shapes, styles: STYLES }),
    materials,
    plain: createPlainHouseMaterials({ night: uniforms.night, storey: STYLES.house.storey }),
    stream: { arriving: { value: 1 }, PieceBatch, batchOptions: TIGHT, handOver, budget },
  });

  // Stonework: quays and bridges.
  const stone = new GeometryBuilder(),
    posts = buildMapQuays(stone, place.quays, { seed });
  for (const frame of place.bridges) buildStoneBridge(stone, frame, { ground, halfWidth: frame.w });
  const masonry = new THREE.Mesh(stone.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }));
  masonry.castShadow = masonry.receiveShadow = true;
  worldGroup.add(masonry);

  // Lamps along the streets that carts use, on the side away from the middle.
  const overWater = (x, z) => place.bridges.some(bridge => Math.hypot(x - bridge.x, z - bridge.z) < bridge.len / 2 + 2),
    lampAt = place.streets
      .filter(({ kind }) => kind === 'main' || kind === 'street')
      .flatMap(({ pts, w }) => {
        const fine = spacedCurve(pts, 3);
        return fine.flatMap(([x, z], i) => {
          if (i % 9 !== 4 || i + 1 >= fine.length) return [];
          const [nextX, nextZ] = fine[i + 1],
            length = Math.hypot(nextX - x, nextZ - z),
            side = (i % 18 === 4 ? 1 : -1) * (w / 2 + 0.35),
            [lampX, lampZ] = [x - ((nextZ - z) / length) * side, z + ((nextX - x) / length) * side];
          if (place.streetDistance(lampX, lampZ) < 0.2 || overWater(lampX, lampZ)) return [];
          return [{ x: lampX, y: ground(lampX, lampZ) + 3.5, z: lampZ }];
        });
      }),
    lamps = createStreetLamps({
      lamps: lampAt,
      color: new THREE.Color(1, 0.74, 0.44),
      uniforms,
      pointScale: { value: 600 },
      shapes,
      postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    });
  worldGroup.add(lamps.panes, lamps.mantles, lamps.posts, lamps.points);

  const { broadleaf, conifer } = createTrees({ hash, ...createPlantTints({ vnoise: noise.vnoise, hash }), seed }),
    trees = standPlaceTrees(place, {
      parent: worldGroup,
      onTrees(rows) {
        const skyAt = shadeUnderTrees([], {
          trees: rows,
          heightAt: ground,
          crowns: [OAK.crown, OAK_FORMS[1].crown, { foot: SPRUCE.whorls.foot, top: SPRUCE.bole.height, reach: SPRUCE.whorls.reach }],
        });
        shadeStandardMesh(masonry, skyAt);
        shadeStandardMesh(lamps.posts, skyAt);
      },
      camera,
      kinds: [() => broadleaf(0), () => broadleaf(1), () => conifer(0)].map(grow => () => {
        const { near, far } = grow();
        return { near: partsGeometry(near), far: partsGeometry(far) };
      }),
      material: leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })),
      seed,
      reach: { shade: stage.shaded },
    });

  // Boats alongside the quay, their masts bare.
  const { buildShip } = createShipMeshes({ kit: createShipKit({ hash }) }),
    random = mulberry32(seed + 9);
  const moored = [
    [3, SHIP_PRESETS.cog, 4.6],
    [9, SHIP_PRESETS.rowingBoat, 2.4],
    [13, SHIP_PRESETS.cog, 4.6],
    [17, SHIP_PRESETS.rowingBoat, 2.4],
    [22, SHIP_PRESETS.cog, 4.6],
  ];
  for (const [at, spec, out] of moored) {
    const post = posts[at];
    if (!post) continue;
    const ship = buildShip(oneOf({ ...spec, lateenYard: YARD_STOWED }, random), { riding: true });
    // the turn of a post looks along the quay; its water is on the right of that
    ship.group.position.set(post.x + Math.sin(post.rot) * out, 0, post.z + Math.cos(post.rot) * out);
    ship.group.rotation.y = post.rot + Math.PI / 2;
    if (ship.set && ship.furl) ship.set.visible = !(ship.furl.visible = true);
    ship.group.traverse(o => void (o.castShadow = o.isMesh));
    worldGroup.add(ship.group);
  }

  return {
    grown: trees.grown,
    ready: Promise.all([town.ready, trees.ready]).then(([houses, stood]) => ({ houses, trees: stood })),
    setNight(night) {
      uniforms.night.value = night ? 1 : 0;
      glass.emissiveIntensity = night ? 1.7 : 0;
    },
    update(seconds) {
      uniforms.time.value = seconds;
      town.update();
      trees.update();
    },
  };
}
