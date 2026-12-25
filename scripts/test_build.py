"""Unit tests for scripts/build.py: manifest loading, GLSL compaction, HTML tightening, timestamps, and graph traversal."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from build import imported, load_manifest, minify_glsl, tighten, updated


class BuildScriptTest(unittest.TestCase):
    def test_manifest_yaml_preserves_section_lists(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "manifest.yaml"
            p.write_text(
                "# comment\nstyles:\n  - styles/base.css\n  - styles/hud.css\nmarkup:\n  - markup/title.html\nentries:\n  - src/main.js\n"
            )
            self.assertEqual(
                load_manifest(p),
                {"styles": ["styles/base.css", "styles/hud.css"], "markup": ["markup/title.html"], "entries": ["src/main.js"]},
            )

    def test_directive_continues_into_library_source(self):
        (prefix,) = minify_glsl(["/* glsl */\n  #if ( NUM_RECT_AREA_LIGHTS > 0 )"])
        suffix = " && defined( RE_Direct_RectArea )\n"
        self.assertEqual((prefix + suffix).lstrip().splitlines(), ["#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )"])

    def test_complete_directive_ends_before_following_code(self):
        (prefix,) = minify_glsl(["/* glsl */\n  #endif\n"])
        self.assertEqual((prefix + "float x;").lstrip().splitlines(), ["#endif", "float x;"])

    def test_interpolation_stays_inside_a_comment(self):
        spans = list(minify_glsl(["/* glsl */// height ", "\nfloat x;"]))
        self.assertEqual(spans, ["// height ", "\nfloat x;"])

    def test_tighten_strips_ordinary_comments_and_preserves_conditionals(self):
        html = "<!-- drop -->\n  <div> hi </div>\n  <!--[if IE]>keep<![endif]-->\n\n"
        self.assertEqual(tighten(html), "<div> hi </div>\n<!--[if IE]>keep<![endif]-->\n")

    def test_updated_honors_build_time_and_timezone_env(self):
        with mock.patch.dict(os.environ, {"BUILD_TIME": "1764650000", "BUILD_TZ_OFFSET": "3", "BUILD_TZ_LABEL": "GMT+3"}, clear=False):
            self.assertEqual(updated(), ("2025-12-02T07:33+03:00", "2 December 2025, 07:33 GMT+3"))
        with mock.patch.dict(os.environ, {"BUILD_TIME": "1764650000", "BUILD_TZ_OFFSET": "0", "BUILD_TZ_LABEL": ""}, clear=False):
            self.assertEqual(updated(), ("2025-12-02T04:33+00:00", "2 December 2025, 04:33 UTC"))

    def test_imported_walks_non_external_graph_without_duplicates(self):
        outputs = {
            "a": {"imports": [{"path": "b", "kind": "import-statement"}, {"path": "ext", "kind": "import-statement", "external": True}]},
            "b": {"imports": [{"path": "c", "kind": "import-statement"}, {"path": "a", "kind": "import-statement"}]},
            "c": {"imports": []},
        }
        self.assertEqual(imported(outputs, "a"), ["a", "b", "c"])


if __name__ == "__main__":
    unittest.main()
