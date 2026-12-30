import type { Obstacle } from '../../shared/motion.ts';
import { lane, side, section } from '../../segment-03/src/route.ts';
import { smooth } from '../../segment-02/src/route.ts';
import { obstacleAt } from '../../shared/motion.ts';
import { exitZ } from './path.ts';
export { lane, exitZ };
export const start = { x: lane(-1444), z: -1444, yaw: Math.atan(-section(1444).slope) };
export const handoff = { x: lane(-1801), z: -1801, yaw: 0 };
export const destination = 'Pohon Purba Seribu Lentera';
export function width(s: number) {
  return 2.89 - 1.25 * smooth(1349, 1381, s) + 0.87 * smooth(1780, 1799, s);
}
export function blockedBy(x: number, z: number, yaw: number, obstacles: readonly Obstacle[], limit = exitZ) {
  if (z < limit) return '路段终点';
  if (Math.abs(side(x, z)) > width(-z)) return '林间路肩';
  return obstacleAt(x, z, yaw, obstacles);
}
