import { drivingFrames, motionFps } from '../../shared/frames.ts';
import { audioSystem } from './sound.ts';
import { bindOrbit } from '../../shared/orbit-input.ts';
import { height } from './ground.ts';
import { exitZ, handoff, previewEndZ } from './route.ts';
import { drive, startRide, blockedBy } from './drive.ts';
import { label } from '../../shared/indonesian.ts';

export function controls(el, compose, capture, obstacles) {
  const sound = audioSystem();
  const $ = (sel) => document.querySelector(sel);
  const notice = $('#notice'),
    next = $('#next'),
    wheel = $('#steer');
  const resumeKey = 'acorn-post.episode1.exit';
  let preview = location.hash === '#next';
  const ride = startRide(preview ? sequelStart() : null);
  ride.elevation = height(ride.x, ride.z);
  const state = { spin: 0, lift: 0, zoom: 1, ride };
  const keys = new Set(),
    presses = new Map(),
    pointers = new Map();
  let tipTimer;
  const { queue } = drivingFrames(tick, capture);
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
  function sequelStart() {
    try {
      const saved = JSON.parse(localStorage.getItem(resumeKey));
      if (
        saved &&
        Number.isFinite(saved.x) &&
        Math.abs(saved.x - handoff.x) < 3.6 &&
        Number.isFinite(saved.yaw) &&
        saved.z === exitZ &&
        !blockedBy(saved.x, exitZ, saved.yaw, obstacles)
      )
        return saved;
    } catch {} // Storage can be unavailable for local files.
    return handoff;
  }
  function reset() {
    Object.assign(state, { spin: 0, lift: 0, zoom: 1 });
    compose(state);
  }
  const held = (action, ...codes) => [...presses.values()].includes(action) || codes.some((c) => keys.has(c));
  function tick(dt) {
    const r = state.ride;
    const gas = held('gas', 'KeyW', 'ArrowUp'),
      reverse = held('reverse', 'KeyS', 'ArrowDown');
    const turn = Number(held('left', 'KeyA', 'ArrowLeft')) - Number(held('right', 'KeyD', 'ArrowRight'));
    const brake = keys.has('Space');
    const wasBlocked = r.blocked;
    if (drive(r, dt, { gas, reverse, turn, brake }, obstacles)) {
      if (r.blocked === '林地边缘' && r.z < r.limit + 0.001) {
        if (!preview && Math.abs(r.x - handoff.x) < 3.6) {
          try {
            localStorage.setItem(resumeKey, JSON.stringify({ x: r.x, z: exitZ, yaw: r.yaw }));
          } catch {}
          next.hidden = false;
          hint('Rute pertama selesai · rute berikutnya dimulai dari sini');
        } else hint(preview ? 'Akhir pratinjau lanjutan' : 'Tiba di tepi rimba');
      } else hint('Terhalang: ' + label(r.blocked) + (reverse ? ' · maju untuk menjauh' : ' · mundur untuk menjauh'));
    }
    if (r.z > exitZ + 0.04) next.hidden = true;
    if ((turn || wasBlocked) && !r.blocked) notice.style.opacity = 0;
    indicate(r);
    sound(r, !brake && !r.blocked && gas !== reverse);
    const level = height(r.x, r.z);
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
    // Continue from the exact stopped pose, including steering and camera orientation.
    clearInput();
    preview = true;
    ride.limit = previewEndZ;
    ride.blocked = null;
    ride.brake = false;
    next.hidden = true;
    hint('Pratinjau rute berikutnya · terus ikuti tikungan');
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
  addEventListener('blur', () => {
    clearInput();
    ride.speed = 0;
    ride.steer = 0;
    sound(ride, false);
  });
  $('#hud').hidden = capture;
  indicate(ride);
  return state;
}
