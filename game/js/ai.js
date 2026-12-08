// Team AI: the decisions that make a move look shaped rather than chased.
// Passing lanes are scored, the nearest two defenders press while the rest cover,
// teammates sprint into space ahead of the ball, and the keeper reads shots early.
// Difficulty scales reaction delay, pressing appetite and error rates.
import { PITCH, ballSpeed } from './engine.js';
import { clamp, dist, dist2 } from './rng.js';

export function attackDirection(teamIndex) {
  return teamIndex === 0 ? 1 : -1;
}

export function goalXFor(teamIndex) {
  return teamIndex === 0 ? PITCH.length : 0;
}

export function ownGoalXFor(teamIndex) {
  return teamIndex === 0 ? 0 : PITCH.length;
}

export function teamPlayers(match, teamIndex) {
  return match.players.filter((p) => p.teamIndex === teamIndex && !p.sentOff);
}

export function nearestTo(match, teamIndex, x, y, excludeRole = null) {
  let best = null, bestD = Infinity;
  for (const p of teamPlayers(match, teamIndex)) {
    if (excludeRole && p.role === excludeRole) continue;
    const d = dist2(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// How open is the passing lane from the carrier to a teammate? Samples the segment and
// counts opponents standing on it; a clear lane into space scores highest.
export function laneOpenness(match, from, to) {
  const opponents = teamPlayers(match, 1 - from.teamIndex);
  let blocked = 0;
  for (let s = 0.2; s <= 0.85; s += 0.16) {
    const sx = from.x + (to.x - from.x) * s;
    const sy = from.y + (to.y - from.y) * s;
    for (const o of opponents) {
      if (dist2(o.x, o.y, sx, sy) < 3.2 * 3.2) blocked++;
    }
  }
  return clamp(1 - blocked * 0.22, 0, 1);
}

export function choosePassTarget(match, carrier, difficulty, through = false) {
  const dir = attackDirection(carrier.teamIndex);
  let best = null, bestScore = -Infinity;
  for (const mate of teamPlayers(match, carrier.teamIndex)) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * dir;
    const lane = laneOpenness(match, carrier, mate);
    const space = spaceAround(match, mate);
    let score = lane * 2.4 + space * 0.05 + clamp(forward, -12, 30) * 0.06;
    if (through) score += clamp(forward, 0, 34) * 0.10;
    score += match.rng.range(-0.25, 0.25);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best) return null;
  // Difficulty error: a share of passes are sprayed into empty grass.
  if (match.rng.chance(difficulty.passErrorRate)) {
    return { player: best, aimX: best.x + match.rng.range(-9, 9), aimY: best.y + match.rng.range(-7, 7), stray: true };
  }
  const lead = through ? 6.5 : 1.6;
  return {
    player: best,
    aimX: best.x + best.vx * 0.35 + dir * lead * 0.4,
    aimY: best.y + best.vy * 0.35,
    stray: false,
  };
}

export function spaceAround(match, player) {
  let nearest = Infinity;
  for (const o of teamPlayers(match, 1 - player.teamIndex)) {
    nearest = Math.min(nearest, dist(o.x, o.y, player.x, player.y));
  }
  return nearest === Infinity ? 20 : nearest;
}

export function decideCarrierAction(match, carrier, difficulty) {
  const dir = attackDirection(carrier.teamIndex);
  const goalX = goalXFor(carrier.teamIndex);
  const distGoal = dist(carrier.x, carrier.y, goalX, PITCH.width / 2);
  const pressure = nearestOpponentDistance(match, carrier);
  const angleToGoal = Math.abs(Math.atan2(PITCH.width / 2 - carrier.y, (goalX - carrier.x) * dir));
  // Shooting appetite scales with difficulty: a Legend carrier is ruthless in
  // range, a Beginner carrier needs the chance gift-wrapped. In range, the
  // carrier works a shot instead of recycling possession sideways.
  const angleLimit = 0.85 + difficulty.shotAccuracy * 0.3;
  const shootRange = 30 + difficulty.shotAccuracy * 8;
  if (distGoal < shootRange && angleToGoal < angleLimit) {
    const close = distGoal < 17;
    // Mid-range shots stay selective so carriers carry the ball into close
    // range, where finishing (and goals) actually happen.
    const shootBias = clamp(
      (close ? 0.3 : 0.12) + (carrier.spec.shot / 100) * (close ? 0.5 : 0.22) + (difficulty.shotAccuracy - 0.55) * (close ? 0.55 : 0.85),
      0.05, 0.97);
    if (match.rng.chance(shootBias)) return { type: 'shoot' };
  }
  const inRange = distGoal < 36;
  const passPressure = inRange ? 5.2 - difficulty.shotAccuracy * 2.2 : 5;
  if (pressure < passPressure || (!inRange && match.rng.chance(0.3))) {
    const pass = choosePassTarget(match, carrier, difficulty, distGoal > 40);
    if (pass) return { type: 'pass', pass };
  }
  return { type: 'dribble' };
}

export function nearestOpponentDistance(match, player) {
  let best = Infinity;
  for (const o of teamPlayers(match, 1 - player.teamIndex)) {
    best = Math.min(best, dist(o.x, o.y, player.x, player.y));
  }
  return best;
}

// Pressing: the closest defender hunts the carrier, the second cuts the best lane,
// everyone else drops into a compact block. Returns a Map player -> {x, y, sprint}.
export function pressingAssignments(match, teamIndex, difficulty) {
  const ball = match.ball;
  const dir = attackDirection(teamIndex);
  const ownGoalX = ownGoalXFor(teamIndex);
  const out = new Map();
  const defenders = teamPlayers(match, teamIndex).filter((p) => p.role !== 'GK');
  const sorted = [...defenders].sort((a, b) =>
    dist2(a.x, a.y, ball.x, ball.y) - dist2(b.x, b.y, ball.x, ball.y));
  const carrier = ball.owner;
  sorted.forEach((p, i) => {
    if (i === 0 && carrier) {
      out.set(p, { x: carrier.x - dir * 0.8, y: carrier.y, sprint: true, press: true });
    } else if (i === 1 && carrier && difficulty.pressIntensity > 0.45) {
      out.set(p, { x: carrier.x + dir * 5.5, y: carrier.y + (carrier.y < PITCH.width / 2 ? 3.5 : -3.5), sprint: true, press: true });
    } else {
      const lineX = ownGoalX + dir * (14 + (ball.x - ownGoalX) * dir * 0.28);
      const slotY = clamp(p.homeY + (ball.y - PITCH.width / 2) * 0.35, 4, PITCH.width - 4);
      out.set(p, { x: clamp(lineX + (p.homeX - ownGoalX) * dir * 0.35, 2, PITCH.length - 2), y: slotY, sprint: false });
    }
  });
  return out;
}

// Attacking shape: teammates sprint into space ahead of the ball so the carrier
// always has a forward triangle; the far winger holds width.
export function runIntoSpace(match, player, difficulty) {
  const dir = attackDirection(player.teamIndex);
  const ball = match.ball;
  const ahead = clamp((ball.x - ownGoalXFor(player.teamIndex)) * dir, 0, PITCH.length);
  const push = player.role === 'FW' ? 26 : player.role === 'MF' ? 16 : 6;
  const lineX = ownGoalXFor(player.teamIndex) + dir * clamp(ahead * 0.55 + push, 6, PITCH.length - 8);
  const widthPull = (ball.y - PITCH.width / 2) * (player.homeY > PITCH.width / 2 ? 0.18 : -0.18);
  return {
    x: clamp(lineX + (player.homeX - ownGoalXFor(player.teamIndex)) * dir * 0.22, 2, PITCH.length - 2),
    y: clamp(player.homeY + widthPull, 3, PITCH.width - 3),
    sprint: difficulty.pressIntensity > 0.5 && player.stamina > 30,
  };
}

// Keeper: holds an arc in front of goal, shuffles with the ball's angle, and dives
// when a shot is on its way. Returns {x, y} plus a dive trigger the match resolves.
export function goalkeeperPlan(match, keeper, difficulty) {
  const ownGoalX = ownGoalXFor(keeper.teamIndex);
  const dir = attackDirection(keeper.teamIndex);
  const ball = match.ball;
  const midY = PITCH.width / 2;
  const ballDist = Math.abs(ball.x - ownGoalX);
  const arcDepth = clamp(2.0 + (PITCH.length - ballDist) * 0.022, 2.0, 4.4);
  const angleY = midY + (ball.y - midY) * clamp(1 - ballDist / 70, 0.25, 0.8);
  const plan = { x: ownGoalX + dir * arcDepth, y: clamp(angleY, midY - 4.2, midY + 4.2), dive: null };
  const incoming = !ball.owner && ballSpeed(ball) > 9 &&
    ((dir === 1 && ball.vx < -4) || (dir === -1 && ball.vx > 4));
  if (incoming && ballDist < 30) {
    const t = ballDist / Math.max(1, Math.abs(ball.vx));
    const crossY = ball.y + ball.vy * t;
    if (Math.abs(crossY - midY) < PITCH.goalWidth / 2 + 1.5) {
      plan.dive = { dir: Math.sign(crossY - keeper.y) || 1, crossY, t };
      plan.y = clamp(crossY, midY - 4.6, midY + 4.6);   // dive toward the ball's line
    }
  }
  return plan;
}

export function keeperSaveChance(difficulty, shotPower, placement) {
  // A keeper who reaches the shot's line usually keeps it out; power and
  // corner placement are what beat him. Difficulty shifts the whole curve.
  const base = 0.42 + difficulty.keeperSaveRate * 0.56;
  const powerPenalty = clamp((shotPower - 16) * 0.005, 0, 0.08);
  const placementPenalty = clamp(Math.abs(placement) * 0.03, 0, 0.09);
  return clamp(base - powerPenalty - placementPenalty, 0.05, 0.93);
}
