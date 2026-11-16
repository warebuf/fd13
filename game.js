// fd13 duel engine (no DOM). Yu-Gi-Oh structure with Hearthstone combat.
//
// Turn: draw (the very first turn skips it) → Main 1 → Battle → Main 2 → End.
// Main phase: one normal summon per turn (level 5-6 tributes 1 monster, 7+ tributes 2), play spells, set spells/traps.
// Battle: each creature uses one of its moves once per turn (details in the battle phase section). No battle on turn 1.
//   Damage stays until healed; 0 HP = destroyed. If the defender has a Taunt creature, single-target moves must hit it.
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
//
// In the battle phase each creature uses one of its moves per turn (not the turn it was summoned, unless it has Charge).
// A move (see data.js) has:
//   power   damage dealt (plus any temporary ATK boost)
//   target  'foe'  (default) one enemy creature, or the enemy player if they have no Taunt creature
//           'all'  every enemy creature at once; nothing hits back; can't hit the player
//           'self' no damage: the user heals `heal` HP
//   quick   the target doesn't hit back
//   recoil  the user takes this much damage afterwards
//   drain   the user heals by the damage it dealt
// A creature hit by a 'foe' move hits back with its ATK, unless the move is quick.
// Traps can answer any move that deals damage.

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
  return g.phase === 'battle' && !g.pending && !g.winner && !!m && !m.attacked && !m.sick;
}

function movePower(m, mv){ return Math.max(0, (mv.power || 0) + m.boost); }
function needsTarget(mv){ return (mv.target || 'foe') === 'foe'; }

// short rules text for a move, e.g. "2400 dmg, 600 recoil"
function moveText(mv){
  var t = mv.target || 'foe', bits = [];
  if (t === 'self') bits.push('heal ' + mv.heal + ' HP');
  else bits.push(mv.power + ' dmg' + (t === 'all' ? ' to every enemy creature' : ''));
  if (mv.quick) bits.push('no hit back');
  if (mv.drain) bits.push('drain');
  if (mv.recoil) bits.push(mv.recoil + ' recoil');
  return bits.join(', ');
}

// legal targets for a 'foe' move: opponent creature slots, and -1 for their LP
function attackTargets(g){
  var o = foe(g), taunts = [], all = [];
  o.monsters.forEach(function(m, s){ if (m){ all.push(s); if (m.card.taunt) taunts.push(s); } });
  return taunts.length ? taunts : all.concat([-1]);
}

// target: a value from attackTargets for 'foe' moves; ignored for 'all' and 'self' moves
function useMove(g, slot, moveIdx, target){
  if (!canAttack(g, slot)) return 'that creature can\'t attack';
  var p = me(g), o = foe(g), m = p.monsters[slot], mv = m.card.moves[moveIdx];
  if (!mv) return 'no such move';
  if (needsTarget(mv)){ if (attackTargets(g).indexOf(target) < 0) return 'illegal target'; }
  else { target = null; if (mv.target === 'all' && !o.monsters.some(Boolean)) return 'no enemy creatures'; }
  m.attacked = true;
  var on = mv.target === 'self' ? '' : mv.target === 'all' ? ' on ' + o.name + '\'s creatures'
         : ' on ' + (target < 0 ? o.name : o.monsters[target].card.name);
  log(g, m.card.name + ' uses ' + mv.name + on + '.', 'act');
  var traps = mv.target === 'self' ? [] : readyTraps(g, o);
  if (!traps.length) return resolveMove(g, slot, moveIdx, target);
  g.pending = { slot: slot, move: moveIdx, target: target, traps: traps };
  if (o.ai) respondTrap(g, aiPickTrap(g));
  return null;
}

function readyTraps(g, p){
  var out = [];
  p.backrow.forEach(function(c, s){ if (c && c.card.kind === 'trap' && c.setTurn < g.turn) out.push(s); });
  return out;
}

