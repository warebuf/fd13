// fd13 duel engine (no DOM). Yu-Gi-Oh structure with Hearthstone combat.
//
// Turn: draw (the very first turn skips it) → Main 1 → Battle → Main 2 → End.
// Main phase: one normal summon per turn (level 5-6 tributes 1 monster, 7+ tributes 2), play spells, set spells/traps.
// Battle: each monster attacks once per turn, never the turn it was summoned (unless it has Charge). No battle on turn 1.
//   Attacking a monster: both deal their ATK to each other's HP. Damage stays until healed; 0 HP = destroyed.
//   Attacking the player: the ATK comes off their LP. If the defender has a Taunt monster, you must attack a Taunt monster.
// Traps: set face-down; from the opponent's next turn on, one can be flipped when an opponent's monster attacks.
// You lose at 0 LP or when you need to draw from an empty deck.

var START_LP = 8000, START_HAND = 5, HAND_LIMIT = 6, ZONES = 5;
var FIREBALL_DMG = 800, MENDING_LP = 1000, BATTLE_CRY_ATK = 500;

var rng = Math.random;
function shuffle(a){ for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

var nextId = 1;
function buildDeck(){
  var deck = [];
  Object.keys(DECK_LIST).forEach(function(key){ for (var i = 0; i < DECK_LIST[key]; i++) deck.push({ id: nextId++, key: key, card: CARDS[key] }); });
  return shuffle(deck);
}

function createGame(names, aiFlags){
  var g = { turn: 0, current: rng() < 0.5 ? 0 : 1, phase: 'main1', summoned: false, pending: null, winner: null, log: [] };
  g.players = [0, 1].map(function(i){
    return { idx: i, name: names[i], ai: !!aiFlags[i], lp: START_LP, deck: buildDeck(), hand: [], gy: [],
             monsters: new Array(ZONES).fill(null), backrow: new Array(ZONES).fill(null) };
  });
  g.players.forEach(function(p){ for (var i = 0; i < START_HAND; i++) p.hand.push(p.deck.pop()); });
  log(g, g.players[g.current].name + ' goes first.', 'meta');
  startTurn(g);
  return g;
}

function log(g, text, cls){ g.log.push({ text: text, cls: cls || '' }); }
function me(g){ return g.players[g.current]; }
function foe(g){ return g.players[1 - g.current]; }
function atkOf(m){ return Math.max(0, m.card.atk + m.boost); }
function freeZone(arr){ return arr.indexOf(null); }

function startTurn(g){
  g.turn++;
  g.phase = 'main1'; g.summoned = false;
  var p = me(g);
  log(g, '— Turn ' + g.turn + ': ' + p.name + ' —', 'turn');
  p.monsters.forEach(function(m){ if (m) m.attacked = false; });
  if (g.turn > 1) draw(g, p, 1);
}

function draw(g, p, n){
  for (var i = 0; i < n && !g.winner; i++){
    if (!p.deck.length){ log(g, p.name + ' cannot draw — deck out!', 'bad'); return win(g, 1 - p.idx); }
    p.hand.push(p.deck.pop());
  }
}

function win(g, idx){ if (!g.winner){ g.winner = g.players[idx]; log(g, g.winner.name + ' wins the duel!', 'meta'); } }

function damagePlayer(g, p, n){
  if (n <= 0) return;
  p.lp = Math.max(0, p.lp - n);
  log(g, p.name + ' takes ' + n + ' damage (' + p.lp + ' LP).', 'bad');
  if (p.lp === 0) win(g, 1 - p.idx);
}

function damageMonster(g, p, slot, n){
  var m = p.monsters[slot];
  if (!m || n <= 0) return;
  m.hp -= n;
  if (m.hp <= 0) destroy(g, p, slot);
}

function destroy(g, p, slot){
  var m = p.monsters[slot];
  if (!m) return;
  p.monsters[slot] = null;
  p.gy.push({ id: m.id, key: m.key, card: m.card });
  log(g, p.name + '\'s ' + m.card.name + ' is destroyed.', 'bad');
}

function place(g, p, card, verb){
  var slot = freeZone(p.monsters);
  p.monsters[slot] = { id: card.id, key: card.key, card: card.card, hp: card.card.hp, boost: 0,
                       attacked: false, sick: !card.card.charge };
  log(g, p.name + ' ' + verb + ' ' + card.card.name + ' (' + card.card.atk + '/' + card.card.hp + ').', 'act');
}

// ---------------------------------------------------------------- main phase

function isMain(g){ return g.phase === 'main1' || g.phase === 'main2'; }
function tributesFor(card){ return card.lv >= 7 ? 2 : card.lv >= 5 ? 1 : 0; }

// null if the card in hand can be normal summoned right now, otherwise the reason it can't
function summonBlock(g, handIdx){
  var p = me(g), c = p.hand[handIdx];
  if (!c || c.card.kind !== 'monster') return 'not a creature';
  if (!isMain(g)) return 'only in a main phase';
  if (g.summoned) return 'already normal summoned this turn';
  var need = tributesFor(c.card), have = p.monsters.filter(Boolean).length;
  if (have < need) return 'needs ' + need + ' tribute' + (need > 1 ? 's' : '');
  if (need === 0 && have >= ZONES) return 'creature zones full';
  return null;
}

function summon(g, handIdx, tributeSlots){
  var p = me(g), c = p.hand[handIdx], err = summonBlock(g, handIdx);
  if (err) return err;
  tributeSlots = tributeSlots || [];
  if (tributeSlots.length !== tributesFor(c.card) || tributeSlots.some(function(s){ return !p.monsters[s]; })) return 'bad tributes';
  tributeSlots.forEach(function(s){ log(g, p.name + ' tributes ' + p.monsters[s].card.name + '.'); destroyQuiet(p, s); });
  p.hand.splice(handIdx, 1);
  place(g, p, c, 'summons');
  g.summoned = true;
  return null;
}
function destroyQuiet(p, slot){ var m = p.monsters[slot]; p.monsters[slot] = null; p.gy.push({ id: m.id, key: m.key, card: m.card }); }

function setBlock(g, handIdx){
  var p = me(g), c = p.hand[handIdx];
  if (!c || c.card.kind === 'monster') return 'only spells and traps can be set';
  if (!isMain(g)) return 'only in a main phase';
  if (freeZone(p.backrow) < 0) return 'spell & trap zones full';
  return null;
}

function setCard(g, handIdx){
  var p = me(g), err = setBlock(g, handIdx);
  if (err) return err;
  var c = p.hand.splice(handIdx, 1)[0];
  p.backrow[freeZone(p.backrow)] = { id: c.id, key: c.key, card: c.card, setTurn: g.turn };
  log(g, p.name + ' sets a card.', 'act');
  return null;
}

// target: { player: idx, slot: n } — slot -1 means the player themself
function spellBlock(g, card, target){
  var p = me(g), o = foe(g);
  if (card.kind !== 'spell') return 'not a spell';
  if (!isMain(g)) return 'only in a main phase';
  if (card.target === 'enemyMonster' && !o.monsters.some(Boolean)) return 'no target';
  if (card === CARDS.rebirth){
    if (!p.gy.some(function(c){ return c.card.kind === 'monster'; })) return 'no creature in your graveyard';
    if (freeZone(p.monsters) < 0) return 'creature zones full';
  }
  if (target){
    if (card.target === 'enemyMonster' && (target.player !== o.idx || !o.monsters[target.slot])) return 'bad target';
    if (card.target === 'any' && target.slot >= 0 && !g.players[target.player].monsters[target.slot]) return 'bad target';
  } else if (card.target) return 'needs a target';
  return null;
}

// from: 'hand' or 'backrow'
function activateSpell(g, from, idx, target){
  var p = me(g), list = from === 'hand' ? p.hand : p.backrow, c = list[idx];
  if (!c) return 'no card';
  var err = spellBlock(g, c.card, target);
  if (err) return err;
  if (from === 'hand') p.hand.splice(idx, 1); else p.backrow[idx] = null;
  log(g, p.name + ' activates ' + c.card.name + '.', 'act');
  resolveSpell(g, c.key, target);
  p.gy.push({ id: c.id, key: c.key, card: c.card });
  return null;
}

function resolveSpell(g, key, target){
  var p = me(g), o = foe(g);
  if (key === 'freshInsight') draw(g, p, 2);
  else if (key === 'fireball'){
    var tp = g.players[target.player];
    if (target.slot < 0) damagePlayer(g, tp, FIREBALL_DMG);
    else { log(g, tp.monsters[target.slot].card.name + ' takes ' + FIREBALL_DMG + ' damage.'); damageMonster(g, tp, target.slot, FIREBALL_DMG); }
  }
  else if (key === 'mendingLight'){
    p.lp += MENDING_LP;
    p.monsters.forEach(function(m){ if (m) m.hp = m.card.hp; });
    log(g, p.name + ' gains ' + MENDING_LP + ' LP (' + p.lp + ' LP).', 'good');
  }
  else if (key === 'shatter') destroy(g, o, target.slot);
  else if (key === 'cataclysm') g.players.forEach(function(pl){ pl.monsters.forEach(function(m, s){ if (m) destroy(g, pl, s); }); });
  else if (key === 'battleCry') p.monsters.forEach(function(m){ if (m) m.boost += BATTLE_CRY_ATK; });
  else if (key === 'rebirth'){
    var best = -1;
    p.gy.forEach(function(c, i){ if (c.card.kind === 'monster' && (best < 0 || c.card.atk > p.gy[best].card.atk)) best = i; });
    place(g, p, p.gy.splice(best, 1)[0], 'revives');
  }
}

// ---------------------------------------------------------------- battle phase

function toBattle(g){
  if (g.phase !== 'main1') return 'not in main phase 1';
  if (g.turn === 1) return 'no battle on the first turn';
  g.phase = 'battle'; log(g, me(g).name + ' enters the battle phase.', 'meta');
  return null;
}
function toMain2(g){
  if (g.phase !== 'battle' || g.pending) return 'not now';
  g.phase = 'main2';
  return null;
}

function canAttack(g, slot){
  var m = me(g).monsters[slot];
  return g.phase === 'battle' && !g.pending && !g.winner && m && !m.attacked && !m.sick && atkOf(m) > 0;
}

// legal targets for an attack: monster slots of the opponent, and -1 for their LP
function attackTargets(g){
  var o = foe(g), taunts = [], all = [];
  o.monsters.forEach(function(m, s){ if (m){ all.push(s); if (m.card.taunt) taunts.push(s); } });
  return taunts.length ? taunts : all.concat([-1]);
}

function attack(g, slot, target){
  if (!canAttack(g, slot)) return 'that creature can\'t attack';
  if (attackTargets(g).indexOf(target) < 0) return 'illegal target';
  var p = me(g), o = foe(g), m = p.monsters[slot];
  m.attacked = true;
  log(g, m.card.name + ' attacks ' + (target < 0 ? o.name : o.monsters[target].card.name) + '.', 'act');
  var traps = readyTraps(g, o);
  if (!traps.length) return resolveAttack(g, slot, target);
  g.pending = { slot: slot, target: target, traps: traps };
  if (o.ai) respondTrap(g, aiPickTrap(g));
  return null;
}

function readyTraps(g, p){
  var out = [];
  p.backrow.forEach(function(c, s){ if (c && c.card.kind === 'trap' && c.setTurn < g.turn) out.push(s); });
  return out;
}

// the defender answers a pending attack with a trap slot, or -1 to let it through
function respondTrap(g, trapSlot){
  var pa = g.pending;
  if (!pa) return 'nothing pending';
  if (trapSlot >= 0 && pa.traps.indexOf(trapSlot) < 0) return 'that trap can\'t be activated';
  g.pending = null;
  if (trapSlot < 0) return resolveAttack(g, pa.slot, pa.target);
  var p = me(g), o = foe(g), t = o.backrow[trapSlot], m = p.monsters[pa.slot];
  o.backrow[trapSlot] = null;
  o.gy.push({ id: t.id, key: t.key, card: t.card });
  log(g, o.name + ' activates ' + t.card.name + '!', 'act');
  if (t.key === 'wardBarrier') log(g, 'The attack is negated.');
  else if (t.key === 'counterSpike') destroy(g, p, pa.slot);
  else if (t.key === 'mirrorWard'){
    var n = atkOf(m);
    p.monsters.forEach(function(x, s){ if (x) damageMonster(g, p, s, n); });
  }
  return null;
}

function resolveAttack(g, slot, target){
  var p = me(g), o = foe(g), m = p.monsters[slot];
  if (!m) return null;
  if (target < 0){ damagePlayer(g, o, atkOf(m)); return null; }
  var d = o.monsters[target];
  if (!d) return null;
  var toD = atkOf(m), toM = atkOf(d);
  log(g, m.card.name + ' deals ' + toD + ', takes ' + toM + '.');
  damageMonster(g, o, target, toD);
  damageMonster(g, p, slot, toM);
  return null;
}

// ---------------------------------------------------------------- end of turn

function endTurn(g){
  if (g.pending || g.winner) return 'not now';
  var p = me(g);
  p.monsters.forEach(function(m){ if (m){ m.boost = 0; m.sick = false; } });
  while (p.hand.length > HAND_LIMIT){ var c = p.hand.shift(); p.gy.push(c); log(g, p.name + ' discards ' + c.card.name + ' (hand limit).'); }
  g.current = 1 - g.current;
  startTurn(g);
  return null;
}

// ---------------------------------------------------------------- AI

function aiPickTrap(g){
  var o = foe(g), pa = g.pending, m = me(g).monsters[pa.slot];
  if (atkOf(m) < 1000) return -1;
  var pref = ['counterSpike', 'mirrorWard', 'wardBarrier'];
  for (var i = 0; i < pref.length; i++)
    for (var j = 0; j < pa.traps.length; j++) if (o.backrow[pa.traps[j]].key === pref[i]) return pa.traps[j];
  return -1;
}

function sumAtk(p){ return p.monsters.reduce(function(s, m){ return s + (m ? atkOf(m) : 0); }, 0); }

// performs one AI action for the current player; returns false when the turn is over (or it's waiting on the human)
function aiStep(g){
  var p = me(g), o = foe(g);
  if (g.winner || g.pending) return false;
  if (isMain(g)){
    // spells worth playing right now
    for (var i = 0; i < p.hand.length; i++){
      var c = p.hand[i], k = c.key, target = null;
      if (c.card.kind !== 'spell') continue;
      if (k === 'fireball'){
        var kill = -1;
        o.monsters.forEach(function(m, s){ if (m && m.hp <= FIREBALL_DMG && (kill < 0 || atkOf(m) > atkOf(o.monsters[kill]))) kill = s; });
        target = { player: o.idx, slot: kill };
      } else if (k === 'shatter'){
        var best = -1;
        o.monsters.forEach(function(m, s){ if (m && (best < 0 || atkOf(m) > atkOf(o.monsters[best]))) best = s; });
        if (best < 0 || atkOf(o.monsters[best]) < 1500) continue;
        target = { player: o.idx, slot: best };
      } else if (k === 'cataclysm'){ if (sumAtk(o) < sumAtk(p) + 2000) continue; }
      else if (k === 'battleCry'){ if (g.phase !== 'main1' || g.turn === 1 || p.monsters.filter(function(m, s){ return m && !m.sick; }).length < 2) continue; }
      else if (k === 'mendingLight'){ if (p.lp > 5000) continue; }
      if (!spellBlock(g, c.card, target)){ activateSpell(g, 'hand', i, target); return true; }
    }
    // summon the strongest monster it can
    if (!g.summoned){
      var pick = -1;
      p.hand.forEach(function(c, i){ if (!summonBlock(g, i) && (pick < 0 || c.card.atk > p.hand[pick].card.atk)) pick = i; });
      if (pick >= 0){
        var need = tributesFor(p.hand[pick].card);
        var weakest = p.monsters.map(function(m, s){ return m ? s : -1; }).filter(function(s){ return s >= 0; })
                       .sort(function(a, b){ return atkOf(p.monsters[a]) - atkOf(p.monsters[b]); }).slice(0, need);
        var lost = weakest.reduce(function(s, x){ return s + atkOf(p.monsters[x]); }, 0);
        if (need === 0 || lost < p.hand[pick].card.atk){ summon(g, pick, weakest); return true; }
      }
    }
    // set traps
    for (var t = 0; t < p.hand.length; t++) if (p.hand[t].card.kind === 'trap' && !setBlock(g, t)){ setCard(g, t); return true; }
    if (g.phase === 'main1' && g.turn > 1){ toBattle(g); return true; }
    endTurn(g); return false;
  }
  if (g.phase === 'battle'){
    for (var s = 0; s < ZONES; s++){
      if (!canAttack(g, s)) continue;
      var a = p.monsters[s], targets = attackTargets(g), choice = null;
      // a trade where we kill and survive, then a trade where we kill something bigger, else face
      targets.forEach(function(tg){
        if (tg < 0) return;
        var d = o.monsters[tg], kills = atkOf(a) >= d.hp, lives = atkOf(d) < a.hp;
        var score = kills && lives ? 2 : kills && atkOf(d) > atkOf(a) ? 1 : 0;
        if (score && (!choice || score > choice.score)) choice = { tg: tg, score: score };
      });
      var tgt = choice ? choice.tg : targets.indexOf(-1) >= 0 ? -1 : targets[0];
      attack(g, s, tgt);
      return true;
    }
    toMain2(g); return true;
  }
  return false;
}

if (typeof module !== 'undefined') module.exports = { createGame: createGame, summon: summon, setCard: setCard, activateSpell: activateSpell,
  toBattle: toBattle, toMain2: toMain2, attack: attack, respondTrap: respondTrap, endTurn: endTurn, aiStep: aiStep };
