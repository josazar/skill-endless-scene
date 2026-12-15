# Turn a flat, unlit 3D scene into a lit, cinematic one

An agent skill for **3D design** with Claude Code, Codex, Cursor and Gemini CLI: the lighting pass for a real-time
scene in [Spline](https://spline.design/?utm_source=github&utm_medium=readme&utm_campaign=lighting-pass), driven
through the Spline MCP. Once your scene is built, ask for "the lighting pass": the agent lights your character with
the lamps and car lights around it, draws pools, beams, glows and fog in the shaders, gives floors, car bodies and
wet clothes believable reflections, adds shadows, then sets exposure and bloom, measuring each step in Play so the
scene stays fast. The result is an editable Spline file you can open, tweak by hand and publish as a **3D website**.

<!-- TODO: examples/before-after.jpg (the same Play frame unlit and after the pass) and a hero GIF of a character
     riding past car lights -->

## Install

Copy the `lighting-pass` folder into your agent's skills folder (Claude Code: `~/.claude/skills/`, Codex:
`~/.codex/skills/`, Gemini CLI: `~/.gemini/skills/`).

One-line installs for each agent are in the repository's [INSTALL.md](../../INSTALL.md).

Then connect the Spline MCP to your agent, open a built 3D scene in Spline, and ask:

> Do the lighting pass: it's a rainy street at night, my character should be lit by the passing cars.

Or name the symptom: "the scene looks flat", "my character isn't lit by the street lamps", "the reflections are
missing", "too grey and foggy", "add bloom". The offline check needs Node 18 or later.

## What you get

- **Real lights that go where they matter**: two to four point lights, shadows off, that glide each frame to the
  lamp or car that lights your character best, so it brightens as a car passes and never blinks at a change of
  source. A tested script ships with the skill.
- **Light faked where it is cheap**: pools under lamps, beams that leave the lens, round glows on windows and lamps,
  glints, lit wet air and fog that fades into your backdrop instead of greying it.
- **Reflections without a reflection pass**: the world described in the shader, your character as capsules, or, for
  a close-up over a mirror, its mesh ray-cast into a small texture, with a fallback when the texture cannot be read.
  Car bodies and wet cloth reflect the street through a few boxes refreshed each frame.
- **Shadows drawn in the shaders**: a contact shadow, a cast shadow that is sharp at the feet and soft at the head,
  and a shadow on a board or seat that reads as a shape, not a darker colour.
- **A finished image**: midtones down, highlights kept, native bloom on the highlights only, darkening film grain,
  lens streaks on the lamps, and no effect that clips to white.
- **Measured, not guessed**: the character's brightness before and after, a clipping count, and the cost of each
  change compared on and off in the same run.

## How it works

Native materials (your imported character, editor materials) take only real lights; the scene's custom shader
materials ignore them and draw their own light. So the skill keeps a tiny budget of real lights and moves them,
fakes everything else in the shaders from the same numbers, and ties it together with one key light direction. The
method, the rules and the measured numbers behind them are in [SKILL.md](SKILL.md) and [references/](references/).
For wet roads, puddles and rain, pair it with [wet-asphalt-rain](../wet-asphalt-rain/).

## Keywords

3D design, 3D animation, 3D website, real-time lighting, night scene lighting, cinematic lighting, reflections,
shader lighting, fake lights, point lights, bloom, exposure, film grain, contact shadows, WebGPU, three.js TSL
shaders, Spline, Spline MCP, agent skill, Claude Code skill, Codex, Cursor.

<!-- TODO: docs page link docs.spline.design/skills/lighting-pass?utm_source=github&utm_medium=readme&utm_campaign=lighting-pass -->
<!-- TODO: Community remix file link (same UTM) -->

## Part of the Spline skills family

See the [other Spline skills](../../README.md). MIT licensed.
