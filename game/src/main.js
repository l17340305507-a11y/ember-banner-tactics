// Ember Banner controller: screens, selection, movement and attack flow,
// animated enemy phase, mission progression and the render loop.

import { COLS, ROWS } from './config.js';
import { MISSIONS } from './maps.js';
import {
  createBattle, unitAt, livingUnits, manhattan, pushLog, makeUnit,
} from './state.js';
import {
  reachableTiles, attackTilesFrom, canAttackFrom, forecastExchange,
  performAttack, performSkill, skillReady, skillTargets, beginSideTurn,
  endSideTurnHazards, checkKindle, battleOutcome, missionRating,
  threatTiles, tileKey,
} from './rules.js';
import { planFoeAction, foeActivationOrder } from './ai.js';
import { drawBoard } from './render.js';
import { turnOrderHtml, unitCardHtml, forecastHtml, skillCardHtml, logHtml, objectiveHtml, esc } from './hud.js';
import { attachInput, tileCenterPx } from './input.js';
import { initAudio, toggleMute, isMuted, sfx } from './audio.js';
import { applyShotScene } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'title',
  missionIndex: 0,
  state: null,
  selected: null, // hero currently commanded
  inspected: null, // unit shown in the card (may be a foe)
  mode: 'idle', // 'idle' | 'attack' | 'skill'
  moveTiles: null,
  hover: null,
  cursor: [1, 4],
  cursorVisible: false,
  threatOn: false,
  threat: null,
  effects: [],
  banner: null,
  busy: false,
  undo: null,
  unlocked: 1,
  grades: {},
  shotMode: false,
};

try {
  const saved = JSON.parse(localStorage.getItem('ember-banner-progress') || '{}');
  if (saved.unlocked) game.unlocked = Math.min(MISSIONS.length, saved.unlocked);
  if (saved.grades) game.grades = saved.grades;
} catch { /* storage unavailable: play without persistence */ }

function saveProgress() {
  try {
    localStorage.setItem('ember-banner-progress', JSON.stringify({
      unlocked: game.unlocked, grades: game.grades,
    }));
  } catch { /* ignore */ }
}

// --- small async helpers --------------------------------------------------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function tween(dur, step) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      step(t);
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

function addEffect(effect) {
  effect.born = performance.now();
  game.effects.push(effect);
}

function floatText(unit, text, color, size = 19) {
  const [x, y] = tileCenterPx(unit.px, unit.py);
  addEffect({ kind: 'floatText', x, y: y - 34, text, color, size, dur: 1050 });
}

function burstAt(unit, colors, count = 16) {
  const [x, y] = tileCenterPx(unit.px, unit.py);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.35 + Math.random() * 0.85;
    particles.push({
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.35,
      r: 2 + Math.random() * 3.2, color: colors[i % colors.length],
    });
  }
  addEffect({ kind: 'burst', x, y: y - 6, particles, dur: 620 });
}

function ringAt(unit, color, radius = 42) {
  const [x, y] = tileCenterPx(unit.px, unit.py);
  addEffect({ kind: 'ring', x, y: y + 8, color, radius, dur: 560 });
}

function showBanner(text, sub, color) {
  game.banner = { text, sub, color, born: performance.now(), dur: 1500 };
}

// --- selection and overlays ----------------------------------------------

function refreshMoveTiles() {
  const { state, selected } = game;
  if (state && selected && state.phase === 'hero' && !selected.moved && !game.busy) {
    game.moveTiles = reachableTiles(state, selected);
  } else {
    game.moveTiles = null;
  }
}

function currentTargets() {
  const { state, selected, mode } = game;
  if (!state || !selected || selected.acted || state.phase !== 'hero' || game.busy) return [];
  if (mode === 'skill') return skillTargets(state, selected);
  return livingUnits(state, 'foe').filter((f) => canAttackFrom(selected, selected.x, selected.y, f));
}

function selectHero(unit, { sound = true } = {}) {
  game.selected = unit;
  game.inspected = unit;
  game.mode = 'idle';
  if (unit) {
    game.cursor = [unit.x, unit.y];
    if (sound) sfx.select();
  }
  refreshMoveTiles();
  refreshHud();
}

