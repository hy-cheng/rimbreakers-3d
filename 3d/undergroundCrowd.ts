import {
  ConstantAlphaFactor, CustomBlending, MathUtils, Mesh, MeshBasicMaterial,
  OneMinusConstantAlphaFactor, type Object3D, type Vector3,
} from 'three';

// The low Action orbit looks along each end rail before swinging behind
// it. Crossing the rail's plane can still leave two full rows in view.
export function undergroundSightline(group: Object3D, axis: 'x' | 'z', offset: number) {
  if (axis === 'z') {
    // The sideline seats and their light strip fall below the 16 m Action
    // orbit naturally. The longer Broadcast lens looks through that bank.
    return (eye: Vector3, action: boolean) =>
      offset > 0 ? eye.z < (action ? 17 : offset) : eye.z > offset;
  }

  const faces: MeshBasicMaterial[] = [], contacts: MeshBasicMaterial[] = [];
  for (const node of group.children) {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshBasicMaterial)) continue;
    const material = node.material;
    if (material.transparent) {
      // Footings on opposite ends share a map and normally a material.
      // Give each bank its own opacity without touching the other end.
      node.material = material.clone();
      contacts.push(node.material);
    } else {
      // Blend the whole painted cutout after its usual alpha test. Reducing
      // texture opacity instead would drop all solid pixels at once.
      material.transparent = true;
      material.forceSinglePass = true;
      material.blending = CustomBlending;
      material.blendSrc = ConstantAlphaFactor;
      material.blendDst = OneMinusConstantAlphaFactor;
      material.blendAlpha = 1;
      node.renderOrder = -1;
      faces.push(material);
    }
  }
  const sign = Math.sign(offset);
  return (eye: Vector3, action: boolean) => {
    const distance = sign * eye.x;
    // Clear the lane before the nearest head projects over the baseline.
    const alpha = action ? 1 - MathUtils.smoothstep(distance, 14, 20) : 1;
    for (const material of faces) material.blendAlpha = alpha;
    for (const material of contacts) material.opacity = alpha;
    return action ? alpha > 0 : distance < Math.abs(offset);
  };
}
