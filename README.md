# GlassUI Cards

Glassmorphism cards for Home Assistant dashboards, built from the **GlassUI Smart Home Component Specification**. One JavaScript file, no build step, works in Masonry and Sections views, with visual editors.

## The three base cards (v0.7)

| Card | What it does |
|---|---|
| `custom:glassui-tile-card` | 16px glass tile. Main zone (icon, name, state) with tap/hold actions, an optional big **readout** in the middle (value large, unit small), and **buttons** on the right or in a bottom strip (`layout: footer`). `states:` swaps the buttons by entity status. New options: `shape: round` (circles, `button_size: s\|m\|l\|xl`, default m), `readout.position: buttons` (value between the buttons, `readout.index` sets how many come before it), `readout.size: s\|m\|l\|xl`. At `xl` the name is cut short on a 700 px wide screen. `footer_buttons:` is a second list in a bottom strip, shown together with `buttons:` on the right (`layout: footer` without `footer_buttons` still moves `buttons:` to the bottom). Shape and size are per zone (`shape`, `button_size` for the right; `footer_shape`, `footer_button_size` for the strip, which default to the right ones) and per button (`shape`, `size` on a button overrides both). |
| `custom:glassui-pill-card` | 999px capsule. For a light it is the hold-to-drag slider with temperature / color buttons (`slider: false` turns that off); for anything else it is a one-tap action pill. |
| `custom:glassui-popup-card` | Popup that opens when the URL hash matches (e.g. `#luces`) and holds any cards. Point a tile or chip at it with a `navigate` action to the same hash. |

All three have a visual editor in HA (nested buttons and status sets use HA's object-list editor; the popup's inner cards are edited as YAML inside the form).

```yaml
type: custom:glassui-tile-card
entity: vacuum.d10_plus
layout: footer
readout: { attribute: battery, unit: '%' }
states:
  - when: docked, idle          # comma separated; * matches any other status
    buttons:
      - { icon: mdi:play, name: Limpiar, tap_action: { action: perform-action, perform_action: vacuum.start, target: { entity_id: vacuum.d10_plus } } }
  - when: cleaning
    buttons:
      - { icon: mdi:pause, name: Pausa, tap_action: { action: perform-action, perform_action: vacuum.pause, target: { entity_id: vacuum.d10_plus } } }
```

Button fields: `icon`, `name`, `entity` (without `tap_action` it toggles this entity), `tap_action`. Readout fields: `entity` (defaults to the card entity), `attribute`, `unit`.

## Entity cards (v0.8): pick the entity and it works

In the "Add card" list they appear as **GlassUI Clima**, **GlassUI Aspiradora** and **GlassUI Multimedia**. Each one only needs `entity`. Clima and Aspiradora are a Tile with ready-made buttons, so they share its look and every Tile option (`shape`, `button_size`, `footer_shape`, `footer_button_size`, `readout.size`, `states`, `tap_action`...). `buttons:` replaces the default right-hand buttons and `footer_buttons:` replaces the default bottom strip.

| Card | Default | Own options |
|---|---|---|
| `custom:glassui-climate-tile-card` (GlassUI Clima) | − and + with the target temperature between them (quick taps are sent as one call, clamped to the device min / max), a bottom strip with the device's modes (active one highlighted), colour follows the mode, subtitle "Mode · Now 21.5°". | `step`, `modes: [off, cool, heat]`, `show_mode_names`, `hide_modes` |
| `custom:glassui-vacuum-tile-card` (GlassUI Aspiradora) | Start (pause while cleaning), back to the dock, locate. Each shows only if the robot supports it. Subtitle "State · 🔋 battery". | `battery_entity`, `hide_locate`, `show_fan_speeds` (bottom strip with the suction power) |
| `custom:glassui-media-player-card` (GlassUI Multimedia) | The big player from the demo: source / speaker menu, album art, title, volume, shuffle / previous / play / next / repeat, progress bar at the bottom. Accent colour comes from the art. | `device_name`, `color`, `outputs` ("Play on" speakers), `select_entity` (speaker list from an input_select), `hide_source`, `hide_outputs`, `hide_volume`, `tap_action` (art / title, default more-info), `play_action` / `pause_action` / `next_action` / `previous_action`, `busy_entities` |

```yaml
type: custom:glassui-climate-tile-card
entity: climate.salon
shape: round          # − and + as circles
button_size: l
footer_shape: square  # modes as a square strip (blank = same shape as the top)
modes: [off, cool, heat]
```

If your device does something the defaults don't cover, build the same card with a plain Tile and your own scripts in `buttons:` / `states:`: it looks identical because it is the same card.

### Media player with a speaker list and scripts (v0.9)