function nextUnfinishedHero(after = null) {
  const heroes = livingUnits(game.state, 'hero').filter((h) => !(h.moved && h.acted));
  if (!heroes.length) return null;
  if (!after) return heroes[0];
  const idx = heroes.findIndex((h) => h.serial > after.serial);
  return idx >= 0 ? heroes[idx] : heroes[0];
}

function refreshThreat() {
  game.threat = game.threatOn && game.state ? threatTiles(game.state) : null;
}

// --- HUD ------------------------------------------------------------------

let lastHud = {};
function setHtml(id, html) {
  if (lastHud[id] !== html) {
    lastHud[id] = html;
    $(id).innerHTML = html;
  }
}

function hoverForecast() {
  const { state, selected, hover } = game;
  if (!state || !selected || !hover || selected.acted || state.phase !== 'hero') return '';
  if (game.mode === 'skill') return skillCardHtml(selected);
  const foe = unitAt(state, hover[0], hover[1]);
  if (!foe || foe.side !== 'foe') return '';
  if (!canAttackFrom(selected, selected.x, selected.y, foe)) return '';
  return forecastHtml(selected, foe, forecastExchange(state, selected, foe));
}

function refreshHud() {
  const { state } = game;
  if (!state) return;
  $('mission-name').textContent = state.mission.name;
  const badge = $('turn-badge');
  const phaseText = state.phase === 'hero' ? 'Your move'
    : state.phase === 'foe' ? 'Enemy turn' : state.phase === 'won' ? 'Victory' : 'Defeat';
  badge.textContent = `Turn ${state.turn} · ${phaseText}`;
  badge.classList.toggle('foe', state.phase === 'foe');
  setHtml('objective', objectiveHtml(state));
  setHtml('turn-order', turnOrderHtml(state, game.selected));
  setHtml('unit-card', unitCardHtml(state, game.inspected || game.selected));
  setHtml('forecast', hoverForecast());
  setHtml('log', logHtml(state));
  const sel = game.selected;
  const canAct = Boolean(sel && state.phase === 'hero' && !game.busy && !sel.acted);
  const atkBtn = $('act-attack');
  atkBtn.disabled = !canAct || !livingUnits(state, 'foe')
    .some((f) => canAttackFrom(sel, sel.x, sel.y, f));
  atkBtn.classList.toggle('active', game.mode === 'attack');
  const skillBtn = $('act-skill');
  skillBtn.innerHTML = sel && sel.skill
    ? `${esc(sel.skillName)}<small>2 · ${sel.skillCd > 0 ? `cooldown ${sel.skillCd}` : 'ready'}</small>`
    : 'Skill<small>2</small>';
  skillBtn.disabled = !canAct || !skillReady(sel) || skillTargets(state, sel).length === 0;
  skillBtn.classList.toggle('active', game.mode === 'skill');
  $('act-wait').disabled = !(sel && state.phase === 'hero' && !game.busy
    && !(sel.moved && sel.acted));
  $('act-undo').disabled = !(game.undo && state.phase === 'hero' && !game.busy);
  $('end-turn').disabled = state.phase !== 'hero' || game.busy;
  $('btn-threat').textContent = game.threatOn ? 'Threat on' : 'Threat';
}

// --- combat animation -----------------------------------------------------

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    unit.facing = x1 > x0 ? 1 : x1 < x0 ? -1 : unit.facing;
    sfx.step();
    await tween(105, (t) => {
      unit.px = x0 + (x1 - x0) * t;
      unit.py = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 0.06;
    });
  }
  unit.px = unit.x;
  unit.py = unit.y;
}

function weaponSound(unit) {
  if (unit.cls === 'cinderbow' || unit.cls === 'spitter') sfx.bow();
  else if (unit.cls === 'stormcaller' || unit.cls === 'tyrant') sfx.zap();
  else if (unit.cls === 'mender') sfx.heal();
  else sfx.sword();
}

