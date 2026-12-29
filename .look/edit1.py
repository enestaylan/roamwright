import re


def ed(p, *rs):
    s = open(p).read()
    for a, b in rs:
        assert s.count(a) == 1, (p, s.count(a), a[:80])
        s = s.replace(a, b)
    open(p, "w").write(s)


# 1 lanterns shine in a house kit's glass
ed(
    "geometry/props/craft.js",
    (
        "  glow: ['flame', 'cloth'], // what shines by itself, where a room has a builder for its flames\n",
        "  glow: ['flame', 'cloth'], // what shines by itself, where a room has a builder for its flames\n  pane: ['flame', 'glass', 'cloth'], // a lamp's glass, lit from within: a house kit's own panes burn from dusk on\n",
    ),
    ("| 'ice' | 'glow'} stuff The stuff.", "| 'ice' | 'glow' | 'pane'} stuff The stuff."),
)
ed(
    "geometry/props/light-parts.js",
    (
        "      lit ? 'glow' : 'polished',\n      own,\n      builder =>\n      turned(",
        "      lit ? 'pane' : 'polished',\n      own,\n      builder =>\n      turned(",
    ),
)
# 2 doors and frames in a colour of their own
ed("geometry/props/door-props.js") if False else None
