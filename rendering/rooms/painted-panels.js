/**
 * Paintings laid on the walls of a room or a court, as one mesh: frescoes, painted tiles, hangings drawn flat. Each is a flat panel, or one that
 * follows a round wall, and shows the whole of one picture or a part of a sheet of several.
 * @module
 * @level matter
 * @need a painting on a wall, flat or bent to a round one
 */

import * as THREE from 'three';

/**
 * @typedef {object} PaintedPanel
 * @property {number[]} at The middle of its foot, `[x, y, z]`, metres.
 * @property {number} yaw Which way its face looks, radians from +z towards +x.
 * @property {number} wide Metres, along the wall.
 * @property {number} high Metres.
 * @property {boolean} [turned] Whether it is seen the other way about, so that two neighbours of one picture are not alike.
 * @property {number[]} [shows=[0, 0, 1, 1]] The part of the sheet it shows: `[left, foot, right, top]`, in shares.
 * @property {number} [round] The radius, metres, of the round wall it is bent to, seen from within; flat if not said.
 */

/**
 * Lays paintings on walls.
 *
 * @example
 * const frescoes = paintedPanels([{ at: [0, 1, -3.96], yaw: 0, wide: 3, high: 2 }], { map: texture });
 * scene.add(frescoes);
 *
 * @param {PaintedPanel[]} panels
 * @param {object} options
 * @param {THREE.Texture} options.map The picture, or the sheet of them.
 * @param {number} [options.roughness=0.94] Plaster; glazed tiles are some 0.35.
 * @param {number} [options.cutout=0] From 0 to 1: what of the picture is clearer than this has fallen from the wall.
 * @param {number} [options.bend=1.2] The longest flat piece of a bent one, metres.
 * @returns {THREE.Mesh} One mesh, that takes shadows and casts none.
 */
export function paintedPanels(panels, { map, roughness = 0.94, cutout = 0, bend = 1.2 }) {
  const position = [],
    normal = [],
    uv = [];
  for (const { at, yaw, wide, high, turned = false, shows = [0, 0, 1, 1], round = 0 } of panels) {
    const [x, y, z] = at,
      [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
      pieces = round ? Math.max(1, Math.ceil(wide / bend)) : 1,
      // a share of its width: how far along the wall that is, how far out of the chord's plane, and which way the wall looks there
      edge = share => {
        const along = (share - 0.5) * wide,
          angle = round ? along / round : 0,
          side = round ? round * Math.sin(angle) : along,
          out = round ? round * (1 - Math.cos(angle)) : 0,
          looks = yaw - angle;
        return {
          x: x + side * cos + out * sin,
          z: z - side * sin + out * cos,
          normal: [Math.sin(looks), 0, Math.cos(looks)],
          u: shows[0] + (shows[2] - shows[0]) * (turned ? 1 - share : share),
        };
      };
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [edge(i / pieces), edge((i + 1) / pieces)];
      for (const [side, up] of [
        [a, 0],
        [b, 0],
        [b, 1],
        [a, 0],
        [b, 1],
        [a, 1],
      ]) {
        // prettier-ignore
        position.push(side.x, y + up * high, side.z);
        normal.push(...side.normal);
        uv.push(side.u, up ? shows[3] : shows[1]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness, metalness: 0, alphaTest: cutout }));
  mesh.receiveShadow = true;
  return mesh;
}