async function animateDeath(unit) {
  sfx.death();
  burstAt(unit, unit.side === 'hero' ? ['#ffe9a8', '#f2c14e', '#fff'] : ['#8a8296', '#ff8c42', '#4a4450'], 22);
  await tween(520, (t) => { unit.deathT = t; });
  delete unit.deathT;
  unit.px = -10; unit.py = -10;
}

async function animateEvents(events) {
  for (const e of events) {
    if (e.type === 'strike') {
      const { attacker, defender } = e;
      attacker.facing = defender.x >= attacker.x ? 1 : -1;
      const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
      weaponSound(attacker);
      if (dist > 1) {
        const [x0, y0] = tileCenterPx(attacker.px, attacker.py);
        const [x1, y1] = tileCenterPx(defender.px, defender.py);
        addEffect({
          kind: 'projectile', x0, y0: y0 - 18, x1, y1: y1 - 14,
          arc: 30, dur: 300, color: attacker.side === 'hero' ? '#ffb347' : '#ff7a66',
        });
        await wait(300);
      } else {
        await tween(240, (t) => { attacker.lunge = t; });
        attacker.lunge = 0;
        const [x, y] = tileCenterPx(defender.px, defender.py);
        addEffect({ kind: 'slash', x, y: y - 8, color: '#ffffff', dur: 260 });
      }
      if (!e.hit) {
        sfx.miss();
        floatText(defender, 'MISS', '#b8c4e8', 17);
        await wait(340);
      } else {
        defender.flash = 1;
        if (e.crit) sfx.crit(); else sfx.hit();
        burstAt(defender, ['#ffb347', '#ff7a33', '#ffe9a8'], e.crit ? 22 : 13);
        floatText(defender, e.crit ? `${e.dealt} CRIT!` : `-${e.dealt}`,
          defender.side === 'hero' ? '#ff9d8a' : '#ffd94d', e.crit ? 24 : 20);
        if (e.absorbed) floatText(defender, `shield -${e.absorbed}`, '#7fd4ff', 14);
        await wait(420);
        defender.flash = 0;
        if (e.died) await animateDeath(defender);
      }
    } else if (e.type === 'shield') {
      sfx.shield();
      ringAt(e.unit, '#7fd4ff');
      floatText(e.unit, `+${e.amount} shield`, '#7fd4ff', 16);
      await wait(360);
    } else if (e.type === 'heal') {
      sfx.heal();
      ringAt(e.unit, '#7fe8a8');
      burstAt(e.unit, ['#7fe8a8', '#fff3c4'], 14);
      floatText(e.unit, `+${e.amount} HP`, '#7fe8a8', 19);
      await wait(460);
    } else if (e.type === 'burnHit') {
      sfx.fire();
      burstAt(e.defender, ['#ff7a33', '#ffb347', '#e5484d'], 20);
      floatText(e.defender, `-${e.dealt} burn`, '#ff9d5c', 18);
      e.defender.flash = 1;
      await wait(400);
      e.defender.flash = 0;
      if (e.died) await animateDeath(e.defender);
    } else if (e.type === 'zap') {
      sfx.zap();
      const [x0, y0] = tileCenterPx(e.attacker.px, e.attacker.py);
      const [x1, y1] = tileCenterPx(e.defender.px, e.defender.py);
      addEffect({ kind: 'bolt', x0, y0: y0 - 30, x1, y1: y1 - 14, dur: 380, seed: e.defender.serial * 7 });
      burstAt(e.defender, ['#bdefff', '#7fd4ff', '#fff'], 14);
      floatText(e.defender, `-${e.dealt}`, '#bdefff', 19);
      if (e.stunned) floatText(e.defender, 'STUNNED', '#ffd94d', 16);
      await wait(440);
      if (e.died) await animateDeath(e.defender);
    } else if (e.type === 'burnTick') {
      sfx.fire();
      burstAt(e.unit, ['#ff7a33', '#ffb347'], 10);
      floatText(e.unit, `-${e.dealt} burn`, '#ff9d5c', 16);
      await wait(380);
      if (e.died) await animateDeath(e.unit);
    } else if (e.type === 'stunSkip') {
      floatText(e.unit, 'STUNNED', '#ffd94d', 17);
      await wait(420);
    }
    refreshHud();
  }
}

