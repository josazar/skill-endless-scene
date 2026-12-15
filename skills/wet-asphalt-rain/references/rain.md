# The rain

Four layers in `blocks/rain.js`, settings `rain.*`. Each is one CustomMesh of quads whose seed rides in its vertex
positions (raw bounds of +-1e5: never culled); the vertex stage places every quad, and writes `positionPrevious`
one frame back along its own velocity so temporal AA sees the motion. No CPU work per particle; the frame loop sets
a few uniforms.

## Streaks (`rain.streaks`, 1-4 nested volumes)

A box around the camera (`box`: along the view, up, across, in m), pushed ahead of the view by `ahead`, resting on
the ground. Particles wrap toroidally inside it. Each streak is stretched along its velocity relative to the camera
(fall `fall` m/s, `wind`, a small `sway`, minus the ride speed), length = speed x `shutter`.

- Ride speed alone (7 m/s) made the streaks fan out from the vanishing point. `wind` [4, -3.5] cancels part of the
  ride and adds a sideways slant; `shutter` 0.08-0.12.
- Width clamped to `minPx` device pixels, alpha cut by the same ratio: thinner streaks vanished under temporal AA.
- `glint`: a share of streaks catch a light (x gain). Streaks fade out by `fog` [from, to] m and in by `near`.
- Defaults: near 900 (box 12 x 8 x 12 m), far 1500 (70 x 22 x 60 m), scaled by `amount` 0.6. In testing the rain was
  turned down four times ("less rain") from 3500 + 6000: start low.

## Ground splashes (`rain.splashes`)

Short-lived quads snapped to the ground in an area ahead of the view (`area`: from, to m ahead, half width), any
heading (the camera may orbit), flowing back with the road. Each draws a faint spreading ring and `drops` flecks on
parabolas, each a short dash along its own velocity. A first design (ring arc + rising walls + two drops) read as
frowning faces on the road. A far splash keeps 4 px.

## Wheel spray (`rain.wheels`, needs `WET_SUBJECT.wheels()`)

Quads hold dice and a code (wheel, droplet or mist). Each droplet is launched from just behind and outside its tyre's
contact (`behind`, `outset`, `tread`), rises by a share of the ride speed (`up`, front wheels `frontUp`), keeps part
of it (`keep`), fans sideways (`fan`), slows by linear drag (`drag`) and falls; drawn as a streak along its velocity
relative to the subject (`shutter`, at most `maxStreak`). Mist puffs ride in the wake. Spray fades in with speed
(`speed` [start, full] m/s), stops in the air (`air()` > 2 cm) and bursts on landing (`landing`). Defaults are sized
for small wheels (4 cm tread); a car wants `tread` ~0.2, bigger `drop` and `mistSize`.

- **Wheel contacts every frame, from the solved pose.** `WET_SUBJECT.wheels()` is read each frame; it must return the
  contacts the subject's own code just computed. A position polled from the scene (an asynchronous object lookup at
  10 Hz) sat 14-19 cm off the wheel and jumped 19-28 cm at once in turns, so the spray stuttered and bounced; riding
  straight it was exact, which hides the bug. The same goes for the heading: a polled `rotation.y` is wrong while the
  body rolls. Keep a poll only as a fallback when the subject publishes nothing.
- **Under a cover** the spray takes a ground factor (none under a deck, a share past the kerb): see
  [cover-and-runoff.md](cover-and-runoff.md).

## Drops off a body (`rain.body`, needs `WET_SUBJECT.capsules()`)

`count` quads shared between the capsules by weight (`WET_SUBJECT.splash`, overridden by `body.weights`). Each life
cycle a drop is reborn on its capsule's surface where it faces up or toward the light, pops off (`speed`, `pop`),
flies a short arc with drag that leaves it behind the moving subject, and is drawn as a sharp dot or dash.

The tuning that held, in the order it was asked for: smaller (`size` [0.0025, 0.009] m with
`sizeBias` 2: most small, a few fat), lower (`pop` 0.12, peak rise 2-4 cm), shorter (`life` 0.07-0.16 s), fewer on
the head (weight 0.4 against 1.4 on the torso).

## Mist trail in a carve (recipe, not in the blocks)

A faint vapour trail left at the outside wheels while the subject moves sideways (a carve, a drift). Built and tuned
in a full scene; not part of `blocks/rain.js`. What held:

