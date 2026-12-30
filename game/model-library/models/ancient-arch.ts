import { DoubleSide } from 'three';
import { col, mat, mesh, pick, rand, setSeed, smooth, vec } from '../../shared/lib.ts';
import { outdoorMaterial } from '../../shared/outdoor.ts';
import { height } from '../../segment-02/src/ground.ts';
import { section } from '../../segment-03/src/route.ts';
import { Twigs } from '../../segment-03/src/botany.ts';
import { Timber, rootFan, relief, fitRoots, rootVelvet } from './valley-oak.ts';
import { modelRoot } from '../parts.ts';

export function archMaterials(bark, moss, bell) {
  const leaves = mat(0xffffff, 0.86, 0, { vertexColors: true, side: DoubleSide });
  outdoorMaterial(leaves, 'leaf');
  return { bark, leaves, moss, bell };
}

// Fold the two halves along the midrib. A cluster seen from underneath
// should still have separate petioles, blades and gaps against the sky.
function blade(tips, base, a, size, tint) {
  const k = tips.points.length / 3;
  const axis = vec(Math.cos(a), rand(-0.68, 0.76), Math.sin(a)).multiplyScalar(size);
  const half = vec(-Math.sin(a), rand(-0.62, 0.62), Math.cos(a)).multiplyScalar(size * rand(0.18, 0.32));
  const mid = base.clone().addScaledVector(axis, 0.46);
  const tip = base.clone().add(axis);
  tip.y -= size * 0.21;
  tips.vertex(base, tint, 0.56);
  tips.vertex(mid.clone().add(half), tint, 0.89);
  tips.vertex(mid.clone().sub(half), tint, 0.72);
  mid.y += size * 0.09;
  tips.vertex(mid, tint, 1.14);
  tips.vertex(tip, tint, 1.25);
  tips.faces.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 1, k + 4, k + 3, k + 3, k + 4, k + 2);
}

function spray(tips, base, a, length) {
  const bark = col(0x504130);
  const tint = col(pick([0x3d582b, 0x59752f, 0x355325, 0x517333, 0x83983b]));
  const end = base.clone().addScaledVector(vec(Math.cos(a), rand(-0.47, 0.94), Math.sin(a)), length);
  tips.branch(base, end, 0.019, 0.004, bark);
  for (let i = 0; i < 10; i++) {
    const leaf = base.clone().lerp(end, 0.12 + 0.095 * i);
    blade(tips, leaf, a + rand(0.64, 1.58) * (i % 2 ? 1 : -1), rand(0.16, 0.33), tint);
  }
}

// Shoots branch off the actual curved axis. Vary both the height and
// azimuth of each fork, leaving some of the older wood bare.
function fork(wood, tips, axis, angle, length, radius, level) {
  const nodes = [[...axis.toArray(), radius]];
  let point = axis;
  const angle0 = angle,
    pitch = rand(-0.17, 0.85);
  for (let j = 1; j <= 6; j++) {
    angle = angle0 + rand(-0.82, 0.82);
    point = point
      .clone()
      .addScaledVector(vec(Math.cos(angle), pitch + rand(-0.58, 0.75), Math.sin(angle)), length / 6);
    nodes.push([...point.toArray(), radius * (1 - (0.94 * j) / 6)]);
  }
  const twig = wood.draw(nodes, 11, 6, 0xe3c9ac, 0.11);
  if (level) {
    for (let i = 0; i < 4; i++)
      fork(
        wood,
        tips,
        twig.getPoint(0.33 + i * 0.21),
        angle0 + (i % 2 ? 1 : -1) * rand(0.55, 1.48),
        length * rand(0.38, 0.77),
        radius * 0.4,
        level - 1,
      );
  }
  for (let i = 0; i < (level ? 2 : 5); i++) {
    spray(tips, twig.getPoint(1 - i * 0.137), angle + rand(-2, 2), rand(0.43, 1.11));
  }
}

// A healed split follows the cambium, with a small raised lip each side
// of a dark recess. Only displace the outward-facing side of the trunk.
function scar(wood, path, t, out, width, length) {
  const p = path.getPoint(t),
    axis = path.getTangent(t);
  const side = vec().crossVectors(axis, out).normalize();
  const normal = vec().crossVectors(side, axis).normalize();
  const v = vec();
  for (let i = 0; i < wood.points.length; i += 3) {
    v.fromArray(wood.points, i).sub(p);
    if (v.dot(normal) < 0.38) continue;
    const h = v.dot(axis) / length;
    if (Math.abs(h) > 1.24) continue;
    const w = v.dot(side) / width + 0.16 * Math.sin(h * 6);
    const d = Math.hypot(w, h);
    if (d > 1.24) continue;
    const inner = 1 - smooth(0.12, 0.75, d);
    const lip = Math.exp(-28 * (d - 0.82) ** 2);
    const pull = width * (lip * 0.31 - inner * 0.82);
    for (let k = 0; k < 3; k++) {
      wood.points[i + k] += normal.getComponent(k) * pull;
      wood.colors[i + k] *= 1 - 0.97 * inner + 0.26 * lip;
    }
  }
}

