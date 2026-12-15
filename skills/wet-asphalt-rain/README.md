# Turn an empty 3D scene into a rain-soaked asphalt road

An agent skill for **3D design** with Claude Code, Codex, Cursor and Gemini CLI: one prompt builds an endless wet
road in heavy rain in [Spline](https://spline.design/?utm_source=github&utm_medium=readme&utm_campaign=wet-asphalt-rain),
through the Spline MCP. Puddles mirror the sky, the city lights and your subject; most of the water is rough and
blurred, a few puddles are sharp mirrors; rain streaks, ground splashes, spray behind the wheels and drops popping
off a rider. The result is an editable Spline file you can open, tweak by hand and publish as a **3D website**.

<!-- TODO: examples/wet-road-rain.jpg (road and rain only, from the low Play camera) and a hero GIF -->

## Install

Copy the `wet-asphalt-rain` folder into your agent's skills folder (Claude Code: `~/.claude/skills/`, Codex:
`~/.codex/skills/`, Gemini CLI: `~/.gemini/skills/`).

One-line installs for each agent are in the repository's [INSTALL.md](../../INSTALL.md).

Then connect the Spline MCP to your agent, open a 3D file in Spline, and ask:

> Make a wet asphalt road in heavy rain at dusk, with puddles reflecting the street lamps.

Or bring your own subject: "put my car on a rainy road with spray behind the wheels". Needs Node 18 or later for
the generator and the offline check.

## What you get

- **A wet asphalt shader**: aggregate, worn paint chipped in flakes, sealed cracks, manholes, kerbs and sidewalks,
  standing water in the ruts, gutters and cracks, puddles stretched along the road, a soaked ring round each.
- **Reflections without a reflection pass**: the water traces its reflected ray against a sky with clouds, a lit
  city, lamp rows, decks and car lights computed in the shader, and against capsules that stand for your subject.
  Rough water smears lamps and the subject into speckled vertical streaks; a share of the deep puddles stays a
  sharp mirror.
- **Rain like games do it**: streaks recycled in a volume around the camera and stretched along their velocity
  relative to it, splashes ahead of the view, spray thrown off each wheel, cartoon drops popping off a body. Four
  draw calls, no CPU per drop.
- **Shadows drawn in the road**: a contact shadow, wheel spots and the subject's cast shadow along the light, so the
  costly sun shadow map can stay off.
- **An endless road**: the subject and camera stay put while the road flows past; every pattern repeats exactly on
  the loop, so there is no seam.
- **Puddles that stay visible**: every effect applied on top of the water (a dry band under a bridge, a lamp's pool of
  light, a mirrored underside) spares the standing water, with a way to measure it when puddles seem to vanish.
- **Recipes for a storm around the road**: rain that stops under a bridge, water pouring off its edges with drips in
  sync with the sound, a mist trail when the rider carves, spray behind traffic, gusts that slant the rain, lightning
  that flashes in every puddle, wet cars and concrete beside the road.
- **Checks that fail loudly**: a generator and an offline check (shader stub, periodicity, budgets, mutation tests),
  and load checks with a visible banner in Play.

## How it works

One HTML-content document holds three blocks (road, rain, an optional subject) and a config object with only the
settings you change. `make_document.mjs` writes it with a one-call setup recipe; the agent sends it once and tunes
it with small edits. The water model, reflection method, rain layers, subject contract and measured costs are in
[SKILL.md](SKILL.md) and [references/](references/).

## Keywords

3D design, 3D animation, 3D website, wet road, rain, puddles, reflections, asphalt shader, rain particles, splashes,
wheel spray, runoff, drips, rain under a bridge, storm, lightning, WebGPU, three.js TSL shaders, Spline, Spline MCP, agent skill, Claude Code skill, Codex, Cursor.

<!-- TODO: docs page link docs.spline.design/skills/wet-asphalt-rain?utm_source=github&utm_medium=readme&utm_campaign=wet-asphalt-rain -->
<!-- TODO: Community remix file link (same UTM) -->

## Part of the Spline skills family

See the [other Spline skills](../../README.md). MIT licensed.
