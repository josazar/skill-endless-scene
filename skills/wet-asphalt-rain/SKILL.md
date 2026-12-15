---
name: wet-asphalt-rain
description: A wet, rainy asphalt road in a Spline 3D scene driven through the Spline MCP - an endless or still road whose one shader draws asphalt, paint, cracks, puddles that mirror the sky, the city lights and a subject, sharp mirrors in some puddles and rough, blurred water everywhere else, rain rings and runoff, and the rain itself (streaks, ground splashes, spray behind wheels, drops popping off a body), all in one HTML-content document. Use whenever the user wants a wet road, rain, a rainy street or highway, puddles, reflections on asphalt, a road at dusk or night after rain, a car, bike, skater or character on a wet road, splashes, wheel spray, a road under a bridge or deck, water pouring or dripping off a structure, a mist trail in a carve, gusts, lightning in the puddles, or reports the typical defects - a road that reads white or plastic, puddles that look like blobs or have a bright rim, puddles that vanish near the subject, under a bridge or under a lamp, reflections everywhere like a mirror, reflections sliding off their lamps in a bend, rain that fans out like hyperspace or vanishes when thin, rain falling under a bridge, wheel spray out of sync or bouncing in turns, spray or steam that does not show, splash crowns that look like faces, a hard line at the horizon, a seam on the road every few kilometres, the scene running hot.
---

# Wet asphalt in the rain

One unlit custom material on one quad draws the whole road: asphalt, paint, cracks, water, and everything the water
mirrors. Nothing reflects for real: the shader traces its reflected ray against an analytic world (sky, clouds, a
city with lit windows, lamp rows, decks, car lights) and against a few capsules that stand for the subject. That is
what makes it cheap and controllable. The rain is four layers of GPU-placed quads, one draw call each. The
subject and the camera stay put; the road flows past them (or stands still at speed 0).

Tool names are the Spline MCP's (`run_code`, `set_html_content`, `edit_html_content`, `take_screenshot`; clients may
prefix them, e.g. `3d_run_code`). Load the MCP's guides once before the first `run_code`: `load_skill`
"authoring-guide", "authoring-guide-2", "authoring-guide-3". Scripts need Node.js 18+ and no packages.

## What you build

| Part | Where | What |
|---|---|---|
| Road | `blocks/road.js` | 'Road surface' quad, its material, the clock, the Play camera (orbit or fixed) |
| Rain | `blocks/rain.js` | 'Rain Streaks Near' / 'Far', 'Rain Splashes', 'Rain Wheel Spray', 'Rain Body Splashes' |
| Subject (optional) | `blocks/subject.js` or your own code | `window.WET_SUBJECT`: capsules, wheels, speed |
| Setup | `setup.dsl.js` | background, a Play camera with a near plane of 1, sun shadows off |

## Build steps

1. **Read the file** (`get_scene_mcp`, `get_html_content`). Bind every call to that file: the bridge drives the
   active tab, so check the object list is the one you expect before each write, and never work in a file the user
   has open for something else. Units: the blocks use 100 scene units per metre (`core.unit`).
2. **Write `config.json`** from [scripts/example-config.json](scripts/example-config.json): only the keys you change.
   Road layout, look and camera in `road`, the rain in `rain`, `subject: false` when there is none.
3. **Generate and check offline**:
   `node scripts/make_document.mjs config.json out/` then `node scripts/check.mjs out/wet-road.html`.
   Fix every line it prints before sending. `--mutate` once after you change the checks.
4. **Set up the scene** with `out/setup.dsl.js` in one `run_code` call (once per file).
5. **Subject** (if any): give it the contract in [references/subject-contract.md](references/subject-contract.md).
   For a simple object built from primitives, describe it as capsules in `config.subject`; a rigged character
   publishes its own capsules each frame.
6. **Send the document once** with `set_html_content`. Every later change is a minimal `edit_html_content` (a
   setting in `WET_CONFIG`), never the whole document again.
7. **Verify in Play** ([references/verify.md](references/verify.md)): `stop()`, `play()`, one capture, a second
   one if the first is mid-load. Measure the horizon first. Then `stop()`: an idle Play heats the machine.

## Rules (each cost a round trip)

- **Linear out, then measure.** The road writes linear colour with a gain; whether the engine encodes a custom
  material's output differs between files. On the first Play capture, sample the background and the road just under
  the horizon: within ~5 levels is a clean line. Otherwise change `road.sky.fogGain`, or set the background to what
  the far road shows. Seen with the defaults: background set #71aa9d, shown #5f948a, far road #3d675f: a hard line to fix.
- **Darken the asphalt with albedo, never by darkening what the water mirrors.** A darker mirrored sky killed every
  highlight; a lighter asphalt plus a weaker, blurrier film made the road matte without going black.
