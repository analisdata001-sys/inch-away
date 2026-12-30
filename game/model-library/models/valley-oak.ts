import * as T from 'three';
import { col, geometry, pick, rand, smooth, TAU, vec } from '../../shared/lib.ts';
import { height, n } from '../../segment-02/src/ground.ts';
import { section } from '../../segment-03/src/route.ts';
import { Tree, mapleLeaves } from '../../segment-03/src/foliage.ts';
import { grove, Twigs } from '../../segment-03/src/botany.ts';
import { skin } from '../../segment-04/src/wood-skin.ts';
import { shelf } from '../../segment-04/src/roots.ts';
import { modelRoot, rememberParts } from '../parts.ts';

// Vary the radius and spiral the flutes around a transported frame. Upper
// ridges catch moss; the same spine anchors shoots, roots and flower stems.
// Share vertex positions, normals and UVs between levels. Only the index
// buffer changes, so no trees move or rotate when switching detail.
export function silhouette(full, indices) {
  const coarse = new T.BufferGeometry();
  for (const [key, attr] of Object.entries<T.BufferAttribute>(full.attributes)) coarse.setAttribute(key, attr);
  coarse.setIndex(indices);
  return { full, coarse };
}

export class Timber {
  fibres = [];
  grafts = [];
  fuse(step) {
    skin(this, this.grafts, step);
    this.grafts = [];
  }
  points = [];
  colors = [];
  uv = [];
  faces = [];
  draw(nodes, rings, sides, tint = 0xffe1c2, rough = 0.14, weld = 0) {
    const path = new T.CatmullRomCurve3(nodes.map(([x, y, z]) => vec(x, y, z)));
    const frame = path.computeFrenetFrames(rings, false);
    const phase = rand(0, TAU);
    const wood = col(tint),
      lichen = col(0x9ec24e);
    const basis = nodes[0][3];
    const spine = [];
    let length = 0,
      prev;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const center = path.getPointAt(t);
      const curve = path.getUtoTmapping(t, undefined) * (nodes.length - 1);
      const k = Math.min(nodes.length - 2, Math.floor(curve));
      const radius = T.MathUtils.lerp(nodes[k][3], nodes[k + 1][3], curve - k);
      if (prev) length += prev.distanceTo(center);
      prev = center;
      if (weld && t <= weld)
        spine.push({ center, r: radius, u: frame.normals[j], v: frame.binormals[j], distance: length });
      if (weld === 1 || (weld && (j + 1) / rings <= weld - 0.16)) continue;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU + (basis > 2 ? 2.34 : 0.84) * t + 0.12 * Math.sin(6 * t + phase);
        const radial = frame.normals[j]
          .clone()
          .multiplyScalar(Math.cos(a))
          .addScaledVector(frame.binormals[j], Math.sin(a));
        const flute =
          0.66 * Math.cos(6 * a + (basis > 2 ? -11 : 2) * t) +
          0.44 * Math.sin(11 * a + phase + 5 * t) +
          0.47 * Math.sin(3 * a + t * 7);
        const r = radius * (1 + rough * flute);
        const point = center.clone().addScaledVector(radial, r);
        const side = radial.y + 0.22 * Math.sin(a * 7 + j * 0.62) + flute * 0.26;
        const tone = wood
          .clone()
          .lerp(lichen, Math.min(1, Math.max(0, side - 0.12) * 1.6))
          .multiplyScalar(0.75 + 0.24 * flute + 0.18 * radial.y);
        const v = this.points.length / 3;
        this.points.push(point.x, point.y, point.z);
        this.uv.push(
          (i / sides) * Math.max(1, Math.round(1.87 * basis)),
          length / (basis > 0.35 ? 4.25 : 1.83),
        );
        this.colors.push(tone.r, tone.g, tone.b);
        if (i && j && (!weld || (weld < 1 && t > weld - 0.16)))
          this.faces.push(v - sides - 2, v - sides - 1, v, v - sides - 2, v, v - 1);
      }
    }
    if (weld) this.grafts.push(spine);
    return path;
  }
  build() {
    const g = geometry(this.points, this.faces, this.colors, this.uv);
    const flow = new Float32Array(this.points.length / 3);
    this.fibres.forEach((v, i) => (flow[i] = v));
    g.setAttribute('fibre', new T.BufferAttribute(flow, 1));

    return g;
  }
}

