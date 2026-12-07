// match.js — the state of a match: the soccer clock, goals, corners,
// fouls and cards, stamina and substitutions. advanceClock runs two
// 45-minute halves on a compressed clock; awardGoal starts the
// celebration; resolveFoul and showCard keep the street game honest.

function startMatch(playerTeamIndex, opponentIndex, mode) {
  R.mode = mode || 'quick';
  R.teams[0] = buildSide(playerTeamIndex, 0);
  R.teams[1] = buildSide(opponentIndex, 1);
  R.playerTeam = 0;
  R.dir = [1, -1];
  R.score = [0, 0];
  R.soccerSec = 0;
  R.half = 1;
  R.stats = freshStats();
  R.scorers = [];
  R.ticker = [];
  R.possessionTicks = [0, 0];
  R.confetti = [];
  R.charge = 0; R.charging = false;
  R.paused = false;
  placeKickoff(0);
  R.phase = 'play';
  pushTicker('Kick-off on the rooftop! ' + R.teams[0].data.name + ' get us going.');
  playWhistle(1);
}

function clockText() {
  var s = Math.floor(R.soccerSec);
  var m = Math.floor(s / 60), sec = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
}

function halfLabel() {
  if (R.phase === 'fulltime' || R.phase === 'champions') return 'FULL TIME';
  if (R.phase === 'halftime') return 'HALF TIME';
  return R.half === 1 ? '1ST HALF' : '2ND HALF';
}

// advanceClock runs the compressed soccer clock: 90 real seconds a half
// shown as 45 minutes. Half-time opens the tactics board; full-time
// settles the match (penalties when a tournament game is level).
function advanceClock(dt) {
  if (R.phase === 'practice') { stepPractice(dt); return; }
  R.soccerSec += dt * (SOCCER_HALF_SECONDS / HALF_REAL_SECONDS);
  if (R.half === 1 && R.soccerSec >= SOCCER_HALF_SECONDS) {
    R.soccerSec = SOCCER_HALF_SECONDS;
    R.phase = 'halftime';
    playWhistle(2);
    pushTicker('Half-time on the roof. Time to talk tactics.');
    return;
  }
  if (R.half === 2 && R.soccerSec >= SOCCER_HALF_SECONDS * 2) {
    R.soccerSec = SOCCER_HALF_SECONDS * 2;
    finishMatch();
  }
}

function startSecondHalf() {
  R.half = 2;
  R.dir = [-1, 1];
  placeKickoff(1);
  R.phase = 'play';
  playWhistle(1);
  pushTicker('Second half! The sides have swapped ends.');
}

// finishMatch ends the game: a winner, or penalties in the tournament.
function finishMatch() {
  playWhistle(3);
  if (R.mode === 'tournament' && R.score[0] === R.score[1]) {
    pushTicker('Level at full-time — penalties will decide it!');
    startPenalties(function (winnerSide) {
      completeTournamentMatch(winnerSide);
    });
    return;
  }
  if (R.mode === 'tournament') {
    completeTournamentMatch(R.score[0] > R.score[1] ? 0 : 1);
    return;
  }
  R.phase = 'fulltime';
  var w = R.score[0] === R.score[1] ? -1 : (R.score[0] > R.score[1] ? 0 : 1);
  pushTicker(w < 0 ? 'Full-time: honours even on the roof.' : 'Full-time! ' + R.teams[w].data.name + ' take it.');
}

// awardGoal records a goal and starts the celebration: net wobble,
// confetti, a jumping crowd and the scorer's name in lights.
function awardGoal(side) {
  R.score[side]++;
  var scorer = findScorer(side);
  R.lastScorer = scorer;
  R.scorers.push({ side: side, name: scorer.name, minute: Math.max(1, Math.floor(R.soccerSec / 60) + 1) });
  R.phase = 'goal';
  R.goalTimer = 2.4;
  R.crowdJump = 1;
  var goal = attackGoal(side);
  burstConfetti(goal.x - R.dir[side] * 30, MID_Y, [R.teams[side].data.kit, '#ffffff', '#ffd21f', '#e63fa8']);
  commentOnGoal(scorer, side);
  playCrowdCheer();
  if (R.mode === 'practice') practiceGoal();
}

