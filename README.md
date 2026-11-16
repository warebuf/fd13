# fd13 · Creature Duel

fd12's Yu-Gi-Oh style duel with Hearthstone combat, played with collectible creatures instead of generic monsters.
You play against a simple AI.

    node server.js      # then open http://localhost:8001/
    node sim.js 500     # AI vs AI smoke test

- `data.js`: creatures, spells, traps and the 40-card deck list. **All names and numbers are placeholders.**
  Each creature has 2-3 moves and a type (Fire, Water, ...), which is flavor only: there is no type advantage or extra damage.
- `game.js`: the duel engine and AI (no DOM). Rules and tuning constants are at the top.
- `index.html`: the board.

## Rules

- 8000 LP, 5-card opening hand, draw 1 per turn (not on the first turn). Hand limit 6.
- Turn: Main 1 → Battle → Main 2 → End. No battle on the first turn of the duel.
- One normal summon per turn. Level 5-6 tributes 1 creature, level 7+ tributes 2. Five creature zones, five spell/trap zones.
- **Moves**: in the battle phase, click a ready creature and pick one of its moves (2-3 each). Each creature uses one
  move per turn, and not on the turn it was summoned. Move effects:
  - plain: damage one enemy creature or the player. A creature that gets hit hits back with its ATK (Hearthstone-style).
  - **quick**: the target doesn't hit back.
  - **all**: damages every enemy creature at once, nothing hits back, can't hit the player.
  - **recoil**: the user takes damage afterwards. **drain**: the user heals by the damage dealt. **heal**: the user heals itself.
  Damage stays until healed, and a creature at 0 HP is destroyed.
- **Taunt**: while you control a Taunt creature, the opponent's single-target moves must hit it. **Charge**: can attack the turn it's summoned.
- Spells are played from hand (or set and played later). Traps are set, and from the opponent's next turn on can be
  flipped when one of their creatures uses a damaging move.
- Lose at 0 LP, or when you must draw from an empty deck.
