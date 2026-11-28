import { PLAN, WING3_ROOMS, WING2_ROOMS, NORTH_ROOMS, EAST_ROOMS, WING1_FUNCTIONS } from './site-plan.js';
import { wing3Beds, wing3Bathroom, caveBeds, caveBathroom, bedFootprint } from './room-layout.js';

const wingPitch = PLAN.wing3.depth / WING3_ROOMS.length;
const northWidth = PLAN.north.widths.reduce((sum, width) => sum + width, 0);
const northStarts = [];
let northCursor = -northWidth / 2;
for (const width of PLAN.north.widths) { northStarts.push(northCursor); northCursor += width; }
const wing1Starts = [];
let wing1Cursor = -PLAN.wing1.width / 2;
for (const room of WING1_FUNCTIONS) { wing1Starts.push(wing1Cursor); wing1Cursor += room.widthShare * PLAN.wing1.width; }

const within = (value, center, half) => Math.abs(value - center) < half;
const pointIn = (x, z, rect, pad = 0) => within(x, rect.x, rect.w / 2 + pad) && within(z, rect.z, rect.d / 2 + pad);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const bayCenter = index => -PLAN.wing3.depth / 2 + wingPitch * (index + 0.5);

export function navigationRegion(x, z) {
  for (const [kind, wing] of [['wing3', PLAN.wing3], ['wing2', PLAN.wing2]]) {
    if (within(x, wing.x, wing.width / 2) && within(z, wing.z, wing.depth / 2)) {
      const index = Math.min(6, Math.max(0, Math.floor((z + wing.depth / 2) / wingPitch)));
      return { kind, index, id: `${kind}-${index}` };
    }
  }
  if (within(z, PLAN.north.z, PLAN.north.depth / 2)) {
    for (let index = 0; index < NORTH_ROOMS.length; index++) {
      if (x >= northStarts[index] && x < northStarts[index] + PLAN.north.widths[index]) return { kind: 'north', index, id: `north-${index}` };
    }
  }
  if (within(x, PLAN.east.x, PLAN.east.depth / 2)) {
    for (let index = 0; index < EAST_ROOMS.length; index++) {
      if (within(z, PLAN.east.zStart + index * PLAN.east.bay, PLAN.east.bay / 2)) return { kind: 'east', index, id: `east-${index}` };
    }
  }
  if (within(z, PLAN.wing1.z, PLAN.wing1.depth / 2)) {
    for (let index = 0; index < WING1_FUNCTIONS.length; index++) {
      const width = WING1_FUNCTIONS[index].widthShare * PLAN.wing1.width;
      if (x >= wing1Starts[index] && x < wing1Starts[index] + width) return { kind: 'wing1', index, id: `wing1-${index}` };
    }
  }
  if (within(x, 0, PLAN.hall.width / 2) && within(z, 0, PLAN.hall.depth / 2)) return { kind: 'hall', id: 'hall' };
  return { kind: 'outside', id: 'outside' };
}

function portalAllows(a, b, x, z) {
  const pair = new Set([a.kind, b.kind]);
  if (pair.has('hall') && pair.has('outside')) {
    return Math.abs(x) < 0.97 && Math.abs(Math.abs(z) - PLAN.hall.depth / 2) < 0.20;
  }
  if (pair.has('hall') && pair.has('wing3')) {
    const wing = a.kind === 'wing3' ? a : b;
    return wing.index > 0 && Math.abs(z - bayCenter(wing.index)) < 0.34 && Math.abs(x - (PLAN.wing3.x + PLAN.wing3.width / 2)) < 0.20;
  }
  if (pair.has('hall') && pair.has('wing2')) {
    const wing = a.kind === 'wing2' ? a : b;
    return Math.abs(z - bayCenter(wing.index)) < 0.34 && Math.abs(x - (PLAN.wing2.x - PLAN.wing2.width / 2)) < 0.20;
  }
  if (pair.has('outside') && pair.has('north')) {
    const cave = a.kind === 'north' ? a : b;
    const center = northStarts[cave.index] + PLAN.north.widths[cave.index] / 2;
    return Math.abs(x - center) < 0.92 && Math.abs(z - (PLAN.north.z + PLAN.north.depth / 2)) < 0.20;
  }
  if (pair.has('outside') && pair.has('east')) {
    const cave = a.kind === 'east' ? a : b;
    const center = PLAN.east.zStart + cave.index * PLAN.east.bay;
    return Math.abs(z - center) < 0.92 && Math.abs(x - (PLAN.east.x - PLAN.east.depth / 2)) < 0.20;
  }
  if (pair.has('outside') && pair.has('wing1')) {
    const wing = a.kind === 'wing1' ? a : b;
    const width = WING1_FUNCTIONS[wing.index].widthShare * PLAN.wing1.width;
    const center = wing1Starts[wing.index] + width / 2;
    return Math.abs(x - center) < 0.43 && Math.abs(z - (PLAN.wing1.z - PLAN.wing1.depth / 2)) < 0.20;
  }
  return false;
}