function findScorer(side) {
  var players = R.teams[side].players;
  var best = players[6], bestD = 1e9;
  for (var i = 0; i < players.length; i++) {
    if (players[i].pos === 'GK') continue;
    var d = dist(players[i].x, players[i].y, R.ball.x, R.ball.y);
    if (d < bestD) { bestD = d; best = players[i]; }
  }
  return best;
}

// awardCorner puts the ball on the corner spot for the attacking side.
function awardCorner(side, leftGoal, topSide) {
  R.stats[side].corners++;
  var cx = leftGoal ? PITCH.x0 + 10 : PITCH.x1 - 10;
  var cy = topSide ? PITCH.y0 + 10 : PITCH.y1 - 10;
  resetForSetPiece(side, cx, cy);
  pushTicker('Corner to ' + R.teams[side].data.name + '.');
  commentOnCorner(side);
}

// awardGoalKick restarts with the keeper in possession.
function awardGoalKick(side) {
  var gk = R.teams[side].players[0];
  var goal = goalMouth(side);
  gk.x = goal.x + R.dir[side] * 24; gk.y = MID_Y;
  R.ball = freshBall();
  R.ball.x = gk.x + R.dir[side] * 16; R.ball.y = MID_Y;
  R.ball.owner = gk; R.ball.lastTouch = side;
  pushTicker('Goal kick. ' + gk.name + ' will restart play.');
}

function resetForSetPiece(side, x, y) {
  R.ball = freshBall();
  R.ball.x = x; R.ball.y = y;
  var taker = nearestPlayerOf(side, x, y, true);
  taker.x = x - R.dir[side] * 12; taker.y = y + (y < MID_Y ? 10 : -10);
  R.ball.owner = taker; R.ball.lastTouch = side;
  if (side === R.playerTeam) R.controlled = R.teams[side].players.indexOf(taker);
  // everyone else re-forms around the set piece
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p === taker || p.sentOff) continue;
      var home = slotToPitch(s, R.teams[s].formation.slots[p.slot]);
      p.x = lerp(p.x, home.x, 0.55); p.y = lerp(p.y, home.y, 0.55);
    }
  }
}

function nearestPlayerOf(side, x, y, outfieldOnly) {
  var players = R.teams[side].players;
  var best = players[6], bestD = 1e9;
  for (var i = 0; i < players.length; i++) {
    if (players[i].sentOff) continue;
    if (outfieldOnly && players[i].pos === 'GK') continue;
    var d = dist(players[i].x, players[i].y, x, y);
    if (d < bestD) { bestD = d; best = players[i]; }
  }
  return best;
}

// registerShot counts a shot and judges whether it is heading on target.
function registerShot(p, aimY) {
  R.stats[p.side].shots++;
  var goal = attackGoal(p.side);
  if (aimY > goal.top && aimY < goal.bottom) R.stats[p.side].onTarget++;
  p.lastShotAimY = aimY;
}

// resolveFoul stops play for a free kick and decides on a card: a second
// yellow or a reckless lunge from behind sends the player off.
function resolveFoul(offender, victim, fromBehind) {
  R.stats[offender.side].fouls++;
  commentOnFoul(offender, victim);
  var reckless = fromBehind && R.rng() < 0.45;
  if (reckless || (fromBehind && offender.yellows > 0)) {
    showCard(offender, 'red');
  } else if (fromBehind || R.rng() < 0.4) {
    showCard(offender, 'yellow');
    if (offender.yellows >= 2) showCard(offender, 'red');
  }
  playWhistle(1);
  var fx = clamp(victim.x, PITCH.x0 + 30, PITCH.x1 - 30);
  var fy = clamp(victim.y, PITCH.y0 + 24, PITCH.y1 - 24);
  resetForSetPiece(victim.side, fx, fy);
  pushTicker('Free kick to ' + R.teams[victim.side].data.name + '.');
}

// showCard raises the referee's card: the bug gains an icon and a red
// card leaves the side a player short.
function showCard(p, kind) {
  R.refereeCard = 2.2;
  R.refereeCardKind = kind;
  if (kind === 'yellow') {
    p.yellows++;
    R.stats[p.side].yellows++;
    pushTicker('Yellow card — ' + p.name + ' goes into the book.');
    commentOnCard(p, 'yellow');
  } else {
    p.sentOff = true;
    R.stats[p.side].reds++;
    p.x = MID_X; p.y = PITCH.y0 - 30;
    pushTicker('RED CARD! ' + p.name + ' is sent off — ' + R.teams[p.side].data.name + ' are down to six!');
    commentOnCard(p, 'red');
    if (R.ball && R.ball.owner === p) { R.ball.owner = null; }
  }
}

