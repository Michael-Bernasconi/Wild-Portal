import {btn, img, offer, row} from './markup.js'
import {names} from '../core/game.js'
import {profile} from '../systems/classes.js'
import {worlds} from '../world/realms.js'
import {shrinesFor} from '../world/world.js'
import {houseLevel} from '../systems/cottage.js'
import {companions, homeWorld, progress} from '../story/companions.js'
import {personalQuests} from '../story/bonds.js'
import {restored} from '../story/story.js'
import {classSkills, friendSkills, rank, specialty, trainingPrices} from '../systems/training.js'

// This question opens the same story memory outdoors, at camp and in the lodge.
export const bellQuestion = 'What did you hear when the star fell?'

// Show the remaining ruins by name, including those whose crystals have been mined.
export function fieldTask(index, sites) {
  const ruins = shrinesFor(homeWorld(index))
  return sites.map(i => ruins[i].name).join(' + ') + ' Ruins'
}

// Share the same objective text between the local map and the companion journal.
export function requestText(s, i) {
  const friend = companions[i], status = progress(s, i)
  if (status?.personal) {
    if (status.ready) return s.companion === i ? 'Open Companions' : 'Return to ' + friend.name + ' by the weaponsmith'
    return personalQuests[i].task + ' • ' + fieldTask(i, status.remaining)
  }
  if (s.companion === i && s.stay) return 'Holding position'
  if (s.companion === i) return 'Traveling with you'
  if (s.bonds[i]?.done) return 'Waiting by the weaponsmith'
  if (!status) return 'Meet ' + friend.name + ' by the weaponsmith'
  if (status.ready) return 'Return to ' + friend.name + ' by the weaponsmith'
  if (status.search) return friend.task + ' • ' + fieldTask(i, status.remaining)
  return 'Bring ' + names[friend.item].toLowerCase() + ' • ' + status.count + '/' + status.goal
}

// The conversation and companion journal use the same pin control.
function pinButton(s, i) {
  return btn('pin-' + i, s.pinned === i ? 'Unpin task' : 'Pin task')
}

// The journal shows trained values even when a friend is at home or recovering.
function perkText(s, i) {
  const perk = companions[i].perk, bonus = specialty(s, i)
  if (i === 2) return perk.replace('20%', (20 + bonus) + '%')
  if (i === 7) return perk.replace('2 HP', (2 + bonus) + ' HP')
  if (i === 9) return perk.replace('10%', (10 + bonus) + '%')
  return perk
}

// A conversation changes the quest only through explicit replies. A new
// friendship does not dismiss the current companion until the player agrees.
export function conversation(s, i, finished) {
  const friend = companions[i], bond = s.bonds[i], status = progress(s, i)
  const active = companions[s.companion]
  const line = bond?.done ? (finished ? friend.thanks : 'Back again! Shall we travel together?') :
    !bond ? friend.greeting : status.ready ? 'You’re back! How did it go?' :
      'How is it going? We can try a different plan if you like.'
  let body = '<div class="speaker">' + img('friend' + i) + '<div><strong>' +
    friend.name + '</strong><p>“' + line + '”</p></div></div>' +
    '<p class="perk">' + perkText(s, i) + '</p>' + btn('listen', bellQuestion)
  if (bond?.done) {
    body += personalButton(s, i)
    if (active) body += '<p>' + active.name + ' will return to ' + worlds[homeWorld(s.companion)].name +
      '. You can always go back and ask them to join you again.</p>'
    return body + btn('reply-join', 'Travel with me, ' + friend.name, true) +
      btn('resume', 'Wait for me here')
  }

  const supplies = friend.cost + ' × ' + names[friend.item].toLowerCase()
  if (status) {
    body += row(status.search ? friend.task : 'Bring ' + supplies, status.count + ' / ' + status.goal)
    if (status.ready)
      body += btn('reply-finish', status.search ? 'I took care of it.' : 'Give ' + supplies, true)
    else if (status.search)
      body += '<p>Look for the gold diamonds at ' + fieldTask(i, status.remaining) +
        '. Interact with each marker, then come back.</p>'
  }
  if (status) body += pinButton(s, i)
  if (bond?.route !== 'search')
    body += offer(s, 'reply-search', friend.icon, friend.search, fieldTask(i, friend.sites), 'Explore', true)
  if (bond?.route !== 'delivery')
    body += offer(s, 'reply-delivery', friend.item, friend.delivery, supplies, 'Deliver', true)
  return body + btn('resume', bond ? 'I’ll be back' : 'Maybe later', !!status && !status.ready)
}

// Compare the current bonus and the next rank. At the cap only the current value remains.
function trainingCard(s, who, owner, name, icon, skill) {
  const level = rank(owner), cost = trainingPrices[level]
  // Show the personal quest bonus alongside purchased training ranks.
  const value = n => '+' + ((n + (owner.personal?.done ? 1 : 0)) * skill.step) + (skill.unit || '')
  const bonus = value(level) + (cost ? ' → ' + value(level + 1) : '')
  return '<h3><span>' + name + '</span><small>Rank ' + level + '/' + trainingPrices.length + '</small></h3>' +
    offer(s, 'train-' + who, icon, skill.name, skill.effect + '<em>' + bonus + '</em>',
      cost ? cost + ' gold' : 'Max', cost && s.coins >= cost)
}

