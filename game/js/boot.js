// boot.js — starts the game: reads ?shot=&seed= for deterministic
// screenshot staging, runs the fixed-step loop, and exposes the
// window.ROOFTOP test hooks the playtest drives.

function parseParams() {
  var q = {};
  var s = window.location.search.replace(/^\?/, '');
  s.split('&').forEach(function (pair) {
    var kv = pair.split('=');
    if (kv[0]) q[kv[0]] = decodeURIComponent(kv[1] || '');
  });
  return q;
}

function frame() {
  if (!R.staged && !R.paused) {
    if (R.phase === 'penalties') runPenaltyShootout(STEP);
    else stepWorld(STEP);
  }
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (R.phase !== 'menu') drawWorld();
  drawUI();
  updateHud();
  requestAnimationFrame(frame);
}

function updateHud() {
  var sb = document.getElementById('scoreboard');
  var ck = document.getElementById('clock');
  var st = document.getElementById('stamina');
  if (!sb) return;
  if (R.teams[0]) {
    sb.textContent = R.teams[0].data.abbr + ' ' + R.score[0] + '-' + R.score[1] + ' ' + R.teams[1].data.abbr;
    ck.textContent = clockText() + ' ' + halfLabel();
    var p = controlledPlayer();
    st.textContent = p ? 'Stamina ' + Math.round(p.stamina * 100) + '%' : '';
  }
}

// ---- Screenshot staging ---------------------------------------------------
// Each staging freezes a real match state the renderer draws as-is:
// no image editing, just the game at a chosen instant.

function stageBase() {
  R.rng = makeRng(R.seed);
  startMatch(0, 1, 'quick');
  R.dir = [1, -1];
  R.half = 2;
  R.soccerSec = 67 * 60 + 24;
  R.score = [2, 1];
  R.stats[1].yellows = 1;
  R.stats[0].shots = 9; R.stats[0].onTarget = 5;
  R.stats[1].shots = 6; R.stats[1].onTarget = 3;
  R.stats[0].fouls = 4; R.stats[1].fouls = 6;
  R.possessionTicks = [5400, 4600];
  R.time = 12.3;
  R.staged = true;
}

function placePlayer(side, idx, x, y, stamina) {
  var p = R.teams[side].players[idx];
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  if (stamina !== undefined) p.stamina = stamina;
  p.faceX = R.dir[side]; p.faceY = 0;
  return p;
}

function stageCover() {
  stageBase();
  R.shotStaging = 'cover';
  placePlayer(0, 0, 128, 240, 0.97);
  placePlayer(0, 1, 322, 142, 0.88);
  placePlayer(0, 2, 332, 346, 0.79);
  placePlayer(0, 3, 498, 106, 0.64);
  var carrier = placePlayer(0, 4, 718, 256, 0.58);
  placePlayer(0, 5, 558, 376, 0.34);
  var target = placePlayer(0, 6, 946, 164, 0.81);
  target.faceX = 1; target.faceY = -0.3;
  placePlayer(1, 0, 1158, 240, 0.95);
  var press1 = placePlayer(1, 1, 786, 212, 0.42);
  var press2 = placePlayer(1, 2, 792, 302, 0.63);
  press1.faceX = -0.8; press1.faceY = 0.4;
  press2.faceX = -0.8; press2.faceY = -0.4;
  placePlayer(1, 3, 1008, 322, 0.77);
  placePlayer(1, 4, 884, 104, 0.7);
  placePlayer(1, 5, 636, 158, 0.85);
  placePlayer(1, 6, 432, 252, 0.9);
  carrier.faceX = 0.85; carrier.faceY = -0.35;
  R.controlled = 4;
  R.ball = freshBall();
  R.ball.owner = carrier; R.ball.lastTouch = 0;
  R.ball.x = carrier.x + 15; R.ball.y = carrier.y - 6;
  R.ball.trail = [
    { x: 648, y: 276, z: 0 }, { x: 672, y: 270, z: 0 }, { x: 696, y: 264, z: 0 },
    { x: 716, y: 258, z: 0 }, { x: 733, y: 250, z: 0 },
  ];
  R.ticker = ['Marsh drives forward — Fenn is peeling into space on the right!'];
  R.phase = 'play';
}

