/**
 * What stands about a pool, mirrored in it: the engine's flat mirror (`planar-reflection.js`) laid on the water of basins (`basin-water.js`). One sheet at a time, the one the
 * viewer is nearest to and has in view; the others, and all of them from afar, mirror the sky alone as they do without it.
 *
 * ```js
 * import * as THREE from 'three';
 * import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
 * import { createBasinMirror } from 'roamwright/rendering/water/basin-mirror.js';
 * import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';
 *
 * const [renderer, scene, camera] = [new THREE.WebGLRenderer(), new THREE.Scene(), new THREE.PerspectiveCamera()],
 *   basins = [basinArea({ points: roundOutline(0, 0, 5), y: 0 })],
 *   water = createBasinWater({ parent: scene, basins }),
 *   mirror = createBasinMirror({ renderer, scene, camera, basins, material: water.mesh.material });
 * let frame = 0;
 * mirror.draw(frame++); // before each frame, when the camera stands where the frame is seen from
 * ```
 *
 * @level world
 * @need a pool or a basin that mirrors the trees, houses and people about it
 * @cost what the pool can show is drawn a second time, at `scale` of the screen, while the viewer is within `reach` of it; else nothing
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createPlanarReflection } from '../mirrors/planar-reflection.js';

const CELL = 3, // metres a side of the squares the mirror asks whether the water shows in
  BENT = 0.05, // the most of the picture's breadth that waves bend a look-up by
  FADES = 0.7; // of the reach, from where on it gives way to the sky alone

// The squares a sheet lies in, by their middles.
function squaresOf(points) {
  const cells = [],
    [x0, x1] = [Math.min(...points.map(p => p[0])), Math.max(...points.map(p => p[0]))],
    [z0, z1] = [Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[1]))],
    lies = (x, z) => [-0.5, 0, 0.5].some(a => [-0.5, 0, 0.5].some(b => insidePolygon(points, x + a * CELL, z + b * CELL)));
  for (let x = x0 + CELL / 2; x < x1 + CELL / 2; x += CELL)
    for (let z = z0 + CELL / 2; z < z1 + CELL / 2; z += CELL) if (lies(x, z)) cells.push(x, z);
  return { x0, x1, z0, z1, cells };
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {THREE.PerspectiveCamera} o.camera The viewer's.
 * @param {{ water: { points: number[][], y: number } | null }[]} o.basins From `basinArea`: their sheets.
 * @param {THREE.Material} o.material What they are drawn with (`createBasinWaterMaterial`).
 * @param {number} [o.reach=60] Metres from its edge up to which a pool mirrors what is about it.
 * @param {number} [o.scale=0.5] The picture's size as a share of the screen's, each way. @param {number} [o.widest=1100] The most pixels it is wide.
 * @returns {{ draw: (frame: number) => void, size: () => void, dispose: () => void }} `size`, when the screen's size has changed.
 */
export function createBasinMirror({ renderer, scene, camera, basins, material, reach = 60, scale = 0.5, widest = 1100 }) {
  const uniforms = material.userData.uniforms,
    sheets = basins.flatMap(({ water }) => (water ? [{ y: water.y, ...squaresOf(water.points) }] : [])),
    cells = sheets.flatMap(each => [...each.cells]), // the pass asks for them once, for whichever sheet it is laid on
    size = new THREE.Vector2();
  const pass = createPlanarReflection({
    ...{ renderer, scene, camera, scale, cellSize: CELL },
    drawnSize() {
      renderer.getDrawingBufferSize(size);
      return size.multiplyScalar(Math.min(1, widest / (size.x * scale))).toArray();
    },
    waterCells: () => cells,
    hideMaterials: [material],
    bendAt: away => BENT / 0.1 / (1 + away * 0.05),
    smear: 0.02,
  });
  const offOf = ({ x0, x1, z0, z1, y }, at) =>
    at.y <= y ? Infinity : Math.hypot(Math.max(x0 - at.x, 0, at.x - x1), at.y - y, Math.max(z0 - at.z, 0, at.z - z1));
  return {
    draw(frame) {
      let [sheet, off] = [null, reach];
      for (const each of sheets) {
        const away = offOf(each, camera.position);
        if (away < off) [sheet, off] = [each, away];
      }
      if (!sheet) uniforms.uReflOn.value = 0;
      else pass.renderPlane(uniforms, sheet.y, sstep(reach, reach * FADES, off), false, frame);
    },
    size: pass.sizeMirror,
    dispose: () => pass.dispose(),
  };
}
