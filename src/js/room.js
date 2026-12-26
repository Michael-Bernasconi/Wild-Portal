import {drawPreview} from './art.js'

// Coordinates live only while the room is open. The adventure stays on the doorstep.
const stations = ['home-sleep', 'storage', 'hearth']
let x, y

export function roomPanel() {
  const labels = ['Bed','Storage chest','Cook']
  return '<div id="room">' + stations.map((key,i) => '<button class="action" data-action="' +
    key + '">' + labels[i] + '</button>').join('') +
    '<canvas width="192" height="156"></canvas></div>' +
    '<button class="action" data-action="cottage">Leave room</button>'
}

function place() {
  const canvas = document.querySelector('#room canvas')
  canvas.style.left = x + '%'
  canvas.style.top = y + '%'
  const closest = y > 84 ? 'cottage' : stations[x < 35 ? 0 : x < 65 ? 1 : 2]
  for (const button of document.querySelectorAll('#room button'))
    button.classList.toggle('near', button.dataset.action === closest)
  return closest
}

export function enterRoom(s) {
  x = 50
  y = 81
  drawPreview(document.querySelector('#room canvas'),s,s.equipped,0)
  place()
}

// WASD moves the traveler. The same three actions are direct touch and controller targets.
export function walkRoom(keys,dt) {
  const dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  if (dx || dy) {
    x = Math.max(12, Math.min(88, x + dx * 54 * dt))
    y = Math.max(63, Math.min(94, y + dy * 81 * dt))
  }
  return place()
}