function stageGoal() {
  stageBase();
  R.shotStaging = 'goal';
  R.score = [3, 1];
  R.soccerSec = 68 * 60 + 10;
  placePlayer(0, 0, 128, 240, 0.97);
  placePlayer(0, 1, 330, 150, 0.85);
  placePlayer(0, 2, 340, 340, 0.78);
  placePlayer(0, 3, 560, 120, 0.62);
  placePlayer(0, 4, 700, 300, 0.55);
  placePlayer(0, 5, 830, 180, 0.48);
  var shooter = placePlayer(0, 6, 1002, 270, 0.71);
  shooter.faceX = 1; shooter.faceY = -0.15;
  R.stagedShooter = shooter;
  placePlayer(1, 0, 1146, 224, 0.9);
  var keeper = R.teams[1].players[0];
  keeper.diveT = 0.4; keeper.diveDirY = -1;
  placePlayer(1, 1, 1010, 330, 0.6);
  placePlayer(1, 2, 920, 140, 0.66);
  placePlayer(1, 3, 1080, 360, 0.74);
  placePlayer(1, 4, 760, 110, 0.7);
  placePlayer(1, 5, 640, 380, 0.8);
  placePlayer(1, 6, 460, 240, 0.88);
  R.controlled = 6;
  R.ball = freshBall();
  R.ball.x = 1208; R.ball.y = 247; R.ball.z = 8;
  R.ball.dead = true; R.ball.lastTouch = 0;
  R.ball.trail = [
    { x: 1020, y: 264, z: 2 }, { x: 1052, y: 250, z: 10 }, { x: 1086, y: 238, z: 18 },
    { x: 1120, y: 234, z: 20 }, { x: 1152, y: 238, z: 16 }, { x: 1180, y: 243, z: 11 },
    { x: 1208, y: 247, z: 8 },
  ];
  R.netWobble[1] = 0.9;
  R.crowdJump = 1;
  R.lastScorer = shooter;
  R.scorers = [
    { side: 0, name: 'Leo Marsh', minute: 23 },
    { side: 1, name: 'Silas Greer', minute: 41 },
    { side: 0, name: 'Nico Fenn', minute: 58 },
    { side: 0, name: 'Nico Fenn', minute: 69 },
  ];
  R.refereeCard = 2; R.refereeCardKind = 'yellow';
  R.refereePos = { x: 1046, y: PITCH.y1 + 14 };
  burstConfetti(1130, 210, ['#19d3e6', '#ffffff', '#ffd21f', '#e63fa8']);
  for (var i = 0; i < R.confetti.length; i++) {
    R.confetti[i].x += (R.rng() - 0.5) * 260;
    R.confetti[i].y += (R.rng() - 0.5) * 130;
  }
  R.ticker = ['GOAL! Nico Fenn buries it for Neon Cats!  NCA 3-1 SKY'];
  R.phase = 'goal';
  R.goalTimer = 2;
}

function stageTactics() {
  stageBase();
  R.shotStaging = 'tactics';
  var stamina = [0.95, 0.82, 0.47, 0.66, 0.28, 0.74, 0.58];
  for (var i = 0; i < 7; i++) R.teams[0].players[i].stamina = stamina[i];
  R.teams[0].players[2].yellows = 1;
  R.stats[0].yellows = 1; R.stats[1].yellows = 2;
  R.stats[0].corners = 3; R.stats[1].corners = 2;
  R.stats[0].saves = 2; R.stats[1].saves = 4;
  tacticsSel.player = 4;
  R.ticker = ['Fenn is peeling into space — the move is building.', 'Yellow card — Tomas Rhee goes into the book.'];
  R.phase = 'tactics';
}

function stageFulltime() {
  R.rng = makeRng(R.seed);
  startMatch(0, 7, 'tournament');
  R.dir = [1, -1];
  R.half = 2;
  R.soccerSec = 5400;
  R.score = [3, 1];
  R.stats[0] = { shots: 14, onTarget: 8, fouls: 7, yellows: 1, reds: 0, subs: 2, corners: 5, saves: 3 };
  R.stats[1] = { shots: 9, onTarget: 4, fouls: 10, yellows: 3, reds: 1, subs: 3, corners: 3, saves: 5 };
  R.possessionTicks = [5800, 4200];
  R.scorers = [
    { side: 0, name: 'Leo Marsh', minute: 23 },
    { side: 1, name: 'Roman Zaitsev', minute: 41 },
    { side: 0, name: 'Nico Fenn', minute: 58 },
    { side: 0, name: 'Nico Fenn', minute: 69 },
  ];
  function done(a, b, sa, sb) { var t = tie(a, b); t.scoreA = sa; t.scoreB = sb; t.winner = sa > sb ? a : b; t.played = true; return t; }
  R.bracket = {
    qf: [done(0, 6, 2, 0), done(2, 3, 1, 2), done(1, 5, 3, 1), done(7, 4, 2, 1)],
    sf: [done(0, 3, 2, 1), done(7, 1, 1, 0)],
    f: done(0, 7, 3, 1),
    champion: 0,
    round: 'F',
  };
  R.time = 12.3;
  R.staged = true;
  R.shotStaging = 'fulltime';
  R.tournamentNext = true;
  R.phase = 'champions';
}

