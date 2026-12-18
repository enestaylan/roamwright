import * as THREE from 'three';
import {
  GeometryBuilder,
  addStillPool,
  buildFreezingSheet,
  buildFrozenHerd,
  buildIceCrevasse,
  buildPressureRidgeBlocks,
  freezeShareAt,
  mulberry32,
  planFreezingWater,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';

export const CREVASSE = { x: -168, z: -102 };
export const FREEZE_TARN = { x: -168, z: -48 };

/**
 * Recesses the showcase floor beneath the glacial crevasse and freezing tarn basin so terrain never
 * cuts across the crevasse depths or water sheet.
 */
export function iceZoneUnderlay(x, z, baseY) {
  let y = baseY;
  // Crevasse trench centred at CREVASSE along X
  const cx = x - CREVASSE.x,
    cz = z - CREVASSE.z,
    inCrev = (1 - sstep(34, 48, Math.abs(cx))) * (1 - sstep(11, 18, Math.abs(cz)));
  if (inCrev > 1e-4) y -= inCrev * 18;
  // Shallow recessed tarn basin at FREEZE_TARN
  const td = Math.hypot((x - FREEZE_TARN.x) / 18, (z - FREEZE_TARN.z) / 14),
    inTarn = 1 - sstep(0.72, 1.18, td);
  if (inTarn > 1e-4) y -= inTarn * 2.2;
  return y;
}

/**
 * Builds the glacial ice crevasse with banded walls, arched snow bridges, basal pillars and an
 * entombed stampeding herd of quadrupeds, plus a timed freezing still-water tarn beside the glacier.
 */
export function buildIceSetPieces({ worldGroup, groundAt, iceMaterials, poolMat, noise, shapes, seed }) {
  const group = new THREE.Group();
  worldGroup.add(group);

  // ── 1. Glacial crevasse cut through an ice sheet with snow bridges & entombed quadruped herd ──
  const crevSurfaceY = groundAt(CREVASSE.x, CREVASSE.z) + 1.4;
  const crevInto = {
    solid: new GeometryBuilder(),
    snow: new GeometryBuilder(),
    floor: new GeometryBuilder(),
    pillars: new GeometryBuilder(),
    pane: new GeometryBuilder(),
  };
  const crevasse = buildIceCrevasse(crevInto, {
    pts: [
      [CREVASSE.x - 36, CREVASSE.z - 5],
      [CREVASSE.x - 12, CREVASSE.z + 3],
      [CREVASSE.x + 14, CREVASSE.z - 4],
      [CREVASSE.x + 36, CREVASSE.z + 4],
    ],
    width: 13.5,
    depth: 15.5,
    sheetReach: 24,
    bands: 8,
    bridges: [
      { s: 25, width: 3.5, arch: 1.35 },
      { s: 52, width: 3.1, arch: 1.15 },
    ],
    pillars: true,
    pillarCount: 12,
    groundAt: () => crevSurfaceY,
    noise: noise.vnoise,
    seed: seed + 71,
    shapes,
  });

  // Entombed stampeding herd of antlered deer and wolves along the far crevasse wall,
  // with foreground beasts breaking out of the banded ice wall so antlers, heads and forelegs read crisply
  const herdGb = new GeometryBuilder();
  const random = mulberry32(seed + 79);
  for (const [s0, yRange] of [
    [13, [0.22, 0.32]],
    [11, [0.46, 0.55]],
    [14, [0.68, 0.79]],
  ]) {
    buildFrozenHerd(herdGb, {
      wallSampleAt: crevasse.wallSampleAt,
      s0,
      s1: 59,
      count: 7,
      kinds: ['deer', 'deer', 'wolf', 'deer', 'deer', 'deer', 'deer'],
      yRange,
      protrudeShare: 0.65,
      random,
      shapes,
    });
  }

  const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.08 });
  const herdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.06 });
  // Pressure ridges on the sheet about the crevasse: faults of their own courses along and across it, each a broken wall of
  // upthrust slabs that scatters towards its end, kept off the tarn's water and the trench.
  const ridgeGb = new GeometryBuilder();
  buildPressureRidgeBlocks(
    [
      { from: [CREVASSE.x - 30, CREVASSE.z - 15], to: [CREVASSE.x + 32, CREVASSE.z - 27], bend: 0.1 },
      { from: [CREVASSE.x - 12, CREVASSE.z - 29], to: [CREVASSE.x + 36, CREVASSE.z - 13], bend: 0.12 },
      { from: [CREVASSE.x - 28, CREVASSE.z + 20], to: [CREVASSE.x + 20, CREVASSE.z + 12], bend: 0.1 },
    ],
    ridgeGb,
    { x: 0, z: 0 },
    groundAt,
    random,
    {
      size: [1.2, 4.2],
      width: 6,
      perMetre: 3,
      wallShare: 0.6,
      holdAt: (x, z) =>
        Math.hypot((x - FREEZE_TARN.x) / 17, (z - FREEZE_TARN.z) / 13.5) < 1.2 ||
        Math.abs(z - CREVASSE.z) > 24 ||
        Math.abs(z - CREVASSE.z) < 11 ||
        Math.abs(x - CREVASSE.x) > 44
          ? 0
          : 1,
    },
  );
  crevInto.solid.mesh(iceMaterials.opaque, group).receiveShadow = false;
  ridgeGb.mesh(iceMaterials.opaque, group).receiveShadow = false;
  crevInto.snow.mesh(iceMaterials.opaque, group);
  crevInto.pane.mesh(iceMaterials.clear, group, false);
  crevInto.pillars.mesh(iceMaterials.clear, group, false);
  crevInto.floor.mesh(floorMat, group);
  herdGb.mesh(herdMat, group);

  // Cool blue-green cavern bounce lighting inside the crevasse depths so the herd and bands read clearly
  const crevLight = new THREE.PointLight(0x88d4e8, 34, 42, 1.3);
  crevLight.position.set(CREVASSE.x + 4, crevSurfaceY - 7.5, CREVASSE.z - 2);
  group.add(crevLight);

  // ── 2. Timed freezing still-water tarn (pre-built freeze stages toggled with zero per-frame allocation) ──
  const tarnY = groundAt(FREEZE_TARN.x, FREEZE_TARN.z) - 0.35;
  addStillPool(group, {
    origin: FREEZE_TARN,
    y: tarnY,
    radius: 17.5,
    segments: 36,
    material: poolMat,
    renderOrder: 5,
  });

  const freezePlan = planFreezingWater({
    center: [FREEZE_TARN.x, FREEZE_TARN.z],
    radius: 17,
    radiusZ: 13.5,
    sectors: 28,
    floeCount: 30,
    seed: seed + 83,
  });
  const floeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.04 });
  const stageShares = [0.18, 0.36, 0.52, 0.78, 1.0];
  const freezeStages = stageShares.map((share, idx) => {
    const gb = new GeometryBuilder();
    buildFreezingSheet(gb, freezePlan, share, { level: tarnY });
    const mesh = gb.mesh(floeMat, group);
    // Open on stage 2 (share = 0.52) so frame 1 shows jagged shore-fast rim ice, active floes and open dark water together
    mesh.visible = idx === 2;
    return mesh;
  });

  let activeStage = 2;
  return {
    floorAt: (x, z) => {
      if (Math.hypot(x - CREVASSE.x, z - CREVASSE.z) < 42) return crevSurfaceY - 15.5;
      return groundAt(x, z);
    },
    update(t) {
      // Smooth cyclic timed freeze starting at 68% so screenshots always read mid-freeze while live play freezes and thaws
      const cycle = (t + 11.5) % 24;
      const elapsed = cycle < 18 ? cycle : 18 - (cycle - 18) * 3;
      const share = freezeShareAt(elapsed, { start: 0, duration: 18 });
      let next = 0;
      for (let i = 0; i < stageShares.length; i++) if (share >= stageShares[i] - 0.14) next = i;
      if (next !== activeStage) {
        freezeStages[activeStage].visible = false;
        freezeStages[next].visible = true;
        activeStage = next;
      }
    },
    views: {
      crevasse: {
        eye: [CREVASSE.x - 6, crevSurfaceY - 4.8, CREVASSE.z - 4.7],
        target: [CREVASSE.x + 1, crevSurfaceY - 7.1, CREVASSE.z + 6],
      },
      ridges: {
        eye: [CREVASSE.x - 62, crevSurfaceY + 26, CREVASSE.z + 52],
        target: [CREVASSE.x + 6, crevSurfaceY - 2, CREVASSE.z - 12],
      },
      freeze: {
        eye: [FREEZE_TARN.x - 18, tarnY + 10.5, FREEZE_TARN.z + 23],
        target: [FREEZE_TARN.x, tarnY + 0.3, FREEZE_TARN.z - 2],
      },
    },
  };
}
