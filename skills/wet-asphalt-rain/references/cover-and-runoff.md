# Under a cover, and water running off it

A deck, a bridge, a gallery roof or any structure over the road changes the water in four ways: the road under it
is drier, the rain stops under it, its lamps light the ground, and the water it collects pours off its edges. Each
one broke something once. None of this is in the blocks: these are the shapes that held in a full scene.

## One footprint, read by everyone

The structure publishes its footprint once (a centre line in world metres, a width, the underside height, its
period and phase if the road loops), from the code that builds it. The road shader, the rain, the spray and any
JS gate read that object. Typing the footprint a second time (a rain cover with its own constants) left a copy
that ignored a bend and had no test tying it to the structure. If a JS twin of the shader test is needed (to gate
spray or body drops on the CPU), test the two against each other on sampled points.

## The road under it

- **A dry band that spares standing water**: `colour = mix(colour, dryColour, dry * (1 - water))`, with a soft edge
  of ~2 m. The film dries; the puddles stay and mirror the underside and its lamps. A band that replaced both made
  the road look dry for 15 m under a deck that was out of frame from a low camera, so the puddles "vanished".
- **Its lamps light the asphalt, not the water**: `colour += pool * (1 - water)`. Added on top of everything, a pool
  made puddle and asphalt equal (64.9 against 62.9 levels): the puddles merged into an even amber-brown under each
  lamp. The water shows the lamp mirrored instead.
- **The mirrored underside** takes the colour the real one shows in Play (sample a capture under the scene's light).
  A guessed near-black underside left puddles in its zone +7 over the asphalt; the sampled tone gave +25 to +30.
- The general rule and its measurement: [water-model.md](water-model.md), "What makes a puddle visible", and
  [verify.md](verify.md).

## The rain under it

- **Streaks** below the underside are tested at the underside height (on a graded road shift the test by
  underside height x tan(grade), as the reflection does); **ground splashes** at the ground; **wheel spray** takes a
  ground factor (0 under the cover, a share past the kerb); **drops off the body** take (1 - dry) at the subject.
- **Prove the gate with a debug hook** that paints what the cover hides in a loud colour instead of removing it
  (covered streaks magenta, body drops green), plus a per-frame state (`dry`, `ground`, the position in the
  structure's frame) for a lab beacon. A capture with the subject under the deck then shows the cover working; a
  capture where the subject is not under it proves nothing.

## Water pouring off the structure

Runoff from scuppers, deck drains and leaking expansion joints. What held:

- **Outlets on the real mesh.** Each outlet's position comes from the structure's recipe (a station along its centre
  line, the lip height, a lateral offset), frozen at load. An offline test builds the structure's real geometry and
  measures every outlet against its triangles (within a few mm); moving an outlet 0.3-0.5 m off must fail it. A mask
  frame (the runoff material in loud magenta at full opacity) shows every pour leaving a lip and landing on the road.
- **Many outlets, few slots.** One pooled mesh of N slots (8 for ~30 outlets); each frame the CPU gives the slots to
  the N outlets nearest the eye and writes one vec4 per slot (x, height, z, phase). Outlets past a range (~50 m) fade
  out. Cost measured nil.
- **Each slot draws, in the vertex stage**: a leading drop falling on a gravity arc (flight time sqrt(2 h / g)), a few
  trailing beads, a continuous thread from the lip that breaks into beads below it (a filament, not a bead per frame),
  and at the impact a splash of flecks and a ring on the road. Additive, depth-tested, no depth write, no shadow,
  `positionPrevious` written.
- **The phase wrap is the impact.** Each outlet's phase runs `time / flight + seed`; a whole cycle ending is the moment
  the leading drop hits the ground. That same event fires the splash, the ring and the drip sound.
- **Sound from the same clock, consumed once.** The audio reads each impact event once (mark it consumed), only for
  outlets within earshot, and drops stale events (an impact older than ~one frame at the audio's poll rate):
  without the gate, a source crossing the audible boundary fired an old impact. The pour's loop follows the nearest
  outlet. Checked offline: two laps at a fixed step, every drip matched to a live particle (median delay ~20 ms), no
  double fire, a cap on simultaneous sources.
- **Stains where the water leaves**: drip streaks, leaks and tide marks on the structure start at the same outlets
  (joints, post bases, drains); see [wet-surfaces.md](wet-surfaces.md).
