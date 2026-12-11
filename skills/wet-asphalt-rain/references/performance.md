# Performance

Measured on a full scene (a wet road, four rain layers, a rigged rider, an overpass, a backdrop),
desktop, 120 Hz display.

## What costs what

| Hidden or changed | GPU utilisation | Main thread |
|---|---|---|
| everything shown | 56-61 % | ~2.1 ms p50 |
| road surface hidden | 36-45 % (about -20 points, the only large drop) | same |
| road with a flat colour | ~34 % (same as hidden) | same |
| any rain layer, or all of them | within noise (0-5 points) | same |
| the subject's reflection | within noise | same |
| the mirrored city, decks, rings, drops, glints, one at a time | within noise | same |
| everything hidden | 24 % (the floor: sky, fog, post, renderer) | same |

- The road's cost is its arithmetic, not its mesh: a flat colour on the same quad costs nothing.
- Above the flat colour, the full shader adds ~28 points: albedo ~16 (grain noises ~5, puddle mask ~4, paint chips
  ~1.5), reflections, sky, fog and shading ~12. No single hotspot.
- A real cut (10-20 points) means fewer noise layers or simpler puddle edges, or a far-distance LOD with shader
  branches: a visible change, so ask the user first. An arithmetic hash instead of `sin` saved ~2.5 points but moved
  every puddle and crack.
- The frame stayed at the 120 Hz cap (8.3 ms) in every phase: the cap hides the cost. Measure GPU utilisation or the
  main-thread time from the rAF timestamp to a late callback, per phase, in one boot (one layer hidden per phase).
- Sun shadows were off throughout (`updateLight({ shadows: false })`): on other scenes of this kind the sun's
  shadow map was one of the top costs. The road draws its own contact and cast shadows.
- Cost is per object, not per triangle: keep the rain at one mesh per layer, never one object per drop.
- `spline.createObject` takes ~0.18 s: everything is created once at boot and only moved after.

## Method

One Play boot, a few seconds per phase after a settle, one layer hidden per phase (`visible: false` through the
bridge), GPU utilisation sampled at 4 Hz by the OS (macOS: `ioreg` "Device Utilization %"), the phases written to a
local listener. Repeat each phase: drift between repeats of the same phase was 3-5 points, up to 30 on a busy
machine, so a difference under that is noise.