// Cluster the same surface for the second row of trees. A given tree
// retains its silhouette and its shadow for the entire drive.
function distantTree(full) {
  const grid = new Map(),
    pos = full.attributes.position;
  const ids = new Int32Array(pos.count),
    idx = [];
  for (let i = 0; i < pos.count; i++) {
    // A distant branch can lose detail. The narrower buried ends must
    // retain enough cells across their width to stay connected.
    const fine = pos.getY(i) < 0.9;
    const scale = fine ? 3.72 : 1.93;
    const key =
      (fine ? 1e8 : 0) +
      Math.round(pos.getX(i) * scale) +
      Math.round(pos.getY(i) * scale) * 128 +
      Math.round(pos.getZ(i) * scale) * 16384;
    if (!grid.has(key)) grid.set(key, i);
    ids[i] = grid.get(key);
  }
  const src = full.index.array;
  for (let i = 0; i < src.length; i += 3) {
    const a = ids[src[i]],
      b = ids[src[i + 1]],
      c = ids[src[i + 2]];
    if (a !== b && a !== c && b !== c) idx.push(a, b, c);
  }
  // Compact the distant index set once. Only the positions and normals
  // need a different buffer when fitting a specimen to the terrain.
  const map = new Map();
  const compact = new T.BufferGeometry();
  compact.setIndex(
    idx.map((i) => {
      if (!map.has(i)) map.set(i, map.size);
      return map.get(i);
    }),
  );
  for (const [name, a] of Object.entries<T.BufferAttribute>(full.attributes)) {
    const data = new Float32Array(map.size * a.itemSize);
    for (const [src, dst] of map)
      for (let k = 0; k < a.itemSize; k++) data[dst * a.itemSize + k] = a.array[src * a.itemSize + k];
    compact.setAttribute(name, new T.BufferAttribute(data, a.itemSize));
  }
  compact.userData = { feet: full.userData.feet };
  return compact;
}

