// Pure tactics rules: movement reach, attack forecasts, damage, skills,
// status ticks and victory checks. Every function is deterministic given
// the battle's seeded rng, so Node tests can drive whole battles.

import {
  TERRAIN, HIGH_HIT_BONUS, HIGH_DMG_BONUS, SUPPORT_HIT_BONUS,
  COUNTER_DMG_FACTOR, BURN_DAMAGE,
} from './config.js';
import { inBounds, terrainAt, unitAt, livingUnits, manhattan, pushLog } from './state.js';
import { rollChance, rollInt } from './random.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = (x, y) => `${x},${y}`;

// Dijkstra over terrain costs. Enemies block passage; allies may be passed
// through but not stopped on. Returns Map key -> {x, y, cost, path}.
export function reachableTiles(state, unit) {
  const start = tileKey(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] }]]);
  const queue = [best.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx; const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = TERRAIN[terrainAt(state, nx, ny)];
      if (!Number.isFinite(terr.moveCost)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terr.moveCost;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      const prev = best.get(key);
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, [nx, ny]] };
      best.set(key, node);
      queue.push(node);
    }
  }
  // Cannot end on an occupied tile (other than the start).
  for (const [key, node] of [...best]) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Tiles a unit could attack from a given tile (its range ring).
export function attackTilesFrom(unit, x, y) {
  const tiles = [];
  for (let ty = y - unit.range[1]; ty <= y + unit.range[1]; ty++) {
    for (let tx = x - unit.range[1]; tx <= x + unit.range[1]; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= unit.range[0] && d <= unit.range[1] && inBounds(tx, ty)) tiles.push([tx, ty]);
    }
  }
  return tiles;
}

export function canAttackFrom(unit, x, y, target) {
  const d = manhattan(x, y, target.x, target.y);
  return d >= unit.range[0] && d <= unit.range[1];
}

// Full forecast of one strike, with the reasons spelled out for the UI.
export function forecastStrike(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const atkTerr = TERRAIN[terrainAt(state, fromX, fromY)];
  const defTerr = TERRAIN[terrainAt(state, defender.x, defender.y)];
  const reasons = [];
  let hit = attacker.acc;
  if (atkTerr.high) { hit += HIGH_HIT_BONUS; reasons.push(`High crag +${HIGH_HIT_BONUS} hit`); }
  if (defTerr.cover) { hit -= defTerr.cover; reasons.push(`${defTerr.name} cover \u2212${defTerr.cover} hit`); }
  if (defender.evade) { hit -= defender.evade; reasons.push(`Evade \u2212${defender.evade} hit`); }
  const supported = livingUnits(state, attacker.side).some(
    (u) => u !== attacker && manhattan(u.x, u.y, defender.x, defender.y) === 1,
  );
  if (supported) { hit += SUPPORT_HIT_BONUS; reasons.push(`Flanking ally +${SUPPORT_HIT_BONUS} hit`); }
  hit = Math.max(30, Math.min(100, hit));
  let dmg = Math.max(1, attacker.atk - defender.def);
  if (atkTerr.high) { dmg += HIGH_DMG_BONUS; reasons.push(`High crag +${HIGH_DMG_BONUS} damage`); }
  return { hit, dmg, crit: attacker.crit, reasons };
}

// Forecast including the counterattack the defender would make if it lives
// and the attacker stands inside the defender's range.
export function forecastExchange(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const strike = forecastStrike(state, attacker, defender, fromX, fromY);
  let counter = null;
  const d = manhattan(fromX, fromY, defender.x, defender.y);
  if (d >= defender.range[0] && d <= defender.range[1]) {
    const back = forecastStrike(state, defender, attacker, defender.x, defender.y);
    counter = { ...back, dmg: Math.max(1, Math.round(back.dmg * COUNTER_DMG_FACTOR)) };
  }
  return { strike, counter };
}

// Apply raw damage through shield. Returns {dealt, absorbed, died}.
export function applyDamage(state, target, amount, source = null) {
  if (!target.alive || amount <= 0) return { dealt: 0, absorbed: 0, died: false };
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const dealt = amount - absorbed;
  target.hp -= dealt;
  if (target.side === 'hero') state.stats.taken += dealt;
  if (source && source.side === 'hero' && target.side === 'foe') state.stats.dealt += dealt;
  let died = false;
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false; died = true;
    if (target.side === 'foe') state.stats.kills += 1;
    else state.stats.falls += 1;
    pushLog(state, `${target.name} falls!`, target.side === 'foe' ? 'good' : 'bad');
  }
  return { dealt, absorbed, died };
}

