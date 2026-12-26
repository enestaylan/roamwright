/**
 * A lid of cloud that closes over the stars, the moon and the sun, for a storm that comes up over one place while its scene is played.
 *
 * ```js
 * import { Color, Scene } from 'three';
 * import { createCloudLid } from 'roamwright/rendering/sky/cloud-lid.js';
 *
 * const lid = createCloudLid({ radius: 1900 });
 * new Scene().add(lid.mesh);
 * lid.close(0.8, new Color(0x5a616c));
 * ```
 *
 * @level part
 * @need a storm's cloud that closes over the whole sky and opens again
 * @module
 */
import { BackSide, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';

/**
 * Makes one, open.
 *
 * @param {{ radius?: number }} [options] Metres from its middle: short of the eye's far plane, and past everything of the place.
 * @returns {{ mesh: Mesh, close: (share: number, color: import('three').Color) => void }} `close` says how much of the sky it hides, 0 to 1, and its colour.
 */
export function createCloudLid({ radius = 1900 } = {}) {
  const material = new MeshBasicMaterial({ side: BackSide, transparent: true, opacity: 0, fog: false, depthWrite: false }),
    mesh = new Mesh(new SphereGeometry(radius, 24, 12), material);
  mesh.visible = false;
  return {
    mesh,
    close(share, color) {
      mesh.visible = share > 0.01;
      material.opacity = share;
      material.color.copy(color);
    },
  };
}