// --- player actions -------------------------------------------------------

async function heroMove(unit, node) {
  game.busy = true;
  game.undo = { unit, x: unit.x, y: unit.y };
  unit.x = node.x;
  unit.y = node.y;
  unit.moved = true;
  refreshMoveTiles();
  refreshHud();
  await animateMove(unit, node.path);
  game.busy = false;
  refreshMoveTiles();
  refreshThreat();
  refreshHud();
}

async function heroAttack(unit, foe) {
  game.busy = true;
  game.mode = 'idle';
  game.undo = null;
  const events = performAttack(game.state, unit, foe);
  refreshHud();
  await animateEvents(events);
  game.busy = false;
  await afterHeroAction(unit);
}

async function heroSkill(unit, target) {
  game.busy = true;
  game.mode = 'idle';
  game.undo = null;
  const events = performSkill(game.state, unit, target);
  refreshHud();
  await animateEvents(events);
  game.busy = false;
  await afterHeroAction(unit);
}

async function afterHeroAction(unit) {
  refreshThreat();
  if (checkOutcome()) return;
  if (unit.alive && !(unit.moved && unit.acted)) {
    selectHero(unit, { sound: false });
  } else {
    const next = nextUnfinishedHero(unit);
    if (next) selectHero(next, { sound: false });
    else {
      game.selected = null;
      refreshMoveTiles();
      refreshHud();
      pushLog(game.state, 'All heroes have acted — end the turn when ready.', 'info');
      refreshHud();
    }
  }
}

function onTile(x, y) {
  initAudio();
  const { state } = game;
  if (!state || game.screen !== 'battle' || game.busy || state.phase !== 'hero') return;
  game.cursor = [x, y];
  const clicked = unitAt(state, x, y);
  const sel = game.selected;

  if (sel && game.mode === 'skill' && !sel.acted) {
    const targets = skillTargets(state, sel);
    const target = targets.find((t) => t.x === x && t.y === y);
    if (target) { heroSkill(sel, target); return; }
  }
  if (sel && !sel.acted && clicked && clicked.side === 'foe'
    && canAttackFrom(sel, sel.x, sel.y, clicked)) {
    heroAttack(sel, clicked);
    return;
  }
  if (clicked && clicked.side === 'hero') {
    selectHero(clicked);
    return;
  }
  if (sel && !sel.moved && game.moveTiles && game.moveTiles.has(tileKey(x, y))) {
    const node = game.moveTiles.get(tileKey(x, y));
    if (node.cost > 0) { heroMove(sel, node); return; }
  }
  if (clicked) {
    game.inspected = clicked;
    sfx.ui();
    refreshHud();
    return;
  }
  game.mode = 'idle';
  refreshHud();
}

function onHover(x, y) {
  game.hover = [x, y];
  if (!game.cursorVisible) game.cursor = [x, y];
  refreshHud();
}

function onCancel() {
  if (game.mode !== 'idle') {
    game.mode = 'idle';
    refreshHud();
  }
}

function command(name) {
  initAudio();
  const { state } = game;
  if (name === 'help') { toggleHelp(); return; }
  if (name === 'sound') { updateSoundButton(); return; }
  if (!state || game.screen !== 'battle' || game.busy || state.phase !== 'hero') return;
  if (name === 'nextHero') {
    const next = nextUnfinishedHero(game.selected);
    if (next) selectHero(next);
  } else if (name === 'confirm') {
    onTile(game.cursor[0], game.cursor[1]);
  } else if (name === 'endTurn') {
    endHeroTurn();
  } else if (name === 'threat') {
    game.threatOn = !game.threatOn;
    refreshThreat();
    sfx.ui();
    refreshHud();
  } else if (name === 'undo') {
    undoMove();
  } else if (name === 'attackMode') {
    const sel = game.selected;
    if (sel && !sel.acted && livingUnits(state, 'foe')
      .some((f) => canAttackFrom(sel, sel.x, sel.y, f))) {
      game.mode = game.mode === 'attack' ? 'idle' : 'attack';
      sfx.ui();
      refreshHud();
    } else sfx.error();
  } else if (name === 'skillMode') {
    const sel = game.selected;
    if (sel && skillReady(sel) && skillTargets(state, sel).length) {
      if (sel.skill === 'aegis') { heroSkill(sel, sel); return; }
      game.mode = game.mode === 'skill' ? 'idle' : 'skill';
      sfx.ui();
      refreshHud();
    } else sfx.error();
  } else if (name === 'wait') {
    const sel = game.selected;
    if (sel && !(sel.moved && sel.acted)) {
      sel.moved = true;
      sel.acted = true;
      game.undo = null;
      pushLog(state, `${sel.name} waits.`, 'info');
      sfx.ui();
      afterHeroAction(sel);
    }
  }
}

