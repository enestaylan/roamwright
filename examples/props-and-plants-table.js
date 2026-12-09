import * as THREE from 'three';
import {
  GeometryBuilder,
  buildBlanketDecoy,
  buildBoneWhistle,
  buildClayBomb,
  buildClayBrick,
  buildConchShell,
  buildFestivalMask,
  buildFoldedCloth,
  buildGlassVial,
  buildGoblet,
  buildHandLantern,
  buildHideBundle,
  buildMunitionsCrate,
  buildOpenBook,
  buildTravelPack,
  buildWaterskin,
} from 'roamwright';
import { C } from 'roamwright/geometry/primitives.js';

/**
 * Adds a weathered timber table in the clearing displaying the hand-held scene props
 * (`geometry/scene-props.js`) with a munitions crate, travel pack and blanket roll beside it.
 * @param {{ worldGroup: THREE.Group, ground: (x: number, z: number) => number, shapes: object, x?: number, z?: number }} options
 * @returns {{ view: { eye: number[], target: number[] } }}
 */
export function buildHandPropTable({ worldGroup, ground, shapes, x = -5.5, z = 12.2 }) {
  const y0 = ground(x, z),
    topY = 0.82,
    group = new THREE.Group();
  group.position.set(x, y0, z);
  worldGroup.add(group);

  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.1,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    emissive: new THREE.Color(0xffa040),
    emissiveIntensity: 2.0,
  });

  // Timber trestle table.
  const table = new GeometryBuilder();
  table.box(0, topY - 0.05, 0, 2.2, 0.055, 0.95, C(0x6d5239));
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.36, 0.36]) table.box(sx, 0, sz, 0.08, topY - 0.05, 0.08, C(0x553f2b));
    table.box(sx, 0.18, 0, 0.06, 0.06, 0.72, C(0x553f2b));
  }
  table.box(0, 0.18, 0, 1.84, 0.06, 0.07, C(0x553f2b));
  table.mesh(matte, group, true);

  const put = (fn, px, py, pz, ry = 0, rx = 0, rz = 0, mat = matte) => {
    const gb = new GeometryBuilder();
    fn(gb);
    const mesh = gb.mesh(mat, group, true);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
  };

  // Props arranged across the tabletop.
  put(gb => buildOpenBook(gb, { shapes }), -0.58, topY + 0.03, -0.14, 0.2);
  put(gb => buildGoblet(gb, { shapes }), -0.32, topY + 0.08, 0.16, 0, 0, 0, metalMat);
  put(gb => buildWaterskin(gb, { shapes }), -0.02, topY + 0.05, -0.16, 0.4, Math.PI / 2);
  put(gb => buildFestivalMask(gb, { style: 'peacock', shapes }), 0.22, topY + 0.03, 0.18, -0.35, -Math.PI / 2);
  put(gb => buildFestivalMask(gb, { style: 'tiger', shapes }), 0.56, topY + 0.03, 0.16, 0.25, -Math.PI / 2);
  put(gb => buildConchShell(gb, { shapes }), 0.85, topY + 0.07, 0.08, 0.7);
  put(gb => buildClayBrick(gb, { shapes }), -0.26, topY + 0.065, -0.24, 0.12);
  put(gb => buildClayBomb(gb, { shapes }), 0.24, topY + 0.08, -0.16, 0.4);
  put(gb => buildHideBundle(gb, { shapes }), 0.62, topY + 0.06, -0.22, 1.3);
  put(gb => buildFoldedCloth(gb, { robe: true, shapes }), -0.84, topY + 0.04, 0.1, 0.18, Math.PI / 2);
  put(gb => buildBoneWhistle(gb, { shapes }), -0.12, topY + 0.02, 0.26, 0.6, Math.PI / 2);

  // Faceted glass phial.
  const vialGlass = new GeometryBuilder(),
    vialFit = new GeometryBuilder();
  buildGlassVial(vialGlass, vialFit, { shapes });
  const vialGroup = new THREE.Group();
  vialGroup.position.set(-0.5, topY + 0.06, 0.22);
  vialFit.mesh(metalMat, vialGroup, true);
  vialGlass.mesh(glassMat, vialGroup, true);
  group.add(vialGroup);

  // Brass hand lantern standing on the right end of the table.
  const lanFrame = new GeometryBuilder(),
    lanGlow = new GeometryBuilder();
  buildHandLantern(lanFrame, lanGlow, { shapes });
  const lanGroup = new THREE.Group();
  lanGroup.position.set(0.86, topY + 0.215, -0.22);
  lanFrame.mesh(metalMat, lanGroup, true);
  lanGlow.mesh(glowMat, lanGroup, true);
  group.add(lanGroup);

  // Ground-resting companions beside the table: munitions crate, leather travel pack and blanket roll.
  put(gb => buildMunitionsCrate(gb), -1.45, 0.29, 0.05, 0.3);
  put(gb => buildTravelPack(gb), 1.42, 0, 0.12, -0.4);
  put(gb => buildBlanketDecoy(gb, { shapes }), 0.1, 0, -0.88, Math.PI / 2);

  return { view: { eye: [x + 0.4, y0 + 2.05, z + 2.65], target: [x, y0 + 0.78, z - 0.05] } };
}
