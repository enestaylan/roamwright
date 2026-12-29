def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w").write(s)


ed("geometry/towns/stepped-street.js", ("        tone.push(share);", "        tone.push(share[i] ?? share);"))
ed(
    "geometry/towns/before-doors.js",
    (
        "/**\n * @param {object} options Metres.",
        """/**
 * Lanterns beside the doors of a street, for whoever comes home after dark: rows for `standOnGround` and for `createWorld`'s `lamps`.
 *
 * ```js
 * const lanterns = planDoorLanterns({ plots, share: 0.4, seed: 3 });
 * await createWorld({ lamps: { list: lanterns, posts: false, reach: 8 } }); // their light, and `standDoorLanterns` hangs them
 * ```
 *
 * @param {object} options Metres.
 * @param {{ x: number, z: number, wide: number, deep: number, turn: number }[]} options.plots The houses, each with its door in the middle of its front.
 * @param {number} [options.share=0.5] Of the houses, how many have one, 0 to 1.
 * @param {number} [options.up=2.02] How high over the ground its flame burns.
 * @param {number} [options.out=0.42] How far before the wall.
 * @param {number} [options.aside=0.98] How far it hangs beside the middle of the door.
 * @param {(x: number, z: number) => boolean} [options.but] Where none hangs.
 * @param {number} [options.seed=0]
 * @returns {{ x: number, z: number, up: number, yaw: number, out: number }[]} Where each flame is, and the way its wall looks.
 */
export function planDoorLanterns({ plots, share = 0.5, up = 2.02, out = 0.42, aside = 0.98, but = () => false, seed = 0 }) {
  const chance = mulberry32(seed * 67 + 9);
  return plots.flatMap(({ x, z, wide, deep, turn }) => {
    const [taken, side] = [chance(), chance() < 0.5 ? -1 : 1],
      across = side * Math.min(aside, wide / 2 - CORNER),
      far = deep / 2 + out,
      spot = [x + Math.sin(turn) * far + Math.cos(turn) * across, z + Math.cos(turn) * far - Math.sin(turn) * across];
    return taken < share && !but(...spot) ? [{ x: spot[0], z: spot[1], up, yaw: turn, out }] : [];
  });
}

/**
 * Hangs each lantern at its wall on an iron bracket: the engine's `wallLantern`, or another thing that hangs on a wall.
 *
 * @param {{ x: number, z: number, up: number, yaw: number, out: number }[]} rows As {@link planDoorLanterns} gives them.
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {string} [options.thing='wallLantern'] Which.
 * @param {object} [options.words] What it is told: its colours, its size.
 */
export function standDoorLanterns(rows, siteAt, { groundAt, thing = 'wallLantern', words = {} }) {
  for (const { x, z, up, yaw, out } of rows)
    standOnGround(siteAt(x, z), thing, {
      ...{ x: x - Math.sin(yaw) * out, y: groundAt(x, z) + up - FLAME_UP, z: z - Math.cos(yaw) * out, yaw, shade: false },
      ...{ bracket: { reach: out }, ...words },
    });
}

/**
 * @param {object} options Metres.""",
    ),
    (
        "  CORNER = 0.25; // metres kept free at a front's ends",
        "  CORNER = 0.25, // metres kept free at a front's ends\n  FLAME_UP = 0.2; // of a `wallLantern`, over its foot",
    ),
    ("import { roomOf } from", "import { standOnGround } from '../props/on-ground.js';\nimport { roomOf } from"),
)
ed(
    "rendering/world/world-lamps.js",
    (
        "  z: 'number', // north is -z\n});",
        "  z: 'number', // north is -z\n  'up?': 'number', // how high over the ground its flame is, metres; as high as the posts are unless told\n});",
    ),
    (
        " * lamps.update(1 / 60, 1 - sky.env.day); // each frame\n",
        " * lamps.update(1 / 60, 1 - sky.env.day); // each frame\n * // the light alone, for lanterns that hang on the houses (`planDoorLanterns`)\n * standWorldLamps({ parent: worldGroup, camera, renderer, groundAt, list: [{ x: 4, z: 2, up: 2 }], posts: false, reach: 8, light: 2.5 });\n",
    ),
    (
        " * @param {{ post: number, burner: number }} [options.iron]",
        " * @param {boolean} [options.posts=true] Whether a lamp on a post stands there; else its light alone, for a lantern or a torch of its own that hangs there.\n * @param {number} [options.halo=2.4] How broad the glow about such a light is, metres.\n * @param {{ post: number, burner: number }} [options.iron]",
    ),
    ("  reach = 15,\n  iron,\n", "  reach = 15,\n  posts = true,\n  halo = 2.4,\n  iron,\n"),
    (
        "    lamps = places.map(({ x, z }) => ({ x, y: groundAt(x, z) + HANGS, z })),",
        "    lamps = places.map(({ x, z, up = HANGS }) => ({ x, y: groundAt(x, z) + up, z })),",
    ),
    ("    drawn = createStreetLamps({", "    drawn = !posts ? flamesAlone() : createStreetLamps({"),
    (
        "  parent.add(drawn.posts, drawn.mantles, drawn.panes, drawn.points);\n",
        """  parent.add(...Object.values(drawn));

  function flamesAlone() {
    const points = createLightPoints({
      positions: new Float32Array(lamps.flatMap(({ x, y, z }) => [x, y, z])),
      seeds: Float32Array.from(lamps, (_, i) => (i * 0.618034) % 1),
      ...{ color: flame, intensity: night, time, pointScale, emitterDiameter: 0.1, haloDiameter: halo, variation: 0.12, distantGain: 3 },
    });
    points.renderOrder = 8;
    return { points };
  }
""",
    ),
    ("    outlines: lamps.map(", "    outlines: (posts ? lamps : []).map("),
    (
        "import { lampMapTexture } from '../light/lamp-maps.js';\n",
        "import { lampMapTexture } from '../light/lamp-maps.js';\nimport { createLightPoints } from '../light/light-points.js';\n",
    ),
)
