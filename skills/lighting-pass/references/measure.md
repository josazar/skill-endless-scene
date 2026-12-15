# Measuring light in Play

Every rule in this skill came out of a measurement that overturned a guess. The loop: one Play run, many views or
variants, numbers read back, then one change.

## Reading numbers out of Play

The browser console is not visible over the MCP. Give the document a temporary beacon that sends text and frames to
a small listener on `127.0.0.1` (one TEMP line, removed before delivery), or publish values on `window` and read them
in the same run. Name each frame by what it shows (view, variant, distance along the route).

- **A capture right after an edit or `play()` is mid-load**: materials compile, meshes are missing, the sky is
  grey. Take a second one before judging, and read the boot line ("script start") before reading a frame: a capture
  can itself restart the document.
- **Pin what moves**: freeze the ride or the animation clock, pin the camera height and the canvas size. Two runs at
  different canvas sizes or camera heights do not compare.
- **Stop Play when the round ends** (`stop()`): an idle Play keeps the GPU busy.

## Find the surface before tuning it

Tint every candidate surface a loud colour (a debug uniform per material: red, green, blue, magenta) in one frame,
and learn which one is really the defect. On the night street the "overhead decks" pointed at as hazy
were another structure entirely; its grey was its own albedo times two cool multipliers, not fog. Then switch the
suspect's terms off one at a time in the same run (fog, veils, light meshes, rain): only one of five mattered.

For an effect that does not show, draw its mask first (its own value as an opaque loud colour): it tells "not
drawn" from "drawn but too faint, too small, or hidden".

## Is the subject lit? Its luminance, before and after

- **Frozen pairs**: the same frame with the light off and on (a lab hook that parks the light, no restart). Mask the
  subject, take its median luminance, report the ratio. A passing car's lamps gave x 1.29 and x 1.23 on a rider; aim
  for about x 1.2 to x 1.3 for a lamp that should read, and no clipped pixels on the subject.
- **Lit-pixel count with loud lights**: colour the lights magenta and green for one run, count the subject's pixels
  in each colour as a source comes and goes (1 073 -> 11 722 as a car came up and passed). It shows where the light
  lands and when it hands over.
- **Trace the levels over a ride**: publish each light's level per frame and look at the largest step between
  frames. A blink (full, 0, full within 0.4 s) shows there before anyone sees it.

## Variants in one run

A lab hook that merges a variant into a copy of the frozen settings, checks it and rebuilds the material, with no
Play restart: `window.LOOK_LAB({ fog: { share: 0.7, tone: '#45686f' } })`. The lab list calls it between frames,
then restores. On the far-fog fix, three tones and four shares were compared in one boot (one tone too pale, one
too grey, the third kept); the grain and speed-line gains were swept the same way. Keep the previous look as a
variant (`share: 0` brought the old state back) for the user's before / after.

## Cost

- **Within one boot, alternated**: on / off / on / off phases of 3 to 4 s after a settle. Boots drift by 15 to 20 fps
  on the same machine, and an outside load once dropped a whole run to 40 fps: a number from another boot proves
  nothing.
- **The frame time hides cost at the display's cap** (8.3 ms on a 120 Hz display in every phase). Read the main
  thread instead: "pre", the time from the `requestAnimationFrame` timestamp to the callback, p50 per window. GPU
  utilisation drifted too much (±3 to 5 points between repeats) to rank small costs.
- **Rank before fixing**: hide one layer per phase and keep the few that move the numbers. On the night street the
  ground shader was ~60 % of the GPU work above the floor; two roaming point lights, the subject's reflection, the
  mirrored city and the rain layers were each within noise.
- **New noise is the usual cost of a faked-light term**: a grime and shade pass with three new noise functions cost
  ~5 fps looking at it; reusing the surface's existing noises brought it within noise.

## Before delivery

Remove every TEMP line, beacon and tint; compare the live document with your local copy byte for byte; capture the
clean Play view once fully loaded; `stop()`. Write down what was measured and what was only seen, and the exact
`run_code` commands for anything outside the document (bloom, editor lights).
