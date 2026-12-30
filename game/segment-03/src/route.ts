import { bends, extended } from '../../segment-04/src/path.ts';
import { station, summitY, bendStart, rise } from '../../segment-02/src/pass.ts';

export const start = station;
export const passWeather = {
  preset: 'snow',
  cover: 37,
  intensity: 65,
  wind: 3,
  haze: 18,
  elevation: 7,
  azimuth: 122,
  brightness: 100,
};
export const stationTurn = 868;
export const colS = 1054;
export const bay = { x: 34, z: -1401, rx: 78, rz: 85, y: 29.4 };
export const exitZ = -1348;
export const destination = 'Teluk Air Terjun Awan';
const bendX = 106;
// The winter road outlasts the summit. The leeward forest holds its snow
// as the route bends down towards the warmer, sheltered valley.
export const snowStart = 963;
export const snowEnd = 1209;
// Each row stores distance along -Z, easting, dx/ds, height and dy/ds.
// C1 tangents keep the heading and the pitch continuous. The broad right
// traverse clears the dome, slips between two spurs and crests at the col.
const knots = [
  [-station.z, station.x, 0, rise(-station.z), 0],
  [stationTurn, -0.61, 0, 48.38, 0.056],
  [bendStart, station.x, 0.225, summitY + 0.32, 0.097],
  [896, 6.1, 0.51, 51.3, 0.211],
  [925, 25.7, 0.68, 57.8, 0.217],
  [955, 38.3, 0.25, 63.1, 0.183],
  [990, 55.1, 0.69, 71.5, 0.235],
  [1022, 76, 0.48, 78.6, 0.223],
  [1043, 82.7, 0.27, 83.1, 0.156],
  [colS, 86.6, 0.44, 84.0, 0],
  [1076, 96, 0.24, 81.6, -0.142],
  [1106, 92.5, -0.38, 77.3, -0.122],
  [1135, 84.2, 0, 73.6, -0.155],
  [1169, 96.1, 0.51, 68.4, -0.167],
  [1198, 104, 0, 62.7, -0.204],
  [1236, 89.8, -0.22, 54.2, -0.2],
  [1269, 96.4, 0.53, 47.7, -0.18],
  [1305, 112.99, 0, 41.8, -0.115],
  [1327, 108.35, -0.33, 39.7, -0.127],
  [1341, bendX, 0, 38.24, -0.09],
  [1348, 106.09, 0.042, 37.66, -0.087],
  [1366, 112.56, 0.57, 35.43, -0.139],
  [1386, 123.93, 0.28, 32.86, -0.104],
  ...(extended
    ? bends
    : [
        [1416, 123.4, -0.22, 31.62, -0.02],
        [1442, 114.7, -0.41, 31.3, -0.02],
      ]),
];

// The driveable shoulder tightens before the station. Parking is handled separately.
export function narrowing(s: number) {
  const t = Math.max(0, Math.min(1, (s - 813) / 29, (1341 - s) / 23));
  return t * t * (3 - 2 * t);
}

// Leave steering room on the approach, then ease into the exposed traverse.
export function shoulderLimit(s: number) {
  const traverse = Math.max(0, Math.min(1, (s - bendStart) / 12));
  const turnout = Math.max(0, Math.min(1, (s - 1318) / 22));
  return 2.71 - (1.05 + 0.32 * traverse) * narrowing(s) + 0.18 * turnout;
}

// Rounded shelves on the climb and descent. Height and derivative vanish at
// both ends of each shelf, so the suspension and camera see the same grade.
const shelves = [
  [896, 921, 0.34],
  [921, 946, -0.3],
  [946, 979, 0.5],
  [979, 1008, -0.37],
  [1008, 1036, 0.3],
  [1072, 1100, 0.31],
  [1100, 1124, -0.2],
  [1129, 1163, 0.29],
  [1164, 1198, -0.31],
  [1205, 1238, 0.24],
  [1246, 1286, -0.43],
  [1286, 1314, 0.24],
];

let previous, cached;
export function section(s: number) {
  if (s === previous) return cached;
  const i = knots.findIndex((k) => k[0] >= s);
  const end = i < 0 ? knots.length - 1 : Math.max(1, i);
  const a = knots[end - 1],
    b = knots[end];
  const span = b[0] - a[0],
    t = Math.min(1, Math.max(0, (s - a[0]) / span));
  const interpolate = (k) => {
    const c = a[k + 1] * span,
      delta = b[k] - a[k];
    const m = 3 * delta - 2 * c - b[k + 1] * span;
    const n = c + b[k + 1] * span - 2 * delta;
    return [a[k] + t * (c + t * (m + t * n)), (c + t * (2 * m + 3 * t * n)) / span];
  };
  const [x, slope] = interpolate(1);
  let [y, grade] = interpolate(3);
  for (const [lo, hi, amplitude] of shelves) {
    if (s <= lo || s >= hi) continue;
    const rate = (2 * Math.PI) / (hi - lo);
    const angle = (s - lo) * rate;
    y += amplitude * (1 - Math.cos(angle));
    grade += amplitude * rate * Math.sin(angle);
    break;
  }
  previous = s;
  cached = { x, y, slope, grade, width: Math.hypot(1, slope) };
  return cached;
}
export const lane = (z: number) => section(-z).x;
export const side = (x: number, z: number) => {
  const p = section(-z);
  return (x - p.x) / p.width;
};
export const handoff = { x: bendX, z: exitZ + 7, yaw: 0 };
