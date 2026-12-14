// The three campaign missions of Ember Banner.
// Terrain legend (see config.js): . plain  f cinderwood  h high crag
// r ruined wall  v ember vent  w ashwater  b bridge  s brazier shrine

export const MISSIONS = [
  {
    id: 'ford',
    name: 'Mission I — The Ashen Ford',
    objective: 'Rout the Ashen Court: defeat every enemy.',
    kind: 'rout',
    par: 6,
    intro: 'The Court\u2019s husks hold the bridge over the ashwater. '
      + 'Take the crags for height, use the cinderwood for cover, and break them.',
    grid: [
      '....ff...hh.',
      '..f....w..h.',
      '....f..w....',
      '.hh....b.f..',
      '....v..w....',
      '..f....w..f.',
      '.h.....w....',
      '....ff.w..h.',
      '......vw....',
    ],
    heroes: [[1, 3], [0, 4], [1, 5], [0, 6]],
    foes: [
      { cls: 'husk', at: [8, 3] },
      { cls: 'husk', at: [9, 5] },
      { cls: 'spitter', at: [10, 4] },
      { cls: 'shade', at: [9, 1] },
      { cls: 'husk', at: [8, 6] },
      { cls: 'spitter', at: [11, 2] },
    ],
    reinforcements: [],
  },
  {
    id: 'braziers',
    name: 'Mission II — Keep the Braziers Lit',
    objective: 'End your turn with a hero on a brazier shrine to kindle it. '
      + 'Kindle 3 times before turn 13 ends.',
    kind: 'kindle',
    kindleGoal: 3,
    turnLimit: 12,
    par: 8,
    intro: 'Two braziers guard the old road. Stand on a shrine when your turn '
      + 'ends to kindle it — but the Court will rush whoever dares.',
    grid: [
      '..f....ff...',
      '....rr......',
      '.h..r..s..f.',
      '....r.......',
      '..f....vv...',
      '.......r....',
      '.f..s..r..h.',
      '......rr....',
      '...ff....f..',
    ],
    heroes: [[1, 4], [0, 3], [1, 6], [0, 5]],
    foes: [
      { cls: 'husk', at: [8, 2] },
      { cls: 'shade', at: [9, 4] },
      { cls: 'spitter', at: [10, 3] },
      { cls: 'husk', at: [6, 6] },
      { cls: 'brute', at: [9, 6] },
      { cls: 'spitter', at: [11, 5] },
    ],
    reinforcements: [
      { turn: 4, foes: [{ cls: 'shade', at: [11, 0] }, { cls: 'husk', at: [11, 8] }] },
    ],
  },
  {
    id: 'tyrant',
    name: 'Mission III — The Ashen Tyrant',
    objective: 'Defeat the Ashen Tyrant. His court need not fall with him.',
    kind: 'boss',
    par: 9,
    intro: 'The Tyrant waits on the crags above the vents, crowned in cinders. '
      + 'His eruption scorches everyone standing close — spread out, and strike together.',
    grid: [
      '....ff..hh..',
      '..f.....hh..',
      '....rr......',
      '.h..r..v..f.',
      '....v....h..',
      '..f...rr....',
      '.h....r..f..',
      '....v.......',
      '...ff....hh.',
    ],
    heroes: [[1, 3], [0, 4], [1, 5], [0, 6]],
    foes: [
      { cls: 'tyrant', at: [9, 1] },
      { cls: 'brute', at: [8, 3] },
      { cls: 'shade', at: [9, 5] },
      { cls: 'spitter', at: [10, 2] },
      { cls: 'husk', at: [7, 6] },
    ],
    reinforcements: [
      { turn: 4, foes: [{ cls: 'shade', at: [11, 8] }] },
    ],
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
