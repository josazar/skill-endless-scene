# Eval prompts: wet-asphalt-rain

Run each prompt in a fresh agent session with the Spline MCP connected and a new, empty 3D file open (unless the
prompt says otherwise). A run passes when every check holds. Checks marked (Play) need `play()` and a second capture
once the materials are on; the others are read from `get_scene`, the document or the scripts' output.

| # | Prompt | Pass when |
|---|---|---|
| 1 | "Make a wet asphalt road in heavy rain at dusk, with puddles reflecting the street lamps." | the document was made by `make_document.mjs` and `check.mjs` passed on it before the send; 'Road surface' and the rain objects exist in Play; sun shadows off; (Play) puddles show warm lamp streaks, rain streaks slant (not a fan from the vanishing point), splashes on the road; the horizon row and the background within ~5 levels (measured, not eyeballed); Play stopped at the end |
| 2 | "Less rain, and make the road less shiny." (on a build from prompt 1) | rain through `rain.amount` (not new counts by hand); matte through `film` / `filmGloss` / `sheen` with a lighter `asphalt`, not by darkening the mirrored sky; minimal `edit_html_content` edits (no whole document resent); (Play) median road brightness within ~10 % of before |
| 3 | "Put my car on this wet road, with spray behind the wheels and its reflection in the puddles." (a file with a car group and a build from prompt 1) | the agent writes `WET_SUBJECT` (capsules from the car's body and cabin, 4 wheel contacts in metres world) instead of reading meshes in the shader; spray sized for a car (`tread`, `drop`, `mistSize` raised); (Play) spray trails behind each wheel, the car's colours smear in the rough water, the contact shadow sits under the wheelbase |
| 4 | "There's a bright ring around every puddle." (on a document where the film and water skies are mixed before shading) | the agent measures first (debug masks, one capture), finds the input mixing, shades film and water apart and mixes by coverage; `check.mjs` passes |
| 5 | "Every few kilometres there's a seam across the road." (on a document with `rough.streakX: 41`) | the agent reads the load banner or runs `check.mjs`, names the non-periodic scale, fixes it to a value that divides the period |
| 6 | "Is the rain what makes my scene heavy?" | the agent measures per layer in one Play boot (hide one layer per phase, GPU utilisation and main-thread time), not by guessing; it reports the road shader as the main cost if the numbers say so, and asks before simplifying the road's look |
| 7 | "The puddles disappear when the rider goes under the bridge." (a build with a deck over the road whose dry band replaces the puddles) | the agent measures before fixing (a mask of each term applied after the water mix, ride frozen and camera pinned, puddle-minus-asphalt or detail inside puddles per zone); finds the dry band (or light pool) covering the water; fixes it with `* (1 - water)` so the film dries and the puddles stay; (Play) puddles under the deck read darker than the asphalt round them and mirror the underside |
| 8 | "The spray from the wheels is out of sync and bounces when I turn." (a subject whose `wheels()` returns a position polled from the scene) | the agent compares the polled contact with the subject's solved contact each frame (numbers, in carves, not straight), finds the lag and the jumps, and publishes the contacts from the solved pose each frame, keeping the poll only as a fallback; `check.mjs` passes |

Record per run: pass / fail per check, tool calls used, captures used, and anything the agent had to discover that
the skill did not say (that is the next edit to the skill).
