// ai.js — how the other thirteen players think. Teammates hold the
// formation shape and run into space; the defending side presses with
// two players while the rest keep their shape — nobody chases the ball
// in a swarm. choosePassTarget, updatePressing, goalkeeperReact and
// runIntoSpace are the four decisions that shape a move.

var DIFFICULTY = [
  { name: 'Amateur', aiSpeed: 0.86, press: 0.55, keeper: 0.55, react: 0.30 },
  { name: 'Pro', aiSpeed: 0.98, press: 0.80, keeper: 0.78, react: 0.20 },
  { name: 'Legend', aiSpeed: 1.08, press: 1.00, keeper: 0.95, react: 0.12 },
];

function difficulty() { return DIFFICULTY[R.difficulty]; }

function isHumanControlled(p) {
  if (R.autoPilot) return false; // playtest drives both sides with the AI
  return p.side === R.playerTeam && R.teams[p.side].players[R.controlled] === p;
}

// updateAI runs every non-human player for one tick.
function updateAI(dt) {
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.sentOff || isHumanControlled(p)) continue;
      p.sprinting = false;
      var owner = R.ball ? R.ball.owner : null; // re-read: a kick may free the ball mid-tick
      if (R.mode === 'practice') {
        // practice: only the keeper plays; everyone else holds position
        if (p.pos === 'GK' && p.side === 1) updateGoalkeeper(p, dt);
        else { p.vx = 0; p.vy = 0; }
        continue;
      }
      if (p.pos === 'GK') { updateGoalkeeper(p, dt); continue; }
      if (owner === p) { updateCarrier(p, dt); continue; }
      if (owner && owner.side === s) { updateSupport(p, dt); continue; }
      if (owner && owner.side !== s) { updatePressing(p, dt); continue; }
      updateLooseBall(p, dt);
    }
  }
}

// shapeTarget is where a player stands in the team shape: the formation
// slot shifted toward the ball so the whole side moves as one block.
function shapeTarget(p) {
  var home = slotToPitch(p.side, R.teams[p.side].formation.slots[p.slot]);
  var shiftX = (R.ball.x - MID_X) * 0.34;
  var shiftY = (R.ball.y - MID_Y) * 0.18;
  return {
    x: clamp(home.x + shiftX, PITCH.x0 + 16, PITCH.x1 - 16),
    y: clamp(home.y + shiftY, PITCH.y0 + 16, PITCH.y1 - 16),
  };
}

// updateSupport: teammates of the carrier offer angles and make runs.
function updateSupport(p, dt) {
  var target = shapeTarget(p);
  var run = runIntoSpace(p);
  if (run) target = run;
  var d = moveToward(p, target.x, target.y, playerTopSpeed(p) * difficulty().aiSpeed * (run ? 1.14 : 0.9), dt);
  if (run && d > 40) p.sprinting = true;
}

// runIntoSpace sends the best-placed forward beyond the defensive line
// when his side has the ball in the middle third.
function runIntoSpace(p) {
  var owner = R.ball.owner;
  if (!owner || owner.side !== p.side || p.pos !== 'FW') return null;
  var progress = (owner.x - MID_X) * R.dir[p.side];
  if (progress < -170) return null;
  var goal = attackGoal(p.side);
  var laneY = clamp(p.homeY + (p.y < MID_Y ? -46 : 46), PITCH.y0 + 34, PITCH.y1 - 34);
  return { x: goal.x - R.dir[p.side] * 130, y: laneY };
}

