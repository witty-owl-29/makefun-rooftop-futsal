// engine.js — fixed-step loop, world geometry and ball physics.
// The pitch is horizontal on a 1280x480 rooftop: goals left and right,
// bank boards along the long sides, goal lines that give corners and
// goal kicks. stepBallPhysics moves the ball; resolveBoardBounce and
// resolveGoalLineOut settle what happens at the edges.

// stepBallPhysics advances the ball one fixed step: owner dribbling,
// free flight with friction and height, posts, boards and goal lines.
function stepBallPhysics(dt) {
  var b = R.ball;
  if (!b) return;
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();

  if (b.owner) {
    var o = b.owner;
    var lead = 16;
    var tx = o.x + o.faceX * lead, ty = o.y + o.faceY * lead;
    b.x = lerp(b.x, tx, 0.55); b.y = lerp(b.y, ty, 0.55);
    b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
    R.possessionTicks[o.side]++;
    return;
  }

  b.x += b.vx * dt; b.y += b.vy * dt;
  var drag = Math.pow(0.30, dt); // rooftop surface friction
  b.vx *= drag; b.vy *= drag;
  if (b.z > 0 || b.vz > 0) {
    b.vz -= 760 * dt; b.z += b.vz * dt;
    if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) > 120 ? -b.vz * 0.42 : 0; }
  }
  if (Math.abs(b.vx) < 4 && Math.abs(b.vy) < 4) { b.vx = 0; b.vy = 0; }

  resolvePostBounce();
  resolveBoardBounce();
  resolveGoalLineOut();
  tryCollectBall();
}

// resolveBoardBounce keeps the ball in play off the long-side boards:
// the street-soccer bank pass. Speed keeps 74% through the bounce.
function resolveBoardBounce() {
  var b = R.ball;
  if (b.y < PITCH.y0 + BALL_R) { b.y = PITCH.y0 + BALL_R; b.vy = Math.abs(b.vy) * 0.74; playBoardThud(); }
  if (b.y > PITCH.y1 - BALL_R) { b.y = PITCH.y1 - BALL_R; b.vy = -Math.abs(b.vy) * 0.74; playBoardThud(); }
}

function resolvePostBounce() {
  var b = R.ball;
  var posts = [
    { x: PITCH.x0, y: MID_Y - GOAL_HALF }, { x: PITCH.x0, y: MID_Y + GOAL_HALF },
    { x: PITCH.x1, y: MID_Y - GOAL_HALF }, { x: PITCH.x1, y: MID_Y + GOAL_HALF },
  ];
  for (var i = 0; i < posts.length; i++) {
    var p = posts[i];
    var d = dist(b.x, b.y, p.x, p.y);
    if (d < BALL_R + POST_R && d > 0.001) {
      var nx = (b.x - p.x) / d, ny = (b.y - p.y) / d;
      var dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 0.82;
      b.vy = (b.vy - 2 * dot * ny) * 0.82;
      b.x = p.x + nx * (BALL_R + POST_R + 0.5);
      b.y = p.y + ny * (BALL_R + POST_R + 0.5);
      playPostPing();
      pushTicker('Off the post! So close.');
    }
  }
}

// resolveGoalLineOut settles the goal lines: inside the mouth is a goal,
// outside it is a corner or a goal kick by the last touch.
function resolveGoalLineOut() {
  var b = R.ball;
  if (b.dead) return;
  var inMouth = b.y > MID_Y - GOAL_HALF + 2 && b.y < MID_Y + GOAL_HALF - 2;
  if (b.x < PITCH.x0 - 4 || b.x > PITCH.x1 + 4) {
    var leftGoal = b.x < PITCH.x0 - 4;
    var defendingSide = (R.dir[0] > 0) === leftGoal ? 0 : 1;
    if (inMouth && b.z < 60) {
      b.dead = true;
      b.x = leftGoal ? PITCH.x0 - 18 : PITCH.x1 + 18;
      b.vx = 0; b.vy = 0;
      R.netWobble[leftGoal ? 0 : 1] = 1;
      awardGoal(1 - defendingSide);
      return;
    }
    if (inMouth && b.z >= 60) { /* sailed over the bar */ }
    b.dead = true;
    if (b.lastTouch === defendingSide) awardCorner(1 - defendingSide, leftGoal, b.y < MID_Y);
    else awardGoalKick(defendingSide);
  }
}