// The stem leans, turns back into the light, then opens into three
// co-dominant limbs. The terminal sprays share each limb's actual endpoint.
export function oldOak(type) {
  const oak = new Timber();
  const tips = new Tree(),
    sparse = [],
    buds = [];
  const sign = type ? 1 : -1;
  const turn = type === 2 ? 1.25 : type ? -0.82 : 1;
  const trunk = oak.draw(
    [
      [0, -3.3, 0, 2.13],
      [0, 0.45, 0, 1.98],
      [sign * 0.52, 2.38, -0.37 * turn, 1.61],
      [sign * 1.12, 4.23, 0.25 * turn, 1.34],
      [sign * 0.66, 5.88, 1.06 * turn, 1.21],
      [-sign * 0.61, 7.63, 1.18 * turn, 1.06],
      [-sign * 1.17, 9.45, -0.04 * turn, 1.02],
      [-sign * 0.48, 11.36, -0.7 * turn, 0.85],
      [sign * 0.66, 12.57, -0.43 * turn, 0.67],
      [sign * 1.69, 13.43, 0.37 * turn, 0.54],
      [sign * 2.95, 13.91, 1.78 * turn, 0.32],
      [sign * 3.66, 14.75, 2.4 * turn, 0.12],
    ],
    48,
    41,
    0xffe1c2,
    0.176,
    1,
  );
  function bud(limb, size) {
    const p = limb.getPoint(1);
    buds.push(p);
    const shade = col(0x2f471c);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4 + size * 3;
      const d = size * rand(0.68, 1.58);
      const end = p.clone().add(vec(d * Math.cos(a), rand(-0.53, 1.05) * size, d * Math.sin(a)));
      const k = tips.points.length / 3;
      sparse.push(k, k + 2, k + 8, k, k + 8, k + 6);
      tips.spray(
        mapleLeaves,
        p,
        end,
        1.08 * d,
        0.17,
        rand(-0.39, 0.39),
        shade,
        col(pick([0x749431, 0x526d23, 0x95b74d])),
      );
    }
  }
  bud(trunk, 1.53);
  for (let j = 0; j < 10; j++) {
    const upper = j >= 7;
    const angle = upper ? type * 0.74 + 1.83 + (j - 7) * 2.1 : j * 2.4 + type;
    const start = trunk.getPoint(upper ? 0.613 + (j - 7) * 0.068 : 0.429 + j * 0.03);
    const reach = upper ? rand(3.53, 5.42) : rand(4.15, 7.26);
    function branch(t, y, r, a = 0) {
      return [
        start.x + Math.cos(angle + a) * t * reach,
        start.y + y,
        start.z + Math.sin(angle + a) * t * reach,
        r,
      ];
    }
    const rise = upper ? rand(2.74, 4.16) : rand(2.34, 3.83);
    const limb = oak.draw(
      [
        branch(0, 0, upper ? 0.54 : 0.72),
        branch(0.25, 0.69, 0.49, 0.23),
        branch(0.53, rise * 0.34, 0.37, -0.06),
        branch(0.72, rise * 0.73, 0.23, -0.13),
        branch(0.88, rise * 0.81, 0.123, 0.014),
        branch(1, rise, 0.058, 0.12),
      ],
      15,
      11,
      0xffe1c2,
      0.11,
      0.74,
    );
    bud(limb, 1.32);
    for (let i = 0; i < 2; i++) {
      const p = limb.getPoint(0.34 + 0.23 * i),
        side = i ? 1 : -1;
      const fork = oak.draw(
        [
          [p.x, p.y, p.z, 0.24],
          branch(0.66, rise * 0.66, 0.144, side * 0.34),
          branch(0.78, rise * 0.88, 0.082, side * 0.52),
          branch(0.91, rise + rand(0.13, 1.14), 0.032, side * 0.56),
        ],
        7,
        6,
      );
      bud(fork, rand(0.88, 1.34));
    }
  }
  // Every root is fed into the same surface net as the stem. The lantern
  // tree has a broader crown and more numerous, shorter radial roots.
  const feet = [rootFan(oak, trunk, [0, 0, 0, 1.96], 0.18, type * 13.7 + 1, type === 2)];
  const shape: {
    type: number; buds: typeof buds; tips: ReturnType<typeof silhouette>;
    full?: T.BufferGeometry; coarse?: T.BufferGeometry;
    finish?: (row: number[], limbs: typeof oak.grafts) => void;
  } = { type, buds, tips: silhouette(tips.build(), sparse) };
  if (type === 2) {
    // The lantern tree has unique branches placed in the valley.
    // Bring those spines back into the same local field as the main trunk.
    shape.finish = ([x, y, z, r, h, yaw], limbs) => {
      const inv = new T.Matrix4()
        .makeRotationY(yaw)
        .scale(vec(r, h, r))
        .setPosition(x, y, z)
        .invert();
      for (const limb of limbs) {
        let length = 0;
        for (const [j, p] of limb.entries()) {
          p.center.applyMatrix4(inv);
          p.u.transformDirection(inv);
          p.v.transformDirection(inv);
          p.r /= Math.sqrt(h * r);
          if (j) length += p.center.distanceTo(limb[j - 1].center);
          p.distance = length;
        }
        oak.grafts.push(limb);
      }
      oak.fuse(0.137);
      shape.full = relief(oak.build(), feet);
      shape.finish = null;
    };
  } else {
    oak.fuse(0.185);
    shape.full = relief(oak.build(), feet);
    shape.coarse = distantTree(shape.full);
  }
  return shape;
}

