# Qorves — Coronae

Explore a 2.2 × 2.2 km interpretation of Astarion’s capital in SS 214. Enter City starts a WebGL 2 session beside a driveable car. Use WASD and mouse, Shift to sprint, Space to jump or brake, E to drive, open doors and use lifts, M for transit and P to pause. Arrow keys turn the walking camera without pointer lock.

Run npm ci and npm run dev locally. npm run build produces dist with relative links. Install Chromium with npx playwright install chromium and run npm test for a browser traversal of the production build. Pushes to main publish through GitHub Pages.

The city uses original procedural architecture, character kits, vehicles, synth audio and signs. The terminal illustration was created for this project using ImageGen. Barlow Condensed and Space Mono are distributed under the SIL Open Font License in their Fontsource packages. Three.js uses the MIT license. District footprints, shops and transit routes are game-specific interpretations of the supplied Qorves lore.

Desktop keyboard and mouse are required. Visual assets are stylized and modular. The flight and traffic simulations use distance budgets. The current browser test covers sampled routes and does not establish sustained 60 FPS, exhaustive collision coverage or AAA visual fidelity.
The Mercek platform announcement uses an original transit message rendered locally with Windows speech synthesis. Its radio filter, volume attenuation and stereo positioning run in Web Audio.

Eastern Quay is accessible through the transit map. Walk east from the stop to reach the loading pier. The cargo ships are moored scenery, and the public quay and pier use guardrails to mark the limits of the walkable waterfront.

Select Crown Express on the transit map and press E inside the station to ride to the Crown Observatory, 3,028 metres above the city. Explore the lounge and landing deck, then take the same lift back down.

Select Deepcities and walk straight from the lift to Hava Devir İstasyonu. The public aisle runs between operating air intakes and condensate tanks. The separate northern service approach ends at the sealed Level −11 bulkhead.

Select EMTEKK Service Entrance to reach Bakış Salonu beneath the Sleepless Eye. Press E at the entrance and again at the archive console to cycle through Mercek, the Crown transit line, Alt Pazar, and Eastern Quay. The archive loops and fallback stills are original recordings from this project's city renderer. They load on site and playback pauses when you leave the gallery or open a menu.

Alt Pazar Geçidi, Mercek Pasajı, and Sözleşme Avlusu connect streets through the middle of their blocks. Use the transit map to find their entrances. Each passage has its own storefronts, street furniture, and pedestrian circuit.

Light and heavy rain add a water film to the street paving. Medium, High, and Ultra capture nearby scenery in its reflection. Low keeps the wet surface shading with no extra scene render. Reflections apply to the main outdoor ground plane.

## Visual review and asset provenance

The [visual audit workflow](docs/visual-audit/README.md) documents the screenshot matrix, independent graphical review and evidence history.

Coronae uses photo-scanned [Asphalt Floor](https://polyhaven.com/a/asphalt_floor), [Floor Pavement](https://polyhaven.com/a/floor_pavement), [Worn Concrete Floor](https://polyhaven.com/a/worn_concrete_floor), and [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) materials from Poly Haven. [Utility Box 02](https://polyhaven.com/a/utility_box_02) and [Security Camera 01](https://polyhaven.com/a/security_camera_01) supply the detailed ward props. The scans and models are redistributed under [Poly Haven's CC0 license](https://polyhaven.com/license). The browser build uses resized or re-encoded maps and bundled GLB files from those assets.

Close human pedestrians use three adapted MakeHuman head and hair sets, with Coronae's clothing, eye implants and walking poses. The clothing weave uses an ambientCG material with a consistent scale in the local geometry. The detailed meshes have a visual range and draw budget for each preset, with coarse faces and untextured matte clothing available as asset fallbacks. [Pedestrian asset sources](public/assets/pedestrians/LICENSE.md)
