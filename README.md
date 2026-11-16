# fd13 · Creature Duel

fd12's Yu-Gi-Oh style duel with Hearthstone combat, played with collectible creatures instead of generic monsters.
You play against a simple AI.

    node server.js      # then open http://localhost:8001/
    node sim.js 500     # AI vs AI smoke test

- `data.js`: creatures, spells, traps and the 40-card deck list. **All names and numbers are placeholders.**
  Each creature has a type (Fire, Water, ...), which is flavor only: there is no type advantage or extra damage.
- `game.js`: the duel engine and AI (no DOM). Rules and tuning constants are at the top.
- `index.html`: the board.

## Rules

- 8000 LP, 5-card opening hand, draw 1 per turn (not on the first turn). Hand limit 6.
- Turn: Main 1 → Battle → Main 2 → End. No battle on the first turn of the duel.
- One normal summon per turn. Level 5-6 tributes 1 creature, level 7+ tributes 2. Five creature zones, five spell/trap zones.
- **Combat is Hearthstone's**: creatures have ATK and HP. When one attacks another, both deal their ATK to each other;
  damage stays until healed and a creature at 0 HP is destroyed. Attacking the player takes the ATK off their LP.
  Each creature attacks once per turn and not on the turn it was summoned.
- **Taunt**: while you control a Taunt creature, the opponent must attack it. **Charge**: can attack the turn it's summoned.
- Spells are played from hand (or set and played later). Traps are set, and from the opponent's next turn on can be
  flipped when one of their creatures attacks.
- Lose at 0 LP, or when you must draw from an empty deck.
