import * as THREE from 'three';
import { groundSkirtGeometry, groundSquareGeometry } from 'roamwright/geometry/ground-square.js';
import { lerp, sstep } from 'roamwright/math/scalar.js';

// Standalone ground square and horizon surround (geometry/ground-square.js) placed well clear of
// the main baked heightfield so the vertex-tinted square, sculpted amphitheatre ridge and outer
// skirt can be inspected from its own viewpoint.
export const SQUARE_CENTER = Object.freeze({ x: -1280, z: -980 });

/**
 * Adds a sculpted ground square and outer horizon skirt to `worldGroup`.
 * @param {{ worldGroup: THREE.Group, fbm: Function, vnoise: Function }} options
 */
export function buildGroundSquareShowcase({ worldGroup, fbm, vnoise }) {
  const { x: cx, z: cz } = SQUARE_CENTER;
  const heightAt = (x, z) => {
    const dx = x - cx,
      dz = z - cz,
      r = Math.hypot(dx, dz),
      rim = 14 * sstep(36, 98, r) * (1 - sstep(118, 175, r)),
      knoll = 6.5 * Math.exp(-((dx + 22) ** 2 + (dz + 14) ** 2) / 520),
      roll = 3.2 * (fbm(x * 0.012, z * 0.012, 4, 31) - 0.5);
    return 18 + rim + knoll + roll;
  };
  const tint = (x, z, h) => {
    const grass = sstep(21, 31, h),
      dry = sstep(0.35, 0.72, vnoise(x * 0.03, z * 0.03, 19));
    return [
      255 * lerp(0.34, 0.56, grass) * lerp(0.92, 1.08, dry),
      255 * lerp(0.38, 0.48, grass) * lerp(1.04, 0.92, dry),
      255 * lerp(0.24, 0.32, grass),
    ];
  };
  const square = groundSquareGeometry({ centerX: cx, centerZ: cz, size: 280, segments: 96, heightAt, tint });
  const surround = groundSkirtGeometry({
    centerX: cx,
    centerZ: cz,
    size: 280,
    segments: 96,
    heightAt,
    tint,
    square,
    reach: 640,
    landscape: { seed: 55, relief: 40, range: 65, valley: 55 },
  });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  const inner = new THREE.Mesh(square, mat);
  inner.receiveShadow = true;
  const outer = new THREE.Mesh(surround, mat);
  outer.receiveShadow = true;
  worldGroup.add(inner, outer);
}