// The two cross-section coordinates are transported along the bent limb.
// Cut irregular channels parallel to the grain, deeper in the old wood.
export function relief(surface, feet) {
  const { position, normal, color, uv, fibre } = surface.attributes;
  const v = vec();
  for (let i = 0; i < position.count; i++) {
    let h = fibre.getX(i);
    if (!h) continue;
    // Extend the stem frame through all the root forks. The distance
    // along a side root must not restart at zero at its junction.
    const px = position.getX(i),
      py = position.getY(i),
      pz = position.getZ(i);
    for (const foot of feet) {
      const dy = py - foot.y,
        dx = px - foot.x,
        dz = pz - foot.z;
      const reach = Math.hypot(dx, dz);
      if (dy > 5.5 || (feet.length > 1 && (px - foot.x) * foot.side < -3.1)) continue;
      const w = smooth(5.42, 3.2, dy);
      const centre = foot.frame;
      const taper = 1 / (1 + 0.14 * reach);
      const angle = 0.09 * (dy - 3.8) + 0.05 * n(dx, dz);
      const u = dx * Math.cos(angle) + dz * Math.sin(angle),
        v = dz * Math.cos(angle) - dx * Math.sin(angle);
      const across = (u * centre[0] + v * centre[1]) * taper;
      const depth = (u * centre[2] + v * centre[3]) * taper;
      h += (foot.offset + dy - 1.13 * Math.max(0, reach - foot.r * 0.81) - h) * w;
      fibre.setX(i, Math.max(0.24, h));
      uv.setXY(i, uv.getX(i) * (1 - w) + across * w, uv.getY(i) * (1 - w) + depth * w);
      break;
    }
    const x = uv.getX(i),
      z = uv.getY(i);
    const a = Math.atan2(z, x);
    const warp = 0.48 * n(x * 2 + h * 0.18, z * 2) + 0.19 * Math.sin(h * 1.33);
    const fine = n(x * 5 - h * 0.73, z * 5 + warp);
    const ridge = 0.5 * Math.sin(a * 9 + h * 0.6 + warp) + 0.23 * Math.sin(a * 15 + warp * 2) + 0.27 * fine;
    const crack = smooth(0.36, 0.9, -ridge);
    const scale = smooth(0.18, 0.99, Math.hypot(x, z));
    const d = (0.082 * ridge - 0.041 * crack + 0.031 * fine) * scale;
    v.fromBufferAttribute(normal, i).multiplyScalar(d);
    position.setXYZ(i, position.getX(i) + v.x, position.getY(i) + v.y, position.getZ(i) + v.z);
    v.fromBufferAttribute(color, i).multiplyScalar(1 + scale * (ridge * 0.29 - crack * 0.61));
    color.setXYZ(i, v.x, v.y, v.z);
  }
  surface.computeVertexNormals();
  surface.userData.feet = feet;
  return surface;
}

