import { arenaIslands } from '../config/arena-layout';
import { gameConfig } from '../config/game-config';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Pose extends Point {
  readonly heading: number;
}

export function distanceSquared(a: Point, b: Point): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

export function offset(point: Point, heading: number, distance: number): Point {
  return { x: point.x + Math.sin(heading) * distance, y: point.y - Math.cos(heading) * distance };
}

export function isInsideArena(point: Point, margin = 0): boolean {
  const { width, height } = gameConfig.arena;
  return point.x >= margin && point.x <= width - margin && point.y >= margin && point.y <= height - margin;
}

// Return the first hit as a fraction of the segment, or Infinity for no contact.
function segmentCircleHit(start: Point, end: Point, center: Point, radius: number): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const ox = start.x - center.x;
  const oy = start.y - center.y;
  const outside = ox * ox + oy * oy - radius * radius;
  if (outside <= 0) {
    return 0;
  }

  const lengthSquared = dx * dx + dy * dy;
  const projection = ox * dx + oy * dy;
  const discriminant = projection * projection - lengthSquared * outside;
  if (lengthSquared === 0 || projection >= 0 || discriminant < 0) {
    return Infinity;
  }

  const hit = (-projection - Math.sqrt(discriminant)) / lengthSquared;
  return hit <= 1 ? hit : Infinity;
}

function segmentBoxHit(start: Point, end: Point, min: Point, max: Point): number {
  let enter = 0;
  let leave = 1;
  for (const axis of ['x', 'y'] as const) {
    const delta = end[axis] - start[axis];
    if (delta === 0) {
      if (start[axis] < min[axis] || start[axis] > max[axis]) {
        return Infinity;
      }
    } else {
      const first = (min[axis] - start[axis]) / delta;
      const last = (max[axis] - start[axis]) / delta;
      enter = Math.max(enter, Math.min(first, last));
      leave = Math.min(leave, Math.max(first, last));
    }
  }
  return enter <= leave ? enter : Infinity;
}

export function islandHit(start: Point, end: Point, clearance = 0): number {
  let hit = Infinity;
  for (const { x, y, width, height, cornerRadius } of arenaIslands) {
    const left = x + cornerRadius;
    const right = x + width - cornerRadius;
    const top = y + cornerRadius;
    const bottom = y + height - cornerRadius;
    const radius = cornerRadius + clearance;
    hit = Math.min(
      hit,
      segmentBoxHit(start, end, { x: x - clearance, y: top }, { x: x + width + clearance, y: bottom }),
      segmentBoxHit(start, end, { x: left, y: y - clearance }, { x: right, y: y + height + clearance }),
      segmentCircleHit(start, end, { x: left, y: top }, radius),
      segmentCircleHit(start, end, { x: right, y: top }, radius),
      segmentCircleHit(start, end, { x: left, y: bottom }, radius),
      segmentCircleHit(start, end, { x: right, y: bottom }, radius),
    );
  }
  return hit;
}

function hull(pose: Pose) {
  const { hullRadius, hullEndRadius, hullEndOffset } = gameConfig.collision;
  return [
    { center: pose, radius: hullRadius },
    { center: offset(pose, pose.heading, hullEndOffset), radius: hullEndRadius },
    { center: offset(pose, pose.heading, -hullEndOffset), radius: hullEndRadius },
  ] as const;
}

export function canTravel(from: Pose, to: Pose): boolean {
  const start = hull(from);
  return hull(to).every(({ center, radius }, index) =>
    isInsideArena(center, radius) && islandHit(start[index].center, center, radius) === Infinity,
  );
}

export function shipHit(start: Point, end: Point, ship: Pose): number {
  let hit = Infinity;
  for (const { center, radius } of hull(ship)) {
    hit = Math.min(hit, segmentCircleHit(start, end, center, radius + gameConfig.collision.projectileRadius));
  }
  return hit;
}

export function shipsTouch(a: Pose, b: Pose): boolean {
  const hullB = hull(b);
  return hull(a).some(({ center, radius }) =>
    hullB.some((part) => distanceSquared(part.center, center) <= (part.radius + radius) ** 2),
  );
}
