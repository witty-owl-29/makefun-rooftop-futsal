// tournament.js — the 8-team Neon League cup: quarter-finals,
// semi-finals and a final on one bracket. advanceBracket settles the
// simulated ties; runPenaltyShootout decides a level knockout match
// from the spot, five kicks each and sudden death beyond.

function startTournament(playerTeamIndex) {
  var order = [0, 1, 2, 3, 4, 5, 6, 7];
  // seeded shuffle keeps the draw stable for a given seed
  for (var i = order.length - 1; i > 0; i--) {
    var j = Math.floor(R.rng() * (i + 1));
    var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
  // keep the player's club in the first tie so the cup starts at once
  var at = order.indexOf(playerTeamIndex);
  order[at] = order[0]; order[0] = playerTeamIndex;
  R.bracket = {
    qf: [tie(order[0], order[1]), tie(order[2], order[3]), tie(order[4], order[5]), tie(order[6], order[7])],
    sf: [tie(-1, -1), tie(-1, -1)],
    f: tie(-1, -1),
    champion: -1,
    round: 'QF',
  };
  playNextTournamentMatch();
}

function tie(a, b) {
  return { a: a, b: b, scoreA: -1, scoreB: -1, pensA: -1, pensB: -1, winner: -1, played: false };
}

function playerTie() {
  var b = R.bracket;
  var all = b.qf.concat(b.sf).concat([b.f]);
  for (var i = 0; i < all.length; i++) {
    var t = all[i];
    if (!t.played && (t.a === R.teams[0].teamIndex || t.b === R.teams[0].teamIndex)) return t;
  }
  return null;
}

function playNextTournamentMatch() {
  var b = R.bracket;
  var mine = playerTie();
  if (!mine) { simulateRemainingTies(); return; }
  var opp = mine.a === R.teams[0].teamIndex ? mine.b : mine.a;
  startMatch(R.teams[0].teamIndex, opp, 'tournament');
  pushTicker('Neon League ' + roundName(b.round) + ': ' + TEAMS[R.teams[0].teamIndex].name + ' v ' + TEAMS[opp].name + '.');
}

function roundName(r) {
  return r === 'QF' ? 'quarter-final' : (r === 'SF' ? 'semi-final' : 'FINAL');
}

// simulateTie plays a tie the player is not in, from team ratings.
function simulateTie(t) {
  if (t.played || t.a < 0 || t.b < 0) return;
  var pa = teamPower(TEAMS[t.a]) + (R.rng() - 0.5) * 14;
  var pb = teamPower(TEAMS[t.b]) + (R.rng() - 0.5) * 14;
  t.scoreA = Math.max(0, Math.round((pa - 72) / 7 + R.rng() * 2));
  t.scoreB = Math.max(0, Math.round((pb - 72) / 7 + R.rng() * 2));
  if (t.scoreA === t.scoreB) {
    t.pensA = 3 + Math.floor(R.rng() * 3);
    t.pensB = t.pensA === 5 ? 4 : t.pensA + (R.rng() < 0.5 ? -1 : 1);
    if (t.pensB < 0) t.pensB = 0;
    if (t.pensA === t.pensB) t.pensA++;
    t.winner = t.pensA > t.pensB ? t.a : t.b;
  } else {
    t.winner = t.scoreA > t.scoreB ? t.a : t.b;
  }
  t.played = true;
}

// advanceBracket fills the next round once every tie of this round is in.
function advanceBracket() {
  var b = R.bracket;
  if (b.round === 'QF' && b.qf.every(function (t) { return t.played; })) {
    b.sf[0] = tie(b.qf[0].winner, b.qf[1].winner);
    b.sf[1] = tie(b.qf[2].winner, b.qf[3].winner);
    b.round = 'SF';
  } else if (b.round === 'SF' && b.sf.every(function (t) { return t.played; })) {
    b.f = tie(b.sf[0].winner, b.sf[1].winner);
    b.round = 'F';
  } else if (b.round === 'F' && b.f.played) {
    b.champion = b.f.winner;
  }
}

function simulateRemainingTies() {
  var b = R.bracket;
  b.qf.forEach(simulateTie); advanceBracket();
  b.sf.forEach(simulateTie); advanceBracket();
  simulateTie(b.f); advanceBracket();
  if (b.champion === R.teams[0].teamIndex) R.phase = 'champions';
  else R.phase = 'fulltime';
}

function completeTournamentMatch(winnerSide) {
  var b = R.bracket;
  var t = playerTie();
  if (t) {
    var meIsA = t.a === R.teams[0].teamIndex;
    t.scoreA = meIsA ? R.score[0] : R.score[1];
    t.scoreB = meIsA ? R.score[1] : R.score[0];
    if (R.penalties && R.penalties.done) {
      t.pensA = meIsA ? R.penalties.score[0] : R.penalties.score[1];
      t.pensB = meIsA ? R.penalties.score[1] : R.penalties.score[0];
    }
    t.winner = winnerSide === 0 ? R.teams[0].teamIndex : R.teams[1].teamIndex;
    t.played = true;
  }
  var meWon = winnerSide === 0;
  // settle the rest of the round, then move the bracket on
  b.qf.forEach(simulateTie); b.sf.forEach(simulateTie);
  advanceBracket();
  if (b.round === 'F' && b.f.played) advanceBracket();
  if (!meWon) {
    simulateRemainingTies();
    R.phase = 'fulltime';
    pushTicker('The cup run ends here. ' + TEAMS[b.champion].name + ' lift the Neon League trophy.');
    return;
  }
  if (b.champion === R.teams[0].teamIndex || (b.round === 'F' && b.f.played && b.f.winner === R.teams[0].teamIndex)) {
    b.champion = R.teams[0].teamIndex;
    R.phase = 'champions';
    R.crowdJump = 1;
    burstConfetti(MID_X, 180, [R.teams[0].data.kit, '#ffd21f', '#ffffff']);
    playCrowdCheer();
    return;
  }
  R.phase = 'fulltime';
  R.tournamentNext = true;
}

// ---- Penalty shootout ---------------------------------------------------

function startPenalties(onDone) {
  R.penalties = {
    round: 0, turn: 0, score: [0, 0], taken: [0, 0],
    kicks: [[], []],
    state: 'aim', // aim | flight | result | done
    aimX: 0, aimY: 0, power: 0, charging: false,
    keeperDive: 0, ballT: 0, result: '', timer: 0,
    onDone: onDone || null, done: false,
    keeperSide: 1,
  };
  R.phase = 'penalties';
  setupPenaltyScene();
  pushTicker('Penalty shootout! Aim with the mouse or arrows, hold to charge, release to shoot.');
}

function setupPenaltyScene() {
  var pen = R.penalties;
  // shooter = side taking this kick, keeper defends the right goal
  var shooterSide = pen.turn;
  var keeperSide = 1 - pen.turn;
  pen.keeperSide = keeperSide;
  var shooter = R.teams[shooterSide].players[2 + (pen.taken[shooterSide] % 5)];
  var keeper = R.teams[keeperSide].players[0];
  pen.shooter = shooter; pen.keeper = keeper;
  shooter.x = PITCH.x1 - 150; shooter.y = MID_Y;
  shooter.faceX = 1; shooter.faceY = 0;
  keeper.x = PITCH.x1 - 10; keeper.y = MID_Y;
  keeper.faceX = -1; keeper.faceY = 0;
  R.ball = freshBall();
  R.ball.x = PITCH.x1 - 132; R.ball.y = MID_Y;
  R.ball.owner = null; R.ball.dead = true;
  pen.state = 'aim'; pen.power = 0; pen.charging = false; pen.ballT = 0;
  pen.aimX = PITCH.x1 - 4; pen.aimY = MID_Y - 18;
}

// runPenaltyShootout advances the shootout state machine.
function runPenaltyShootout(dt) {
  var pen = R.penalties;
  if (!pen || pen.done) return;
  if (pen.state === 'aim') {
    if (pen.turn === R.playerTeam) {
      pen.aimX = clamp(R.mouse.x, PITCH.x1 - 30, PITCH.x1 + 16);
      pen.aimY = clamp(R.mouse.y, MID_Y - GOAL_HALF - 16, MID_Y + GOAL_HALF + 16);
      if (R.keys['ArrowUp'] || R.keys['KeyW']) pen.aimY -= 160 * dt;
      if (R.keys['ArrowDown'] || R.keys['KeyS']) pen.aimY += 160 * dt;
      if (R.keys['ArrowLeft'] || R.keys['KeyA']) pen.aimX -= 120 * dt;
      if (R.keys['ArrowRight'] || R.keys['KeyD']) pen.aimX += 120 * dt;
      pen.aimY = clamp(pen.aimY, MID_Y - GOAL_HALF - 16, MID_Y + GOAL_HALF + 16);
      if (R.mouse.down || R.keys['KeyK']) { pen.charging = true; pen.power = clamp(pen.power + dt * 1.4, 0, 1); }
      else if (pen.charging) strikePenalty();
    } else {
      // AI kick: the player picks the keeper's dive with A/D or a click side
      pen.timer += dt;
      if (R.keys['KeyA'] || R.keys['ArrowLeft']) pen.keeperDive = -1;
      if (R.keys['KeyD'] || R.keys['ArrowRight']) pen.keeperDive = 1;
      if (pen.timer > 1.1) strikePenalty();
    }
  } else if (pen.state === 'flight') {
    pen.ballT += dt * 2.6;
    var t = Math.min(pen.ballT, 1);
    R.ball.x = lerp(PITCH.x1 - 132, pen.targetX, t);
    R.ball.y = lerp(MID_Y, pen.targetY, t);
    R.ball.z = Math.sin(t * Math.PI) * pen.power * 26;
    pen.keeper.y = lerp(MID_Y, MID_Y + pen.keeperDive * 38, Math.min(1, t * 1.3));
    if (pen.ballT >= 1) settlePenalty();
  } else if (pen.state === 'result') {
    pen.timer -= dt;
    if (pen.timer <= 0) nextPenalty();
  }
}

function strikePenalty() {
  var pen = R.penalties;
  pen.state = 'flight'; pen.ballT = 0; pen.charging = false;
  playKick(500 + pen.power * 400);
  if (pen.turn === R.playerTeam) {
    pen.targetX = pen.aimX; pen.targetY = pen.aimY;
    var keeperSkill = difficulty().keeper;
    pen.keeperDive = R.rng() < keeperSkill ? Math.sign(pen.aimY - MID_Y) || (R.rng() < 0.5 ? -1 : 1) : (R.rng() < 0.5 ? -1 : 1);
    if (R.rng() < 0.18) pen.keeperDive = 0;
  } else {
    var corner = R.rng() < 0.5 ? -1 : 1;
    pen.targetY = MID_Y + corner * (GOAL_HALF - 6 - R.rng() * 14);
    pen.targetX = PITCH.x1 - 2;
    pen.power = 0.5 + R.rng() * 0.5;
    if (R.rng() < 0.08) pen.targetY = MID_Y + corner * (GOAL_HALF + 10); // dragged wide
  }
}

function settlePenalty() {
  var pen = R.penalties;
  var inGoal = pen.targetY > MID_Y - GOAL_HALF && pen.targetY < MID_Y + GOAL_HALF && pen.targetX <= PITCH.x1 + 4;
  var keeperReach = Math.abs(pen.keeper.y - pen.targetY) < 30 && pen.power < 0.92;
  var scored = inGoal && !keeperReach;
  pen.taken[pen.turn]++;
  pen.kicks[pen.turn].push(scored);
  if (scored) {
    pen.score[pen.turn]++;
    pen.result = 'GOAL! ' + pen.shooter.name + ' scores!';
    R.netWobble[1] = 1; R.crowdJump = 0.8;
    playCrowdCheer();
  } else if (!inGoal) {
    pen.result = 'Wide! ' + pen.shooter.name + ' drags it past the post.';
    playWhistle(1);
  } else {
    pen.result = 'SAVED! ' + pen.keeper.name + ' reads it!';
    playSaveThud();
  }
  pushTicker(pen.result + '  Pens: ' + pen.score[0] + '-' + pen.score[1]);
  pen.state = 'result'; pen.timer = 1.5;
}

function nextPenalty() {
  var pen = R.penalties;
  var winner = shootoutWinner(pen);
  if (winner >= 0) {
    pen.done = true;
    pen.state = 'done';
    pushTicker(R.teams[winner].data.name + ' win the shootout ' + pen.score[0] + '-' + pen.score[1] + '!');
    playWhistle(3);
    if (pen.onDone) { var cb = pen.onDone; pen.onDone = null; cb(winner); }
    else R.phase = 'fulltime';
    return;
  }
  pen.turn = 1 - pen.turn;
  if (pen.turn === 0) pen.round++;
  pen.timer = 0;
  setupPenaltyScene();
}

function shootoutWinner(pen) {
  var a = pen.score[0], b = pen.score[1];
  var ta = pen.taken[0], tb = pen.taken[1];
  if (ta <= 5 && tb <= 5) {
    if (a > b + (5 - tb)) return 0;
    if (b > a + (5 - ta)) return 1;
    if (ta === 5 && tb === 5 && a !== b) return a > b ? 0 : 1;
    return -1;
  }
  if (ta === tb && a !== b) return a > b ? 0 : 1;
  return -1;
}

function penaltyKey(code) {
  if (code === 'Space' && R.penalties && R.penalties.state === 'aim' && R.penalties.turn === R.playerTeam) {
    R.penalties.power = 0.65;
    strikePenalty();
  }
}

function penaltyClick() {
  var pen = R.penalties;
  if (!pen || pen.state !== 'aim') return;
  if (pen.turn !== R.playerTeam) pen.keeperDive = R.mouse.y < MID_Y ? -1 : 1;
}