// Resolve one strike (no counter). Returns an event record for animation.
export function resolveStrike(state, attacker, defender, opts = {}) {
  const f = forecastStrike(state, attacker, defender);
  const hit = opts.forceHit === true ? true : rollChance(state.rng, f.hit);
  if (!hit) {
    pushLog(state, `${attacker.name} attacks ${defender.name} — miss (${f.hit}% to hit).`, 'miss');
    return { type: 'strike', attacker, defender, hit: false, crit: false, dealt: 0, died: false, forecast: f };
  }
  const crit = opts.forceCrit === true ? true : rollChance(state.rng, f.crit);
  let dmg = f.dmg + rollInt(state.rng, -1, 1);
  if (opts.dmgFactor) dmg = Math.round(dmg * opts.dmgFactor);
  if (crit) dmg = Math.round(dmg * 1.6);
  dmg = Math.max(1, dmg);
  const res = applyDamage(state, defender, dmg, attacker);
  pushLog(
    state,
    `${attacker.name} hits ${defender.name} for ${res.dealt}${crit ? ' — CRITICAL!' : ''}`
      + `${res.absorbed ? ` (${res.absorbed} absorbed by shield)` : ''}.`,
    attacker.side === 'hero' ? 'good' : 'bad',
  );
  return { type: 'strike', attacker, defender, hit: true, crit, dealt: res.dealt, absorbed: res.absorbed, died: res.died, forecast: f };
}

// A full attack action: strike, then counterattack if the defender lives
// and can reach the attacker. Marks the attacker as having acted.
export function performAttack(state, attacker, defender) {
  const events = [resolveStrike(state, attacker, defender)];
  attacker.acted = true;
  const d = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (defender.alive && d >= defender.range[0] && d <= defender.range[1]) {
    const back = resolveStrike(state, defender, attacker, { dmgFactor: COUNTER_DMG_FACTOR });
    back.counter = true;
    events.push(back);
  }
  return events;
}

// --- Skills -------------------------------------------------------------
// Each skill returns animation events; targeting rules live in skillTargets.

export function skillReady(unit) {
  return Boolean(unit.skill) && unit.skillCd <= 0 && !unit.acted;
}

export function skillTargets(state, unit) {
  if (!unit.skill) return [];
  const foes = livingUnits(state, unit.side === 'hero' ? 'foe' : 'hero');
  const allies = livingUnits(state, unit.side);
  switch (unit.skill) {
    case 'aegis': return [unit];
    case 'volley': return foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 3);
    case 'chain': return foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 3);
    case 'mend': return allies.filter((a) => manhattan(unit.x, unit.y, a.x, a.y) <= 3 && (a.hp < a.maxHp || a.burn > 0));
    case 'eruption': return [unit];
    default: return [];
  }
}

export function performSkill(state, unit, target) {
  const events = [];
  unit.acted = true;
  unit.skillCd = unit.skillCdMax;
  if (unit.skill === 'aegis') {
    unit.shield += 8;
    events.push({ type: 'shield', unit, amount: 8 });
    for (const ally of livingUnits(state, unit.side)) {
      if (ally !== unit && manhattan(ally.x, ally.y, unit.x, unit.y) === 1) {
        ally.shield += 5;
        events.push({ type: 'shield', unit: ally, amount: 5 });
      }
    }
    pushLog(state, `${unit.name} raises the Aegis Wall.`, 'good');
  } else if (unit.skill === 'volley') {
    pushLog(state, `${unit.name} looses an Ember Volley!`, 'good');
    const splash = livingUnits(state, 'foe').filter(
      (f) => manhattan(f.x, f.y, target.x, target.y) <= 1,
    );
    for (const foe of splash) {
      const res = applyDamage(state, foe, 6, unit);
      foe.burn = Math.max(foe.burn, 2);
      events.push({ type: 'burnHit', attacker: unit, defender: foe, dealt: res.dealt, died: res.died, at: [target.x, target.y] });
    }
  } else if (unit.skill === 'chain') {
    pushLog(state, `${unit.name} calls the Chain Gale!`, 'good');
    const struck = [target];
    const neighbours = livingUnits(state, 'foe')
      .filter((f) => f !== target && manhattan(f.x, f.y, target.x, target.y) <= 2)
      .sort((a, b) => manhattan(a.x, a.y, target.x, target.y) - manhattan(b.x, b.y, target.x, target.y));
    if (neighbours.length) struck.push(neighbours[0]);
    struck.forEach((foe, i) => {
      const res = applyDamage(state, foe, i === 0 ? 8 : 5, unit);
      const stunned = foe.alive && rollChance(state.rng, 55);
      if (stunned) foe.stunned = true;
      events.push({ type: 'zap', attacker: unit, defender: foe, dealt: res.dealt, died: res.died, stunned });
    });
  } else if (unit.skill === 'mend') {
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    target.burn = 0;
    events.push({ type: 'heal', unit: target, amount: healed });
    pushLog(state, `${unit.name} mends ${target.name} for ${healed} HP.`, 'good');
  } else if (unit.skill === 'eruption') {
    pushLog(state, 'The Ashen Tyrant erupts in cinders!', 'bad');
    for (const hero of livingUnits(state, 'hero')) {
      if (manhattan(hero.x, hero.y, unit.x, unit.y) <= 2) {
        const res = applyDamage(state, hero, 7, unit);
        hero.burn = Math.max(hero.burn, 2);
        events.push({ type: 'burnHit', attacker: unit, defender: hero, dealt: res.dealt, died: res.died, at: [unit.x, unit.y] });
      }
    }
  }
  return events;
}