function undoMove() {
  const { undo, state } = game;
  if (!undo || game.busy || state.phase !== 'hero') return;
  const { unit, x, y } = undo;
  if (unit.acted) return;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  unit.moved = false;
  game.undo = null;
  selectHero(unit, { sound: false });
  sfx.ui();
}

// --- turn flow ------------------------------------------------------------

async function endHeroTurn() {
  const { state } = game;
  if (game.busy || state.phase !== 'hero') return;
  game.busy = true;
  game.mode = 'idle';
  game.undo = null;
  game.selected = null;
  refreshMoveTiles();
  refreshHud();

  const hazards = endSideTurnHazards(state, 'hero');
  if (hazards.length) await animateEvents(hazards);
  const gained = checkKindle(state);
  if (gained > 0) {
    sfx.kindle();
    for (const hero of livingUnits(state, 'hero')) {
      if (state.grid[hero.y][hero.x] === 's') ringAt(hero, '#ffb347', 52);
    }
    await wait(520);
  }
  refreshHud();
  if (checkOutcome()) { game.busy = false; return; }

  state.phase = 'foe';
  showBanner('ENEMY TURN', 'The Ashen Court advances', '#ff9d8a');
  sfx.foeTurn();
  refreshHud();
  await wait(950);

  const ticks = beginSideTurn(state, 'foe');
  if (ticks.length) await animateEvents(ticks);
  if (checkOutcome()) { game.busy = false; return; }

  for (const foe of foeActivationOrder(state)) {
    if (!foe.alive) continue;
    if (livingUnits(state, 'hero').length === 0) break;
    game.inspected = foe;
    refreshHud();
    const plan = planFoeAction(state, foe);
    if (!plan) continue;
    if (plan.dest[0] !== foe.x || plan.dest[1] !== foe.y) {
      foe.x = plan.dest[0];
      foe.y = plan.dest[1];
      await animateMove(foe, plan.path);
    }
    foe.moved = true;
    if (plan.useSkill) {
      await animateEvents(performSkill(state, foe, plan.target));
    } else if (plan.target && plan.target.alive
      && canAttackFrom(foe, foe.x, foe.y, plan.target)) {
      await animateEvents(performAttack(state, foe, plan.target));
    } else {
      foe.acted = true;
    }
    refreshThreat();
    refreshHud();
    if (checkOutcome()) { game.busy = false; return; }
    await wait(160);
  }

  const foeHazards = endSideTurnHazards(state, 'foe');
  if (foeHazards.length) await animateEvents(foeHazards);
  if (checkOutcome()) { game.busy = false; return; }

  state.turn += 1;
  spawnReinforcements();
  state.phase = 'hero';
  showBanner(`TURN ${state.turn}`, 'Your move, banner-lord', '#ffe9a8');
  sfx.turn();
  const heroTicks = beginSideTurn(state, 'hero');
  refreshHud();
  await wait(900);
  if (heroTicks.length) await animateEvents(heroTicks);
  game.busy = false;
  refreshThreat();
  if (checkOutcome()) return;
  const first = nextUnfinishedHero();
  if (first) selectHero(first, { sound: false });
  refreshHud();
}

