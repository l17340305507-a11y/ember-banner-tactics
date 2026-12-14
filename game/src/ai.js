// Enemy AI for the Ashen Court. Each foe scores every reachable tile
// against every hero it could strike from there, weighing expected damage,
// kill pressure, terrain safety and focus fire — then takes the best plan.

import { TERRAIN } from './config.js';
import { terrainAt, livingUnits, manhattan } from './state.js';
import { reachableTiles, canAttackFrom, forecastStrike, skillReady } from './rules.js';

function tileSafety(state, x, y) {
  const terr = TERRAIN[terrainAt(state, x, y)];
  let score = 0;
  if (terr.cover) score += terr.cover * 0.12; // cinderwood hides the foe
  if (terr.high) score += 1.6;
  if (terr.hazard) score -= 6; // never linger in a vent
  return score;
}

function strikeValue(state, foe, hero, fromX, fromY) {
  const f = forecastStrike(state, foe, hero, fromX, fromY);
  const expected = (f.hit / 100) * f.dmg * (1 + (f.crit / 100) * 0.6);
  let value = expected * 2.2;
  if (f.dmg >= hero.hp + hero.shield) value += 26; // lethal blow
  else if (f.dmg >= (hero.hp + hero.shield) * 0.6) value += 7;
  value += (1 - hero.hp / hero.maxHp) * 6; // focus the wounded
  if (hero.cls === 'mender') value += 3.5; // silence the healer
  if (hero.cls === 'stormcaller' || hero.cls === 'cinderbow') value += 1.5;
  // Counterattack risk: standing in the hero's range invites a reply.
  const d = manhattan(fromX, fromY, hero.x, hero.y);
  if (d >= hero.range[0] && d <= hero.range[1]) {
    const back = forecastStrike(state, hero, foe, hero.x, hero.y);
    value -= (back.hit / 100) * back.dmg * 0.7 * 1.4;
    if (back.dmg * 0.7 >= foe.hp + foe.shield) value -= 18;
  }
  return value;
}

// Plan one foe's activation: { path, dest, target|null, useSkill }.
export function planFoeAction(state, foe) {
  const heroes = livingUnits(state, 'hero');
  if (!heroes.length) return null;
  const reach = reachableTiles(state, foe);

  // The Tyrant erupts when two or more heroes crowd him.
  if (foe.skill === 'eruption' && skillReady(foe)) {
    const crowded = heroes.filter((h) => manhattan(h.x, h.y, foe.x, foe.y) <= 2).length;
    if (crowded >= 2) {
      return { path: [[foe.x, foe.y]], dest: [foe.x, foe.y], target: foe, useSkill: true };
    }
  }

  let best = null;
  for (const node of reach.values()) {
    const safety = tileSafety(state, node.x, node.y);
    for (const hero of heroes) {
      if (!canAttackFrom(foe, node.x, node.y, hero)) continue;
      const score = strikeValue(state, foe, hero, node.x, node.y) + safety - node.cost * 0.15;
      if (!best || score > best.score) {
        best = { score, path: node.path, dest: [node.x, node.y], target: hero, useSkill: false };
      }
    }
  }
  if (best) return best;

  // No strike available: advance toward the nearest hero, preferring
  // cover and high ground, stopping outside ember vents.
  let advance = null;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(node.x, node.y, h.x, h.y)));
    const score = -nearest * 3 + tileSafety(state, node.x, node.y) - node.cost * 0.1;
    if (!advance || score > advance.score) {
      advance = { score, path: node.path, dest: [node.x, node.y], target: null, useSkill: false };
    }
  }
  return advance;
}

// Order foes act in: shades dart first, the Tyrant last.
export function foeActivationOrder(state) {
  const rank = { shade: 0, husk: 1, spitter: 2, brute: 3, tyrant: 4 };
  return livingUnits(state, 'foe')
    .filter((f) => !f.acted)
    .sort((a, b) => (rank[a.cls] ?? 2) - (rank[b.cls] ?? 2) || a.serial - b.serial);
}
