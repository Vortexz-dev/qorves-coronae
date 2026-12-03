# Coronae visual audits

The `graphics_critic` agent reviews actual WebGL renders, explains their causes and sends repairs to the main developer. The technical `critic` separately grades correctness, tests and release readiness. The graphical score belongs to the stated coverage and never stands in for a whole-city score.

## Review history

- [2026-11-30 baseline and open findings](2026-11-30-baseline.md)
- [2026-11-30 first corrective review and matched evidence](2026-11-30-first-recheck.md)
- [2026-12-01 practical lighting, surface contact and antialiasing](2026-12-01-lighting-and-contact.md)
- [2026-12-01 articulated pedestrian shadows](2026-12-01-walking-shadows.md)
- [2026-12-01 close pedestrian faces, clothing and motion](2026-12-01-pedestrian-models.md)
- [2026-12-02 pedestrian head detail transitions](2026-12-02-pedestrian-transitions.md)
- [2026-12-02 distant pedestrian appearance](2026-12-02-distant-pedestrians.md)
- [2026-12-02 Mercek Pasajı optical storefronts](2026-12-02-mercek-storefronts.md)

## Capture and compare

- Run `npm run build` and `npm run visual:capture -- local test-results/visual-audits/CANDIDATE` for a local production build. Substitute the deployed Pages URL for `local` to capture a release. Use `CORONAE_GPU=hardware` on the Windows hardware benchmark machine. Record which graphics device was used.
- Set `CORONAE_VISUAL_SCENES` to comma-separated view IDs to recheck a narrow repair. Use the full capture matrix for a baseline. Add meaningful close and alternate views when any important asset is missing from the matrix.
- Run `npm run visual:compare -- BEFORE AFTER OUTPUT` to produce paired images. Inspect the left image as before and right as after. A position mismatch, viewpoint mismatch, failed capture or incompatible preset means the pair cannot verify a fix. Pixel change only points reviewers to differences, including expected motion and noise.
- The main agent archives the reviewer’s result in a dated entry in this directory, along with the build identity, capture manifest and representative full-size or matched images. Keep open finding IDs on each re-review and record what evidence closed them. Do not overwrite earlier assessments. Large raw captures can stay in the run's artifact directory when enough evidence is archived here to support the recorded verdict.

## Coverage and acceptance

Score every applicable item separately. The review must include Architecture, Geometry, Materials, Textures, UV Mapping, Lighting, Shadows, Reflections, Atmosphere, Fog, Environment, City Composition, Vehicles, NPCs, Animations, Holograms and Displays, Shader and Post-processing Quality, Canon and Art Direction, and Overall Graphics. Use `UNVERIFIED` when evidence is absent. Every item must earn at least 9/10 for a pass. The main agent applies required repairs and repeats the review with the same scenarios before closing a finding.

| Score | Observed quality |
| --- | --- |
| 9–10 | Production quality at documented distances, angles, weather and presets, with physical detail and coherent light response appropriate to the scene. |
| 7–8 | Convincing intent with visible issues that hold back release quality. |
| 4–6 | Noticeable gaps in realism, material definition, construction, animation or composition during ordinary play. |
| 1–3 | Severe visual defects, broken rendering or unfinished presentation. |

Audit the Crown District, Corporate District, Middle Levels, Ground Levels, Mercek Mahallesi, Deepcities and Eastern Quay separately. Within those zones, review the Sleepless Eye, Crown Observatory, elevated transit, the new passage network, the air-recycling station, the sealed lower approach, Bakış Salonu, and the quay machinery and ships as individual assets. Sample close pedestrians and vehicles, elevated air traffic, moving transit, the weather and reflective response, and illuminated displays. Add newly introduced neighborhoods and major assets to the coverage. A still can demonstrate silhouette, color, materials or composition. Animation and effects that vary over time need motion evidence. Verify lore claims against the supplied Qorves sources and distinguish gameplay additions.