// World constants sit after the physics functions so the movement rules lead the file.
var VIEW_W = 1280;
var VIEW_H = 480;
var PITCH = { x0: 96, x1: 1184, y0: 84, y1: 436 };
var PITCH_W = PITCH.x1 - PITCH.x0;
var PITCH_H = PITCH.y1 - PITCH.y0;
var MID_X = (PITCH.x0 + PITCH.x1) / 2;
var MID_Y = (PITCH.y0 + PITCH.y1) / 2;
var GOAL_HALF = 46;               // half the goal mouth, in pixels
var POST_R = 5;
var BALL_R = 8;
var PLAYER_R = 12;
var STEP = 1 / 60;
var HALF_REAL_SECONDS = 90;       // one half of real play
var SOCCER_HALF_SECONDS = 45 * 60; // shown on the clock as 45:00

// mulberry32: tiny seeded generator so screenshot staging and simulated
// results repeat exactly for a given seed.
function makeRng(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

var R = {
  rng: makeRng(1),
  seed: 1,
  time: 0,
  phase: 'menu',          // menu | play | goal | halftime | tactics | fulltime | champions | penalties | practice
  paused: false,
  staged: false,          // true when a ?shot= staging froze the world
  mode: 'quick',          // quick | tournament | penalties | practice
  difficulty: 1,          // 0 amateur, 1 pro, 2 legend
  teams: [null, null],    // match sides: {data, formation, players[], bench[]}
  playerTeam: 0,
  dir: [1, -1],           // attacking direction per side (+1 attacks right)
  ball: null,
  score: [0, 0],
  soccerSec: 0,
  half: 1,
  controlled: 6,          // index into the player team's players
  charge: 0,
  charging: false,
  goalTimer: 0,
  netWobble: [0, 0],
  confetti: [],
  crowdJump: 0,
  lastScorer: null,
  stats: null,
  scorers: [],
  ticker: [],
  possessionTicks: [0, 0],
  freeKick: null,
  refereeCard: 0,         // seconds the referee holds a card up
  shotStaging: null,
  practice: null,
  penalties: null,
  bracket: null,
  menuSel: { mode: 0, team: 0, diff: 1 },
  keys: {},
  mouse: { x: 640, y: 240, down: false },
  passFlash: 0,
  message: '',
  messageTimer: 0,
};

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
function lerp(a, b, t) { return a + (b - a) * t; }

// slotToPitch maps a formation slot (-1..1) to pitch pixels for a side.
function slotToPitch(side, slot) {
  var d = R.dir[side];
  return {
    x: MID_X + slot.x * d * (PITCH_W / 2 - 30),
    y: MID_Y + slot.y * (PITCH_H / 2 - 26),
  };
}

function goalMouth(side) {
  // The goal a side defends: side 0 starts defending the left goal.
  var x = R.dir[side] > 0 ? PITCH.x0 : PITCH.x1;
  return { x: x, y: MID_Y, top: MID_Y - GOAL_HALF, bottom: MID_Y + GOAL_HALF };
}

function attackGoal(side) {
  var x = R.dir[side] > 0 ? PITCH.x1 : PITCH.x0;
  return { x: x, y: MID_Y, top: MID_Y - GOAL_HALF, bottom: MID_Y + GOAL_HALF };
}

function makePlayer(side, row, slotIndex) {
  return {
    side: side,
    slot: slotIndex,
    name: row[0], num: row[1], pos: row[2], rat: row[3],
    x: MID_X, y: MID_Y, vx: 0, vy: 0,
    homeX: MID_X, homeY: MID_Y,
    faceX: R.dir[side], faceY: 0,
    stamina: 1,
    yellows: 0, sentOff: false,
    kickCooldown: 0, tackleCooldown: 0,
    diveT: 0, diveDirY: 0,
    runPhase: 0,
  };
}

function buildSide(teamIndex, side) {
  var data = TEAMS[teamIndex];
  var formation = FORMATIONS[data.formation];
  var players = [];
  for (var i = 0; i < 7; i++) players.push(makePlayer(side, data.players[i], i));
  var bench = [];
  for (var b = 7; b < 10; b++) bench.push({ name: data.players[b][0], num: data.players[b][1], pos: data.players[b][2], rat: data.players[b][3], used: false });
  return { teamIndex: teamIndex, data: data, formationName: data.formation, formation: formation, players: players, bench: bench, subsUsed: 0 };
}

function freshBall() {
  return { x: MID_X, y: MID_Y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: -1, passTarget: null, trail: [], spin: 0, dead: false };
}

function freshStats() {
  function side() { return { shots: 0, onTarget: 0, fouls: 0, yellows: 0, reds: 0, subs: 0, corners: 0, saves: 0 }; }
  return [side(), side()];
}

function placeKickoff(kickSide) {
  for (var s = 0; s < 2; s++) {
    var side = R.teams[s];
    for (var i = 0; i < side.players.length; i++) {
      var p = side.players[i];
      var home = slotToPitch(s, side.formation.slots[p.slot]);
      p.homeX = home.x; p.homeY = home.y;
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
      p.faceX = R.dir[s]; p.faceY = 0;
    }
  }
  R.ball = freshBall();
  var taker = R.teams[kickSide].players[6];
  taker.x = MID_X - R.dir[kickSide] * 14; taker.y = MID_Y;
  R.ball.owner = taker; R.ball.lastTouch = kickSide;
  R.ball.x = MID_X; R.ball.y = MID_Y;
  if (kickSide === R.playerTeam) R.controlled = 6;
  R.freeKick = null;
}

// tryCollectBall lets a nearby player take a loose ball: the intended
// receiver first, then anyone close enough to control it.
function tryCollectBall() {
  var b = R.ball;
  if (b.dead || b.owner || b.z > 26) return;
  var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  var best = null, bestD = 1e9;
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.sentOff || p.kickCooldown > 0) continue;
      var d = dist(b.x, b.y, p.x, p.y);
      var reach = p === b.passTarget ? 30 : 19;
      if (d < reach && d < bestD) { best = p; bestD = d; }
    }
  }
  if (!best) return;
  if (speed > 520 && best.pos !== 'GK') return; // too hot to control
  b.owner = best; b.lastTouch = best.side; b.passTarget = null;
  b.vx = 0; b.vy = 0;
  if (best.side === R.playerTeam) R.controlled = R.teams[best.side].players.indexOf(best);
}