// Start each buttress inside the living stem, long before the first flare.
// The forks are also signed-distance spines, with no separate root shells.
export function rootFan(wood, path, base, limit, seed, hero = false) {
  const [x, y, z, r] = base;
  const count = hero ? 12 : 8;
  const reach = hero ? 2.09 : 3.01;
  const tips = [];
  const sample = (i, k) => 0.5 + 0.5 * Math.sin(seed * 4.239 + i * 12.812 + k * 7.395);
  const at = (dy) => {
    let lo = 0,
      hi = limit;
    for (let k = 0; k < 10; k++) {
      const mid = (lo + hi) / 2;
      if (path.getPoint(mid).y < y + dy) lo = mid;
      else hi = mid;
    }
    return path.getPoint((lo + hi) / 2);
  };
  const side = z === 0 ? 0 : Math.sign(x - section(-z).x);
  const trunk = wood.grafts.find(
    (spine) => Math.abs(spine[0].center.x - x) < 0.1 && Math.abs(spine[0].center.z - z) < 0.1,
  );
  const stem = trunk.find((t) => t.center.y >= y + 3.8);
  const offset = 4 + stem.distance - (stem.center.y - y);
  const theta = 0.118 * stem.distance + 0.067 * Math.sin(0.79 * stem.distance);
  const cs = Math.cos(theta),
    sn = Math.sin(theta);
  const frame = [
    stem.u.x * cs - stem.v.x * sn,
    stem.u.z * cs - stem.v.z * sn,
    stem.u.x * sn + stem.v.x * cs,
    stem.u.z * sn + stem.v.z * cs,
  ];
  for (let i = 0; i < count; i++) {
    const a = seed + (TAU * (i + 0.31 * sample(i, 1))) / count;
    const l = r * reach * (0.79 + 0.29 * sample(i, 2));
    const h = r * (1.18 + 0.92 * sample(i, 3));
    const wide = r * (0.224 + 0.13 * sample(i, 4));
    const twist = 0.19 * Math.sin(3.7 * i + seed);
    function point(t, lift, radius, bend) {
      const u = a + bend;
      const start = at(lift);
      const w = 1 - smooth(0, 0.56, t);
      let px = x + (start.x - x) * w + Math.cos(u) * t * l;
      const pz = z + (start.z - z) * w + Math.sin(u) * t * l;
      if (side) {
        const road = section(-pz);
        const dist = (side * (px - road.x)) / road.width;
        px = road.x + side * road.width * (verge(dist) + 0.27);
      }
      return [px, y + lift, pz, radius];
    }
    const shoulder = point(0.41, 0.46 + h * 0.226, wide * 1.08, twist);
    const elbow = point(0.64, 0.44 + wide * 0.17, wide * 0.85, -twist * 0.21);
    const end = point(1, -1.1, 0.22, twist * 0.76);
    const path = wood.draw(
      [
        point(0.13, h + 0.53, wide, twist * 0.5),
        point(0.29, h * 0.71 + 0.47, wide * 1.11, twist * 0.83),
        shoulder,
        elbow,
        point(0.87, 0.28, Math.max(0.24, wide * 0.59), -twist * 0.62),
        end,
      ],
      19,
      8,
      undefined,
      0.14,
      1,
    );
    tips.push(end);
    if (i % 3 !== 1) {
      const b = path.getPoint(0.54);
      const side = i % 2 ? 1 : -1;
      const tail = point(0.96, -1.14, 0.214, side * 0.39);
      wood.draw(
        [
          [...b.toArray(), wide * 0.63],
          point(0.72, 0.54, Math.max(0.238, wide * 0.6), side * 0.17),
          point(0.87, 0.21, 0.23, side * 0.33),
          tail,
        ],
        12,
        7,
        undefined,
        0.12,
        1,
      );
      tips.push(tail);
    }
  }
  return { x, y, z, r, tips, frame, offset, side };
}

// Soften the bend towards the road before the lane edge. A hard clamp
// collapses an entire side of the root to a vertical wall.
function verge(d) {
  const a = 2.34,
    span = 1.5;
  return d > a + span ? d : a + span * Math.exp((d - a - span) / span);
}

