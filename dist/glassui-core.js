/*!
 * GlassUI Cards for Home Assistant
 * A glassmorphism card collection built from the "GlassUI Smart Home Component Specification".
 *
 *   custom:glassui-tile-card     Tile   16px glass tile: readout, right buttons or footer strip, buttons per status
 *   custom:glassui-pill-card     Pill   999px capsule: action pill, or light slider (hold to drag, CT / hue)
 *   custom:glassui-popup-card    Popup  hash popup (#name) that holds any other cards
 *   Classic cards (kept for existing dashboards, usable as presets):
 *   custom:glassui-nav-card      Type A  Navigation / popup card (16px, chevron)
 *   custom:glassui-split-card    Type B  Hybrid split card (open details + 52px action)
 *   custom:glassui-action-card   Type C  Direct action pill (999px, tinted glass)
 *   custom:glassui-light-card    Type D  Light slider (54px pill, hold to drag, CT / hue modes)
 *   custom:glassui-media-card    Type E  Media player (compact) + expanded popup
 *   custom:glassui-climate-card  Type F  Climate / air conditioner
 *   custom:glassui-vacuum-card   Type G  Robot vacuum with room chips
 *   custom:glassui-chips-card    Type H  Status chips (weather, people, lists)
 *   custom:glassui-popup-card    Hash popup (#name) that holds any other cards
 *
 * No build step. Load as a dashboard resource (type: module).
 */