// kickBall strikes the ball toward a point with a chosen pace and lift.
function kickBall(player, tx, ty, speed, lift) {
  var b = R.ball;
  var dx = tx - b.x, dy = ty - b.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.vz = lift || 0; b.z = Math.max(b.z, lift ? 2 : 0);
  b.owner = null; b.lastTouch = player.side; b.dead = false;
  player.kickCooldown = 0.22;
  playKick(speed);
}

function ballSpeed() {
  var b = R.ball;
  return Math.sqrt(b.vx * b.vx + b.vy * b.vy);
}

function possessingSide() {
  if (R.ball && R.ball.owner) return R.ball.owner.side;
  return -1;
}

// stepWorld is one fixed simulation tick of a live match.
function stepWorld(dt) {
  R.time += dt;
  if (!R.teams[0] || !R.ball) { stepConfetti(dt); return; } // menu: no match yet
  for (var s = 0; s < 2; s++) {
    R.netWobble[s] = Math.max(0, R.netWobble[s] - dt * 1.6);
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.diveT = Math.max(0, p.diveT - dt);
    }
  }
  R.crowdJump = Math.max(0, R.crowdJump - dt * 0.5);
  R.refereeCard = Math.max(0, R.refereeCard - dt);
  R.passFlash = Math.max(0, R.passFlash - dt * 2);
  R.messageTimer = Math.max(0, R.messageTimer - dt);
  stepConfetti(dt);

  if (R.phase === 'goal') {
    R.goalTimer -= dt;
    stepPlayers(dt, true);
    if (R.goalTimer <= 0) {
      if (R.mode === 'practice') { resolvePracticeShot(); }
      else { placeKickoff(1 - R.lastScorer.side); R.phase = 'play'; }
    }
    return;
  }
  if (R.phase !== 'play' && R.phase !== 'practice') return;

  advanceClock(dt);
  if (R.phase !== 'play' && R.phase !== 'practice') return; // clock may end the half
  readMoveInput(dt);
  updateAI(dt);
  stepPlayers(dt, false);
  stepBallPhysics(dt);
  applyStaminaDrain(dt);
}

