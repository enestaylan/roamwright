// A patch of grass tufts on a grid that follows the walker, one draw call a ring: each cell of the grid holds a tuft or none,
// as the caller's `place` says. A dense prefix of each ring draws only its occupied cells, and moves upload only changed runs.
import * as THREE from 'three';
import { createScatterGrid } from '../geometry/scatter-grid.js';
import { TAU } from '../math/scalar.js';
import { TRS } from '../geometry/primitives.js';

/**
 * The tuft patch bound to a world's camera, scene, spaces, quality and tuft.
 * @param {object} o
 * @param {THREE.Camera} o.camera - The camera the patch follows.
 * @param {THREE.Object3D} o.scene - Where the patch's meshes are added (on layer 1).
 * @param {Function} o.currentSpace - Returns the space the camera is in, compared with each patch's `home()`.
 * @param {Function} o.density - Returns the cells from the walker to the patch's edge the quality allows (42 at most; 0 hides it).
 * @param {Function} o.tuftGeometry - Returns a new tuft's geometry, a metre tall.
 * @param {Function} o.tuftMaterial - `tuftMaterial(uCam, uR)`: the tufts' material, given the camera's and the patch's radius
 *   uniforms; it reads each tuft's fade radii from an `aReach` attribute, zero where the patch's radius is to be used.
 * @param {Function} o.hash - A seeded integer hash (`createHash`), which gives each cell its two numbers.
 * @returns {{tuftPatch: Function}} `tuftPatch(home, ground, place, rings)`, which returns the patch (described above).
 */