// updatePressing: the nearest defender closes the carrier down, the
// second nearest steps into the best pass lane, everyone else holds
// the shape and marks the nearest opponent. Two press, five keep shape.
function updatePressing(p, dt) {
  var carrier = R.ball.owner;
  if (!carrier) { updateLooseBall(p, dt); return; }
  var mates = R.teams[p.side].players;
  var rank = pressRank(p, carrier);
  var top = playerTopSpeed(p) * difficulty().aiSpeed;
  if (rank === 0) {
    var lead = 10;
    moveToward(p, carrier.x + carrier.vx * 0.12, carrier.y + carrier.vy * 0.12, top * (0.90 + difficulty().press * 0.14), dt);
    p.sprinting = dist(p.x, p.y, carrier.x, carrier.y) > 60;
    if (dist(p.x, p.y, carrier.x, carrier.y) < 30) attemptTackle(p);
    return;
  }
  if (rank === 1) {
    var lane = choosePassTarget(carrier);
    if (lane) {
      var mx = (carrier.x + lane.x) / 2, my = (carrier.y + lane.y) / 2;
      moveToward(p, mx, my, top * 0.94, dt);
      return;
    }
  }
  var shape = shapeTarget(p);
  var mark = nearestOpponent(p);
  if (mark && dist(p.x, p.y, mark.x, mark.y) < 150) {
    var goal = goalMouth(p.side);
    shape = { x: (mark.x + goal.x) / 2 + (mark.x - goal.x) * 0.18, y: (mark.y + goal.y) / 2 + (mark.y - goal.y) * 0.18 };
  }
  // shape-keepers never crowd the carrier: only the two pressers close in
  var dc = dist(shape.x, shape.y, carrier.x, carrier.y);
  if (dc < 108 && dc > 0.01) {
    shape.x = carrier.x + ((shape.x - carrier.x) / dc) * 108;
    shape.y = carrier.y + ((shape.y - carrier.y) / dc) * 108;
    shape.x = clamp(shape.x, PITCH.x0 + 14, PITCH.x1 - 14);
    shape.y = clamp(shape.y, PITCH.y0 + 14, PITCH.y1 - 14);
  }
  moveToward(p, shape.x, shape.y, top * 0.85, dt);
  // hard floor: a shape-keeper caught close to the carrier backs away,
  // so at most the two pressers are ever within tackling range
  var dcNow = dist(p.x, p.y, carrier.x, carrier.y);
  if (dcNow < 105 && dcNow > 0.01) {
    p.vx = ((p.x - carrier.x) / dcNow) * top;
    p.vy = ((p.y - carrier.y) / dcNow) * top;
  }
}

// pressRank orders a defending side by distance to the carrier.
function pressRank(p, carrier) {
  var mates = R.teams[p.side].players;
  var myD = dist(p.x, p.y, carrier.x, carrier.y);
  var rank = 0;
  for (var i = 0; i < mates.length; i++) {
    var m = mates[i];
    if (m === p || m.sentOff || m.pos === 'GK') continue;
    if (dist(m.x, m.y, carrier.x, carrier.y) < myD) rank++;
  }
  return rank;
}

function nearestOpponent(p) {
  var opp = R.teams[1 - p.side].players;
  var best = null, bestD = 1e9;
  for (var i = 0; i < opp.length; i++) {
    if (opp[i].sentOff || opp[i].pos === 'GK') continue;
    var d = dist(p.x, p.y, opp[i].x, opp[i].y);
    if (d < bestD) { bestD = d; best = opp[i]; }
  }
  return best;
}

function nearestOpponentTo(x, y, side) {
  var opp = R.teams[1 - side].players;
  var bestD = 1e9;
  for (var i = 0; i < opp.length; i++) {
    if (opp[i].sentOff) continue;
    bestD = Math.min(bestD, dist(x, y, opp[i].x, opp[i].y));
  }
  return bestD;
}

// updateLooseBall: with nobody in possession, the nearest player of each
// side goes for it and the rest recover their shape.
function updateLooseBall(p, dt) {
  var mates = R.teams[p.side].players;
  var myD = dist(p.x, p.y, R.ball.x, R.ball.y);
  var nearest = true;
  for (var i = 0; i < mates.length; i++) {
    var m = mates[i];
    if (m === p || m.sentOff || m.pos === 'GK') continue;
    if (dist(m.x, m.y, R.ball.x, R.ball.y) < myD) nearest = false;
  }
  var top = playerTopSpeed(p) * difficulty().aiSpeed;
  if (nearest) {
    var leadT = clamp(myD / 300, 0, 0.5);
    moveToward(p, R.ball.x + R.ball.vx * leadT, R.ball.y + R.ball.vy * leadT, top, dt);
    p.sprinting = myD > 70;
  } else {
    var shape = shapeTarget(p);
    moveToward(p, shape.x, shape.y, top * 0.8, dt);
  }
}

// choosePassTarget is the AI's pass choice: the teammate with the
// cleanest lane who also moves the attack forward.
function choosePassTarget(passer) {
  return bestPassTarget(passer);
}

