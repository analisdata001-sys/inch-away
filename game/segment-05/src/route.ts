import type { Obstacle } from '../../shared/motion.ts';
import { obstacleAt } from '../../shared/motion.ts';

// The coast occupies its own island, well outside the alpine backdrop.
export const west = -1300;
export const gate = 2000;
export const archS = 2023;
export const exitZ = -2318;
const bends = [
  [1950, 0, 0],
  [2000, 0, 0],
  [2005, 0.94, 0],
  [2015, -1.17, -0.074],
  [2023, 0, 0.27],
  [2048, 15.6, 0.77],
  [2074, 29, 0.18],
  [2100, 26, -0.38],
  [2110, 21.54, -0.46],
  [2119, 19.13, 0],
  [2138, 23.76, 0.23],
  [2153, 24.9, 0.04],
  [2186, 31, 0.23],
  [2214, 29, -0.32],
  [2248, 11, -0.56],
  [2276, 3, 0.08],
  [2304, 8, 0],
  [2320, 8, 0],
  [2370, 8, 0],
];
export function lane(z: number) {
  const s = -z;
  if (s <= bends[0][0]) return west;
  for (let i = 1; i < bends.length; i++) {
    const [b, x1, d1] = bends[i];
    if (s > b) continue;
    const [a, x0, d0] = bends[i - 1],
      h = b - a,
      u = (s - a) / h;
    return west + x0 + (x1 - x0) * u * u * (3 - 2 * u) + u * (1 - u) * h * (d0 * (1 - u) - d1 * u);
  }
  return west + 8;
}
export function smooth(a: number, b: number, v: number) {
  const x = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
const { sin, cos, abs } = Math;
export const ford = (s: number) => smooth(2126, 2134, s) * (1 - smooth(2146, 2154, s));
export function sand(x: number, z: number) {
  const s = -z,
    u = x - lane(z),
    d = abs(u);
  const inlet = 1 - smooth(2025, 2040, s),
    end = smooth(2276, 2306, s);
  const wide =
    smooth(2030, 2062, s) * (1 - smooth(2113, 2133, s)) + smooth(2167, 2196, s) * (1 - smooth(2236, 2263, s));
  const road =
    0.165 + 0.052 * sin(s * 0.259) + 0.026 * sin(s * 0.43) + 0.005 * cos(x * 4.6 + 2 * sin(z * 0.79));
  const crest = road + 0.39 * end + 0.29 * wide - 0.012 * d;
  const beach = crest * (1 - ford(s)) - 0.115 * ford(s);
  const pool =
    smooth(1.16, 2.95, d) *
    (1 - smooth(3.65, 5.5, d)) *
    smooth(-0.64, 0.64, sin(s * 0.58 + u * 0.31) + 0.58 * sin(s * 0.96) + 0.38);
  const bank =
    smooth(2.3, 7.6, d) *
    (0.61 + 0.25 * sin(0.6 * u + z * 0.5) + 0.19 * sin(s * 0.64 + u * 1.43) + 0.14 * cos(z * 1.33));
  const right = smooth(-2, 4, u);
  const extent =
    3.55 + inlet * 4.2 + right * wide * 11 + end * 5 + sin(s * 0.424 + right * 2) * 0.89 + sin(s * 0.161);
  const dunes = (inlet + right * wide + end) * bank;
  const shoal =
    beach +
    smooth(1.05, 3.1, d) * (0.078 * sin(1.51 * u + z * 0.82) + 0.04 * sin(2.41 * z + 2.67 * u)) +
    dunes -
    0.57 * pool * inlet -
    0.84 * smooth(extent - 1.2, extent + 4, d) -
    0.26 * Math.max(0, d - extent - 1.8);
  // A narrow foreshore drops into a shallow shelf on the ocean side.
  // Keep road and underwater terrain continuous where the car can cross.
  const edge = 1.29 + 0.19 * sin(s * 0.43) + 0.136 * sin(s * 0.85) + 0.073 * sin(s * 1.49);
  const side = smooth(2025, 2042, s) * (1 - smooth(2280, 2302, s)) * smooth(0.62, edge + 0.1, -u);
  const depth = Math.max(0, -u - edge);
  const tidal =
    -0.019 -
    depth * (0.085 + 0.021 * sin(0.36 * s + u * 0.67)) -
    0.135 * Math.max(0, depth - 6) +
    smooth(0, 1.6, depth) * (0.048 * cos(s * 1.88 + u * 3.4) + 0.037 * sin(u * 4 + s * 0.56)) -
    0.096 * ford(s);
  return shoal * (1 - side) + tidal * side - 8.7 * Math.max(smooth(1985, 1960, s), smooth(2324, 2346, s));
}
export const coastSegment = {
  id: '05',
  title: 'Pantai Mutiara',
  from: 'Gerbang Kerang Laut',
  to: 'Mercusuar Pasang Surut',
  entryS: gate,
  departureS: 2008,
  weather: { preset: 'fair', cover: 44, azimuth: -48, elevation: 42, haze: 0, wind: 3 },
  handoff: { x: lane(-2312), z: -2312, yaw: 0 },
  exitZ,
  lane,
  blockedBy(x: number, z: number, yaw: number, obstacles: readonly Obstacle[], limit = exitZ) {
    if (z < limit) return '路段终点';
    if (abs(x - lane(z)) > 3.6 || sand(x, z) < -0.205) return '深水区';
    return obstacleAt(x, z, yaw, obstacles);
  },
};