(() => {
  const VERSION = '0.9.7';

  /* ======================================================================
   * Helpers
   * ==================================================================== */

  const NAMED_COLORS = {
    amber: '251, 191, 36', orange: '249, 115, 22', red: '239, 68, 68', rose: '244, 63, 94',
    pink: '236, 72, 153', fuchsia: '217, 70, 239', purple: '168, 85, 247', violet: '139, 92, 246',
    indigo: '99, 102, 241', blue: '59, 130, 246', sky: '56, 189, 248', cyan: '6, 182, 212',
    teal: '20, 184, 166', emerald: '16, 185, 129', green: '34, 197, 94', lime: '132, 204, 22',
    yellow: '250, 204, 21', slate: '100, 116, 139', gray: '107, 114, 128', white: '248, 250, 252',
  };

  const DOMAIN_DEFAULTS = {
    light: { icon: 'mdi:lightbulb', color: 'amber' },
    switch: { icon: 'mdi:toggle-switch', color: 'emerald' },
    fan: { icon: 'mdi:fan', color: 'sky' },
    climate: { icon: 'mdi:thermostat', color: 'orange' },
    media_player: { icon: 'mdi:music', color: 'rose' },
    scene: { icon: 'mdi:palette', color: 'violet' },
    script: { icon: 'mdi:script-text', color: 'indigo' },
    button: { icon: 'mdi:gesture-tap-button', color: 'indigo' },
    input_boolean: { icon: 'mdi:toggle-switch', color: 'emerald' },
    cover: { icon: 'mdi:window-shutter', color: 'sky' },
    lock: { icon: 'mdi:lock', color: 'emerald' },
    vacuum: { icon: 'mdi:robot-vacuum', color: 'teal' },
    sensor: { icon: 'mdi:eye', color: 'sky' },
    binary_sensor: { icon: 'mdi:radiobox-marked', color: 'sky' },
  };

  const OFF_STATES = ['off', 'idle', 'standby', 'unavailable', 'unknown', 'closed', 'locked', 'docked', 'paused'];

  /** Returns "r, g, b" from a name, #hex, "r,g,b" or [r,g,b]. */
  function parseColor(input, fallback = '99, 102, 241') {
    if (!input) return fallback;
    if (Array.isArray(input)) return input.slice(0, 3).map(Number).join(', ');
    const v = String(input).trim().toLowerCase();
    if (NAMED_COLORS[v]) return NAMED_COLORS[v];
    const hex = v.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ');
    }
    const parts = v.replace(/rgba?\(|\)/g, '').split(',').map((s) => Number(s.trim()));
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) return parts.slice(0, 3).join(', ');
    return fallback;
  }

  function isLight(rgb) {
    const [r, g, b] = rgb.split(',').map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.66;
  }

  function kelvinToRgb(kelvin, min = 2200, max = 6500) {
    const t = Math.max(0, Math.min(1, (kelvin - min) / (max - min || 1)));
    if (t < 0.5) {
      const k = t * 2;
      return [255, Math.round(147 + k * 97), Math.round(41 + k * 173)];
    }
    const k = (t - 0.5) * 2;
    return [Math.round(255 - k * 108), Math.round(244 - k * 47), Math.round(214 + k * 39)];
  }

  function hueToRgb(h) {
    const x = 1 - Math.abs(((h / 60) % 2) - 1);
    let rgb;
    if (h < 60) rgb = [1, x, 0];
    else if (h < 120) rgb = [x, 1, 0];
    else if (h < 180) rgb = [0, 1, x];
    else if (h < 240) rgb = [0, x, 1];
    else if (h < 300) rgb = [x, 0, 1];
    else rgb = [1, 0, x];
    return rgb.map((c) => Math.round(c * 255));
  }

  function desaturate([r, g, b], amount = 0.35) {
    const gray = r * 0.299 + g * 0.587 + b * 0.114;
    return [r, g, b].map((c) => Math.round(c + (gray - c) * amount));
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }

  function throttle(fn, ms) {
    let last = 0;
    let timer = null;
    let pendingArgs = null;
    const run = () => { last = Date.now(); timer = null; const a = pendingArgs; pendingArgs = null; fn(...a); };
    const t = (...args) => {
      pendingArgs = args;
      const wait = ms - (Date.now() - last);
      if (wait <= 0) run();
      else if (!timer) timer = setTimeout(run, wait);
    };
    t.flush = () => { if (timer) { clearTimeout(timer); run(); } };
    return t;
  }

  function fire(node, type, detail = {}, opts = {}) {
    node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true, cancelable: false, ...opts }));
  }

  const domainOf = (entityId) => (entityId || '').split('.')[0];

  function isOn(stateObj) {
    if (!stateObj) return false;
    return !OFF_STATES.includes(stateObj.state);
  }

  /* ---------- localisation ---------- */
  const STRINGS = {
    en: {
      on: 'On', off: 'Off', light_off: 'Off', unavailable: 'Unavailable',
      count_on: (n) => `${n} on`, nothing_playing: 'Nothing playing',
      source: 'Source / Input', play_on: 'Play on', brightness: 'Brightness',
      temperature: 'Temperature', color: 'Color', close: 'Close',
      ct_only: 'CT only', rgb_ct: 'RGB + CT', rgb: 'RGB',
    },
    es: {
      on: 'Encendido', off: 'Apagado', light_off: 'Apagada', unavailable: 'No disponible',
      count_on: (n) => `${n} encendida${n === 1 ? '' : 's'}`, nothing_playing: 'Nada sonando',
      source: 'Fuente / Entrada', play_on: 'Reproducir en', brightness: 'Brillo',
      temperature: 'Temperatura', color: 'Color', close: 'Cerrar',
      ct_only: 'Solo CT', rgb_ct: 'RGB + CT', rgb: 'RGB',
    },
  };

  function tr(hass, config, key, ...args) {
    const lang = (config && config.language) || (hass && ((hass.locale && hass.locale.language) || hass.language)) || 'en';
    const table = STRINGS[String(lang).slice(0, 2)] || STRINGS.en;
    const v = table[key] !== undefined ? table[key] : STRINGS.en[key];
    return typeof v === 'function' ? v(...args) : v;
  }

  function entityName(hass, stateObj, fallback) {
    if (!stateObj) return fallback || '';
    return (stateObj.attributes && stateObj.attributes.friendly_name) || stateObj.entity_id;
  }

  function stateLabel(hass, stateObj) {
    if (!stateObj) return '';
    try {
      if (hass.formatEntityState) return hass.formatEntityState(stateObj);
    } catch (_) { /* fall through */ }
    const unit = stateObj.attributes && stateObj.attributes.unit_of_measurement;
    return unit ? `${stateObj.state} ${unit}` : stateObj.state;
  }

  function entityIcon(stateObj, config) {
    if (config && config.icon) return config.icon;
    if (stateObj && stateObj.attributes && stateObj.attributes.icon) return stateObj.attributes.icon;
    const d = domainOf(stateObj ? stateObj.entity_id : config && config.entity);
    return (DOMAIN_DEFAULTS[d] && DOMAIN_DEFAULTS[d].icon) || 'mdi:shape';
  }

  function entityColor(config) {
    if (config.color) return parseColor(config.color);
    const d = domainOf(config.entity);
    return parseColor((DOMAIN_DEFAULTS[d] && DOMAIN_DEFAULTS[d].color) || 'indigo');
  }

  function resolveUrl(hass, path) {
    if (!path) return '';
    if (/^https?:|^data:|^blob:/.test(path)) return path;
    try { return hass && hass.hassUrl ? hass.hassUrl(path) : path; } catch (_) { return path; }
  }

  /* ---------- album-art accent colour ---------- */
  const artColorCache = new Map();
  function extractArtColor(url) {
    if (!url) return Promise.resolve(null);
    if (artColorCache.has(url)) return artColorCache.get(url);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = 24; c.height = 24;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, 24, 24);
          const d = ctx.getImageData(0, 0, 24, 24).data;
          let r = 0; let g = 0; let b = 0; let w = 0;
          for (let i = 0; i < d.length; i += 4) {
            const max = Math.max(d[i], d[i + 1], d[i + 2]);
            const min = Math.min(d[i], d[i + 1], d[i + 2]);
            const sat = max ? (max - min) / max : 0;
            const bright = max / 255;
            const weight = sat * sat * (bright > 0.15 ? 1 : 0.1) + 0.01;
            r += d[i] * weight; g += d[i + 1] * weight; b += d[i + 2] * weight; w += weight;
          }
          let rgb = [r / w, g / w, b / w];
          // Lift towards a vivid accent
          const max = Math.max(...rgb) || 1;
          const scale = 235 / max;
          rgb = rgb.map((v) => Math.round(Math.min(255, v * scale)));
          resolve(rgb.join(', '));
        } catch (_) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    artColorCache.set(url, p);
    return p;
  }

  /* ---------- tap / hold ---------- */
  function bindPress(el, { onTap, onHold, holdMs = 500 }) {
    let timer = null;
    let held = false;
    let sx = 0;
    let sy = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      held = false;
      sx = e.clientX; sy = e.clientY;
      if (onHold) {
        timer = setTimeout(() => { held = true; timer = null; onHold(e); }, holdMs);
      }
    });
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
    el.addEventListener('pointermove', (e) => {
      if (timer && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) cancel();
    });
    el.addEventListener('pointerup', cancel);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('pointerleave', cancel);
    el.addEventListener('contextmenu', (e) => { if (onHold) e.preventDefault(); });
    el.addEventListener('click', (e) => {
      if (held) { held = false; e.preventDefault(); return; }
      if (onTap) onTap(e);
    });
  }

  /* ---------- actions ---------- */
  function defaultToggleAction(entityId) {
    const d = domainOf(entityId);
    if (d === 'scene' || d === 'script') return { action: 'perform-action', perform_action: `${d}.turn_on`, target: { entity_id: entityId } };
    if (d === 'button' || d === 'input_button') return { action: 'perform-action', perform_action: `${d}.press`, target: { entity_id: entityId } };
    if (d === 'media_player') return { action: 'perform-action', perform_action: 'media_player.media_play_pause', target: { entity_id: entityId } };
    if (d === 'lock') return { action: 'toggle' };
    return { action: 'toggle' };
  }

  function runAction(node, hass, config, action) {
    if (!action || !hass) return;
    const entityId = action.entity || config.entity;
    fire(node, 'haptic', 'light');
    if (action.confirmation) {
      const text = typeof action.confirmation === 'object' && action.confirmation.text ? action.confirmation.text : 'Are you sure?';
      // eslint-disable-next-line no-alert
      if (!window.confirm(text)) return;
    }
    switch (action.action) {
      case 'none':
        return;
      case 'more-info':
        if (entityId) fire(node, 'hass-more-info', { entityId });
        return;
      case 'toggle':
        if (!entityId) return;
        if (domainOf(entityId) === 'lock') {
          const st = hass.states[entityId];
          hass.callService('lock', st && st.state === 'locked' ? 'unlock' : 'lock', { entity_id: entityId });
        } else {
          hass.callService('homeassistant', 'toggle', { entity_id: entityId });
        }
        return;
      case 'navigate':
        if (!action.navigation_path) return;
        if (action.navigation_path.startsWith('#')) {
          window.history.pushState(null, '', `${window.location.pathname}${window.location.search}${action.navigation_path}`);
        } else {
          window.history.pushState(null, '', action.navigation_path);
        }
        fire(window, 'location-changed', { replace: false });
        window.dispatchEvent(new Event('glassui-hash'));
        return;
      case 'url':
        if (action.url_path) window.open(action.url_path, action.new_tab === false ? '_self' : '_blank');
        return;
      case 'call-service':
      case 'perform-action': {
        const svc = action.perform_action || action.service;
        if (!svc) return;
        const [domain, service] = svc.split('.');
        const data = { ...(action.data || action.service_data || {}) };
        hass.callService(domain, service, data, action.target);
        return;
      }
      case 'popup':
        openPopup({ title: action.title || config.name, icon: action.icon || config.icon, color: config.color, cards: action.cards || [], position: action.position || config.popup_position, hass, owner: node });
        return;
      default:
        // Unknown actions are handed to HA (e.g. assist, fire-dom-event)
        fire(node, 'hass-action', { config: { ...config, tap_action: action }, action: 'tap' });
    }
  }

  /* ======================================================================
   * Shared styles (design tokens from the spec)
   * ==================================================================== */

  const TOKENS = `
    :host {
      --glass-bg: var(--glassui-glass-bg, rgba(255, 255, 255, 0.06));
      --glass-bg-hover: var(--glassui-glass-bg-hover, rgba(255, 255, 255, 0.10));
      --glass-border: var(--glassui-glass-border, rgba(255, 255, 255, 0.12));
      --glass-border-hover: var(--glassui-glass-border-hover, rgba(255, 255, 255, 0.24));
      --glass-blur: var(--glassui-glass-blur, 12px);
      --glass-inner-top: inset 0 1px 0 rgba(255, 255, 255, 0.10);
      --radius-container: var(--glassui-radius-container, 16px);
      --radius-pill: 999px;
      --text-primary: var(--glassui-text-primary, #f8fafc);
      --text-secondary: var(--glassui-text-secondary, rgba(226, 232, 240, 0.72));
      --text-muted: var(--glassui-text-muted, rgba(203, 213, 225, 0.50));
      --icon-size: 36px;
      --split-action-w: 52px;
      --ease-tactile: cubic-bezier(0.2, 0.8, 0.2, 1);
      --mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      display: block;
      font-family: var(--glassui-font, 'Inter', var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui)), -apple-system, sans-serif);
      color: var(--text-primary);
      -webkit-font-smoothing: antialiased;
    }
    * { box-sizing: border-box; }
    button { font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }
    .g-icon {
      width: var(--icon-size); height: var(--icon-size);
      min-width: var(--icon-size); min-height: var(--icon-size);
      aspect-ratio: 1 / 1; flex-shrink: 0; border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
      color: #fff; background: rgb(var(--icon-rgb, 99, 102, 241));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
      transition: background 180ms ease, opacity 180ms ease, color 180ms ease;
      --mdc-icon-size: 18px;
    }
    .g-icon.dark-glyph { color: #0f172a; }
    .g-icon.is-off { background: rgba(255, 255, 255, 0.14); color: #fff; opacity: 0.72; }
    .g-icon ha-icon, .g-icon ha-state-icon { --mdc-icon-size: 18px; display: flex; }
    .txt { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; line-height: 1.25; }
    .name { font-size: calc(0.875rem * var(--glassui-text-scale, 1.15)); font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sub { font-size: calc(0.75rem * var(--glassui-text-scale, 1.15)); color: rgba(203, 213, 225, 0.75); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :focus-visible { outline: 2px solid rgba(139, 92, 246, 0.85); outline-offset: 2px; }
    /* Every glass surface keeps its own compositor layer, so hovering (scaling) one card never makes the browser re-draw the blurred backdrop of the others (the "glare" band) */
    :is(.card-a, .card-b, .card-c, .card-d, .card-e, .card-f, .card-ft, .card-t, .lg) { will-change: transform; -webkit-backface-visibility: hidden; backface-visibility: hidden; }
    /* Grouping (glassui-group-card): joined edges lose their corners and share one 1px divider */
    :host([data-join~="top"]) :is(.card-a, .card-b, .card-c, .card-d, .card-e, .card-f, .card-ft, .card-t) {
      border-top-left-radius: 0; border-top-right-radius: 0; border-top-width: 0; }
    :host([data-join~="bottom"]) :is(.card-a, .card-b, .card-c, .card-d, .card-e, .card-f, .card-ft, .card-t) {
      border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
    :host([data-join~="bottom"]) :is(.card-a, .card-b, .card-c, .card-d, .card-e, .card-f, .card-ft, .card-t) { border-bottom-color: rgba(255, 255, 255, 0.08); }
    :host([data-join]) :is(.card-c, .card-d) { border-radius: var(--radius-container); }
    :host([data-join~="top"]) :is(.card-c, .card-d) { border-top-left-radius: 0; border-top-right-radius: 0; }
    :host([data-join~="bottom"]) :is(.card-c, .card-d) { border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
    /* No scaling inside a group, so a card never overlaps its neighbours */
    :host([data-join]) :is(.card-a, .card-b, .card-c, .card-d, .card-e, .card-f, .card-ft, .card-t) { transform: none !important; animation: none !important;
      box-shadow: none !important; backdrop-filter: none; -webkit-backdrop-filter: none; }
  `;

  const SVG = {
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    power: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>',
    spinner: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9"/></svg>',
    play: (s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    pause: (s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
    prev: (s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2.5" height="16" rx="1"/></svg>`,
    next: (s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4"/><rect x="16.5" y="4" width="2.5" height="16" rx="1"/></svg>`,
    vol: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    mute: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    note: (s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    temp: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>',
    palette: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/><circle cx="13.5" cy="6.5" r=".9" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".9" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".9" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".9" fill="currentColor"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    chevDown: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    source: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14.5c2.5-1 5.5-1 8 0"/><path d="M7 11.5c3-1.2 7-1.2 10 0"/><path d="M6.5 8.5c3.5-1.3 7.5-1.3 11 0"/></svg>',
    shuffle: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
    repeat: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  };

  function iconEl(icon) {
    const el = document.createElement('ha-icon');
    el.setAttribute('icon', icon);
    return el;
  }

  /* ======================================================================
   * Base class
   * ==================================================================== */

  class GlassBase extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._built = false;
    }

    setConfig(config) {
      if (!config) throw new Error('Invalid configuration');
      this._validate(config);
      this._config = { ...config };
      this._built = false;
      if (this._hass) this._ensure(true);
    }

    set hass(hass) {
      const old = this._hass;
      this._hass = hass;
      if (!this._config) return;
      if (!this._built) { this._ensure(true); return; }
      if (this._changed(old, hass)) this._update();
    }

    get hass() { return this._hass; }

    _ensure(force) {
      if (!this._built || force) {
        this.shadowRoot.innerHTML = '';
        this._build();
        this._built = true;
      }
      this._update();
    }

    _watched() {
      const c = this._config || {};
      return [c.entity, ...(c.entities || []).map((e) => (typeof e === 'string' ? e : e.entity)), c.secondary_entity].filter(Boolean);
    }

    _changed(old, hass) {
      if (!old) return true;
      if (old.locale !== hass.locale || old.language !== hass.language) return true;
      return this._watched().some((id) => old.states[id] !== hass.states[id]);
    }

    _validate() {}

    /* Jinja templates in text options (e.g. `secondary`): rendered by Home Assistant over the
       websocket (render_template) and refreshed live. Plain text is returned untouched;
       until the first render arrives this returns undefined so callers fall back to their default. */
    _tpl(key, text) {
      const store = this._tpls || (this._tpls = {});
      if (typeof text !== 'string' || !/\{[{%#]/.test(text)) { this._tplStop(key); return text; }
      let e = store[key];
      if (!e || e.src !== text) {
        this._tplStop(key);
        e = store[key] = { src: text, out: undefined, unsub: null, pending: false };
      }
      this._tplStart(key);
      return e.out;
    }

    _tplStart(key) {
      const e = this._tpls && this._tpls[key];
      const conn = this._hass && this._hass.connection;
      if (!e || e.unsub || e.pending || !conn || !this.isConnected) return;
      e.pending = true;
      conn.subscribeMessage(
        (m) => {
          const out = m && m.result !== undefined && m.result !== null ? String(m.result) : '';
          if (out === e.out) return;
          e.out = out;
          if (this._config && this._hass && this._built) this._update();
        },
        { type: 'render_template', template: e.src, variables: { config: this._config }, strict: false, report_errors: false },
      ).then(
        (unsub) => {
          e.pending = false;
          if (this._tpls && this._tpls[key] === e && this.isConnected) e.unsub = unsub; else unsub();
        },
        () => { e.pending = false; },
      );
    }

    _tplStop(key) {
      const e = this._tpls && this._tpls[key];
      if (!e) return;
      delete this._tpls[key];
      if (e.unsub) { try { e.unsub(); } catch (_) { /* connection gone */ } e.unsub = null; }
    }

    connectedCallback() {
      Object.keys(this._tpls || {}).forEach((k) => this._tplStart(k));
    }

    disconnectedCallback() {
      Object.values(this._tpls || {}).forEach((e) => {
        if (e.unsub) { try { e.unsub(); } catch (_) { /* connection gone */ } e.unsub = null; }
      });
    }

    _style(css) {
      const s = document.createElement('style');
      s.textContent = TOKENS + css;
      this.shadowRoot.appendChild(s);
    }

    _action(kind) {
      const c = this._config;
      const key = `${kind}_action`;
      if (c[key]) return c[key];
      return this._defaultAction(kind);
    }

    _defaultAction(kind) {
      if (kind === 'tap') return this._config.entity ? { action: 'more-info' } : { action: 'none' };
      if (kind === 'hold') return this._config.entity ? { action: 'more-info' } : { action: 'none' };
      return { action: 'none' };
    }

    _applyIcon(wrap, stateObj, rgb, { dimOff = false } = {}) {
      const icon = entityIcon(stateObj, this._config);
      if (wrap._icon !== icon) {
        wrap.innerHTML = '';
        wrap.appendChild(iconEl(icon));
        wrap._icon = icon;
      }
      wrap.style.setProperty('--icon-rgb', rgb);
      const off = dimOff && stateObj && !isOn(stateObj);
      wrap.classList.toggle('is-off', !!off);
      wrap.classList.toggle('dark-glyph', !off && isLight(rgb));
    }

    getCardSize() { return 1; }

    getGridOptions() { return { columns: 6, min_columns: 3 }; }
  }

  /* ======================================================================
   * Type A — Navigation / popup card
   * ==================================================================== */

  class GlassNavCard extends GlassBase {
    static getStubConfig(hass) {
      const lights = Object.keys((hass && hass.states) || {}).filter((e) => e.startsWith('light.')).slice(0, 4);
      return { name: 'Lights', icon: 'mdi:lightbulb-group', color: 'amber', entities: lights, tap_action: { action: 'navigate', navigation_path: '#lights' } };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'name', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'icon', selector: { icon: {} } },
            { name: 'color', selector: { text: {} } },
          ] },
          { name: 'entity', selector: { entity: {} } },
          { name: 'entities', selector: { entity: { multiple: true } } },
          { name: 'secondary', selector: { text: {} } },
          { name: 'tap_action', selector: { ui_action: {} } },
          { name: 'hold_action', selector: { ui_action: {} } },
        ],
        computeLabel: (s) => ({
          name: 'Name', icon: 'Icon', color: 'Color (name, #hex or r,g,b)', entity: 'Entity (optional)',
          entities: 'Count "on" entities (optional)', secondary: 'Secondary text (optional)',
          tap_action: 'Tap action', hold_action: 'Hold action',
        }[s.name]),
      };
    }

    _build() {
      this._style(`
        .card-a {
          width: 100%; display: flex; align-items: center; gap: 12px;
          padding: 10px 14px; min-height: 58px;
          border-radius: var(--radius-container);
          background: var(--glass-bg); border: 1px solid var(--glass-border);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
          box-shadow: var(--glass-inner-top);
          text-align: left; cursor: pointer; transform-origin: center;
          transition: transform 180ms var(--ease-tactile), background 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
          -webkit-tap-highlight-color: transparent;
        }
        .card-a:active { transform: scale(0.98); }
        .chev { margin-left: auto; color: rgba(255, 255, 255, 0.45); flex-shrink: 0; display: flex; align-items: center;
          transition: transform 180ms var(--ease-tactile), color 180ms ease; }
        @media (hover: hover) and (pointer: fine) {
          .card-a:hover { transform: scale(1.02); background: var(--glass-bg-hover); border-color: var(--glass-border-hover);
            box-shadow: var(--glass-inner-top), 0 10px 24px -10px rgba(0, 0, 0, 0.55); }
          .card-a:hover .chev { transform: translateX(3px); color: rgba(255, 255, 255, 0.9); }
        }
      `);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card-a';
      btn.innerHTML = `<span class="g-icon"></span><span class="txt"><span class="name"></span><span class="sub"></span></span><span class="chev">${SVG.chevron}</span>`;
      this.shadowRoot.appendChild(btn);
      this._els = { btn, icon: btn.querySelector('.g-icon'), name: btn.querySelector('.name'), sub: btn.querySelector('.sub'), chev: btn.querySelector('.chev') };
      bindPress(btn, {
        onTap: () => runAction(this, this._hass, this._config, this._action('tap')),
        onHold: this._config.hold_action ? () => runAction(this, this._hass, this._config, this._action('hold')) : null,
      });
    }

    _update() {
      const c = this._config;
      const hass = this._hass;
      const st = c.entity ? hass.states[c.entity] : null;
      this._els.name.textContent = c.name || entityName(hass, st, '');
      let sub = this._tpl('secondary', c.secondary);
      if (sub === undefined) {
        if (c.entities && c.entities.length) {
          const n = c.entities.map((e) => hass.states[typeof e === 'string' ? e : e.entity]).filter((s) => isOn(s)).length;
          sub = tr(hass, c, 'count_on', n);
        } else if (st) {
          sub = stateLabel(hass, st);
        } else sub = '';
      }
      this._els.sub.textContent = sub;
      this._els.sub.style.display = sub ? '' : 'none';
      this._els.chev.style.display = c.show_chevron === false ? 'none' : '';
      this._applyIcon(this._els.icon, st, entityColor(c));
    }
  }

  /* ======================================================================
   * Type B — Hybrid split card
   * ==================================================================== */

  /* Footer strip variant (opt-in `layout: footer`): content row on top, equal 44px action segments below */
  const FOOTER_CSS = `
    .card-ft { position: relative; display: flex; flex-direction: column; width: 100%; border-radius: var(--radius-container); overflow: hidden;
      background: radial-gradient(120% 90% at 6% 0%, rgba(var(--icon-rgb, 99, 102, 241), 0.16), transparent 60%), var(--glass-bg);
      border: 1px solid var(--glass-border); backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
      box-shadow: var(--glass-inner-top); transform-origin: center;
      transition: transform 180ms var(--ease-tactile), border-color 180ms ease, box-shadow 180ms ease, background 240ms ease; }
    .card-ft[data-on="false"] { background: radial-gradient(120% 90% at 6% 0%, rgba(255, 255, 255, 0.05), transparent 60%), var(--glass-bg); }
    .card-ft[data-on="true"] { border-color: rgba(var(--icon-rgb), 0.28); }
    .card-ft .main { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 10px 14px; border: 0; background: transparent;
      text-align: left; cursor: pointer; transition: background 160ms ease; }
    .card-ft .main:active { background: rgba(255, 255, 255, 0.08); }
    .card-ft .main:focus-visible, .seg:focus-visible { outline-offset: -2px; }
    .foot { display: flex; align-items: stretch; border-top: 1px solid rgba(255, 255, 255, 0.10); }
    .seg { position: relative; flex: 1 1 0; min-width: 0; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px;
      padding: 0 8px; border: 0; background: transparent; color: var(--text-secondary); font-size: calc(0.76rem * var(--glassui-text-scale, 1.15)); font-weight: 600; cursor: pointer;
      --mdc-icon-size: 18px; transition: background 150ms ease, color 150ms ease; }
    .seg + .seg::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 1px; background: rgba(255, 255, 255, 0.10); }
    .seg[hidden] { display: none; }
    .seg .glyph { font-size: calc(1.3rem * var(--glassui-text-scale, 1.15)); line-height: 1; color: #fff; }
    .seg .sl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* selected = soft light from the top edge in the icon colour, not a solid block */
    .seg.is-on, .seg.tint { color: #fff; background: radial-gradient(75% 115% at 50% 0%, rgba(var(--icon-rgb), var(--glow, 0.40)), rgba(var(--icon-rgb), 0.09) 62%, transparent 100%); }
    .seg.is-on::after, .seg.tint::after { content: ''; position: absolute; top: 0; left: 24%; right: 24%; height: 2px; border-radius: 0 0 2px 2px; pointer-events: none;
      background: rgb(var(--icon-rgb)); box-shadow: 0 0 10px 1px rgba(var(--icon-rgb), 0.65); opacity: 0.85; }
    .seg.is-on ha-icon, .seg.tint ha-icon, .seg.tint svg { color: rgb(var(--icon-rgb)); filter: drop-shadow(0 0 6px rgba(var(--icon-rgb), 0.55)); }
    .seg:active { background: rgba(255, 255, 255, 0.12); }
    .seg:disabled { opacity: 0.4; cursor: default; }
    .sub .tg { color: #fff; font-weight: 600; }
    .card-ft.pending .sub .tg { color: rgb(var(--icon-rgb)); font-weight: 700; }
    .sub .now { display: inline-flex; align-items: center; gap: 1px; vertical-align: bottom; --mdc-icon-size: 13px; }
    @media (hover: hover) and (pointer: fine) {
      .card-ft:hover { border-color: var(--glass-border-hover); box-shadow: var(--glass-inner-top), 0 10px 24px -10px rgba(0, 0, 0, 0.55); }
      .card-ft .main:hover { background: rgba(255, 255, 255, 0.05); }
      .seg:hover:not(:disabled):not(.is-on):not(.tint) { background: rgba(255, 255, 255, 0.07); color: #fff; }
      .seg.is-on:hover, .seg.tint:hover { --glow: 0.50; }
    }
  `;

  function buildFooterCard(root) {
    const el = document.createElement('div');
    el.className = 'card-ft';
    el.innerHTML = '<button type="button" class="main"><span class="g-icon"></span><span class="txt"><span class="name"></span><span class="sub"></span></span></button><div class="foot"></div>';
    root.appendChild(el);
    return { el, main: el.querySelector('.main'), icon: el.querySelector('.g-icon'), name: el.querySelector('.name'), sub: el.querySelector('.sub'), foot: el.querySelector('.foot') };
  }

  function makeSeg(content, label, showLabel) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg';
    setSeg(b, content, label, showLabel);
    return b;
  }

  function setSeg(b, content, label, showLabel) {
    const key = `${content}|${showLabel ? label : ''}`;
    if (b._key !== key) {
      b._key = key;
      b.innerHTML = '';
      if (content && content.startsWith('<')) { const w = document.createElement('span'); w.style.display = 'flex'; w.innerHTML = content; b.appendChild(w); }
      else if (content && content.includes(':')) b.appendChild(iconEl(content));
      else if (content) { const t = document.createElement('span'); t.className = 'glyph'; t.textContent = content; b.appendChild(t); }
      if (showLabel && label) { const l = document.createElement('span'); l.className = 'sl'; l.textContent = label; b.appendChild(l); }
    }
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
  }

  /* Spec Type B shell: main zone + one or more locked 52px action zones */
  const SPLIT_CSS = `
        .card-b {
          position: relative; display: flex; align-items: stretch; width: 100%; min-height: 58px; padding: 0;
          border-radius: var(--radius-container); overflow: hidden;
          background: var(--glass-bg); border: 1px solid var(--glass-border);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
          box-shadow: var(--glass-inner-top); transform-origin: center;
          transition: transform 180ms var(--ease-tactile), border-color 180ms ease, box-shadow 180ms ease;
        }
        /* crisp 1px divider before every action zone, so a card can hold several 52px zones */
        .act::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 1px; background: rgba(255, 255, 255, 0.14); z-index: 3; pointer-events: none; }
        .act[hidden] { display: none; }
        .act .glyph { font-size: calc(1.35rem * var(--glassui-text-scale, 1.15)); font-weight: 600; line-height: 1; }
        .act.tint { color: rgb(var(--icon-rgb)); }
        .act:disabled { cursor: default; opacity: 0.4; }
        .main { position: relative; z-index: 1; flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 12px;
          padding: 10px 14px; border: 0; border-radius: 0; background: transparent; text-align: left; cursor: pointer;
          transition: background 160ms ease; }
        .main:active { background: rgba(255, 255, 255, 0.14); }
        .main:focus-visible, .act:focus-visible { outline-offset: -2px; }
        .act { position: relative; z-index: 1; flex: 0 0 var(--split-action-w); width: var(--split-action-w);
          min-width: var(--split-action-w); max-width: var(--split-action-w); border: 0; border-radius: 0;
          background: rgba(255, 255, 255, 0.03); display: flex; align-items: center; justify-content: center;
          cursor: pointer; padding: 0; transition: background 160ms ease, color 160ms ease; --mdc-icon-size: 20px; }
        .act.is-on { color: rgb(var(--icon-rgb)); }
        .act:active { background: rgba(255, 255, 255, 0.20); }
        @media (hover: hover) and (pointer: fine) {
          .card-b:hover { transform: scale(1.015); border-color: var(--glass-border-hover);
            box-shadow: var(--glass-inner-top), 0 10px 24px -10px rgba(0, 0, 0, 0.55); }
          .main:hover { background: rgba(255, 255, 255, 0.08); }
          .act:hover { background: rgba(255, 255, 255, 0.12); }
        }
`;

  function makeActZone(content, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'act';
    setActZone(b, content, label);
    return b;
  }

  function setActZone(b, content, label) {
    if (b._content !== content) {
      b._content = content;
      b.innerHTML = '';
      if (content && content.startsWith('<')) b.innerHTML = content;
      else if (content && content.includes(':')) b.appendChild(iconEl(content));
      else { const t = document.createElement('span'); t.className = 'glyph'; t.textContent = content || ''; b.appendChild(t); }
    }
    if (label) b.setAttribute('aria-label', label);
  }

  class GlassSplitCard extends GlassBase {
    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('switch.')) || 'switch.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: {} } },
          { name: 'name', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'icon', selector: { icon: {} } },
            { name: 'color', selector: { text: {} } },
          ] },
          { name: 'secondary_entity', selector: { entity: {} } },
          { name: 'button_icon', selector: { icon: {} } },
          { name: 'tap_action', selector: { ui_action: {} } },
          { name: 'button_action', selector: { ui_action: {} } },
          { name: 'hold_action', selector: { ui_action: {} } },
        ],
        computeLabel: (s) => ({
          entity: 'Entity', name: 'Name', icon: 'Icon', color: 'Color', secondary_entity: 'Extra info entity (e.g. power sensor)',
          button_icon: 'Button icon', tap_action: 'Main area tap action', button_action: 'Button action', hold_action: 'Hold action',
        }[s.name]),
      };
    }

    _validate(c) { if (!c.entity) throw new Error('glassui-split-card: "entity" is required'); }

    _buildFooter() {
      this._style(FOOTER_CSS);
      const F = buildFooterCard(this.shadowRoot);
      const act = document.createElement('button');
      act.hidden = true; // keeps the shared update path simple
      this._els = { wrap: F.el, main: F.main, act, icon: F.icon, name: F.name, sub: F.sub, footer: F.foot, segs: [] };
      const es = langOf(this._hass, this._config) === 'es';
      const items = this._config.footer && this._config.footer.length ? this._config.footer : ['toggle', 'more-info'];
      items.forEach((it) => {
        const kind = typeof it === 'string' ? it : 'custom';
        let seg;
        let action;
        if (kind === 'toggle') { seg = makeSeg(SVG.power, '', true); action = () => this._config.button_action || defaultToggleAction(this._config.entity); }
        else if (kind === 'more-info' || kind === 'stats') { seg = makeSeg('mdi:chart-box-outline', es ? 'Detalles' : 'Details', true); action = () => ({ action: 'more-info' }); }
        else { seg = makeSeg(it.icon || '', it.name || '', it.show_label !== false); action = () => it.tap_action || { action: 'toggle', entity: it.entity }; }
        seg.dataset.kind = kind;
        seg.addEventListener('click', () => {
          fire(this, 'haptic', 'light');
          const a = action();
          runAction(this, this._hass, { ...this._config, entity: (typeof it === 'object' && it.entity) || this._config.entity }, a);
        });
        this._els.segs.push([seg, it]);
        F.foot.appendChild(seg);
      });
      bindPress(F.main, {
        onTap: () => runAction(this, this._hass, this._config, this._action('tap')),
        onHold: () => runAction(this, this._hass, this._config, this._action('hold')),
      });
    }

    _updateFooter(st, on) {
      const es = langOf(this._hass, this._config) === 'es';
      this._els.wrap.dataset.on = String(on);
      this._els.segs.forEach(([seg, it]) => {
        if (it === 'toggle') {
          setSeg(seg, SVG.power, on ? (es ? 'Apagar' : 'Turn off') : (es ? 'Encender' : 'Turn on'), true);
          seg.classList.toggle('is-on', on);
        } else if (typeof it === 'object' && it.entity) {
          seg.classList.toggle('is-on', isOn(this._hass.states[it.entity]));
        }
      });
    }

    _build() {
      if (this._config.layout === 'footer') { this._buildFooter(); return; }
      this._style(SPLIT_CSS);
      const wrap = document.createElement('div');
      wrap.className = 'card-b';
      wrap.innerHTML = `
        <button type="button" class="main"><span class="g-icon"></span><span class="txt"><span class="name"></span><span class="sub"></span></span></button>
        <button type="button" class="act"></button>`;
      this.shadowRoot.appendChild(wrap);
      const main = wrap.querySelector('.main');
      const act = wrap.querySelector('.act');
      this._els = { wrap, main, act, icon: wrap.querySelector('.g-icon'), name: wrap.querySelector('.name'), sub: wrap.querySelector('.sub') };
      // Optional extra zones: buttons: [{ icon, name, tap_action }]
      (this._config.buttons || []).forEach((bc) => {
        const z = makeActZone(bc.icon || 'mdi:gesture-tap', bc.name || 'Action');
        z.addEventListener('click', () => runAction(this, this._hass, { ...this._config, entity: bc.entity || this._config.entity }, bc.tap_action || { action: 'toggle', entity: bc.entity }));
        wrap.appendChild(z);
      });
      if (this._config.show_main_button === false) act.hidden = true;
      bindPress(main, {
        onTap: () => runAction(this, this._hass, this._config, this._action('tap')),
        onHold: () => runAction(this, this._hass, this._config, this._action('hold')),
      });
      act.addEventListener('click', () => runAction(this, this._hass, this._config, this._config.button_action || defaultToggleAction(this._config.entity)));
    }

    _update() {
      const c = this._config;
      const hass = this._hass;
      const st = hass.states[c.entity];
      const rgb = entityColor(c);
      const domain = domainOf(c.entity);
      const on = isOn(st);
      let name = c.name || entityName(hass, st, c.entity);
      let sub;
      if (!st) {
        sub = tr(hass, c, 'unavailable');
      } else if (domain === 'media_player' && st.attributes.media_title && !c.name) {
        name = st.attributes.media_title;
        sub = st.attributes.media_artist || stateLabel(hass, st);
      } else {
        sub = stateLabel(hass, st);
        if (c.secondary_entity && hass.states[c.secondary_entity]) sub += ` · ${stateLabel(hass, hass.states[c.secondary_entity])}`;
      }
      const tsec = this._tpl('secondary', c.secondary);
      if (tsec !== undefined) sub = tsec;
      this._els.name.textContent = name;
      this._els.sub.textContent = sub;
      this._els.wrap.style.setProperty('--icon-rgb', rgb);
      this._applyIcon(this._els.icon, st, rgb, { dimOff: c.dim_when_off !== false });

      // Action button glyph
      let glyph;
      let label;
      if (c.button_icon) { glyph = 'icon'; label = c.name || 'Action'; }
      else if (domain === 'media_player') { glyph = st && st.state === 'playing' ? 'pause' : 'play'; label = 'Play / Pause'; }
      else { glyph = 'power'; label = 'Toggle'; }
      const key = `${glyph}:${c.button_icon || ''}`;
      if (this._els.act._key !== key) {
        this._els.act._key = key;
        if (glyph === 'icon') { this._els.act.innerHTML = ''; this._els.act.appendChild(iconEl(c.button_icon)); }
        else if (glyph === 'power') this._els.act.innerHTML = SVG.power;
        else this._els.act.innerHTML = glyph === 'pause' ? SVG.pause(18) : SVG.play(18);
      }
      this._els.act.setAttribute('aria-label', `${label} ${name}`);
      this._els.act.classList.toggle('is-on', on && domain !== 'media_player');
      if (this._els.footer) this._updateFooter(st, on);
    }
  }

  /* ======================================================================
   * Type C — Direct action pill
   * ==================================================================== */

  class GlassActionCard extends GlassBase {
    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('scene.')) || 'scene.example';
      return { entity: e, color: 'amber' };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', selector: { entity: {} } },
          { name: 'name', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'icon', selector: { icon: {} } },
            { name: 'color', selector: { text: {} } },
          ] },
          { name: 'tap_action', selector: { ui_action: {} } },
          { name: 'hold_action', selector: { ui_action: {} } },
        ],
        computeLabel: (s) => ({ entity: 'Entity (scene, script, button, switch…)', name: 'Name', icon: 'Icon', color: 'Tint color', tap_action: 'Tap action', hold_action: 'Hold action' }[s.name]),
      };
    }

    _defaultAction(kind) {
      if (kind === 'tap') return this._config.entity ? defaultToggleAction(this._config.entity) : { action: 'none' };
      return super._defaultAction(kind);
    }

    _build() {
      this._style(`
        .card-c {
          width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 14px 8px 8px; min-height: 54px;
          border-radius: var(--radius-pill);
          background: rgba(var(--tint-rgb), 0.14); border: 1px solid rgba(var(--tint-rgb), 0.30);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
          box-shadow: var(--glass-inner-top);
          font-size: calc(0.875rem * var(--glassui-text-scale, 1.15)); font-weight: 600; text-align: left; cursor: pointer; transform-origin: center;
          transition: transform 180ms var(--ease-tactile), background 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
        }
        .card-c:active { transform: scale(0.95); }
        .card-c:focus-visible { outline-color: rgba(var(--tint-rgb), 0.9); }
        .card-c.is-active { border-color: rgba(var(--tint-rgb), 0.5);
          background: radial-gradient(90% 140% at 50% 0%, rgba(var(--tint-rgb), 0.34), rgba(var(--tint-rgb), 0.08) 70%), var(--glass-bg);
          box-shadow: var(--glass-inner-top), inset 0 1px 0 rgba(var(--tint-rgb), 0.55); }
        .lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        @media (hover: hover) and (pointer: fine) {
          .card-c:hover { background: rgba(var(--tint-rgb), 0.24); border-color: rgba(var(--tint-rgb), 0.55);
            box-shadow: var(--glass-inner-top), 0 0 22px -4px rgba(var(--tint-rgb), 0.45); }
        }
      `);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card-c';
      btn.innerHTML = '<span class="g-icon"></span><span class="lbl"></span>';
      this.shadowRoot.appendChild(btn);
      this._els = { btn, icon: btn.querySelector('.g-icon'), lbl: btn.querySelector('.lbl') };
      bindPress(btn, {
        onTap: () => runAction(this, this._hass, this._config, this._action('tap')),
        onHold: this._config.hold_action || this._config.entity ? () => runAction(this, this._hass, this._config, this._action('hold')) : null,
      });
    }

    _update() {
      const c = this._config;
      const st = c.entity ? this._hass.states[c.entity] : null;
      const rgb = entityColor(c);
      this._els.btn.style.setProperty('--tint-rgb', rgb);
      this._els.lbl.textContent = c.name || entityName(this._hass, st, '');
      const d = domainOf(c.entity);
      const stateful = st && !['scene', 'script', 'button', 'input_button'].includes(d);
      this._els.btn.classList.toggle('is-active', !!(stateful && isOn(st)));
      this._applyIcon(this._els.icon, st, rgb);
    }

    getGridOptions() { return { columns: 3, min_columns: 2 }; }
  }

  /* ======================================================================
   * Type D — Light slider
   * ==================================================================== */

  class GlassLightCard extends GlassBase {
    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('light.')) || 'light.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: { domain: 'light' } } },
          { name: 'name', selector: { text: {} } },
          { name: 'icon', selector: { icon: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'show_temp', selector: { boolean: {} } },
            { name: 'show_color', selector: { boolean: {} } },
          ] },
          { name: 'hold_action', selector: { ui_action: {} } },
        ],
        computeLabel: (s) => ({ entity: 'Light', name: 'Name', icon: 'Icon', show_temp: 'Temperature button (if supported)', show_color: 'Color button (if supported)', hold_action: 'Long press without dragging' }[s.name]),
      };
    }

    _validate(c) {
      if (!c.entity) throw new Error('glassui-light-card: "entity" is required');
      if (domainOf(c.entity) !== 'light') throw new Error('glassui-light-card: entity must be a light');
    }

    _build() {
      this._style(`
        .card-d {
          position: relative; display: flex; align-items: center; gap: 10px; width: 100%;
          height: 54px; min-height: 54px; max-height: 54px; padding: 0 12px 0 9px;
          border-radius: var(--radius-pill); overflow: hidden;
          background: var(--glass-bg); border: 1px solid var(--glass-border);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
          box-shadow: var(--glass-inner-top); cursor: ew-resize; user-select: none; -webkit-user-select: none;
          touch-action: pan-y; transform-origin: center; -webkit-tap-highlight-color: transparent;
          transition: transform 180ms var(--ease-tactile), border-color 180ms ease, box-shadow 180ms ease;
        }
        .card-d.is-slider-active {
          touch-action: none; transform: scale(1.03);
          border-color: rgba(var(--light-rgb), 0.85);
          box-shadow: var(--glass-inner-top), 0 0 26px -2px rgba(var(--light-rgb), 0.62);
          animation: arm 260ms var(--ease-tactile);
        }
        @keyframes arm { 0% { transform: scale(1); } 60% { transform: scale(1.045); } 100% { transform: scale(1.03); } }
        @media (hover: hover) and (pointer: fine) {
          .card-d:hover { transform: scale(1.02); border-color: rgba(var(--light-rgb), 0.45);
            box-shadow: var(--glass-inner-top), 0 0 20px -6px rgba(var(--light-rgb), 0.38); }
          .card-d[data-on="false"]:hover { border-color: var(--glass-border-hover);
            box-shadow: var(--glass-inner-top), 0 8px 20px -10px rgba(0, 0, 0, 0.5); }
          .mode:hover { transform: scale(1.12); }
        }
        .card-d.unavailable { opacity: 0.5; cursor: default; }
        .fill { position: absolute; inset: 0; width: 75%; pointer-events: none;
          background: linear-gradient(90deg, rgba(var(--light-rgb), 0.36) 0%, rgba(var(--light-rgb), 0.16) 100%);
          transition: width 60ms linear, opacity 180ms ease, background 180ms ease; }
        .card-d[data-mode="temp"] .fill { width: 100% !important;
          background: linear-gradient(90deg, rgba(255, 147, 41, 0.44) 0%, rgba(255, 244, 214, 0.28) 50%, rgba(147, 197, 253, 0.44) 100%); }
        .card-d[data-mode="color"] .fill { width: 100% !important;
          background: linear-gradient(90deg, rgba(239, 68, 68, 0.42) 0%, rgba(250, 204, 21, 0.38) 17%, rgba(34, 197, 94, 0.38) 33%, rgba(6, 182, 212, 0.38) 50%, rgba(59, 130, 246, 0.42) 67%, rgba(168, 85, 247, 0.42) 83%, rgba(239, 68, 68, 0.42) 100%); }
        .card-d[data-on="false"] .fill { opacity: 0; }
        .thumb { position: absolute; top: 6px; bottom: 6px; width: 4px; border-radius: 999px; background: #fff;
          box-shadow: 0 0 10px rgba(255, 255, 255, 0.8); transform: translateX(-50%); pointer-events: none;
          opacity: 0; z-index: 1; transition: opacity 150ms ease; }
        .card-d[data-on="true"][data-mode="temp"] .thumb, .card-d[data-on="true"][data-mode="color"] .thumb { opacity: 1; }
        .g-icon { position: relative; z-index: 2; background: rgba(var(--light-rgb), 0.92); }
        .card-d[data-on="false"] .g-icon { background: rgba(255, 255, 255, 0.14); opacity: 0.72; color: #fff; }
        .txt { position: relative; z-index: 2; line-height: 1.2; }
        .name { font-size: calc(0.86rem * var(--glassui-text-scale, 1.15)); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); }
        .sub { font-size: calc(0.8rem * var(--glassui-text-scale, 1.15)); font-family: var(--mono); color: var(--text-secondary); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); }
        .actions { position: relative; z-index: 3; display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
        .mode { position: relative; width: 28px; height: 28px; min-width: 28px; min-height: 28px; flex-shrink: 0;
          border-radius: 999px; border: 0; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer;
          transition: transform 150ms var(--ease-tactile), box-shadow 150ms ease, color 150ms ease, border-color 150ms ease; }
        .mode::before { content: ''; position: absolute; inset: -8px; border-radius: 999px; }
        .mode:active { transform: scale(0.92); }
        .mode-temp { background: transparent; color: var(--temp-swatch, #fde68a); }
        .card-d[data-mode="temp"] .mode-temp { color: #fff; box-shadow: 0 0 0 2px #fff; }
        .mode-color { background: transparent; color: var(--hue-swatch, #c084fc); }
        .card-d[data-mode="color"] .mode-color { color: #fff; box-shadow: 0 0 0 2px #fff; }
      `);
      const el = document.createElement('div');
      el.className = 'card-d';
      el.tabIndex = 0;
      el.setAttribute('role', 'slider');
      el.setAttribute('aria-valuemin', '0');
      el.setAttribute('aria-valuemax', '100');
      el.dataset.mode = 'brightness';
      el.innerHTML = `
        <div class="fill"></div><div class="thumb"></div>
        <span class="g-icon"></span>
        <div class="txt"><span class="name"></span><span class="sub"></span></div>
        <div class="actions">
          <button type="button" class="mode mode-temp" data-mode-btn="temp" title="Temperature">${SVG.temp}</button>
          <button type="button" class="mode mode-color" data-mode-btn="color" title="Color">${SVG.palette}</button>
        </div>`;
      this.shadowRoot.appendChild(el);
      this._els = {
        el, fill: el.querySelector('.fill'), thumb: el.querySelector('.thumb'), icon: el.querySelector('.g-icon'),
        name: el.querySelector('.name'), sub: el.querySelector('.sub'),
        btnTemp: el.querySelector('.mode-temp'), btnColor: el.querySelector('.mode-color'),
      };
      this._mode = 'brightness';
      this._local = null; // optimistic values while dragging
      this._lockUntil = 0;
      this._send = throttle((data) => this._callLight(data), 220);
      this._bindModes();
      this._bindSlider();
      // Losing focus (tap outside, tab away) closes temperature / color and returns to brightness.
      this._outside = (e) => {
        if (this._mode === 'brightness') return;
        if (e.composedPath().includes(this)) return;
        this._mode = 'brightness';
        this._render();
      };
    }

    connectedCallback() {
      super.connectedCallback();
      if (this._outside) document.addEventListener('pointerdown', this._outside, true);
    }

    disconnectedCallback() {
      super.disconnectedCallback();
      if (this._outside) document.removeEventListener('pointerdown', this._outside, true);
    }

    _callLight(data) {
      if (!this._hass) return;
      this._hass.callService('light', 'turn_on', { entity_id: this._config.entity, ...data });
    }

    _caps(st) {
      const modes = (st && st.attributes.supported_color_modes) || [];
      const ct = modes.includes('color_temp');
      const color = modes.some((m) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m));
      const dim = ct || color || modes.includes('brightness') || (st && st.attributes.brightness !== undefined);
      return { ct, color, dim };
    }

    _readState() {
      const st = this._hass.states[this._config.entity];
      const a = (st && st.attributes) || {};
      const minK = a.min_color_temp_kelvin || 2200;
      const maxK = a.max_color_temp_kelvin || 6500;
      let temp = a.color_temp_kelvin;
      if (!temp && a.color_temp) temp = Math.round(1000000 / a.color_temp);
      return {
        st,
        on: !!st && st.state === 'on',
        bri: a.brightness !== undefined && a.brightness !== null ? Math.max(1, Math.round((a.brightness / 255) * 100)) : (st && st.state === 'on' ? 100 : 0),
        temp: temp || Math.round((minK + maxK) / 2),
        hue: Array.isArray(a.hs_color) ? Math.round(a.hs_color[0]) : 42,
        sat: Array.isArray(a.hs_color) ? a.hs_color[1] : 100,
        colorMode: a.color_mode,
        rgbColor: a.rgb_color,
        minK, maxK,
      };
    }

    _values() {
      const s = this._readState();
      if (this._local && Date.now() < this._lockUntil) return { ...s, ...this._local };
      this._local = null;
      return s;
    }

    _render() {
      const c = this._config;
      const hass = this._hass;
      const v = this._values();
      const st = v.st;
      const caps = this._caps(st);
      const { el } = this._els;
      const mode = this._mode;
      const tempRgb = kelvinToRgb(v.temp, v.minK, v.maxK);
      const hueRgb = hueToRgb(v.hue);
      let activeRgb;
      if (mode === 'color') activeRgb = desaturate(hueRgb, 0.35);
      else if (mode === 'temp') activeRgb = tempRgb;
      else if (v.colorMode && v.colorMode !== 'color_temp' && v.colorMode !== 'brightness' && v.colorMode !== 'onoff') {
        activeRgb = Array.isArray(v.rgbColor) ? desaturate(v.rgbColor, 0.35) : desaturate(hueRgb, 0.35);
      } else if (caps.ct) activeRgb = tempRgb;
      else activeRgb = c.color ? parseColor(c.color).split(',').map(Number) : [251, 191, 36];

      el.style.setProperty('--light-rgb', activeRgb.join(', '));
      el.style.setProperty('--temp-swatch', `rgb(${tempRgb.join(',')})`);
      el.style.setProperty('--hue-swatch', `rgb(${hueRgb.join(',')})`);
      el.dataset.on = String(v.on);
      el.dataset.mode = mode;
      el.classList.toggle('unavailable', !st || st.state === 'unavailable');

      this._els.fill.style.width = v.on && mode === 'brightness' ? `${caps.dim ? v.bri : 100}%` : '100%';
      const pct = mode === 'temp' ? ((v.temp - v.minK) / (v.maxK - v.minK || 1)) * 100 : (v.hue / 360) * 100;
      this._els.thumb.style.left = `${Math.max(4, Math.min(96, pct))}%`;

      const name = c.name || entityName(hass, st, c.entity);
      this._els.name.textContent = name;
      el.setAttribute('aria-label', name);
      let sub;
      if (!st || st.state === 'unavailable') sub = tr(hass, c, 'unavailable');
      else if (!v.on) sub = tr(hass, c, 'light_off');
      else if (mode === 'temp') sub = `${v.temp}K · ${tr(hass, c, 'temperature')}`;
      else if (mode === 'color') sub = `${v.hue}° · ${tr(hass, c, 'color')}`;
      else {
        const capLabel = caps.color && caps.ct ? tr(hass, c, 'rgb_ct') : caps.ct ? tr(hass, c, 'ct_only') : caps.color ? tr(hass, c, 'rgb') : '';
        sub = caps.dim ? `${v.bri}%` : tr(hass, c, 'on');
        if (capLabel && c.show_capabilities !== false) sub += ` · ${capLabel}`;
      }
      this._els.sub.textContent = sub;
      el.setAttribute('aria-valuenow', v.on ? String(v.bri) : '0');

      const showTemp = caps.ct && c.show_temp !== false;
      const showColor = caps.color && c.show_color !== false;
      this._els.btnTemp.style.display = showTemp ? '' : 'none';
      this._els.btnColor.style.display = showColor ? '' : 'none';
      if ((mode === 'temp' && !showTemp) || (mode === 'color' && !showColor)) { this._mode = 'brightness'; this._render(); return; }

      const iconKey = entityIcon(st, c);
      if (this._els.icon._icon !== iconKey) {
        this._els.icon.innerHTML = '';
        this._els.icon.appendChild(iconEl(iconKey));
        this._els.icon._icon = iconKey;
      }
      this._els.icon.classList.toggle('dark-glyph', v.on && isLight(activeRgb.join(', ')));
    }

    _update() { this._render(); }

    _bindModes() {
      [this._els.btnTemp, this._els.btnColor].forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = btn.dataset.modeBtn;
          this._mode = this._mode === target ? 'brightness' : target;
          const v = this._readState();
          if (!v.on) this._callLight({});
          fire(this, 'haptic', 'selection');
          this._render();
        });
      });
    }

    _applyDrag(clientX) {
      const rect = this._els.el.getBoundingClientRect();
      if (!rect.width) return;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const v = this._readState();
      this._lockUntil = Date.now() + 2500;
      if (this._mode === 'temp') {
        const temp = Math.round(v.minK + pct * (v.maxK - v.minK));
        this._local = { ...(this._local || {}), on: true, temp, colorMode: 'color_temp' };
        this._send({ color_temp_kelvin: temp });
      } else if (this._mode === 'color') {
        const hue = Math.round(pct * 360) % 360;
        this._local = { ...(this._local || {}), on: true, hue, colorMode: 'hs' };
        this._send({ hs_color: [hue, Math.max(60, v.sat || 100)] });
      } else {
        const bri = Math.max(1, Math.round(pct * 100));
        this._local = { ...(this._local || {}), on: true, bri };
        this._send({ brightness_pct: bri });
      }
      this._render();
    }

    _bindSlider() {
      const el = this._els.el;
      const HOLD_DELAY_MS = 100;
      let holdTimer = null;
      let tracking = false;
      let armed = false;
      let cancelled = false;
      let dragged = false;
      let longPressTimer = null;
      let longPressed = false;
      let startX = 0;
      let startY = 0;
      let pid = null;

      const clearHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
      const clearLong = () => { if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; } };
      const arm = () => {
        if (armed || cancelled) return;
        clearHold();
        armed = true;
        el.classList.add('is-slider-active');
        if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) { /* noop */ } }
        try { el.setPointerCapture(pid); } catch (_) { /* noop */ }
      };

      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest && e.target.closest('[data-mode-btn]')) return;
        if (e.composedPath().some((n) => n.dataset && n.dataset.modeBtn)) return;
        if (e.button !== undefined && e.button !== 0) return;
        clearHold(); clearLong();
        tracking = true; armed = false; cancelled = false; dragged = false; longPressed = false;
        startX = e.clientX; startY = e.clientY; pid = e.pointerId;
        holdTimer = setTimeout(() => { if (tracking && !cancelled) arm(); }, HOLD_DELAY_MS);
        if (this._config.hold_action) {
          longPressTimer = setTimeout(() => {
            if (tracking && !dragged && !cancelled) {
              longPressed = true;
              runAction(this, this._hass, this._config, this._config.hold_action);
            }
          }, 600);
        }
      });

      el.addEventListener('pointermove', (e) => {
        if (!tracking || e.pointerId !== pid) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (!armed) {
          if (ay > 4 && ay >= ax * 0.5) { clearHold(); clearLong(); cancelled = true; return; }
          if (ax > 14 && ax > ay * 2.5) { arm(); dragged = true; clearLong(); e.preventDefault(); this._applyDrag(e.clientX); }
          return;
        }
        if (!dragged) { if (ax > 4) { dragged = true; clearLong(); } else return; }
        e.preventDefault();
        this._applyDrag(e.clientX);
      });

      const end = (e) => {
        if (!tracking || e.pointerId !== pid) return;
        clearHold(); clearLong();
        const wasArmed = armed; const wasCancelled = cancelled; const didDrag = dragged; const wasLong = longPressed;
        tracking = false; armed = false; cancelled = false; dragged = false; longPressed = false;
        el.classList.remove('is-slider-active');
        if (wasArmed) { try { el.releasePointerCapture(pid); } catch (_) { /* noop */ } }
        pid = null;
        if (didDrag) { this._send.flush(); this._lockUntil = Date.now() + 2500; }
        if (e.type === 'pointercancel') return;
        // A quick tap (not held, not dragged, not scrolled) toggles the light
        if (!wasArmed && !wasCancelled && !didDrag && !wasLong) this._toggle();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);

      el.addEventListener('keydown', (e) => {
        const v = this._values();
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._toggle(); return; }
        const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5 : 0;
        if (!step) return;
        e.preventDefault();
        const bri = Math.max(1, Math.min(100, (v.on ? v.bri : 0) + step));
        this._local = { on: true, bri };
        this._lockUntil = Date.now() + 2000;
        this._send({ brightness_pct: bri });
        this._render();
      });
    }

    _toggle() {
      const v = this._readState();
      if (!v.st || v.st.state === 'unavailable') return;
      this._local = { on: !v.on };
      this._lockUntil = Date.now() + 1500;
      fire(this, 'haptic', 'light');
      this._hass.callService('light', 'toggle', { entity_id: this._config.entity });
      this._render();
    }
  }

  /* ======================================================================
   * Type E — Media player (compact + expanded)
   * ==================================================================== */

  const MP = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8, PREV: 16, NEXT: 32, SELECT_SOURCE: 2048, PLAY: 16384, SHUFFLE: 32768, REPEAT: 262144 };
  const supports = (st, f) => !!st && ((st.attributes.supported_features || 0) & f) !== 0;

  function mediaPosition(st) {
    if (!st) return 0;
    const a = st.attributes;
    let pos = Number(a.media_position || 0);
    if (st.state === 'playing' && a.media_position_updated_at) {
      pos += (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
    }
    return Math.min(pos, Number(a.media_duration || pos));
  }

  function outputsOf(config) {
    return (config.outputs || []).map((o) => (typeof o === 'string' ? { entity: o } : o)).filter((o) => o.entity);
  }

  /* Transport overrides (play_action / pause_action / next_action / previous_action): an HA action,
     or just a script / entity id ('script.spotify_pausa' runs script.turn_on). */
  function mediaAction(a) {
    if (!a) return null;
    if (typeof a === 'string') {
      const [d] = a.split('.');
      return { action: 'perform-action', perform_action: `${d === 'script' || d === 'scene' ? d : 'homeassistant'}.turn_on`, target: { entity_id: a } };
    }
    return a.action ? a : null;
  }
  const actionScripts = (a) => {
    const t = a && ((a.target && a.target.entity_id) || (a.data && a.data.entity_id) || a.entity);
    return [].concat(t || []).filter((e) => typeof e === 'string' && e.startsWith('script.'));
  };
  // A script / automation counts as busy while it runs: state on or attribute current > 0
  const isRunning = (st) => !!st && (st.state === 'on' && st.entity_id.startsWith('script.') || Number(st.attributes.current) > 0);

  const MEDIA_CSS = `
    .fill { height: 100%; width: 0; border-radius: 999px;
      background: linear-gradient(90deg, rgba(var(--media-rgb), 0.8), rgba(255, 255, 255, 0.92)); transition: width 80ms linear; }
    .is-dragging .fill { transition: none !important; }
    .track { position: relative; width: 100%; height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.14); overflow: hidden; transition: height 150ms ease; }
    .art { display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fff;
      background: var(--media-art, linear-gradient(135deg, rgb(var(--media-rgb)), rgba(var(--media-rgb), 0.55)));
      background-size: cover; background-position: center;
      transition: background 240ms ease, opacity 180ms ease; }
    .art.has-img svg { display: none; }
  `;

  function bindHSlider(wrap, { onMove, onEnd }) {
    let drag = false;
    const pct = (e) => {
      const r = wrap.getBoundingClientRect();
      return r.width ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0;
    };
    wrap.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      drag = true;
      wrap.classList.add('is-dragging');
      try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      onMove(pct(e));
    });
    wrap.addEventListener('pointermove', (e) => { if (!drag) return; e.preventDefault(); onMove(pct(e)); });
    const end = (e) => { if (!drag) return; drag = false; wrap.classList.remove('is-dragging'); if (onEnd) onEnd(pct(e)); };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', () => { drag = false; wrap.classList.remove('is-dragging'); });
    wrap.addEventListener('click', (e) => e.stopPropagation());
  }

  class GlassMediaExpanded extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._built = false;
    }

    set config(c) { this._config = c; this._entity = c.entity; }

    set hass(h) {
      this._hass = h;
      if (!this._built) this._build();
      this._update();
    }

    connectedCallback() {
      this._tick = setInterval(() => {
        if (!this._hass) return;
        if (this._pausing || this._busyUntil || this._playKey === 'b') { if (this._busyUntil < Date.now()) this._busyUntil = 0; this._update(); } else this._updateSeek();
      }, 500);
    }

    disconnectedCallback() { clearInterval(this._tick); document.removeEventListener('click', this._docClick, true); }

    _svc(service, data = {}) { this._hass.callService('media_player', service, { entity_id: this._entity, ...data }); }

    _build() {
      this._built = true;
      const style = document.createElement('style');
      style.textContent = `${TOKENS}${MEDIA_CSS}
        :host { display: block; width: 100%; }
        .lg { position: relative; display: flex; flex-direction: column; gap: 18px; width: 100%; padding: 20px 20px 30px;
          border-radius: 24px; overflow: visible; isolation: isolate; }
        .lg::before { content: ''; position: absolute; inset: 0; border-radius: 24px; pointer-events: none; z-index: 0;
          background: radial-gradient(circle at 18% 14%, rgba(var(--media-rgb), 0.30), transparent 60%),
            radial-gradient(circle at 88% 82%, rgba(var(--media-rgb), 0.14), transparent 55%), rgba(18, 15, 46, 0.72);
          border: 1px solid rgba(var(--media-rgb), 0.26);
          backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
          box-shadow: var(--glass-inner-top), 0 20px 44px -16px rgba(0, 0, 0, 0.65), 0 0 32px -12px rgba(var(--media-rgb), 0.38);
          transition: background 240ms ease, border-color 180ms ease, box-shadow 180ms ease; }
        .lg[data-playing="false"]::before { background: radial-gradient(circle at 18% 14%, rgba(255, 255, 255, 0.06), transparent 60%), rgba(18, 15, 46, 0.68);
          border-color: var(--glass-border); box-shadow: var(--glass-inner-top), 0 18px 38px -18px rgba(0, 0, 0, 0.60); }
        .lg > * { position: relative; z-index: 1; }
        /* inline: the same big player as a dashboard card (GlassUI Multimedia), card radius, no close button */
        :host([inline]) .lg, :host([inline]) .lg::before { border-radius: var(--radius-container); }
        :host([inline]) .seek-foot { border-radius: 0 0 var(--radius-container) var(--radius-container); }
        :host([inline]) .close { display: none; }
        :host([inline]) .lg { transform-origin: center; transition: transform 180ms var(--ease-tactile); }
        .header[hidden] { display: none; }
        .hero.no-vol { padding-bottom: 14px; }
        .hero.tap { cursor: pointer; }
        @media (hover: hover) and (pointer: fine) {
          :host([inline]) .lg:not(.is-dd-open):hover { transform: scale(1.015); }
        }
        .header { z-index: 30; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .src-wrap { position: relative; display: inline-flex; z-index: 35; min-width: 0; }
        .src { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; max-width: 100%;
          background: rgba(var(--media-rgb), 0.18); border: 1px solid rgba(var(--media-rgb), 0.38);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14); font-size: calc(0.72rem * var(--glassui-text-scale, 1.15)); font-weight: 600; color: #f8fafc; cursor: pointer;
          transition: transform 150ms var(--ease-tactile), background 150ms ease; }
        .src > span:not(.chev) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .src:active { transform: scale(0.96); }
        .src.no-menu { cursor: default; } .src.no-menu .chev { display: none; }
        .chev { display: inline-flex; opacity: 0.8; transition: transform 180ms var(--ease-tactile); }
        .src[aria-expanded="true"] .chev { transform: rotate(180deg); opacity: 1; }
        .dd { position: absolute; top: calc(100% + 8px); left: 0; width: min(230px, calc(100vw - 40px)); padding: 8px; border-radius: 16px;
          max-height: 60vh; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.25) transparent; touch-action: pan-y; -webkit-overflow-scrolling: touch;
          background: rgba(15, 12, 41, 0.96); border: 1px solid rgba(255, 255, 255, 0.16);
          backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px);
          box-shadow: var(--glass-inner-top), 0 22px 48px -10px rgba(0, 0, 0, 0.82);
          transform-origin: top left; transform: translateY(-4px) scale(0.96); opacity: 0; pointer-events: none;
          transition: opacity 160ms ease, transform 180ms var(--ease-tactile); z-index: 999; }
        .dd::-webkit-scrollbar { width: 4px; }
        .dd::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.25); border-radius: 999px; }
        .dd::-webkit-scrollbar-track { background: transparent; }
        .dd.is-open { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }
        .dd.up { top: auto; bottom: calc(100% + 8px); transform-origin: bottom left; transform: translateY(4px) scale(0.96); }
        .dd.up.is-open { transform: translateY(0) scale(1); }
        .dd-label { padding: 6px 8px 4px; font-size: calc(0.62rem * var(--glassui-text-scale, 1.15)); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted); }
        .dd-div { height: 1px; margin: 6px 4px; background: rgba(255, 255, 255, 0.08); }
        .dd-item { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 9px; border: 0;
          border-radius: 10px; background: transparent; color: var(--text-secondary); font-size: calc(0.76rem * var(--glassui-text-scale, 1.15)); font-weight: 500; text-align: left; cursor: pointer;
          transition: background 130ms ease, color 130ms ease; }
        .dd-item.is-active { color: #fff; font-weight: 600;
          background: radial-gradient(100% 160% at 50% 0%, rgba(var(--media-rgb), 0.28), rgba(var(--media-rgb), 0.06) 75%); box-shadow: inset 0 1px 0 rgba(var(--media-rgb), 0.45); }
        .dd-check { opacity: 0; color: rgb(var(--media-rgb)); display: inline-flex; }
        .dd-item.is-active .dd-check { opacity: 1; }
        .close { width: 28px; height: 28px; min-width: 28px; flex-shrink: 0; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.07); color: var(--text-secondary); display: flex; align-items: center; justify-content: center;
          cursor: pointer; padding: 0; transition: transform 150ms var(--ease-tactile), background 150ms ease, color 150ms ease; }
        .close:active, .mute:active, .tbtn:active { transform: scale(0.92); }
        .hero { display: flex; align-items: center; gap: 16px; min-width: 0; padding-bottom: 20px; border-bottom: 1px solid rgba(255, 255, 255, 0.09); }
        .art { width: 88px; height: 88px; min-width: 88px; min-height: 88px; border-radius: 16px;
          box-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.35); }
        .lg[data-playing="false"] .art { opacity: 0.78; }
        .meta { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; gap: 3px; }
        .t { font-size: calc(1.15rem * var(--glassui-text-scale, 1.15)); font-weight: 700; line-height: 1.25; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ar { font-size: calc(0.9rem * var(--glassui-text-scale, 1.15)); font-weight: 500; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .al { font-size: calc(0.78rem * var(--glassui-text-scale, 1.15)); color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .vol-slot { position: absolute; left: 0; right: 0; bottom: -14px; height: 28px; display: flex; align-items: center; gap: 10px; z-index: 4; }
        .vol-slot[hidden] { display: none; }
        .mute { width: 26px; height: 26px; min-width: 26px; flex-shrink: 0; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(15, 12, 41, 0.86); color: var(--text-secondary); display: flex; align-items: center; justify-content: center;
          cursor: pointer; padding: 0; transition: transform 150ms var(--ease-tactile), background 150ms ease, color 150ms ease; }
        .vol { position: relative; flex: 1 1 auto; height: 40px; display: flex; align-items: center; cursor: ew-resize; touch-action: none; user-select: none; }
        .vol .track { height: 4px; background: rgba(255, 255, 255, 0.16); }
        .vol:hover .track, .vol.is-dragging .track { height: 6px; }
        .vol-val { flex-shrink: 0; min-width: 36px; text-align: right; font-family: var(--mono); font-size: calc(0.72rem * var(--glassui-text-scale, 1.15)); font-weight: 600;
          color: var(--text-secondary); font-variant-numeric: tabular-nums; padding: 2px 4px; border-radius: 6px; background: rgba(15, 12, 41, 0.6); }
        .transport { display: flex; align-items: center; justify-content: center; gap: 16px; padding-top: 4px; }
        .tbtn { width: 36px; height: 36px; min-width: 36px; flex-shrink: 0; border-radius: 999px; border: 1px solid transparent; background: transparent;
          color: var(--text-secondary); display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; position: relative;
          transition: transform 150ms var(--ease-tactile), background 150ms ease, color 150ms ease; }
        .tbtn[hidden] { display: none; }
        .tbtn.is-active { color: rgb(var(--media-rgb)); border-color: rgba(var(--media-rgb), 0.32);
          background: radial-gradient(circle at 50% 0%, rgba(var(--media-rgb), 0.32), rgba(var(--media-rgb), 0.06) 70%);
          box-shadow: inset 0 1px 0 rgba(var(--media-rgb), 0.5); filter: drop-shadow(0 0 5px rgba(var(--media-rgb), 0.35)); }
        .tbtn .one { position: absolute; top: 4px; right: 4px; font-size: 8px; font-weight: 800; line-height: 1; }
        .play { width: 52px; height: 52px; min-width: 52px; flex-shrink: 0; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.28);
          background: rgba(var(--media-rgb), 0.88); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
          box-shadow: 0 6px 18px -4px rgba(var(--media-rgb), 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.35);
          transition: transform 160ms var(--ease-tactile), box-shadow 160ms ease, background 180ms ease; }
        .play:active { transform: scale(0.94); }
        .tbtn:disabled, .play:disabled { opacity: 0.38; pointer-events: none; }
        .play.is-busy, .play.is-busy:disabled { opacity: 1; }
        .play.is-busy svg { animation: gspin 0.9s linear infinite; }
        @keyframes gspin { to { transform: rotate(360deg); } }
        .lg[data-playing="false"] .play { background: rgba(255, 255, 255, 0.14); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2); }
        .seek-foot { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 0 0 24px 24px; border-top: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(10, 8, 28, 0.28); overflow: hidden; display: flex; flex-direction: column; z-index: 4; }
        .seek-foot[hidden] { display: none; }
        .times { display: flex; align-items: center; justify-content: space-between; padding: 3px 18px 1px; font-family: var(--mono);
          font-size: calc(0.62rem * var(--glassui-text-scale, 1.15)); font-variant-numeric: tabular-nums; color: var(--text-muted); pointer-events: none; }
        .seek { position: relative; width: 100%; height: 16px; display: flex; align-items: flex-end; cursor: ew-resize; touch-action: none; user-select: none; }
        .seek-track { position: relative; width: 100%; height: 2px; background: rgba(255, 255, 255, 0.12); transition: height 150ms ease, background 150ms ease; }
        .seek:hover .seek-track, .seek.is-dragging .seek-track { height: 5px; background: rgba(255, 255, 255, 0.20); }
        .seek-fill { position: relative; height: 100%; width: 0; background: linear-gradient(90deg, rgba(var(--media-rgb), 0.95), #fff); transition: width 80ms linear; }
        .seek.is-dragging .seek-fill { transition: none !important; }
        .seek-thumb { position: absolute; right: 0; top: 50%; width: 10px; height: 10px; border-radius: 999px; background: #fff;
          box-shadow: 0 0 10px rgba(0, 0, 0, 0.55); transform: translate(50%, -50%) scale(0); transition: transform 140ms var(--ease-tactile); pointer-events: none; }
        .seek:hover .seek-thumb, .seek.is-dragging .seek-thumb { transform: translate(50%, -50%) scale(1); }
        @media (hover: hover) and (pointer: fine) {
          .src:hover { transform: scale(1.03); background: rgba(var(--media-rgb), 0.24); }
          .dd-item:hover { background: rgba(255, 255, 255, 0.09); color: #fff; }
          .mute:hover { background: rgba(255, 255, 255, 0.14); color: #fff; }
          .close:hover { transform: scale(1.08); background: rgba(255, 255, 255, 0.14); color: #fff; }
          .tbtn:hover { transform: scale(1.1); background: rgba(255, 255, 255, 0.08); color: #fff; }
          .play:hover { transform: scale(1.06); box-shadow: 0 10px 28px -4px rgba(var(--media-rgb), 0.55); }
        }
      `;
      this.shadowRoot.appendChild(style);
      const el = document.createElement('div');
      el.className = 'lg';
      el.innerHTML = `
        <div class="header">
          <div class="src-wrap">
            <button type="button" class="src" aria-haspopup="menu" aria-expanded="false">${SVG.source}<span class="src-label"></span><span class="chev">${SVG.chevDown}</span></button>
            <div class="dd" role="menu"></div>
          </div>
          <button type="button" class="close" aria-label="Close">${SVG.close}</button>
        </div>
        <div class="hero">
          <div class="art">${SVG.note(34)}</div>
          <div class="meta"><div class="t"></div><div class="ar"></div><div class="al"></div></div>
          <div class="vol-slot">
            <button type="button" class="mute" aria-label="Mute"></button>
            <div class="vol" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="track"><div class="fill"></div></div></div>
            <span class="vol-val"></span>
          </div>
        </div>
        <div class="transport">
          <button type="button" class="tbtn" data-a="shuffle" aria-label="Shuffle">${SVG.shuffle}</button>
          <button type="button" class="tbtn" data-a="prev" aria-label="Previous track">${SVG.prev(18)}</button>
          <button type="button" class="play" aria-label="Play or pause"></button>
          <button type="button" class="tbtn" data-a="next" aria-label="Next track">${SVG.next(18)}</button>
          <button type="button" class="tbtn" data-a="repeat" aria-label="Repeat">${SVG.repeat}<span class="one"></span></button>
        </div>
        <div class="seek-foot">
          <div class="times"><span class="el"></span><span class="du"></span></div>
          <div class="seek" role="slider" tabindex="0" aria-label="Seek position" aria-valuemin="0" aria-valuemax="100">
            <div class="seek-track"><div class="seek-fill"><span class="seek-thumb"></span></div></div>
          </div>
        </div>`;
      this.shadowRoot.appendChild(el);
      const q = (s) => el.querySelector(s);
      this._els = {
        el, src: q('.src'), srcLabel: q('.src-label'), dd: q('.dd'), close: q('.close'), art: q('.art'), t: q('.t'), ar: q('.ar'), al: q('.al'),
        volSlot: q('.vol-slot'), mute: q('.mute'), vol: q('.vol'), volFill: q('.vol .fill'), volVal: q('.vol-val'),
        shuffle: q('[data-a=shuffle]'), prev: q('[data-a=prev]'), play: q('.play'), next: q('[data-a=next]'), repeat: q('[data-a=repeat]'), one: q('.one'),
        seekFoot: q('.seek-foot'), seek: q('.seek'), seekFill: q('.seek-fill'), elapsed: q('.el'), dur: q('.du'),
      };
      const E = this._els;
      E.src.addEventListener('click', (e) => { e.stopPropagation(); this._setDropdown(!E.dd.classList.contains('is-open')); });
      this._docClick = (e) => { if (!e.composedPath().includes(this._els.src.parentElement)) this._setDropdown(false); };
      document.addEventListener('click', this._docClick, true);
      E.dd.addEventListener('click', (e) => {
        const item = e.target.closest('.dd-item');
        if (!item) return;
        e.stopPropagation();
        if (item.dataset.source !== undefined) this._svc('select_source', { source: item.dataset.source });
        if (item.dataset.option !== undefined) {
          const se = this._config.select_entity;
          this._hass.callService(domainOf(se) === 'select' ? 'select' : 'input_select', 'select_option', { entity_id: se, option: item.dataset.option });
          this._busyUntil = Date.now() + 1500;
        }
        if (item.dataset.output) {
          this._entity = item.dataset.output;
          if (this.onActiveChange) this.onActiveChange(this._entity);
        }
        this._setDropdown(false);
        this._update();
      });
      E.close.addEventListener('click', () => fire(this, 'glassui-close-popup'));
      // inline card: tapping the art / title runs the card's tap action (more-info by default)
      q('.hero').addEventListener('click', (e) => {
        if (!this.onHeroTap || e.composedPath().includes(E.volSlot)) return;
        this.onHeroTap(this._entity);
      });
      E.mute.addEventListener('click', () => {
        const st = this._hass.states[this._entity];
        if (!st) return;
        if (supports(st, MP.VOLUME_MUTE)) this._svc('volume_mute', { is_volume_muted: !st.attributes.is_volume_muted });
        else this._svc('volume_set', { volume_level: (st.attributes.volume_level || 0) > 0 ? 0 : 0.5 });
      });
      this._volSend = throttle((v) => this._svc('volume_set', { volume_level: v }), 200);
      bindHSlider(E.vol, {
        onMove: (p) => { this._localVol = { v: Math.round(p * 100), until: Date.now() + 2000 }; this._volSend(p); this._update(); },
        onEnd: () => this._volSend.flush(),
      });
      bindHSlider(E.seek, {
        onMove: (p) => { this._localSeek = { p, until: Date.now() + 3000 }; this._updateSeek(); },
        onEnd: (p) => {
          const st = this._hass.states[this._entity];
          const dur = st && Number(st.attributes.media_duration);
          if (dur) this._svc('media_seek', { seek_position: Math.round(p * dur) });
          this._localSeek = { p, until: Date.now() + 3000 };
        },
      });
      const go = (key, svc) => {
        const act = mediaAction(this._config[key]);
        if (!act) { this._svc(svc); return; }
        runAction(this, this._hass, { ...this._config, entity: this._entity }, act);
        if (key !== 'pause_action' && actionScripts(act).length) this._busyUntil = Date.now() + 1500;
      };
      E.prev.addEventListener('click', () => go('previous_action', 'media_previous_track'));
      E.next.addEventListener('click', () => go('next_action', 'media_next_track'));
      E.play.addEventListener('click', () => {
        fire(this, 'haptic', 'light');
        const c = this._config;
        if (this._shownPlaying) {
          // optimistic pause: show play at once; back to pause if the player is still playing when it settles
          this._pausing = { until: Date.now() + 8000, scripts: actionScripts(mediaAction(c.pause_action)), seen: false };
          go('pause_action', c.pause_action || !c.play_action ? 'media_play_pause' : 'media_pause');
        } else {
          this._pausing = null;
          go('play_action', c.pause_action || !c.play_action ? 'media_play_pause' : 'media_play');
        }
        this._update();
      });
      E.shuffle.addEventListener('click', () => {
        const st = this._hass.states[this._entity];
        this._svc('shuffle_set', { shuffle: !(st && st.attributes.shuffle) });
      });
      E.repeat.addEventListener('click', () => {
        const st = this._hass.states[this._entity];
        const cur = (st && st.attributes.repeat) || 'off';
        this._svc('repeat_set', { repeat: cur === 'off' ? 'all' : cur === 'all' ? 'one' : 'off' });
      });
    }

    _setDropdown(open) {
      const E = this._els;
      if (open && !E.dd.children.length) return;
      if (open) {
        // Fit the menu to the visible screen so long source lists scroll instead of running off-screen
        const r = E.src.getBoundingClientRect();
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const below = vh - r.bottom - 16;
        const above = r.top - 16;
        const up = below < 220 && above > below;
        E.dd.classList.toggle('up', up);
        E.dd.style.maxHeight = `${Math.max(140, Math.floor(up ? above : below))}px`;
      }
      E.dd.classList.toggle('is-open', open);
      E.el.classList.toggle('is-dd-open', open);
      // lift the whole card above its neighbours while the menu is open
      if (this.onDropdown) this.onDropdown(open);
      E.src.setAttribute('aria-expanded', String(open));
    }

    _renderDropdown(st) {
      const c = this._config;
      const hass = this._hass;
      const sel = c.select_entity && hass.states[c.select_entity];
      const noSrc = !!(c.select_entity || c.hide_outputs);
      const sources = (!noSrc && c.show_source !== false && supports(st, MP.SELECT_SOURCE) && st.attributes.source_list) || [];
      const outputs = noSrc ? [] : outputsOf(c);
      const key = JSON.stringify([sources, st && st.attributes.source, outputs, this._entity, sel && sel.state, sel && sel.attributes.options]);
      if (this._ddKey === key) return;
      this._ddKey = key;
      const dd = this._els.dd;
      dd.innerHTML = '';
      const addItem = (label, active, data) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `dd-item${active ? ' is-active' : ''}`;
        b.setAttribute('role', 'menuitem');
        Object.assign(b.dataset, data);
        const s = document.createElement('span');
        s.textContent = label;
        const ck = document.createElement('span');
        ck.className = 'dd-check';
        ck.innerHTML = SVG.check;
        b.append(s, ck);
        dd.appendChild(b);
      };
      const addLabel = (text) => { const d = document.createElement('div'); d.className = 'dd-label'; d.textContent = text; dd.appendChild(d); };
      if (sel) {
        addLabel(c.select_name || entityName(hass, sel, c.select_entity));
        (sel.attributes.options || []).forEach((o) => addItem(o, o === sel.state, { option: o }));
      }
      if (sources.length) {
        addLabel(tr(hass, c, 'source'));
        sources.forEach((s) => addItem(s, s === st.attributes.source, { source: s }));
      }
      if (outputs.length) {
        if (sources.length) { const d = document.createElement('div'); d.className = 'dd-div'; dd.appendChild(d); }
        addLabel(tr(hass, c, 'play_on'));
        const all = outputs.some((o) => o.entity === c.entity) ? outputs : [{ entity: c.entity }, ...outputs];
        all.forEach((o) => addItem(o.name || entityName(hass, hass.states[o.entity], o.entity), o.entity === this._entity, { output: o.entity }));
      }
    }

    _update() {
      if (!this._built || !this._hass) return;
      const c = this._config;
      const hass = this._hass;
      const st = hass.states[this._entity];
      const a = (st && st.attributes) || {};
      const E = this._els;
      const realPlaying = !!st && st.state === 'playing';
      // busy: a configured script / automation is running (e.g. switching speaker) -> spinner, other buttons off
      const busyIds = [...(c.busy_entities || []), ...['play_action', 'next_action', 'previous_action'].flatMap((k) => actionScripts(mediaAction(c[k])))];
      const busy = busyIds.some((id) => isRunning(hass.states[id])) || (this._busyUntil || 0) > Date.now();
      const pz = this._pausing;
      if (pz) {
        const running = pz.scripts.some((id) => isRunning(hass.states[id]));
        if (running) pz.seen = true;
        if (!realPlaying || Date.now() > pz.until || (pz.scripts.length ? pz.seen && !running : Date.now() > pz.until - 5000)) this._pausing = null;
      }
      const playing = realPlaying && !this._pausing;
      this._shownPlaying = playing;
      E.el.dataset.playing = String(playing);

      const pic = a.entity_picture_local || a.entity_picture;
      const url = pic ? resolveUrl(hass, pic) : '';
      const fallbackRgb = parseColor(c.color || 'rose');
      if (!E.el.style.getPropertyValue('--media-rgb')) E.el.style.setProperty('--media-rgb', fallbackRgb);
      if (this._artUrl !== url) {
        this._artUrl = url;
        if (url) E.el.style.setProperty('--media-art', `url("${url.replace(/"/g, '%22')}")`);
        else E.el.style.removeProperty('--media-art');
        E.art.classList.toggle('has-img', !!url);
        const p = c.color ? Promise.resolve(parseColor(c.color)) : extractArtColor(url);
        p.then((rgb) => { if (this._artUrl === url) E.el.style.setProperty('--media-rgb', rgb || fallbackRgb); });
      }

      const device = entityName(hass, st, this._entity);
      const selSt = c.select_entity && hass.states[c.select_entity];
      E.srcLabel.textContent = selSt ? selSt.state : [a.source || a.app_name, c.device_name || device].filter(Boolean).join(' · ');
      E.el.querySelector('.header').hidden = c.show_source === false && !c.select_entity;
      E.el.querySelector('.hero').classList.toggle('tap', !!this.onHeroTap);
      E.t.textContent = a.media_title || tr(hass, c, 'nothing_playing');
      E.ar.textContent = a.media_artist || a.media_series_title || '';
      E.al.textContent = a.media_album_name || '';
      this._renderDropdown(st);
      E.src.classList.toggle('no-menu', !E.dd.children.length);

      const showVol = supports(st, MP.VOLUME_SET) && c.show_volume !== false;
      E.volSlot.hidden = !showVol;
      E.el.querySelector('.hero').classList.toggle('no-vol', !showVol);
      let vol = Math.round((a.volume_level || 0) * 100);
      if (this._localVol && Date.now() < this._localVol.until) vol = this._localVol.v;
      const effVol = a.is_volume_muted ? 0 : vol;
      E.volFill.style.width = `${effVol}%`;
      E.volVal.textContent = `${effVol}%`;
      E.vol.setAttribute('aria-valuenow', String(effVol));
      E.mute.innerHTML = effVol === 0 ? SVG.mute : SVG.vol;

      const pk = busy ? 'b' : playing ? 'p' : 's';
      if (this._playKey !== pk) { this._playKey = pk; E.play.innerHTML = busy ? SVG.spinner : playing ? SVG.pause(20) : SVG.play(20); }
      E.play.classList.toggle('is-busy', busy);
      [E.play, E.prev, E.next, E.shuffle, E.repeat].forEach((b) => { b.disabled = busy; });
      E.prev.hidden = !supports(st, MP.PREV) && !c.previous_action;
      E.next.hidden = !supports(st, MP.NEXT) && !c.next_action;
      E.shuffle.hidden = !supports(st, MP.SHUFFLE);
      E.repeat.hidden = !supports(st, MP.REPEAT);
      E.shuffle.classList.toggle('is-active', !!a.shuffle);
      E.repeat.classList.toggle('is-active', !!a.repeat && a.repeat !== 'off');
      E.one.textContent = a.repeat === 'one' ? '1' : '';
      E.seekFoot.hidden = !a.media_duration;
      E.seek.style.pointerEvents = supports(st, MP.SEEK) ? '' : 'none';
      this._updateSeek();
    }

    _updateSeek() {
      const st = this._hass.states[this._entity];
      const dur = st && Number(st.attributes.media_duration);
      if (!dur || !this._els) return;
      let p = mediaPosition(st) / dur;
      if (this._localSeek && Date.now() < this._localSeek.until) p = this._localSeek.p;
      p = Math.max(0, Math.min(1, p));
      this._els.seekFill.style.width = `${p * 100}%`;
      this._els.elapsed.textContent = formatTime(p * dur);
      this._els.dur.textContent = formatTime(dur);
      this._els.seek.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    }
  }

  const langOf = (hass, c) => (String((c && c.language) || (hass && ((hass.locale && hass.locale.language) || hass.language)) || 'en').slice(0, 2) === 'es' ? 'es' : 'en');

  /* ======================================================================
   * Popups
   * ==================================================================== */

  const POPUP_CSS = `
    :host { position: fixed; inset: 0; z-index: var(--glassui-popup-z, 6); display: flex; align-items: center; justify-content: center;
      padding: 16px; pointer-events: none; }
    .backdrop { position: absolute; inset: 0; background: rgba(8, 6, 24, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      opacity: 0; transition: opacity 200ms ease; pointer-events: auto; }
    .panel { position: relative; width: 100%; max-width: var(--glassui-popup-width, 480px); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px);
      overflow: auto; opacity: 0; transform: scale(0.96); transform-origin: center;
      transition: opacity 200ms ease, transform 240ms var(--ease-tactile); pointer-events: auto; overscroll-behavior: contain; }
    :host(.open) .backdrop { opacity: 1; }
    :host(.open) .panel { opacity: 1; transform: scale(1); }
    .panel.glass { display: flex; flex-direction: column; overflow: hidden; padding: 16px 0 0; border-radius: 24px;
      background: radial-gradient(circle at 18% 10%, rgba(var(--popup-rgb, 139, 92, 246), 0.18), transparent 55%), rgba(18, 15, 46, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.14); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      box-shadow: var(--glass-inner-top), 0 24px 60px -20px rgba(0, 0, 0, 0.75); }
    .panel.bare { overflow: visible; }
    .head { display: flex; align-items: center; gap: 12px; padding: 0 16px 14px; flex: 0 0 auto; }
    /* Scroll area with the native scrollbar hidden and a slim glass thumb drawn on top */
    .scroll { position: relative; flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 16px;
      scrollbar-width: none; -ms-overflow-style: none; -webkit-overflow-scrolling: touch; }
    .scroll::-webkit-scrollbar { display: none; width: 0; height: 0; }
    .sb { position: absolute; right: 4px; top: 0; width: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.28);
      opacity: 0; transition: opacity 220ms ease, width 150ms ease, background 150ms ease; pointer-events: none; z-index: 5; }
    .sb.show { opacity: 1; pointer-events: auto; }
    .sb:hover, .sb.drag { width: 6px; background: rgba(255, 255, 255, 0.5); }
    .sb::before { content: ''; position: absolute; inset: -6px -8px; }
    .fade { position: absolute; left: 0; right: 0; height: 18px; pointer-events: none; z-index: 4; opacity: 0; transition: opacity 180ms ease; }
    .fade.top { background: linear-gradient(rgba(18, 15, 46, 0.85), transparent); }
    .fade.bot { bottom: 0; border-radius: 0 0 24px 24px; background: linear-gradient(transparent, rgba(18, 15, 46, 0.85)); }
    .fade.on { opacity: 1; }
    .head .title { flex: 1 1 auto; min-width: 0; font-size: calc(1.05rem * var(--glassui-text-scale, 1.15)); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .x { width: 32px; height: 32px; min-width: 32px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.14); background: rgba(255, 255, 255, 0.07);
      color: var(--text-secondary); display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
      transition: transform 150ms var(--ease-tactile), background 150ms ease, color 150ms ease; }
    .x:active { transform: scale(0.92); }
    @media (hover: hover) and (pointer: fine) { .x:hover { transform: scale(1.08); background: rgba(255, 255, 255, 0.14); color: #fff; } }
    .cards { display: flex; flex-direction: column; gap: 10px; }
    @media (max-width: 600px) {
      :host { padding: 12px; }
      :host(.sheet) { align-items: flex-end; padding: 8px; }
      .panel { max-height: 88vh; max-height: 88dvh; }
    }
  `;

  class GlassPopupEl extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._cards = [];
    }

    open(opts) {
      this._opts = opts;
      const style = document.createElement('style');
      style.textContent = TOKENS + POPUP_CSS;
      const backdrop = document.createElement('div');
      backdrop.className = 'backdrop';
      const panel = document.createElement('div');
      panel.className = `panel ${opts.bare ? 'bare' : 'glass'}`;
      // Centered on every screen size by default; "bottom" gives a phone-style sheet.
      this.classList.toggle('sheet', opts.position === 'bottom');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      if (opts.color) this.style.setProperty('--popup-rgb', parseColor(opts.color));
      this.shadowRoot.append(style, backdrop, panel);
      backdrop.addEventListener('click', () => this.close());
      this.addEventListener('glassui-close-popup', () => this.close());
      this._key = (e) => { if (e.key === 'Escape') this.close(); };
      window.addEventListener('keydown', this._key);

      if (opts.bare) {
        panel.appendChild(opts.content);
        panel.setAttribute('aria-label', 'Media player');
      } else {
        const head = document.createElement('div');
        head.className = 'head';
        if (opts.icon) {
          const ic = document.createElement('span');
          ic.className = 'g-icon';
          const rgb = parseColor(opts.color || 'violet');
          ic.style.setProperty('--icon-rgb', rgb);
          if (isLight(rgb)) ic.classList.add('dark-glyph');
          ic.appendChild(iconEl(opts.icon));
          head.appendChild(ic);
        }
        const title = document.createElement('div');
        title.className = 'title';
        title.textContent = opts.title || '';
        panel.setAttribute('aria-label', opts.title || 'Popup');
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'x';
        x.setAttribute('aria-label', tr(opts.hass, {}, 'close'));
        x.innerHTML = SVG.close;
        x.addEventListener('click', () => this.close());
        head.append(title, x);
        const scroll = document.createElement('div');
        scroll.className = 'scroll';
        const body = document.createElement('div');
        body.className = 'cards';
        scroll.appendChild(body);
        const sb = document.createElement('div');
        sb.className = 'sb';
        const fadeTop = document.createElement('div');
        fadeTop.className = 'fade top';
        const fadeBot = document.createElement('div');
        fadeBot.className = 'fade bot';
        panel.append(head, scroll, sb, fadeTop, fadeBot);
        this._bindScrollbar(panel, head, scroll, sb, fadeTop, fadeBot);
        if (opts.contentEl) body.appendChild(opts.contentEl);
        this._buildCards(body, opts.cards || []);
      }
      requestAnimationFrame(() => requestAnimationFrame(() => this.classList.add('open')));
      document.documentElement.style.overflow = 'hidden';
    }

    _bindScrollbar(panel, head, scroll, sb, fadeTop, fadeBot) {
      let hideT = null;
      const layout = (show) => {
        const { scrollHeight: sh, clientHeight: ch, scrollTop: st } = scroll;
        const top0 = head.offsetHeight + 16;
        fadeTop.style.top = `${top0}px`;
        const overflow = sh > ch + 2;
        fadeTop.classList.toggle('on', overflow && st > 2);
        fadeBot.classList.toggle('on', overflow && st + ch < sh - 2);
        if (!overflow) { sb.classList.remove('show'); return; }
        const track = ch - 12;
        const h = Math.max(28, (ch / sh) * track);
        sb.style.height = `${h}px`;
        sb.style.top = `${top0 + 6 + (st / (sh - ch)) * (track - h)}px`;
        if (show) {
          sb.classList.add('show');
          clearTimeout(hideT);
          hideT = setTimeout(() => { if (!sb.classList.contains('drag')) sb.classList.remove('show'); }, 1100);
        }
      };
      scroll.addEventListener('scroll', () => layout(true), { passive: true });
      panel.addEventListener('pointerenter', () => layout(true));
      this._ro = new ResizeObserver(() => layout(false));
      this._ro.observe(scroll);
      if (scroll.firstElementChild) this._ro.observe(scroll.firstElementChild);
      // Drag the thumb like a real scrollbar
      let startY = 0;
      let startTop = 0;
      sb.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sb.classList.add('drag');
        startY = e.clientY;
        startTop = scroll.scrollTop;
        try { sb.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      });
      sb.addEventListener('pointermove', (e) => {
        if (!sb.classList.contains('drag')) return;
        const ratio = (scroll.scrollHeight - scroll.clientHeight) / Math.max(1, scroll.clientHeight - 12 - sb.offsetHeight);
        scroll.scrollTop = startTop + (e.clientY - startY) * ratio;
      });
      const end = () => { sb.classList.remove('drag'); layout(true); };
      sb.addEventListener('pointerup', end);
      sb.addEventListener('pointercancel', end);
      requestAnimationFrame(() => layout(false));
    }

    async _buildCards(body, cards) {
      let helpers = null;
      try { helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null; } catch (_) { helpers = null; }
      cards.forEach((cfg) => {
        let el;
        try {
          if (helpers) el = helpers.createCardElement(cfg);
          else {
            const tag = String(cfg.type || '').startsWith('custom:') ? cfg.type.slice(7) : `hui-${cfg.type}-card`;
            el = document.createElement(tag);
            if (el.setConfig) el.setConfig(cfg);
          }
        } catch (err) {
          el = document.createElement('div');
          el.textContent = `Card error: ${err.message}`;
          el.style.cssText = 'color:#fca5a5;font-size:12px;';
        }
        el.hass = this._opts.hass;
        this._cards.push(el);
        body.appendChild(el);
      });
    }

    set hass(h) {
      if (!this._opts) return;
      this._opts.hass = h;
      this._cards.forEach((c) => { c.hass = h; });
      if (this._opts.content) this._opts.content.hass = h;
    }

    close() {
      if (this._closing) return;
      this._closing = true;
      window.removeEventListener('keydown', this._key);
      if (this._ro) this._ro.disconnect();
      this.classList.remove('open');
      document.documentElement.style.overflow = '';
      setTimeout(() => this.remove(), 240);
      if (this._opts && this._opts.onClose) this._opts.onClose();
    }
  }

  function popupHost() {
    const ha = document.querySelector('home-assistant');
    return (ha && ha.shadowRoot) || document.body;
  }

  function openPopup(opts) {
    const p = document.createElement('glassui-popup');
    popupHost().appendChild(p);
    p.open(opts);
    if (opts.owner) {
      // keep nested cards fed with fresh state
      const owner = opts.owner;
      const prevClose = opts.onClose;
      owner._openPopups = owner._openPopups || new Set();
      owner._openPopups.add(p);
      opts.onClose = () => { owner._openPopups.delete(p); if (prevClose) prevClose(); };
    }
    return p;
  }

  // Forward hass updates from cards to any popups they opened.
  const origHassSetter = Object.getOwnPropertyDescriptor(GlassBase.prototype, 'hass').set;
  Object.defineProperty(GlassBase.prototype, 'hass', {
    configurable: true,
    get() { return this._hass; },
    set(h) {
      origHassSetter.call(this, h);
      if (this._openPopups) this._openPopups.forEach((p) => { p.hass = h; });
    },
  });

  /* ---------- hash popup card ---------- */
  /* ======================================================================
   * Group — stack cards flush: no gap, corners only on the outside
   * ==================================================================== */

  class GlassGroupCard extends HTMLElement {
    static getStubConfig() { return { cards: [] }; }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._cards = [];
    }

    setConfig(config) {
      if (!config || !Array.isArray(config.cards)) throw new Error('glassui-group-card: "cards" must be a list');
      this._config = config;
      this._render();
    }

    async _render() {
      const token = (this._token = {});
      this.shadowRoot.innerHTML = '';
      const style = document.createElement('style');
      style.textContent = `${TOKENS}
        :host { display: block; }
        .grp { display: flex; flex-direction: column; border-radius: var(--radius-container); overflow: hidden;
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur)); }
        .grp > * { display: block; margin: 0 !important; }
      `;
      const wrap = document.createElement('div');
      wrap.className = 'grp';
      this.shadowRoot.append(style, wrap);
      let helpers = null;
      try { helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null; } catch (_) { helpers = null; }
      if (token !== this._token) return;
      this._cards = this._config.cards.map((cfg, i, all) => {
        let el;
        try {
          if (helpers) el = helpers.createCardElement(cfg);
          else {
            const tag = String(cfg.type || '').startsWith('custom:') ? cfg.type.slice(7) : `hui-${cfg.type}-card`;
            el = document.createElement(tag);
            if (el.setConfig) el.setConfig(cfg);
          }
        } catch (err) {
          el = document.createElement('div');
          el.textContent = `Card error: ${err.message}`;
        }
        const join = [i > 0 ? 'top' : '', i < all.length - 1 ? 'bottom' : ''].filter(Boolean).join(' ');
        if (join) el.setAttribute('data-join', join);
        if (this._hass) el.hass = this._hass;
        wrap.appendChild(el);
        return el;
      });
    }

    set hass(h) {
      this._hass = h;
      this._cards.forEach((c) => { c.hass = h; });
    }

    getCardSize() { return this._cards.reduce((n, c) => n + (c.getCardSize ? c.getCardSize() : 1), 0) || 1; }

    getGridOptions() { return { columns: 6, min_columns: 3 }; }
  }

  class GlassPopupCard extends GlassBase {
    static getStubConfig() {
      return { hash: '#lights', name: 'Lights', icon: 'mdi:lightbulb-group', color: 'amber', cards: [] };
    }

    _hashOf() {
      const h = String((this._config && this._config.hash) || '').trim();
      return h ? (h.startsWith('#') ? h : `#${h}`) : '';
    }

    connectedCallback() {
      this._onLoc = () => this._check();
      window.addEventListener('location-changed', this._onLoc);
      window.addEventListener('hashchange', this._onLoc);
      window.addEventListener('popstate', this._onLoc);
      window.addEventListener('glassui-hash', this._onLoc);
      setTimeout(this._onLoc, 0);
      // Inside the card editor the popup shows its cards; elsewhere a placeholder.
      // Which one depends on where the card is attached, so check again here.
      if (this._built && this._config && this._hass && this._mode() !== this._builtMode) this._ensure(true);
    }

    disconnectedCallback() {
      ['location-changed', 'hashchange', 'popstate', 'glassui-hash'].forEach((ev) => window.removeEventListener(ev, this._onLoc));
    }

    /* The card editor dialog that shows this card as its preview, if any */
    _findDialog() {
      let n = this;
      for (let i = 0; n && i < 60; i += 1) {
        if (n.localName === 'hui-dialog-edit-card') return n;
        n = n instanceof ShadowRoot ? n.host : (n.parentNode || (n.getRootNode && n.getRootNode() !== n ? n.getRootNode() : null));
      }
      return null;
    }

    // 'editor': preview inside the card editor. 'edit': dashboard in edit mode. 'view': normal dashboard.
    _mode() {
      if (!this._edit) return 'view';
      return this.isConnected && this._findDialog() ? 'editor' : 'edit';
    }

    set editMode(v) {
      const next = !!v;
      this.toggleAttribute('edit', next);
      if (next === this._edit) return;
      this._edit = next;
      if (this._built && this._config && this._hass) this._ensure(true);
    }

    _build() {
      this._builtMode = this._mode();
      this._section = null;
      if (this._builtMode === 'editor') { this._buildEditorPreview(); return; }
      // Dashboard: nothing visible. Edit mode: a placeholder with the content hidden.
      this._style(`
        :host { display: block; }
        :host(:not([edit])) { display: none; }
        .ph { display: flex; align-items: center; gap: 12px; padding: 10px 14px 10px 10px; border-radius: var(--radius-container);
          background: var(--glass-bg); border: 1px dashed rgba(255, 255, 255, 0.28);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur)); }
        .g-icon { flex-shrink: 0; }
        .tx { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .tx b { font-size: calc(0.95rem * var(--glassui-text-scale, 1.15)); font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tx span { font-size: calc(0.75rem * var(--glassui-text-scale, 1.15)); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      `);
      const c = this._config;
      const es = langOf(this._hass, c) === 'es';
      const ph = document.createElement('div');
      ph.className = 'ph';
      ph.appendChild(this._iconEl());
      const tx = document.createElement('div');
      tx.className = 'tx';
      const n = (c.cards || []).length;
      const b = document.createElement('b');
      b.textContent = c.name || 'Popup';
      const sp = document.createElement('span');
      const hint = es ? 'Contenido oculto en modo edición · edítalo con el lápiz' : 'Content hidden in edit mode · edit it with the pencil';
      sp.textContent = `${this._hashOf() || (es ? '(falta #hash)' : '(set a #hash)')} · ${n} ${es ? (n === 1 ? 'tarjeta' : 'tarjetas') : (n === 1 ? 'card' : 'cards')} · ${hint}`;
      tx.append(b, sp);
      ph.appendChild(tx);
      this.shadowRoot.appendChild(ph);
    }

    _iconEl() {
      const c = this._config;
      const rgb = parseColor(c.color || 'violet');
      const ic = document.createElement('span');
      ic.className = 'g-icon';
      ic.style.setProperty('--icon-rgb', rgb);
      if (isLight(rgb)) ic.classList.add('dark-glyph');
      ic.appendChild(iconEl(c.icon || 'mdi:application-outline'));
      return ic;
    }

    /* ---------- Card editor preview: the popup open, each card editable ----------
     * The popup's cards are drawn with Home Assistant's own section element, so
     * every card gets HA's pencil, its menu and drag to reorder, plus "Add card".
     * Changes go back into this popup's config in the open editor (nothing is
     * saved until the editor's Save). A card's pencil opens HA's card editor on
     * top, and its result comes back here. Same idea as Bubble Card's pop-up. */
    _buildEditorPreview() {
      this._style(`
        :host { display: block; }
        .panel { max-width: var(--glassui-popup-width, 480px); margin: 0 auto; padding: 16px; border-radius: 24px;
          background: rgba(20, 20, 28, 0.72); border: 1px solid var(--glass-border);
          backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur)); box-shadow: var(--glass-inner-top); }
        .head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
        .title { flex: 1 1 auto; min-width: 0; font-size: calc(1.05rem * var(--glassui-text-scale, 1.15)); font-weight: 600; color: var(--text-primary);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .hash { font-size: calc(0.75rem * var(--glassui-text-scale, 1.15)); color: var(--text-secondary); }
        .plain > * { display: block; margin-bottom: 8px; }
      `);
      const c = this._config;
      const dlg = this._findDialog();
      const panel = document.createElement('div');
      panel.className = 'panel';
      const head = document.createElement('div');
      head.className = 'head';
      const title = document.createElement('div');
      title.className = 'title';
      title.textContent = c.name || 'Popup';
      const hash = document.createElement('span');
      hash.className = 'hash';
      hash.textContent = this._hashOf();
      head.append(this._iconEl(), title, hash);
      panel.appendChild(head);
      this.shadowRoot.appendChild(panel);

      const cards = (c.cards || []).map((x) => x);
      const apply = (next) => this._applyCards(dlg, next);
      if (!customElements.get('hui-section')) {
        // Older or unusual frontends: show the cards without the edit controls
        const plain = document.createElement('div');
        plain.className = 'plain';
        panel.appendChild(plain);
        this._buildPlain(plain, cards);
        return;
      }
      const lovelace = this._fakeLovelace(cards, apply);
      const sec = document.createElement('hui-section');
      sec.hass = this._hass;
      sec.lovelace = lovelace;
      sec.path = ['views', 0, 'sections', 0];
      sec.index = 0;
      sec.viewIndex = 0;
      sec.config = lovelace.config.views[0].sections[0];
      this._section = sec;

      const indexOf = (path) => {
        const nums = Array.isArray(path) ? path.filter((x) => typeof x === 'number') : [];
        return nums.length ? nums[nums.length - 1] : -1;
      };
      const stop = (e) => { e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); };
      panel.addEventListener('ll-edit-card', (e) => {
        stop(e);
        const i = indexOf(e.detail && e.detail.path);
        if (!cards[i]) return;
        this._openCardDialog(dlg, cards, {
          cardConfig: cards[i],
          index: i,
          onSave: (card) => { const next = cards.slice(); next[i] = card; apply(next); },
        });
      }, true);
      panel.addEventListener('ll-create-card', (e) => { stop(e); this._addCard(dlg, cards, apply); }, true);
      panel.addEventListener('ll-delete-card', (e) => {
        stop(e);
        const i = indexOf(e.detail && e.detail.path);
        if (i < 0 || i >= cards.length) return;
        apply(cards.filter((_, j) => j !== i));
      }, true);
      panel.addEventListener('ll-duplicate-card', (e) => {
        stop(e);
        const i = indexOf(e.detail && e.detail.path);
        if (!cards[i]) return;
        const next = cards.slice();
        next.splice(i + 1, 0, JSON.parse(JSON.stringify(cards[i])));
        apply(next);
      }, true);
      ['ll-copy-card', 'll-cut-card', 'll-paste-card'].forEach((ev) => panel.addEventListener(ev, stop, true));
      panel.appendChild(sec);
    }

    async _buildPlain(host, cards) {
      let helpers = null;
      try { helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null; } catch (_) { helpers = null; }
      cards.forEach((cfg) => {
        let el;
        try {
          if (helpers) el = helpers.createCardElement(cfg);
          else {
            const tag = String(cfg.type || '').startsWith('custom:') ? cfg.type.slice(7) : `hui-${cfg.type}-card`;
            el = document.createElement(tag);
            if (el.setConfig) el.setConfig(cfg);
          }
        } catch (err) {
          el = document.createElement('div');
          el.textContent = `Card error: ${err.message}`;
        }
        el.hass = this._hass;
        host.appendChild(el);
      });
    }

    /* A one-view, one-section dashboard config holding the popup's cards. Cards
     * without their own size are shown full width, as in the popup; that size is
     * only for the preview and is removed again before anything is kept. */
    _fakeLovelace(cards, apply) {
      const shown = cards.map((x) => (x && !x.grid_options ? { ...x, grid_options: { columns: 'full', glassui_preview: true } } : x));
      const config = { views: [{ type: 'sections', sections: [{ type: 'grid', cards: shown }] }] };
      const hass = this._hass || {};
      return {
        config,
        rawConfig: config,
        editMode: true,
        mode: 'storage',
        urlPath: null,
        locale: hass.locale,
        enableFullEditMode: () => {},
        setEditMode: () => {},
        deleteConfig: async () => {},
        showToast: () => {},
        saveConfig: async (cfg) => {
          const s = cfg && cfg.views && cfg.views[0] && cfg.views[0].sections && cfg.views[0].sections[0];
          if (s) apply(GlassPopupCard._unpreview(s.cards || []));
        },
      };
    }

    static _unpreview(cards) {
      return cards.map((x) => {
        if (x && x.grid_options && x.grid_options.glassui_preview) {
          const { grid_options, ...rest } = x;
          return rest;
        }
        return x;
      });
    }

    /* New cards list -> the open card editor (marks it changed, enables Save) */
    _applyCards(dlg, cards) {
      const cur = (dlg && dlg._cardConfig) || this._config;
      const next = { ...cur, cards };
      if (dlg && typeof dlg._handleConfigChanged === 'function') {
        dlg._handleConfigChanged({ detail: { config: next, guiModeAvailable: true }, stopPropagation() {} });
      } else {
        this._config = next;
        fire(this, 'config-changed', { config: next });
      }
    }

    /* HA's card editor, opened as a second dialog on top of the popup's editor */
    _openCardDialog(dlg, cards, { cardConfig, index, isNew, onSave }) {
      if (!customElements.get('hui-dialog-edit-card')) return false;
      const d = document.createElement('hui-dialog-edit-card');
      d.hass = this._hass;
      d.addEventListener('dialog-closed', (e) => {
        // Keep HA's dialog manager out of it: this extra dialog is ours to remove
        e.stopPropagation();
        setTimeout(() => d.remove(), 400);
      });
      ((dlg && dlg.parentNode) || popupHost()).appendChild(d);
      const fake = this._fakeLovelace(cards, () => {});
      const at = index === undefined ? cards.length : index;
      d.showDialog({
        lovelaceConfig: fake.config,
        cardConfig,
        isNew: !!isNew,
        saveCardConfig: async (card) => { onSave(card); },
        // Older frontends: whole config + path
        path: [0, 0, at],
        saveConfig: async (cfg) => {
          const s = cfg && cfg.views && cfg.views[0] && cfg.views[0].sections && cfg.views[0].sections[0];
          const card = s && s.cards && s.cards[at];
          if (card) onSave(GlassPopupCard._unpreview([card])[0]);
        },
      });
      return true;
    }

    /* "Add card": HA's card picker, then its editor, both on top of the popup's editor */
    _addCard(dlg, cards, apply) {
      const add = (card) => apply([...cards, card]);
      if (!customElements.get('hui-dialog-create-card')) {
        this._openCardDialog(dlg, cards, { cardConfig: { type: 'custom:glassui-tile-card' }, isNew: true, onSave: add });
        return;
      }
      const d = document.createElement('hui-dialog-create-card');
      d.hass = this._hass;
      d.addEventListener('show-dialog', (e) => {
        const det = e.detail || {};
        if (det.dialogTag !== 'hui-dialog-edit-card') return;
        e.stopPropagation();
        const p = det.dialogParams || {};
        this._openCardDialog(dlg, cards, {
          cardConfig: p.cardConfig,
          isNew: true,
          onSave: (card) => { if (p.saveCardConfig) p.saveCardConfig(card); else add(card); },
        });
      });
      d.addEventListener('dialog-closed', (e) => { e.stopPropagation(); setTimeout(() => d.remove(), 400); });
      ((dlg && dlg.parentNode) || popupHost()).appendChild(d);
      const fake = this._fakeLovelace(cards, apply);
      d.showDialog({ lovelaceConfig: fake.config, saveConfig: fake.saveConfig, path: ['views', 0, 'sections', 0, 'cards'] });
    }

    /* The popup card has no entities of its own, so the default change check would skip
       every update. Refresh on each hass update so an open popup keeps its cards live. */
    _changed() { return true; }

    _update() {
      if (this._popup) this._popup.hass = this._hass;
      if (this._section) this._section.hass = this._hass;
    }

    _check() {
      if (!this._config) return;
      const hash = this._hashOf();
      const match = !!hash && window.location.hash === hash;
      if (match && !this._popup && this._hass) {
        const c = this._config;
        this._popup = openPopup({
          title: c.name, icon: c.icon, color: c.color, cards: c.cards || [], position: c.position, hass: this._hass,
          onClose: () => {
            this._popup = null;
            if (window.location.hash === hash) {
              window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
              fire(window, 'location-changed', { replace: true });
            }
          },
        });
      } else if (!match && this._popup) {
        this._popup.close();
      }
    }

    getCardSize() { return 0; }

    getGridOptions() { return { columns: 12, rows: 'auto' }; }
  }

  /* ======================================================================
   * Base cards (v0.7): Tile, Pill, Popup — the three types the UI editor offers.
   * Every older card still works and is kept as an alias / preset.
   * ==================================================================== */

  /* ---------- shared editor pieces (Home Assistant form selectors) ---------- */
  const BUTTON_FIELDS = {
    icon: { label: 'Icon', selector: { icon: {} } },
    name: { label: 'Name', selector: { text: {} } },
    entity: { label: 'Entity (optional)', selector: { entity: {} } },
    tap_action: { label: 'Tap action', selector: { ui_action: {} } },
    shape: { label: 'Shape (blank = the zone shape)', selector: { select: { mode: 'dropdown', options: [{ value: 'square', label: 'Square' }, { value: 'round', label: 'Round' }] } } },
    size: { label: 'Size (blank = the zone size, round only)', selector: { select: { mode: 'dropdown', options: [{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large' }, { value: 'xl', label: 'Extra large' }] } } },
  };
  const BUTTONS_SELECTOR = { object: { multiple: true, label_field: 'name', description_field: 'icon', fields: BUTTON_FIELDS } };
  const STATES_SELECTOR = {
    object: {
      multiple: true, label_field: 'when',
      fields: {
        when: { label: 'When the status is (one or more, comma separated)', required: true, selector: { text: {} } },
        buttons: { label: 'Buttons for this status', selector: BUTTONS_SELECTOR },
      },
    },
  };

  /** First usable colour from "amber", "#f43f5e", "r,g,b" or "amber, #f43f5e". */
  function baseColor(c) {
    if (!c.color) return entityColor(c);
    const raw = String(c.color);
    const whole = parseColor(raw, '');
    if (whole) return whole;
    return parseColor(raw.split(',')[0], '') || entityColor({ entity: c.entity });
  }

  /** Normalises `states:` (list of {when, buttons} or a map state -> buttons) and picks the set for the current state. */
  function buttonsForState(c, state) {
    let list = c.states;
    if (list && !Array.isArray(list) && typeof list === 'object') {
      list = Object.entries(list).map(([when, v]) => ({ when, buttons: Array.isArray(v) ? v : (v && v.buttons) || [] }));
    }
    if (Array.isArray(list) && state !== undefined) {
      const hit = list.find((s) => String(s.when || '').split(',').map((x) => x.trim()).filter(Boolean)
        .some((w) => w === state || w === '*'));
      if (hit) return hit.buttons || [];
    }
    return c.buttons || [];
  }

  function formatReadout(raw) {
    const n = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(n)) return raw === undefined || raw === null ? '' : String(raw);
    return String(Math.round(n * 10) / 10);
  }

  /* Button shape / size fields, shared by the Tile editor and every entity card editor. */
  const SIZE_OPTIONS = [{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium (default)' }, { value: 'l', label: 'Large' }, { value: 'xl', label: 'Extra large' }];
  const SHAPE_OPTIONS = [{ value: 'square', label: 'Square (default)' }, { value: 'round', label: 'Round circles' }];
  const TILE_SHAPE_SCHEMA = [
    { type: 'grid', name: '', schema: [
      { name: 'shape', selector: { select: { mode: 'dropdown', options: SHAPE_OPTIONS } } },
      { name: 'button_size', selector: { select: { mode: 'dropdown', options: SIZE_OPTIONS } } },
    ] },
    { type: 'grid', name: '', schema: [
      { name: 'footer_shape', selector: { select: { mode: 'dropdown', options: SHAPE_OPTIONS } } },
      { name: 'footer_button_size', selector: { select: { mode: 'dropdown', options: SIZE_OPTIONS } } },
    ] },
  ];
  const TILE_ACTIONS_SCHEMA = { type: 'expandable', name: '', title: 'Tap and hold', icon: 'mdi:gesture-tap', schema: [
    { name: 'tap_action', selector: { ui_action: {} } },
    { name: 'hold_action', selector: { ui_action: {} } },
  ] };

  const TILE_CSS = `
    .card-t { position: relative; display: flex; flex-direction: column; width: 100%; border-radius: var(--radius-container); overflow: hidden;
      background: var(--glass-bg); border: 1px solid var(--glass-border);
      backdrop-filter: blur(var(--glass-blur)); -webkit-backdrop-filter: blur(var(--glass-blur));
      box-shadow: var(--glass-inner-top); transform-origin: center;
      transition: transform 180ms var(--ease-tactile), border-color 180ms ease, box-shadow 180ms ease, background 240ms ease; }
    .card-t[data-on="true"] { background: radial-gradient(120% 90% at 6% 0%, rgba(var(--icon-rgb), 0.14), transparent 60%), var(--glass-bg); }
    .row { display: flex; align-items: stretch; min-height: 58px; }
    .main { position: relative; flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 10px 14px;
      border: 0; background: transparent; text-align: left; cursor: pointer; transition: background 160ms ease; }
    .main:active { background: rgba(255, 255, 255, 0.10); }
    .main:focus-visible, .act:focus-visible, .seg:focus-visible { outline-offset: -2px; }
    .readout { flex-shrink: 0; display: flex; align-items: baseline; gap: 2px; padding-left: 6px; white-space: nowrap; }
    .readout .val { font-size: calc(var(--ro-size, 1.45rem) * var(--glassui-text-scale, 1.15)); font-weight: 600; line-height: 1; letter-spacing: -0.01em; color: #fff; font-variant-numeric: tabular-nums; }
    .readout .unit { font-size: calc(0.75rem * var(--glassui-text-scale, 1.15)); font-weight: 600; color: var(--text-secondary); }
    .readout[hidden], .chev[hidden], .foot[hidden] { display: none; }
    .chev { flex-shrink: 0; display: flex; align-items: center; color: rgba(255, 255, 255, 0.45); transition: transform 180ms var(--ease-tactile), color 180ms ease; }
    .act { position: relative; flex: 0 0 var(--split-action-w); width: var(--split-action-w); border: 0; padding: 0;
      background: rgba(255, 255, 255, 0.03); display: flex; align-items: center; justify-content: center; cursor: pointer;
      color: var(--text-primary); --mdc-icon-size: 20px; transition: background 160ms ease, color 160ms ease; }
    .act::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 1px; background: rgba(255, 255, 255, 0.14); pointer-events: none; }
    .card-t .act { min-width: var(--split-action-w); max-width: var(--split-action-w); }
    .card-t[data-many] .main { gap: 10px; padding-right: 10px; }
    /* selected = soft light from the top edge in the icon colour, not a solid block */
    .act.is-on:not([data-round]), .seg.is-on:not([data-round]) { color: #fff; background: radial-gradient(75% 115% at 50% 0%, rgba(var(--icon-rgb), var(--glow, 0.40)), rgba(var(--icon-rgb), 0.09) 62%, transparent 100%); }
    .act.is-on:not([data-round])::after, .seg.is-on:not([data-round])::after { content: ''; position: absolute; top: 0; left: 24%; right: 24%; height: 2px; border-radius: 0 0 2px 2px; pointer-events: none;
      background: rgb(var(--icon-rgb)); box-shadow: 0 0 10px 1px rgba(var(--icon-rgb), 0.65); opacity: 0.85; }
    .act.is-on, .seg.is-on { color: rgb(var(--icon-rgb)); }
    .act.is-on ha-icon, .seg.is-on ha-icon { color: rgb(var(--icon-rgb)); filter: drop-shadow(0 0 6px rgba(var(--icon-rgb), 0.55)); }
    .act:active { background: rgba(255, 255, 255, 0.20); }
    .foot { display: flex; align-items: stretch; border-top: 1px solid rgba(255, 255, 255, 0.10); }
    .seg { position: relative; flex: 1 1 0; min-width: 0; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px;
      padding: 0 8px; border: 0; background: transparent; color: var(--text-secondary); font-size: calc(0.76rem * var(--glassui-text-scale, 1.15)); font-weight: 600; cursor: pointer;
      --mdc-icon-size: 18px; transition: background 150ms ease, color 150ms ease; }
    .seg + .seg::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 1px; background: rgba(255, 255, 255, 0.10); }
    .seg .sl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .seg:active { background: rgba(255, 255, 255, 0.12); }
    /* readout.size: s | m (default) | l | xl */
    .card-t[data-ro-size="s"] { --ro-size: 1.1rem; }
    .card-t[data-ro-size="l"] { --ro-size: 1.8rem; }
    .card-t[data-ro-size="xl"] { --ro-size: 2rem; }
    /* readout among the buttons (readout.position: buttons) */
    .row > .readout, .foot > .readout { align-self: center; justify-content: center; min-width: 58px; padding: 0 8px; }
    .foot > .readout { min-height: 44px; align-items: center; }
    .card-t[data-shape="round"] .row > .readout { padding: 0 2px; margin-right: 8px; min-width: 48px; }
    .card-t[data-shape="round"] .foot > .readout { min-width: 64px; }
    .foot > .readout + .seg::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 1px; background: rgba(255, 255, 255, 0.10); }
    .card-t[data-shape="round"] .foot > .readout + .seg::before { display: none; }
    /* shape: round — var(--btn-d, 40px) glass circles instead of square zones / strip segments; the active one takes the entity tint */
    .card-t[data-shape="round"] .row { padding-right: 6px; }
    .act[data-round], .seg[data-round] { flex: 0 0 var(--btn-d, 40px); width: var(--btn-d, 40px); height: var(--btn-d, 40px); min-width: var(--btn-d, 40px); max-width: var(--btn-d, 40px);
      min-height: var(--btn-d, 40px); align-self: center; padding: 0; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06); color: #fff; --mdc-icon-size: 20px;
      transition: transform 150ms var(--ease-tactile), background 150ms ease, border-color 150ms ease, color 150ms ease; }
    .act[data-round] { margin-right: 8px; }
    .act[data-round]::before, .seg[data-round] + .seg::before { display: none; }
    .seg[data-round] .sl { display: none; }
    .card-t[data-foot-round] .foot { justify-content: center; gap: 12px; padding: 2px 14px 12px; border-top: 0; }
    .act[data-round].is-on, .seg[data-round].is-on { color: #fff; border-color: rgba(var(--icon-rgb), 0.45);
      background: radial-gradient(circle at 50% 0%, rgba(var(--icon-rgb), var(--glow, 0.42)), rgba(var(--icon-rgb), 0.10) 68%), rgba(255, 255, 255, 0.04);
      box-shadow: inset 0 1px 0 rgba(var(--icon-rgb), 0.55), 0 6px 16px -8px rgba(var(--icon-rgb), 0.7); }
    .act[data-round]:active, .seg[data-round]:active { transform: scale(0.92); background: rgba(255, 255, 255, 0.16); }
    @media (hover: hover) and (pointer: fine) {
      .card-t:hover { transform: scale(1.015); border-color: var(--glass-border-hover); box-shadow: var(--glass-inner-top), 0 10px 24px -10px rgba(0, 0, 0, 0.55); }
      .main:hover { background: rgba(255, 255, 255, 0.06); }
      .main:hover .chev { transform: translateX(3px); color: rgba(255, 255, 255, 0.9); }
      .act:hover:not(.is-on), .seg:hover:not(.is-on) { background: rgba(255, 255, 255, 0.10); color: #fff; }
      .act.is-on:not([data-round]):hover, .seg.is-on:not([data-round]):hover { --glow: 0.50; }
      .act[data-round]:hover, .seg[data-round]:hover { background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.24); }
      .act[data-round].is-on:hover, .seg[data-round].is-on:hover { --glow: 0.52; border-color: rgba(var(--icon-rgb), 0.60); }
    }
  `;

  /* ---------- Tile ---------- */
  class GlassTileCard extends GlassBase {
    static getStubConfig(hass) {
      const ids = Object.keys((hass && hass.states) || {});
      const e = ids.find((id) => /^(light|switch|fan|climate|vacuum|media_player)\./.test(id)) || ids[0] || 'light.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', selector: { entity: {} } },
          { name: 'name', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'icon', selector: { icon: {} } },
            { name: 'color', selector: { text: {} } },
          ] },
          { name: 'secondary', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'layout', selector: { select: { mode: 'dropdown', options: [{ value: 'right', label: 'Buttons on the right' }, { value: 'footer', label: 'Buttons in a bottom strip' }] } } },
            { name: 'show_chevron', selector: { boolean: {} } },
          ] },
          ...TILE_SHAPE_SCHEMA,
          { type: 'expandable', name: 'readout', title: 'Readout (value in the middle)', icon: 'mdi:numeric', schema: [
            { name: 'entity', selector: { entity: {} } },
            { type: 'grid', name: '', schema: [
              { name: 'attribute', selector: { text: {} } },
              { name: 'unit', selector: { text: {} } },
            ] },
            { type: 'grid', name: '', schema: [
              { name: 'position', selector: { select: { mode: 'dropdown', options: [{ value: 'inline', label: 'Next to the name (default)' }, { value: 'buttons', label: 'Among the buttons' }] } } },
              { name: 'index', selector: { number: { min: 0, max: 8, mode: 'box' } } },
            ] },
            { name: 'size', selector: { select: { mode: 'dropdown', options: [{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium (default)' }, { value: 'l', label: 'Large' }, { value: 'xl', label: 'Extra large' }] } } },
          ] },
          { name: 'buttons', selector: BUTTONS_SELECTOR },
          { name: 'footer_buttons', selector: BUTTONS_SELECTOR },
          { name: 'states', selector: STATES_SELECTOR },
          { type: 'expandable', name: '', title: 'Tap and hold', icon: 'mdi:gesture-tap', schema: [
            { name: 'tap_action', selector: { ui_action: {} } },
            { name: 'hold_action', selector: { ui_action: {} } },
          ] },
        ],
        computeLabel: (s) => ({
          entity: 'Entity', name: 'Name', icon: 'Icon', color: 'Color (name, #hex or r,g,b)', secondary: 'Subtitle (optional, replaces the state)',
          layout: 'Buttons position', shape: 'Buttons shape (right)', button_size: 'Button size (right, round)', footer_shape: 'Buttons shape (bottom strip)', footer_button_size: 'Button size (bottom strip, round)', show_chevron: 'Show chevron', attribute: 'Attribute (optional, e.g. current_temperature)', unit: 'Unit (optional)', position: 'Readout position', index: 'Buttons before the readout (empty = centred)', size: 'Value size',
          buttons: 'Buttons on the right', footer_buttons: 'Buttons in a bottom strip (shown with the right ones)', states: 'Buttons by status (replace the buttons above while the entity is in that status)',
          tap_action: 'Tap action', hold_action: 'Hold action',
        }[s.name]),
        computeHelper: (s) => ({
          readout: 'Shows a big value and a small unit, e.g. 21.5 °C.',
          states: 'Example: when "cleaning" show Pause + Dock; when "docked" show Start.',
        }[s.name]),
      };
    }

    _watched() {
      const c = this._config || {};
      const ids = [c.entity, c.readout && c.readout.entity];
      const all = [...(c.buttons || [])];
      const st = c.states;
      if (Array.isArray(st)) st.forEach((s) => all.push(...(s.buttons || [])));
      else if (st && typeof st === 'object') Object.values(st).forEach((v) => all.push(...(Array.isArray(v) ? v : (v && v.buttons) || [])));
      all.forEach((b) => ids.push(b && b.entity));
      return ids.filter(Boolean);
    }

    _build() {
      this._style(TILE_CSS);
      const wrap = document.createElement('div');
      wrap.className = 'card-t';
      wrap.innerHTML = `<div class="row"><button type="button" class="main"><span class="g-icon"></span><span class="txt"><span class="name"></span><span class="sub"></span></span><span class="readout" hidden><span class="val"></span><span class="unit"></span></span><span class="chev" hidden>${SVG.chevron}</span></button></div><div class="foot" hidden></div>`;
      this.shadowRoot.appendChild(wrap);
      this._els = {
        wrap, row: wrap.querySelector('.row'), main: wrap.querySelector('.main'), icon: wrap.querySelector('.g-icon'),
        name: wrap.querySelector('.name'), sub: wrap.querySelector('.sub'), readout: wrap.querySelector('.readout'),
        val: wrap.querySelector('.val'), unit: wrap.querySelector('.unit'), chev: wrap.querySelector('.chev'), foot: wrap.querySelector('.foot'),
      };
      this._btnKey = null;
      this._btns = [];
      bindPress(this._els.main, {
        onTap: () => runAction(this, this._hass, this._config, this._action('tap')),
        onHold: () => runAction(this, this._hass, this._config, this._action('hold')),
      });
    }

    /* Two sections: `buttons` sit on the right, `footer_buttons` in a bottom strip, both can show at once.
       Legacy: layout: footer with no footer_buttons moves `buttons` to the bottom strip. */
    _renderButtons(list) {
      const c = this._config;
      const r = c.readout;
      const inBtns = !!(r && r.position === 'buttons');
      const hasFB = Array.isArray(c.footer_buttons) && c.footer_buttons.length > 0;
      const legacyFooter = c.layout === 'footer' && !hasFB;
      const right = legacyFooter ? [] : (list || []);
      const bottom = hasFB ? c.footer_buttons : (legacyFooter ? list || [] : []);
      const key = JSON.stringify([c.shape, c.button_size, c.footer_shape, c.footer_button_size, inBtns, inBtns && r.index, right, bottom]);
      if (key === this._btnKey) return;
      this._btnKey = key;
      this._els.wrap.toggleAttribute('data-shape', false);
      if (c.shape === 'round') this._els.wrap.dataset.shape = 'round';
      this._els.wrap.toggleAttribute('data-foot-round', (c.footer_shape || c.shape) === 'round' && bottom.length > 0);
      this._btns.forEach(([el]) => el.remove());
      const DIAM = { s: '34px', m: '40px', l: '48px', xl: '52px' };
      const make = (bc, inBottom) => {
        const b = bc || {};
        // shape and size: per button first, then per zone (footer_* for the bottom strip, plain shape/button_size for the right row)
        const shape = ['round', 'square'].includes(b.shape) ? b.shape : (inBottom ? (c.footer_shape || c.shape) : c.shape);
        const isRound = shape === 'round';
        const size = ['s', 'm', 'l', 'xl'].includes(b.size) ? b.size : (inBottom ? (c.footer_button_size || c.button_size) : c.button_size);
        // round buttons are icon-only circles (the name stays as tooltip / aria-label)
        const el = inBottom ? makeSeg(isRound ? (b.icon || 'mdi:gesture-tap') : (b.icon || ''), b.name || '', !isRound && !!b.name && b.show_name !== false)
          : makeActZone(b.icon || 'mdi:gesture-tap', b.name || 'Action');
        el.toggleAttribute('data-round', isRound);
        if (isRound) el.style.setProperty('--btn-d', DIAM[['s', 'l', 'xl'].includes(size) ? size : 'm']);
        if (!inBottom && b.name) el.title = b.name;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          // built-in buttons of the entity cards (climate − / +, modes, vacuum start/pause...) carry their own handler
          if (typeof b._run === 'function') { fire(this, 'haptic', 'light'); b._run(); return; }
          const ent = b.entity || c.entity;
          const act = b.tap_action || (b.entity ? defaultToggleAction(b.entity) : { action: 'none' });
          runAction(this, this._hass, { ...c, entity: ent }, act.action === 'toggle' && !act.entity ? { ...act, entity: ent } : act);
        });
        return [el, b];
      };
      this._btns = [];
      right.forEach((bc) => { const [el, b] = make(bc, false); this._els.row.appendChild(el); this._btns.push([el, b, false]); });
      bottom.forEach((bc) => { const [el, b] = make(bc, true); this._els.foot.appendChild(el); this._btns.push([el, b, true]); });
      // readout.position: buttons -> the value sits among the buttons of the right row (or of the bottom strip when there is no right row)
      const ro = this._els.readout;
      const rowHas = right.length > 0;
      if (inBtns) {
        const box = rowHas ? this._els.row : this._els.foot;
        const sec = this._btns.filter(([, , inBottom]) => inBottom === !rowHas);
        const n = sec.length;
        let at = Number.isInteger(Number(r.index)) && r.index !== '' && r.index !== undefined ? Number(r.index) : Math.floor(n / 2);
        at = Math.max(0, Math.min(n, at));
        box.insertBefore(ro, n && at < n ? sec[at][0] : null);
      } else if (ro.parentNode !== this._els.main) this._els.main.insertBefore(ro, this._els.chev);
      this._els.wrap.toggleAttribute('data-ro-btns', inBtns);
      const roSize = ['s', 'l', 'xl'].includes(r && r.size) ? r.size : '';
      if (roSize) this._els.wrap.dataset.roSize = roSize; else this._els.wrap.removeAttribute('data-ro-size');
      this._els.foot.hidden = !(bottom.length || (inBtns && !rowHas));
      this._els.wrap.toggleAttribute('data-many', right.length + (inBtns && rowHas ? 1 : 0) > 2);
      this._els.wrap.toggleAttribute('data-bottom', bottom.length > 0);
    }

    _update() {
      const c = this._config;
      const hass = this._hass;
      const st = c.entity ? hass.states[c.entity] : null;
      const rgb = baseColor(c);
      const on = isOn(st);
      this._els.wrap.style.setProperty('--icon-rgb', rgb);
      this._els.wrap.dataset.on = String(!!st && on);
      this._els.name.textContent = c.name || entityName(hass, st, c.entity || '');
      let sub = this._tpl('secondary', c.secondary);
      if (sub === undefined || sub === null || sub === '') sub = st ? stateLabel(hass, st) : (c.entity ? tr(hass, c, 'unavailable') : '');
      this._els.sub.textContent = sub;
      this._els.sub.style.display = sub ? '' : 'none';
      this._applyIcon(this._els.icon, st, rgb, { dimOff: c.dim_when_off !== false });

      // Middle readout: big value + small unit
      const r = c.readout;
      if (r && (r.entity || r.attribute)) {
        const rs = hass.states[r.entity || c.entity];
        let value = '';
        let unit = r.unit;
        if (rs) {
          value = r.attribute ? rs.attributes[r.attribute] : rs.state;
          if (unit === undefined) unit = r.attribute ? '' : (rs.attributes.unit_of_measurement || '');
        }
        this._els.val.textContent = rs && !['unavailable', 'unknown'].includes(rs.state) ? formatReadout(value) : '—';
        this._els.unit.textContent = unit || '';
        this._els.readout.hidden = false;
      } else this._els.readout.hidden = true;

      const tap = c.tap_action;
      const chevron = c.show_chevron !== undefined ? !!c.show_chevron : !!(tap && tap.action === 'navigate');
      this._els.chev.hidden = !chevron;

      this._renderButtons(buttonsForState(c, st ? st.state : undefined));
      this._btns.forEach(([el, b]) => {
        if (typeof b._active === 'function') { el.classList.toggle('is-on', !!b._active()); return; }
        const bs = b.entity ? hass.states[b.entity] : null;
        el.classList.toggle('is-on', !!(bs && isOn(bs) && !['scene', 'script', 'button', 'input_button'].includes(domainOf(b.entity))));
      });
    }

    getCardSize() { return this._config && (this._config.layout === 'footer' || (this._config.footer_buttons || []).length) ? 2 : 1; }
  }

  /* ---------- Pill ---------- */
  /* One capsule. For a light (unless slider: false) it is the hold-to-drag slider with CT / hue buttons,
     otherwise a tinted action pill. Wraps the existing Type C / Type D implementations. */
  class GlassPillCard extends HTMLElement {
    static get observedAttributes() { return ['data-join']; }

    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('light.')) || 'light.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', selector: { entity: {} } },
          { name: 'name', selector: { text: {} } },
          { type: 'grid', name: '', schema: [
            { name: 'icon', selector: { icon: {} } },
            { name: 'color', selector: { text: {} } },
          ] },
          { type: 'expandable', name: '', title: 'Light slider', icon: 'mdi:lightbulb-on-outline', schema: [
            { name: 'slider', selector: { boolean: {} } },
            { type: 'grid', name: '', schema: [
              { name: 'show_temp', selector: { boolean: {} } },
              { name: 'show_color', selector: { boolean: {} } },
            ] },
          ] },
          { name: 'tap_action', selector: { ui_action: {} } },
          { name: 'hold_action', selector: { ui_action: {} } },
        ],
        computeLabel: (s) => ({
          entity: 'Entity', name: 'Name', icon: 'Icon', color: 'Tint color', slider: 'Hold and drag to dim (lights only, on by default)',
          show_temp: 'Temperature button', show_color: 'Color button', tap_action: 'Tap action (not used by the light slider)', hold_action: 'Hold action',
        }[s.name]),
      };
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const s = document.createElement('style');
      s.textContent = ':host { display: block; }';
      this.shadowRoot.appendChild(s);
    }

    _isSlider(c) { return domainOf(c.entity) === 'light' && c.slider !== false; }

    setConfig(config) {
      if (!config) throw new Error('Invalid configuration');
      const kind = this._isSlider(config) ? 'glassui-light-card' : 'glassui-action-card';
      if (!this._inner || this._kind !== kind) {
        if (this._inner) this._inner.remove();
        this._inner = document.createElement(kind);
        this._kind = kind;
        const j = this.getAttribute('data-join');
        if (j) this._inner.setAttribute('data-join', j);
        this.shadowRoot.appendChild(this._inner);
      }
      this._config = config;
      this._inner.setConfig(config);
      if (this._hass) this._inner.hass = this._hass;
    }

    attributeChangedCallback(name, _old, val) {
      if (!this._inner) return;
      if (val === null) this._inner.removeAttribute(name); else this._inner.setAttribute(name, val);
    }

    set hass(h) { this._hass = h; if (this._inner) this._inner.hass = h; }

    get hass() { return this._hass; }

    getCardSize() { return 1; }

    getGridOptions() {
      return this._config && this._isSlider(this._config) ? { columns: 6, min_columns: 3 } : { columns: 3, min_columns: 2 };
    }
  }

  /* ======================================================================
   * Entity cards: a Tile with ready-made buttons for one kind of entity.
   * They share the Tile look and code (TILE_CSS, shapes, sizes, readout, strips); only the
   * default buttons differ. Anything the user sets in the editor wins over the defaults:
   * `buttons` replaces the right-hand defaults, `footer_buttons` replaces the bottom strip.
   * ==================================================================== */

  class GlassEntityTileCard extends GlassTileCard {
    setConfig(config) {
      if (!config || !config.entity) throw new Error('Please choose an entity');
      this._user = { ...config };
      super.setConfig(config);
    }

    _update() {
      this._config = this._compose(this._user, this._hass, this._hass && this._hass.states[this._user.entity]);
      super._update();
    }

    _watched() {
      const ids = super._watched();
      (this._extraWatched ? this._extraWatched() : []).forEach((id) => id && ids.push(id));
      return ids;
    }

    _es() { return langOf(this._hass, this._user) === 'es'; }

    /* Refresh on every hass update (no watched-entity filter), so the card follows the entity
       even when it sits inside a popup that receives hass from its owner. */
    _changed() { return true; }

    _call(domain, service, data = {}) {
      if (this._hass) this._hass.callService(domain, service, { entity_id: this._user.entity, ...data });
    }

    /** A built-in button: `key` keeps the rendered DOM stable between updates. */
    _btn(key, icon, name, run, active, extra = {}) {
      return { key, icon, name, _run: run, _active: active, ...extra };
    }

    _has(list) { return Array.isArray(list) && list.length > 0; }

    _compose(u) { return { ...u }; }
  }

  /* Shared editor pieces for the entity cards. */
  const ENTITY_LOOK_SCHEMA = [
    { name: 'name', selector: { text: {} } },
    { type: 'grid', name: '', schema: [
      { name: 'icon', selector: { icon: {} } },
      { name: 'color', selector: { text: {} } },
    ] },
    { name: 'secondary', selector: { text: {} } },
  ];
  const ENTITY_CUSTOM_SCHEMA = { type: 'expandable', name: '', title: 'Custom buttons (replace the defaults)', icon: 'mdi:gesture-tap-button', schema: [
    { name: 'buttons', selector: BUTTONS_SELECTOR },
    { name: 'footer_buttons', selector: BUTTONS_SELECTOR },
    { name: 'states', selector: STATES_SELECTOR },
  ] };
  const ENTITY_LABELS = {
    entity: 'Entity', name: 'Name', icon: 'Icon', color: 'Color (name, #hex or r,g,b; blank = automatic)', secondary: 'Subtitle (optional, replaces the automatic one)',
    shape: 'Buttons shape (right)', button_size: 'Button size (right, round)', footer_shape: 'Buttons shape (bottom strip)', footer_button_size: 'Button size (bottom strip, round)',
    buttons: 'Buttons on the right (empty = the default ones)', footer_buttons: 'Buttons in the bottom strip (empty = the default ones)',
    states: 'Buttons by status (replace the right buttons while the entity is in that status)', tap_action: 'Tap action (default: more info)', hold_action: 'Hold action',
  };

  /* ---------- Climate ---------- */
  const HVAC_META = {
    off: { icon: 'mdi:power', color: 'slate', es: 'Apagado', en: 'Off' },
    heat: { icon: 'mdi:fire', color: 'orange', es: 'Calor', en: 'Heat' },
    cool: { icon: 'mdi:snowflake', color: 'sky', es: 'Frío', en: 'Cool' },
    heat_cool: { icon: 'mdi:sun-snowflake-variant', color: 'violet', es: 'Calor/Frío', en: 'Heat/Cool' },
    auto: { icon: 'mdi:thermostat-auto', color: 'emerald', es: 'Auto', en: 'Auto' },
    dry: { icon: 'mdi:water-percent', color: 'teal', es: 'Secar', en: 'Dry' },
    fan_only: { icon: 'mdi:fan', color: 'cyan', es: 'Ventilador', en: 'Fan' },
  };

  class GlassClimateTileCard extends GlassEntityTileCard {
    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('climate.')) || 'climate.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: { domain: 'climate' } } },
          ...ENTITY_LOOK_SCHEMA,
          { type: 'grid', name: '', schema: [
            { name: 'step', selector: { number: { min: 0.1, max: 5, step: 0.1, mode: 'box' } } },
            { name: 'hide_modes', selector: { boolean: {} } },
          ] },
          { name: 'modes', selector: { select: { multiple: true, mode: 'list', options: Object.keys(HVAC_META).map((m) => ({ value: m, label: HVAC_META[m].en })) } } },
          { name: 'show_mode_names', selector: { boolean: {} } },
          ...TILE_SHAPE_SCHEMA,
          { type: 'expandable', name: 'readout', title: 'Target temperature', icon: 'mdi:thermometer', schema: [
            { name: 'size', selector: { select: { mode: 'dropdown', options: SIZE_OPTIONS } } },
          ] },
          ENTITY_CUSTOM_SCHEMA,
          TILE_ACTIONS_SCHEMA,
        ],
        computeLabel: (s) => ({
          ...ENTITY_LABELS,
          step: 'Temperature step (blank = the device step)', hide_modes: 'Hide the modes strip',
          modes: 'Modes in the bottom strip (none ticked = all the device modes)', show_mode_names: 'Show mode names under the icons', size: 'Value size',
        }[s.name]),
        computeHelper: (s) => ({
          entity: 'Works with any climate entity: − and + change the target temperature, the strip sets the mode.',
        }[s.name]),
      };
    }

    _step(a) {
      const u = this._user;
      return Number(u.step) || Number(a.target_temp_step) || (String(a.temperature_unit || '').includes('F') ? 1 : 0.5);
    }

    /* − / +: tap several times quickly, the card shows the new value at once and sends one call. */
    _nudge(dir) {
      const st = this._hass && this._hass.states[this._user.entity];
      if (!st) return;
      const a = st.attributes;
      const step = this._step(a);
      const base = this._pending !== undefined ? this._pending : Number(a.temperature);
      if (!Number.isFinite(base)) return;
      let v = Math.round((base + dir * step) / step) * step;
      if (Number.isFinite(Number(a.min_temp))) v = Math.max(Number(a.min_temp), v);
      if (Number.isFinite(Number(a.max_temp))) v = Math.min(Number(a.max_temp), v);
      v = Math.round(v * 10) / 10;
      this._pending = v;
      this._showPending();
      clearTimeout(this._sendT);
      clearTimeout(this._clearT);
      this._sendT = setTimeout(() => {
        this._call('climate', 'set_temperature', { temperature: v });
        this._clearT = setTimeout(() => { this._pending = undefined; if (this._built) this._update(); }, 4000);
      }, 650);
    }

    _showPending() {
      if (this._pending !== undefined && this._els) {
        this._els.val.textContent = formatReadout(this._pending);
        this._els.readout.hidden = false;
      }
    }

    _update() {
      const st = this._hass && this._hass.states[this._user.entity];
      if (this._pending !== undefined && st && Number(st.attributes.temperature) === this._pending) {
        clearTimeout(this._clearT);
        this._pending = undefined;
      }
      super._update();
      this._showPending();
    }

    _compose(u, hass, st) {
      const es = this._es();
      const a = (st && st.attributes) || {};
      const mode = st ? st.state : 'off';
      const meta = HVAC_META[mode] || {};
      const c = { ...u };
      if (!u.color) c.color = st && meta.color ? meta.color : 'orange';
      if (!u.icon && !a.icon) c.icon = 'mdi:air-conditioner';
      if (u.secondary === undefined || u.secondary === null || u.secondary === '') {
        const label = st ? (['unavailable', 'unknown'].includes(mode) ? stateLabel(hass, st) : (meta[es ? 'es' : 'en'] || stateLabel(hass, st))) : '';
        const cur = Number(a.current_temperature);
        c.secondary = a.current_temperature !== null && a.current_temperature !== undefined && Number.isFinite(cur)
          ? `${label} · ${es ? 'Ahora' : 'Now'} ${formatReadout(cur)}°` : label;
      }
      const unit = (hass && hass.config && hass.config.unit_system && hass.config.unit_system.temperature) || a.temperature_unit || '°C';
      c.readout = { attribute: 'temperature', unit, position: 'buttons', ...(u.readout || {}) };
      if (!this._has(u.buttons)) {
        c.buttons = [
          this._btn('temp_down', 'mdi:minus', es ? 'Bajar temperatura' : 'Lower temperature', () => this._nudge(-1)),
          this._btn('temp_up', 'mdi:plus', es ? 'Subir temperatura' : 'Raise temperature', () => this._nudge(1)),
        ];
      }
      if (!this._has(u.footer_buttons)) {
        const all = Array.isArray(a.hvac_modes) ? a.hvac_modes : [];
        const list = this._has(u.modes) ? u.modes.filter((m) => !all.length || all.includes(m)) : all;
        c.footer_buttons = u.hide_modes ? [] : list.map((m) => {
          const mm = HVAC_META[m] || { icon: 'mdi:thermostat', en: m, es: m };
          return this._btn(`mode_${m}`, mm.icon, mm[es ? 'es' : 'en'], () => this._call('climate', 'set_hvac_mode', { hvac_mode: m }),
            () => { const s = this._hass && this._hass.states[u.entity]; return !!s && s.state === m; }, { show_name: !!u.show_mode_names });
        });
      }
      delete c.layout;
      return c;
    }

    getCardSize() { return this._user && this._user.hide_modes ? 1 : 2; }
  }

  /* ---------- Robot vacuum ---------- */
  const VACUUM_FEATURES = { PAUSE: 4, STOP: 8, RETURN_HOME: 16, LOCATE: 512, START: 8192 };

  class GlassVacuumTileCard extends GlassEntityTileCard {
    static getStubConfig(hass) {
      const e = Object.keys((hass && hass.states) || {}).find((id) => id.startsWith('vacuum.')) || 'vacuum.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: { domain: 'vacuum' } } },
          ...ENTITY_LOOK_SCHEMA,
          { name: 'battery_entity', selector: { entity: { domain: 'sensor' } } },
          { type: 'grid', name: '', schema: [
            { name: 'hide_locate', selector: { boolean: {} } },
            { name: 'show_fan_speeds', selector: { boolean: {} } },
          ] },
          ...TILE_SHAPE_SCHEMA,
          ENTITY_CUSTOM_SCHEMA,
          TILE_ACTIONS_SCHEMA,
        ],
        computeLabel: (s) => ({
          ...ENTITY_LABELS,
          battery_entity: 'Battery sensor (optional, blank = the robot battery attribute)',
          hide_locate: 'Hide the locate button', show_fan_speeds: 'Bottom strip with the suction power',
        }[s.name]),
        computeHelper: (s) => ({
          entity: 'Works with any vacuum entity: start / pause, back to the dock and locate.',
        }[s.name]),
      };
    }

    _extraWatched() { return [this._user && this._user.battery_entity]; }

    _supports(st, bit) {
      const f = st && st.attributes.supported_features;
      return f === undefined || f === null ? true : (Number(f) & bit) !== 0;
    }

    _compose(u, hass, st) {
      const es = this._es();
      const a = (st && st.attributes) || {};
      const state = st ? st.state : '';
      const c = { ...u };
      if (!u.color) c.color = state === 'error' ? 'red' : 'teal';
      if (u.secondary === undefined || u.secondary === null || u.secondary === '') {
        const parts = [st ? stateLabel(hass, st) : ''];
        const bs = u.battery_entity && hass ? hass.states[u.battery_entity] : null;
        const bat = bs ? Number(bs.state) : Number(a.battery_level !== undefined ? a.battery_level : a.battery);
        if (Number.isFinite(bat) && (bs || a.battery_level !== undefined || a.battery !== undefined)) parts.push(`🔋${Math.round(bat)}%`);
        c.secondary = parts.filter(Boolean).join(' · ');
      }
      if (!this._has(u.buttons)) {
        const live = () => { const s = this._hass && this._hass.states[u.entity]; return s ? s.state : ''; };
        const cleaning = state === 'cleaning';
        const canPause = this._supports(st, VACUUM_FEATURES.PAUSE);
        const list = [
          cleaning
            ? this._btn(canPause ? 'pause' : 'stop', canPause ? 'mdi:pause' : 'mdi:stop', canPause ? (es ? 'Pausa' : 'Pause') : (es ? 'Parar' : 'Stop'),
              () => this._call('vacuum', canPause ? 'pause' : 'stop'), () => live() === 'cleaning')
            : this._btn('start', 'mdi:play', state === 'paused' ? (es ? 'Seguir' : 'Resume') : (es ? 'Limpiar' : 'Start'), () => this._call('vacuum', 'start'), () => false),
        ];
        if (this._supports(st, VACUUM_FEATURES.RETURN_HOME)) {
          list.push(this._btn('dock', 'mdi:home-import-outline', es ? 'Volver a la base' : 'Return to dock', () => this._call('vacuum', 'return_to_base'),
            () => live() === 'returning'));
        }
        if (!u.hide_locate && this._supports(st, VACUUM_FEATURES.LOCATE)) {
          list.push(this._btn('locate', 'mdi:map-marker-radius-outline', es ? 'Localizar' : 'Locate', () => this._call('vacuum', 'locate'), () => false));
        }
        c.buttons = list;
      }
      if (!this._has(u.footer_buttons)) {
        const speeds = u.show_fan_speeds && Array.isArray(a.fan_speed_list) ? a.fan_speed_list : [];
        c.footer_buttons = speeds.map((sp) => this._btn(`fan_${sp}`, '', String(sp).charAt(0).toUpperCase() + String(sp).slice(1).replace(/_/g, ' '),
          () => this._call('vacuum', 'set_fan_speed', { fan_speed: sp }),
          () => { const s = this._hass && this._hass.states[u.entity]; return !!s && s.attributes.fan_speed === sp; }));
      }
      delete c.layout;
      return c;
    }

    getCardSize() { return this._user && this._user.show_fan_speeds ? 2 : 1; }
  }


  /* ---------- Media player (the big player from the demo, as a dashboard card) ---------- */
  /* Same pieces as the popup player (MEDIA_CSS, GlassMediaExpanded): art, source / speaker menu,
     volume, transport and the seek strip at the bottom. */
  class GlassMediaPlayerCard extends HTMLElement {
    static getStubConfig(hass) {
      const ids = Object.keys((hass && hass.states) || {}).filter((id) => id.startsWith('media_player.'));
      const e = ids.find((id) => hass.states[id].state === 'playing') || ids[0] || 'media_player.example';
      return { entity: e };
    }

    static getConfigForm() {
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: { domain: 'media_player' } } },
          { name: 'device_name', selector: { text: {} } },
          { name: 'color', selector: { text: {} } },
          { name: 'outputs', selector: { entity: { domain: 'media_player', multiple: true } } },
          { name: 'select_entity', selector: { entity: { domain: ['input_select', 'select'] } } },
          { type: 'grid', name: '', schema: [
            { name: 'hide_source', selector: { boolean: {} } },
            { name: 'hide_outputs', selector: { boolean: {} } },
            { name: 'hide_volume', selector: { boolean: {} } },
          ] },
          { name: 'tap_action', selector: { ui_action: {} } },
          { type: 'expandable', name: '', title: 'Controls with scripts (optional)', icon: 'mdi:script-text-play', schema: [
            { name: 'play_action', selector: { ui_action: {} } },
            { name: 'pause_action', selector: { ui_action: {} } },
            { name: 'next_action', selector: { ui_action: {} } },
            { name: 'previous_action', selector: { ui_action: {} } },
            { name: 'busy_entities', selector: { entity: { domain: ['script', 'automation'], multiple: true } } },
          ] },
        ],
        computeLabel: (s) => ({
          entity: 'Media player', device_name: 'Device name (optional, shown in the source menu)', color: 'Accent color (blank = from the album art)',
          outputs: '"Play on" speakers in the menu (optional)', select_entity: 'Speaker list from a select / input_select (optional)',
          hide_source: 'Hide the source menu', hide_outputs: 'Hide the player\'s sources and speakers', hide_volume: 'Hide the volume',
          tap_action: 'Tap on the art or title (default: more info)',
          play_action: 'Play', pause_action: 'Pause', next_action: 'Next', previous_action: 'Previous', busy_entities: 'Show "connecting" while these run',
        }[s.name]),
        computeHelper: (s) => ({
          entity: 'Works with any media player: art, source menu, volume, controls and progress bar. Each control shows only if the player supports it.',
          select_entity: 'The menu lists its options, marks its current value and picking one runs select_option. Replaces the player\'s own sources and "Play on" list.',
          busy_entities: 'While a script is on or an automation is running, play shows a spinner and the other buttons are off. Scripts used by play / next / previous count already.',
        }[s.name]),
      };
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      const s = document.createElement('style');
      s.textContent = ':host { display: block; position: relative; } :host([data-dd-open]) { z-index: 8; }';
      this.shadowRoot.appendChild(s);
    }

    setConfig(config) {
      if (!config || !config.entity) throw new Error('Please choose a media player');
      this._config = { ...config };
      const inner = { ...config, outputs: outputsOf(config) };
      if (config.hide_source) inner.show_source = false;
      if (config.hide_volume) inner.show_volume = false;
      if (!this._inner) {
        this._inner = document.createElement('glassui-media-expanded');
        this._inner.setAttribute('inline', '');
        this._inner.onDropdown = (open) => this.toggleAttribute('data-dd-open', open);
        this._inner.onHeroTap = (entity) => {
          const act = this._config.tap_action || { action: 'more-info' };
          runAction(this, this._hass, { ...this._config, entity }, act.action === 'more-info' && !act.entity ? { ...act, entity } : act);
        };
        this.shadowRoot.appendChild(this._inner);
      }
      this._inner.config = inner;
      this._inner._ddKey = null;
      if (this._hass) this._inner.hass = this._hass;
    }

    set hass(h) { this._hass = h; if (this._inner) this._inner.hass = h; }

    get hass() { return this._hass; }

    getCardSize() { return 4; }

    getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto' }; }
  }

  /* Popup editor form (the popup card class itself is above). */
  GlassPopupCard.getConfigForm = () => ({
    schema: [
      { name: 'hash', required: true, selector: { text: {} } },
      { name: 'name', selector: { text: {} } },
      { type: 'grid', name: '', schema: [
        { name: 'icon', selector: { icon: {} } },
        { name: 'color', selector: { text: {} } },
      ] },
      { name: 'position', selector: { select: { mode: 'dropdown', options: [{ value: 'center', label: 'Center' }, { value: 'bottom', label: 'Bottom sheet' }] } } },
    ],
    computeLabel: (s) => ({ hash: 'Hash (e.g. #lights)', name: 'Title', icon: 'Icon', color: 'Color', position: 'Position' }[s.name]),
    computeHelper: (s) => ({
      hash: 'The popup opens when the URL ends with this. Point a Tile tap action to "Navigate" with the same #hash. Edit the cards inside in the preview: each has its own pencil, and "Add card" adds one.',
    }[s.name]),
  });

  /* ======================================================================
   * Registration
   * ==================================================================== */

  const defs = [
    ['glassui-tile-card', GlassTileCard, 'GlassUI Tile', 'Rounded glass tile: entity, optional big readout, buttons on the right or in a bottom strip, buttons per status.'],
    ['glassui-pill-card', GlassPillCard, 'GlassUI Pill', 'Capsule: tap to run an action, or for lights hold and drag to dim with temperature and color buttons.'],
    ['glassui-climate-tile-card', GlassClimateTileCard, 'GlassUI Clima', 'Air conditioner / thermostat: − and + for the temperature and a bottom strip with the modes. Just pick the entity.'],
    ['glassui-vacuum-tile-card', GlassVacuumTileCard, 'GlassUI Aspiradora', 'Robot vacuum: start / pause, back to the dock and locate. Just pick the entity.'],
    ['glassui-media-player-card', GlassMediaPlayerCard, 'GlassUI Multimedia', 'The big media player: album art, source and speaker menu, volume, controls and progress bar. Just pick the player.'],
    ['glassui-popup-card', GlassPopupCard, 'GlassUI Popup', 'A popup that opens when the URL hash matches (e.g. #lights) and holds other cards.'],
    ['glassui-nav-card', GlassNavCard, 'GlassUI (classic) Navigation card', 'Type A: glass card with chevron that opens a popup, view or more-info.'],
    ['glassui-split-card', GlassSplitCard, 'GlassUI (classic) Split card', 'Type B: open details on the left, instant toggle/play on the right.'],
    ['glassui-action-card', GlassActionCard, 'GlassUI (classic) Action pill', 'Type C: tinted pill that runs a scene, script or action at once.'],
    ['glassui-light-card', GlassLightCard, 'GlassUI (classic) Light slider', 'Type D: tap to toggle, hold and drag for brightness, temperature or color.'],
    ['glassui-group-card', GlassGroupCard, 'GlassUI Group', 'Stacks GlassUI cards flush, with rounded corners only on the outside.'],
  ];

  if (!customElements.get('glassui-popup')) customElements.define('glassui-popup', GlassPopupEl);
  if (!customElements.get('glassui-media-expanded')) customElements.define('glassui-media-expanded', GlassMediaExpanded);
  window.customCards = window.customCards || [];
  defs.forEach(([tag, cls, name, description]) => {
    if (!customElements.get(tag)) customElements.define(tag, cls);
    if (!window.customCards.some((c) => c.type === tag)) {
      window.customCards.push({ type: tag, name, description, preview: tag !== 'glassui-popup-card', documentationURL: undefined });
    }
  });

  // eslint-disable-next-line no-console
  console.info(`%c GLASSUI-CORE %c v${VERSION} `, 'color:#fff;background:#7c3aed;font-weight:700;border-radius:4px 0 0 4px;padding:2px 4px', 'color:#7c3aed;background:#ede9fe;border-radius:0 4px 4px 0;padding:2px 4px');
})();
