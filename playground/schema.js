// Config schemas for the three base building blocks, plus the preview mapping.
// The same schema drives the playground form (nested objects, lists, actions) and is the
// shape a Home Assistant UI editor would use (getConfigForm). It is plain data, no build step.
//
// Field types: text | icon | color | number | bool | select | entity | object | action | list
//   object: fields[]          list: item[] (each item is a set of fields, lists may nest)
//   action: tap/hold action, a type picker plus entity / path / service

export const ACTION_TYPES = ['', 'none', 'more-info', 'toggle', 'navigate', 'perform-action'];

export const ACTION_FIELDS = [
  { key: 'action', type: 'select', label: 'Action type', options: ACTION_TYPES },
  { key: 'entity', type: 'entity', label: 'Entity' },
  { key: 'navigation_path', type: 'text', label: 'Navigate to (#hash)', ph: '#luces' },
  { key: 'perform_action', type: 'text', label: 'Service (domain.service)', ph: 'script.turn_on' },
  { key: 'target', type: 'object', label: 'Service target', fields: [{ key: 'entity_id', type: 'entity', label: 'Target entity' }] },
];

// One button of the right-hand zone. Used at the top level and inside status options.
const BUTTON = [
  { key: 'icon', type: 'icon', label: 'Icon', ph: 'mdi:fan' },
  { key: 'name', type: 'text', label: 'Name' },
  { key: 'entity', type: 'entity', label: 'Entity (optional)' },
  { key: 'tap_action', type: 'action', label: 'Tap action' },
];

