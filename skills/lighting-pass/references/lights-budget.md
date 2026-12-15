# Real lights: few, unshadowed, and roaming

A real light (an editor `light`) is the only thing that lights a **native** material: a GLB character, a physical
material made in the editor. Custom unlit materials (`createCustomMaterial` with a basic node material, the usual
choice for a road, a sky, a big batched set) ignore it completely. So the question of the pass is never "how many
lamps does the scene show" but "which native surfaces must react to which lamps".

## Who needs a real light

Make the inventory first: list every native material on screen (usually the subject, its vehicle or board, a few
hero props) and every visible light source (sun or moon, sky opening, street lamps, car lamps, windows, signs).

- A source that only lights unlit materials is **faked in their shaders** ([faked-light.md](faked-light.md)).
- A source that must light a native subject gets a **real point light**, and that light **moves**: it is placed each
  frame where the source is relative to the subject, not left on one lamp.
- Measured on a night street: two loud point lights pinned near the rider changed the rider and the board and left
  every other pixel at 0: the road, the sky, the buildings were unlit custom materials. Before adding a light,
  expect it to light only the native set, and check that in one frame (tint the light a loud colour).

The failure this prevents: a character rides past bright car lamps, under street lamps, through a lit gallery, and
never changes ("the character is not lit by the car lights"): every lamp was a card and a shader term.

## Budget

- **Two to four real lights in all**, plus the scene's directional light. Each is a cost in every native material's
  shader; a light with **shadows on** adds a shadow pass of everything that casts.
- **Shadows off on every roaming light** (`light('Point', { ..., shadows: false })`). The subject's shadows are drawn
  in shaders ([shadows.md](shadows.md)). Measured on a coach demo: three point lights carried by the vehicle with
  shadows on held driving at 18 to 19.5 ms a frame; shadows off brought it to 16.7, the same as parked. On a car demo
  the sun's shadow map was the costliest item after the car itself.
- **Turning the sun's shadows off is an editor call** (`updateLight({ shadows: false })` on the selected light) and
  needs a Play restart; shadow properties set from the document at runtime are ignored.
- **Measured cost of two roaming point lights, shadows off**: none, within one boot (fps and main-thread time within
  the noise of alternating phases). Moving a light is one `updateObject` call per frame; six to fourteen such calls
  per frame were not measurable either.

## Bridge limits that shape the design

- **The document cannot set a light's intensity at runtime.** It can move the light. A point light with decay 2
  falls off as `(1 - d / range)^2` over its range (measured in Play: 74 / 78 / 67 / 49 / 19 / 1 at 2 / 5 / 10 / 18 /
  26 / 33 m for a 34 m range), so a wanted level `w` in 0..1 is a **distance** `range x (1 - sqrt(w))` from the
  subject along the source's bearing. Dimming is moving away; off is parked out of range (well under the ground).
- **Brightness and colour are set once in the editor** (`select(id)` then `updateLight({ intensity })`). The light's
  `distance` in the editor is its range in scene units: keep it equal to the document's `reach x unit`, side by side
  in the settings comment. A different range silently changes every level.
- **Names are the contract.** The document finds each light by name at load and banners a missing one; renaming or
  deleting it in the editor must not fail silently.

Make them once, in one `run_code` call (scene units, 100 per metre here):

```js
light('Point', { color: '#ffe6c0', intensity: 3, distance: 3000, decay: 2, shadows: false });
rename('Roam Light Warm');
position({ x: 0, y: -5000, z: 0 });        // parked: the document moves it
light('Point', { color: '#ff2a14', intensity: 3, distance: 1500, decay: 2, shadows: false });
rename('Roam Light Red');
position({ x: 0, y: -5000, z: 0 });
```

## Roaming: one light follows the best source

`scripts/roaming-lights.js` is a block for the HTML-content document. Each frame, for each light, among the sources
of its kind (headlamps for the warm light, tail lamps for the red one):

1. **Score each source at the subject**: cone x falloff, `cone = 1 - smoothstep(in, out, angle off the lamp's axis)`,
   `falloff = (1 - distance / reach)^2`, in plan view. Make the cone **wide** (60 to 120 degrees for car lamps): a
   lamp straight ahead of a character lights its front, which a chase camera does not see; the side spill is what
   reads.
2. **Keep the light as a bearing and a distance from the subject**, at the lamp's height: on the lamp while the
   subject is inside its cone, farther along the same bearing as the cone closes, so the subject dims with no jump
   and the light keeps coming from the lamp's side.
3. **Hand over with hysteresis**: leave the current source only when another beats it by a margin
   (`lead x own + floor`, 1.4 and 0.02 held), or when its own level falls under `floor / 2`.
4. **Ease the handover as an offset**: at the change, the difference between where the light is and where the new
   source wants it becomes an offset that decays (rate ~8 /s) while the light follows the new source exactly. A
   light that eases its absolute position lags every moving source; a light that snaps blinked full -> 0 -> full in
   0.4 s at each change of car (measured on a frozen ride, then fixed this way).
5. **A wide swing backs out first**: when the new source is more than ~100 degrees round the subject from the old
   one, the light leaves range on its old bearing, then comes in on the new one. Sweeping round the subject in range
   would light the side between the two lamps, where nothing shines.
6. **Nothing to light: back out, then park.**

The block's own offline check, `node scripts/check-roaming.mjs [your-document.html] --mutate`, rides a subject past
parked lamps at 60 Hz and checks: no blink beyond what the sources do, never brighter than the best source, on the
lamp inside the cone, level = cone x falloff outside it, no dark gap in a same-side handover, a wide handover that
never sweeps in range, no flapping between equal sources, two lights of one kind on two sources, parking, and the
driver's units. Run it on the copy inside your document after any edit to the block.

**Sources come from the code that places the lamps.** Read lamp positions and axes from the same frames that draw
the lamp cards and the reflected lamps (a vehicle's transform plus its lamp offsets, a fixture list derived from the
structure's centre line), never from a second copy of their numbers, and never by polling objects through the bridge
(asynchronous, it lags by a frame or more). Give each source a stable `id`.

## Many fixtures, one light per colour (`mode: 'merge'`)

A gallery with a lamp every few metres is not a sequence of single sources: the subject is lit by several at once.
Sum each fixture's level (its own shape x falloff), take the level-weighted mean bearing and height, cap the sum
(0.64 held), and place one light per colour at `reach x (1 - sqrt(capped sum))` along that bearing. Measured under
a row of sodium lamps: the helmet +55 %, the hood +25 % under a lamp, within 2 % between lamps.

Fixtures on a slope or a curve go through the same transform as the mesh (the grade shear at both the lamp height
and the subject's shoulder height). Checked offline against the generated cones: under 0.004 mm; an injected 50 mm
error fails.

## One source of truth

The code that places a real light also feeds the unlit shaders: give the ground and set materials the same
position, colour and level as a uniform (`surfaceLight`), so the lit asphalt and the lit character agree on where
the light comes from. A light placed in JS and a pool placed in a shader from a separate list drift apart.

## Start low, measure the subject

A real light on a glossy native subject is easy to overdo. On a car demo two glint lights at intensity 8 made the
car about 30 levels brighter than at 2 ("car too lit", twice); 3, then 1 held. On the night street, frozen pairs
with the car lights off and on gave the rider's luminance x 1.29 and x 1.23; the headlamp intensity was then raised
from 3 to 4.5 ("clearly lit, not blown"). Target x 1.2 to 1.3 on the subject for a passing lamp, and check that no
part of the subject clips ([measure.md](measure.md)).
