/**
 * Tells a camera whether something somebody carries or sits at hides what it looks at.
 *
 * ```js
 * const hides = createPropSightline({ jug: { obj: new THREE.Object3D(), s: 1 } }, { jug: 0.2 });
 * ```
 *
 * @level world
 * @need whether a pole or a jug somebody holds hides the face in the picture
 * @module
 */

/**
 * Whether a prop stands between a lens and what it looks at.
 * @param {Record<string, { obj: object, s: number, hand?: object | null }>} props Registered prop records by name.
 * @param {Record<string, number>} solidRadii Radii in metres of the props that block the sight, by name.
 * @returns {(eye: { x: number, y: number, z: number }, at: { x: number, y: number, z: number }) => boolean} True when one of them, shown and
 * in nobody's hand, blocks the line from `eye` to `at`.
 */
export function createPropSightline(props, solidRadii) {
  return function inTheWay(eye, at) {
    const dx = at.x - eye.x,
      dz = at.z - eye.z,
      reach = Math.hypot(dx, dz);
    if (reach < 0.5) return false;
    const ux = dx / reach,
      uz = dz / reach;
    for (const name in solidRadii) {
      const entry = props[name];
      if (!entry?.obj.visible || entry.hand) continue;
      const radius = solidRadii[name] * entry.s,
        ox = entry.obj.position.x - eye.x,
        oz = entry.obj.position.z - eye.z,
        along = ox * ux + oz * uz,
        aside = Math.abs(ox * uz - oz * ux);
      if (
        along > -radius * 0.4 &&
        along < reach - 0.5 &&
        aside < radius &&
        eye.y + (at.y - eye.y) * Math.max(0, along / reach) < entry.obj.position.y + 4 * entry.s
      )
        return true;
    }
    return false;
  };
}