// the defender answers a pending move with a trap slot, or -1 to let it through
function respondTrap(g, trapSlot){
  var pa = g.pending;
  if (!pa) return 'nothing pending';
  if (trapSlot >= 0 && pa.traps.indexOf(trapSlot) < 0) return 'that trap can\'t be activated';
  g.pending = null;
  if (trapSlot < 0) return resolveMove(g, pa.slot, pa.move, pa.target);
  var p = me(g), o = foe(g), t = o.backrow[trapSlot], m = p.monsters[pa.slot];
  o.backrow[trapSlot] = null;
  o.gy.push({ id: t.id, key: t.key, card: t.card });
  log(g, o.name + ' activates ' + t.card.name + '!', 'act');
  if (t.key === 'wardBarrier') log(g, 'The move is negated.');
  else if (t.key === 'counterSpike') destroy(g, p, pa.slot);
  else if (t.key === 'mirrorWard'){
    var n = movePower(m, m.card.moves[pa.move]);
    p.monsters.forEach(function(x, s){ if (x) damageMonster(g, p, s, n); });
  }
  return null;
}

function heal(g, m, n){
  var before = m.hp;
  m.hp = Math.min(m.card.hp, m.hp + n);
  if (m.hp > before) log(g, m.card.name + ' recovers ' + (m.hp - before) + ' HP.', 'good');
}

function resolveMove(g, slot, moveIdx, target){
  var p = me(g), o = foe(g), m = p.monsters[slot];
  if (!m) return null;
  var mv = m.card.moves[moveIdx], dmg = movePower(m, mv), dealt = 0;
  if (mv.target === 'self'){ heal(g, m, mv.heal || 0); return null; }
  if (mv.target === 'all'){
    log(g, mv.name + ' deals ' + dmg + ' to each of ' + o.name + '\'s creatures.');
    o.monsters.forEach(function(d, s){ if (d){ dealt += Math.min(dmg, d.hp); damageMonster(g, o, s, dmg); } });
  } else if (target < 0){
    dealt = Math.min(dmg, o.lp);
    damagePlayer(g, o, dmg);
  } else {
    var d = o.monsters[target];
    if (!d) return null;
    var back = mv.quick ? 0 : atkOf(d);
    dealt = Math.min(dmg, d.hp);
    log(g, m.card.name + ' deals ' + dmg + (back ? ', takes ' + back : '') + '.');
    damageMonster(g, o, target, dmg);
    damageMonster(g, p, slot, back);
  }
  if (!p.monsters[slot]) return null;
  if (mv.drain) heal(g, m, dealt);
  if (mv.recoil){ log(g, m.card.name + ' takes ' + mv.recoil + ' recoil.'); damageMonster(g, p, slot, mv.recoil); }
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
  if (movePower(m, m.card.moves[pa.move]) < 1000) return -1;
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
    // try every ready creature × move × target and take the best-scoring one; stop when nothing is worth doing
    var bestMove = null;
    for (var s = 0; s < ZONES; s++){
      if (!canAttack(g, s)) continue;
      p.monsters[s].card.moves.forEach(function(mv, mi){
        (needsTarget(mv) ? attackTargets(g) : [null]).forEach(function(tg){
          var sc = aiScore(g, p.monsters[s], mv, tg);
          if (!bestMove || sc > bestMove.sc) bestMove = { s: s, mi: mi, tg: tg, sc: sc };
        });
      });
    }
    if (bestMove && bestMove.sc > 0){ useMove(g, bestMove.s, bestMove.mi, bestMove.tg); return true; }
    toMain2(g); return true;
  }
  return false;
}

// rough value of using move mv of creature a on target tg
function aiScore(g, a, mv, tg){
  var o = foe(g), dmg = movePower(a, mv), hurt = mv.recoil || 0, sc = 0;
  function worth(m){ return 1000 + atkOf(m); }
  if (mv.target === 'self') return Math.min(mv.heal || 0, a.card.hp - a.hp) * 0.3;
  if (mv.target === 'all') o.monsters.forEach(function(d){ if (d) sc += dmg >= d.hp ? worth(d) : dmg * 0.2; });
  else if (tg < 0){ if (dmg >= o.lp) return 1e9; sc = dmg * 0.6; }
  else {
    var d = o.monsters[tg];
    sc = dmg >= d.hp ? worth(d) : dmg * 0.2;
    if (!mv.quick) hurt += atkOf(d);
    if (mv.drain) hurt -= Math.min(dmg, d.hp);
  }
  return sc - (hurt >= a.hp ? worth(a) : Math.max(0, hurt) * 0.2);
}

if (typeof module !== 'undefined') module.exports = { createGame: createGame, summon: summon, setCard: setCard, activateSpell: activateSpell,
  toBattle: toBattle, toMain2: toMain2, useMove: useMove, respondTrap: respondTrap, endTurn: endTurn, aiStep: aiStep };
