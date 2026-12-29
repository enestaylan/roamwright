def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w").write(s)


# doors and frames
ed(
    "geometry/props/prop-door.js",
    (
        " * @returns {{strappedDoor: Function}} `strappedDoor(builder, R, x, z, width, height)`: the leaf into one builder, its hinge at\n * (x, z) of the builder's frame (the west jamb), metres.",
        " * @returns {{strappedDoor: Function}} `strappedDoor(builder, R, x, z, width, height, colour)`: the leaf into one builder, its hinge at\n * (x, z) of the builder's frame (the west jamb), metres; `colour` of its planks, sRGB hex, dark oak unless told.",
    ),
    (
        "  function strappedDoor(b, rng, x, z, w, h) {\n    const oak = C(0x2e241c, 0.06, rng),",
        "  function strappedDoor(b, rng, x, z, w, h, colour = OAK) {\n    const oak = C(colour, 0.06, rng),",
    ),
    ("/**\n * The door props, bound", "const OAK = 0x2e241c;\n\n/**\n * The door props, bound"),
)
ed(
    "geometry/towns/front-parts.js",
    (
        "    stone: [null],\n    stuff: ['wall'],\n    solid: [false], // whether it stops",
        "    stone: [null],\n    wood: [null], // the colour of its planks; null, dark oak\n    stuff: ['wall'],\n    solid: [false], // whether it stops",
    ),
    (
        "strappedDoor(into.wood, chance, i * leaf - wide / 2 + 0.005, out, leaf - 0.01, high);",
        "strappedDoor(into.wood, chance, i * leaf - wide / 2 + 0.005, out, leaf - 0.01, high, own.wood ?? undefined);",
    ),
)
ed(
    "geometry/towns/overhung-parts.js",
    (
        "    doorAside: [0, -50, 50, 'm'],\n    wall: [null],\n    trim: [null],\n    iron: [0x26231f],",
        "    doorAside: [0, -50, 50, 'm'],\n    leaf: [null], // the colour of its door; null, dark oak\n    wall: [null],\n    trim: [null],\n    wood: [null], // of its windows' frames; null, the kit's\n    iron: [0x26231f],",
    ),
    (
        "lit: own.lit, bare: own.bare, sill: trim, lintel: trim ?? LINTEL }); // prettier-ignore\n      if (own.bars)",
        "lit: own.lit, bare: own.bare, frame: own.wood, sill: trim, lintel: trim ?? LINTEL }); // prettier-ignore\n      if (own.bars)",
    ),
    (
        "stuff: 'stone', stone: trim ?? JAMB }); // prettier-ignore",
        "stuff: 'stone', stone: trim ?? JAMB, wood: own.leaf }); // prettier-ignore",
    ),
)
# rubble in pale lime
ed(
    "math/textures/building-textures.js",
    (" * @returns {Record<'stone' | 'rubble' | 'brick'", " * @returns {Record<'stone' | 'rubble' | 'limed rubble' | 'brick'"),
    (
        "    brick: { size: 256, make: () => surfaces.brick(",
        "    'limed rubble': { size: 512, make: () => surfaces.rubble({ mortar: 176, joint: 0.0095, rim: 0.012 }), cost: 4 }, // laid in fresh white lime, full to the stones' faces\n    brick: { size: 256, make: () => surfaces.brick(",
    ),
)
ed(
    "rendering/towns/building-stuffs.js",
    (
        "`{ rubble: { scale: 0.22 } }` for larger stones.",
        "`{ rubble: { scale: 0.22 } }` for larger stones,\n *   `{ rubble: { tex: 'limed rubble' } }` for walls whose joints are full of pale lime (the tiles: `buildingTextureFills`).",
    ),
)
# steps: the shade at the foot of each, the edge stones over the paving
ed(
    "rendering/land/stepped-streets.js",
    (
        "    dressed = createPavedGroundMaterial({ cobble: 0 });",
        "    dressed = Object.assign(createPavedGroundMaterial({ cobble: 0 }), OVER_PAVING);",
    ),
    (
        "const CELL = 4; // metres, about as deep as a tread\n",
        "const CELL = 4, // metres, about as deep as a tread\n  OVER_PAVING = { transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }; // nearer than what `createStreetSurfaces` lays\n",
    ),
)
ed(
    "geometry/towns/stepped-street.js",
    (
        "  over: 0.025, // how far a tread's back lies over the ground\n",
        "  over: 0.025, // how far a tread's back lies over the ground\n  shade: Object.freeze({ deep: 0.26, dark: 0.5 }), // at the foot of the next step up, where little sky is seen: how far out, and what is left of the light\n",
    ),
    ("    const { long, deep", "    const { long, deep")
    if False
    else (
        "    treads.quad([top(a, -half), top(a, half), top(b, half), top(b, -half)]);\n",
        """    // where the next step rises from it, the paving darkens towards its foot
    const rises = [decks[i - 1], decks[i + 1]].map(next => !!next && next.y > deck.y),
      run = deck.hx * 2,
      reach = Math.min(told.shade.deep, run / 3) / run,
      cuts = [0, ...(rises[0] ? [reach] : []), ...(rises[1] ? [1 - reach] : []), 1],
      lightAt = share => ((rises[0] && share === 0) || (rises[1] && share === 1) ? told.shade.dark : 1),
      across = (share, off) => top(a, off).map((value, k) => value + (top(b, off)[k] - value) * share);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [from, to] = [cuts[k], cuts[k + 1]],
        [near, far] = [lightAt(from), lightAt(to)];
      treads.quad([across(from, -half), across(from, half), across(to, half), across(to, -half)], [near, near, far, far]);
    }
""",
    ),
    (
        " * @param {number} [way.over] How far the back of a tread lies over the ground.",
        " * @param {number} [way.over] How far the back of a tread lies over the ground. @param {{ deep: number, dark: number }} [way.shade] The shade at a step's foot.",
    ),
    (
        "  const told = { ...STEPPED_STREET, ...own },",
        "  const told = { ...STEPPED_STREET, ...own, shade: { ...STEPPED_STREET.shade, ...own.shade } },",
    ),
)
s = open("geometry/towns/stepped-street.js").read()
i = s.index("    quad(")
print(s[i : i + 300])
