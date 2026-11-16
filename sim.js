// AI vs AI smoke test.  node sim.js [games]
var d = require('./data.js'); global.CARDS = d.CARDS; global.DECK_LIST = d.DECK_LIST;
var G = require('./game.js');
var n = +process.argv[2] || 200, wins = [0, 0], turns = 0;
for (var i = 0; i < n; i++){
  var g = G.createGame(['A', 'B'], [true, true]), steps = 0;
  while (!g.winner && steps++ < 20000) G.aiStep(g);
  if (!g.winner){ console.log('stalled', g.log.slice(-10)); process.exit(1); }
  wins[g.winner.idx]++; turns += g.turn;
}
console.log(n + ' games, wins', wins, 'avg turns', (turns / n).toFixed(1));
