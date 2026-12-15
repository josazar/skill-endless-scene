---
name: lighting-pass
description: The lighting pass for a real-time Spline 3D scene driven through the Spline MCP and an HTML-content document, run once the scene is built - a light inventory, one key direction, a small budget of real point lights that roam to whichever lamp lights the subject best, everything else faked in shaders (ground pools, lamp cones and beams, glints, glowing windows, lit air and fog), believable reflections (an analytic world, the subject as capsules, or its mesh ray-cast on the CPU into a small texture), shadows drawn in shaders, then exposure, native bloom, grain and lens effects, each change measured in Play within a frame budget. Use when the user says "do the lighting pass", "light the scene", wants street lamps, car lights, neon or windows that light things, reflections on a floor, a car body or wet clothes, a moodier or more cinematic night or storm, bloom, or reports the typical defects - the scene looks flat or unlit, the character is not lit by the car lights or the lamps, a light that blinks when it changes source, reflections missing, sliding off their lamps or vanishing near the subject, a surface that merges into a light pool, no shadow under or on the subject, square shadows under cutouts, too grey, too foggy or hazy, a far object that looks pasted on, effects that clip to white, a washed-out frame after bloom, a black frame after a screen effect, grain that greys the blacks, exposure, a scene that runs hot after adding lights.
---

# The lighting pass

A step called once the scene is built: it lights it, gives it reflections, and leaves the frame inside its budget.
The one idea: **a real light is only for native materials, and there are very few of them; everything else is
light faked in the shaders, driven by the same numbers.** Real lights move to where they matter (roaming), unlit
materials draw their own pools, beams, glows, fog, reflections and shadows, and one key direction ties it together.
Every change is measured in Play, on the subject, before and after.

Tool names are the Spline MCP's (`run_code`, `get_html_content`, `edit_html_content`, `take_screenshot`; clients may
prefix them, e.g. `3d_run_code`). Load the MCP's authoring guides once before the first `run_code`. The scene's
custom materials live in one HTML-content document (TSL through `createCustomMaterial`). For wet roads, puddles and
rain use the `wet-asphalt-rain` skill: it owns the water model; this skill owns the light.

## The pass, in order

1. **Read the scene** (`get_scene_mcp`, `get_html_content` into a file). Bind every call to that file: the bridge
   drives the active tab. Take one clean Play capture as the "before", fully loaded (a second capture if the first
   is mid-load), and measure the subject's median luminance and the frame's median / p99.
2. **Inventory**: list the native materials on screen (usually the subject and a few hero props) and every visible
   source (key, sky, lamps, vehicle lamps, windows, signs). Mark which sources must light a native material (real
   light) and which only light shaders (faked). [references/lights-budget.md](references/lights-budget.md)
3. **One key direction** in the settings; the sky glow, the air's lobe, side light, cast shadows and the real
   directional light all read it. [references/faked-light.md](references/faked-light.md)
4. **Real lights**: two to four point lights, shadows off, made once in the editor, moved each frame by
   [scripts/roaming-lights.js](scripts/roaming-lights.js) (`follow` for vehicle lamps, `merge` for a row of
   fixtures). Run `node scripts/check-roaming.mjs <document.html>` on the copy inside the document before each send.
5. **Faked light**: pools, cones, glows, glints, fog and lit air in the unlit materials, each masked by the
   material it lights. [references/faked-light.md](references/faked-light.md)
6. **Reflections**: analytic world, then capsules, then (close hero over a sharp mirror) the CPU mesh-ray texture.
   [references/reflections.md](references/reflections.md)
7. **Shadows** in the receiving shaders, from the subject's capsules and the published light direction.
   [references/shadows.md](references/shadows.md)
8. **Exposure and bloom in Play**: midtones, native bloom on highlights, darkening grain, lens streaks.
   [references/exposure-bloom.md](references/exposure-bloom.md)
9. **Measure and deliver**: the subject's luminance before / after, a clipping count, cost on / off within one boot,
   TEMP removed, live document compared byte for byte, `stop()`. [references/measure.md](references/measure.md)

