# Practical lighting and contact · 2026-12-01

**GFX-02 remains open. Lighting 6/10. Shadows 5/10.** This review covers Mercek Pasajı, the Sleepless Eye forecourt and the Deepcities air-recycling station. The last whole-city score remains 4/10 from the earlier audit. The independent technical review of this batch scored **9/10 PASS**.

## Evidence

The reference is the published `db451f5` build with `game-DUqdMV8S.js`. The first lighting candidate was `game-ha1snctQ.js`. The second candidate introduced multisampling and actor foot contact. The final candidate is `game-BjPRXJSn.js`, with the raised fan label and support for GPUs that cannot render multisampled or floating-point color targets.

- Nine matched native browser scenarios compare the reference and final candidate at 1440 × 900 on an RTX 3060 Ti. All camera headings and pitches match. The maximum positional difference is 0.030 m. The scene passes have no browser errors or warnings. [Baseline manifest](evidence/gfx02/before/manifest.json) · [Final manifest](evidence/gfx02/final/manifest.json) · [Matched pairs](evidence/gfx02/final-comparison/comparison.json)
- The first candidate reduced the aisle glare and added ground contact. The independent reviewer scored it 6/10 for Lighting and 4/10 for Shadows. They isolated a regular dotted pattern on the bench slats in High. Suppressing the directional shadow left the dots unchanged. Adding four samples to the composer targets removed them with bloom and shadows enabled. [First candidate](evidence/gfx02/lighting-candidate/manifest.json) · [First comparisons](evidence/gfx02/lighting-comparison/comparison.json) · [Isolated controls](evidence/gfx02/isolated-probe/aa-controls.json)
- The final reviewer inspected 38 additional browser images, including near and far oblique bench views, a rainy kiosk, spinning fan frames and walking residents. The matched High Heavy view retains opaque black glass at the Sleepless Eye. [Independent recheck](evidence/gfx02/independent-recheck/manifest.json) · [High Heavy control](evidence/gfx02/final-comparison/heavy-rain.jpg)

| Subfinding | Result and scope |
| --- | --- |
| Bench slat aliasing | **9/10 PASS** at the matched view and oblique views in High Clear and High Heavy. The post-processing target uses a sample count supported by the device for that color format. [High matched result](evidence/gfx02/final/eye-furniture-2.jpg) · [High wet oblique](evidence/gfx02/independent-recheck/2-heavy-bench-oblique-near.jpg) |
| Optics kiosk lens readability | **9/10 PASS** in Clear at Medium and High and nearby in High Heavy. The lowered lens emission and tighter fixture beam separate the four housings and leave the front service panel visible. [Clear pair](evidence/gfx02/final-comparison/pasaj-fixtures-2.jpg) · [High Heavy kiosk](evidence/gfx02/independent-recheck/2-heavy-pasaj-kiosk.jpg) |
| Guarded fan and status label | **9/10 PASS** for blade movement and separation from the guard, with the full sign visible at both presets. The zinc blades, dark guard and raised sign remain legible across the captured motion. [Medium](evidence/gfx02/final/station-intake-1.jpg) · [High motion pair](evidence/gfx02/independent-recheck/2-clear-station-intake.jpg) · [Next frame](evidence/gfx02/independent-recheck/2-clear-station-intake-motion.jpg) |
| Moving foot contact | **7/10 OPEN.** A fixed pose control leaves the planted foot aligned with its shadow on the raised steel, then the contact fades as that foot lifts. The effect is too tight on dark flooring in Medium and lacks broader occlusion oriented to the source. Add a wider soft contact edge and bounded near-actor occlusion from the fixture. Recheck a walking sequence in the station and in the brighter ward at both presets. [Fixed-pose comparisons](evidence/gfx02/foot-contact-control/manifest.json) |

| Reviewed asset | Final score |
| --- | --- |
| Forecourt bench | 6/10 |
| Forecourt sign pedestal | 5/10 |
| Optics kiosk | 7/10 |
| Air station overhead fixture | 6/10 |
| Steel aisle and rail anchors | 6/10 |
| Guarded fan housing | 7/10 |
| Visible rotor animation | 6/10 |

The air-station illumination now starts at the ceiling fixtures. The adjusted steel roughness keeps its seams visible, and anchor feet and bolts make the rail construction clearer. The paired centre-aisle crop at 1440 × 900 had 38.88% of pixels at or above luma 245 in Medium and 25.55% in High on the reference. Both fell to 0.00% in the final candidate. The measured crop is `(350,385)–(720,675)`. These measurements describe highlight clipping in those frames. The broad wet sheen on the Mercek Pasajı paving remains part of GFX-03 and GFX-04. [Medium aisle pair](evidence/gfx02/final-comparison/station-practicals-1.jpg) · [High aisle pair](evidence/gfx02/final-comparison/station-practicals-2.jpg)

## Regression coverage

The tests cover all preset names at the lighting boundary, station shadow refresh, walking foot placement above the steel plates, unsupported sample counts, entry without float-color targets and the existing rainy black-glass failure. All 51 local tests passed and a focused Chromium SwiftShader run passed all 14 checks. The exact candidate was smoke-tested in Chrome 158, Edge 158 and Firefox 159 with High Heavy rain. The ten-second warmed Medium street run at 960 × 640 averaged 60.0 FPS with 19.1 ms at the 95th percentile on the RTX 3060 Ti.
