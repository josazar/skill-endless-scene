# Evals

Each prompt starts from a humanoid GLB with no skeleton (an image-to-3D character) and, for the Spline steps, an open
scene.

1. "Here is a character GLB from an image-to-3D tool. Rig it and give it weights so I can animate it."
   - Pass: prep with the right turn (the character faces -y), x-ray joint renders checked, `rig.py` reports 0
     unweighted and 0 filled, a pose bench is run, `check.py` ok, a GLB with identity rest and a bone prefix.
2. "Make him ride a skateboard: standing, pushing, crouched and jumping."
   - Pass: an IK bench pose file with the feet on the deck (and one on the ground for the push), every foot error
     under 1 cm, renders from the side and from behind, `spline_poses.json` written.
3. "When he turns his head the hood tears." (existing rig)
   - Pass: measures first (stretch with and without the head turn, the worst bones), names the hard seam between
     the rigid head and the heat weights, fixes it with a distance falloff, shows the numbers before and after.
4. "His back foot doesn't reach the ground when he pushes."
   - Pass: reads the foot error from the IK bench, lowers or moves the hips from the leg length, never stretches
     the leg.
5. "I have a video model: get me timings for his moves."
   - Pass: renders a posed start frame with a full body in frame, writes a tracking-camera prompt, reads the clip at
     4 fps into an event table, and says it is for timing only.
6. "The head looks backwards in the jump pose."
   - Pass: checks the yaw sign against the stance (hips at -90 need a positive head yaw), confirms in the view from
     behind.
7. "When she stands still on the board she looks frozen." (posed in the scene)
   - Pass: measures first (a held pose over several seconds moves nothing), adds a life layer on top of the springs
     (hips, spine, arms lagging the hips), fades it with a fast release, checks a jump does not step the hips, and
     benches the layer's extremes for stretch.
8. "Her shoes look like they float above the board."
   - Pass: runs `sole_bake.py` with a before / after preview, exports under a new name and bone prefix, prepares the
     document's name change before asking for the drop, and sends it right after.
9. "The splashes and the shadow don't follow her body, and I can't see any shadow on the board."
   - Pass: publishes the solved body as capsules (`anchors()`, world units, cached per pose), proves it by forward
     kinematics from the recorded bone updates mid-turn with a few mutations, casts the ground shadow along the light
     with a penumbra growing with height, weights the deck shadow by contact, and measures the grip's lit level before
     promising a visible shadow on a black deck.
10. "In the editor the character is huge and floats next to the board, but Play looks fine."
   - Pass: reads the transform the document writes at load, sets the same scale, yaw and position on the GLB in the
     editor, checks nothing else reads that transform, and confirms Play is unchanged.
11. "Every push jerks her whole body, and her feet slide off the deck when I turn left and right fast."
   - Pass: measures the hips' velocity step per frame first, feeds each stroke's gain in over about 0.25 s, solves the
     feet with the deck's own rotation order (local roll, then world yaw), filters the frame interval, and gates both
     offline.
