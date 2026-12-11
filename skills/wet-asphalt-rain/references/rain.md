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

## Drops off a body (`rain.body`, needs `WET_SUBJECT.capsules()`)

`count` quads shared between the capsules by weight (`WET_SUBJECT.splash`, overridden by `body.weights`). Each life
cycle a drop is reborn on its capsule's surface where it faces up or toward the light, pops off (`speed`, `pop`),
flies a short arc with drag that leaves it behind the moving subject, and is drawn as a sharp dot or dash.

The tuning that held, in the order it was asked for: smaller (`size` [0.0025, 0.009] m with
`sizeBias` 2: most small, a few fat), lower (`pop` 0.12, peak rise 2-4 cm), shorter (`life` 0.07-0.16 s), fewer on
the head (weight 0.4 against 1.4 on the torso).

## Lens drops

Left out. Screen-space drops (cells of fake lenses) were built and then switched off on review: they
"feel odd" over a third-person view. Add them only when asked.

## Budgets and cost

- Streaks + splashes under ~12 000 quads (`check.mjs`); spray 2 x (rear + front) per wheel; body 700.
- Hiding each rain layer, or all of them, moved GPU use by 0-5 points (noise) and the main thread not at all.
- `WET_RAIN.set({...})` rebuilds the materials with settings changed, no restart; counts need a restart.
- The rain leans with `core.grade` (falls straight down in the world, so uphill in the flat ground frame).
- Debug: `rain.debug: true` paints streaks magenta, splashes cyan, spray orange, body drops green, opaque. When the
  status line says "rain ok" but a layer does not show, this view is the proof it draws.
