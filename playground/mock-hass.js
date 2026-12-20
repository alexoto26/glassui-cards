// Simulated Home Assistant runtime shared by the GlassUI playground and the demo.
// It exposes the surface the cards use: states, callService, language/locale, formatEntityState.
// Nothing here talks to a real Home Assistant.

export const TRACKS = [
  { media_title: 'Lighter', media_artist: 'Kyle Alessandro', media_album_name: 'Lighter · Single (2025)', media_duration: 194, entity_picture: art('#f43f5e', '#fb7185') },
  { media_title: 'Rolling in the Deep', media_artist: 'Adele', media_album_name: '21 (2011)', media_duration: 228, entity_picture: art('#6366f1', '#38bdf8') },
  { media_title: 'I Follow Rivers', media_artist: 'Lykke Li', media_album_name: 'Wounded Rhymes (2011)', media_duration: 280, entity_picture: art('#10b981', '#06b6d4') },
];

function art(a, b) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="32" cy="32" r="12" fill="rgba(255,255,255,.25)"/></svg>`);
}

const now = () => new Date().toISOString();
const S = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: now(), last_updated: now() });
const MPF = 1 | 2 | 4 | 8 | 16 | 32 | 2048 | 16384 | 32768 | 262144;

const ROOMS = [['salon', 'Salón'], ['cocina', 'Cocina'], ['dormitorio', 'Dormitorio'], ['oficina', 'Oficina'], ['pasillo', 'Pasillo'], ['entrada', 'Entrada'], ['bano', 'Baño'], ['terraza', 'Terraza']];

export function initialStates() {
  return {
    'light.luz_salon': S('light.luz_salon', 'on', { friendly_name: 'Luz Salón', brightness: 191, color_mode: 'color_temp', color_temp_kelvin: 3200, hs_color: [42, 80], min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500, supported_color_modes: ['color_temp', 'hs'] }),
    'light.lampara_mesa': S('light.lampara_mesa', 'on', { friendly_name: 'Lámpara Mesa', brightness: 128, color_mode: 'color_temp', color_temp_kelvin: 4000, min_color_temp_kelvin: 2700, max_color_temp_kelvin: 6500, supported_color_modes: ['color_temp'] }),
    'light.foco_pasillo': S('light.foco_pasillo', 'off', { friendly_name: 'Foco Pasillo', supported_color_modes: ['brightness'] }),
    'switch.cargador_ugreen': S('switch.cargador_ugreen', 'on', { friendly_name: 'Cargador Ugreen', icon: 'mdi:battery-charging' }),
    'sensor.cargador_power': S('sensor.cargador_power', '45', { friendly_name: 'Potencia', unit_of_measurement: 'W' }),
    'sensor.salon_temperatura': S('sensor.salon_temperatura', '14.5', { friendly_name: 'Temperatura salón', unit_of_measurement: '°C' }),
    'climate.aire_del_salon_local': S('climate.aire_del_salon_local', 'heat', { friendly_name: 'Aire del salón', icon: 'mdi:air-conditioner', hvac_modes: ['off', 'cool', 'heat', 'heat_cool', 'dry', 'fan_only'], temperature_unit: '°C', min_temp: 16, max_temp: 30, target_temp_step: 1, fan_modes: ['auto', 'low', 'medium', 'high'], swing_modes: ['on', 'off'], current_temperature: 14.5, temperature: 24, fan_mode: 'high', swing_mode: 'off', supported_features: 425 }),
    'climate.aire_del_dormitorio': S('climate.aire_del_dormitorio', 'off', { friendly_name: 'Aire del dormitorio', icon: 'mdi:air-conditioner', hvac_modes: ['off', 'cool', 'heat', 'fan_only', 'dry'], temperature_unit: '°C', min_temp: 16, max_temp: 30, current_temperature: null, temperature: 26, supported_features: 387 }),
    'input_boolean.aire_salon_palas_abajo': S('input_boolean.aire_salon_palas_abajo', 'off', { friendly_name: 'Palas abajo' }),
    'input_boolean.aire_salon_quiet': S('input_boolean.aire_salon_quiet', 'off', { friendly_name: 'Modo quiet' }),
    'vacuum.d10_plus': S('vacuum.d10_plus', 'docked', { friendly_name: 'D10 Plus', battery: 100, charging: false, supported_features: 31676, fan_speed_list: ['silent', 'standard', 'strong', 'turbo'], fan_speed: 'turbo', main_brush_left: 39, side_brush_left: 9, filter_left: 81, cleaned_area: 0, cleaning_time: 0 }),
    'select.d10_plus_sensibilidad_alfombra': S('select.d10_plus_sensibilidad_alfombra', 'Medium', { friendly_name: 'D10 Plus Sensibilidad de alfombra', options: ['Low', 'Medium', 'High'] }),
    'switch.d10_plus_fregado_denso': S('switch.d10_plus_fregado_denso', 'off', { friendly_name: 'D10 Plus Fregado denso' }),
    'switch.d10_plus_impulso_alfombra': S('switch.d10_plus_impulso_alfombra', 'on', { friendly_name: 'D10 Plus Impulso en alfombra' }),
    'button.d10_plus_vaciado': S('button.d10_plus_vaciado', 'unknown', { friendly_name: 'D10 Plus Iniciar vaciado automático' }),
    ...Object.fromEntries(ROOMS.map(([k, n]) => [`input_boolean.robot_${k}`, S(`input_boolean.robot_${k}`, k === 'salon' ? 'on' : 'off', { friendly_name: `Robot ${n}` })])),
    'script.robot_limpiar_seleccion': S('script.robot_limpiar_seleccion', 'off', { friendly_name: 'Robot: limpiar habitaciones elegidas' }),
    'weather.forecast_casa': S('weather.forecast_casa', 'rainy', { friendly_name: 'Casa', temperature: 13.4, temperature_unit: '°C' }),
    'person.alex': S('person.alex', 'not_home', { friendly_name: 'Alex' }),
    'person.vilmos': S('person.vilmos', 'home', { friendly_name: 'Vilmos' }),
    'todo.lista_de_la_compra': S('todo.lista_de_la_compra', '3', { friendly_name: 'Compra' }),
    'scene.a_tope': S('scene.a_tope', '2026-01-01', { friendly_name: 'A tope', icon: 'mdi:weather-sunny' }),
    'scene.cena': S('scene.cena', '2026-01-01', { friendly_name: 'Cena', icon: 'mdi:silverware-fork-knife' }),
    'scene.cine': S('scene.cine', '2026-01-01', { friendly_name: 'Cine', icon: 'mdi:movie-open' }),
    'script.apagar_todo': S('script.apagar_todo', 'off', { friendly_name: 'Apagar', icon: 'mdi:power' }),
    'media_player.salon': S('media_player.salon', 'playing', { friendly_name: 'Google Home Salón', volume_level: 0.65, is_volume_muted: false, ...TRACKS[0], media_position: 66, media_position_updated_at: now(), supported_features: MPF, source: 'Spotify', source_list: ['Spotify', 'AirPlay', 'TV HDMI', 'Bluetooth', 'Chromecast', 'Radio', 'YouTube Music', 'Apple Music', 'Línea (AUX)', 'Óptico', 'USB'], shuffle: false, repeat: 'off', _t: 0 }),
    'media_player.cocina': S('media_player.cocina', 'paused', { friendly_name: 'Altavoz Cocina', volume_level: 0.4, ...TRACKS[1], media_position: 40, media_position_updated_at: now(), supported_features: MPF, _t: 1 }),
    'media_player.dormitorio': S('media_player.dormitorio', 'idle', { friendly_name: 'Dormitorio', volume_level: 0.3, supported_features: MPF }),
  };
}

const FORMAT = {
  es: { on: 'Encendido', off: 'Apagado', heat: 'Calor', cool: 'Frío', dry: 'Deshumidificar', playing: 'Reproduciendo', paused: 'En pausa', idle: 'Inactivo', docked: 'En base', cleaning: 'Limpiando', home: 'En casa', not_home: 'Fuera', rainy: 'Lluvia' },
  en: { on: 'On', off: 'Off', heat: 'Heat', cool: 'Cool', dry: 'Dry', playing: 'Playing', paused: 'Paused', idle: 'Idle', docked: 'Docked', cleaning: 'Cleaning', home: 'Home', not_home: 'Away', rainy: 'Rainy' },
};

export function createMockHass({ lang = 'es' } = {}) {
  let states = initialStates();
  let language = lang;
  const listeners = new Set();
  const serviceListeners = new Set();

  const hass = () => ({
    states,
    language,
    locale: { language },
    callService,
    formatEntityState: (s) => {
      if (s.attributes.unit_of_measurement) return `${s.state} ${s.attributes.unit_of_measurement}`;
      return (FORMAT[language] || FORMAT.en)[s.state] || s.state;
    },
    hassUrl: (p) => p,
  });

  // Emit the current hass object to every subscriber.
  const emit = () => { const h = hass(); listeners.forEach((fn) => fn(h)); };

  function set(id, state, attrs) {
    const old = states[id];
    if (!old) return;
    states = { ...states, [id]: { ...old, state: state ?? old.state, attributes: { ...old.attributes, ...attrs }, last_updated: now() } };
  }

  function callService(domain, service, data = {}, target) {
    const ids = [].concat(data.entity_id || (target && target.entity_id) || []);
    serviceListeners.forEach((fn) => fn({ domain, service, data, target }));
    ids.forEach((id) => {
      const st = states[id];
      if (!st) return;
      const d = id.split('.')[0];
      if (service === 'toggle') set(id, st.state === 'on' ? 'off' : 'on', d === 'light' && st.state !== 'on' && !st.attributes.brightness ? { brightness: 255 } : {});
      if (d === 'light' && service === 'turn_on') {
        const a = {};
        if (data.brightness_pct) a.brightness = Math.round(data.brightness_pct * 2.55);
        if (data.color_temp_kelvin) { a.color_temp_kelvin = data.color_temp_kelvin; a.color_mode = 'color_temp'; }
        if (data.hs_color) { a.hs_color = data.hs_color; a.color_mode = 'hs'; }
        if (!st.attributes.brightness && !a.brightness) a.brightness = 255;
        set(id, 'on', a);
      }
      if (d === 'climate') {
        if (service === 'set_temperature') set(id, null, { temperature: data.temperature });
        if (service === 'set_hvac_mode') set(id, data.hvac_mode);
        if (service === 'turn_off') set(id, 'off');
        if (service === 'turn_on') set(id, (st.attributes.hvac_modes || []).find((m) => m !== 'off') || 'heat');
        if (service === 'set_fan_mode') set(id, null, { fan_mode: data.fan_mode });
        if (service === 'set_swing_mode') set(id, null, { swing_mode: data.swing_mode });
      }
      if (d === 'vacuum') {
        if (service === 'start') set(id, 'cleaning', { battery: 96, charging: false, cleaned_area: 12, cleaning_time: 9 });
        if (service === 'stop') set(id, 'idle');
        if (service === 'set_fan_speed') set(id, null, { fan_speed: data.fan_speed });
        if (service === 'pause') set(id, 'paused');
        if (service === 'return_to_base') {
          set(id, 'returning');
          setTimeout(() => { set(id, 'docked', { charging: true }); emit(); }, 2500);
        }
      }
      if (service === 'select_option') set(id, data.option);
      if (id === 'script.robot_limpiar_seleccion') set('vacuum.d10_plus', 'cleaning', { charging: false });
      if (d === 'media_player') {
        const a = st.attributes;
        if (service === 'media_play_pause') set(id, st.state === 'playing' ? 'paused' : 'playing', { media_position: a.media_position || 0, media_position_updated_at: now() });
        if (service === 'volume_set') set(id, null, { volume_level: data.volume_level, is_volume_muted: false });
        if (service === 'volume_mute') set(id, null, { is_volume_muted: data.is_volume_muted });
        if (service === 'media_seek') set(id, null, { media_position: data.seek_position, media_position_updated_at: now() });
        if (service === 'select_source') set(id, null, { source: data.source });
        if (service === 'shuffle_set') set(id, null, { shuffle: data.shuffle });
        if (service === 'repeat_set') set(id, null, { repeat: data.repeat });
        if (service === 'media_next_track' || service === 'media_previous_track') {
          const t = ((a._t || 0) + (service === 'media_next_track' ? 1 : TRACKS.length - 1)) % TRACKS.length;
          set(id, 'playing', { ...TRACKS[t], _t: t, media_position: 0, media_position_updated_at: now() });
        }
      }
    });
    setTimeout(emit, 120); // simulate round-trip latency
    return Promise.resolve();
  }

  return {
    get states() { return states; },
    get language() { return language; },
    hass,
    callService,
    // Change one entity from the outside (quick state buttons) and push it to cards.
    setState(id, state, attrs) { set(id, state, attrs); emit(); },
    setLanguage(l) { language = l; emit(); },
    reset() { states = initialStates(); emit(); },
    emit,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onService(fn) { serviceListeners.add(fn); return () => serviceListeners.delete(fn); },
  };
}
