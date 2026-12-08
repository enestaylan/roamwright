// The town-fittings example's sanded quarter: a small walled quarter east along the shore that the desert has come into.
// Sand is laid into its ground map across every street's whole width, banked deeper against the walls (`sandStreets`), and
// drifts are heaped along the wall feet and at the doorsteps, one shared unit shape placed at each (`streetDrifts`,
// `sandDriftShape`). Town frame: x = SAND.x + u, z = SAND.z - v.
import * as THREE from 'three';
import { layTown, mulberry32, paintTown, sandDriftShape, sandStreets, streetDrifts, townLots } from 'roamwright';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { TAU } from 'roamwright/math/scalar.js';

/** Where the quarter's town frame stands in the example's world. */
export const SAND = { x: 330, z: -8 };

/**
 * Builds the sanded quarter: its houses and wall into the town kit `K`, and its ground map drawn on a sheet over the land.
 * @param {object} o - The example's kit, ground, seed, renderer, noise, scene group and bound builders.
 */
export function buildSandQuarter({ K, groundAt, seed, shapes, houseKit, noise, renderer, worldGroup }) {
  const sandPlan = layTown(
    {
      half: 46,
      depth: 92,
      inland: true,
      town: {
        margin: 5,
        kept: [],
        squares: [{ id: 'well', u: 14, v: 50, w: 16, d: 14 }],
        streets: [
          {
            id: 'high',
            w: 7,
            pts: [
              [0, 5],
              [0, 87],
            ],
          },
          {
            id: 'cross',
            w: 5,
            pts: [
              [-41, 34],
              [41, 34],
            ],
          },
        ],
        districts: [{ id: 'quarter', u0: -41, u1: 41, v0: 5, v1: 87, lanes: 6, alleys: 4, lane: 3.5 }],
      },
    },
    mulberry32(seed + 21),
  );
  const sandHouses = townLots(sandPlan, mulberry32(seed + 22)).filter(lot => !lot.open);
  const sandAtlas = paintTown(sandPlan, null, []).data;
  sandStreets(sandPlan, sandAtlas);
  const sandRandom = mulberry32(seed + 23);
  const sandY = (u, v) => groundAt(SAND.x + u, SAND.z - v);
  for (const lot of sandHouses) {
    const x = SAND.x + lot.u,
      z = SAND.z - lot.v,
      n = 1 + (sandRandom() < 0.45),
      y = Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => sandY(lot.u + (a * lot.w) / 2, lot.v + (b * lot.d) / 2))));
    houseKit.genHouse(K.kit, {
      x,
      y,
      z,
      w: lot.w,
      d: lot.d,
      h: n * 3,
      n,
      rot: Math.atan2(lot.du, -lot.dv),
      form: 'flat',
      style: 'adobe',
      col: C([0xdccfb4, 0xd1c1a0, 0xe4dac4][(sandRandom() * 3) | 0], 0.04, sandRandom),
      rc: C(0xb8a88a, 0.04, sandRandom),
      seed: (sandRandom() * 1e9) | 0,
      found: 0.4,
    });
  }
  const driftShape = sandDriftShape();
  for (const d of streetDrifts(sandPlan, sandHouses, sandRandom)) {
    K.stone.add(
      driftShape,
      C(0xd4bb8e, 0.05, sandRandom),
      TRS(SAND.x + d.u, sandY(d.u, d.v), SAND.z - d.v, d.length, d.height, d.reach, Math.atan2(d.nu, -d.nv)),
    );
  }
  // the quarter's low wall, on its margin, with a gate where the high street comes in
  for (const [u, v, w, d] of [
    [-25, 1.5, 42, 3],
    [25, 1.5, 42, 3],
    [0, 90.5, 92, 3],
    [-44.5, 46, 3, 92],
    [44.5, 46, 3, 92],
  ]) {
    K.stone.add(shapes.box, C(0xcdbd9b, 0.04, sandRandom), TRS(SAND.x + u, sandY(u, v) - 0.5, SAND.z - v, w, 3.6, d));
  }
  // The ground map drawn on a sheet over the land, four texels to the metre: paving, beaten earth, and the sand by its depth
  // (one minus paving and earth), rippled across the wind.
  const sheetTexels = 4,
    sw = sandPlan.nu * sheetTexels,
    sh = sandPlan.nv * sheetTexels,
    sheet = new Uint8Array(sw * sh * 4),
    pavingCol = [0xa8, 0x9c, 0x86],
    earthCol = [0x9a, 0x84, 0x66],
    sandColour = [0xd8, 0xbf, 0x93];
  function atlasAt(x, y, c) {
    const i = Math.min(sandPlan.nu - 1, Math.max(0, x - 0.5)),
      j = Math.min(sandPlan.nv - 1, Math.max(0, y - 0.5)),
      i0 = Math.floor(i),
      j0 = Math.floor(j),
      i1 = Math.min(sandPlan.nu - 1, i0 + 1),
      j1 = Math.min(sandPlan.nv - 1, j0 + 1),
      a = i - i0,
      b = j - j0,
      at = (p, q) => sandAtlas[(q * sandPlan.nu + p) * 4 + c] / 255;
    return (at(i0, j0) * (1 - a) + at(i1, j0) * a) * (1 - b) + (at(i0, j1) * (1 - a) + at(i1, j1) * a) * b;
  }
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const u = (x + 0.5) / sheetTexels,
        v = (y + 0.5) / sheetTexels,
        paved = atlasAt(u, v, 0),
        earth = atlasAt(u, v, 1),
        sand = Math.max(0, 1 - paved - earth),
        ripple = 0.92 + 0.08 * Math.sin(TAU * (u * 0.62 + v * 0.38 + 0.35 * Math.sin(v * 0.21)) * 0.8),
        grain = 0.94 + 0.12 * noise.vnoise(u * 0.6, v * 0.6, 5),
        k = (y * sw + x) * 4;
      for (let c = 0; c < 3; c++) {
        sheet[k + c] = Math.min(255, (paved * pavingCol[c] + earth * earthCol[c] + sand * sandColour[c] * ripple) * grain);
      }
      sheet[k + 3] = 255;
    }
  }
  const sheetTexture = new THREE.DataTexture(sheet, sw, sh);
  sheetTexture.colorSpace = THREE.SRGBColorSpace;
  sheetTexture.magFilter = THREE.LinearFilter;
  sheetTexture.minFilter = THREE.LinearMipmapLinearFilter;
  sheetTexture.generateMipmaps = true;
  sheetTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  sheetTexture.needsUpdate = true;
  const sheetGeo = new THREE.PlaneGeometry(sandPlan.nu, sandPlan.nv, sandPlan.nu / 2, sandPlan.nv / 2).rotateX(-Math.PI / 2);
  const sheetPos = sheetGeo.attributes.position;
  for (let i = 0; i < sheetPos.count; i++) {
    const u = sheetPos.getX(i),
      v = sandPlan.nv / 2 - sheetPos.getZ(i);
    sheetPos.setXYZ(i, SAND.x + u, sandY(u, v) + 0.04, SAND.z - v);
  }
  sheetGeo.computeVertexNormals();
  const sandSheet = new THREE.Mesh(
    sheetGeo,
    new THREE.MeshStandardMaterial({ map: sheetTexture, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  sandSheet.receiveShadow = true;
  worldGroup.add(sandSheet);
}
