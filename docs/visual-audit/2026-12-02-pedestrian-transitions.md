# Pedestrian head detail transitions · 2026-12-02

**Near-to-middle head transition 9/10 PASS for the observed Copper and Ash views. GFX-07 remains open at 6/10.** The change adds an intermediate mesh authored from each detailed head and hair. It reduces face triangles from 8,400 to approximately 2,268 per appearance. The two meshes share materials, eye placement and blink data. Medium budgets 10 near and 18 middle heads, and High budgets 14 near and 26 middle heads. [Asset sources and licensing](../../public/assets/pedestrians/LICENSE.md)

## Independent browser review

The reviewer compared production bundles `game-BbDQ6NQ3.js` and `game-BEGzI4yz.js` at 1440 × 900 using native Chromium on the RTX 3060 Ti. Followed pedestrians retained their animation seeds, and the reviewer confirmed the active mesh tier on either side of the boundary. The original close fallback visibly changed hair shape and skin color. The intermediate candidate preserves both on approach and retreat. [Copper approach and retreat](evidence/pedestrians/lod-critic/copper-transition-contact-sheet.png) · [Ash approach and retreat](evidence/pedestrians/lod-critic/ash-transition-contact-sheet.png) · [Ash Medium retreat](evidence/pedestrians/lod-critic/ash-medium-side.png) · [Review capture state](evidence/pedestrians/lod-critic/manifest.json)

| Finding | Medium | High | Review |
| --- | --- | --- | --- |
| Copper near/middle | Entry 9.10 to 8.91 m, exit 9.57 to 10.97 m | Entry 13.13 to 12.95 m, exit 13.61 to 15.00 m | **9/10 PASS** |
| Ash near/middle | Entry 9.21 to 8.94 m, retreat checked across a transient pedestrian crossing | Entry 13.22 to 12.94 m, exit 13.54 to 14.84 m | **9/10 PASS** |
| Copper middle/fallback | Exit 23.96 to 25.19 m | Exit 33.96 to 35.43 m | **8/10 OPEN** |

The warmer, more upright procedural face still appears at the outer boundary. It is less prominent at this distance and remains visible. Preserve the source contour and material in the lowest detail model, then retest the outer approach and retreat. Amber and swaps under a full mesh budget remain unverified. Other character findings remain in the earlier pedestrian review. [Outer transition](evidence/pedestrians/lod-critic/outer-fallback-contact-sheet.png) · [Outer capture state](evidence/pedestrians/lod-critic/farther-manifest.json) · [Earlier review](2026-12-01-pedestrian-models.md)

## Reproducible checks

The exact candidate passed **59 local tests** and received **9/10 PASS** from the technical critic. Five matched views completed with no console error, a maximum 0.064 m camera-position difference and no camera-angle difference. The warmed Medium street sample at 960 × 640 on the RTX 3060 Ti averaged 60.0 FPS with 18.4 ms at the 95th percentile. The candidate bundle SHA-256 is `3899191826f284e2ac3f70e5b085429ac9dcf54c297902535d1f962b3ebfb3ee`. [Before manifest](evidence/pedestrians/lod-before/manifest.json) · [After manifest](evidence/pedestrians/lod-after/manifest.json) · [Matched captures](evidence/pedestrians/lod-comparison/comparison.json)
