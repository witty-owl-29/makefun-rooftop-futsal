// commentary.js — the rooftop ticker. commentOnGoal, commentOnFoul and
// friends turn match events into one-line calls that scroll under the
// pitch and stack on the tactics board.

function pushTicker(line) {
  R.ticker.push(line);
  if (R.ticker.length > 6) R.ticker.shift();
  R.message = line;
  R.messageTimer = 3.2;
}

function commentOnGoal(scorer, side) {
  var lines = [
    'GOAL! ' + scorer.name + ' buries it for ' + R.teams[side].data.name + '!',
    'It is in! ' + scorer.name + ' sends the rooftop wild!',
    'Clinical from ' + scorer.name + ' — the net is still shaking!',
  ];
  pushTicker(lines[Math.floor(R.rng() * lines.length)] + '  ' + R.teams[0].data.abbr + ' ' + R.score[0] + '-' + R.score[1] + ' ' + R.teams[1].data.abbr);
}

function commentOnFoul(offender, victim) {
  var lines = [
    'Late one from ' + offender.name + ' — the referee is reaching for a card.',
    offender.name + ' clatters into ' + victim.name + '. That will be a free kick.',
    'No complaints there: ' + offender.name + ' mistimes the tackle.',
  ];
  pushTicker(lines[Math.floor(R.rng() * lines.length)]);
}

function commentOnCard(p, kind) {
  if (kind === 'red') pushTicker(p.name + ' walks! The roof boos as he trudges off.');
  else pushTicker(p.name + ' must walk the tightrope now, one foul from red.');
}

function commentOnPass(passer, target) {
  if (R.rng() < 0.16) {
    var lines = [
      passer.name + ' threads it through to ' + target.name + '.',
      'Lovely weight on that pass from ' + passer.name + '.',
      target.name + ' takes it in stride — the move is building.',
    ];
    pushTicker(lines[Math.floor(R.rng() * lines.length)]);
  }
}

function commentOnCorner(side) {
  pushTicker(R.teams[side].data.name + ' swing one in from the corner…');
}

function commentOnSave(keeper) {
  pushTicker('What a stop from ' + keeper.name + '! The crowd is on its feet.');
}
