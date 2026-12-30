import { drawStrike } from './lightning.ts';
import { settle, surface } from './accumulation.ts';
import { precipitation } from './precipitation.ts';
import { weatherPanel } from './weather-panel.ts';
import * as T from 'three';
import { cloudAtlas } from './cumulus.ts';
import { skyUniforms as sky } from './sky.ts';

// Percentages except for the solar angles (degrees) and wind (m/s).
const presets = {
  clear: { name: 'Cerah', cover: 0, haze: 0, wind: 2, elevation: 48 },
  fair: { name: 'Cerah Berawan', cover: 43, haze: 0, wind: 4 },
  cloudy: { name: 'Mendung', cover: 87, haze: 13, wind: 5 },
  fog: { name: 'Kabut Gunung', cover: 75, haze: 93, wind: 1 },
  rain: { name: 'Hujan', cover: 91, haze: 33, wind: 6, intensity: 66 },
  snow: { name: 'Hujan Salju', cover: 82, haze: 48, wind: 3, intensity: 65 },
  storm: { name: 'Badai Petir', cover: 99, haze: 42, wind: 10, intensity: 88 },
  sunset: { name: 'Senja', cover: 41, haze: 2, wind: 2, elevation: 9, azimuth: 16 },
};
const ranges: Record<string, [string, number, number, string]> = {
  cover: ['Tutupan Awan', 0, 100, '%'],
  intensity: ['Intensitas', 0, 100, '%'],
  wind: ['Kecepatan Angin', 0, 16, ' m/s'],
  haze: ['Kabut', 0, 100, '%'],
  elevation: ['Tinggi Matahari', 3, 85, '°'],
  azimuth: ['Arah Matahari', -180, 180, '°'],
  brightness: ['Kecerahan', 35, 165, '%'],
};
const fair = { preset: 'fair' };
export interface WeatherSettings {
  preset: string;
  cover: number;
  wind: number;
  intensity: number;
  elevation: number;
  azimuth: number;
  brightness: number;
  haze?: number;
}
export interface WeatherController {
  set(preset: string, adjustments?: Partial<WeatherSettings>): void;
  reset(): void;
  strike(): void;
  readonly surface: { roof: number; hood: number; road: number; wet: number };
  readonly settings: WeatherSettings;
}

