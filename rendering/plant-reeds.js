// Reeds: a clump of marsh stems, leaves and seed heads that bends in the wind, near and coarse, and beds of them as
// instanced cells for a level of detail.
import * as THREE from 'three';
import { GB } from '../geometry/builder.js';
import { C, TRS } from '../geometry/primitives.js';

/**
 * Reed clumps and beds bound to a world's clock and wind.
 * @param {object} o
 * @param {{value: number}} o.uTime - The clock's uniform, in seconds.
 * @param {{value: THREE.Vector3}} o.uWind - The wind's uniform: x and y the way it blows (any length), z its strength 0..1.
 * @returns {{reedMaterial: Function, reedModels: Function, meshReedBeds: Function}} `reedMaterial()`: the material that sways the
 *   clumps (each call makes one; all share a program); `reedModels(random)`: `{ geo, far, mat }`, the clump near
 *   and coarse (about 1.7 m tall at most) and the material that sways them; `meshReedBeds(group, beds, models)`: a near and a
 *   far instanced mesh to each bed of `[x, y, z, size, turn, shade]` rows, added to `group`, and the cells
 *   `{ mesh, lo, full, cx, cz, r }` for a level of detail.
 */
export function createReeds({ uTime, uWind }) {
  const colour = new THREE.Color();

  // The material that sways the clumps in the wind. Every one made shares one program, so a world may make it alone to warm that
  // program's pipeline in the layouts it draws clumps in, before any bed is raised.
  function reedMaterial() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.uniforms.uWind = uWind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uWind;').replace(
        '#include <begin_vertex>',
        `/* glsl */
  #include <begin_vertex>
          vec3 root = instanceMatrix[3].xyz;
          vec2 down = uWind.xy / max(length(uWind.xy), 0.01);                                   // the way the one wind blows
          vec2 gust = down * (0.22 + 0.2 * uWind.z + 0.2 * sin(uTime * 1.74 + root.x * 0.18 + root.z * 0.15));
          float flutter = 0.038 * sin(uTime * 4.2 + root.z * 0.47 + position.x * 8.3);
          vec2 wind = gust + vec2(flutter, -flutter);
          vec2 localWind = vec2(dot(wind, instanceMatrix[0].xz), dot(wind, instanceMatrix[2].xz));
          transformed.xz += localWind * position.y * position.y * 0.35;`,
      );
    };
    mat.customProgramCacheKey = () => 'land-shore-reeds-wind';
    return mat;
  }

  // A clump of marsh stems, leaves and seed heads, with a coarse version that bends in the same wind.
  function reedModels(rng) {
    const clump = new GB(),
      coarse = new GB(),
      leaf = new THREE.BufferGeometry();
    leaf.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0, 0, 0.3, 0.24, 0.068, 0.32, 0.29, 0, 0, 0, 0, 0.32, 0.29, 0, 0.3, 0.24, -0.057, 0.3, 0.24, 0.068, 0.91, 0.2, 0, 0.32, 0.29,
          0, 0.3, 0.24, -0.057, 0.32, 0.29, 0, 0.91, 0.2, 0,
        ],
        3,
      ),
    );
    leaf.computeVertexNormals();
    const stem = new THREE.CylinderGeometry(0.01, 0.016, 1, 4, 1, true).translate(0, 0.5, 0);
    const seedHead = new THREE.IcosahedronGeometry(0.5, 0);
    const stemFar = new THREE.PlaneGeometry(0.033, 1).translate(0, 0.5, 0);
    const seedFar = new THREE.PlaneGeometry(0.88, 0.8);
    const foliage = [0x69733e, 0x7a844e, 0x777249, 0x58683c];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.399,
        rad = Math.sqrt(rng()) * 0.54,
        x = Math.sin(a) * rad,
        z = Math.cos(a) * rad;
      const h = 0.85 + rng() * 0.81,
        lean = 0.025 + rng() * 0.19,
        dx = Math.sin(a) * h * lean,
        dz = Math.cos(a) * h * lean;
      const stemTint = C(foliage[i % 4]);
      clump.add(stem, stemTint, TRS(x, 0, z, 1, h, 1, a, lean, 0));
      coarse.add(stemFar, stemTint, TRS(x, 0, z, 1, h, 1, a, lean, 0));
      for (let j = 0; j < 3; j++) {
        const t = 0.29 + j * 0.18,
          l = 0.38 + rng() * 0.33;
        const tint = C(foliage[(i + j + 1) % 4]);
        clump.add(leaf, tint, TRS(x + dx * t, h * t, z + dz * t, l, l, l, a + j * 2.23));
        if (j === 1) coarse.add(leaf, tint, TRS(x + dx * t, h * t, z + dz * t, l, l, l, a + j * 2.23));
      }
      if (i % 3 !== 1) {
        const tint = C(i % 2 ? 0x65503a : 0x796745);
        clump.add(seedHead, tint, TRS(x + dx, h * Math.cos(lean), z + dz, 0.052, 0.22, 0.055, a, lean, 0));
        coarse.add(seedFar, tint, TRS(x + dx, h * Math.cos(lean), z + dz, 0.052, 0.22, 0.055, a, lean, 0));
      }
    }
    const mat = reedMaterial();
    return { geo: clump.build(), far: coarse.build(), mat };
  }

  // Each bed shares the near clumps' transforms, tints and bounds with its far mesh.
  function meshReedBeds(group, beds, { geo, far, mat }) {
    const cells = [];
    for (const bed of beds) {
      const mesh = new THREE.InstancedMesh(geo, mat, bed.length);
      const lo = new THREE.InstancedMesh(far, mat, bed.length);
      for (let i = 0; i < bed.length; i++) {
        const [x, y, z, s, a, shade] = bed[i];
        mesh.setMatrixAt(i, TRS(x, y, z, s, s, s, a));
        mesh.setColorAt(i, colour.setRGB(shade, shade, shade * 0.95));
      }
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 1;
      if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) {
        mesh.computeBoundingBox();
        mesh.boundingBox.expandByScalar(1);
      }
      lo.instanceMatrix = mesh.instanceMatrix;
      lo.instanceColor = mesh.instanceColor;
      lo.boundingSphere = mesh.boundingSphere;
      if (mesh.boundingBox) lo.boundingBox = mesh.boundingBox;
      lo.visible = false;
      mesh.receiveShadow = lo.receiveShadow = true;
      mesh.matrixAutoUpdate = lo.matrixAutoUpdate = false;
      group.add(mesh, lo);
      const { center, radius } = mesh.boundingSphere;
      cells.push({ mesh, lo, full: bed.length, cx: center.x, cz: center.z, r: radius });
    }
    return cells;
  }
  return { meshReedBeds, reedMaterial, reedModels };
}
