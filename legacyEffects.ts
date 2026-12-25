// Only the archived renderer registers these hooks. VFX must not import
// its player rig at runtime in the 3D game.
type Rig = typeof import('./cartoonRig');
export const legacyEffects: Partial<Pick<Rig, 'drawTrackedBall' | 'takeBallOverlay' | 'takeFootPlants'>> = {};
