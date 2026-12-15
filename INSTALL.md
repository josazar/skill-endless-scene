# Install

- Any agent (skills.sh): `npx skills add josazar/skill-endless-scene`
- Claude Code: `/plugin marketplace add josazar/skill-endless-scene` then `/plugin install endless-scene@skill-endless-scene`
- Gemini CLI: `gemini skills install https://github.com/josazar/skill-endless-scene.git --path skills/endless-scene`
- Codex, or by hand: copy `skills/endless-scene` into `~/.codex/skills/` (or `~/.claude/skills/`, `~/.gemini/skills/`)

The repo also holds `scene-director`, `car-controller`, `procedural-props`, `meadow`, `wet-asphalt-rain`, `lighting-pass` and `glb-humanoid-rig`: use their name in place of `endless-scene` in the
commands above (or copy their folder).

Then connect the Spline MCP and open a Spline 3D file.