// --- Turn flow ----------------------------------------------------------

// Start-of-turn ticks for one side: burn damage, stun, cooldowns, refresh.
export function beginSideTurn(state, side) {
  const events = [];
  for (const unit of livingUnits(state, side)) {
    unit.moved = false;
    unit.acted = false;
    if (unit.skillCd > 0) unit.skillCd -= 1;
    if (unit.burn > 0) {
      unit.burn -= 1;
      const res = applyDamage(state, unit, BURN_DAMAGE);
      pushLog(state, `${unit.name} burns for ${res.dealt}.`, side === 'hero' ? 'bad' : 'good');
      events.push({ type: 'burnTick', unit, dealt: res.dealt, died: res.died });
    }
    if (unit.alive && unit.stunned) {
      unit.stunned = false;
      unit.moved = true;
      unit.acted = true;
      pushLog(state, `${unit.name} is stunned and cannot act!`, side === 'hero' ? 'bad' : 'good');
      events.push({ type: 'stunSkip', unit });
    }
  }
  return events;
}

// End-of-turn hazard damage for the side that just finished.
export function endSideTurnHazards(state, side) {
  const events = [];
  for (const unit of livingUnits(state, side)) {
    const terr = TERRAIN[terrainAt(state, unit.x, unit.y)];
    if (terr.hazard > 0) {
      const res = applyDamage(state, unit, terr.hazard);
      pushLog(state, `${unit.name} stands in an ember vent and takes ${res.dealt}.`, side === 'hero' ? 'bad' : 'good');
      events.push({ type: 'burnTick', unit, dealt: res.dealt, died: res.died });
    }
  }
  return events;
}

// Kindle check at the end of the hero turn (mission II).
export function checkKindle(state) {
  if (state.mission.kind !== 'kindle') return 0;
  let gained = 0;
  for (const hero of livingUnits(state, 'hero')) {
    if (terrainAt(state, hero.x, hero.y) === 's') gained += 1;
  }
  if (gained > 0) {
    state.kindled += gained;
    pushLog(state, `The brazier flares! Kindled ${state.kindled}/${state.mission.kindleGoal}.`, 'good');
  }
  return gained;
}

// 'won' | 'lost' | null for the current state.
export function battleOutcome(state) {
  const heroes = livingUnits(state, 'hero');
  const foes = livingUnits(state, 'foe');
  if (heroes.length === 0) return 'lost';
  const m = state.mission;
  if (m.kind === 'rout' && foes.length === 0) return 'won';
  if (m.kind === 'boss' && !foes.some((f) => f.cls === 'tyrant')) return 'won';
  if (m.kind === 'kindle') {
    if (state.kindled >= m.kindleGoal) return 'won';
    if (state.turn > m.turnLimit) return 'lost';
    if (foes.length === 0 && state.kindled < m.kindleGoal) return 'won'; // field cleared
  }
  return null;
}

// S/A/B/C rating from speed, survivors and remaining health.
export function missionRating(state) {
  const heroes = livingUnits(state, 'hero');
  const hpFrac = heroes.reduce((s, u) => s + u.hp, 0)
    / state.units.filter((u) => u.side === 'hero').reduce((s, u) => s + u.maxHp, 0);
  let score = 100;
  score -= Math.max(0, state.turn - state.mission.par) * 6;
  score -= (4 - heroes.length) * 18;
  score -= Math.round((1 - hpFrac) * 25);
  const grade = score >= 88 ? 'S' : score >= 72 ? 'A' : score >= 52 ? 'B' : 'C';
  return { grade, score: Math.max(0, score), survivors: heroes.length };
}

// Every tile any living foe could strike next turn (move + range), for the
// threat overlay. Approximate: range ring from every reachable tile.
export function threatTiles(state) {
  const threat = new Set();
  for (const foe of livingUnits(state, 'foe')) {
    for (const node of reachableTiles(state, foe).values()) {
      for (const [tx, ty] of attackTilesFrom(foe, node.x, node.y)) {
        threat.add(tileKey(tx, ty));
      }
    }
  }
  return threat;
}