function spawnReinforcements() {
  const { state } = game;
  for (const wave of state.mission.reinforcements || []) {
    if (wave.turn !== state.turn) continue;
    for (const spec of wave.foes) {
      if (unitAt(state, spec.at[0], spec.at[1])) continue;
      const foe = makeUnit('foe', spec.cls, spec.cls === 'tyrant' ? 'The Ashen Tyrant' : undefined, spec.at[0], spec.at[1]);
      if (!foe.name) foe.name = foe.title;
      state.units.push(foe);
      ringAt(foe, '#ff7a66', 46);
      pushLog(state, `Reinforcements: a ${foe.title} arrives!`, 'bad');
    }
    sfx.foeTurn();
  }
}

function checkOutcome() {
  const { state } = game;
  const outcome = battleOutcome(state);
  if (!outcome) return false;
  state.phase = outcome;
  game.busy = false;
  refreshHud();
  if (!game.shotMode) setTimeout(() => showEndScreen(outcome), 650);
  if (outcome === 'won') sfx.victory(); else sfx.defeat();
  return true;
}

// --- screens --------------------------------------------------------------

function renderMissionList() {
  $('mission-list').innerHTML = MISSIONS.map((m, i) => {
    const locked = i >= game.unlocked;
    const grade = game.grades[m.id];
    return `<button class="mission-btn" data-mission="${i}" ${locked ? 'disabled' : ''}>
      ${grade ? `<span class="m-grade">${grade}</span>` : ''}
      <div class="m-name">${locked ? '&#128274; ' : ''}${esc(m.name)}</div>
      <div class="m-obj">${esc(m.objective)}</div>
    </button>`;
  }).join('');
  for (const btn of document.querySelectorAll('[data-mission]')) {
    btn.addEventListener('click', () => {
      initAudio();
      startMission(Number(btn.dataset.mission));
    });
  }
}

function showTitle() {
  game.screen = 'title';
  renderMissionList();
  $('overlay-title').classList.remove('hidden');
  $('overlay-end').classList.add('hidden');
  $('overlay-help').classList.add('hidden');
}

function startMission(index) {
  game.missionIndex = index;
  game.screen = 'battle';
  game.state = createBattle(MISSIONS[index], 20261214 + index * 977);
  game.effects = [];
  game.undo = null;
  game.mode = 'idle';
  game.busy = false;
  game.threatOn = false;
  game.threat = null;
  $('overlay-title').classList.add('hidden');
  $('overlay-end').classList.add('hidden');
  $('overlay-help').classList.add('hidden');
  pushLog(game.state, MISSIONS[index].intro, 'info');
  showBanner(MISSIONS[index].name.split('—')[1].trim().toUpperCase(),
    MISSIONS[index].objective, '#ffe9a8');
  sfx.turn();
  selectHero(livingUnits(game.state, 'hero')[0], { sound: false });
  refreshHud();
}

function showEndScreen(outcome) {
  const { state } = game;
  const won = outcome === 'won';
  $('end-kicker').textContent = state.mission.name;
  $('end-title').textContent = won ? 'Victory!' : 'The banner falls';
  const rating = missionRating(state);
  $('end-grade').textContent = won ? rating.grade : '—';
  $('end-stats').innerHTML = `
    <span><b>${state.turn}</b>turns</span>
    <span><b>${rating.survivors} / 4</b>heroes standing</span>
    <span><b>${state.stats.kills}</b>enemies felled</span>
    <span><b>${state.stats.dealt}</b>damage dealt</span>`;
  const last = game.missionIndex === MISSIONS.length - 1;
  $('end-text').textContent = won
    ? (last
      ? 'The Tyrant\u2019s crown cools in the ash. Across the kingdom, braziers flare one by one — the Ember Banner flies again.'
      : 'The field is yours. The Court retreats into the ash, but the road ahead still burns.')
    : 'Ash settles over the fallen banner. Regroup, rethink your positioning, and try the mission again.';
  $('btn-next').style.display = won && !last ? '' : 'none';
  if (won) {
    const id = state.mission.id;
    const order = ['C', 'B', 'A', 'S'];
    if (!game.grades[id] || order.indexOf(rating.grade) > order.indexOf(game.grades[id])) {
      game.grades[id] = rating.grade;
    }
    game.unlocked = Math.max(game.unlocked, Math.min(MISSIONS.length, game.missionIndex + 2));
    saveProgress();
  }
  $('overlay-end').classList.remove('hidden');
}