function stepConfetti(dt) {
  for (var i = R.confetti.length - 1; i >= 0; i--) {
    var c = R.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 190 * dt; c.rot += c.vr * dt;
    if (c.y > VIEW_H + 12) R.confetti.splice(i, 1);
  }
}

function burstConfetti(x, y, colors) {
  for (var i = 0; i < 90; i++) {
    var a = R.rng() * Math.PI * 2, sp = 60 + R.rng() * 260;
    R.confetti.push({
      x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
      rot: R.rng() * 6.28, vr: (R.rng() - 0.5) * 12,
      color: colors[i % colors.length], w: 4 + R.rng() * 5, h: 3 + R.rng() * 4,
    });
  }
}

// stepPlayers integrates movement and keeps bodies on the rooftop.
function stepPlayers(dt, celebrate) {
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.sentOff) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = clamp(p.x, PITCH.x0 - 6, PITCH.x1 + 6);
      p.y = clamp(p.y, PITCH.y0 + 8, PITCH.y1 - 8);
      var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      p.runPhase += sp * dt * 0.09;
      if (sp > 8) { p.faceX = p.vx / sp; p.faceY = p.vy / sp; }
      if (celebrate && R.lastScorer && p.side === R.lastScorer.side) {
        p.y += Math.sin(R.time * 9 + i * 1.7) * 26 * dt;
      }
    }
  }
  // gentle separation so bodies never stack into one blob
  for (var a = 0; a < 2; a++) for (var b2 = 0; b2 < 2; b2++) {
    var pa = R.teams[a].players, pb = R.teams[b2].players;
    for (var i2 = 0; i2 < pa.length; i2++) for (var j = 0; j < pb.length; j++) {
      if (a === b2 && j <= i2) continue;
      var p1 = pa[i2], p2 = pb[j];
      if (p1.sentOff || p2.sentOff) continue;
      var d = dist(p1.x, p1.y, p2.x, p2.y);
      if (d > 0.01 && d < PLAYER_R * 1.7) {
        var push = (PLAYER_R * 1.7 - d) * 0.5;
        var nx = (p2.x - p1.x) / d, ny = (p2.y - p1.y) / d;
        p1.x -= nx * push; p1.y -= ny * push;
        p2.x += nx * push; p2.y += ny * push;
      }
    }
  }
}

function moveToward(p, tx, ty, maxSpeed, dt) {
  var dx = tx - p.x, dy = ty - p.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d < 3) { p.vx = 0; p.vy = 0; return d; }
  var sp = Math.min(maxSpeed, d * 6);
  p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
  return d;
}

function playerTopSpeed(p) {
  var base = 118 + (p.rat - 70) * 1.15;
  var staminaFactor = 0.70 + 0.30 * p.stamina;
  return base * staminaFactor;
}
