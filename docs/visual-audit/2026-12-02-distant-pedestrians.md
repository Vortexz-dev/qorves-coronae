# Distant pedestrian appearance · 2026-12-02

**Copper's observed middle-to-far head transition 9/10 PASS. GFX-07 remains open at 6/10.** The third set uses the same skin and hair maps across distances. The far face uses 410–411 triangles and the far hairstyle uses 325–700 triangles depending on the appearance. Far meshes omit eye and lid animation. People with simplified distant bodies retain the corresponding head and hair. Damaged assets retain the procedural crowd. [Asset sources](../../public/assets/pedestrians/LICENSE.md)

## Independent browser review

The reviewer followed the same actor seeds with real Medium and High gameplay on Chromium and the RTX 3060 Ti, using `game-BEGzI4yz.js` as the reference and `game-BJmdS6wT.js` as the candidate. The reference changed to a warmer skin tone and simpler hairstyle at the outer boundary. Copper retained the same skin appearance and hair contour on retreat and re-entry. [Copper](evidence/pedestrians/far-critic/copper-outer-transitions.png) · [Native capture state](evidence/pedestrians/far-critic/manifest.json)

| Appearance and scope | Observed result |
| --- | --- |
| Copper, Medium | Retired the middle mesh between 23.12 and 24.17 m and restored it between 22.97 and 21.85 m. **9/10 PASS** for appearance across both directions. |
| Copper, High | Retired the middle mesh between 33.90 and 34.86 m and restored it between 32.62 and 31.33 m. **9/10 PASS** for appearance across both directions. |
| Amber and Ash | Amber retained the rear hairline in both directions at Medium and High. Ash retained the bob in the sampled High re-entry at 32.86 to 31.04 m. |
| Distant-body High | Amber and Ash retained the broad hair and skin hues in the visible samples around 75 m. |

Amber's frontal transition, Ash's Medium and retreat transitions, Copper's distant-body transition and full-capacity crowd handoffs remain unverified. The open character review also covers garment construction, animation and other species. The High Heavy regression view retained opaque black glass. [Amber](evidence/pedestrians/far-critic/amber-outer-transitions.png) · [Ash](evidence/pedestrians/far-critic/ash-outer-transitions.png) · [Distant-body samples](evidence/pedestrians/far-critic/far-body-samples.png) · [Earlier reviews](README.md)

## Reproducible checks

The technical critic awarded **9/10 PASS**. All 59 native Playwright tests passed on the exact candidate. Five matched native views ran without browser errors. Their maximum camera-position difference was under 1 mm, with no angle change. In a separate ten-second warmed Medium sample at 960 × 640 in Mercek, both builds averaged 60.0 FPS. The 95th percentile interval was 16.7 ms before and 16.8 ms after. The candidate sample ended with 250 draw calls and 264,370 triangles, compared with 242 and 227,781 in the reference. Candidate bundle SHA-256 `9349facaf0069e3c194b7a9304fdbba9df73ea2626443a180bd222ed30cadecb`. [Before](evidence/pedestrians/far-before/manifest.json) · [After](evidence/pedestrians/far-after/manifest.json) · [Matched views](evidence/pedestrians/far-comparison/comparison.json) · [Benchmark](evidence/pedestrians/far-comparison/benchmark.jsonl)

The preceding Pages build reported four software-rendering timeouts and did not publish. The CI follow-up retained the traversal and mesh assertions, used smaller viewports for long functional tests, and walked toward the actors. All five focused SwiftShader tests passed locally. [Previous Pages check](https://github.com/Vortexz-dev/qorves-coronae/actions/runs/46797525214)

The replacement Pages run published commit `4e82369` with 59 passing hosted tests. The deployed bundle and ten binary assets matched the locally reviewed build. The deployed appearance metadata matched the Git blob, and five focused tests passed against the public URL. [Successful Pages run](https://github.com/Vortexz-dev/qorves-coronae/actions/runs/46949960208)
