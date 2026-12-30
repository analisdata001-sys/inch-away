const cloud = 'M6 17a4.5 4.5 0 0 1-.1-9 6.4 6.4 0 0 1 12.2 1 4 4 0 1 1 .9 8H6';
const symbols = {
  clear:
    'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  fair: 'M8 13a5 5 0 1 1 7-5M10 1v1M1 10h1M3.5 3.5l1 1m11.5 0 1-1 M9 20a3.5 3.5 0 1 1 .5-7A5 5 0 0 1 19 14a3 3 0 0 1 0 6H9',
  cloudy: cloud,
  fog: 'M3 10h18M5 7a3 3 0 0 1 3-2 5 5 0 0 1 9 0 3 3 0 0 1 3 2M2 14h13m3 0h4M4 18h16',
  rain: 'M5 15a4.1 4.1 0 0 1 1-8 6.4 6.4 0 0 1 12 1 3.6 3.6 0 0 1 1 7M9 14l-2 5m6-3-2 6m6-8-2 5',
  snow: 'M12 2v20m-3-18 3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 17 21 7M4 10l3-1-1-3m12 12-1-3 3-1m-16 0 3 1-1 3M18 6l-1 3 3 1',
  storm: 'M6 16a4.5 4.5 0 0 1-.1-9 6.4 6.4 0 0 1 12.2 1 4 4 0 1 1 .9 8M13 10l-5 6h5l-2 6 6-8h-5l1-4',
  sunset: 'M2 16h20M6 20h12M6 16a6 6 0 0 1 12 0M12 3v3M4 7l2 2M20 7l-2 2',
  flash: 'M14 2 4 14h7l-1 8 10-12h-7l1-8Z',
  close: 'M6 6l12 12M6 18 18 6',
  more: 'M5 9l7 7 7-7',
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[k]}"/></svg>`;

const css = `
#weather {position:fixed;z-index:2;--gap:clamp(14px,2.25vw,32px);top:max(var(--gap),env(safe-area-inset-top));right:max(var(--gap),env(safe-area-inset-right));color:#fff8e8}
#weather-toggle{margin-left:auto;height:44px;background:#182128cc;white-space:nowrap;gap:8px}
#weather-toggle svg:first-child,#weather-toggle span{color:#ffda75}
#weather-toggle svg:last-child{width:14px}
#weather-toggle[aria-expanded=true] svg:last-child{transform:rotate(180deg)}
#weather-panel{position:absolute;right:0;top:53px;width:min(328px,100vw - 28px);max-height:calc(100dvh - 162px - var(--gap) - env(safe-area-inset-top));overflow:auto;scrollbar-width:thin;scrollbar-color:#8889 transparent;touch-action:pan-y;overscroll-behavior:contain;background:linear-gradient(130deg,#253844f5,#18262df7);border:1px solid #f6ebcf3d;border-radius:20px;padding:14px 15px 11px;box-shadow:0 10px 36px #0d151c4f}
#weather-panel header,#weather-panel footer{display:flex;align-items:center;justify-content:space-between}
#weather-panel h2{font-size:16px;font-weight:600;letter-spacing:.06em}
#weather-panel button{height:32px;font-size:13px;padding:0 8px;touch-action:pan-y}
#weather-close{margin-right:-4px}
#weather-options{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:10px 0 13px}
#weather-options button{flex-direction:column;gap:5px;height:61px;font-size:12px;letter-spacing:0;border-radius:11px;padding:0;background:#ffffff0e}
#weather-options svg{width:22px;height:22px;color:#cedee3}
#weather-options [aria-pressed=true]{background:#ffda81;color:#352611;font-weight:600}
#weather-options [aria-pressed=true] svg{color:inherit}
#weather-panel label{display:grid;grid-template-columns:96px minmax(0,1fr) 46px;align-items:center;gap:7px;font-size:12.5px;line-height:1.15;min-height:32px}
#weather-panel input{margin:0;min-width:0;width:100%;height:25px;accent-color:#ffda81;cursor:pointer;touch-action:none}
#weather-panel output{color:#ffde96;font-size:12px;text-align:right;font-variant-numeric:tabular-nums}
#weather-panel hr{border:0;border-top:1px solid #ffffff26;margin:9px 0}
#weather-panel footer{margin-top:10px}
#weather-flash{background:#d2e2ff20;color:#e8f3ff}
#weather-flash svg{width:16px}
#weather-reset{color:#e4e6dc}
@media(hover:hover){#weather-panel button:hover{background-color:#ffffff25}#weather-panel button[aria-pressed=true]:hover{background-color:#ffe09a}}
@media(max-width:560px){#weather-toggle span{display:none}#weather-toggle{gap:5px;padding:0 11px}#hud #choose-segment{max-width:calc(100vw - 2 * var(--edge) - 105px)}}
@media(max-height:545px){#weather-panel{max-height:calc(100dvh - 80px - env(safe-area-inset-top));padding-top:8px}#weather-options{margin:4px 0}#weather-options button{height:47px;gap:2px}#weather-options svg{width:18px;height:18px}}
`;

