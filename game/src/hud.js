// Side-panel HUD: turn order, unit card, damage forecast and battle log.
// Pure string builders; main.js drops the HTML into the panel.

import { TERRAIN, STATUS_INFO } from './config.js';
import { terrainAt, livingUnits } from './state.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function statusChips(unit) {
  const chips = [];
  if (unit.shield > 0) chips.push(`<span class="chip" style="--c:${STATUS_INFO.shield.color}">Shield ${unit.shield}</span>`);
  if (unit.burn > 0) chips.push(`<span class="chip" style="--c:${STATUS_INFO.burn.color}">Burn ${unit.burn}</span>`);
  if (unit.stunned) chips.push(`<span class="chip" style="--c:${STATUS_INFO.stun.color}">Stunned</span>`);
  return chips.join(' ');
}

export function turnOrderHtml(state, selected) {
  const heroes = livingUnits(state, 'hero');
  const foes = livingUnits(state, 'foe');
  const chip = (u) => {
    const done = u.side === 'hero' && state.phase === 'hero' && u.acted && u.moved;
    const cls = ['order-chip', u.side, done ? 'done' : '', selected === u ? 'sel' : ''].join(' ');
    const label = u.side === 'hero' ? u.name : u.title.replace('Ash ', '').replace('Cinder ', '').replace('Pale ', '').replace('Slag ', '');
    return `<span class="${cls}" title="${esc(u.name)} — ${esc(u.title)}">${esc(label)} <b>${u.hp}</b></span>`;
  };
  return `<div class="order-row"><span class="order-label">Banner</span>${heroes.map(chip).join('')}</div>`
    + `<div class="order-row"><span class="order-label foe">Court</span>${foes.map(chip).join('') || '<span class="order-none">none left</span>'}</div>`;
}

export function unitCardHtml(state, unit) {
  if (!unit) {
    return `<div class="card empty">
      <h3>Select a hero</h3>
      <p>Click a blue-ringed hero (or press Tab). Blue tiles are movement,
      red brackets are targets. Hover an enemy for the damage forecast.</p>
      <p class="hint">T threat &nbsp;·&nbsp; E end turn &nbsp;·&nbsp; H help &nbsp;·&nbsp; M sound</p>
    </div>`;
  }
  const terr = TERRAIN[terrainAt(state, unit.x, unit.y)];
  const hpPct = Math.round((unit.hp / unit.maxHp) * 100);
  const skillLine = unit.skill
    ? `<div class="skill-line"><b>${esc(unit.skillName)}</b>${unit.skillCd > 0 ? ` <span class="cd">ready in ${unit.skillCd}</span>` : ' <span class="ready">ready</span>'}</div>`
    : '';
  return `<div class="card ${unit.side}">
    <h3>${esc(unit.name)} <span class="title">${esc(unit.title)}</span></h3>
    <div class="hpbar"><div class="hpfill ${unit.side}" style="width:${hpPct}%"></div>
      <span>HP ${unit.hp} / ${unit.maxHp}${unit.shield ? ` + ${unit.shield} shield` : ''}</span></div>
    <div class="stats">
      <span>ATK <b>${unit.atk}</b></span><span>DEF <b>${unit.def}</b></span>
      <span>MOVE <b>${unit.move}</b></span><span>RANGE <b>${unit.range[0]}–${unit.range[1]}</b></span>
      <span>CRIT <b>${unit.crit}%</b></span><span>EVADE <b>${unit.evade}</b></span>
    </div>
    <div class="weapon">${esc(unit.weapon)} · standing on ${esc(terr.name.toLowerCase())}</div>
    ${skillLine}
    <div class="chips">${statusChips(unit)}</div>
  </div>`;
}

export function forecastHtml(attacker, defender, exchange) {
  if (!exchange) return '';
  const { strike, counter } = exchange;
  const kill = strike.dmg >= defender.hp + defender.shield;
  const counterLine = counter
    ? `<div class="fc-counter">Counter: <b>${counter.dmg}</b> dmg · ${counter.hit}% hit</div>`
    : '<div class="fc-counter safe">No counterattack</div>';
  const reasons = strike.reasons.length
    ? `<div class="fc-reasons">${strike.reasons.map(esc).join(' · ')}</div>` : '';
  return `<div class="card forecast">
    <h3>Forecast</h3>
    <div class="fc-main">${esc(attacker.name)} <span class="arrow">\u2192</span> ${esc(defender.name)}</div>
    <div class="fc-numbers">
      <span class="fc-hit">${strike.hit}%<small>hit</small></span>
      <span class="fc-dmg">${strike.dmg}<small>damage${kill ? ' · LETHAL' : ''}</small></span>
      <span class="fc-crit">${strike.crit}%<small>crit \u00D71.6</small></span>
    </div>
    ${reasons}${counterLine}
    <div class="fc-cta">Click the target to strike</div>
  </div>`;
}

export function logHtml(state) {
  const rows = state.log.slice(-7).map(
    (entry) => `<div class="log-row ${entry.kind}"><span class="log-turn">T${entry.turn}</span>${esc(entry.text)}</div>`,
  );
  return rows.join('') || '<div class="log-row">The banners are raised.</div>';
}

export function objectiveHtml(state) {
  const m = state.mission;
  let progress = '';
  if (m.kind === 'rout') progress = `Enemies left: ${livingUnits(state, 'foe').length}`;
  if (m.kind === 'boss') {
    const boss = livingUnits(state, 'foe').find((f) => f.cls === 'tyrant');
    progress = boss ? `Tyrant HP: ${boss.hp} / ${boss.maxHp}` : 'The Tyrant has fallen';
  }
  if (m.kind === 'kindle') progress = `Kindled ${state.kindled} / ${m.kindleGoal} · deadline turn ${m.turnLimit}`;
  return `<div class="objective"><b>Objective</b> ${esc(m.objective)}<div class="progress">${esc(progress)}</div></div>`;
}

const SKILL_TEXT = {
  aegis: 'Gain 8 shield; adjacent allies gain 5 shield. Shield absorbs damage before HP.',
  volley: 'Rain fire on the target tile and its neighbours: 6 damage and Burn (3 damage a turn) to every foe caught.',
  chain: 'Lightning strikes the target for 8 and arcs to the nearest foe within 2 tiles for 5. Each may be Stunned.',
  mend: 'Restore 14 HP to an ally within 3 tiles and cleanse Burn.',
  eruption: 'Scorch every hero within 2 tiles for 7 damage and Burn.',
};

export function skillCardHtml(unit) {
  if (!unit || !unit.skill) return '';
  return `<div class="card forecast">
    <h3>Skill</h3>
    <div class="fc-main">${esc(unit.skillName)}</div>
    <div class="fc-reasons" style="font-size:14px;line-height:1.45">${esc(SKILL_TEXT[unit.skill] || '')}</div>
    <div class="fc-cta">Click a bracketed target to unleash it</div>
  </div>`;
}
