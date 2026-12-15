# The Awakening

## Main site

The first eligible homepage visit in a tab automatically plays the ten-second film **The Awakening**. Reloads and history navigation skip the film, even if the page was refreshed during playback. **Skip intro** and Escape go straight to the game. **Sound & motion → Replay introduction** restarts the film from the ready menu. Reduced motion substitutes a short fade for automatic playback.

The soundtrack follows the player's volume and mute settings. If the browser blocks automatic sound, the picture keeps moving. Enabling audio brings in the score at the current frame. A manual pause stays paused across tab switches.

Direct game links, live rounds, rooms and queues take priority. After a completed Daily Chain, the homepage restores the current attempt allowance and offers **View result**. Selecting the logo from the results screen goes directly to the home menu without replaying the intro. The intro never starts a game or spends an attempt.

## Private review site

Open `/cinematic-preview` on the private review site. Press **Play introduction** to start with sound. The player uses the existing master and music levels. If those are muted, skip to Sound & motion, enable them and use **Replay introduction**. Use the moon or sun to switch both the film and its destination.

The review route is separate from all public entry points. The editor is excluded from the public build. The private site has its own origin and game data. Accounts and scores there are independent of production. No production database changes are required.

## Private review controls

- Press Space to pause or continue when the page has focus. Escape closes settings or skips the film. The arrow keys move the playhead by a tenth of a second. The timeline accepts hundredths.
- Use the scene selector to pause on a representative frame. Select 0.25× through 2× to slow the choreography or speed it up. Restart always plays from zero.
- Scene settings controls particle density, bloom, zoom, pan and tilt. Reset restores the original shot. Click the frame-rate readout or press F to pin it while the controls are hidden.
- Under Visit, choose a full, new-day, returning or reduced-motion cut. Add `?visit=auto` to rehearse the local daily visit policy. That path starts silently until a gesture. It remembers only the last local calendar date on that origin. Opening the plain route always returns to the editor unless reduced motion is active.
- Invitations, active games and gameplay deep links bypass the introduction. On exit, the editor unmounts. The existing game keeps its animation, navigation and input. The settings replay is available on the ready menu.

## Score and direction

| Seconds | Picture | Music |
| --- | --- | --- |
| 0–1.5 | Depth-sorted star light and a single gold spark | A rising harmonic, then bell and felt piano |
| 1.5–3 | Three painted cloud banks and a projected field | A low drum and bowed bass under B minor |
| 3–4.5 | A galaxy in the dew. WIND → DEW → WORD | F♯, A, D at the handoffs with cello offbeats |
| 4.5–6.5 | A gold thread passes the twelve Daily markers | Twelve game pitches with a drum accent every third light |
| 6.5–6.7 | The heart brightens as the camera, orbits and meadow keep moving | The last F♯ rings over two sustained octaves. No new strikes. |
| 6.7–8 | A wave lifts flowers and light from the heart | D in daylight, B minor at night, wide horns, strings and choir |
| 8–10 | The D finds its heading and the W returns to the logo | Piano motif, two high glints, quiet menu |

## Reuse and performance

The modules in `lib/awakening` accept scene time directly. The score carries the final bell across the 6.50 second marker. Its 1.88 second decay overlaps the downbeat at 6.70. Only the wave, its particles and the flower response use the eased clock starting at 6.70 seconds. The sky shader, projected field, guide, radiance and score can be driven from a different clock. For a future Daily Chain integration, map accepted words to the twelve chime times. Trigger the release once per run on word 12, keeping the clock and unlimited subsequent submissions live. No such hook is enabled in this revision.

The score has a short, procedurally generated stereo hall. Its reflections and dry signal share one fade on pause, mute or skip. Each take uses the game music mix and limiter. On seek, held voices return without replaying old percussion.

WebGL draws the sky and star field in two calls. The landscape, projected wind-driven plants, orbital geometry and front and rear particle passes use the existing illustrations and generated resources. A separate canvas preserves sharp type while the environment adapts resolution. The final frame reads the actual heading, logo and figure geometry. The underlying menu stays mounted throughout.

The visual treatment is layered illustration with perspective. The figure uses the original game painting. A separated, painted mountain and sky plate would allow a wider camera move. A live wordless vocal and close-mic felt piano recording would give the synthesized arrangement more natural phrasing. Stems can follow the cue points in `score.ts` without changing gameplay audio.

The software fallback supports review without WebGL. The remote test browser used this path and ran below the 60 fps goal under load. Native Mesa GLES2 compilation and sample draws exercise the shaders separately. A hardware browser pass on desktop and phone and a headphone listening pass remain release checks. Audio timing and cancellation have automated coverage.

## Restore point

The local Git tag `awakening-baseline` points to `a897a16c71715bb688e52a40e4d412795277fe28`. The same source is saved as version 132, `appgprj_6acd1966c2048191bdfe6858ab1cc52a~appgver_fb9ad70c7678819191107c244ace76dc`. This is the pre-cinematic checkpoint. The older `pineapple` checkpoint remains independent. Restore from the saved version or the commit if a fresh checkout omits tags.
