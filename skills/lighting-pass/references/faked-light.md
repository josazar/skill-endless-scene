# Light faked in shaders

Everything that is not a native material gets its light from its own shader: ground pools, lamp cones and beams,
glints, glowing windows, lit air, fog. It costs arithmetic, not lights, and it can be shaped exactly. The rules
below are each the fix of a defect seen in Play.

Unlit custom materials (`MeshBasicNodeMaterial` from `createCustomMaterial`) reach the screen **unencoded**: compute
in linear light, then encode to sRGB in the shader
(`mix(c * 12.92, 1.055 * pow(c, 1 / 2.4) - 0.055, step(0.0031308, c))`). Check it once with a frame where the
material outputs the background colour: it must vanish. Skipped, every faked light reads too dark and too saturated.

## One key direction

Pick the scene's key once (a sun, a break in the clouds, a moon) as one bearing and elevation in the settings, and
derive every term from it: the sky's glow and silver cloud edge, the forward lobe of the air, the side light on wet
metal and glass, the direction of the subject's cast shadow, the real directional light. When the user asked for
"less white" in a stormy sky, the fix was the opening's gain (1.75 -> 0.94) and its bearing moved off centre, every
term together. Two terms with their own copy of the direction give light from two sides at once.

## Light that touches one material only

A light term is masked by the material it lights, **never added after the materials are mixed**. An amber pool
under each deck lamp was added on top of the finished ground: puddles and asphalt then read the same (64.9 vs 62.9)
and the puddles vanished under every lamp. Fixed with `pool * (1 - water)`: the asphalt takes the pool, the water
shows the lamp mirrored instead (puddles 9 to 14 levels darker than the lit asphalt). The same holds for any pair:
a lamp wash that lights a wall but not its window glass, a key that lights the road but not the sky's reflection in
it. The water model itself (film, puddles, the mirror) is the `wet-asphalt-rain` skill's.

## Pools, cones and beams

- **Anchor every beam at its lens, measured on the texture or the mesh.** A lamp cone anchored at the lamp sprite's
  edge put its apex 0.37 m past the lens; it read as a slab beside the lamp ("the lights that start from here look
  weird"). Measure the lens centre on the atlas, start the beam there.
- **A truncated cone, not a point**: the beam leaves the globe's rims (top half-width ~0.13 x the lamp's width,
  widening ~0.36 m per metre down), fades in over ~0.25 m under the lens, has its own opacity, and a round glow sits
  on the lens. Then **soften the shoulders**: feather the upper edges and cut the secondary spill; a beam with hard
  shoulders reads as a solid cone.
- **One runtime mesh for every beam, halo and shaft**, following the structure that carries the lamps (one draw
  call, moved with the structure's transform, never one object per beam). The fixture centres come from the same
  centre line the structure is built from; an offline test compares them with sampled mesh positions (within 1 mm
  held; a 100 mm mutation must fail).
- **Ground pools from an atlas**: bake the pools' positions and occlusion once into a small linear canvas atlas the
  ground shader samples, rather than looping over every lamp per pixel.
- **A first pass of warm pools overwhelms the surface**: reduce the broad wash, keep a tight pool, and add a few
  cool accents; measure the median of the ground and the subject before and after ([measure.md](measure.md)).

## Glow: lamps, windows, lamp heads

- **Lamp-style bloom on a card**: a round falloff, `exp(-9 r)` core plus `exp(-3 r)` skirt, colour from white-hot to
  the lamp's tint by `exp(-7 r)`, reaching zero before the card's edge. A box-distance halo cut by its card read
  "too square".
- **A pane inside its halo**: two transparent meshes have no fixed draw order, and a dark pane appeared inside a
  bright halo. Hide the editor pane in Play and draw the lit glass in the same card.
- **A lamp that responds** (a brake lamp): its level follows the cause (deceleration, fast up, slow down), a halo
  quad in the lamp's plane and wider all round, visible only from behind that plane, strength with the square of the
  level. Faint while cruising, wide under hard braking.
- **Lens streaks**: camera-facing additive quads on each lamp, scaled by viewing angle and distance, depth-tested
  (so a wall hides them), a fine core and a broader sleeve; white lamps weaker than red ones. No full-screen pass.

## Blending

**Additive clips to white on a pale ground**: an orange flame or spark over a light floor read white; normal
blending with a saturated colour stays orange. Additive is right for a glow over dark surfaces (a halo on a car
body, a lamp at night). Check the clip in a capture: the share of pixels at 255 in the effect's region.

## Glints and highlights: check the threshold can be reached

A highlight term with a cutoff above the most its input can reach never fires: a wet-stone glint used a cutoff of
1.15 on a value whose theoretical maximum was 0.476, and showed no pixel while it still cost shader time. Work out
the input's maximum (or read it in a debug view) before choosing a cutoff; a test that computes it catches the next
change.

## Fog, haze and lit air

- **Fog follows the distance curve the scene already uses**, and every custom material carries it. A material with
  `fog = false` stands out of the mist at mid distance.
- **Fade to what the background shows, not to the fog colour.** A far elevated road fogged toward the road's fog
  colour plus a blue shaft term became a light grey-blue, lighter than the teal city painted behind it ("too
  greyish"). Removing the fog then left it crisp and neutral, "pasted on". What held: no haze under a start distance
  (50 m), a share of the scene's curve growing to full by 130 m, fading to the colour the background shows **on
  screen** (sampled from a capture), with no shaft term. Turning the old fog back on at a quarter was not the answer.
  Measured: the far ramp went from 61,61,57 (contrast 34) to 64,72,71 (contrast 25) against its surroundings at
  71,85,87 (contrast 23).
- **Measure one term at a time** before changing any: on that grey veil, only the distance fog mattered; the grazing
  lift, the local veil, the light-in-rain mesh and the rain streaks each changed nothing.
- **Never fog a large layer to 1.0 in front of a skyline that still shows**: it reads as a flat pale block. Cap the
  layer's fog below 1 (0.8 held) and hide its recycle or its far end with a dithered dissolve by distance; painted
  backdrops do not hide 3D geometry behind them.
- **A light that must hold in fog fades by opacity** where its support is gone, never by mixing to the fog colour:
  tone mapping makes the two colours disagree (dark squares on the sky).
- **Lit wet air**: height-dependent extinction from both ends and the midpoint of the eye-to-surface path; a
  peak-normalised Henyey-Greenstein lobe toward the key so the air brightens looking into it; soft wind-driven
  patches of low mist on the ground; moving density inside shafts and cones. All local shader terms, no ray march.
- **Rain and spray that catch the light**: per-vertex incident light from the few nearest sources (six vehicles and
  four lamp heads held), picked on the CPU each frame, with a forward-scattering lobe toward the camera. The rain
  layers themselves are `wet-asphalt-rain`'s.