- **Most water is rough.** Only `wet.rough.sharpShare` (0.3) of the deep puddles is a sharp mirror. Elsewhere the
  reflected ray's elevation jitters by `stretch` 0.25 rad per 2.5 x 4 cm cell (value noise: a hash per cell reads
  as blocks from a low camera). Lamps and the subject smear into speckled vertical streaks.
- **Film and standing water are shaded apart and mixed by coverage.** Mixing their inputs lit every half-covered
  edge pixel with the film's sky at water strength: a bright rim round every puddle.
- **The low camera needs a Fresnel floor and a near plane.** From 0.5 m up, real Fresnel leaves the near film dead
  (`fresnelFloor`, `waterFloor`). The camera's default near plane cut the closest ground: `camera({ near: 1 })`.
- **Every pattern along the road repeats on the period** (2890 m): noise scale s needs period x s / 289 whole, a
  length L needs period / L whole. The road checks it at load and `check.mjs` before sending.
- **`wet.ragged` and `wet.halo` stay above 0**: at 0 the road blanks (a divide).
- **Rain is relative to the camera.** Streaks stretch along fall + wind - ride speed; a ride speed alone fans them
  out from the vanishing point ("hyperspace"): a wind with a +x part cancels some of it. No streak under ~1.2 px
  (temporal AA erases it): the width is clamped and the alpha cut by the same ratio.
- **Splashes are flecks on parabolas plus a faint ring**, never a crown of arcs and walls (it read as faces).
- **A puddle is visible only by contrast with the asphalt round it.** Every term applied after the film / water mix
  (a dry band under a deck, a lamp's light pool, a mirrored underside) must spare the water (`term * (1 - water)`)
  and use measured colours, or the puddles vanish in that zone. Measure puddle-minus-asphalt per zone before fixing.
- **A structure over the road publishes one footprint**; the dry band, the rain cover (streaks at the underside,
  splashes at the ground, spray and body drops gated) and its runoff all read it. See
  [references/cover-and-runoff.md](references/cover-and-runoff.md).
- **In a bend, reflect in world space**, in each object's own frame: road coordinates put mirrored lamps metres off.
- **Spray follows the solved wheel contacts every frame.** A polled position jumped 20-30 cm in turns (exact when
  riding straight, which hides it).
- **A plume reads by contrast with what is behind it**: change its tone before its opacity (5x opacity: +2 levels).
- **A threshold must sit below the most its input can reach**, or the effect never fires (`roadCheck` guards the
  glints). One CustomMesh stays under 60 000 vertices (`rainCheck` guards the rain).
- **Positions that must match an asset** (mirrored lamps, outlets, spray anchors) have an offline test against the
  asset, mutation-tested once.
- **Counts are geometry.** `rain.amount` (0..1) scales them; a new count needs a Play restart. Keep streaks +
  splashes under ~12 000 quads (`check.mjs` enforces it).
- **Shadows are drawn in the road shader.** No engine shadow reaches an unlit custom material, and the sun's shadow
  map was the costliest light: `updateLight({ shadows: false })`. The subject's contact and cast shadows come from
  its capsules.
- **The road shader is the GPU cost** (about 60 % of the GPU work above the floor); the rain layers, the subject's
  reflection and the mirrored city each measured within noise. A real cut means fewer noise layers on the asphalt,
  a visible change: ask first. See [references/performance.md](references/performance.md).
- **Each HTML edit restarts Play**; a capture right after `play()` is mid-load (untextured road, no rain).

## References

- [references/water-model.md](references/water-model.md): masks, gloss, film vs water, puddle visibility, roughness, Fresnel floors, tuning order
- [references/reflections.md](references/reflections.md): the analytic environment, one shared sky, lightning, bends, the subject's capsules, lamps and cars that match real objects
- [references/rain.md](references/rain.md): the four layers, their budgets, wheel spray, a carve mist trail, traffic spray, gusts, lit rain
- [references/subject-contract.md](references/subject-contract.md): what a subject publishes for reflections, shadows, spray and drops
- [references/verify.md](references/verify.md): the Play loop, measuring the horizon, vanishing puddles, debug views, a lab hook
- [references/cover-and-runoff.md](references/cover-and-runoff.md): a deck over the road (dry band, rain cover, lamp pools), water pouring off it, drip sound
- [references/wet-surfaces.md](references/wet-surfaces.md): wet cars, glass, concrete and metal beside the road
- [references/performance.md](references/performance.md): what costs what, how it was measured

Lighting itself (real lights and their budget, light pools as lighting, bloom, exposure) is out of scope: this skill
covers what the water does with the light it gets.
