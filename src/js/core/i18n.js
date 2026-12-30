import bonds from '../locales/bonds.js'
import guidance from '../locales/guidance.js'
import materials from '../locales/materials.js'
import field from '../locales/field.js'
import cottage from '../locales/cottage.js'
import harvest from '../locales/harvest.js'
import towns from '../locales/towns.js'
import menu from '../locales/menu.js'
import adventure from '../locales/adventure.js'
import equipment from '../locales/equipment.js'
import friends from '../locales/friends.js'
import training from '../locales/training.js'
import story from '../locales/story.js'

// The simulation and saves always use the same identifiers. Translate at the
// display boundary so a change of language applies equally to older saves.
const codes = ['en', 'it', 'fr', 'de', 'es']
const preference = 'wild-portal-language'
export let language = 'en'
const messages = new Map(), patterns = []
const originals = new WeakMap()

// Each row holds the English message and its four translations. Numbered
// placeholders allow a translation to change the order of dynamic values.
for (const catalog of [menu, adventure, equipment, friends, training, story, towns, harvest, cottage, field, materials, guidance, bonds]) {
  for (const line of catalog.trim().split('\n')) {
    if (!line) continue
    const values = line.split('|'), source = values[0]
    if (values.length !== codes.length) throw Error('Invalid translations for ' + source)
    if (source.includes('{0}')) {
      const parts = source.split(/\{\d\}/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      patterns.push({match: new RegExp('^' + parts.join('(.+?)') + '$', 'i'), values})
    } else messages.set(source.toLowerCase(), values)
  }
}

// Match specific sentences before short patterns for quantities or item levels.
patterns.sort((a, b) => b.values[0].length - a.values[0].length)

// Keep the chosen language across slots even when starting a new adventure.
export function setLanguage(code) {
  if (!codes.includes(code)) return
  language = code
  try {
    localStorage.setItem(preference, code)
  } catch {
    // The chosen language still works for the rest of the session.
  }
}

try {
  const saved = localStorage.getItem(preference)
  if (codes.includes(saved)) language = saved
} catch {
  // English is the default when browser storage is disabled.
}

// Translate complete messages first, then composite labels and their parameters.
export function t(text) {
  if (language === 'en' || typeof text !== 'string' || !/[a-z]/i.test(text)) return text
  const i = codes.indexOf(language)
  const direct = messages.get(text.toLowerCase())
  if (direct) return direct[i]
  if (text.startsWith('“') && text.endsWith('”')) return '“' + t(text.slice(1, -1)) + '”'
  if (text.includes(' • ')) return text.split(' • ').map(t).join(' • ')
  // A leading quantity is separate from the item name and its translated plural.
  const quantity = /^([+]?\d+ )([A-Za-z].*)$/.exec(text)
  if (quantity && messages.has(quantity[2].toLowerCase())) return quantity[1] + t(quantity[2])
  const upgrade = /^(.*) (\+\d+)$/.exec(text)
  if (upgrade) return t(upgrade[1]) + ' ' + upgrade[2]
  for (const {match, values} of patterns) {
    const found = match.exec(text)
    if (found) return values[i].replace(/\{(\d)\}/g, (_, n) => t(found[Number(n) + 1]))
  }
  if (text.includes(' + ')) return text.split(' + ').map(t).join(' + ')
  return text
}

// Localize text nodes and accessibility labels only. Never translate action IDs,
// image URLs or markup. Keep the original text for controls reused across visits.
export function localize(root, reusable = false) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let node = root; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement.closest('#gameTitle, [data-language], [data-pad]')) continue
      const source = originals.get(node) ?? node.data
      if (reusable) originals.set(node, source)
      node.data = source.replace(/\S.*\S|\S/, value => t(value))
    } else {
      for (const key of ['aria-label', 'title', 'alt']) {
        const attr = node.getAttributeNode(key)
        if (!attr) continue
        const original = originals.get(attr) ?? attr.value
        if (reusable) originals.set(attr, original)
        attr.value = t(original)
      }
    }
  }
}
