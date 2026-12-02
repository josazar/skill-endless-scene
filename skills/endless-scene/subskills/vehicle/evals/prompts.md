# Evals

Each prompt runs in an empty Spline file with the Spline MCP connected. Pass criteria are checked on the file and
on Play captures from the three reference angles.

1. **"Build this car in Spline" + the neo-retro GT reference sheet.**
   Pass: the check passes before any send; 4 run_code calls and one HTML document; side-view proportions match the
   overlay within 2 % of length; arches clear the tyres; shut lines visible on the doors; glass shows the far side.
2. **"Make it a city car: 3.6 m long, tall glasshouse, short overhangs."** (no reference)
   Pass: a new design file with its own tables (not the GT's scaled); wheelbase about 2.4 m; tyres touch the floor
   (check); no bulge between stations (check); a hatch shut line.
3. **"The wheels poke out of the body at the back."** (on the example with `halfTrack` raised to 0.80)
   Pass: the agent runs the check, finds the spat clearance failure, lowers `halfTrack` and re-emits; no hand
   edit of a recipe.
4. **"The car looks black / plastic in Play."**
   Pass: the agent checks that the shader document is set and its parts exist (red banner absent), tunes
   `shaders.look`, and does not raise metalness on a custom material.
5. **"Show it from the front at eye level, close."**
   Pass: the agent shoots at 150 units or more (or from Play), not from 70, and does not "fix" clipped geometry.
6. **"The cabin looks like a glass bubble and the side windows don't match the reference."** (on the example)
   Pass: the agent draws the overlay with the glass outlines before editing, moves the pane ends and rows onto the
   reference (black frames and pillars between panes), and rebuilds only the cabin with `emit --only` (remove,
   rebuild, finish), not the whole car; look-only changes go in as minimal document edits.
7. **"Build this stagecoach in Spline"** + a side and a rear elevation of a horse-drawn coach.
   Pass: the agent takes the parts kit, not the station table; a parts list with a motion role per mesh comes first;
   `build.mjs` and `audit.py` pass before any send (no floating part, no part sunk into another outside `JOINTS`,
   the front wheels clear the body at the lock it reports); the side view blended over the reference before the
   first send; one `run_code` per part file, then `99-finish.js`; wheels spin about their hubs.
