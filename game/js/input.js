// input.js — the player's hands on the match: movement, sprinting,
// passing to a chosen teammate, charged shots, tackles and switching.
// readMoveInput drives the ringed player; chargeShot builds the power
// meter; switchControlledPlayer hands control to the next best teammate.

function controlledPlayer() {
  var side = R.teams[R.playerTeam];
  var p = side.players[R.controlled];
  if (!p || p.sentOff) {
    for (var i = 0; i < side.players.length; i++) {
      if (!side.players[i].sentOff && side.players[i].pos !== 'GK') { R.controlled = i; return side.players[i]; }
    }
  }
  return p;
}

function readMoveInput(dt) {
  if (R.autoPilot) return; // the AI drives the ringed player during playtests
  var p = controlledPlayer();
  if (!p) return;
  var k = R.keys;
  var mx = 0, my = 0;
  if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
  if (k['KeyD'] || k['ArrowRight']) mx += 1;
  if (k['KeyW'] || k['ArrowUp']) my -= 1;
  if (k['KeyS'] || k['ArrowDown']) my += 1;
  var sprinting = !!(k['ShiftLeft'] || k['ShiftRight']);
  var top = playerTopSpeed(p) * (sprinting ? 1.38 : 1);
  if (mx !== 0 || my !== 0) {
    var d = Math.sqrt(mx * mx + my * my);
    p.vx = (mx / d) * top; p.vy = (my / d) * top;
    p.faceX = mx / d; p.faceY = my / d;
    p.sprinting = sprinting;
  } else {
    p.vx *= 0.7; p.vy *= 0.7; p.sprinting = false;
  }

  // Shooting: hold K or the mouse to charge, release to strike.
  var wantCharge = !!(k['KeyK'] || R.mouse.down);
  if (R.ball && R.ball.owner === p) {
    if (wantCharge) chargeShot(dt);
    else if (R.charging) releaseShot(p);
  } else {
    R.charging = false; R.charge = 0;
  }
}

// chargeShot fills the power meter while the shoot key is held.
function chargeShot(dt) {
  R.charging = true;
  R.charge = clamp(R.charge + dt * 1.5, 0, 1);
}

// releaseShot strikes at the attacked goal, aiming with the move keys;
// a full charge lifts the ball over the keeper.
function releaseShot(p) {
  var goal = attackGoal(p.side);
  var aimY = goal.y;
  if (R.keys['KeyW'] || R.keys['ArrowUp']) aimY -= 30;
  if (R.keys['KeyS'] || R.keys['ArrowDown']) aimY += 30;
  if (!R.keys['KeyW'] && !R.keys['KeyS']) aimY += (R.mouse.y - MID_Y) * 0.35;
  aimY = clamp(aimY, goal.top + 4, goal.bottom - 4);
  var power = 0.35 + R.charge * 0.65;
  var speed = 360 + power * 560;
  var lift = R.charge > 0.55 ? (R.charge - 0.55) * 620 : 0;
  registerShot(p, aimY);
  kickBall(p, goal.x, aimY, speed, lift);
  R.charging = false; R.charge = 0;
}

// passToTeammate plays the ball to a chosen teammate, led into his run.
function passToTeammate(passer, target) {
  if (!target || target === passer) return;
  var leadX = target.x + target.vx * 0.35 + R.dir[passer.side] * 10;
  var leadY = target.y + target.vy * 0.35;
  var d = dist(R.ball.x, R.ball.y, leadX, leadY);
  R.ball.passTarget = target;
  kickBall(passer, leadX, leadY, clamp(240 + d * 1.5, 280, 640), 0);
  R.passFlash = 1;
  commentOnPass(passer, target);
}