export function createWeather(scene, renderer, camera, capture, handheld) {
  const drops = precipitation(handheld);
  const bake = cloudAtlas(renderer, handheld, sky);
  const params = new URLSearchParams(location.search);
  const initial = params.get('weather');
  const hasPreset = Object.hasOwn(presets, initial);
  let manual =
    hasPreset || Object.keys(ranges).some((key) => params.has(key) && Number.isFinite(+params.get(key)));
  let defaults;
  const groundSnow = new Map();
  const forward = new T.Vector3();
  let settings: WeatherSettings,
    pending = true,
    flash = 0,
    since = 0,
    next = 7,
    time = 0,
    cooldown = 0;
  let rebake;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let refresh = () => {};
  const wake = () => dispatchEvent(new Event('weatherchange'));
  function apply(preset, adjustments: { reset?: boolean } & Record<string, unknown> = {}) {
    const before = settings;
    if (preset !== settings?.preset || adjustments.reset) {
      settings = { preset, elevation: 36, azimuth: -5, brightness: 100, intensity: 0, ...presets[preset] };
      if (preset === defaults.preset) Object.assign(settings, defaults);
      next = 6;
      since = 0;
      flash = 0;
    } else settings = { ...settings };
    for (const [key, [, lo, hi]] of Object.entries(ranges)) {
      if (Number.isFinite(+adjustments[key])) settings[key] = T.MathUtils.clamp(+adjustments[key], lo, hi);
    }
    const { cover, azimuth, elevation, brightness, haze } = settings;
    const alt = (elevation * Math.PI) / 180,
      az = (azimuth * Math.PI) / 180;
    sky.solarDir.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
    const gray = T.MathUtils.smoothstep(cover, 47, 87);
    const dusk = 1 - T.MathUtils.smoothstep(elevation, 4, 26);
    const mist = haze / 100;
    sky.atmosphere.value.set(gray, mist, dusk, 0);
    // Leave room for pale mist at low values. The last third of the slider
    // reduces the visible range to a few car lengths beyond the chase camera.
    sky.fogExtinction.value = 0.009 * mist + 0.47 * mist ** 7;
    sky.storm.value = preset === 'storm' ? 1 : preset === 'rain' ? 0.49 : 0;
    sky.rain.value = preset === 'rain' || preset === 'storm' ? settings.intensity / 100 : 0;
    renderer.toneMappingExposure = (1.02 * brightness) / 100;
    if (
      !before ||
      preset !== before.preset ||
      ['cover', 'azimuth', 'elevation'].some((k) => before[k] !== settings[k])
    ) {
      // Respond to the light immediately. A dragged slider can send dozens of
      // values a second, so wait for the last one before rebuilding the volume.
      clearTimeout(rebake);
      const invalidate = () => {
        pending = true;
        scene.userData.lightVersion = (scene.userData.lightVersion ?? 0) + 1;
        wake();
      };
      if (capture || !before || preset !== before.preset || adjustments.reset) invalidate();
      else rebake = setTimeout(invalidate, 130);
    }
    refresh();
    wake();
  }
  function strike() {
    if (cooldown > 0) return;
    camera.getWorldDirection(forward);
    const yaw =
      Math.atan2(forward.x, forward.z) + (Math.random() - 0.5) * Math.min(0.45, camera.aspect * 0.26);
    sky.strike.value.set(Math.sin(yaw), Math.cos(yaw));
    drawStrike(sky.discharge);
    dispatchEvent(new CustomEvent('thunder', { detail: 0.48 + Math.random() * 0.75 }));
    flash = 0.52;
    cooldown = 1.8;
    since = 0;
    next = 7 + Math.random() * 9;
    wake();
  }
  function update(dt, open, local = fair) {
    // Resolve the first pose before applying any URL overrides, including in capture mode.
    if (!defaults) {
      defaults = local;
      window.weather = api;
      apply(hasPreset ? initial : local.preset, Object.fromEntries(params));
      if (!capture) refresh = weatherPanel(api, presets, ranges);
    } else if (defaults !== local) {
      // The car carries snow through a portal. Snow on the road stays behind.
      groundSnow.set(defaults, surface.value.z);
      surface.value.z = groundSnow.get(local) ?? 0;
      defaults = local;
      if (!manual) apply(local.preset, { reset: true });
    }
    const changing = settle(dt, settings);
    if (pending) {
      bake(settings.cover / 100);
      pending = false;
    }
    sky.skyOpen.value = open;
    time += dt;
    const { wind, preset } = settings;
    drops.update(dt, settings);
    // Keep the sheltered woodland still on a parked default view.
    const drift =
      wind > 0 && settings.cover > 0 && (open > 0.08 || preset !== 'fair' || wind !== presets.fair.wind);
    if (drift) sky.cloudShift.value += dt * wind * 0.0012;
    sky.windSpeed.value = wind;
    sky.rainTime.value = time;
    since += dt;
    cooldown = Math.max(0, cooldown - dt);
    if (preset === 'storm' && since >= next && !reduced.matches) strike();
    flash = Math.max(0, flash - dt);
    const age = 0.52 - flash;
    sky.atmosphere.value.w =
      flash > 0
        ? 0.82 * Math.exp(-age * 11) + 0.31 * Math.exp(-((age - 0.123) ** 2) / 0.0018) + (0.18 * flash) / 0.52
        : 0;
    return (
      changing ||
      drift ||
      cooldown > 0 ||
      (preset === 'storm' && !reduced.matches) ||
      sky.rain.value > 0 ||
      (preset === 'snow' && settings.intensity > 0)
    );
  }
  const api: WeatherController = {
    set(preset, adjustments) {
      if (!Object.hasOwn(presets, preset)) return;
      manual = true;
      apply(preset, adjustments);
    },
    reset() {
      manual = false;
      apply(defaults.preset, { reset: true });
    },
    strike,
    get surface() {
      const { x: roof, y: hood, z: road, w: wet } = surface.value;
      return { roof, hood, road, wet };
    },
    get settings() {
      return { ...settings };
    },
  };
  return {
    update,
    drops,
    get precipitating() {
      return sky.rain.value > 0 || (settings.preset === 'snow' && settings.intensity > 0);
    },
  };
}
