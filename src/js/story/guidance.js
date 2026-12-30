import {companions, homeWorld, progress} from './companions.js'
import {distance} from '../world/world.js'

// The current objective decides which tip is relevant. Each can be dismissed independently.
export const tips = {
  torch: 'Stand by the torch and interact to take it. Then walk north.',
  gather: 'Hold Interact by logs or a tree, then a rock. You need 4 wood and 3 stone.',
  tap: 'Tap Interact by logs or a tree, then a rock. Tap again to finish gathering.',
  pick: 'Open Crafting and choose Pickaxe. It equips automatically.',
  ruins: 'Open the map. Visit the three crystal icons and interact to mine each one.',
  summon: 'Stand by the green gate east of the clearing. Open Crafting and choose Summon Boss.'
}

// Find the next relevant first-world hint and respect per-save dismissals.
export function firstTip(s) {
  if (s.hints.off || s.world > 0 || s.unlocked > 0 || s.stage > 0) return null
  let step
  if (s.world === -1 && !s.items.torch) step = 'torch'
  else if (!s.items.pick) step = s.items.wood >= 4 && s.items.stone >= 3 ? 'pick' : 'gather'
  else if (s.world === 0) step = s.items.crystal < 3 ? 'ruins' : 'summon'
  return step && !s.hints[step] ? step : null
}

// Use the actual actor positions because a camp may have displaced a marker.
export function pinnedTask(s, actors) {
  const id = s.pinned
  if (id == null || !companions[id]) return null
  const status = progress(s, id)
  if (!status) return null
  const world = homeWorld(id)
  let target
  if (world === s.world && (status.ready || status.search)) {
    const type = status.ready ? 'friend' : 'objective'
    for (const actor of actors) {
      if (actor.type !== type || actor.friendId !== id) continue
      if (!target || distance(actor, s.player) < distance(target, s.player)) target = actor
    }
  }
  let direction = ''
  if (target) {
    const angle = Math.atan2(target.y - s.player.y, target.x - s.player.x)
    direction = distance(target, s.player) < 30 ? '◆' : '→↘↓↙←↖↑↗'[(Math.round(angle * 4 / Math.PI) + 8) % 8]
  }
  return {...status, id, friend: companions[id], world, direction}
}

// The defeat screen uses the lethal hit, even after the checkpoint restores health.
export const defeatHints = {
  shieldSlam: 'Leave the red circle before the slam. Attack the blue shield during recovery.',
  slam: 'Move outside the red circle before the guardian lands.',
  sweep: 'Step behind the guardian when the red cone appears.',
  volley: 'Move sideways as soon as the guardian aims its bolts.',
  special: 'Dashed lines warn of a strike. Leave the marked area before the lines turn solid.',
  hunger: 'Gather berries from bushes and eat them before your hunger meter empties.',
  lava: 'Avoid glowing lava vents. Basalt soles from the armorer reduce lava damage.',
  acid: 'Go around the green pools. A rad filter protects your stamina.',
  coil: 'Wait for the coils to stop glowing before crossing.',
  meteor: 'Leave the marked circle before the star falls.',
  creature: 'Step away when a creature flashes red, then strike while it recovers.'
}
