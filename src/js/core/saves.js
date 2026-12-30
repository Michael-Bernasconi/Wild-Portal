import {companions} from '../story/companions.js'
import {worlds} from '../world/realms.js'

// Keep the original key for slot one so existing adventures need no migration.
const keys = ['wild-portal-v1', 'wild-portal-v1-2', 'wild-portal-v1-3']

// Each slot has a separate fallback if the browser blocks storage or runs out of space.
export class SaveSlots {
  // Keep a separate in-memory fallback for each slot when the browser blocks storage.
  constructor() {
    this.temporary = new Map()
  }

  // Keep a broken slot isolated so the other two adventures stay accessible.
  read(index) {
    if (this.temporary.has(index)) return this.temporary.get(index)
    let raw
    try {
      raw = localStorage.getItem(keys[index])
      if (!raw) return null
      const data = JSON.parse(raw)
      const s = data?.state
      const world = s?.world ?? 0
      if (s?.player && s.items && Array.isArray(s.objects) && Array.isArray(s.enemies) &&
          Number.isInteger(s.stage) && s.stage >= 0 && s.stage <= 3 &&
          Number.isInteger(world) && world >= -1 && world < worlds.length &&
          (s.relics == null || Array.isArray(s.relics))) return data
    } catch {
      // Unreadable records still require explicit confirmation before replacement.
      if (!raw) return null
    }
    return {damaged: true}
  }

  // Read a fresh snapshot whenever the selector is opened.
  list() {
    return keys.map((_, i) => this.read(i))
  }

  // A single write updates the timestamp and adventure together.
  write(index, data) {
    if (!Number.isInteger(index) || !keys[index]) return false
    const record = {...data, savedAt: Date.now()}
    try {
      localStorage.setItem(keys[index], JSON.stringify(record))
      this.temporary.delete(index)
      return true
    } catch {
      this.temporary.set(index, record)
      return false
    }
  }
}

// Each world contributes three crystals, a guardian and a stabilized gate.
// Summoning consumes the crystals, so later stages retain those milestones.
export function summary(s) {
  let milestones = 0
  const bosses = [], friends = []
  const current = s.world ?? 0
  for (const i of worlds.keys()) {
    const local = i === current ? s : s.visited?.[i]
    const stage = local?.stage ?? (i < s.unlocked ? 3 : 0)
    const crystals = i === current ? s.items.crystal : local?.crystals
    const defeated = stage >= 2 || s.relics?.includes(i)
    if (defeated) bosses.push(i)
    milestones += stage === 3 ? 5 : defeated ? 4 : stage === 1 ? 3 : Math.min(3, crystals || 0)
  }
  for (const i of companions.keys()) if (s.bonds?.[i]?.done) friends.push(i)
  return {bosses, friends, percent: Math.round(milestones * 100 / (worlds.length * 5))}
}
