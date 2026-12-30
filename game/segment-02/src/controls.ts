import { destination } from '../../segment-03/src/route.ts';
import { label } from '../../shared/indonesian.ts';
import { drivingFrames, motionFps } from '../../shared/frames.ts';
import { audioSystem } from './sound.ts';
import { bindOrbit } from '../../shared/orbit-input.ts';
import { height } from './ground.ts';
import { startZ, exitZ, episode1Handoff, handoff, previewEndZ } from './route.ts';
import { drive, startRide, blockedBy } from './drive.ts';

export function controls(el, compose, capture, obstacles, route) {
  const surface = route?.height ?? height;
  const advance = route?.drive ?? drive;
  const nearby = route?.nearby ?? (() => obstacles);
  const $ = (sel) => document.querySelector(sel);
  const notice = $('#notice'),
    next = $('#next'),
    wheel = $('#steer');
  const ep1Key = 'acorn-post.episode1.exit';
  const ep2Key = 'acorn-post.episode2.exit';
  const itinerary = route?.itinerary;
  const menu = route?.menu;
  // The standalone mountain page keeps its original preview button.
  const stationPreview = !route?.third && (!itinerary || itinerary.last.previewEndZ === previewEndZ);
  let preview = stationPreview && location.hash === '#next';

  function atStation({ x, z, yaw }) {
    return (
      Number.isFinite(x) &&
      Number.isFinite(z) &&
      Number.isFinite(yaw) &&
      z <= -855 &&
      z >= exitZ &&
      !blockedBy(x, z, yaw, obstacles, previewEndZ)
    );
  }

  function loadStartPose() {
    const approach = menu?.lookouts?.get(location.hash) ?? itinerary?.portals.get(location.hash);
    if (approach) return approach;
    if (location.hash === '#station') return { ...handoff, z: -850 };
    if (location.hash === '#next') {
      try {
        const saved = JSON.parse(localStorage.getItem(ep2Key));
        if (saved && atStation(saved)) {
          // The old station car park reached past the new gate.
          const gate = itinerary?.byHash.get('#segment-02')?.exitS;
          if (gate != null && -saved.z > gate - 1.65) return itinerary.portals.get('#portal-02');
          return saved;
        }
      } catch {}
      return handoff;
    }
    if (route?.third) return handoff;
    if (itinerary && location.hash !== '#post')
      return (itinerary.byHash.get(location.hash) ?? route.departure ?? itinerary.list[0]).start;
    try {
      const prev = JSON.parse(localStorage.getItem(ep1Key));
      if (
        prev &&
        Number.isFinite(prev.x) &&
        Math.abs(prev.x - episode1Handoff.x) < 3.6 &&
        Number.isFinite(prev.yaw) &&
        prev.z === startZ &&
        !blockedBy(prev.x, startZ, prev.yaw, obstacles)
      )
        return prev;
    } catch {}
    return episode1Handoff;
  }

  function departure(pose) {
    const initial = startRide(pose, preview || route?.third);
    if (itinerary && !preview) initial.limit = itinerary.last.exitZ;
    initial.elevation = surface(initial.x, initial.z);
    return initial;
  }
  const ride = departure(loadStartPose());
  const sound = audioSystem(ride);
  const state = { spin: 0, lift: 0, zoom: 1, ride };
  const keys = new Set(),
    presses = new Map(),
    pointers = new Map();
  let tipTimer;
  const { queue, stop } = drivingFrames(tick, capture, () => menu?.open);

  function hint(text) {
    clearTimeout(tipTimer);
    notice.textContent = text;
    notice.style.opacity = 1;
    tipTimer = setTimeout(() => (notice.style.opacity = 0), 4200);
  }
  function clearInput() {
    keys.clear();
    pointers.clear();
    presses.clear();
    document.querySelectorAll('.held').forEach((b) => b.classList.remove('held'));
  }
  function centerWheel() {
    ride.steer = 0;
    queue();
  }
  wheel.onclick = centerWheel;
  function indicate(r) {
    wheel.querySelector('svg').style.transform = 'rotate(' + -r.steer * 238 + 'deg)';
    const deg = Math.round((Math.abs(r.steer) * 180) / Math.PI);
    wheel.querySelector('span').textContent = deg ? (r.steer > 0 ? 'Kiri ' : 'Kanan ') + deg + '°' : '0°';
  }
  function reset() {
    Object.assign(state, { spin: 0, lift: 0, zoom: 1 });
    compose(state);
  }
  const held = (action, ...codes) => [...presses.values()].includes(action) || codes.some((c) => keys.has(c));

  function saveArrival(r) {
    try {
      localStorage.setItem(ep2Key, JSON.stringify({ x: r.x, z: r.z, yaw: r.yaw }));
    } catch {}
  }
  let savedPose;

  if (menu) {
    function pause() {
      stop();
      clearInput();
      ride.speed = 0;
      sound(false);
    }
    function select(pose, usePreview = false) {
      clearTimeout(tipTimer);
      notice.style.opacity = 0;
      next.hidden = true;
      savedPose = undefined;
      preview = usePreview;
      // The audio graph and the renderer follow the original vehicle.
      Object.assign(ride, departure(pose));
      route.resetSurface();
      indicate(ride);
      sound(false);
      reset();
    }
    menu.bind({ pause, resume: queue, select });
    addEventListener('hashchange', () => {
      const hash = location.hash;
      if (
        !menu.lookouts?.has(hash) &&
        !itinerary.byHash.has(hash) &&
        !itinerary.portals.has(hash) &&
        !['', '#post', '#station', '#next'].includes(hash)
      )
        return;
      pause();
      select(loadStartPose(), stationPreview && hash === '#next');
      if (menu.open) menu.toggle();
      else queue();
    });
  }

  function tick(dt) {
    const r = state.ride;
    const gas = held('gas', 'KeyW', 'ArrowUp'),
      reverse = held('reverse', 'KeyS', 'ArrowDown');
    const turn = Number(held('left', 'KeyA', 'ArrowLeft')) - Number(held('right', 'KeyD', 'ArrowRight'));
    const brake = keys.has('Space');
    const wasBlocked = r.blocked;
    const previousZ = r.z;
    if (advance(r, dt, { gas, reverse, turn, brake }, nearby(r.z))) {
      if (r.blocked === '路段终点' && r.z < r.limit + 0.001) {
        hint(
          !stationPreview
            ? 'Tiba di ' + label(itinerary?.last.to ?? destination) + ' · seret layar untuk melihat sekeliling'
            : preview
              ? 'Tiba di ' + label(destination)
              : 'Ikuti punggung bukit ke kanan atas · klik untuk menuju Celah Badai Salju',
        );
      } else hint('Terhalang: ' + label(r.blocked) + (reverse ? ' · maju untuk menjauh' : ' · mundur untuk menjauh'));
    }
    if (route && previousZ > startZ && r.z <= startZ && Math.abs(r.x - episode1Handoff.x) < 3.6) {
      try {
        localStorage.setItem(ep1Key, JSON.stringify({ x: r.x, z: startZ, yaw: r.yaw }));
      } catch {}
    }
    if (stationPreview && !preview && atStation(r)) {
      if (next.hidden) hint('Tiba di Stasiun Cuaca Punggung Awan · parkir di sisi kanan');
      next.hidden = false;
      if (!r.speed && (savedPose?.x !== r.x || savedPose?.z !== r.z || savedPose?.yaw !== r.yaw)) {
        saveArrival(r);
        savedPose = { x: r.x, z: r.z, yaw: r.yaw };
      }
    } else next.hidden = true;
    if ((turn || wasBlocked) && !r.blocked) notice.style.opacity = 0;
    indicate(r);
    sound(!brake && !r.blocked && gas !== reverse);
    const level = surface(r.x, r.z);
    r.elevation += (level - r.elevation) * (1 - Math.exp(-dt * 5.2));
    if (Math.abs(r.elevation - level) < 0.0004) r.elevation = level;
    const running =
      (!r.blocked && (gas || reverse)) ||
      turn ||
      r.steer ||
      r.speed ||
      r.yaw !== r.follow ||
      level !== r.elevation;
    const rate = compose(state, dt);
    return running || pointers.size ? motionFps : rate;
  }

  next.onclick = () => {
    clearInput();
    saveArrival(ride);
    preview = true;
    ride.limit = previewEndZ;
    ride.blocked = null;
    ride.brake = false;
    next.hidden = true;
    hint('Rute ketiga · mendaki ke kanan, menyeberangi Celah Badai Salju');
    compose(state);
  };

  for (const b of document.querySelectorAll<HTMLElement>('[data-action]')) {
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      presses.set(e.pointerId, b.dataset.action);
      b.classList.add('held');
      queue();
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          if (!presses.delete(e.pointerId)) return;
          if (!held(b.dataset.action)) b.classList.remove('held');
          queue();
        };
    b.oncontextmenu = (e) => e.preventDefault();
  }

  bindOrbit(el, state, pointers, queue);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const code = e.code;
    if (code === 'KeyL' && menu && !e.repeat) return menu.toggle();
    if (menu?.open) return;
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyC') return centerWheel();
    if (code === 'KeyR') return reset();
    if (
      !['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space'].includes(
        code,
      )
    )
      return;
    keys.add(code);
    queue();
  });
  addEventListener('keyup', (e) => {
    if (keys.delete(e.code)) queue();
  });
  if (__APP_SHELL__) {
    window.inchAway.onActivity((active) => {
      if (active) {
        if (!capture) queue();
        return;
      }
      stop();
      clearInput();
      ride.speed = 0;
      ride.steer = 0;
      indicate(ride);
      sound(false);
    });
  }
  addEventListener('blur', () => {
    clearInput();
    ride.speed = 0;
    ride.steer = 0;
    sound(false);
  });
  $('#hud').hidden = capture;
  indicate(ride);
  if (!capture) queue();
  return state;
}
