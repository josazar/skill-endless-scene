# Traps met while building endless scenes

DSL and bridge behaviours that cost time. Check the current MCP guides first: some may have been fixed since.

| Trap | What happens | Do instead |
|---|---|---|
| `moveInto('Name', items)` | a parent given by name reparents nothing, silently | `moveInto(select(o => o.name === 'Name')[0], items)`, parent built in an earlier call; check the tree |
| parent created in the same call | `moveInto(add('Empty'), items)` also failed silently | build parents first, fill them in a second call |
| `forEach` with `rename` / `position` inside | objects after the first keep the default name and position | plain `for` loops |
| `select(o => names.includes(o.name))` with a closure array | matches nothing | literals, string concatenation or a regex in the filter |
| `select('Name')` during a build | moves the current selection: later `position`/`rename` hit that object | read other objects before creating; restore by id |
| `scale({...})` | multiplies the current scale | read `o.scale` before and after |
| `Cylinder` with only `radiusTop` | read as an absolute radius: a cone | give both radii, or build a lathe as a custom mesh |
| `Torus` radius / tube | ignored (always 100 wide) | a hollow `Cylinder` |
| `remove()` on an empty selection | throws and stops the call | check the selection length first |
| loop budget | a call stops near 1e6 loop steps | precompute tables, split heavy pieces into their own call |
| light intensity | cannot be read back over the MCP | write a light's settings down before changing them |
| `edit_html_content` | atomic: one bad edit (old equal to new, not unique) refuses them all | generate edits by script, send them as generated |
| Play over the MCP | the document boots only once the Play view renders; a hidden view stalls animation frames | take one screenshot right after `play()`; bound every wait |
| HTML overlay | never appears in MCP captures | check overlays in a browser, or have the document report their state |