export const SCHEMAS = {
  // Tile: a square card, main zone on the left, optional middle readout, optional buttons on the right.
  tile: [
    { key: 'entity', type: 'entity', label: 'Entity' },
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'icon', type: 'icon', label: 'Icon' },
    { key: 'color', type: 'text', label: 'Color', list: true, ph: 'amber, #f43f5e' },
    { key: 'secondary', type: 'text', label: 'Subtitle' },
    { key: 'show_chevron', type: 'bool', label: 'Chevron' },
    { key: 'layout', type: 'select', label: 'Bottom strip', options: ['', 'footer'] },
    {
      key: 'readout', type: 'object', label: 'Readout (middle slot)',
      fields: [
        { key: 'entity', type: 'entity', label: 'Value entity (empty = the card entity)' },
        { key: 'attribute', type: 'text', label: 'Attribute (optional)', ph: 'battery' },
        { key: 'unit', type: 'text', label: 'Unit', ph: '°C' },
      ],
    },
    { key: 'buttons', type: 'list', label: 'Buttons (right side)', item: BUTTON },
    {
      key: 'states', type: 'list', label: 'Options by status',
      item: [
        { key: 'when', type: 'text', label: 'When the status is (comma separated, * = any)', ph: 'cleaning, returning' },
        { key: 'buttons', type: 'list', label: 'Buttons for this status', item: BUTTON },
      ],
    },
    { key: 'tap_action', type: 'action', label: 'Tap action' },
    { key: 'hold_action', type: 'action', label: 'Hold action' },
  ],

  // Pill: one tinted capsule. Runs an action, or becomes a slider when the entity is a light.
  pill: [
    { key: 'entity', type: 'entity', label: 'Entity' },
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'icon', type: 'icon', label: 'Icon' },
    { key: 'color', type: 'text', label: 'Color', list: true, ph: 'amber, #f43f5e' },
    { key: 'slider', type: 'bool', label: 'Hold-to-drag slider (lights, on by default)' },
    { key: 'show_temp', type: 'bool', label: 'Temperature button (lights)' },
    { key: 'show_color', type: 'bool', label: 'Color button (lights)' },
    { key: 'tap_action', type: 'action', label: 'Tap action' },
    { key: 'hold_action', type: 'action', label: 'Hold action' },
  ],

  // Entity cards: a Tile with ready-made buttons. Only the entity is needed; the rest overrides the defaults.
  climate: [
    { key: 'entity', type: 'entity', label: 'Climate entity' },
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'icon', type: 'icon', label: 'Icon' },
    { key: 'color', type: 'text', label: 'Color (blank = follows the mode)' },
    { key: 'step', type: 'number', label: 'Temperature step' },
    { key: 'modes', type: 'text', label: 'Modes in the strip (blank = all)', list: true, ph: 'off, cool, heat' },
    { key: 'show_mode_names', type: 'bool', label: 'Show mode names' },
    { key: 'hide_modes', type: 'bool', label: 'Hide the modes strip' },
    { key: 'shape', type: 'select', label: 'Buttons shape (top)', options: ['', 'square', 'round'] },
    { key: 'button_size', type: 'select', label: 'Button size (top, round)', options: ['', 's', 'm', 'l', 'xl'] },
    { key: 'footer_shape', type: 'select', label: 'Buttons shape (bottom strip)', options: ['', 'square', 'round'] },
    { key: 'buttons', type: 'list', label: 'Own buttons (replace − and +)', item: BUTTON },
  ],
  vacuum: [
    { key: 'entity', type: 'entity', label: 'Vacuum entity' },
    { key: 'name', type: 'text', label: 'Name' },
    { key: 'icon', type: 'icon', label: 'Icon' },
    { key: 'color', type: 'text', label: 'Color' },
    { key: 'battery_entity', type: 'entity', label: 'Battery sensor (optional)' },
    { key: 'hide_locate', type: 'bool', label: 'Hide locate' },
    { key: 'show_fan_speeds', type: 'bool', label: 'Suction power strip' },
    { key: 'shape', type: 'select', label: 'Buttons shape', options: ['', 'square', 'round'] },
    { key: 'buttons', type: 'list', label: 'Own buttons (replace the defaults)', item: BUTTON },
  ],
  media: [
    { key: 'entity', type: 'entity', label: 'Media player' },
    { key: 'device_name', type: 'text', label: 'Device name' },
    { key: 'color', type: 'text', label: 'Accent color (blank = from the art)' },
    { key: 'outputs', type: 'text', label: '"Play on" speakers', list: true, ph: 'media_player.cocina' },
    { key: 'hide_source', type: 'bool', label: 'Hide the source menu' },
    { key: 'hide_volume', type: 'bool', label: 'Hide the volume' },
  ],

  // Popup: a container that opens on a #hash, holding other cards.
  popup: [
    { key: 'hash', type: 'text', label: 'Hash (opens when the URL ends with it)', ph: '#luces' },
    { key: 'name', type: 'text', label: 'Title' },
    { key: 'icon', type: 'icon', label: 'Icon' },
    { key: 'color', type: 'text', label: 'Color' },
    { key: 'position', type: 'select', label: 'Position', options: ['', 'center', 'bottom'] },
    {
      key: 'cards', type: 'list', label: 'Cards inside',
      item: [
        { key: 'type', type: 'select', label: 'Card', options: ['custom:glassui-pill-card', 'custom:glassui-tile-card'] },
        { key: 'entity', type: 'entity', label: 'Entity' },
        { key: 'name', type: 'text', label: 'Name' },
      ],
    },
  ],
};

// Preview mapping: each schema is drawn by its real card (v0.7: glassui-tile-card / -pill-card / -popup-card).
export function toPreview(schemaId, cfg) {
  if (schemaId === 'tile') return [['glassui-tile-card', cfg]];
  if (schemaId === 'pill') return [['glassui-pill-card', cfg]];
  if (schemaId === 'climate') return [['glassui-climate-tile-card', cfg]];
  if (schemaId === 'vacuum') return [['glassui-vacuum-tile-card', cfg]];
  if (schemaId === 'media') return [['glassui-media-player-card', cfg]];
  if (schemaId === 'popup') {
    const hash = cfg.hash ? (String(cfg.hash).startsWith('#') ? cfg.hash : `#${cfg.hash}`) : '';
    const opener = { name: cfg.name || 'Popup', icon: cfg.icon, color: cfg.color, tap_action: { action: 'navigate', navigation_path: hash } };
    const cards = (cfg.cards || []).map((c) => ({
      type: String((c && c.entity) || '').startsWith('light.') ? 'custom:glassui-pill-card' : 'custom:glassui-tile-card', ...c,
    }));
    return [['glassui-tile-card', opener], ['glassui-popup-card', { ...cfg, cards }]];
  }
  return [];
}
