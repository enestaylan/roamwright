def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w").write(s)


X = "examples/istanbul-1580/"
s = open(X + "town.js").read()
import re

s = re.sub(r"leaf: pickR\(chance, DOORS\)", "leaf: pickR(dye, DOORS)", s)
i = s.index("leaf: pickR(dye")
s = s[:i] + s[i:].replace("wood: pickR(chance, TIMBER)", "wood: pickR(dye, TIMBER)", 1)
open(X + "town.js", "w").write(s)
ed(
    X + "town.js",
    ("function houseOf(chance, isNear) {", "function houseOf(chance, isNear, dye) {"),
    ("...houseOf(chance, isNear),", "...houseOf(chance, isNear, dye),"),
    (
        "  const chance = mulberry32(seed);\n  for (const { x, z, wide, deep, turn } of PLOTS)",
        "  const [chance, dye] = [mulberry32(seed), mulberry32(seed + 3)];\n  for (const { x, z, wide, deep, turn } of PLOTS)",
    ),
    ("// A house's words:", "// A house's words, the colours of its door and frames from a chance of their own:"),
)
ed(
    "geometry/towns/cargo-lot.js",
    ("const { thing, each, high, turned, layers } = CARGO", "const { thing, each, high, turned, layers, words } = CARGO"),
    ("            ...usual,", "            ...usual,\n            ...words,"),
    (" * may lie on one another.", " * may lie on one another; `words`, what it is told besides."),
)
ed(
    "geometry/towns/landing-plan.js",
    (
        " * @param {string} [options.porter] The look of those who carry; the crowd's own unless given.",
        " * @param {string | string[]} [options.porter] The look of those who carry, or several in turn; the crowd's own unless given.",
    ),
)
s = open(X + "place.js").read()
a = "/** Who stands about each landing stage: metres to its right and out along it, which way they look from it, who they are and what they do. */"
assert a in s
s = s.replace(a, "/** Who carries between the landing stages and the gates. */").replace(
    "/** And who else is at a stage: how far aside of its head and before it, and what they do there. */", a
)
open(X + "place.js", "w").write(s)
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
