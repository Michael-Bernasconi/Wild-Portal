import {icons, gearKey} from '../render/art.js'

// Pass a save for equipment finishes. Static portraits use the original atlas.
export const img = (key, state) => '<img alt="" src="' + icons[gearKey(state, key)] + '">'

// Menu buttons share the same action IDs across touch, keyboard and controller.
export const btn = (id, label, primary = false) => '<button class="action ' + (primary ? 'primary' : '') +
  '" data-action="' + id + '">' + label + '</button>'

// Pair a menu label with its current value.
export const row = (text, value) => '<div class="row">' + text + '<b>' + value + '</b></div>'

// Keep resource requirements visible when an action is unavailable.
export function offer(s, id, icon, name, detail, cost, available) {
  return '<button class="action offer" data-action="' + id + '"' + (available ? '' : ' disabled') +
    '>' + img(icon, s) + '<span>' + name + '<small>' + detail + '</small></span><b>' + cost + '</b></button>'
}
