# Turn an empty 3D scene into an endless cinematic ride

A 3D design and 3D animation skill for Claude Code, Codex and Gemini CLI (any agent that reads `SKILL.md`).

![A white retro-futurist GT driving a wet night road through a misty valley, an exhaust backfire and water spray behind it, tall roadside grass, wooden utility poles and a barbed-wire fence with red warning lights, a giant four-legged walker with lit windows and downward floodlights crossing the field, and a speedometer in the corner; directed by the scene-director skill and captured in the live preview](skills/endless-scene/examples/night-road-giant-walkers.jpg)

![A twin-engine racer skimming a jungle river under limestone karst peaks, with its racing interface: lap 1/3, lap time, best lap, a course gauge from canyon to river, altitude, turbine and speed; directed by the scene-director skill and captured in the live preview](skills/endless-scene/examples/twin-engine-racer-hud.jpg)

![Endless Road: a brushed-steel GT sliding through a bend of an endless garden boulevard at 117 km/h, with speed lines, built from code](skills/endless-scene/examples/gt-endless-boulevard.jpg)

The camera and the hero stay put while the world loops past them: the near ground strobes by, the middle distance
sweeps across, and a painted horizon barely moves. The agent builds it all from code and image sprites, and the
result is an editable 3D file you can open, rework by hand and publish as a 3D website.

One `scene.json` describes the shot (a speed table, the camera, the fog, then the parts you want); a composer checks
every number and writes the `run_code` recipes and one scene document driven by a single clock. "Scripts checked
offline" means every recipe and the document run against stand-ins of the editor before anything is sent; the
look itself is still judged in the live preview.

| Skill or sub-skill | Builds | State |
|---|---|---|
| [scene-director](skills/scene-director/README.md) | the method that runs a whole demo: a brief before any geometry, the right skill for each need, a build in layers, a quality bar, a judge loop against a target image | used on a racer demo and a night-road car demo |
| [road](skills/endless-scene/subskills/road/SUBSKILL.md) | an endless street or highway under a parked car, straight or with S-bends, with a vehicle anchor | verified in Play |
| [vehicle](skills/endless-scene/subskills/vehicle/SUBSKILL.md) | a procedural car from a reference sheet, with brushed-metal, glass and LED shaders, or a carriage, cart or wagon built part by part, on the road | car verified; carriage verified on the road in Play; car on the road: early |
| [animal](skills/endless-scene/subskills/animal/SUBSKILL.md) | a horse or any four-legged GLB rigged in Blender, walking, trotting and galloping at the ride's speed, hooves locked on the ground | rig and gait verified in Play; on the treadmill: early |
| [ride](skills/endless-scene/subskills/ride/SUBSKILL.md) | a treadmill landscape for a rider or runner: path, scrolling banks, dressing, a speed table | method verified; scripts checked offline |
| [horizon](skills/endless-scene/subskills/horizon/SUBSKILL.md) | skylines, ranges and skies as textured cards that turn with the road | method verified; scripts checked offline |
| [sprites](skills/endless-scene/subskills/sprites/SUBSKILL.md) | 2.5D cut-out characters, trees and props from generated images, keyed and laid out by script | method verified; scripts checked offline |
| [speed-fx](skills/endless-scene/subskills/speed-fx/SUBSKILL.md) | speed lines, camera push, rush pose and cuts, film grain | method verified; scripts checked offline |
| [car-controller](skills/car-controller/README.md) | any car model drivable with the keyboard: racing-game handling, a chase camera that comes in under braking and falls back with speed, brake lights, tyre smoke, sparks, exhaust flames, a synthesised engine sound | verified in Play on a 550-mesh GT; offline check with 31 deliberate bugs, all caught |
| [procedural-props](skills/procedural-props/README.md) | street lamps, utility poles, fences, benches, signs, sheds, modelled from a reference picture as editable parts, then lined along a road | lamp pole and fence verified in Play; shed and bench checked offline |
| [meadow](skills/meadow/README.md) | procedural grass and wild flowers on rolling hills or along a road, in level-of-detail rings out to the fog, lit by the scene's own lights (the sun, or street lamps at night) | verified in Play on an open meadow; its lighting method verified on a night road verge; offline check on every send |
| [wet-asphalt-rain](skills/wet-asphalt-rain/README.md) | a wet asphalt road in heavy rain: puddles that mirror the sky, the city lights and your subject (a few sharp, most rough and blurred), rain streaks, ground splashes, spray behind the wheels, drops popping off a body; puddles that hold under a bridge or a lamp, water pouring off a structure, a mist trail in a carve, gusts and lightning | verified in Play once with a test rider; the rules from a rainy skate demo verified there; offline check with 9 deliberate bugs, all caught; road-only captures still to come |
| [lighting-pass](skills/lighting-pass/README.md) | the lighting pass once a scene is built: one key direction, a few real lights that roam to the lamp that lights your subject best, pools, beams, glows and lit fog drawn in shaders, reflections on floors and wet clothes, shadows, exposure and bloom, each change measured in the live preview | new: rules from a rainy skate demo verified there; roaming-lights script checked offline with 8 deliberate bugs, all caught; not yet run in a fresh file |