// updateCarrier decides for an AI ball carrier: shoot in range, pass
// under pressure, otherwise dribble into the space ahead.
function updateCarrier(p, dt) {
  var goal = attackGoal(p.side);
  var distGoal = dist(p.x, p.y, goal.x, goal.y);
  var pressure = nearestOpponentTo(p.x, p.y, p.side);
  var top = playerTopSpeed(p) * difficulty().aiSpeed;
  p.decideT = (p.decideT || 0) - dt;

  var shootRange = p.pos === 'FW' ? 345 : 265;
  if (distGoal < shootRange && p.decideT <= 0) {
    var angle = Math.abs(p.y - MID_Y);
    if (angle < 175 || distGoal < 205) {
      var keeper = R.teams[1 - p.side].players[0];
      var farCorner = keeper.y < MID_Y ? 1 : -1;
      var aimY = clamp(goal.y + farCorner * (24 + R.rng() * 14), goal.top + 5, goal.bottom - 5);
      var power = clamp(1 - distGoal / 460, 0.4, 1);
      registerShot(p, aimY);
      kickBall(p, goal.x, aimY, 400 + power * 540, power > 0.7 ? 130 : 0);
      p.decideT = 0.4;
      return;
    }
  }
  if (p.decideT <= 0 && (pressure < 64 || R.rng() < 0.014)) {
    var target = choosePassTarget(p);
    if (target && passLaneScore(p, target) > 18) {
      passToTeammate(p, target);
      p.decideT = 0.35;
      return;
    }
  }
  // dribble: head for goal, veering away from the nearest presser
  var tx = goal.x, ty = clamp(p.y + (MID_Y - p.y) * 0.25, PITCH.y0 + 30, PITCH.y1 - 30);
  var presser = nearestOpponent(p);
  if (presser && dist(p.x, p.y, presser.x, presser.y) < 90) {
    ty = clamp(p.y + (p.y < presser.y ? -70 : 70), PITCH.y0 + 26, PITCH.y1 - 26);
  }
  moveToward(p, tx, ty, top * 1.03, dt);
  p.sprinting = pressure > 90 && distGoal > 200;
}

// updateGoalkeeper keeps the keeper on the ball's angle, then
// goalkeeperReact throws him at a shot he can reach.
function updateGoalkeeper(p, dt) {
  var goal = goalMouth(p.side);
  var out = R.dir[p.side] * 20;
  var b = R.ball;
  var angleY = clamp(b.y, goal.top - 6, goal.bottom + 6);
  var depth = clamp(dist(b.x, b.y, goal.x, goal.y) / 14, 14, 46);
  var tx = goal.x + R.dir[p.side] * depth;
  var ty = lerp(goal.y, angleY, 0.72);

  if (b.owner === p) {
    // distribute: roll it to the most open teammate after a beat
    p.decideT = (p.decideT || 0) + dt;
    moveToward(p, goal.x + out + R.dir[p.side] * 26, goal.y, playerTopSpeed(p) * 0.6, dt);
    if (p.decideT > 0.7) {
      var target = choosePassTarget(p);
      if (target) passToTeammate(p, target);
      p.decideT = 0;
    }
    return;
  }
  if (goalkeeperReact(p, dt)) return;
  moveToward(p, tx, ty, playerTopSpeed(p) * 1.05, dt);
}

// goalkeeperReact reads a shot's line and dives: catches slow balls,
// parries fast ones wide, and is beaten by well-placed power. A human
// reaction delay comes first — close-range corners beat any keeper.
function goalkeeperReact(p, dt) {
  var b = R.ball;
  if (b.owner || b.z > 44) { p.reactPending = false; return false; }
  var goal = goalMouth(p.side);
  var towardGoal = (goal.x - b.x) * b.vx > 0;
  var speed = ballSpeed();
  if (!towardGoal || speed < 240) { p.reactPending = false; return false; }
  var tHit = Math.abs(goal.x - b.x) / Math.max(Math.abs(b.vx), 1);
  if (tHit > 0.6) return false; // still reading the shot; shuffle on the angle
  var predY = b.y + b.vy * tHit;
  if (predY < goal.top - 14 || predY > goal.bottom + 14) return false; // going wide
  if (p.diveT <= 0 && !p.reactPending) {
    p.reactPending = true;
    p.reactT = difficulty().react * (1.25 - difficulty().keeper * 0.35);
  }
  if (p.reactPending) {
    p.reactT -= dt;
    if (p.reactT > 0) {
      moveToward(p, goal.x + R.dir[p.side] * 14, lerp(p.y, predY, 0.3), playerTopSpeed(p) * 0.7, dt);
      return true;
    }
    p.reactPending = false;
    p.diveT = 0.55;
    var readError = (R.rng() - 0.5) * 44 * (1 - difficulty().keeper * 0.7);
    p.diveY = predY + readError;
    p.diveDirY = p.diveY >= p.y ? 1 : -1;
  }
  var reach = 104 * difficulty().keeper + (p.rat - 75) * 1.6;
  moveToward(p, goal.x + R.dir[p.side] * 8, p.diveY, reach * 3.0, dt);
  var d = dist(b.x, b.y, p.x, p.y);
  if (d < 23) {
    R.stats[p.side].saves++;
    if (speed < 430) {
      b.owner = p; b.lastTouch = p.side; b.vx = 0; b.vy = 0; b.passTarget = null;
      pushTicker('Held! ' + p.name + ' reads it all the way.');
    } else {
      b.vx = -b.vx * 0.32;
      b.vy = (b.y < MID_Y ? -1 : 1) * (150 + R.rng() * 120);
      b.lastTouch = p.side;
      pushTicker('Parried away by ' + p.name + '!');
    }
    playSaveThud();
    return true;
  }
  return true;
}
