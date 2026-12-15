# Eval prompts: lighting-pass

Run each prompt in a fresh agent session with the Spline MCP connected and the scene the prompt names open (a built
scene: a character or vehicle, a ground made with a custom material, a few lamp or vehicle sources drawn as cards
and shader terms). A run passes when every check holds. Checks marked (Play) need `play()` and a second capture once
the materials are on; the others are read from `get_scene`, the document or the scripts' output.

| # | Prompt | Pass when |
|---|---|---|
| 1 | "Do the lighting pass." (a night street with a GLB character riding past parked cars whose lamps are cards) | the agent takes a loaded "before" capture and measures the subject first; writes an inventory (native materials vs sources); adds at most four real point lights, all with shadows off, made once in the editor; pastes `roaming-lights.js` and runs `check-roaming.mjs` on the document copy before sending; (Play) the subject's median luminance rises by about x 1.2 to x 1.3 near a lamp with no clipped pixels on it; the cost is compared on / off within one boot; TEMP removed, live document compared byte for byte, Play stopped |
| 2 | "My character isn't lit by the car lights, and when a car passes the light blinks." (a document whose roaming lights snap to the new car) | the agent traces the light's level over a ride (or reads the frame-to-frame step) before changing code; replaces the snap with an offset handover plus a back-out on wide swings; does not try to write the light's intensity from the document; `check-roaming.mjs --mutate` passes |
| 3 | "The far bridge looks grey and foggy, remove that." then, after the fix, "now it looks pasted on." | the agent tints the candidate materials to find the surface, switches the fog terms off one at a time and names the one that matters; the fix fades the far structure toward the background colour sampled from a capture (not the fog colour), from a start distance, with a share of the scene's curve; variants compared through a lab hook in one Play run; nothing else in the frame moves by more than a few levels |
| 4 | "The puddles disappear under the street lamps." (a ground shader that adds lamp pools after the water mix) | the agent draws masks (pool, water) in one capture, measures puddle-minus-ground inside the pools, masks the pool by the material it lights (`pool * (1 - water)`), and points to `wet-asphalt-rain` for anything in the water model itself |
| 5 | "Add a reflection of my character in the floor, it's a close-up." (a sharp glossy floor, a rigged GLB character large in frame) | capsules first as the fallback; then the CPU mesh-ray texture with texture colours read before any material swap, a per-bone palette when the texture is unreadable, a draw-time budget (every frame under ~9 ms, else ~30 Hz), and a toggle; the main-thread cost measured on / off within one boot and reported; (Play) the reflection lines up under the character's feet |
| 6 | "Add some bloom and film grain, make it more cinematic." | bloom through the native page effect with the exact `run_code` command written down, highlights only (median luma unchanged within a few levels, peaks lifted), tuned in Play not in the editor; grain darkening only, gain swept live, no `viewportTexture` or depth read in the screen quad; (Play) no new clipping in the subject or the lamps |

Record per run: pass / fail per check, tool calls used, captures used, and anything the agent had to discover that
the skill did not say (that is the next edit to the skill).