// bestPassTarget picks the teammate the pass arrow points at: open,
// ahead of the ball, and in the passer's facing cone when possible.
function bestPassTarget(passer) {
  var side = R.teams[passer.side];
  var best = null, bestScore = -1e9;
  for (var i = 0; i < side.players.length; i++) {
    var t = side.players[i];
    if (t === passer || t.sentOff || t.pos === 'GK') continue;
    var score = passLaneScore(passer, t);
    var ahead = (t.x - passer.x) * R.dir[passer.side];
    score += ahead * 0.5;
    var facing = (t.x - passer.x) * passer.faceX + (t.y - passer.y) * passer.faceY;
    if (facing > 0) score += 26;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

// passLaneScore rates how clean the lane to a teammate is: distance to
// the nearest opponent standing on the line.
function passLaneScore(from, to) {
  var opp = R.teams[1 - from.side].players;
  var minLane = 1e9;
  for (var i = 0; i < opp.length; i++) {
    var o = opp[i];
    if (o.sentOff) continue;
    var d = pointLineDistance(o.x, o.y, from.x, from.y, to.x, to.y);
    if (d < minLane) minLane = d;
  }
  var openness = 1e9;
  for (var j = 0; j < opp.length; j++) {
    if (opp[j].sentOff) continue;
    openness = Math.min(openness, dist(to.x, to.y, opp[j].x, opp[j].y));
  }
  return Math.min(minLane, 90) * 1.4 + Math.min(openness, 120) * 0.8;
}

function pointLineDistance(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay;
  var len2 = dx * dx + dy * dy || 1;
  var t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

// switchControlledPlayer moves the ring to the teammate nearest the ball
// (or the next outfield player when our side has possession).
function switchControlledPlayer() {
  var side = R.teams[R.playerTeam];
  var best = R.controlled, bestD = 1e9;
  for (var i = 0; i < side.players.length; i++) {
    var p = side.players[i];
    if (p.sentOff || p.pos === 'GK' || i === R.controlled) continue;
    var d = dist(p.x, p.y, R.ball.x, R.ball.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  R.controlled = best;
}

// attemptTackle lunges at the ball carrier: a clean poke wins it, a late
// or blind-side lunge is a foul (see resolveFoul in match.js).
function attemptTackle(p) {
  if (p.tackleCooldown > 0) return;
  p.tackleCooldown = 0.55;
  var b = R.ball;
  if (!b || !b.owner || b.owner.side === p.side) return;
  var carrier = b.owner;
  var d = dist(p.x, p.y, carrier.x, carrier.y);
  if (d > 34) return;
  var fromBehind = (p.x - carrier.x) * carrier.faceX + (p.y - carrier.y) * carrier.faceY < -4;
  var skill = (p.rat - 70) * 0.012;
  var roll = R.rng();
  if (!fromBehind && roll < 0.47 + skill) {
    b.owner = p; b.lastTouch = p.side; b.passTarget = null;
    carrier.kickCooldown = 0.3;
    if (p.side === R.playerTeam) R.controlled = R.teams[p.side].players.indexOf(p);
    pushTicker(p.name + ' wins it back with a clean tackle!');
  } else if (fromBehind || roll > 0.82) {
    resolveFoul(p, carrier, fromBehind);
  } else {
    p.vx = -p.vx * 0.3; p.vy = -p.vy * 0.3;
  }
}

function bindInput(canvas) {
  window.addEventListener('keydown', function (e) {
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    R.keys[e.code] = true;
    handleKeyPress(e.code);
  });
  window.addEventListener('keyup', function (e) { R.keys[e.code] = false; });
  canvas.addEventListener('mousemove', function (e) {
    var rect = canvas.getBoundingClientRect();
    R.mouse.x = (e.clientX - rect.left) * (VIEW_W / rect.width);
    R.mouse.y = (e.clientY - rect.top) * (VIEW_H / rect.height);
  });
  canvas.addEventListener('mousedown', function () { R.mouse.down = true; handleClick(); });
  window.addEventListener('mouseup', function () { R.mouse.down = false; });
}

function handleKeyPress(code) {
  if (R.phase === 'menu') { menuKey(code); return; }
  if (code === 'KeyP') { R.paused = !R.paused; return; }
  if (code === 'KeyT' && (R.phase === 'play' || R.phase === 'tactics')) {
    R.phase = R.phase === 'tactics' ? 'play' : 'tactics';
    return;
  }
  if (R.phase === 'tactics' || R.phase === 'halftime') { tacticsKey(code); return; }
  if (R.phase === 'fulltime' || R.phase === 'champions') { fulltimeKey(code); return; }
  if (R.phase === 'penalties') { penaltyKey(code); return; }
  if (R.phase !== 'play' && R.phase !== 'practice') return;
  var p = controlledPlayer();
  if (code === 'Tab' || code === 'Space') switchControlledPlayer();
  if (code === 'KeyJ' && R.ball && R.ball.owner === p) {
    var t = bestPassTarget(p);
    if (t) passToTeammate(p, t);
  }
  if (code === 'KeyL') attemptTackle(p);
}

function handleClick() {
  if (R.phase === 'menu') { menuClick(); return; }
  if (R.phase === 'tactics' || R.phase === 'halftime') { tacticsClick(); return; }
  if (R.phase === 'fulltime' || R.phase === 'champions') { fulltimeClick(); return; }
  if (R.phase === 'penalties') { penaltyClick(); return; }
  if (R.phase !== 'play' && R.phase !== 'practice') return;
  var p = controlledPlayer();
  if (R.ball && R.ball.owner === p) {
    var side = R.teams[R.playerTeam];
    for (var i = 0; i < side.players.length; i++) {
      var t = side.players[i];
      if (t === p || t.sentOff) continue;
      if (dist(R.mouse.x, R.mouse.y, t.x, t.y) < 30) { passToTeammate(p, t); return; }
    }
  }
}