export function ancientArch({ s, dir, span, rise, materials, obstacles, lights }) {
  setSeed(49117 + s * 53);
  const node = modelRoot('ancient-arch', 'Lembah · ' + s);
  const p = section(s);
  node.position.set(p.x, p.y, -s);
  const wood = new Timber(),
    branches = new Timber(),
    tips = new Twigs(),
    shelf = new Twigs();
  const width = 0.97 + (span - 7) * 0.068,
    tall = 1.02 + (rise - 6.7) * 0.066;
  const lean = rand(-0.75, 0.75),
    bend = rand(-0.69, 0.69),
    twist = rand(-0.9, 0.9);
  const reach = rand(-0.74, 1.6),
    sweep = rand(-0.9, 1.54);
  // Work in the trail's cross-section, with +z facing the approaching car.
  // Both leaders pass through the same transform at the point of fusion.
  function knot([x, y, z, r]: number[]) {
    const u =
      dir *
      (x * width +
        lean * smooth(3, 9, y) +
        bend * Math.sin(0.67 * y) * smooth(2, 10, y) +
        reach * smooth(8, 13, y));
    const v = z + twist * Math.sin(y * 0.65 + x * 0.27) + sweep * smooth(6, 12, y);
    return [
      p.x + (u - p.slope * v) / p.width,
      p.y + y * tall,
      -s + (v + p.slope * u) / p.width,
      r * Math.sqrt(width),
    ];
  }
  function foot(x, z, r) {
    const a = knot([x, 0, z, r]);
    a[1] = height(a[0], a[2]) - 0.64;
    return a;
  }
  const a = foot(-4.91, -0.29, 1.39),
    b = foot(5.34, 0.45, 1.86);
  // The lighter stem props up the inside of the bend. The dominant one
  // continues diagonally across it, then doubles back high above the path.
  const prop = wood.draw(
    [
      a,
      ...[
        [-4.81, 1.66, -0.27, 1.07],
        [-4.44, 3.89, -0.41, 0.87],
        [-3.41, 5.56, -0.59, 1.04],
        [-1.99, 6.66, -0.56, 0.94],
        [-0.51, 7.22, -0.39, 0.74],
        [1.22, 7.45, 0.11, 0.64],
      ].map(knot),
    ],
    36,
    12,
    undefined,
    0.14,
    1,
  );
  const leader = wood.draw(
    [
      b,
      ...[
        [5.22, 1.99, 0.55, 1.49],
        [4.81, 4.29, 0.44, 1.32],
        [3.32, 6.11, 0.27, 1.43],
        [1.28, 7.61, 0.41, 1.33],
        [-1.15, 8.77, 0.72, 1.08],
        [-2.68, 10.32, 0.38, 0.91],
        [-2.94, 11.86, -0.32, 0.8],
        [-2.05, 13.87, 0.04, 0.59],
        [-1.9, 15.73, 0.49, 0.37],
      ].map(knot),
    ],
    53,
    12,
    undefined,
    0.14,
    1,
  );
  for (const spine of wood.grafts) {
    const start = spine[0];
    spine.unshift({ ...start, center: start.center.clone().add(vec(0, -2.6, 0)), distance: -2.6 });
  }
  const limbs = [];
  function limb(nodes, weld = 0) {
    const path = (weld ? wood : branches).draw(nodes.map(knot), 28, 11, 0xffe1c2, 0.145, weld);
    limbs.push(path);
  }
  // Major forks are welded until they separate cleanly from the trunk.
  limb(
    [
      [-2.78, 11.67, -0.29, 0.62],
      [-4.49, 12.22, 0.19, 0.51],
      [-5.37, 13.37, 0.83, 0.41],
      [-7.82, 13.05, 1.8, 0.28],
      [-10, 13.8, 2.01, 0.16],
      [-11.86, 13.99, 1.91, 0.046],
    ],
    0.34,
  );
  limb(
    [
      [-1.21, 8.83, 0.41, 0.82],
      [-0.31, 10.46, -0.57, 0.63],
      [0.86, 11.27, -1.6, 0.48],
      [1.4, 13.22, -1.1, 0.35],
      [3.03, 14.17, -1.54, 0.21],
      [3.4, 16.36, -0.92, 0.045],
    ],
    0.49,
  );
  limb(
    [
      [3.28, 6, 0.2, 0.87],
      [4.52, 7.89, -0.67, 0.68],
      [4.3, 9.4, -1.33, 0.49],
      [5.81, 11.62, -1.64, 0.38],
      [5.42, 13.3, -2.15, 0.26],
      [6.95, 15.42, -2.13, 0.096],
    ],
    0.47,
  );
  limb(
    [
      [-4.27, 3.77, -0.41, 0.61],
      [-5.3, 5.84, -1.1, 0.49],
      [-5.53, 7.81, -1.5, 0.32],
      [-6.78, 9.66, -2.06, 0.27],
      [-7.12, 11.77, -1.23, 0.14],
      [-8.68, 12.59, -1.12, 0.05],
    ],
    0.33,
  );
  // The inside of the arch carries an older folded seam. Its upper part
  // disappears behind the large crossing stem before reaching the light.
  const seam = [
    [-4.38, 3.97, -0.35, 0.38],
    [-3.97, 5.01, 0.32, 0.34],
    [-3.08, 6.28, 0.5, 0.39],
    [-1.87, 6.75, 0.44, 0.29],
    [-1.05, 7.35, 0.19, 0.31],
    [0.15, 7.37, 0.26, 0.32],
  ];
  wood.draw(seam.map(knot), 24, 8, undefined, 0.14, 1);
  const feet = [rootFan(wood, prop, a, 0.48, s), rootFan(wood, leader, b, 0.32, s + 3)];
  wood.fuse(0.155);
  const out = vec(-p.slope, 0, 1).normalize();
  scar(wood, leader, 0.455, out, 0.34, 1.35);
  scar(wood, leader, 0.21, out.clone().add(vec(dir * 0.54, 0, 0)), 0.41, 0.89);
  scar(wood, prop, 0.61, out, 0.29, 1.21);
  scar(wood, prop, 0.86, out.clone().add(vec(0, -0.79, 0)), 0.37, 0.65);
  scar(wood, leader, 0.34, out.clone().negate(), 0.35, 1.23);
  limb([
    [-2.06, 13.84, 0.02, 0.45],
    [-1.9, 15.73, 0.49, 0.38],
    [-0.71, 16.63, 1.3, 0.29],
    [-0.96, 18.01, 2.9, 0.16],
    [0.24, 19.62, 3.5, 0.04],
  ]);
  limb([
    [5.13, 2.33, 0.51, 0.56],
    [6.24, 3.48, 1.46, 0.39],
    [6.03, 5.65, 1.75, 0.32],
    [6.42, 6.84, 1.69, 0.28],
    [7.51, 7.53, 2.17, 0.22],
    [8.18, 9.09, 1.62, 0.15],
    [9.62, 10.26, 1.84, 0.06],
  ]);
  limb([
    [6.07, 5.53, 1.75, 0.22],
    [7.41, 5.92, 1.56, 0.14],
    [8.12, 6.76, 0.93, 0.11],
    [9.9, 7.17, 0.41, 0.047],
  ]);
  limb([
    [-4.58, 3.72, -0.24, 0.33],
    [-5.28, 4.61, 0.86, 0.24],
    [-5.79, 6.27, 1.33, 0.19],
    [-6.81, 6.38, 2.43, 0.13],
    [-8.27, 8.53, 3.25, 0.047],
  ]);
  limb([
    [-2.54, 10.76, 0.4, 0.44],
    [-2.38, 12.41, 1.89, 0.32],
    [-3.36, 14.46, 2.33, 0.23],
    [-3.04, 15.1, 3.29, 0.16],
    [-4.42, 16.6, 4.68, 0.06],
  ]);
  limb([
    [2.12, 7.35, 0.49, 0.41],
    [2.89, 9.22, 1.63, 0.28],
    [2.56, 10.69, 2.43, 0.22],
    [3.1, 11.73, 3.45, 0.17],
    [3.05, 13.49, 4.33, 0.09],
    [4.5, 14.23, 5.67, 0.045],
  ]);
  // Smaller epicormic branches twist back across the front of the bark.
  // Let short shoots interrupt the silhouette below the higher canopy.
  const shoots = [
    [
      [4.74, 3.91, 0.5, 0.36],
      [5.21, 4.88, 1.76, 0.26],
      [5.65, 5.89, 1.97, 0.2],
      [5.61, 7.18, 1.82, 0.17],
      [5.03, 8.18, 2.33, 0.14],
      [5.4, 9.23, 2.66, 0.094],
      [5.16, 10.34, 3.12, 0.04],
    ],
    [
      [-4.72, 4.04, -0.4, 0.19],
      [-5.57, 5.21, 0.4, 0.14],
      [-5.34, 6.46, 1.03, 0.11],
      [-5.9, 7.18, 1.24, 0.09],
      [-5.72, 8.24, 1.19, 0.054],
      [-6.4, 9, 1.26, 0.014],
    ],
    [
      [-1.91, 9.61, 0.68, 0.32],
      [-2.19, 10.53, 1.51, 0.25],
      [-1.84, 11.75, 1.86, 0.19],
      [-2.17, 12, 2.29, 0.15],
      [-2, 13.2, 2.49, 0.103],
      [-0.95, 13.97, 3.25, 0.047],
    ],
    [
      [3.67, 5.96, 0.49, 0.24],
      [4.04, 7.17, 1.64, 0.18],
      [3.31, 8.23, 1.86, 0.13],
      [3.51, 8.99, 2.76, 0.1],
      [2.94, 9.53, 3.13, 0.076],
      [3.1, 10.38, 3.6, 0.027],
    ],
    [
      [-4.45, 4.52, -0.4, 0.28],
      [-3.53, 5.46, -1.54, 0.2],
      [-2.18, 5.81, -2.14, 0.14],
      [-1.76, 6.4, -2.33, 0.117],
      [-0.84, 6.84, -2.54, 0.067],
      [-0.63, 7.41, -2.68, 0.034],
    ],
  ];
  for (const [index, nodes] of shoots.entries()) {
    if (index >= 3 && rand() < 0.33) continue;
    const shoot = branches.draw(nodes.map(knot), 26, 9, 0xe8c5a3, 0.18);
    for (let j = 0; j < 4; j++) {
      const angle = rand(-1.74, 1.74) + ((j % 2 === 0) === dir > 0 ? 0 : Math.PI);
      fork(branches, tips, shoot.getPoint(0.51 + 0.163 * j), angle, rand(0.85, 1.85), rand(0.03, 0.066), 0);
    }
  }
  for (const path of limbs) {
    const tangent = path.getTangent(0.8);
    const angle = Math.atan2(tangent.z, tangent.x);
    for (let j = 0; j < 4; j++) {
      const t = j === 3 ? 1 : rand(0.37, 0.49) + 0.18 * j;
      fork(
        branches,
        tips,
        path.getPoint(t),
        angle + (j % 2 ? 1 : -1) * rand(0.31, 1.43),
        rand(1.83, 3.64),
        rand(0.059, 0.115),
        1,
      );
    }
  }
  for (const [x, , z, r] of [a, b]) obstacles.push({ x, z, r, top: Infinity, name: '古树根' });
  for (const [path, t] of [
    [prop, 0.47],
    [leader, 0.235],
    [leader, 0.304],
  ] as const) {
    const base = path.getPoint(t);
    const end = base.clone().addScaledVector(out, path === prop ? 1.12 : 1.55);
    end.y -= rand(1.26, 1.72);
    end.x += dir * (path === prop ? 0.41 : t < 0.25 ? 0.39 : -0.27);
    const mid = base.clone().lerp(end, 0.8);
    mid.y += 0.49;
    tips.branch(base, mid, 0.054, 0.026, col(0x5b6933));
    tips.branch(mid, end, 0.026, 0.014, col(0x748338));
    for (let j = 0; j < 6; j++)
      blade(tips, mid.clone().lerp(end, j * 0.143), j * 2.41, 0.17 + rand() * 0.15, col(0x6a8133));
    const r = rand(0.45, 0.76);
    const lamp = mesh(node, materials.bell[0], materials.bell[1], 0, 0, 0, false);
    lamp.position.copy(end).sub(node.position);
    lamp.scale.setScalar(r);
    lamp.name = '铃兰灯';
    lights.push([end.x, end.y - 0.42 * r, end.z, r * 0.8]);
  }

  // Ground sampling uses world coordinates. Rebase the finished meshes
  // together so the catalogue and the road share the complete assembly.
  function put(name, g, m, cast = false) {
    const part = mesh(node, g.translate(-p.x, -p.y, s), m, 0, 0, 0, cast);
    part.name = name;
  }
  const surface = relief(wood.build(), feet);
  fitRoots(surface, null, obstacles, shelf);
  surface.userData.previewDirection = [-p.slope, 0.12, 1];
  const pads = rootVelvet(surface, s);
  put('交错主干与板根', surface, materials.bark, true);
  put('侧枝与细梢', branches.build(), materials.bark, true);
  put('枝头新叶', tips.build(), materials.leaves);
  if (shelf.points.length) put('层孔菌', shelf.build(), materials.leaves);
  if (pads) put('拱门绒苔', pads, materials.moss);
  return node;
}