export function weatherPanel(api, presets: Record<string, { name: string }>, ranges: Record<string, [string, number, number, string]>) {
  const root = document.createElement('div');
  root.id = 'weather';
  root.innerHTML = `<style>${css}</style><button class="glass" id="weather-toggle" aria-expanded="false" title="Langit & Cuaca (T)"></button>`;
  const trigger = root.querySelector('button');
  let panel;
  const refresh = () => {
    const state = api.settings;
    trigger.innerHTML = icon(state.preset) + 'Cuaca<span>' + state.name + '</span>' + icon('more');
    if (!panel) return;
    for (const item of panel.querySelectorAll('[data-weather]'))
      item.setAttribute('aria-pressed', String(item.dataset.weather === state.preset));
    for (const input of panel.querySelectorAll('input')) {
      const key = input.name;
      input.value = state[key];
      input.nextElementSibling.value = state[key] + ranges[key][3];
      if (key === 'intensity') input.parentElement.hidden = !['rain', 'snow', 'storm'].includes(state.preset);
    }
  };
  function mount() {
    panel = document.createElement('section');
    panel.id = 'weather-panel';
    panel.setAttribute('aria-label', 'Langit dan Pencahayaan');
    panel.innerHTML = `
      <header><h2>Langit &amp; Cahaya</h2><button id="weather-close" aria-label="Tutup panel cuaca">${icon('close')}</button></header>
      <div id="weather-options">${Object.entries(presets)
        .map(([key, p]) => `<button data-weather="${key}">${icon(key)}${p.name}</button>`)
        .join('')}</div>
      ${Object.entries(ranges)
        .map(
          ([key, [label, min, max]]) =>
            `${key === 'elevation' ? '<hr>' : ''}<label>${label}<input aria-label="${label}" type="range" name="${key}" min="${min}" max="${max}"><output></output></label>`,
        )
        .join('')}
      <footer><button id="weather-flash">${icon('flash')}Kilat Manual</button><button id="weather-reset">Kembalikan Default</button></footer>`;
    root.append(panel);
    panel.querySelector('#weather-close').onclick = () => toggle(false);
    panel.querySelector('#weather-flash').onclick = api.strike;
    panel.querySelector('#weather-reset').onclick = api.reset;
    for (const item of panel.querySelectorAll('[data-weather]'))
      item.onclick = () => api.set(item.dataset.weather, { reset: true });
    panel.oninput = (e) => api.set(api.settings.preset, { [e.target.name]: Number(e.target.value) });
    trigger.setAttribute('aria-controls', panel.id);
    refresh();
  }
  function toggle(open) {
    if (!panel) mount();
    trigger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (!open && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || (e.target instanceof Element && e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')))
      e.stopPropagation();
  });
  trigger.onclick = () => toggle(!panel || panel.hidden);
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyT' && !document.querySelector('dialog[open]')) trigger.click();
    if (panel && !panel.hidden && (e.code === 'Escape' || e.code === 'KeyL')) toggle(false);
  });
  addEventListener('pointerdown', (e) => {
    if (panel && !panel.hidden && e.target instanceof Node && !root.contains(e.target)) toggle(false);
  });
  document.body.append(root);
  refresh();
  return refresh;
}
