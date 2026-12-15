# Reflections

No reflection probe, no screen-space reflection, no mirrored copy of the scene. The road's fragment shader builds
the reflected ray (from the camera, off a normal tilted by grit, rings and wind, jittered by the roughness) and asks
two questions: what does this ray see in an analytic world, and does it hit one of the subject's capsules.

## The analytic world (`road.sky`, `road.sky.env`)

`skySample(dir)` returns, in order of drawing:

| Layer | Settings | Reads as |
|---|---|---|
| Sky gradient, clouds with lit edges and dark cores, blue gaps, haze at the horizon | `horizon`, `zenith`, `cloud*`, `blue*`, `haze`, `hazeTop` | the overcast in every puddle |
| Occluder band | `occluder: [colour, from, to]` elevation | the city hiding the low sky: darks for the water to carry |
| Side decks with ribs | `env.decks`, `deckH`, `deckW`, `beams` | elevated roads along both sides |
| Crossing bridges with lamps | `env.bridges`, `bridgeEvery`, `bridgeW`, `bridgeH` | an overpass every N m |
| Towers, poles, lit windows | `env.towers`, `towersOther`, `towerMax`, `towerLit` | dark verticals against bright sky |
| Lamp rows | `env.lampEvery`, `lampLat`, `lampH`, `lampGain`, `lamp` | the warm streaks |
| Far lights, car lights, low windows | `horizonLights`, `cars`, `windows` | red, white and amber specks stretched by the rough water |

Everything scrolls with the distance, so the mirrored world travels with the road. Every length along x divides the
period (2890 m). The grade (`core.grade`, an endless descent) pitches the sky but not the ground-frame layers.

**When the scene has real lamps or decks**, match them in the shader: give `env` the same spacing, lateral offset
and height, and the same phase (the real objects must read `WET_ROAD.distance()`). A reflection that does not line up
with its object is worse than none. For one irregular structure (a curved overpass), trace the ray to its underside
plane and test a distance to its centre line in the shader; read its footprint from the block that builds it, never
a copy of its numbers. Give its underside the colour the real one shows in Play (sample a capture): a too-dark
mirrored soffit makes the puddles under it vanish ([water-model.md](water-model.md), "What makes a puddle visible").

**One sky for the backdrop and the water.** When the visible sky is a painted sprite or a storm shader, the road's
mirror samples the same function with the same clock, azimuth and elevation (cloud drift, the bright opening). Two
copies drift apart, and clouds in the puddles move against the sky. Weather that lives in the sky (a lightning
flash, a cloud opening) then shows in the water for free.

**Lightning before thunder.** Draw the flash as a diffuse glow inside the clouds in that shared sky function (thick
cloud glows, thin cloud lets it through as a rim), so every puddle flashes with it (+24 levels on the sky read
clearly). Schedule the thunder from the same queue as the flash: the sound plays at flash time plus a distance
delay, never before; a load check refuses a delay under ~0.3 s.

**In a bend, trace in world space.** On a straight road the shader's road coordinates (u = x + distance, z) and the
world agree. In a curve they do not: reflected lamps traced in the bent coordinates landed 2.4-3 m off their real
axes. Project one world ray into each reflected object's own frame (its transform, grade included) and test there.
Offline, shoot ideal reflected rays at the real lamp positions from a few eye positions and stations; a shift of a
few centimetres in one lamp must fail the test.

**Other objects in the water (parked cars, a lead vehicle).** An oriented footprint box plus a cabin box per object,
lamps projected at both ends, everything read from the recipe that builds the mesh (centres, half sizes, lamp
offsets), never typed again. A test compares every lamp centre in the shader with the mesh recipe; a few-cm mutation
must fail. Fixtures along a structure (lamps under a deck) come from the same centre line the structure is built
from, checked against sampled mesh positions.

**Measured cost**: switching the decks, towers, cars and windows off one at a time moved GPU use within noise. The
mirrored world is not where the road's cost is.

## The subject's capsules

Up to 16 capsules (`road.subject.max`) from `window.WET_SUBJECT`, refreshed each frame into uniforms. For each,
the shader finds the closest approach between the reflected ray and the segment; coverage is a soft step on the
radius, with an edge that widens with the ray's length (`softGrow`) and with the roughness (`rough.subjectSoft`).
The nearest covering capsule gives the colour: its albedo under the sky light x `subject.light`. The result goes
into both the film and the water reflections, so rough water smears the subject like a lamp.

- Coarse on purpose: a soft coloured shape that moves with the subject. Sixteen capsules are enough for a person
  and a board.
- Colours are sRGB albedos as the subject reads under the scene's light (sample flat areas of a Play capture,
  brightened a little for the rain light): estimates, not texture reads.
- A GPU pair with and without the subject's reflection was inside the noise (drift between repeats 32 points).

## Shadows in the road (`road.shadow`)

The road is unlit, so no engine shadow lands on it. Three terms multiply its base colour and, with `reflect` 1,
its reflections too:

1. A wide soft ellipse under the subject's footprint (`length`, `width`, half sizes in m), oriented by its heading.
2. With wheels: a tight super-gaussian core under the wheelbase and a spot per wheel (`core`).
3. The cast shadow: each capsule that casts (`WET_SUBJECT.cast`) projected along the light onto the plane through the
   road point; the edge softens with the distance toward the light (`soften`), so feet are sharp and the head soft.
   The light is `WET_SUBJECT.light()` when it returns one, else `cast.light`.

At strength 0.5 the cast shadow did not read on a dark wet road; 0.9 does. Debug: `road.debug: 3` paints it green.