```yaml
type: custom:glassui-media-player-card
entity: media_player.spotify
select_entity: input_select.spotify_speaker   # menu lists its options, marks its value, picks with select_option
play_action: script.spotify_play               # a script id, or any HA action ({action: perform-action, ...})
pause_action: script.spotify_pause
busy_entities:                                 # play shows a spinner and the other buttons are off while these run
  - automation.spotify_move_to_speaker         # (script state on, or attribute current > 0)
```

- With `select_entity` the player's own sources and "Play on" list leave the menu; `hide_outputs: true` does the same without a select. `hide_source` hides the menu unless `select_entity` is set.
- Scripts used by `play_action`, `next_action` and `previous_action` count as busy automatically. The pause script does not: pause is optimistic (▶ at once, back to ⏸ if the player is still playing once the pause script ends).

### Builds
- `dist/glassui-cards.js`: everything (the three cards plus the classic cards below).
- `dist/glassui-core.min.js` (~120 KB): Tile, Pill, Popup, Group, the three entity cards and the small classic cards (nav, split, action, light). Small enough to register as an inline resource. Rebuild with `python3 tools/build-core.py` and terser.

## Classic cards (still supported)

| Card | Spec type | What it does |
|---|---|---|
| `custom:glassui-nav-card` | A · Navigation | 16px glass card with chevron. Opens a popup, view, URL or more-info. Can count how many entities are on ("2 encendidas"). |
| `custom:glassui-split-card` | B · Hybrid split | Left side opens details, right 52px zone toggles / plays instantly. |
| `custom:glassui-action-card` | C · Direct action | Tinted 999px pill. Runs a scene, script or button immediately. |
| `custom:glassui-light-card` | D · Light slider | 54px pill. Tap toggles, press-and-hold (or a clear sideways swipe) drags brightness. CT and color buttons appear only if the bulb supports them. |
| `custom:glassui-media-card` | E · Media player | Compact player (art, title, prev/play/next, volume, progress). Tap the art or title for the expanded popup with source / speaker menu, hero volume and bottom seek bar. |
| `custom:glassui-popup-card` | Popup | Glass popup that opens when the URL hash matches (e.g. `#luces`), holding any cards. |

Text follows your HA language (English and Spanish built in; force with `language: es`).

## Install

**Manual**
1. Copy `dist/glassui-cards.js` to `/config/www/glassui-cards.js`.
2. Settings → Dashboards → ⋮ → Resources → Add resource: URL `/local/glassui-cards.js`, type **JavaScript module**.
3. Hard-refresh the browser.

**HACS (custom repository)**: push this folder to a GitHub repo, then HACS → ⋮ → Custom repositories → add the repo as type *Dashboard*.

Optional: `glassui-theme.yaml` gives you the spec's purple gradient background.

## Examples

```yaml
# A · Navigation card that opens a popup
type: custom:glassui-nav-card
name: Luces
icon: mdi:lightbulb-group
color: amber
entities: [light.luz_salon, light.lampara_mesa, light.foco_pasillo]
tap_action:
  action: navigate
  navigation_path: "#luces"

# The popup it opens (place it anywhere on the same view)
type: custom:glassui-popup-card
hash: "#luces"
name: Luces
icon: mdi:lightbulb-group
color: amber
cards:
  - type: custom:glassui-light-card
    entity: light.luz_salon
  - type: custom:glassui-light-card
    entity: light.lampara_mesa
```

```yaml
# B · Split card with a power reading
type: custom:glassui-split-card
entity: switch.cargador_ugreen
secondary_entity: sensor.cargador_power   # -> "Encendido · 45 W"
color: emerald
```

```yaml
# C · Scene pills in a 2-column grid
type: grid
columns: 2
square: false
cards:
  - { type: custom:glassui-action-card, entity: scene.a_tope, color: amber }
  - { type: custom:glassui-action-card, entity: scene.cena, color: orange }
  - { type: custom:glassui-action-card, entity: script.apagar_todo, color: red }
```

```yaml
# D · Light slider
type: custom:glassui-light-card
entity: light.luz_salon
# show_temp: false     # hide the CT button
# show_color: false    # hide the color button
```

```yaml
# E · Media player with speaker switching in the popup
type: custom:glassui-media-card
entity: media_player.salon
outputs:
  - media_player.salon
  - media_player.dormitorio
  - media_player.cocina
# color: rose          # default: picked from the album art
```

```yaml
# F · Air conditioner with your own extra options in the popup
type: custom:glassui-climate-card
entity: climate.aire_del_salon_local
options:
  - name: Palas abajo
    icon: mdi:arrow-down-bold-box-outline
    tap_action:                      # e.g. an IR command through Broadlink
      action: perform-action
      perform_action: remote.send_command
      target: { entity_id: remote.broadlink_del_dormitorio }
      data: { device: aire_salon, command: palas_abajo }
  - name: Modo quiet
    icon: mdi:volume-off
    fan_mode: quiet                  # or preset_mode / swing_mode: <value>
  - name: Turbo
    entity: switch.aire_turbo        # switch / input_boolean toggles, script runs,
                                     # select + option: <value> picks that option
```

