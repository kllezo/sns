import * as THREE from 'three';

/**
 * Procedurally generates an anatomically realistic long-grain rice geometry.
 * Sona Masoori / Basmati profile: slender, gently curved, tapered tips with subtle dorsal crease.
 */
export function createRiceGrainGeometry(detail: 'high' | 'medium' | 'low' = 'high'): THREE.BufferGeometry {
  const widthSegments = detail === 'high' ? 24 : detail === 'medium' ? 16 : 10;
  const heightSegments = detail === 'high' ? 32 : detail === 'medium' ? 20 : 12;

  const geom = new THREE.SphereGeometry(0.35, widthSegments, heightSegments);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  const lengthScale = 4.2; // Slender aged grain length
  const widthScale = 1.0;
  const depthScale = 0.72; // Elliptical cross-section

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    const normZ = v.z / 0.35; // -1 to +1 along grain axis
    const absNormZ = Math.abs(normZ);

    // Taper towards pointed tips with subtle organic asymmetry
    const taper = Math.pow(Math.max(0, 1 - Math.pow(absNormZ, 2.4)), 0.38);

    // Subtle gentle curvature along grain body
    const curve = Math.sin((normZ + 1) * Math.PI * 0.5) * 0.06;

    // Longitudinal ventral crease
    const crease = v.y > 0 && Math.abs(v.x) < 0.12 ? 0.03 * (1 - absNormZ) : 0;

    v.x = v.x * widthScale * taper + curve;
    v.y = (v.y * depthScale - crease) * taper;
    v.z = v.z * lengthScale;

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates the outer golden paddy husk shell geometry that splits and peels back.
 */
export function createPaddyHuskGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.38, 20, 24, 0, Math.PI * 1.1);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const normZ = v.z / 0.38;
    const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(normZ), 2.2)), 0.35);
    v.x = v.x * 1.08 * taper;
    v.y = v.y * 0.8 * taper;
    v.z = v.z * 4.4;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geom.computeVertexNormals();
  return geom;
}

