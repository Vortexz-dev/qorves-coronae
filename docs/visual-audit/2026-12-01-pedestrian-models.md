# Close pedestrian faces, clothing and motion · 2026-12-01

**GFX-07 remains open.** This entry covers the three new human appearances in Mercek Pasajı and the Deepcities air-recycling station. The reference is `game-D1BhsBDU.js`. The first candidate is `game-uufrqpMg.js`. The motion candidate is `game-BbDQ6NQ3.js`.

## First independent review

The three NPCs scored **5/10 overall** in the reviewed scope. The reviewer examined Medium and High gameplay, 13 fixed-phase High motion frames, three angles of the faces and separate equipped subjects in Alt Pazar. The new anatomy and different hair silhouettes are visible in play. The strongest remaining issues are garment construction, stiff upper-body movement and eyelid fit. [First candidate manifest](evidence/pedestrians/first-candidate/manifest.json) · [Face views](evidence/pedestrians/first-review/faces-side-by-side.png) · [Implants](evidence/pedestrians/first-review/implants-side-by-side.png)

| Appearance and location | Face | Hair | Eyes | Implant | Outfit and materials | Silhouette | Motion |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Copper, Mercek office attire | 7 | 7 | 6 | 7 | 4 | 5 | 6 |
| Amber, station worker | 7 | 6 | 5 | 7 | 4 | 6 | 6 |
| Ash, Mercek outerwear | 6 | 6 | 6 | 7 | 4 | 5 | 6 |

## Revised candidate

- The city installs three locally bundled head and fitted hair sets. Distinct proportions, skin textures and color-matched coarse silhouettes preserve identity across the detail range. The four presets budget 7, 10, 14 and 18 detailed heads, with a small hysteresis band as characters cross the range. [Asset sources and licensing](../../public/assets/pedestrians/LICENSE.md)
- The new clothing pass introduces mapped fabric color, roughness and normal detail in local garment coordinates. Shaped folds, fitted cuffs and lower-profile soles improve the construction of the existing jointed rigs. Skin and cloth assets degrade independently on corrupt resources. [Mercek walking view](evidence/pedestrians/motion-candidate/ward-crossing-1.jpg) · [Station walking view](evidence/pedestrians/motion-candidate/station-crossing-1.jpg)
- Upper-body and head motion follow the current gait. Eyelid positions interpolate to proper closed shapes. A deterministic seed per pedestrian controls blink and gaze through detail transitions. Two humans wearing the same outfit can blink and glance at different moments. The close capture records the Copper character with the visible eyelid closed and open on successive frames. [Closed](evidence/pedestrians/blink-detail/portrait-blink.jpg) · [Open](evidence/pedestrians/blink-detail/portrait-blink-followup.jpg) · [Capture state](evidence/pedestrians/blink-detail/manifest.json)
- Six scenario pairs matched the first candidate. The seventh initial frame followed the blinking subject too closely and lacks a matching first-candidate pose. The supplemental close pair uses the same production bundle and documents the blink. The exact motion candidate passed technical review at **9/10**. [Capture manifest](evidence/pedestrians/motion-candidate/manifest.json) · [Pair report](evidence/pedestrians/motion-comparison/comparison.json)

## Independent recheck

**NPC appearance 6/10, GFX-07 OPEN.** The old elbow and wrist sawtooth defect received **9/10 PASS** in the sampled poses. The reviewer verified the fabric in an isolated same-pose toggle and saw the original frame return exactly when the maps were restored. Six playable Copper frames show the closed and reopened eyelid. The head and torso movement is visible through the stride. High Heavy retains the opaque Sleepless Eye glass. [Garment pair](evidence/pedestrians/motion-review/clothing-before-after.png) · [Fabric control](evidence/pedestrians/motion-review/fabric-isolation.png) · [Blink sequence](evidence/pedestrians/motion-review/blink-sequence.png)

| Appearance | Face | Hair | Eyes | Outfit | Material | Silhouette | Motion |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Copper | 7 | 7 | 7 | 5 | 6 | 6 | 7 |
| Amber | 7 | 6 | 5 | 5 | 6 | 6 | 7 |
| Ash | 6 | 6 | 6 | 5 | 6 | 5 | 7 |

The comparison at 13.04 m and 12.85 m still shows a High detail switch in hair silhouette and apparent skin color, despite the matched palette and stable blink seed. Improve the simplified face and hair, then verify approach and retreat at Medium and High. The calf tabs, heavy elbow rolls, projecting chest panels and rigid backpack also remain open. At close range the fully shut Copper lid looks recessed and Amber's sclera is too prominent. The tiny gaze movement and the nonhuman characters remain unverified. [Distance switch](evidence/pedestrians/motion-review/lod-entry.png) · [Diagnostic capture metadata](evidence/pedestrians/motion-review/manifest.json)

The motion candidate passed all 59 local tests and eight focused Chromium SwiftShader tests. Its ten-second warmed Medium street sample at 960 × 640 averaged 58.6 FPS with 18.7 ms at the 95th percentile on the RTX 3060 Ti.
