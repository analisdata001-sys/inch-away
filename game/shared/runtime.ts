import * as T from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export async function runtime(title: string) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, innerWidth / innerHeight, 0.125, 1720);
  const renderer = new T.WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  const el = renderer.domElement;
  const capture = location.search.includes('capture');
  const handheld = matchMedia('(pointer:coarse)').matches;
  el.setAttribute('aria-label', title + '. Gunakan W, A, S, D atau tombol panah untuk mengemudi, spasi untuk rem, seret layar untuk melihat pemandangan.');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const maps: Record<string, T.Texture> = {},
    loader = new T.TextureLoader();
  await Promise.all(
    Object.entries(window.maps).map(async ([name, data]) => {
      if (name === 'autumn_forest_04') {
        const env = await new RGBELoader().loadAsync(data);
        env.mapping = T.EquirectangularReflectionMapping;
        scene.environment = env;
      } else {
        const m = await loader.loadAsync(data);
        if (name.endsWith('diff')) m.colorSpace = T.SRGBColorSpace;
        m.wrapS = m.wrapT = T.RepeatWrapping;
        m.anisotropy = 8;
        maps[name] = m;
      }
    }),
  );
  delete window.maps;
  scene.background = new T.Color(0xcde2f2);

  function mount(draw: () => void) {
    function resize() {
      const limit = capture ? 2880 : handheld ? 1024 : 1280;
      renderer.setPixelRatio(Math.min(devicePixelRatio, limit / Math.max(innerWidth, innerHeight)));
      renderer.setSize(innerWidth, innerHeight);
      draw();
    }
    resize();
    document.body.append(el);
    document.querySelector('#loading').remove();
    window.sceneReady = true;
    addEventListener('resize', resize);
  }
  return { scene, camera, renderer, el, capture, handheld, maps, mount };
}

export function loadFailed(error: unknown) {
  document.querySelector('#loading').textContent = 'Gagal memuat. Gunakan browser yang mendukung WebGL 2.';
  console.error(error);
}
