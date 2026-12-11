// A round timber dwelling with a dry-laid footing and a thick roof of sod.
// The entry breaks the stone and timber courses and faces local +z.
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { C, stick, TRS } from './primitives.js';
import { sampleSurface } from './sampled-surface.js';

/** Build the roundhouse form's turf cap, or its surviving footing. The spec gives
 * radius r, eaves height h and roof rise in metres, linear wall and roof colours,
 * optional footing colour, doorway width and foundation depth. A footing alone
 * leaves charred posts and gaps in the boulders. Coordinates are house-local. */
export function turfRoundhouse(kit, { R }, s, U) {
  const radius = s.r ?? Math.min(s.w, s.d) * 0.46,
    fallen = s.cap === 'footing',
    door = s.doorWidth ?? radius * 0.39,
    gap = Math.asin(Math.min(0.7, door / (2 * radius))),
    span = TAU - 2 * gap,
    segments = Math.ceil((radius * span) / 1.45),
    phase = R() * TAU,
    foot = s.footColour ?? C(0x8d867a),
    depth = s.found ?? 0.65;
  for (let i = 0; i < segments; i++) {
    const a = gap + ((i + 0.5) * span) / segments,
      x = radius * Math.sin(a),
      z = radius * Math.cos(a);
    if (fallen && R() < 0.2) continue;
    kit.rubble.add(
      U.rock,
      dim(foot, 0.77 + R() * 0.34),
      TRS(x, 0.27 - depth * 0.32, z, 1.95 + R() * 0.45, 1.35 + depth, 1.15 + R() * 0.38, a),
    );
    if (fallen && i % 4 === 0) kit.wood.add(U.taper, C(0x372c25), TRS(x, 0.18, z, 0.43, 0.6 + R() * 1.1, 0.46, a, R() * 0.19));
  }
  if (fallen) return;
  const panels = 12,
    point = (a, y) => [radius * Math.sin(a), y, radius * Math.cos(a)];
  for (let i = 0; i < panels; i++) {
    const a = gap + (i * span) / panels,
      b = a + span / panels;
    for (let row = 0, count = Math.ceil((s.h - 0.42) / 0.39); row < count; row++) {
      const y = 0.43 + (row * (s.h - 0.42)) / count;
      stick(kit.wood, point(a - 0.024, y), point(b + 0.024, y), 0.5, dim(s.col, 0.79 + R() * 0.34), U.cyl);
    }
  }
  const z = Math.sqrt(radius * radius - door * door * 0.25);
  kit.wood.box(0, -0.18, z - 0.17, door, s.h, 0.17, dim(s.col, 0.28));
  for (let i = 0; i < 5; i++)
    kit.wood.box(((i - 2) * door) / 5, -0.15, z - 0.04, door / 5 - 0.025, s.h - 0.2, 0.14, dim(s.col, 0.7 + R() * 0.19));
  for (const side of [-1, 1]) kit.wood.add(U.cyl, dim(s.col, 0.86), TRS((side * door) / 2, -0.28, z, 0.38, s.h + 0.42, 0.38));
  stick(kit.wood, [-door * 0.65, s.h - 0.1, z], [door * 0.65, s.h - 0.08, z + 0.04], 0.46, s.col);
  const roofRadius = radius + 0.63;
  // The eaves hang below the first turf course. The crown opens onto the smoke hole.
  const ribs = [1, 1.015, 0.91, 0.68, 0.41, 0.19, 0.093],
    levels = [-0.16, 0.04, 0.28, 0.59, 0.87, 0.99, 0.97];
  sampleSurface(
    kit.roof,
    28,
    levels.length - 1,
    (u, v) => {
      const a = u * TAU,
        ring = Math.round(v * (levels.length - 1)),
        t = levels[ring],
        wave = Math.sin(3 * a + phase) * 0.027 + Math.sin(7 * a - phase) * 0.017 + Math.cos(11 * a) * 0.008,
        r = roofRadius * ribs[ring] * (1 + wave);
      return [Math.sin(a) * r + v * 0.28, s.h + s.rise * t + wave * r * 0.66, Math.cos(a) * r - v * 0.17];
    },
    (u, v) => dim(s.rc, v < 0.16 ? 0.52 : 0.94 + 0.16 * Math.sin(u * TAU * 5 + phase + v * 5) + 0.1 * Math.cos(u * TAU * 9 - v * 8)),
    { blend: true, flip: true },
  );
}