function toggleHelp() {
  $('overlay-help').classList.toggle('hidden');
  sfx.ui();
}

function updateSoundButton() {
  const muted = toggleMute();
  $('btn-sound').textContent = muted ? 'Sound off' : 'Sound on';
}

// --- render loop ----------------------------------------------------------

function frame(now) {
  const { state } = game;
  if (state) {
    const targets = currentTargets();
    const targetTiles = game.mode === 'skill'
      ? targets.map((t) => [t.x, t.y])
      : targets.map((t) => [t.x, t.y]);
    let pathPreview = null;
    if (game.moveTiles && game.hover && game.moveTiles.has(tileKey(game.hover[0], game.hover[1]))) {
      pathPreview = game.moveTiles.get(tileKey(game.hover[0], game.hover[1])).path;
    }
    drawBoard(ctx, {
      state,
      time: now,
      selected: game.selected,
      moveTiles: game.mode === 'skill' ? null : game.moveTiles,
      targetTiles: targetTiles.length ? targetTiles : null,
      threat: game.threat,
      cursor: game.cursorVisible ? game.cursor : game.hover,
      pathPreview,
      effects: game.effects,
      banner: game.banner,
    });
    game.effects = game.effects.filter((e) => now - e.born < e.dur);
  }
  requestAnimationFrame(frame);
}

// --- wiring ---------------------------------------------------------------

attachInput(canvas, {
  onTile,
  onHover,
  onHoverLeave() { game.hover = null; refreshHud(); },
  onCancel,
  onCommand: command,
  onCursor(dx, dy) {
    game.cursorVisible = true;
    game.cursor = [
      Math.max(0, Math.min(COLS - 1, game.cursor[0] + dx)),
      Math.max(0, Math.min(ROWS - 1, game.cursor[1] + dy)),
    ];
    game.hover = game.cursor;
    refreshHud();
  },
});

$('end-turn').addEventListener('click', () => command('endTurn'));
$('act-attack').addEventListener('click', () => command('attackMode'));
$('act-skill').addEventListener('click', () => command('skillMode'));
$('act-wait').addEventListener('click', () => command('wait'));
$('act-undo').addEventListener('click', () => command('undo'));
$('btn-threat').addEventListener('click', () => command('threat'));
$('btn-help').addEventListener('click', () => command('help'));
$('btn-sound').addEventListener('click', () => { initAudio(); updateSoundButton(); });
$('btn-menu').addEventListener('click', () => { initAudio(); sfx.ui(); showTitle(); });
$('btn-how').addEventListener('click', () => { initAudio(); toggleHelp(); });
$('btn-help-close').addEventListener('click', () => { initAudio(); toggleHelp(); });
$('btn-next').addEventListener('click', () => startMission(Math.min(MISSIONS.length - 1, game.missionIndex + 1)));
$('btn-retry').addEventListener('click', () => startMission(game.missionIndex));
$('btn-end-menu').addEventListener('click', showTitle);
if (isMuted()) $('btn-sound').textContent = 'Sound off';

// A backdrop battle behind the title sheet, then mission select.
game.state = createBattle(MISSIONS[1], 424242);
game.selected = livingUnits(game.state, 'hero')[1];
game.inspected = game.selected;
refreshMoveTiles();
refreshHud();
showTitle();
requestAnimationFrame(frame);

// Screenshot scenes (?shot=cover|forecast|skill|victory) pose real states.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.shotMode = true;
  applyShotScene(shot, {
    game, startMission, selectHero, refreshHud, refreshMoveTiles,
    showEndScreen, livingUnits, unitAt,
  });
}

// Exposed for automated play-testing.
window.__emberBanner = { game, startMission, command, onTile };