// Training stays separate from the guardian ability slot and its shared cooldown.
export function trainingMenu(s) {
  const role = profile(s.player), id = s.companion
  let body = '<div class="training">' + row(img('gold') + ' Gold', s.coins) +
    '<p>Spend gold from guardians to improve passive skills. Each purchase adds one rank.</p>' +
    trainingCard(s, 'class', s.player, role.name, role.weapon, classSkills[s.player.classId])
  if (id == null) body += '<p>Recruit a companion to train together.</p>'
  else {
    const bond = s.bonds[id]
    body += trainingCard(s, 'friend', bond, companions[id].name, 'friend' + id, friendSkills[id]) +
      '<p>Each companion rank also adds 8 max HP. Rest at a campfire or shelter to heal both travelers.</p>'
    if (!bond.hp) body += '<p>' + companions[id].name + ' is recovering • ' + Math.ceil(bond.revive) + 's</p>'
  }
  return body + '</div>' + btn('companions', 'Companions') + btn('pack', 'Backpack')
}

// The same quest page opens from the gate, journal, camp or village.
export function personalButton(s, i) {
  const bond = s.bonds[i]
  if (!bond?.done || !restored(s, homeWorld(i))) return ''
  const label = bond.personal?.done ? 'Completed' : progress(s, i)?.ready ? 'Ready' :
    bond.personal ? 'In progress' : 'Personal quest'
  return btn('personal-' + i, personalQuests[i].title + ' • ' + label)
}

// Show the next task or reward and check whether the friend is present.
export function personalPage(s, i, nearby) {
  const quest = personalQuests[i], friend = companions[i], skill = friendSkills[i]
  const status = progress(s, i), done = s.bonds[i].personal?.done
  const present = s.companion === i || (nearby?.type === 'friend' && nearby.friendId === i)
  let body = '<div class="speaker">' + img('friend' + i) + '<div><strong>' + friend.name +
    '</strong><p>' + (done ? quest.thanks : quest.ask) + '</p></div></div>' +
    '<div class="bond-prize">' + img(quest.icon) + '<div><strong>' +
    (done ? 'Earned' : 'Reward') + ' • ' + skill.name + '</strong>' +
    row(skill.effect, '+' + skill.step + (skill.unit || '')) + '</div></div>'
  if (!done) {
    if (status) body += row(quest.task, status.count + ' / ' + status.goal)
    if (s.world !== homeWorld(i)) body += row('World', worlds[homeWorld(i)].name)
    else if (status && !status.ready)
      body += '<p>' + fieldTask(i, status.remaining) + '</p>' + btn('map', 'View map')
    else if (!present) body += '<p>Return to ' + friend.name + ' by the weaponsmith</p>'
    else body += btn((status ? 'claim-' : 'accept-bond-') + i, status ? 'Finish quest' : 'Count me in', true)
    if (status) body += pinButton(s, i)
  }
  return body + btn('companions', 'Companions') + btn('resume', 'Back to the game')
}

// Put orders above the scrollable list so a controller or a tap can reach them immediately.
function partyControls(s) {
  const i = s.companion
  if (i == null) return ''
  return '<div class="party-orders">' + row(img('friend' + i) + companions[i].name,
    s.stay ? 'Holding position' : 'Traveling with you') +
    '<div class="orders">' + btn('order-follow', 'Follow', !s.stay) +
    btn('order-stay', 'Stay', !!s.stay) + btn('order-regroup', 'Regroup') + '</div>' +
    (s.stay ? '<small>Regroup brings your friend back immediately.</small>' : '') +
    personalButton(s, i) + '</div>'
}

// Show saved ranks even when a friend is waiting in their home village.
export function companionJournal(s) {
  return partyControls(s) + btn('training', 'Training') +
    '<p>Travel with one companion at a time. To switch, visit a friend in their home world and talk to them by the weaponsmith.</p>' +
    (houseLevel(s) === 3 ? '<p>You can also invite friends at your lodge in the Wildlands.</p>' : '') +
    companions.map((friend, i) => {
      const known = homeWorld(i) <= s.unlocked, active = i === s.companion
      return '<div class="journal-entry' + (active ? ' traveling' : '') + '">' +
        img('friend' + i) + '<div><strong>' + friend.name + ' • ' + worlds[homeWorld(i)].name + '</strong>' +
        '<small>' + (known ? requestText(s, i) : 'World locked') + '</small>' +
        (known ? '<small>' + perkText(s, i) + '</small>' : '') +
        (s.bonds[i]?.done ? '<small>' + friendSkills[i].name + ' • Rank ' + rank(s.bonds[i]) +
          '/' + trainingPrices.length + '</small>' : '') +
        (active ? '' : personalButton(s, i)) +
        (progress(s, i) ? pinButton(s, i) : '') + '</div></div>'
    }).join('') + btn('map', 'View map') + btn('pack', 'Backpack')
}
