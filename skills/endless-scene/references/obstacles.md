# A rider who steers round the world

Once the hero may leave its lane (ride under a bridge, along a sidewalk, out to the edge of a deck), the world must
say where its solid things are, and the hero, the camera and the effects must all read the same list. Proven on a
skater who rides out to 24 m either side of the road between piers, lamps, guardrails, parked cars and yard props,
with 0 hits over the offline sweeps and in Play.

## The obstacle contract

- **Each block publishes its boxes** `[x0, x1, z0, z1]` in metres: the set piece in its piece frame (with its line
  offset, placed by the loop's one formula, [loop.md](loop.md)), the backdrop as a function of the visible range
  (`obstacles(x0, x1, reach)`), only for slots it actually draws. One reader rule for all: the rider, the camera
  collision, the weather cover.
- **Generate the boxes from the same settings as the meshes**, with a script, and swap the literal in one edit. Writing
  it found that poles were placed from another anchor than the layout assumed. Rerun it whenever a prop moves; a
  snapshot used by an offline check is refreshed at the same time.
- **Boxes follow the same map as the drawing.** Around a bend the cards were drawn through the bend's map while the
  boxes stayed straight: 4 m apart 30 m ahead. Port the map to JS and place the boxes through it.
- **A hash shared by JS and a shader is sin-free.** The classic `fract(sin(i * 12.9898) * 43758.5)` differs by up to
  0.91 between double precision in JS and float32 on the GPU (and again with a GPU `sin` at 2000 rad): JS and the
  shader disagreed on which slot held a tree. Use float32 multiply-adds and `fract`, copied in JS with `Math.fround`
  (they agree within 0.003), and test that both copies hold identical constants.
- **A faded card is not an obstacle.** Backdrop cards fade out near the eye (an alpha-test cut); a rider dodging a lamp
  the viewer cannot see looks wrong. `obstacles()` drops a card closer to `eye()` than its cut (lamps within 7 m, trees
  within 14 m on a 4-10 m and 8-20 m fade). The camera collision skips them too.

## Steering ahead of the boxes

What held, on a rider steered by keys with an eased yaw:

- **Look ahead by time, and close one side per box.** Each box ahead closes one side of the rider's lateral band,
  chosen once (by reachability) and kept while the box is in view; the slack bound tightens as the box approaches.
- **Merge close boxes.** Holding a key, the rider entered the pocket between a guardrail, a row of posts and a pier and
  grazed the pier. Join static boxes that overlap along the road when their lateral gap is under `2 x clearance + 1 m`.
  Consequence to tell the owner: beside such a merged run the rider stays on one side until it ends.
- **Commit early to long obstacles.** At a long guardrail the steering could reverse its chosen side when the
  guardrail's end came into view: add anticipation for boxes longer than 50 m (10 m more on the example).
- **Anticipate more above cruise speed.** At sprint speed (12 m/s) four overlap frames appeared near a narrow sign. A
  uniform increase broke other places; what held was extra look-ahead only for turns back toward the cruising line,
  `2 s x (speed - push max)`, capped at 4 m, with the long-obstacle rule taking priority.
- **Sweep offline before Play**: the real boxes plus a dense synthetic colonnade, the keys a player would press, speeds
  5 to 12 m/s and several seeds, from more than one start distance. Gate hits, frames on the hard clamp and the
  smoothness of the lateral motion (the step limit was loosened from +0.1 to +0.2 over the keys-alone baseline,
  recorded in the sim with its reason). Mutation-test each part of the dodge once: a part no mutation can fail is
  untested code; remove it.
- **Known edge**: when a card fades out mid-dodge, the rider releases its offset a little abruptly (a step of 1.74
  against a 1.71 limit at 12 m/s). Not seen in Play; listed, not loosened.

## Shadows and effects off the road

Contact and cast shadows multiply the ground everywhere, so they draw on the sidewalk and beyond; weather that covers
the road (rain under a deck, spray past the kerb) reads the same contract to fade or stop. Check each with the rider
held at a lateral offset under the set piece, in a debug frame that paints what is hidden in a loud colour.
