import * as THREE from 'three';
import { GeometryBuilder, buildArchBridge, buildIceFloes, buildShoreCliff, mulberry32, planIceFloes, riverWalls } from 'roamwright';

// The gorge of examples/land.js: a river run deep in a chasm through the eastern hills, its walls of dark bedded rock, ice floes
// on its black water, and the valley road carried over it on one great stone arch. Returns the walkable height the road's ribbon
// is laid over (the arch's deck where it spans the chasm, the ground elsewhere) and the arch's frame.
export function buildGorge({ worldGroup, waters, channel, road, groundExact, seed }) {
  const hw = channel.width / 2,
    level = (x, z) => waters.levelAt(channel, x, z);

  // the walls: a rock face on each, its foot a metre out from the water's edge, its top meeting the rim
  const face = new GeometryBuilder();
  riverWalls(channel, hw + 1).forEach((wall, side) =>
    buildShoreCliff(face, wall, {
      top: groundExact,
      water: level,
      look: {
        read: channel.gorge.walls + 1,
        lip: channel.gorge.walls,
        tide: 0.8,
        tones: [0x2f302f, 0x383836, 0x2b2c2b, 0x3c3b38, 0x333432],
        weed: 0x1f2522,
        seed: seed + side,
      },
    }),
  );
  face.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }), worldGroup);

  // floes on the stream, many small and a few large, none wider than the water
  const line = channel.line.slice(0, Math.round(channel.mouthT * (channel.line.length - 1)) + 1),
    floes = planIceFloes({
      count: 260,
      size: [0.8, 3.6],
      random: mulberry32(seed * 61),
      place: random => {
        const i = Math.floor(random() * (line.length - 1)),
          [ax, az] = line[i],
          [bx, bz] = line[i + 1],
          along = random(),
          len = Math.hypot(bx - ax, bz - az) || 1,
          across = (random() - 0.5) * (channel.width - 3);
        return [
          ax + (bx - ax) * along - ((bz - az) / len) * across,
          az + (bz - az) * along + ((bx - ax) / len) * across,
          hw - 1.2 - Math.abs(across),
        ];
      },
    }),
    ice = new GeometryBuilder();
  buildIceFloes(ice, floes, { level: (x, z) => level(x, z) + 0.06 });
  ice.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), worldGroup);

  // the arch, where the road meets the chasm: its span rim to rim, its deck at the higher rim
  let best = Infinity,
    at = 0;
  for (let i = 0; i < road.length; i++) {
    const [x, z] = road[i];
    for (const [lx, lz] of line) {
      const d = Math.hypot(x - lx, z - lz);
      if (d < best) [best, at] = [d, i];
    }
  }
  const [ax, az] = road[Math.max(0, at - 1)],
    [bx, bz] = road[Math.min(road.length - 1, at + 1)],
    l = Math.hypot(bx - ax, bz - az),
    dx = (bx - ax) / l,
    dz = (bz - az) / l,
    len = 2 * (hw + channel.gorge.walls) + 6,
    [x, z] = road[at],
    y = Math.max(groundExact(x - (dx * len) / 2, z - (dz * len) / 2), groundExact(x + (dx * len) / 2, z + (dz * len) / 2)) + 0.12,
    frame = { x, z, y, len, rot: Math.atan2(-dz, dx), dx, dz, px: -dz, pz: dx },
    halfWidth = 3.4;
  const stone = new GeometryBuilder();
  buildArchBridge(stone, frame, { ground: groundExact, random: mulberry32(seed * 89), archRadius: hw + channel.gorge.walls, halfWidth });
  stone.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), worldGroup);

  // the road's ribbon runs over the deck where the arch spans the chasm
  const roadGround = (px, pz) => {
    const u = (px - x) * dx + (pz - z) * dz,
      v = (px - x) * -dz + (pz - z) * dx;
    return Math.abs(u) <= len / 2 && Math.abs(v) <= halfWidth + 1 ? Math.max(y, groundExact(px, pz)) : groundExact(px, pz);
  };
  return { roadGround, frame };
}