// ---- Test hooks -------------------------------------------------------------

function pressSample() {
  var carrier = R.ball && R.ball.owner;
  if (!carrier) return { near: -1, spread: -1 };
  var opp = R.teams[1 - carrier.side].players;
  var near = 0, total = 0, count = 0;
  for (var i = 0; i < opp.length; i++) {
    if (opp[i].sentOff || opp[i].pos === 'GK') continue;
    var d = dist(opp[i].x, opp[i].y, carrier.x, carrier.y);
    if (d < 95) near++;
    total += d; count++;
  }
  return { near: near, spread: Math.round(total / Math.max(count, 1)) };
}

function snapshot() {
  return {
    phase: R.phase,
    score: R.score.slice(),
    clock: clockText(),
    half: R.half,
    ballOwner: R.ball && R.ball.owner ? R.ball.owner.name : null,
    ballX: R.ball ? Math.round(R.ball.x) : -1,
    ballY: R.ball ? Math.round(R.ball.y) : -1,
    stats: JSON.parse(JSON.stringify(R.stats || [])),
    activePlayers: R.teams[0] ? [
      R.teams[0].players.filter(function (p) { return !p.sentOff; }).length,
      R.teams[1].players.filter(function (p) { return !p.sentOff; }).length,
    ] : [0, 0],
    penalties: R.penalties ? { score: R.penalties.score.slice(), done: R.penalties.done, state: R.penalties.state } : null,
    bracketChampion: R.bracket ? R.bracket.champion : -1,
    press: pressSample(),
  };
}

function exposeHooks() {
  window.ROOFTOP = {
    state: R,
    snapshot: snapshot,
    startMatch: startMatch,
    startTournament: function (t) { R.teams[0] = buildSide(t, 0); startTournament(t); },
    startPenalties: function () { startPenalties(null); },
    startPractice: startPractice,
    setAutoPilot: function (on) { R.autoPilot = !!on; },
    setClock: function (sec) { R.soccerSec = sec; },
    setHalf: function (h) { R.half = h; },
    giveBall: function (side, idx) {
      var p = R.teams[side].players[idx];
      R.ball = freshBall();
      R.ball.x = p.x + 14; R.ball.y = p.y;
      R.ball.owner = p; R.ball.lastTouch = side;
      if (side === R.playerTeam) R.controlled = idx;
    },
    teleport: function (side, idx, x, y) { placePlayer(side, idx, x, y); },
    passNow: function () {
      var p = controlledPlayer();
      var t = bestPassTarget(p);
      if (t) passToTeammate(p, t);
      return !!t;
    },
    shootNow: function (power) {
      var p = R.ball && R.ball.owner ? R.ball.owner : controlledPlayer();
      R.charge = power === undefined ? 0.8 : power;
      releaseShot(p);
    },
    forceGoal: function (side) {
      var goal = attackGoal(side);
      R.ball = freshBall();
      R.ball.x = goal.x - R.dir[side] * 6;
      R.ball.y = MID_Y;
      R.ball.lastTouch = side;
      R.netWobble[R.dir[side] > 0 ? 1 : 0] = 1;
      awardGoal(side);
    },
    tackleNow: function () { attemptTackle(controlledPlayer()); },
    foulNow: function () {
      var offender = R.teams[1].players[2];
      var victim = controlledPlayer();
      resolveFoul(offender, victim, true);
    },
    redCardNow: function () { showCard(R.teams[1].players[3], 'red'); },
    subNow: function () { return substitutePlayer(0, 4, 1); },
    stepN: function (n) {
      for (var i = 0; i < n; i++) {
        if (R.phase === 'penalties') runPenaltyShootout(STEP);
        else stepWorld(STEP);
      }
      return snapshot();
    },
    penaltyShoot: function (aimY, power) {
      var pen = R.penalties;
      if (!pen) return;
      pen.aimY = aimY; pen.power = power === undefined ? 0.7 : power;
      strikePenalty();
    },
    pressSample: pressSample,
  };
}

// ---- Bootstrap ---------------------------------------------------------------

function boot() {
  var canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  bindInput(canvas);
  var params = parseParams();
  R.seed = parseInt(params.seed || '1', 10) || 1;
  R.rng = makeRng(R.seed);
  if (params.shot === 'cover') stageCover();
  else if (params.shot === 'goal') stageGoal();
  else if (params.shot === 'tactics') stageTactics();
  else if (params.shot === 'fulltime') stageFulltime();
  exposeHooks();
  requestAnimationFrame(frame);
  if (params.shot) {
    // two frames so fonts and layout settle before the shutter
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { window.__shotReady = true; });
    });
  }
}

window.addEventListener('DOMContentLoaded', boot);