export function createTuftPatch({ camera, scene, currentSpace, density, tuftGeometry, tuftMaterial, hash: hash2 }) {
  const HALF = 42, // cells from the walker to the patch's edge at the most (`density` scales it by quality level)
    CELL = 1.3, // metres across a cell: a tuft to each
    REFILL = 5, // metres the walker moves before the patch is filled again round them
    OVER_GROUND = 45, // metres over the ground above which the patch is not drawn: from the air the ground's own colour stands for it
    SEEDS = [301, 302]; // of the two numbers every cell has: where in the cell its tuft stands, and what it is like
  const _colour = new THREE.Color();
  // A buffer's first upload sends the whole array and leaves its ranges pending; clearing them there keeps the next refill
  // from sending the first fill again. Three.js calls this with the attribute as `this`.
  function clearUploadedRanges() {
    this.clearUpdateRanges();
  }
  // What `place` says of the tuft of the cell it was asked about.
  const tuft = {
    x: 0, // where it stands: the cell's own spot, unless `place` moves it
    z: 0,
    y: 0, // the height of its foot
    wide: 1, // its width and its height, times the tuft's own
    tall: 1,
    r: 1, // its colour, linear
    g: 1,
    b: 1,
    flower: 0, // what it flowers as (the tuft's aFlower), or 0
  };

  // The default grid: one ring, a tuft to each 1.3 m, shrinking away at the patch's edge.
  const ONE_RING = [{ cell: CELL, half: HALF, refill: REFILL }];
  // A patch of tufts in the space `home`, whose ground is ground(x, z). place(x, z, h1, h2, ix, iz, tuft, cell) says whether a tuft
  // stands in cell (ix, iz) at (x, z), and writes what it is like into `tuft`; h1 and h2 are the cell's two numbers, 0..1, and `cell`
  // the cell's width in metres. `rings`: the patch's grids, each about the walker ({ cell: metres across a cell, half: cells from the
  // walker to its edge at full density, refill: metres the walker moves before it is filled again }), finest first: a stand that is close
  // near the eye and thins with distance, each ring's tufts shrinking away before its edge, as the next ring's grow, so that none appears or goes at a fill.
  // Returns `{ update, refresh, release }`: `update` is called every frame, fills only cells entering a ring, moves the last active tuft into a
  // departing one's slot and shows the patch only near the ground. `refresh(x0, z0, x1, z1)` marks rings overlapping that box (or all rings
  // when called with no arguments) to refill on the next visible update, for when the caller's `place` rule changes. `release` takes a patch
  // out of the scene for a place let go when the viewer leaves it and gives up what is the patch's own (its instance buffers, its tufts'
  // geometries and their shared material), for the place makes a patch afresh when it is built again.
  function tuftPatch(home, ground, place, rings = ONE_RING) {
    const ringed = rings.length > 1,
      uCam = { value: new THREE.Vector3() },
      uR = { value: 70 },
      material = tuftMaterial(uCam, uR),
      patches = rings.map(ring => {
        const capacity = (ring.half * 2) ** 2,
          geometry = tuftGeometry(),
          mesh = new THREE.InstancedMesh(geometry, material, capacity),
          flower = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage),
          reach = ringed ? new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(THREE.DynamicDrawUsage) : null;
        geometry.setAttribute('aFlower', flower);
        // A patch of one ring gives its tufts no radii of their own (zeros, a few bytes to a vertex): they fade at uR, and the
        // patch draws through the same program as a ringed one
        geometry.setAttribute('aReach', reach ?? new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
        mesh.setColorAt(0, _colour.setRGB(1, 1, 1));
        mesh.count = 0;
        mesh.userData.warmWhenEmpty = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.layers.set(1);
        const mirrorBounds = new THREE.Sphere(new THREE.Vector3(), -1);
        mesh.userData.mirrorBounds = mirrorBounds;
        scene.add(mesh);
        const attributes = reach
          ? [mesh.instanceMatrix, mesh.instanceColor, flower, reach]
          : [mesh.instanceMatrix, mesh.instanceColor, flower];
        for (const attribute of attributes) attribute.onUpload(clearUploadedRanges);
        return { mesh, flower, reach, capacity, attributes, mirrorBounds, ring };
      });
    const updateGrid = createScatterGrid({
      rings,
      hash: hash2,
      seeds: SEEDS,
      start(level) {
        for (const attribute of patches[level].attributes) attribute.array.fill(0);
      },
      move(level, from, to) {
        for (const attribute of patches[level].attributes)
          attribute.array.copyWithin(to * attribute.itemSize, from * attribute.itemSize, (from + 1) * attribute.itemSize);
      },
      fill(level, index, x, z, h1, h2, ix, iz, cell) {
        tuft.x = x;
        tuft.z = z;
        if (!place(x, z, h1, h2, ix, iz, tuft, cell)) return false;
        const patch = patches[level];
        TRS(tuft.x, tuft.y, tuft.z, tuft.wide, tuft.tall, tuft.wide, h2 * TAU).toArray(patch.mesh.instanceMatrix.array, index * 16);
        _colour.setRGB(tuft.r, tuft.g, tuft.b).toArray(patch.mesh.instanceColor.array, index * 3);
        patch.flower.array[index] = tuft.flower;
        return true;
      },
      finish(grids) {
        for (let level = 0; level < grids.length; level++) {
          const grid = grids[level],
            patch = patches[level];
          patch.mesh.count = grid.count;
          // Ranges are added to those not yet uploaded, never put in their place: two refills before one draw must both reach
          // the card. Three.js merges overlapping ranges and clears them once it has uploaded them.
          let changed = false;
          for (let i = 0; i < grid.rangeCount; i++) {
            const start = grid.ranges[i * 2],
              count = grid.ranges[i * 2 + 1];
            if (patch.reach)
              for (let at = start; at < start + count; at++) {
                patch.reach.array[at * 2] = grid.inner;
                patch.reach.array[at * 2 + 1] = grid.outer;
              }
            for (const attribute of patch.attributes) attribute.addUpdateRange(start * attribute.itemSize, count * attribute.itemSize);
            changed = true;
          }
          if (changed) for (const attribute of patch.attributes) attribute.needsUpdate = true;
        }
      },
    });
    function update() {
      const dense = Math.min(HALF, density()),
        groundY = ground(camera.position.x, camera.position.z),
        visible = dense > 0 && currentSpace() === home() && camera.position.y < groundY + OVER_GROUND;
      for (const patch of patches) patch.mesh.visible = visible;
      if (!visible) return;
      uCam.value.copy(camera.position);
      uR.value = dense * CELL * 0.96;
      const scale = dense / HALF;
      for (const patch of patches) {
        const span = patch.ring.half * patch.ring.cell * scale * 1.45;
        patch.mirrorBounds.center.set(camera.position.x, groundY, camera.position.z);
        patch.mirrorBounds.radius = Math.hypot(span, 25);
      }
      updateGrid(camera.position.x, camera.position.z, scale);
    }
    function refresh(x0, z0, x1, z1) {
      updateGrid.invalidate(x0, z0, x1, z1);
    }
    function release() {
      for (const patch of patches) {
        scene.remove(patch.mesh);
        patch.mesh.dispose();
        patch.mesh.geometry.dispose();
      }
      material.dispose();
    }
    return { update, refresh, release, meshes: patches.map(patch => patch.mesh) };
  }
  return { tuftPatch };
}