- **Trigger on the lateral rate**, not on the forward speed: level = smoothstep(~0.35, ~2.2 m/s, |d lateral / dt|),
  rising fast, falling slower, x the cover's ground factor. Riding straight: nothing.
- **Air gate above the carve's own lift.** A rolling board rises 2-3 cm in a carve; an `air()` gate at 2 cm killed
  every carve. 8 cm worked; the trail then drops within ~0.15 s of a real take-off.
- **Emission records on the CPU**: a ring of N records (one per life / N seconds) holding the outside wheel's contact
  of each axle and the level at that moment, read each frame from the solved pose; each frame every record's x flows
  back with the road (`x -= v dt`). One pooled mesh (records x puffs), each quad reads its record by index and rolls
  its own dice (rear or front wheel, delay, drift, size, life).
- **Short, ahead of the camera**: life x ride speed must end well before the chase camera (1.2 s at 8 m/s = 9.6 m,
  past the camera and over the lens); life ~0.35-0.8 s plus a fade before the near plane (1-2.5 m).
- **Not exhaust**: a smooth round plume read as exhaust. A forward carry (0.2-0.6 of the speed, slowed by drag:
  a short fan, not a tube), flattened puffs (~0.6), two octaves of lumpy breakup, a cool pale tone at low alpha
  (~0.2), never white.
- **Fade where it meets the ground** (over ~0.1 m): a card cut by the road shows a hard line.
- Settings frozen, computed values in their own namespace, a load check of the computed values a few seconds in
  (anchors present, level finite). Cost measured nil (one draw call).

## Spray behind other vehicles

- **Hang it on each vehicle's own frame and footprint**, read from the function that builds or moves the vehicle (a
  JS twin of its GPU motion, tested equal to it). A swapped length / width put the spray 0.4 m behind the centre and
  half a vehicle length wide; a test of the anchor against the asset catches it.
- **Many emitters, few slots**: one pooled mesh whose N slots are given each frame to the N emitters nearest the eye
  (vehicles, drains, manholes). Never one object per emitter.
- Heavy vehicles: larger puffs and more of them than cars.

## A plume reads by contrast

Spray, mist and steam read only against what is behind them. A grey tone near the background stays invisible
whatever the opacity: steam added 2.4 levels at 5x opacity; truck spray vanished against the sky. Change the tone
first (pale, lit by the scene's lamps), then the opacity; measure plume minus background on a capture.

## Rain that catches the light

- Rain and spray read when **backlit**: give the streak vertices an incident light from a few sources near the
  camera (the CPU picks the nearest N lamps or vehicle lights each frame and passes them as uniforms), weighted by a
  forward-scattering lobe toward the camera (a peak-normalised Henyey-Greenstein term). A streak in front of a lamp
  glows; one beside it stays grey. Per vertex, never per pixel.
- Where those lights come from is lighting, not water: out of this skill's scope.

## Gusts

- A gust is a front travelling with the air: an envelope `exp(-((x - front) / width)^2)` that adds a push to the
  rain's velocity, and the same field drives everything else the wind moves (trees, steam, spray). Two wind models
  disagree on screen.
- **Size it by the lean it adds**, not by m/s: at strength 1 the first push added 2-3 degrees of slant and nobody saw
  it; about 6 degrees more read. Work out atan(push / fall speed) on the streaks' relative velocity before tuning.

## Lens drops

Left out. Screen-space drops (cells of fake lenses) were built and then switched off on review: they
"feel odd" over a third-person view. Add them only when asked.

## Budgets and cost

- Streaks + splashes under ~12 000 quads (`check.mjs`); spray 2 x (rear + front) per wheel; body 700.
- **One mesh under 60 000 vertices**: Spline refuses a bigger CustomMesh in Play. A quad is 4 vertices, so a layer
  stays under ~15 000 quads; `rainCheck` refuses more at load.
- Hiding each rain layer, or all of them, moved GPU use by 0-5 points (noise) and the main thread not at all.
- `WET_RAIN.set({...})` rebuilds the materials with settings changed, no restart; counts need a restart.
- The rain leans with `core.grade` (falls straight down in the world, so uphill in the flat ground frame).
- Debug: `rain.debug: true` paints streaks magenta, splashes cyan, spray orange, body drops green, opaque. When the
  status line says "rain ok" but a layer does not show, this view is the proof it draws.