An option lights up when it is active (the switch is on, or the climate's `fan_mode` / `preset_mode` / `swing_mode` matches), and active options also show on the card's second line. Options that only send a command (`tap_action`) have no state, so they never light up.

```yaml
# F · Same air conditioner as a split card: target temperature in the subtitle, 52px zones
type: custom:glassui-climate-card
entity: climate.aire_del_dormitorio
layout: split
buttons: [minus, plus, power]        # any of minus / plus / power, in that order
```

```yaml
# B · Split card with extra 52px zones
type: custom:glassui-split-card
entity: switch.cargador_ugreen
buttons:
  - { icon: mdi:timer-outline, name: Timer, tap_action: { action: perform-action, perform_action: script.turn_on, target: { entity_id: script.cargador_1h } } }
```

```yaml
# G · Robot vacuum: one simple row on the dashboard, everything else in the popup
type: custom:glassui-vacuum-card
entity: vacuum.d10_plus
rooms:                               # switches / input_booleans that mark rooms to clean
  - input_boolean.robot_salon
  - input_boolean.robot_cocina
clean_rooms_action:
  action: perform-action
  perform_action: script.turn_on
  target: { entity_id: script.robot_limpiar_seleccion }
selects:                             # any select shown as a chip group
  - select.d10_plus_volumen_de_agua
options:                             # same shape as the climate options
  - { name: Fregado denso, icon: mdi:water, entity: switch.d10_plus_fregado_denso }
  - { name: Vaciar depósito, icon: mdi:delete-empty-outline, entity: button.d10_plus_iniciar_vaciado_automatico }
# consumables: [{ name: Filtro, attribute: filter_left, icon: mdi:air-filter }]   # auto-detected if omitted
```

The popup shows the status, battery and cleaning stats, start/pause/stop/dock/locate buttons (only the ones the robot supports), suction power (`fan_speed_list`), rooms, selects, options, and brush/filter wear.

```yaml
# Bottom action strip (opt-in): content row on top, equal 44px segments below
type: custom:glassui-climate-card
entity: climate.aire_del_salon_local
layout: footer
footer: [minus, power, plus]         # or [modes] with footer_modes: [heat, cool, dry]
```

```yaml
type: custom:glassui-split-card
entity: switch.cargador_ugreen
secondary_entity: sensor.cargador_power
layout: footer
footer:
  - toggle                           # on/off, lit while on
  - more-info                        # "Details" (more-info dialog)
  - { icon: mdi:timer-outline, name: 1 h, tap_action: { action: perform-action, perform_action: script.turn_on, target: { entity_id: script.cargador_1h } } }
```

```yaml
# Group: cards stick together, rounded corners only on the outside
type: custom:glassui-group-card
cards:
  - { type: custom:glassui-climate-card, entity: climate.aire_del_salon_local, layout: split }
  - { type: custom:glassui-climate-card, entity: climate.aire_del_dormitorio, layout: split }
```

Grouped cards don't scale on hover, so they never overlap their neighbours. Built-in HA cards inside a group are stacked but keep their own corners.

### Shared options

| Option | Cards | Notes |
|---|---|---|
| `entity`, `name`, `icon` | all | Defaults come from the entity. |
| `color` | all | Name (`amber`, `orange`, `red`, `rose`, `emerald`, `sky`, `indigo`, `violet`, …), `#hex` or `r, g, b`. |
| `tap_action`, `hold_action` | A, B, C, E | Standard HA actions (`more-info`, `toggle`, `navigate`, `url`, `perform-action`, `none`), plus `popup` with inline `cards:`. |
| `button_action`, `button_icon` | B | Right-hand button. Default: toggle, or play/pause for media players, or run for scenes/scripts. |
| `secondary`, `secondary_entity` | A, B, Tile | Override or extend the second line. `secondary` accepts a Jinja template (`{{ ... }}`, `{% ... %}`), rendered live by Home Assistant. |
| `outputs`, `show_volume`, `show_progress` | E | |
| `language` | all | `en` or `es`. |

Theme variables you can set: `glassui-glass-bg`, `glassui-glass-border`, `glassui-glass-blur`, `glassui-text-primary`, `glassui-font`, `glassui-text-scale` (multiplies every text size; default `1.15`, use `1` for the old smaller text), `glassui-popup-z`, `glassui-popup-width`.

## Layout tips from the spec

- Keep each column in its own vertical stack so a tall column never pushes the others.
- Keep the "Casa" column one card wide on phones so status text never truncates.
- Put short scene pills in a 2-column grid.

## Demo

Open `demo/index.html` in a browser. It runs the real card file against a fake Home Assistant, so you can try every interaction without a server.
