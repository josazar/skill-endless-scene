<!-- sub-skill of spline-endless-scene: read ../../SKILL.md first (shared rules, build order) -->
# Sub-skill: speed-fx (the cinematic feeling of speed)

**Use for**: "more speed", "make it feel fast", a cinematic or racing-game feel, motion blur, speed lines, a camera
that breathes, cuts between shots, film grain. **Status**: draft from two verified demos (an eased camera push on a
boulevard; speed lines, streaks, cuts and grain on a ride). TODO: a screen-plane snippet and a camera-rig snippet in
`scripts/`, tied to the shared clock.

Speed is read from the near layer first. Before any effect, check that the near rhythm exists (dashes, posts,
shadows, tufts at the verge: rule 5 of the main skill). Effects amplify it; they do not replace it.

## The effects, cheapest first

| Effect | How | Numbers that worked |
|---|---|---|
| Camera push | ease the camera along its view axis and back over a long cycle | 0.34 m over 14 s on a car shot |
| Rush pose | at rush: closer, lower, a small downward look, banking into turns | ~4 units lower, 10 closer, 1.5 deg down |
| Speed lines | a large plane moved onto a screen quad in the vertex stage (inverse projection x camera matrix), radial strands from the road's vanishing point, redrawn at a low frame rate | none over the hero or the sky band, out of the top 40 % of the frame |
| Near-prop streak | in the vertex stage, stretch the trailing half of props near the lens along the travel, scaled by rush and nearness | stretch capped at x2.4, `smoothstep(far, near, distance to camera)` |
| Speed particles | a few hundred quads wrapped in the vertex shader, one depth per quad so it stays whole | ~320 quads |
| Cuts | swing between shots with an ease, a small zoom punch at mid-swing, a decaying shake, a burst of speed lines; fast cuts only at high speed | 0.45 s swing, shake e^-6t, burst e^-3.5t |
| Film grain | a second screen plane: grain and a soft vignette, redrawn at the sprites' frame rate | grain cells >= 2 px |

## Rules

1. **Screen planes are never culled**: a big plane at the origin, moved onto the screen in the vertex stage; it can
   lay a translucent layer but cannot read the frame.
2. **Temporal AA eats fine patterns**: anything finer than ~2 px or changing every frame averages away. Size grain
   and dithers for it, and judge them at 1:1 on a capture taken after a few seconds of real time.
3. **Stretched halves reveal back normals**: face the normal to the eye in streak mode, or a sheen term goes NaN and
   the half turns black. Keep the shadow in the original shape (`castShadowPositionNode` = the unstretched position).
4. **A zoom punch and a smear must not peak together**, or the hero swells during a cut.
5. **Depth of field**: Spline's post-processing DOF blurred the whole frame evenly in tests (its focus units are not
   world units). Fake it per layer (a softer far card, a blurred near streak) until measured.
6. **Every effect reads the shared clock** (speed table, `rush`), so all of them rise and fall together.

## Verify

The same camera, the same travel distance, with and without the effect; a frozen frame at rush and at cruise; frame
intervals in a separate moving run.
