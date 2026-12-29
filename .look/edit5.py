def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w").write(s)


X = "examples/istanbul-1580/"
ed(
    "rendering/light/lamp-light.js",
    (
        "  const amongShops = !!uGlowColours && !uLampRise,",
        "  if (/\\buLampMap\\b/.test(shader.fragmentShader)) return; // it reads the lamps of a town already (city-material.js), or is told twice\n  const amongShops = !!uGlowColours && !uLampRise,",
    ),
    (
        " * Lets a lit material's shader take the lamps' light by night.\n",
        " * Lets a lit material's shader take the lamps' light by night. One that takes such light already is left as it is.\n",
    ),
)
s = open("geometry/towns/landing-plan.js").read()
import re

i = s.index(" * @param {object} options\n", s.index("Who is about them"))
print(s[i : i + 700])
ed(
    "geometry/towns/landing-plan.js",
    (
        "      look = porter && { look: porter };\n",
        "      looks = [porter ?? []].flat(),\n      lookOf = nth => looks.length && { look: looks[nth % looks.length] };\n",
    ),
    ("...look, walk: [gate] }", "...lookOf(i * 2), walk: [gate] }"),
    ("...look, walk: [back] }", "...lookOf(i * 2 + 1), walk: [back] }"),
)
ed(
    "geometry/towns/cargo-lot.js",
    (
        "crates: { thing: 'crate', each: [0.72, 0.62], high: 0.45, turned: 0.12, layers: 4 }",
        "crates: { thing: 'crate', each: [0.72, 0.62], high: 0.45, turned: 0.12, layers: 4, words: { wood: 0x8a7054 } }",
    ),
)
ed(
    "rendering/towns/building-stuffs.js",
    ("  dust = 'vec3(0.5, 0.47, 0.42)',\n", "  dust = 'vec3(0.5, 0.47, 0.42)',\n  lamplight = 0xffffff,\n"),
    ("new THREE.Color(0xffffff) }", "new THREE.Color(lamplight) }"),
    (
        " * @param {object | null} [options.wind=null] The world's wind",
        " * @param {number} [options.lamplight=0xffffff] What colours the light of all windows, sRGB hex: white leaves it, amber for a town that burns oil and tallow.\n * @param {object | null} [options.wind=null] The world's wind",
    ),
)
ed("rendering/world/world-parts.js", ("'looks', 'dust', 'surface')", "'looks', 'dust', 'lamplight', 'surface')"))
ed(
    "math/textures/building-textures.js",
    (
        "surfaces.rubble({ mortar: 176, joint: 0.0095, rim: 0.012 })",
        "surfaces.rubble({ big: 7, small: 13, mortar: 158, joint: 0.0065, rim: 0.012 })",
    ),
)
ed(X + "world.js", ("  stuffs: { age: 0.3,", "  stuffs: { age: 0.3, lamplight: 0xffcb8a,"))
ed(
    X + "place.js",
    ("share: 0.4, up: 2.0, out: 0.4 }", "share: 0.6, up: 2.0, out: 0.4 }"),
    ("at how many of a hundred houses", "at what share of the houses"),
    ("'openSack', 'crate', 'bucket',", "'openSack', { thing: 'crate', words: { wood: 0x8a7054 } }, 'bucket',"),
)
ed(
    X + "quay.js",
    ("points: [...along(-3), ...along(19).reverse()]", "points: [...along(-3), ...along(27).reverse()]"),
    ("porter: 'porter',", "porter: PORTERS,"),
    ("ON_THE_STRAND, SEA_WALL", "ON_THE_STRAND, PORTERS, SEA_WALL"),
)
ed(
    X + "place.js",
    (
        "export const AT_A_STAGE =",
        "export const PORTERS = Object.freeze(['porter', 'young porter', 'porter of the harbour']);\n/** And who else is at a stage: how far aside of its head and before it, and what they do there. */\nexport const AT_A_STAGE =",
    ),
)
ed(
    X + "town.js",
    ("function houseOf(chance, isNear) {", "function houseOf(chance, isNear, dye) {"),
    ("leaf: pickR(chance, DOORS), wood: pickR(chance, TIMBER) }", "leaf: pickR(dye, DOORS), wood: pickR(dye, TIMBER) }"),
    ("...houseOf(chance, isNear),", "...houseOf(chance, isNear, dye),"),
    (
        "  const chance = mulberry32(seed);\n  for (const { x, z, wide, deep, turn } of PLOTS)",
        "  const [chance, dye] = [mulberry32(seed), mulberry32(seed + 3)];\n  for (const { x, z, wide, deep, turn } of PLOTS)",
    ),
)
s = open(X + "people.js").read()
i = s.index("  { name: 'porter',")
j = s.index("\n", i)
line = s[i:j]
a = (
    line.replace("'porter'", "'young porter'")
    .replace("weight: 2", "weight: 0.7")
    .replace("age: 0.35", "age: 0.1")
    .replace("beard: 'short', ", "")
    .replace("w: 1.06", "w: 0.98, h: 0.97")
    .replace("baggy(HIDE)", "baggy(INDIGO)")
    .replace("wear('tunic', UNDYED, { hem: 0.72, ragged: 0.4 })", "wear('tunic', DYE, { hem: 0.66, ragged: 0.3 })")
    .replace("wear('waistcoat', HIDE)", "")
    .replace(", ]]", "]]")
    .replace("sash(HIDE), ]", "sash(OCHRE)]")
    .replace("['felt cap', UNDYED, { crown: { top: 1.88 } }]", "['skullcap', MADDER]")
    .replace("0x8f7f62", "0x7a6a50")
)
b = (
    line.replace("'porter'", "'porter of the harbour'")
    .replace("weight: 2", "weight: 0.7")
    .replace("age: 0.35", "age: 0.6")
    .replace("'short'", "'full'")
    .replace("w: 1.06", "w: 1.12, h: 1.03")
    .replace("baggy(HIDE)", "baggy(UNDYED)")
    .replace("UNDYED, { hem: 0.72", "0x6f6a5c, { hem: 0.78")
    .replace("sash(HIDE)", "sash(MADDER)")
    .replace("wear('waistcoat', HIDE)", "wear('waistcoat', DYE)")
    .replace("['felt cap', UNDYED, { crown: { top: 1.88 } }]", "['skullcap', UNDYED]")
    .replace("0x8f7f62", "0xa39270")
)
s = s[:i] + line.replace("weight: 2", "weight: 0.8") + "\n" + a + "\n" + b + s[j:]
open(X + "people.js", "w").write(s)
print(a)
print(b)