Every document change is a minimal `edit_html_content` against a fresh copy of the live document, never the whole
document again; each edit restarts Play (tell the user if they may be in it).

## Rules (each one cost a round trip)

- **A native subject takes only real lights.** Lamps drawn as cards and shader terms never reach a GLB character:
  it rode past bright car lamps unlit. Measured with loud lights: only the native materials responded.
- **Light intensity cannot be set from the document: move the light instead.** Level `w` = distance
  `reach x (1 - sqrt(w))` along the source's bearing (falloff `(1 - d / range)^2`, measured). Off = parked out of
  range. Keep the editor light's `distance` equal to `reach x unit`.
- **Roaming lights hand over as an offset, with hysteresis, and back out before a wide swing.** Snapping blinked full
  -> 0 -> full at each change of car; absolute easing lags every moving lamp; sweeping round the subject lights the
  side where nothing shines.
- **Shadows off on every roaming or carried light.** Three carried point lights with shadows held a car at 18-19.5
  ms; off: 16.7. The sun's shadow is turned off in the editor (`updateLight({ shadows: false })`), Play restart.
- **A light term is masked by the material it lights, never added after the mix.** An amber pool on top of the
  finished ground erased every puddle under the lamps (64.9 vs 62.9).
- **Find the surface before tuning it**: tint candidates in loud colours in one frame, then switch terms off one at a
  time. A "hazy deck" was another structure; its grey was albedo. One fog term of five mattered.
- **Fog fades to what the background shows on screen, not to the fog colour**, from a start distance: fog to a
  grey-blue made a far deck "too greyish"; no fog made it "pasted on". Never fog a layer to 1.0 before a visible
  skyline (a flat pale block): cap it, dissolve its far end.
- **Sample mirrored colours from Play.** A mirrored soffit guessed near-black flattened every reflection under it
  (+7 levels); the sampled tone gave +25 to +30. Trace reflections in world space per object frame (a bend put
  mirrored lamps 2.4-3 m off).
- **A shadow must have room to read**: strength 0.9 on dark wet ground (0.5 was invisible); contact-weight a tall
  caster over a small surface (76 % cover read as a darker deck, 22 % read as feet). The shadow pass ignores
  `opacityNode`: cutouts need `maskShadowNode`; effects cast nothing.
- **Encode linear to sRGB in unlit materials**, and check a highlight's cutoff can be reached (1.15 against a
  maximum of 0.476 never fired).
- **Additive clips to white on pale ground**: use normal blending with a saturated colour there; additive over
  dark surfaces only.
- **Bloom is a page effect outside the document**: keep the exact `fx('bloom', ...)` command; intensity ~0.26 with
  threshold ~0.54 lifts highlights only, 0.45 washed a frame. Tune it in Play: the editor capture has no bloom.
- **Never sample the viewport in a screen quad** (`viewportTexture`, scene depth): black frame, WebGPU error.
- **Grain darkens only**; a light share lifted the blacks (+3.6). Temporal AA keeps about a sixth of 2 px grain:
  sweep its gain live.
- **Measure the subject, not the frame**: luminance x 1.2-1.3 for a lamp that should read, no clipped pixels; cost
  alternated on / off within one boot, main-thread time not frame time at the display's cap.

## References

- [references/lights-budget.md](references/lights-budget.md): which sources get real lights, budget, bridge limits, roaming, merge
- [references/faked-light.md](references/faked-light.md): key direction, masked light terms, beams, glows, blending, fog and lit air
- [references/reflections.md](references/reflections.md): analytic world, capsules, CPU mesh-ray texture, glossy bodies, vanishing reflections
- [references/shadows.md](references/shadows.md): contact, cast, small surfaces, cutouts and effects
- [references/exposure-bloom.md](references/exposure-bloom.md): tones, native bloom, screen effects, grain, lens
- [references/measure.md](references/measure.md): reading Play, tint masks, subject luminance, variants, cost