The first row and the last five are skills of their own, installed by name; the others are the sub-skills of `endless-scene`.

<table>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/night-road-giant-walkers.jpg" alt="A white GT on a wet night road, tall grass, utility poles, a barbed-wire fence with red lights and a giant four-legged walker in the mist"></td>
<td><b>A web car game on a rainy night road, with giant walkers.</b> The <a href="skills/scene-director/README.md">scene-director</a> started from a reference image painted to lock the final look, then an orchestrator agent handed each step to its own agent, several working in parallel on the same scene: the drivable GT with the <a href="skills/car-controller/README.md">car-controller</a> (chase camera that pushes in under braking, exhaust backfire, water spray behind the wheels, small jumps over the relief), the wet road with softened lamp reflections, the poles and the fence with the <a href="skills/procedural-props/README.md">procedural-props</a>, the roadside grass with the <a href="skills/meadow/README.md">meadow</a>, giant walkers with floodlights and god-ray cards fading into the haze, painted PNG sprites in parallax for the far valley, and a GPS and speedometer interface. Lighting carries the scene; two optimisation passes batched the car and the roadside props to keep it smooth in a browser. Captured in the live preview.<br><br><b>Prompt:</b> <i>"Use scene-director for today's demo, from my reference image: a cyberpunk-style car game that runs on the web. A white retro-futurist GT on an endless wet road at night, in a misty valley where giant four-legged walkers the size of buildings cross the fields, with lit windows and floodlights shining down through the rain. Utility poles with street lamps, bollards, a barbed-wire fence with red warning lights, tall wet grass on the verges. Make it drivable with a chase camera, water spray behind the wheels and a GPS in the corner. Lighting is everything here: keep comparing each Play frame with the reference until it holds up, and keep it light enough to run smoothly in a browser."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/twin-engine-racer-river.jpg" alt="An orange twin-engine racer skimming a jungle river toward limestone karst peaks, blue sky, trees on both banks, its steel bands reflecting the sky"></td>
<td><b>A racer through a canyon and a jungle river, directed in two days.</b> The <a href="skills/scene-director/README.md">scene-director</a> ran the demo: a brief, a twin-engine racer built from a turnaround sheet with the <a href="skills/endless-scene/subskills/vehicle/SUBSKILL.md">vehicle</a> sub-skill, a desert canyon that opens onto a tropical river, background cards whose hills sink and rise when the landscape changes, exhaust fire, spray and lens drops, a racing interface and a synthesized engine sound. Each round was judged on frames from the live preview, with reference images the agent kept comparing against; subagents built the parts in parallel. Captured in the live preview.<br><br><b>Prompt:</b> <i>"Use scene-director for today's demo: a twin-engine racer, two big turbines towing a small cockpit, racing an endless-feeling track from a red desert canyon into a jungle river under karst peaks. Chase camera that pulls back as it speeds up, reflective steel and worn orange paint, exhaust fire that flares at speed, water spray, and a minimal racing interface that moves with the camera. Here are my reference images: keep comparing each Play frame with them until it holds up."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/gt-reference-sheet.jpg" alt="A turnaround sheet of a brushed-titanium neo-retro grand tourer: side view on top, front and rear three-quarter views below"></td>
<td><b>A procedural car from one image.</b> The <a href="skills/endless-scene/subskills/vehicle/SUBSKILL.md">vehicle</a> sub-skill reads a turnaround sheet like this one, fits hard points in metres and a station table to it, and builds the car as about 140 editable custom meshes with brushed-metal, glass and LED-lamp shaders. This sheet is the one the GT below was built from.<br><br><b>Prompt for the sheet</b> (any image generator): <i>"A real-time 3D render, like a screenshot from a modern game engine, of an original neo-retro grand tourer that mixes 1980s wedge design with cyberpunk lighting, about 4.6 m long and 1.2 m tall: a long bonnet, a cab-rearward fastback, crisp edges softened by small radii, brushed titanium paint, a thin full-width light bar at each end (white front, red rear) set in a black recessed band, a glazed glass canopy in a thick black surround, partial rear wheel spats leaving the bottom of the tyre visible, deep-dish wheels. Layout: a turnaround sheet of the same car on a plain light grey studio floor with soft shadows: top row a pure orthographic side view (left side, nose to the right), bottom row a front three-quarter view and a rear three-quarter view. No text, no logos, no background scenery."</i><br><br><b>Prompt for the agent:</b> <i>"Build this car from the attached sheet as a procedural vehicle: 4.6 m long, 1.2 m tall, brushed titanium, glass canopy, partial rear spats, deep-dish wheels, light bars front and rear. Judge it in a studio first, then put it on an endless boulevard."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/gt-boulevard-bend.jpg" alt="A brushed-steel GT taking a bend on an endless boulevard past glass greenhouses and amber billboards, with speed lines and grain"></td>
<td><b>An endless boulevard.</b> A procedural GT takes the bends of a garden metropolis. The road sections recycle out of sight, the greenhouses and billboards sweep past, the towers barely move, and speed lines build with the speed. The demo the road sub-skill was drawn from, with the car of the vehicle sub-skill, captured in the live preview.<br><br><b>Prompt:</b> <i>"Build an endless boulevard through a sunlit garden metropolis: a low retro-futurist GT in brushed steel with a full-width red light bar, seen from a low chase camera behind it and to the left, the car on the right of the frame and the road vanishing on the left. Gentle S-bends, glass greenhouses on terraces, amber billboards, bollards and lane markings at the verge, towers and skybridges far away in the haze. Add speed lines and a slow camera push, and make it feel fast."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/ride-windmill.jpg" alt="A felt cyclist with a lantern riding an endless knitted path toward a glowing windmill at night, speed lines at the rush"></td>
<td><b>An endless ride.</b> A cut-out rider made of sprites pedals down a treadmill path. The knitted banks recycle under the fog, the windmill stays put, and speed lines come in with every rush. The demo the ride, sprites, horizon and speed-fx sub-skills were drawn from, captured in the live preview.<br><br><b>Prompt:</b> <i>"Build an endless ride: a cyclist on a winding path through soft hills toward a windmill at dusk, chase camera, and make it feel fast."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/stagecoach-cliff-road.jpg" alt="A black-and-gold stagecoach with lit lanterns and a horse team racing along a cliff-top road at sunset, a dry-stone wall and flowering grass on the left, the sea and a tidal abbey on the horizon"></td>
<td><b>A stagecoach on an endless cliff road.</b> Three sub-skills in one scene. The <a href="skills/endless-scene/subskills/road/SUBSKILL.md">road</a>: its sections are parked once and the shader slides them past the coach, which never moves. The <a href="skills/endless-scene/subskills/vehicle/SUBSKILL.md">vehicle</a>: the coach is built part by part with its parts kit (133 editable meshes, spoked wheels, springs, lanterns, luggage), fitted to the reference offline. The <a href="skills/endless-scene/subskills/animal/SUBSKILL.md">animal</a>: the pair gallops with the coach's speed. Shadows of the coach and the hooves are painted on the road, the low sun is mirrored in the lacquer, and a judge agent compared every render with the target image. 12 to 13 ms a frame, measured in the live preview.<br><br><b>Prompt:</b> <i>"Here is my target image: a black-and-gold stagecoach racing along a cliff road at sunset, the sea below and an abbey on the horizon. Make it an endless scene: a coastal road that never ends between a dry-stone wall and flowering grass, a procedural coach with lit lanterns and luggage on the roof, two horses that trot and gallop with its speed, and a low sun the lacquer reflects. Keep comparing each render with the target until it holds up."</i></td>
</tr>
<tr>
<td width="50%"><img src="skills/endless-scene/examples/horse-team-play.jpg" alt="Four frames of a harnessed pair of draught horses pulling a lantern-lit coach at dusk: walk, trot and two moments of the gallop"></td>
<td><b>A horse team from a static GLB.</b> The <a href="skills/endless-scene/subskills/animal/SUBSKILL.md">animal</a> sub-skill took a generated horse with no skeleton (made from <a href="skills/endless-scene/examples/horse-reference-views.webp">four reference views</a>), rigged it in Blender with 35 bones, and drives its walk, trot and gallop from the scene's document: each hoof stays locked on the ground while it bears weight, the legs reach it by inverse kinematics, and the gait changes with the coach's speed. Hoof slip measured in the live preview: 0.0 mm, with no frame-time cost for the pair.<br><br><b>Prompt:</b> <i>"Here is a horse GLB. Rig it, make a pair, and hitch them to my coach: they walk, trot and gallop with its speed, turn with the front axle, and kick up dust."</i></td>
</tr>
</table>

## Install

```sh
npx skills add josazar/skill-endless-scene
```

Or copy this folder into your agent's skills folder: `~/.claude/skills/` (Claude Code), `~/.codex/skills/` (Codex),
`~/.gemini/skills/` (Gemini CLI). Then connect the Spline MCP and open a 3D file. The checks need Node.js 18+.

[How it works](skills/endless-scene/SKILL.md) · [Open Spline](https://spline.design/?utm_source=github&utm_medium=readme&utm_campaign=endless-scene)

MIT licensed. See [LICENSE](skills/endless-scene/LICENSE).
