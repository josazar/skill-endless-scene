# One period for the whole world, and big set pieces on it

An endless scene grows in blocks: the road, then an overpass, traffic, weather, a backdrop, sound. Each block loops,
and each was written at a different time. The seams, pops and drifting parts all came from two blocks that disagreed
on where the loop is. Proven on a skate ride built over several days with eight blocks in one document (road, rider,
weather, an overpass with a bend in the street, backdrop, screen effects, events, sound): one loop of a few hundred
metres, five loops per road wrap.

## The period

- **One period `P` for every block.** The road's distance wraps at a whole multiple of it (`W = 5 P`); every other
  block repeats on `P` or on a divisor of it. Decide it before the second block exists.
- **Every repeat length divides the wrap**: lamp spacing, joints, dashes, and every noise along the travel. A hashed
  noise whose lattice repeats every 289 cells, sampled at `x * k`, repeats on the wrap only if `W * k / 289` is whole.
  Check them all at load and banner a failure: a scale that broke it was caught by that check on its first rebuild,
  and would have shown as a seam at the wrap minutes into the ride.
- **One placement formula.** A piece's local `x` maps to the world by `x_world = x - ((d + phase) mod P)`, with `d` the
  ride distance. When the piece's line carries an offset `o` (a helper `xAt(d) = o - ((d + phase) mod P)` gives the
  world x of local 0), every list derived from the line (obstacle boxes, lamp stations) already includes `o`, and the
  formula above places them. Written once as `x + xAt(d)`, it put every pier `o` metres ahead (200 m) and a camera
  collision silently tested nothing. Unit-test it on one known box (P 600, phase 150, d 1000: local 320 lands at
  -230) before any Play run.
- **Publish the contract synchronously.** A block that others read publishes `{ period, phase, line, width, xAt, ... }`
  on `window` at the top of its start function, before its first `await`. Published after two awaits, it arrived after
  the road had built its shader, so the road always used its own fallback copy, and every shape change needed a hand
  copy (three sends). Delete a fallback copy once the live contract is read: it only goes stale.
- **One clock, published.** The road integrates distance once (shared rule 3) and publishes the clock as a function
  (`time()`, `distance()`). A block on `performance.now()` kept moving under a lab freeze, and skipped the road's step
  cap after a stall (traffic jumped). In a lab, `performance.now()` counts from the editor page load, not from the
  boot: time a lab hook from a value read at boot.
- **Wrap a clock only at a whole number of what it drives.** `clock % 1000` on a wind offset, a sky texture offset
  and cloud noise gave a visible pop every 10 to 17 minutes. Wrap at a common multiple (`289 x 20`), or only while
  the effect is off (speed lines wrapped only while their level is near 0).
- **A bend inside the loop is one function.** A set piece that bends the street (a quay turning about 40 degrees over 70 m)
  is one map from ride distance to frame, used by the road shader, the backdrop stations, the camera look-ahead, the
  weather cover, the projected lights and the obstacles; its JS twin is checked against the shader's numbers. Copies
  of its constants in another block (a cover typed twice, obstacles left straight while the cards bent: 4 m apart at
  30 m ahead) are the next defect.

## Big set pieces (an overpass, a bridge, a crossing)

One copy of a large piece is enough when it is longer than what the fog shows: it jumps back by `P` while out of view.

- **Choose the phase by numbers, from the camera.** To make a piece enter from the right at Play start, compute where
  its curve meets the frame edge with the eye, aim and half fov (it entered about 72 m ahead, at 0.15 to 0.30 fog),
  then look. A phase picked by eye cost a capture budget.
- **Cap a big layer's fog under 1, and dissolve its jump.** A layer fogged to 1.0 in front of a painted skyline that
  still shows reads as a flat pale block at the horizon. Cap it (0.8, the same cap as the backdrop's own far sprites)
  and hide the recycle jump with a dithered dissolve over the first 40 m after it.
- **A far piece fades toward what is behind it, not toward the fog colour.** The deck of an elevated road mixed toward
  the road's fog colour plus a light shaft term: a grey veil the owner removed; with no fog at all it then read crisp
  and pasted on in front of the hazy city. What held: no haze under a start distance (50 m), then a share of the
  street's own fog curve (0.7 of it, full from 130 m, never above the street's), toward a tone measured on screen from
  the painted backdrop behind it. Before changing a fog, tint the candidate surfaces in loud colours: the "fogged" deck
  overhead was another block's surface with no fog at all.
- **Paintings never hide geometry.** A deck that ends at 400 m cut hard over a painted skyline ring at 300 m. Dissolve
  the piece's far parts by distance (a dithered fade over 260 to 330 m), and keep the fade's far end short of the
  piece's end as seen from the widest position the hero can reach.
- **Extend a leg at load instead of rebuilding.** The end of an exit leg showed in mid-air when the camera turned.
  Copy the leg's own chunk at load, a length that is a whole multiple of every repeat on it (pillars every 30 m, ribs
  every 4, joints every 20: a 59.9 m chunk), shift its UVs by the same distance so its shading continues, and move the
  end face. Check at load that the copy's first cross-section equals the leg's last (every point, 0 missing) and banner
  a mismatch: the check is the seam.
- **Keep every derived list in step.** Lamp stations, obstacle boxes and fixtures come from the same settings as the
  baked meshes (a script that regenerates them, a load check that compares a sample with the real mesh within a
  millimetre). A prop moved without rerunning it leaves an invisible obstacle and a visible prop nobody avoids.

## An endless descent (or climb)

- **Keep the ground frame flat; pitch the sky.** A constant grade (6 degrees) is a sky pitched up ahead by the grade,
  so the vanishing point sits below the true horizon. The road, the hero, the pieces and the camera stay level: no
  block has to change its maths.
- **Lean the verticals in the vertex stage**: pillars, posts and poles shear by `x -= y tan(grade)` in each set
  piece's material, with `positionPrevious` set to the same point (shared rule 7). Decks stay level with the road.
  Anything that tests a deck from below (a reflection, a rain cover) shifts its hit point by `soffit x tan(grade)`.
- **Falling things lean uphill in the flat frame**: rain falls along `(-v sin g, -v cos g)`. Small particles (splashes,
  drops) can keep flat-ground gravity: 6 degrees does not show at their size.
- Not covered: crests or a changing grade (the road's vertices would move and everything on the ground would follow).
