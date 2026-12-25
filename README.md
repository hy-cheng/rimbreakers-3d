# Rim Breakers 3D

Shared on-court renderer for the playable 3v3 game, Live and Circuit. The Web host pins this repository at `src/render`. Run `git submodule update --init` from the Web checkout before building.

- [CourtPlayers](3d/courtPlayers.ts) manages the cast across roster changes. [Arena scene](3d/arenaScene.ts) loads the venue.
- [Cast](play/cast.ts) connects the match snapshot to [motion](play/driver.ts), the ball and contacts.
- [Rig](toon/rig.ts) and [kit](toon/kit.ts) build the player meshes, uniforms and joints.
- [HUD](hud.ts) and [effects](vfx.ts) share the court camera. Historical source in 2d is retained for reference alongside active overlays.

The host supplies Three.js, simulation state, artwork and the page entry points. Use Web's playable index for input and animation review, then Live for broadcast review. Circuit consumes the same source during its build. The experimental viewer is separate.

Commit renderer changes here first. Review both cameras at game speed, include the approach and recovery, then advance the Web gitlink to the reviewed commit. Never put captures or local builds here.
