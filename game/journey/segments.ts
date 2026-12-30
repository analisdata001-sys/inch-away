import type { Boundary, Pose } from '../shared/motion.ts';
import type { WeatherSettings } from '../shared/weather.ts';

export interface Door {
  key: string;
  source: Pose;
  target: Pose;
  sign: 1 | -1;
  to: string;
}
export interface Segment {
  id: string;
  title: string;
  from?: string;
  to: string;
  handoff: Pose;
  lane: (z: number) => number;
  blockedBy: Boundary;
  entryS?: number;
  departureS?: number;
  exitS?: number;
  exitZ?: number;
  previewEndZ?: number;
  weather?: Partial<WeatherSettings> & { preset: string };
}
interface Stop extends Segment {
  hash: string;
  start: Pose;
  doors: Door[];
  exitZ: number;
}

// Roads retain their original terrain coordinates. Each crossing has two independent anchors.
import { startRide, blockedBy as forestBoundary } from '../segment-01/src/drive.ts';
import { handoff as post, lane as forestLane } from '../segment-01/src/route.ts';
import { blockedBy as mountainBoundary } from '../segment-02/src/drive.ts';
import { handoff as station, lane as mountainLane, exitZ, previewEndZ } from '../segment-02/src/route.ts';

import {
  lane as snowLane,
  handoff as bay,
  destination,
  exitZ as snowExit,
  passWeather,
} from '../segment-03/src/route.ts';
import { blockedBy as snowBoundary } from '../segment-03/src/drive.ts';

import {
  lane as groveLane,
  start as groveStart,
  handoff as tree,
  destination as groveEnd,
  exitZ as groveExit,
  blockedBy as groveBoundary,
} from '../segment-04/src/route.ts';

import { coastSegment } from '../segment-05/src/route.ts';

// Keep the standalone fourth episode's parking boundary and its four stops.
const coast = typeof __COAST__ === 'undefined' || __COAST__;
export const segments: Segment[] = [
  {
    id: '01',
    title: 'Istirahat di Rimba',
    to: 'Kantor Pos Rimba',
    handoff: post,
    exitS: 126,
    lane: forestLane,
    blockedBy: forestBoundary,
  },
  {
    id: '02',
    title: 'Menembus Rimba ke Punggung Bukit',
    to: 'Stasiun Cuaca Punggung Awan',
    handoff: station,
    from: 'Pintu Rimba Padang Rumput',
    entryS: 214,
    departureS: 222,
    exitS: 869,
    lane: mountainLane,
    blockedBy: mountainBoundary,
    // Parking extends beyond the handoff. Only the last segment can have a preview.
    exitZ,
    previewEndZ,
  },
  {
    id: '03',
    title: 'Menyeberangi Celah Badai Salju',
    weather: passWeather,
    to: destination,
    handoff: bay,
    from: 'Jalan Gunung Hutan Salju',
    entryS: 944,
    departureS: 952,
    exitS: 1356,
    lane: snowLane,
    blockedBy: snowBoundary,
    exitZ: snowExit,
  },
  {
    id: '04',
    title: 'Hutan Ajaib',
    weather: { preset: 'fair', haze: 40 },
    to: groveEnd,
    handoff: tree,
    from: 'Lembah Sungai Jamur Payung',
    entryS: 1436,
    departureS: -groveStart.z,
    lane: groveLane,
    blockedBy: groveBoundary,
    exitZ: groveExit,
    ...(coast ? { exitS: 1806 } : {}),
  },
  ...(coast ? [coastSegment] : []),
];

function pose(lane: Segment['lane'], s: number): Pose {
  return { x: lane(-s), z: -s, yaw: Math.atan2(lane(-s + 0.05) - lane(-s - 0.05), 0.1) };
}

export function createItinerary(entries: readonly Segment[]) {
  if (!entries.length) throw new Error('至少需要一段正式路线');
  const { x, z, yaw } = startRide();
  const list: Stop[] = entries.map((entry, i) => {
    const {
      id,
      title,
      to,
      handoff,
      lane,
      blockedBy,
      entryS,
      departureS,
      exitS,
      exitZ = handoff?.z,
      previewEndZ,
    } = entry;
    if (id !== String(i + 1).padStart(2, '0') || !title?.trim() || !to?.trim())
      throw new Error('路段编号或名称无效，检查第 ' + (i + 1) + ' 段');
    if (typeof lane !== 'function' || typeof blockedBy !== 'function')
      throw new Error('缺少道路或碰撞规则，检查第 ' + id + ' 段');
    if (
      i &&
      (![entryS, departureS, entries[i - 1].exitS].every(Number.isFinite) ||
        entryS <= entries[i - 1].exitS ||
        departureS <= entryS ||
        !entry.from?.trim())
    )
      throw new Error('传送门与出发点顺序错误，检查第 ' + id + ' 段');
    const start = i ? pose(lane, departureS) : { x, z, yaw };
    if (
      ![handoff?.x, handoff?.z, handoff?.yaw, exitZ].every(Number.isFinite) ||
      handoff.z >= start.z ||
      exitZ > handoff.z ||
      (i + 1 < entries.length && (!Number.isFinite(exitS) || exitS < -handoff.z)) ||
      (previewEndZ != null && (!Number.isFinite(previewEndZ) || previewEndZ >= exitZ))
    )
      throw new Error('接点或终点无效，检查第 ' + id + ' 段');
    return { from: 'Rumah Pohon', ...entry, hash: '#segment-' + id, start, exitZ, doors: [] };
  });
  const links: { forward: Door; reverse: Door; boundary: number }[] = [];
  const portals = new Map<string, Pose>();
  for (let i = 1; i < list.length; i++) {
    const prev = list[i - 1],
      next = list[i];
    const a = pose(prev.lane, prev.exitS),
      b = pose(next.lane, next.entryS);
    const forward: Door = { key: prev.id + '-' + next.id, source: a, target: b, sign: 1, to: next.id };
    const reverse: Door = { key: next.id + '-' + prev.id, source: b, target: a, sign: -1, to: prev.id };
    // Start on the normal, so a straight run works from each preview link.
    portals.set('#portal-' + prev.id, {
      x: a.x + 6.35 * Math.sin(a.yaw),
      z: a.z + 6.35 * Math.cos(a.yaw),
      yaw: a.yaw,
    });
    prev.doors.push(forward);
    next.doors.push(reverse);
    // No car drives the space between these two planes. Their midpoint
    // only selects the correct collision / menu domain for diagnostic poses.
    links.push({ forward, reverse, boundary: (a.z + b.z) * 0.5 });
  }
  function at(z: number) {
    let i = 0;
    while (i < links.length && z <= links[i].boundary) i++;
    return list[i];
  }
  const byHash = new Map<string, (typeof list)[number]>(list.map((segment) => [segment.hash, segment]));
  return { list, links, byHash, portals, at, last: list.at(-1) };
}

export const itinerary = createItinerary(segments);
