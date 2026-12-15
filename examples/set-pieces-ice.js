import * as THREE from 'three';
import {
  GeometryBuilder,
  addStillPool,
  buildFreezingSheet,
  buildFrozenHerd,
  buildIceCrevasse,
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
    inCrev = (1 - sstep(34, 48, Math.abs(cx))) * (1 - sstep(7, 15, Math.abs(cz)));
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

  // Entombed stampeding herd of antlered deer, wolves and horses along the far crevasse wall,
  // with foreground beasts breaking out of the banded ice wall so antlers, heads and forelegs read crisply
  const herdGb = new GeometryBuilder();
  buildFrozenHerd(herdGb, {
    wallSampleAt: crevasse.wallSampleAt,
    s0: 14,
    s1: 58,
    side: 1,
    count: 18,
    kinds: ['deer', 'deer', 'deer', 'wolf', 'horse'],
    yRange: [0.34, 0.82],
    protrudeShare: 0.78,
    fleshHex: 0x262a30,
    depthsHex: 0x2d5870,
    random: mulberry32(seed + 79),
    shapes,
  });

  const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.08 });
  const herdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.06 });
  crevInto.solid.mesh(iceMaterials.opaque, group).receiveShadow = false;
  crevInto.snow.mesh(iceMaterials.opaque, group);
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
        eye: [CREVASSE.x - 16, crevSurfaceY + 5.8, CREVASSE.z - 12],
        target: [CREVASSE.x + 12, crevSurfaceY - 4.2, CREVASSE.z + 6],
      },
      freeze: {
        eye: [FREEZE_TARN.x - 18, tarnY + 10.5, FREEZE_TARN.z + 23],
        target: [FREEZE_TARN.x, tarnY + 0.3, FREEZE_TARN.z - 2],
      },
    },
  };
}