// Deform the already unified network, preserving shared vertex indices
// through the entire root collar. Every tree samples its own bank.
export function fitRoots(g, row, obstacles, fungi) {
  const [tx, ty, tz, r, h, a] = row ?? [0, 0, 0, 1, 1, 0];
  const cs = Math.cos(a),
    sn = Math.sin(a);
  const { position, fibre } = g.attributes;
  const feet = g.userData.feet;
  const contacts = [];
  const growth = new Float32Array(position.count);
  const nearest = feet.map(() => []);
  // Root tips have fixed indices across all placements of this topology.
  const cache = g.userData;
  const findTips = !cache.tipIndices;
  const low = feet.map(() => Infinity);
  const anchors = feet.map(() => null);
  for (let i = 0; i < position.count; i++) {
    if (!fibre.getX(i)) continue;
    const px = position.getX(i),
      py = position.getY(i),
      pz = position.getZ(i);
    const j =
      feet.length === 1 ||
      (px - feet[0].x) ** 2 + (pz - feet[0].z) ** 2 < (px - feet[1].x) ** 2 + (pz - feet[1].z) ** 2
        ? 0
        : 1;
    const foot = feet[j];
    const dy = py - foot.y;
    if (dy > 4.15) continue;
    const dx = px - foot.x,
      dz = pz - foot.z;
    const u = 1 - smooth(0.53, 4.15, dy);
    const z = tz + r * (pz * cs - px * sn);
    let x = tx + r * (px * cs + pz * sn);
    const path = section(-z);
    const d = (x - path.x) / path.width;
    const side = Math.sign((row ? tx : foot.x) - path.x);
    if (row) x += side * u * path.width * (verge(d * side) - d * side);
    const y0 = ty + h * py;
    const ground = height(x, z);
    const level = ty + foot.y * h + 0.48 * h;
    const shift = ground - level;
    const y = y0 + u * Math.min(shift, 2.32 * h) + Math.min(0, dy - 0.26) * Math.max(0, 1.16 - h);
    position.setXYZ(
      i,
      ((x - tx) * cs - (z - tz) * sn) / r,
      (y - ty) / h,
      ((z - tz) * cs + (x - tx) * sn) / r,
    );
    growth[i] =
      u * smooth(-0.36, 0.06, y - ground) * (0.77 + 0.22 * n(x * 0.57 + z * 0.34, z * 0.51 + y * 0.41));
    if (dy < -0.38) {
      if (y - ground < low[j]) {
        low[j] = y - ground;
        nearest[j][0] = i;
      }
      if (findTips)
        for (const [k, t] of foot.tips.entries()) {
          const dist = (px - t[0]) ** 2 + (pz - t[2]) ** 2 + (py - t[1]) ** 2;
          const id = k + 1;
          if (!nearest[j][id] || dist < nearest[j][id].dist) nearest[j][id] = { dist, i };
        }
    }
    if (!obstacles || Math.abs(d) > 10.9 || dy < 0.62 || y < ground + 0.28) continue;
    const radius = Math.sqrt(dx * dx + dz * dz);
    if (radius > foot.r * 1.39 && Math.abs(d) < 7.5 && i % 23 === 0)
      obstacles.push({ x, z, r: 0.24, top: Infinity, name: '板根' });
    const score =
      side * (tx + foot.x - x) - Math.abs(y - ground - 1.19) * 1.83 - Math.abs(z - (tz + foot.z)) * 0.54;
    if (!anchors[j] || anchors[j].score < score) anchors[j] = { x, y, z, score, side };
  }
  if (findTips) cache.tipIndices = nearest.map((list) => list.slice(1).map((hit) => hit.i));
  for (const [j, list] of nearest.entries()) {
    contacts.push([list[0], 1, row ? 'collar' : 'arch']);
    for (const id of cache.tipIndices[j]) contacts.push([id, 1, 'root']);
    if (anchors[j] && fungi) {
      const { x, y, z, side } = anchors[j];
      const a = side > 0 ? Math.PI : 0;
      for (let i = 0; i < 5; i++) {
        const span = 0.22 + 0.14 * Math.cos(3 * i + x);
        shelf(
          fungi,
          vec(x + side * 0.07, y + 0.075 * i, z + 0.17 * Math.sin(i * 2.6)),
          a + 0.24 * Math.sin(i * 2.3),
          span,
        );
      }
    }
  }
  g.setAttribute('rootGrowth', new T.BufferAttribute(growth, 1));
  g.userData = { contacts };
  g.computeVertexNormals();
  return g;
}