function roomObstacle(x, z, region) {
  if (region.kind === 'hall') {
    const tables = [
      [-2.7, -10.25, 2.8, 0.73], [3.55, -4.4, 1.15, 0.62],
      ...[-0.4, 2.2].flatMap(row => [[-4, row, 2.2, 0.9], [4, row, 2.15, 0.85]]),
      ...[-4.25, 0, 4.25].flatMap(col => [7, 10.35].map(row => [col, row, 1.5, 1.16])),
    ];
    return tables.some(([cx, cz, w, d]) => pointIn(x, z, { x: cx, z: cz, w, d }, 0.22));
  }
  if (region.kind === 'wing3' && region.index > 0) {
    const lx = x - PLAN.wing3.x, lz = z - bayCenter(region.index);
    const bath = wing3Bathroom(PLAN.wing3.width, wingPitch);
    const wallX = bath.x + bath.width / 2;
    if (Math.abs(lx - wallX) < 0.17 && Math.abs(lz) > 0.28) return true;
    return wing3Beds().some(bed => {
      const bounds = bedFootprint(bed);
      return pointIn(lx, lz, { x: bounds.x, z: bounds.z, w: bounds.width, d: bounds.depth }, 0.15);
    });
  }
  if (region.kind === 'wing2') {
    const lx = x - PLAN.wing2.x, lz = z - bayCenter(region.index);
    const beds = region.index < 2
      ? [-3.4, -1.7, 0, 1.7, 3.4].map(bx => ({ x: bx, z: 0.1, w: 0.84, d: 2.06 }))
      : region.index === 5
        ? [-2.9, 0].map(bx => ({ x: bx, z: 0, w: 1.25, d: 2.19 }))
        : [];
    if (beds.some(rect => pointIn(lx, lz, rect, 0.15))) return true;
    if (region.index === 4 && pointIn(lx, lz, { x: -1.62, z: 0.48, w: 4.7, d: 0.74 }, 0.15)) return true;
    if (region.index === 6 && pointIn(lx, lz, { x: 1.6, z: 0, w: 2.2, d: 0.92 }, 0.15)) return true;
  }
  if (region.kind === 'north' || region.kind === 'east') {
    const width = region.kind === 'north' ? PLAN.north.widths[region.index] : PLAN.east.bay;
    const centerX = region.kind === 'north' ? northStarts[region.index] + width / 2 : PLAN.east.x;
    const centerZ = region.kind === 'north' ? PLAN.north.z : PLAN.east.zStart + region.index * PLAN.east.bay;
    const lx = region.kind === 'north' ? x - centerX : z - centerZ;
    const lz = region.kind === 'north' ? z - centerZ : centerX - x;
    const bath = caveBathroom(width, PLAN.north.depth);
    if (Math.abs(lz - (bath.z + bath.depth / 2)) < 0.18 && Math.abs(lx - 0.45) > 0.26) return true;
    const room = region.kind === 'north' ? NORTH_ROOMS[region.index] : EAST_ROOMS[region.index];
    return caveBeds(room).some(bed => {
      const bounds = bedFootprint(bed);
      return pointIn(lx, lz, { x: bounds.x, z: bounds.z, w: bounds.width, d: bounds.depth }, 0.14);
    });
  }
  return false;
}

export function canWalk(from, to) {
  if (Math.abs(to.x) > 37 || to.z < -39 || to.z > 44) return false;
  const steps = Math.max(1, Math.ceil(distance(from, to) / 0.05));
  let last = navigationRegion(from.x, from.z);
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
    const region = navigationRegion(x, z);
    if (region.id !== last.id && !portalAllows(last, region, x, z)) return false;
    if (roomObstacle(x, z, region)) return false;
    last = region;
  }
  return true;
}

export function walkSpawn(view) {
  const tripleZ = bayCenter(2);
  const starts = {
    nursing: { x: PLAN.wing2.x - 4.4, z: bayCenter(4) - 0.30, lookX: PLAN.wing2.x, lookZ: bayCenter(4) },
    triple: { x: PLAN.wing3.x + 4.0, z: tripleZ, lookX: PLAN.wing3.x, lookZ: tripleZ },
    sample: { x: northStarts[8] + PLAN.north.widths[8] / 2, z: PLAN.north.z + 3.10, lookX: northStarts[8] + PLAN.north.widths[8] / 2, lookZ: PLAN.north.z - 1 },
    cave: { x: northStarts[8] + PLAN.north.widths[8] / 2, z: PLAN.north.z + PLAN.north.depth / 2 + 1.3, lookX: northStarts[8] + PLAN.north.widths[8] / 2, lookZ: PLAN.north.z },
    entrance: { x: PLAN.entrance.x, z: PLAN.entrance.z - 2.0, lookX: 0, lookZ: 28 },
  };
  return starts[view] || { x: 0, z: 2, lookX: 0, lookZ: -4 };
}
