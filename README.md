# Rim Breakers 3D

Shared on-court renderer for the playable 3v3 game, Live and Circuit. The Web host pins this repository at `src/render`. Run `git submodule update --init` from the Web checkout before building.

- [CourtPlayers](3d/courtPlayers.ts) manages the cast across roster changes. [Arena scene](3d/arenaScene.ts) loads the venue.
- [Cast](play/cast.ts) connects the match snapshot to [motion](play/driver.ts), the ball and contacts.
- [Rig](toon/rig.ts) and [kit](toon/kit.ts) build the player meshes, uniforms and joints.
- [HUD](hud.ts) and [effects](vfx.ts) share the court camera. Historical source in 2d is retained for reference alongside active overlays.

The host supplies Three.js, simulation state, artwork and the page entry points. Use Web's playable index for input and animation review, then Live for broadcast review. Circuit consumes the same source during its build. The experimental viewer is separate.

Commit renderer changes here first. Review both cameras at game speed, include the approach and recovery, then advance the Web gitlink to the reviewed commit. Never put captures or local builds here.

## Movement handoffs

- Start a free step with weight over a bent supporting leg. [Start the load](play/actions/naturalGait.ts) on the first grounded acceleration, even if the action still says Idle. Let the existing bend absorb it as the stride takes over. A moving hand change, pickup or jump should inherit the last plant. Check both shoes at 60 and 120 Hz and ignore a fractional root shift until velocity supplies a direction.
- Read travel relative to the player's facing. On a forward drive, give the empty arm room to swing. On a lateral dribble or retreat, [keep a bent forearm ahead of the waist](play/actions/protectDribble.ts). Let the fingers relax and shorten the reach near pressure. The ball's downstroke should not lift the opposite fist. As the player brakes, return a trailing arm from its last backswing. As they accelerate, scale the walk's hold on that arm with the remaining walk motion. When replay splits a tick, distribute the release across its frames so the wrist keeps moving.
- For a lateral dribble, load the shoe opposite travel, extend through the toe and let the lead foot catch. Alternate support by distance, independent of the bounce and hand change. Transfer to the braking step before the player stops. Check both sizes and both directions.
- Follow the physical hand. Ease out as the ball crosses the body. Give the receiving hand, authored move and any two-hand pickup their original timing. Check the gaps between consecutive moves as well as the bounce itself.
- On a cut, roll or grounded contest, let the feet take the new route while the upper body finishes the previous stride. [Apply only the missing lean](play/actions/naturalGait.ts) when braking. Keep a planted shoe loaded until the next one can take weight, then let the unloaded foot travel through its landing.

Run `node --test src/render/play/gaitDrive.test.cjs` from Web. Check both hands, both ends and two body sizes through the next action. Use Action Cam for the silhouette and the side view for wrist and shoe clearance. Compare wrist travel relative to the hips, ball contact, and shoe movement in court space at 60 and 120 Hz.
