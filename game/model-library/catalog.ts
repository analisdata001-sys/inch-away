// The source modules own the geometry. This index describes the actual models,
// including objects built in batches and variants sharing a display name.
import { Color, Group, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { plantPrototype } from '../shared/roadside.ts';
import { woodFinish } from './tree-bark.ts';
import { registry } from './registry.js';
import { modelParts } from './parts.ts';
import { specimens, specimen } from '../plant-library/plants.ts';
import { ground as woodlandGround } from '../segment-01/src/ground.ts';

const aliases = {
  'Alpine floor': '道路与地形',
  'Alpine divide': '高山分水岭',
  'Granite outcrops': '花岗岩群',
  'Alpine forest': '高山远林',
  'Pass firs': '垭口冷杉',
  'Dry meadow': '草甸短草',
  'Glacial lake': '冰川湖',
  'Snowmelt ford': '融雪浅滩',
  Rainwater: '路面积水',
  'Snow on luggage': '行李箱积雪',
};
const files = new Map();
function source(path, names) {
  for (const name of names.split(' ')) files.set(name, path + '.ts');
}
source('journey/arch', '星芒传送门');
source('shared/beetle', '黄色甲壳虫 车身外壳 车厢与车窗 翼子板与车灯 引擎盖与饰条 白边轮胎与轮毂 车顶行李箱');
source('shared/luggage-snow', '行李箱积雪');
source('shared/post-office', '林间邮局');
source('shared/stone', '路肩风化岩 路肩碎砾');
source('shared/puddle-grid', '融雪浅滩 路面积水');
source('segment-01/src/cottage', '红门树屋 树屋门窗 林间树干');
source('segment-01/src/canopy', '林间树枝 林间树冠');
source(
  'segment-01/src/plants',
  '树屋蘑菇 林边伞菇 树屋蘑菇群 林下花蕊 林边伞菇群 林地巨石 林下草木 树屋垂藤 林地落叶 林地蕨丛',
);
source('segment-01/src/ground', '树屋碎石 树屋苔石 林地路面');
source('segment-01/src/stream', '桥下溪流 桥下溪石 溪边芦苇');
source('segment-02/src/forest', '山路指路牌 山门苔岩 林线树干 林线树枝 林线树冠');
source('segment-02/src/ground', '道路与地形');
source('segment-02/src/cairns', '玛尼堆');
source('segment-02/src/landmarks', '风力发电机 风机基座 风机叶轮 气象观测台 三杯风速计 风向标 风向袋');
source('segment-02/src/observatory', '云脊气象小站');
source('segment-02/src/alpine', '高山分水岭');
source('segment-02/src/foothills', '高山远林 花岗岩群 垭口冷杉');
source('segment-02/src/lakes', '冰川湖');
source('segment-03/src/scree', '山口碎砾 雪坡山石 山口岩壁 风雪垭口路牌');
source('segment-03/src/treeline', '雪谷远林 山地冷杉 初雪冷杉 负雪冷杉 雾凇桦树 霜果灌丛 山莓 霜草 枯穗');
source('segment-03/src/outcrops', '垭口层岩');
source('segment-03/src/islands', '云上林岛 岛顶泉潭 浮岩 浮岛枫树 金叶树 崖边灌木与藤蔓');
source('segment-03/src/cascades', '悬泉');
source('segment-03/src/cloud-bay', '湖上白鸥');
source('segment-04/src/ancients', '翡翠树冠 叶影');
source('segment-04/src/forest', '铃兰茎与挂灯枝');
source('model-library/models/valley-oak', '千灯古树 古树主干 枝梢新叶 树影');
source('segment-04/src/roots', '根侧层孔菌');
source('segment-04/src/botany', '林下小花 溪岸细草 溪谷蕨 苔间草 铃兰灯');
source('segment-04/src/mushrooms', '赤伞 青玉菌伞 幼伞 菌伞倒影');
source('segment-04/src/butterflies', '蓝翅蝶');
source('segment-04/src/water', '林间瀑布 林间溪流');
source('segment-04/src/stone', '碎石 长苔溪石 苔垫与孢子梗');
source('model-library/models/valley-oak', '根脊绒苔');
source('segment-05/src/hermits', '寄居蟹 斑纹螺壳 步足');
source('segment-05/src/headland', '潮汐灯塔 灯塔基岩 海岛阔叶林 远海岛屿');
source('segment-05/src/shells', '珍珠母螺拱 蔷薇海星 扇贝 月亮螺 浅滩海星 小海星');
source('segment-05/src/shorelife', '椰树 椰干 椰叶 沙丘野花');
source('segment-05/src/tide', '珊瑚白沙 潮池与海浪');
source('segment-05/src/reef', '浅滩白礁');
source('segment-05/src/finish', '潮池海玻璃');
source(
  'segment-01/src/valley',
  '花坡木栅栏 花坡风车 溪流木桥 路灯与邮筒 六角路灯 林间邮筒 林间灌丛 林间落叶 路边砂砾',
);
source(
  'segment-02/src/meadow',
  '草甸灌丛 山道砂砾 草甸落叶 牧场围栏与护桩 牧场木栅栏 海拔标牌 风旗木桩 山坡短草 草甸短草',
);
source(
  'segment-03/src/gardens',
  '秋谷林带 湖心秋枫 朱枫 金枫 山毛榉 溪边花丛 岸边枯穗 枫叶 溪石 风中枫叶 湖岸礁石',
);
source('segment-05/src/coast', '碎珊瑚');
source('shared/roadside', '路边草丛 路边野花 路旁蕨丛');
const plantFile = (id) => {
  if (['oak', 'willow', 'cherry', 'birch'].includes(id)) return 'broadleaf';
  if (['pine', 'fir'].includes(id)) return 'conifers';
  if (['twig', 'maple'].includes(id)) return 'maple';
  if (['cap', 'stone'].includes(id)) return 'forest';
  return 'meadow';
};
function category(name, file) {
  if (file.includes('beetle') || name === '行李箱积雪') return 'Kendaraan';
  if (/甲壳虫|树屋$|邮局|气象小站|灯塔$|木桥|风车|发电机|传送门|螺拱|云上林岛|千灯古树|古树拱门/.test(name))
    return 'Landmark';
  if (/鸥|蟹|螺壳|步足|海星|蝶|扇贝|月亮螺/.test(name)) return 'Hewan & Kerang';
  if (/岩|石|砾|山口|白礁|海玻璃|珊瑚|基岩/.test(name) && !name.includes('白沙')) return 'Batuan';
  if (/瀑|流|泉|水|湖|浅滩|地形|分水岭|白沙|潮池|岛屿|路面/.test(name)) return 'Medan & Perairan';
  if (/牌|椅|围栏|栅栏|邮筒|路灯|木桩|护桩|气象观测台|风速计|风向|风机|玛尼堆|铃兰灯/.test(name))
    return 'Fasilitas';
  return 'Flora & Jamur';
}
// These are particle emitters, camera masks and dynamic screen-space traces.
const effects = new Set([
  'Tyre spray',
  'Snow spray',
  'Wheel tracks in snow',
  '枝头落雪',
  '飞溅水珠',
  '林间萤火',
  '瀑底水雾',
  '轮侧水帘',
  '潮沙车辙',
  '门中远景',
]);
const assemblies = new Set([
  '红门树屋',
  '树屋蘑菇群',
  '林下花蕊',
  '林边伞菇群',
  '花坡木栅栏',
  '花坡风车',
  '溪流木桥',
  '林间邮局',
  '路灯与邮筒',
  '山路指路牌',
  '牧场围栏与护桩',
  '风旗木桩',
  '风力发电机',
  '云脊气象小站',
  '风雪垭口路牌',
  '寄居蟹',
  '潮汐灯塔',
  '星芒传送门',
  '黄色甲壳虫',
]);
const alsoShow = new Set([
  '三杯风速计',
  '风向标',
  '风向袋',
  '白边轮胎与轮毂',
  '风机基座',
  '风机叶轮',
  '灯塔基岩',
  '斑纹螺壳',
  '步足',
  '玛尼堆',
  '溪边芦苇',
  '桥下溪石',
  '桥下溪流',
  'Snow on luggage',
]);

function standalone(o) {
  return (
    o.isMesh &&
    !effects.has(o.name) &&
    o.geometry.attributes.position?.count &&
    !(o.material.isMeshBasicMaterial && o.material.polygonOffset && o.material.transparent)
  );
}
function groupParts(root) {
  const inverse = root.matrixWorld.clone().invert();
  const parts = [];
  root.traverse((o) => {
    if (!standalone(o) || o.isInstancedMesh || o.name === 'Snow on luggage') return;
    if (root.name === '星芒传送门' && o.material.isShaderMaterial) return;
    if (root.name === '溪流木桥' && alsoShow.has(o.name)) return;
    if (o.name === '玛尼堆') return;
    parts.push({
      geometry: o.geometry,
      material: o.material,
      name: o.name || o.material.name,
      matrix: new Matrix4().multiplyMatrices(inverse, o.matrixWorld),
    });
  });
  return parts;
}
function single(o, geometry = o.geometry) {
  // Snapshot just one representative per shape before distance culling
  // repacks the buffers. Keep the aspect ratio and its per-instance colour.
  const matrix = new Matrix4();
  let color;
  if (o.isInstancedMesh) {
    o.getMatrixAt(0, matrix);
    if (o.instanceColor) o.getColorAt(0, (color = new Color()));
    const size = new Vector3().setFromMatrixScale(matrix);
    if (size.x * size.y * size.z > 0) matrix.makeScale(size.x, size.y, size.z);
    else matrix.identity();
  } else matrix.compose(new Vector3(), o.quaternion, o.scale);
  return { geometry, material: o.material, matrix, color };
}
export function metrics(parts) {
  let vertices = 0,
    triangles = 0;
  for (const { geometry: g } of parts) {
    const n = g.attributes.position.count;
    vertices += n;
    triangles += Math.floor(Math.min(g.drawRange.count, (g.index?.count ?? n) - g.drawRange.start) / 3);
  }
  return { vertices, triangles, materials: new Set(parts.map((p) => p.material)).size };
}

export function collectModels(scene, roots, itinerary, maps) {
  const entries = new Map();
  function add(segment, name, key, build, count = 1, label = '', plant = null, modelId = null) {
    const id = segment + '/' + name;
    if (!entries.has(id)) {
      const file = modelId
        ? 'model-library/models/' + modelId + '.ts'
        : plant
          ? 'plant-library/' + plantFile(plant.id) + '.ts'
          : files.get(name);
      entries.set(id, {
        id,
        name,
        segment,
        source: file ? 'game/' + file : 'Belum terdaftar',
        category: registry[modelId]?.category ?? category(name, file ?? ''),
        modelId,
        keywords: registry[modelId]?.keywords,
        versions: new Map(),
      });
    }
    const versions = entries.get(id).versions;
    if (!versions.has(key)) versions.set(key, { label, count: 0, ...build() });
    versions.get(key).count += count;
  }
  const shared = '00';
  const segments = new Map([
    [roots.woods, '01'],
    [roots.climb, '02'],
    [roots.fields, '02'],
    [roots.highlands, '02'],
    [roots.grove, '04'],
    [roots.coast, '05'],
  ]);
  const palms = new Map();
  function visit(o, segment, inside = false) {
    if (o.name === '雪山垭口') segment = '03';
    if (o.userData.segment) segment = o.userData.segment;
    if (o.userData.centerZ != null) segment = itinerary.at(o.userData.centerZ).id;
    const name =
      o === roots.car ? '黄色甲壳虫' : o.name === '千灯古树' ? '古树主干' : aliases[o.name] || o.name;
    const saved = modelParts.get(o);
    const { modelId, variant } = o.userData;
    if (modelId) {
      add(
        segment,
        registry[modelId].name,
        variant,
        () => ({ parts: saved?.parts ?? groupParts(o) }),
        1,
        variant,
        null,
        modelId,
      );
      inside = true;
    } else if (saved)
      add(segment, saved.name, saved.separate ? o : saved.name, () => ({ parts: saved.parts }));
    if (assemblies.has(name) || (o.isGroup && alsoShow.has(o.name))) {
      const key = ['寄居蟹', '白边轮胎与轮毂'].includes(name) ? name : o;
      if (name === '红门树屋') {
        const local = o.matrixWorld.clone().invert();
        const door = groupParts(o);
        const parts = [...door];
        for (const sibling of o.parent.children) {
          if (['cottage-trunk', 'cottage-roots', 'cottage-crown'].includes(sibling.userData.modelId)) {
            const transform = local.clone().multiply(sibling.matrixWorld);
            for (const part of groupParts(sibling)) {
              parts.push({ ...part, matrix: transform.clone().multiply(part.matrix), name: sibling.name });
            }
          }
        }
        add(segment, name, key, () => ({ parts }));
        add(segment, '树屋门窗', key, () => ({ parts: door }));
      } else add(segment, name, key, () => ({ parts: groupParts(o) }));
      inside = true;
    } else if ((!inside || alsoShow.has(o.name)) && standalone(o)) {
      const plant = o.userData.plant;
      const shape = plant ? plantPrototype(o.geometry) : o.geometry;
      const label = { mature: 'Dewasa', young: 'Bibit', old: 'Tua' }[plant?.age] || '';
      const title = name || 'Mesh Pemandangan';
      const near = o.userData.nearGeometry;
      const tile = o.userData.buildDetail;
      if (near) add(segment, title, near, () => ({ parts: [single(o, near)] }), o.count, 'Dekat');
      add(
        segment,
        title,
        shape,
        () => ({ parts: [single(o, shape)] }),
        o.count ?? 1,
        tile ? 'Jauh · Z ' + o.userData.centerZ : near ? 'Jauh' : label,
        plant,
      );
      if (tile)
        add(
          segment,
          title,
          tile,
          () => ({
            generate() {
              const it = tile();
              let step = it.next();
              while (!step.done) step = it.next();
              return [single(o, step.value)];
            },
          }),
          1,
          'Dekat · Z ' + o.userData.centerZ,
        );
      if (name === '椰干') palms.set(o.instanceMatrix.array[14], o);
      if (name === '椰叶') {
        const trunk = palms.get(o.instanceMatrix.array[14]);
        if (trunk)
          add(segment, '椰树', trunk.geometry, () => ({ parts: [single(trunk), single(o)] }), o.count);
      }
    }
    for (const child of o.children) visit(child, segment, inside);
  }
  // Run once before sceneryIndex detaches the distant woodland and terrain.
  scene.updateMatrixWorld(true);
  for (const o of scene.children) visit(o, segments.get(o) || shared);
  for (let i = 0; i < 22; i++)
    add(
      '01',
      '林地路面',
      i,
      () => ({
        generate() {
          const group = new Group();
          woodlandGround(group, maps, i);
          return [single(group.children[0])];
        },
      }),
      1,
      'Versi Mandiri · Petak ' + (i + 1),
    );
  // Full-detail plants use the same seeded factories as the plant study.
  const paint = new MeshStandardMaterial({ vertexColors: true });
  const layers = {};
  for (const name of ['bark', 'branches', 'paper']) {
    const finish = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      map: maps.bark_brown_02_diff,
      normalMap: maps.bark_brown_02_nor_gl,
    });
    finish.userData.previewSurface = (copy) => woodFinish(copy, name);
    layers[name] = finish;
  }
  const paints = new Proxy(layers, { get: (target, name) => target[name] ?? paint });
  for (const { id, name } of specimens) {
    for (let variant = 0; variant < 3; variant++) {
      add(
        shared,
        name,
        variant,
        () => ({
          generate() {
            const plant = specimen(id, paints, variant, true);
            plant.updateMatrixWorld();
            return groupParts(plant);
          },
        }),
        1,
        'Versi Detail Herbarium',
        { id },
      );
    }
  }
  const order = [
    '黄色甲壳虫',
    '红门树屋',
    '林间邮局',
    '溪流木桥',
    '花坡风车',
    '风力发电机',
    '玛尼堆',
    '云脊气象小站',
    '风雪垭口路牌',
    '云上林岛',
    '千灯古树',
    '青玉菌伞',
    '珍珠母螺拱',
    '潮汐灯塔',
    '寄居蟹',
    '星芒传送门',
  ];
  const rank = (item) => (order.includes(item.name) ? order.indexOf(item.name) : 100 + Number(item.segment));
  return [...entries.values()]
    .map((item) => ({ ...item, versions: [...item.versions.values()] }))
    .sort((a, b) => rank(a) - rank(b));
}
