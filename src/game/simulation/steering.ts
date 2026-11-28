import { enemyWaypoints } from '../config/arena-layout';
import { gameConfig } from '../config/game-config';
import { canTravel, distanceSquared, islandHit, offset } from './geometry';
import type { Point, Pose } from './geometry';

export function headingTo(from: Point, to: Point): number {
  return Math.atan2(to.x - from.x, from.y - to.y);
}

export function turnBy(heading: number, target: number, limit: number): number {
  const delta = target - heading;
  const shortest = Math.atan2(Math.sin(delta), Math.cos(delta));
  return Math.max(-limit, Math.min(limit, shortest));
}

export function moveShip(pose: Pose, turn: number, distance: number): Pose {
  const angle = pose.heading + turn;
  const turned = { ...pose, heading: Math.atan2(Math.sin(angle), Math.cos(angle)) };
  const oriented = turn !== 0 && canTravel(pose, turned) ? turned : pose;
  if (distance === 0) {
    return oriented;
  }

  const next = { ...offset(oriented, oriented.heading, distance), heading: oriented.heading };
  if (canTravel(oriented, next)) {
    return next;
  }

  const slideX = { ...oriented, x: next.x };
  const slideY = { ...oriented, y: next.y };
  if (Math.abs(next.x - oriented.x) >= Math.abs(next.y - oriented.y)) {
    if (canTravel(oriented, slideX)) {
      return slideX;
    }
    if (canTravel(oriented, slideY)) {
      return slideY;
    }
  } else {
    if (canTravel(oriented, slideY)) {
      return slideY;
    }
    if (canTravel(oriented, slideX)) {
      return slideX;
    }
  }
  return oriented;
}

const steeringClearance = gameConfig.collision.hullRadius;

function clearCourse(from: Point, to: Point): boolean {
  return islandHit(from, to, steeringClearance) === Infinity;
}

// On the small static map at most two water waypoints are needed for an island detour.
export function followCourse(from: Point, to: Point, waypoint: Point | null): Point | null {
  if (clearCourse(from, to)) {
    return null;
  }
  if (waypoint && distanceSquared(from, waypoint) > 14 ** 2 && clearCourse(from, waypoint)) {
    return waypoint;
  }

  let best = Infinity;
  let next: Point | null = null;
  for (const first of enemyWaypoints) {
    const firstLeg = distanceSquared(from, first);
    if (firstLeg <= 14 ** 2 || !clearCourse(from, first)) {
      continue;
    }
    for (const last of enemyWaypoints) {
      const length = Math.sqrt(firstLeg)
        + Math.sqrt(distanceSquared(first, last))
        + Math.sqrt(distanceSquared(last, to));
      if (length < best && clearCourse(first, last) && clearCourse(last, to)) {
        best = length;
        next = first;
      }
    }
  }
  return next;
}
