// Local room coordinates in metres. Cave +Z is the entrance; cave -Z is the
// bathroom end. 3# +X faces the central hall, so its bathroom is on -X.
export function wing3Beds() {
  return [-1.8, 0.5, 2.8].map((x, index) => ({ index, x, z: 0, width: 0.86, length: 2.02, rotationY: 0 }));
}

export function wing3Bathroom(width, pitch) {
  return { x: -width / 2 + 0.99, z: 0, width: 1.76, depth: pitch - 0.42 };
}

export function caveBeds(room) {
  const zList = room.beds === 1 ? [0.35] : [-0.55, 1.05];
  return zList.map((z, index) => ({ index, x: 0.35, z, width: 0.82, length: 1.95, rotationY: -Math.PI / 2 }));
}

export function caveBathroom(width, depth) {
  return { x: 0, z: -depth / 2 + 0.87, width: width - 0.30, depth: 1.45 };
}

export function bedFootprint(bed) {
  // Includes the visible head/foot boards and side rails.
  return Math.abs(Math.sin(bed.rotationY)) > 0.5
    ? { x: bed.x, z: bed.z, width: bed.length + 0.14, depth: bed.width + 0.18 }
    : { x: bed.x, z: bed.z, width: bed.width + 0.18, depth: bed.length + 0.14 };
}

export function bounds(rect) {
  return { left: rect.x - rect.width / 2, right: rect.x + rect.width / 2,
    back: rect.z - rect.depth / 2, front: rect.z + rect.depth / 2 };
}