// applyStaminaDrain tires sprinters and pressers; walking recovers.
// A tired player's top speed falls with the bar (see playerTopSpeed).
function applyStaminaDrain(dt) {
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.sentOff) continue;
      var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      var sta = R.teams[s].data.sta / 100;
      if (p.sprinting) p.stamina -= dt * 0.045 * (1.25 - sta * 0.5);
      else if (sp > playerTopSpeed(p) * 0.72) p.stamina -= dt * 0.016;
      else if (sp < 26) p.stamina += dt * 0.020 * (0.7 + sta * 0.6);
      else p.stamina += dt * 0.004;
      p.stamina = clamp(p.stamina, 0.08, 1);
    }
  }
}

// substitutePlayer swaps a starter for a fresh bench player, keeping the
// slot, the shirt position and the formation role.
function substitutePlayer(side, playerIndex, benchIndex) {
  var s = R.teams[side];
  var out = s.players[playerIndex];
  var bench = s.bench[benchIndex];
  if (!out || !bench || bench.used || out.sentOff) return false;
  bench.used = true;
  s.subsUsed++;
  R.stats[side].subs++;
  var fresh = makePlayer(side, [bench.name, bench.num, bench.pos, bench.rat], out.slot);
  fresh.x = out.x; fresh.y = out.y; fresh.homeX = out.homeX; fresh.homeY = out.homeY;
  fresh.stamina = 1;
  if (R.ball && R.ball.owner === out) R.ball.owner = fresh;
  s.players[playerIndex] = fresh;
  pushTicker('Substitution: ' + bench.name + ' replaces ' + out.name + '.');
  return true;
}

// setFormation re-slots a side into a new shape.
function setFormation(side, name) {
  var s = R.teams[side];
  if (!FORMATIONS[name]) return;
  s.formationName = name;
  s.formation = FORMATIONS[name];
  for (var i = 0; i < s.players.length; i++) {
    var home = slotToPitch(side, s.formation.slots[s.players[i].slot]);
    s.players[i].homeX = home.x; s.players[i].homeY = home.y;
  }
  pushTicker(R.teams[side].data.name + ' switch to ' + name + '.');
}

function possessionPercent(side) {
  var total = R.possessionTicks[0] + R.possessionTicks[1];
  if (!total) return 50;
  return Math.round((R.possessionTicks[side] / total) * 100);
}

// ---- Shooting practice -------------------------------------------------
function startPractice() {
  startMatch(R.menuSel.team, (R.menuSel.team + 3) % 8, 'practice');
  R.practice = { shots: 0, goals: 0, left: 10, timer: 0, inFlight: false };
  setupPracticeShot();
  R.phase = 'practice';
  pushTicker('Shooting practice: ten efforts, beat the keeper!');
}

function setupPracticeShot() {
  var shooter = R.teams[0].players[6];
  shooter.x = MID_X + 240; shooter.y = MID_Y + (R.rng() - 0.5) * 120;
  R.controlled = 6;
  R.ball = freshBall();
  R.ball.x = shooter.x + 16; R.ball.y = shooter.y;
  R.ball.owner = shooter; R.ball.lastTouch = 0;
  var gk = R.teams[1].players[0];
  var goal = goalMouth(1);
  gk.x = goal.x - 22; gk.y = MID_Y;
  for (var i = 1; i < 7; i++) {
    var p = R.teams[1].players[i];
    p.x = MID_X - 300 - i * 8; p.y = PITCH.y0 + 20 + i * 6;
  }
}

function practiceGoal() {
  if (R.practice) R.practice.goals++;
}

function stepPractice(dt) {
  if (!R.practice) return;
  R.practice.timer += dt;
  var b = R.ball;
  if (!b) return;
  if (!R.practice.inFlight && !b.owner) R.practice.inFlight = true;
  if (R.practice.inFlight && (b.dead || b.owner || ballSpeed() < 6)) {
    resolvePracticeShot();
  }
}

function resolvePracticeShot() {
  R.practice.shots++;
  R.practice.inFlight = false;
  if (R.practice.shots >= R.practice.left) {
    R.phase = 'fulltime';
    R.practiceDone = true;
    playWhistle(3);
    return;
  }
  setupPracticeShot();
  R.phase = 'practice';
}
