// fd13 card data. All creatures and names are originals and all numbers are placeholders.
//
// Creatures: lv (1-4 normal summon, 5-6 one tribute, 7+ two tributes), atk, hp, and keywords:
//   taunt  — the opponent must attack this creature before anything else (including your LP)
//   charge — can attack the turn it's summoned
// `type` is flavor only: it has no effect on damage.
// Spells: played from hand in your main phase. target: 'any' | 'enemyMonster' | none.
// Traps: set face-down, then fire on the opponent's turn when one of their creatures attacks.
// Spell/trap keys are referenced by game.js, so rename them there too if you change them.

var CARDS = {
  // ---- creatures ----
  cindle:         { name: 'Cindle',           kind: 'monster', type: 'Fire',     lv: 2, atk: 1000, hp:  600, text: 'Charge.', charge: true },
  pebbloth:       { name: 'Pebbloth',         kind: 'monster', type: 'Rock',     lv: 3, atk:  400, hp: 1800, text: 'Taunt.', taunt: true },
  finnix:         { name: 'Finnix',           kind: 'monster', type: 'Water',    lv: 4, atk: 1600, hp: 1200 },
  voltfang:       { name: 'Voltfang',         kind: 'monster', type: 'Electric', lv: 4, atk: 1800, hp: 1000 },
  swiftwing:      { name: 'Swiftwing',        kind: 'monster', type: 'Flying',   lv: 4, atk: 1400, hp: 1000, text: 'Charge.', charge: true },
  brambull:       { name: 'Brambull',         kind: 'monster', type: 'Grass',    lv: 4, atk: 1200, hp: 1800, text: 'Taunt.', taunt: true },
  scorchwing:     { name: 'Scorchwing',       kind: 'monster', type: 'Fire',     lv: 5, atk: 2200, hp: 1600 },
  bouldrake:      { name: 'Bouldrake',        kind: 'monster', type: 'Rock',     lv: 6, atk: 1800, hp: 3200, text: 'Taunt.', taunt: true },
  thundrake:      { name: 'Thundrake',        kind: 'monster', type: 'Electric', lv: 6, atk: 2400, hp: 2000, text: 'Charge.', charge: true },
  nocturra:       { name: 'Nocturra',         kind: 'monster', type: 'Dark',     lv: 7, atk: 2800, hp: 2800 },
  solarion:       { name: 'Solarion',         kind: 'monster', type: 'Dragon',   lv: 8, atk: 3000, hp: 3500 },

  // ---- spells ----
  freshInsight:   { name: 'Field Notes',      kind: 'spell', text: 'Draw 2 cards.' },
  fireball:       { name: 'Spark Shot',       kind: 'spell', target: 'any', text: 'Deal 800 damage to any creature or player.' },
  mendingLight:   { name: 'Berry Basket',     kind: 'spell', text: 'Gain 1000 LP and fully heal your creatures.' },
  shatter:        { name: 'Capture Net',      kind: 'spell', target: 'enemyMonster', text: 'Destroy 1 creature your opponent controls.' },
  cataclysm:      { name: 'Quake',            kind: 'spell', text: 'Destroy all creatures on the field.' },
  battleCry:      { name: 'Rally Whistle',    kind: 'spell', text: 'Your creatures gain 500 ATK until end of turn.' },
  rebirth:        { name: 'Revival Herb',     kind: 'spell', text: 'Special Summon the highest-ATK creature from your graveyard.' },

  // ---- traps ----
  wardBarrier:    { name: 'Safeguard',        kind: 'trap', text: 'When an opponent\'s creature attacks: negate the attack.' },
  counterSpike:   { name: 'Snare Pit',        kind: 'trap', text: 'When an opponent\'s creature attacks: destroy it.' },
  mirrorWard:     { name: 'Mirror Coat',      kind: 'trap', text: 'When an opponent\'s creature attacks: deal its ATK as damage to every creature your opponent controls.' }
};

// 40 cards
var DECK_LIST = {
  cindle: 3, pebbloth: 2, finnix: 3, voltfang: 3, swiftwing: 2, brambull: 3,
  scorchwing: 2, bouldrake: 1, thundrake: 2, nocturra: 1, solarion: 1,
  freshInsight: 2, fireball: 3, mendingLight: 1, shatter: 2, cataclysm: 1, battleCry: 2, rebirth: 1,
  wardBarrier: 2, counterSpike: 2, mirrorWard: 1
};

if (typeof module !== "undefined") module.exports = { CARDS: CARDS, DECK_LIST: DECK_LIST };