// Short leafy stars grow out of the actual deformed triangles. Only the
// tips catch the light. The continuous mat remains when these fade in the distance.
export function rootVelvet(g, seed) {
  const { position, normal, rootGrowth } = g.attributes;
  let state = seed * 283531;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const tips = new Twigs();
  const up = vec(),
    across = vec(),
    along = vec(),
    origin = vec(),
    v = vec(),
    leaf = vec();
  const dark = col(0x294318),
    bright = col(0x95b749),
    dye = col(0);
  let tufts = 0,
    shoots = 0;
  for (let i = 0; i < position.count; i++) {
    const density = rootGrowth.getX(i);
    if (density < 0.26) continue;
    up.fromBufferAttribute(normal, i);
    if (up.y < 0.04 || density + up.y * 0.54 < 0.86 || random() > 0.46) continue;
    origin.fromBufferAttribute(position, i);
    across.set(-up.z, 0, up.x).normalize();
    along.crossVectors(up, across);
    const r = 0.019 + random() * 0.036;
    const count = 1 + Math.floor(random() * 3);
    for (let j = 0; j < count; j++) {
      const phase = random() * TAU;
      const shift = random() * 0.082;
      const base = v
        .copy(origin)
        .addScaledVector(across, Math.cos(phase) * shift)
        .addScaledVector(along, Math.sin(phase) * shift);
      base.addScaledVector(up, -0.011);
      dye.copy(dark).lerp(bright, 0.19 + random() * 0.66);
      for (let l = 0; l < 6; l++) {
        const a = l * 2.4 + phase;
        const x = Math.sin(a),
          y = Math.cos(a);
        const size = r * (0.61 + 0.54 * random());
        const k = tips.points.length / 3;
        tips.vertex(
          leaf
            .copy(base)
            .addScaledVector(across, y * size * 0.25)
            .addScaledVector(along, -x * size * 0.25),
          dark,
          0.58,
        );
        tips.vertex(
          leaf
            .copy(base)
            .addScaledVector(across, -y * size * 0.25)
            .addScaledVector(along, x * size * 0.25),
          dye,
          0.62,
        );
        tips.vertex(
          leaf
            .copy(base)
            .addScaledVector(across, x * size * 0.77)
            .addScaledVector(along, y * size * 0.77)
            .addScaledVector(up, size * (0.72 + l * 0.09)),
          dye,
          1.19,
        );
        tips.faces.push(k, k + 1, k + 2);
        shoots++;
      }
      tufts++;
    }
  }
  if (!tufts) return null;
  const growth = tips.build();
  growth.userData = { tufts, shoots };
  return growth;
}

export function valleyOak(parent, oak, row, back, material, leaves, obstacles, fungi) {
  const shape = back ? oak.coarse : oak.full;
  const g = new T.BufferGeometry();
  for (const [key, attr] of Object.entries<T.BufferAttribute>(shape.attributes))
    g.setAttribute(key, key === 'position' ? attr.clone() : attr);
  g.setIndex(shape.index);
  g.userData = shape.userData;
  fitRoots(g, row, obstacles, fungi);
  if (oak.type === 2) {
    oak.full = g;
    return grove(parent, '千灯古树', g, material, [row]);
  }
  const label = ['Batang Miring', 'Batang Bengkok'][oak.type] + (back ? ' · Jauh' : ' · Dekat');
  const root = modelRoot('valley-oak', label);
  parent.add(root);
  const tree = grove(root, '连根主干', g, material, [row]);
  rememberParts(root, root.name, () => [
    { geometry: g, material, matrix: new T.Matrix4(), name: '连根主干与分枝' },
    { geometry: oak.tips.coarse, material: leaves, matrix: new T.Matrix4(), name: '枝梢新叶' },
  ]);
  return tree;
}
