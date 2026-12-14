// Screenshot scenes: ?shot=cover|forecast|skill|victory poses a real
// mid-battle state of the actual game so captures show true gameplay —
// movement overlays, target brackets, forecasts and the victory rating.

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  unit.facing = unit.side === 'hero' ? 1 : -1;
}

function byName(state, name) {
  return state.units.find((u) => u.name === name);
}
function foesOf(state, cls) {
  return state.units.filter((u) => u.side === 'foe' && u.cls === cls);
}

export function applyShotScene(name, api) {
  const { game, startMission, selectHero, refreshHud, showEndScreen } = api;

  if (name === 'cover') {
    // Mission II, turn 4: Sira on the crag lining up a shot, Kael holding
    // the brazier, forecast open against the brute.
    startMission(1);
    const s = game.state;
    s.turn = 4;
    s.kindled = 1;
    place(byName(s, 'Kael'), 4, 6, 26);
    byName(s, 'Kael').shield = 8;
    place(byName(s, 'Sira'), 2, 6, 22);
    place(byName(s, 'Vesk'), 3, 4, 17);
    place(byName(s, 'Ona'), 2, 5, 24);
    const [huskA, huskB] = foesOf(s, 'husk');
    const [spitA, spitB] = foesOf(s, 'spitter');
    place(huskA, 6, 5, 14);
    place(huskB, 8, 7, 20);
    place(foesOf(s, 'shade')[0], 6, 3, 11);
    foesOf(s, 'shade')[0].burn = 2;
    place(spitA, 8, 4, 16);
    place(foesOf(s, 'brute')[0], 5, 6, 29);
    place(spitB, 9, 6, 12);
    s.log = [
      { turn: 3, text: 'Kael raises the Aegis Wall.', kind: 'good' },
      { turn: 3, text: 'Sira hits Pale Shade for 8 — CRITICAL!', kind: 'good' },
      { turn: 3, text: 'The brazier flares! Kindled 1/3.', kind: 'good' },
      { turn: 4, text: 'Slag Brute hits Kael for 5 (8 absorbed by shield).', kind: 'bad' },
      { turn: 4, text: 'Vesk calls the Chain Gale!', kind: 'good' },
    ];
    game.banner = null;
    selectHero(byName(s, 'Sira'), { sound: false });
    game.hover = [5, 6];
    game.cursor = [5, 6];
    refreshHud();
  } else if (name === 'forecast') {
    // Mission III: Vesk forecasts Chain Gale range on the Tyrant himself.
    startMission(2);
    const s = game.state;
    s.turn = 6;
    place(byName(s, 'Kael'), 7, 2, 21);
    byName(s, 'Kael').shield = 5;
    place(byName(s, 'Sira'), 5, 1, 22);
    place(byName(s, 'Vesk'), 8, 1, 15);
    place(byName(s, 'Ona'), 6, 4, 19);
    place(foesOf(s, 'tyrant')[0], 10, 1, 31);
    place(foesOf(s, 'brute')[0], 8, 4, 22);
    foesOf(s, 'brute')[0].burn = 1;
    place(foesOf(s, 'shade')[0], 9, 6, 17);
    place(foesOf(s, 'spitter')[0], 10, 3, 9);
    place(foesOf(s, 'husk')[0], 7, 7, 13);
    s.log = [
      { turn: 5, text: 'The Ashen Tyrant erupts in cinders!', kind: 'bad' },
      { turn: 5, text: 'Ona mends Kael for 12 HP.', kind: 'good' },
      { turn: 5, text: 'Sira hits Cinder Spitter for 9.', kind: 'good' },
      { turn: 6, text: 'Slag Brute burns for 3.', kind: 'good' },
    ];
    game.banner = null;
    selectHero(byName(s, 'Vesk'), { sound: false });
    game.hover = [10, 1];
    game.cursor = [10, 1];
    refreshHud();
  } else if (name === 'skill') {
    // Mission I: Sira's Ember Volley targeting, threat overlay on.
    startMission(0);
    const s = game.state;
    s.turn = 3;
    place(byName(s, 'Kael'), 6, 3, 24);
    place(byName(s, 'Sira'), 6, 4, 22);
    place(byName(s, 'Vesk'), 4, 5, 21);
    place(byName(s, 'Ona'), 5, 6, 20);
    const husks = foesOf(s, 'husk');
    place(husks[0], 8, 3, 15);
    place(husks[1], 8, 4, 20);
    place(husks[2], 8, 6, 12);
    const [spitA, spitB] = foesOf(s, 'spitter');
    place(spitA, 9, 4, 16);
    place(spitB, 10, 2, 16);
    place(foesOf(s, 'shade')[0], 7, 1, 17);
    s.log = [
      { turn: 2, text: 'Kael hits Ash Husk for 8.', kind: 'good' },
      { turn: 2, text: 'Cinder Spitter attacks Ona — miss (84% to hit).', kind: 'miss' },
      { turn: 3, text: 'The bridge is ours. Push across!', kind: 'info' },
    ];
    game.banner = null;
    selectHero(byName(s, 'Sira'), { sound: false });
    game.mode = 'skill';
    game.hover = [8, 4];
    game.cursor = [8, 4];
    refreshHud();
  } else if (name === 'victory') {
    startMission(0);
    const s = game.state;
    s.turn = 5;
    s.phase = 'won';
    s.stats = { dealt: 118, taken: 34, kills: 6, falls: 0 };
    place(byName(s, 'Kael'), 8, 3, 24);
    place(byName(s, 'Sira'), 7, 4, 19);
    place(byName(s, 'Vesk'), 7, 5, 16);
    place(byName(s, 'Ona'), 6, 4, 22);
    for (const foe of s.units.filter((u) => u.side === 'foe')) {
      foe.alive = false; foe.hp = 0; foe.px = -10; foe.py = -10;
    }
    game.banner = null;
    game.selected = null;
    refreshHud();
    showEndScreen('won');
  }
}
