// Battle state: creation, unit records and small lookups.
// No rendering, no DOM — the rules and AI layers work on this shape alone.

import { COLS, ROWS, HERO_CLASSES, FOE_CLASSES, HERO_ROSTER } from './config.js';
import { makeRng } from './random.js';

let nextUnitSerial = 1;

export function makeUnit(side, cls, name, x, y) {
  const table = side === 'hero' ? HERO_CLASSES : FOE_CLASSES;
  const c = table[cls];
  return {
    serial: nextUnitSerial++,
    side, cls, name,
    title: c.title, weapon: c.weapon,
    x, y,
    hp: c.hp, maxHp: c.hp,
    atk: c.atk, def: c.def, move: c.move,
    range: c.range, acc: c.acc, crit: c.crit, evade: c.evade,
    skill: c.skill || null, skillName: c.skillName || null,
    skillCdMax: c.skillCd || 0, skillCd: 0,
    shield: 0, burn: 0, stunned: false,
    moved: false, acted: false, alive: true,
    // Render-only position (pixels in tile units); logic uses x/y.
    px: x, py: y, facing: side === 'hero' ? 1 : -1, flash: 0, lunge: 0,
  };
}

export function createBattle(mission, seed = 20261214) {
  nextUnitSerial = 1;
  const units = [];
  mission.heroes.forEach(([x, y], i) => {
    const r = HERO_ROSTER[i];
    units.push(makeUnit('hero', r.cls, r.name, x, y));
  });
  for (const f of mission.foes) {
    units.push(makeUnit('foe', f.cls, FOE_CLASSES[f.cls].title, f.at[0], f.at[1]));
  }
  return {
    mission,
    grid: mission.grid.map((row) => row.split('')),
    units,
    turn: 1,
    phase: 'hero', // 'hero' | 'foe' | 'won' | 'lost'
    kindled: 0,
    rng: makeRng(seed),
    log: [],
    stats: { dealt: 0, taken: 0, kills: 0, falls: 0 },
  };
}

export function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

export function terrainAt(state, x, y) {
  return inBounds(x, y) ? state.grid[y][x] : 'r';
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (side === undefined || u.side === side));
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ turn: state.turn, text, kind });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}
