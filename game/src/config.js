// Ember Banner — tuning constants, terrain table and unit class table.
// Everything balance-related lives here so the rules layer stays arithmetic.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;

// Terrain codes used by the map strings in maps.js.
//   moveCost  movement points to enter (Infinity = impassable)
//   cover     hit-chance penalty for a defender standing here
//   high      attacker standing here gains hit + damage
//   hazard    damage taken by a unit that ends its side's turn here
export const TERRAIN = {
  '.': { name: 'Ember plain', moveCost: 1, cover: 0, high: false, hazard: 0 },
  'f': { name: 'Cinderwood', moveCost: 2, cover: 20, high: false, hazard: 0 },
  'h': { name: 'High crag', moveCost: 2, cover: 0, high: true, hazard: 0 },
  'r': { name: 'Ruined wall', moveCost: Infinity, cover: 0, high: false, hazard: 0 },
  'v': { name: 'Ember vent', moveCost: 1, cover: 0, high: false, hazard: 3 },
  'w': { name: 'Ashwater', moveCost: Infinity, cover: 0, high: false, hazard: 0 },
  'b': { name: 'Stone bridge', moveCost: 1, cover: 0, high: false, hazard: 0 },
  's': { name: 'Brazier shrine', moveCost: 1, cover: 10, high: false, hazard: 0 },
};

export const HIGH_HIT_BONUS = 12;
export const HIGH_DMG_BONUS = 1;
export const SUPPORT_HIT_BONUS = 10; // an ally of the attacker stands beside the target
export const COUNTER_DMG_FACTOR = 0.7;
export const BURN_DAMAGE = 3;

// Player classes. range is [min, max] in Manhattan tiles.
export const HERO_CLASSES = {
  warden: {
    title: 'Warden', weapon: 'Emberbrand sword', hp: 32, atk: 10, def: 4,
    move: 4, range: [1, 1], acc: 92, crit: 10, evade: 0,
    skill: 'aegis', skillName: 'Aegis Wall', skillCd: 3,
    skillText: 'Gain 8 shield; adjacent allies gain 5 shield.',
    blurb: 'A shield-bearer of the Banner. Holds the line so others can strike.',
  },
  cinderbow: {
    title: 'Cinderbow', weapon: 'Cinder longbow', hp: 22, atk: 9, def: 2,
    move: 5, range: [2, 3], acc: 88, crit: 18, evade: 8,
    skill: 'volley', skillName: 'Ember Volley', skillCd: 3,
    skillText: 'Rain fire on a tile and its neighbours: 6 damage and Burn.',
    blurb: 'Looses burning shafts from the crags. Deadly at range, fragile up close.',
  },
  stormcaller: {
    title: 'Stormcaller', weapon: 'Gale focus', hp: 21, atk: 11, def: 1,
    move: 4, range: [1, 2], acc: 90, crit: 12, evade: 5,
    skill: 'chain', skillName: 'Chain Gale', skillCd: 3,
    skillText: 'Lightning arcs to a foe and the nearest foe beside it; may Stun.',
    blurb: 'Bends the ash-storms. Her gales leave enemies reeling and exposed.',
  },
  mender: {
    title: 'Mender', weapon: 'Pilgrim staff', hp: 24, atk: 7, def: 2,
    move: 5, range: [1, 2], acc: 90, crit: 8, evade: 5,
    skill: 'mend', skillName: 'Kindled Mend', skillCd: 2,
    skillText: 'Restore 14 HP to an ally within 3 tiles and cleanse Burn.',
    blurb: 'Keeps the embers of the fallen kindled. The squad endures through her.',
  },
};

// Enemy classes of the Ashen Court.
export const FOE_CLASSES = {
  husk: {
    title: 'Ash Husk', weapon: 'Rust cleaver', hp: 20, atk: 8, def: 2,
    move: 4, range: [1, 1], acc: 86, crit: 8, evade: 0,
    blurb: 'A hollow soldier of ash, driven by a cold ember.',
  },
  spitter: {
    title: 'Cinder Spitter', weapon: 'Slag spit', hp: 16, atk: 8, def: 1,
    move: 4, range: [2, 2], acc: 84, crit: 10, evade: 6,
    blurb: 'Hurls molten slag from behind the husks.',
  },
  brute: {
    title: 'Slag Brute', weapon: 'Obsidian maul', hp: 32, atk: 11, def: 4,
    move: 3, range: [1, 1], acc: 84, crit: 12, evade: 0,
    blurb: 'Slow, vast, and very hard to move.',
  },
  shade: {
    title: 'Pale Shade', weapon: 'Glass knives', hp: 17, atk: 9, def: 1,
    move: 6, range: [1, 1], acc: 90, crit: 22, evade: 18,
    blurb: 'It slips through cinderwood like smoke through fingers.',
  },
  tyrant: {
    title: 'The Ashen Tyrant', weapon: 'Crown of cinders', hp: 38, atk: 12, def: 3,
    move: 4, range: [1, 2], acc: 88, crit: 15, evade: 4,
    skill: 'eruption', skillName: 'Eruption', skillCd: 3,
    blurb: 'Once a banner-lord; now the ash wears his crown.',
  },
};

export const HERO_ROSTER = [
  { id: 'kael', name: 'Kael', cls: 'warden' },
  { id: 'sira', name: 'Sira', cls: 'cinderbow' },
  { id: 'vesk', name: 'Vesk', cls: 'stormcaller' },
  { id: 'ona', name: 'Ona', cls: 'mender' },
];

export const STATUS_INFO = {
  burn: { label: 'Burn', color: '#ff7a33', text: 'Takes 3 damage at the start of its side\u2019s turn.' },
  stun: { label: 'Stun', color: '#ffd94d', text: 'Cannot act on its next turn.' },
  shield: { label: 'Shield', color: '#7fd4ff', text: 'Absorbs damage before HP.' },
};
