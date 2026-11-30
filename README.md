# Turn an empty Spline scene into an endless cinematic ride

A 3D design and 3D animation skill for Claude Code, Codex and Gemini CLI (any agent that reads `SKILL.md`), with
the Spline MCP connected.

![A silver GT racing down an endless garden boulevard at 200 km/h, with speed lines, built in Spline from code](skills/spline-endless-scene/examples/gt-endless-boulevard.jpg)

The camera and the hero stay put while the world loops past them: the near ground strobes by, the middle distance
sweeps across, and a painted horizon barely moves. The agent builds it all from code and image sprites, and the
result is an editable Spline file you can open, rework by hand and publish as a 3D website.

One `scene.json` describes the shot (a speed table, the camera, the fog, then the parts you want); a composer checks
every number and writes the `run_code` recipes and one scene document driven by a single clock. "Scripts checked
offline" means every recipe and the document run against stand-ins of Spline before anything is sent; the look
itself is still judged in Play.

| Sub-skill | Builds | State |
|---|---|---|
| [road](skills/spline-endless-scene/subskills/road/SUBSKILL.md) | an endless street or highway under a parked car, straight or with S-bends, with a vehicle anchor | verified in Play |
| [vehicle](skills/spline-endless-scene/subskills/vehicle/SUBSKILL.md) | a procedural car from a reference sheet, with brushed-metal, glass and LED shaders, on the road | car verified; on the road: early |
| [ride](skills/spline-endless-scene/subskills/ride/SUBSKILL.md) | a treadmill landscape for a rider or runner: path, scrolling banks, dressing, a speed table | method verified; scripts checked offline |
| [horizon](skills/spline-endless-scene/subskills/horizon/SUBSKILL.md) | skylines, ranges and skies as textured cards that turn with the road | method verified; scripts checked offline |
| [sprites](skills/spline-endless-scene/subskills/sprites/SUBSKILL.md) | 2.5D cut-out characters, trees and props from generated images, keyed and laid out by script | method verified; scripts checked offline |
| [speed-fx](skills/spline-endless-scene/subskills/speed-fx/SUBSKILL.md) | speed lines, camera push, rush pose and cuts, film grain | method verified; scripts checked offline |

| ![A felt cyclist with a lantern riding an endless knitted path toward a glowing windmill at night, speed lines at the rush](skills/spline-endless-scene/examples/ride-windmill.jpg) | **An endless ride.** A cut-out rider made of sprites pedals down a treadmill path. The knitted banks recycle under the fog, the windmill stays put, and speed lines come in with every rush. The demo the ride, sprites, horizon and speed-fx sub-skills were drawn from, captured in Play. |
|---|---|

**Try it:** "Build an endless ride in Spline: a cyclist on a winding path through soft hills toward a windmill at
dusk, chase camera, and make it feel fast."

## Install

```sh
npx skills add josazar/skill-endless-scene
```

Or copy this folder into your agent's skills folder: `~/.claude/skills/` (Claude Code), `~/.codex/skills/` (Codex),
`~/.gemini/skills/` (Gemini CLI). Then connect the Spline MCP and open a Spline 3D file. The checks need Node.js 18+.

[How it works](skills/spline-endless-scene/SKILL.md) · [Open Spline](https://spline.design/?utm_source=github&utm_medium=readme&utm_campaign=spline-endless-scene)

MIT licensed. See [LICENSE](skills/spline-endless-scene/LICENSE).
