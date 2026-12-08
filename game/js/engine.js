// Match engine: pitch geometry, ball physics (friction, board bounces, rising shots),
// player locomotion and stamina. Pure simulation — no DOM, no rendering — so the same
// code runs in the browser and in the headless playtest.
import { clamp, dist } from './rng.js';

export const PITCH = {
  length: 105,          // metres, goal line to goal line
  width: 68,            // metres, board to board
  goalWidth: 7.3,       // between the posts
  goalDepth: 2.2,
  boxDepth: 16.5,
  boxWidth: 40.3,
  sixDepth: 5.5,
  sixWidth: 18.3,
  penaltySpot: 11,
  centreRadius: 9.15,
  cornerArc: 1,
};

export const TICK = 1 / 60;
export const HALF_SECONDS = 90;   // real seconds per half; the clock shows 45 compressed minutes

export function makeBall() {
  return {
    x: PITCH.length / 2, y: PITCH.width / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null,            // player holding the ball, or null when loose
    lastTouch: null,        // team index of the last player to touch it
    trail: [],              // recent positions, for the renderer's motion trail
    spin: 0,
  };
}

export function makePlayerRuntime(teamIndex, slot, spec) {
  return {
    teamIndex, slot, spec,
    name: spec.name, number: spec.number, role: spec.role,
    x: 0, y: 0, vx: 0, vy: 0,
    homeX: 0, homeY: 0,
    facing: teamIndex === 0 ? 0 : Math.PI,
    stamina: 100,
    runPhase: 0,
    speedNow: 0,
    sentOff: false,
    yellowCards: 0,
    goals: 0,
    diveT: 0,               // goalkeeper dive animation timer
    diveDir: 0,
    celebrateT: 0,
    thinkCooldown: 0,
    targetX: 0, targetY: 0,
    hasBallTicks: 0,
  };
}

// The referee: same locomotion fields as a player so steerPlayer drives him,
// plus officiating state (card scene, centre-point, whistle) the renderer reads.
// He never touches the ball or the players, so the match outcome is unchanged.
export function makeReferee() {
  return {
    x: PITCH.length / 2 - 4, y: PITCH.width / 2 - 9.5,
    vx: 0, vy: 0,
    facing: 0,
    runPhase: 0,
    speedNow: 0,
    stamina: 100,
    spec: { pace: 92, stamina: 100, skin: '#c98d5f', hair: '#1c1410' },
    mode: 'follow',           // follow | card | point | shootout
    card: null,               // 'yellow' | 'red' while a card scene runs
    cardT: 0,                 // seconds since the card scene began
    cardRaise: 0,             // 0 (arm down) .. 1 (card held high)
    offender: null,           // player being shown the card
    whistleT: 0,              // >0 while the whistle is at his lips
    pointT: 0,                // >0 while an arm points (centre circle / free kick)
    pointDir: 1,              // +1 toward the right goal, -1 toward the left
    spotX: 0, spotY: 0,       // shootout standing spot
  };
}

// Assistant referees (linesmen): one patrols each touchline in opposite halves,
// complementing the referee's diagonal. flagT > 0 while the flag is raised;
// flagKind says why (foul, offside, corner, goal kick, or the goal-confirm run).
export function makeAssistant(side) {
  // side 0: far touchline, left half. side 1: near touchline, right half.
  return {
    side,
    x: side === 0 ? 30 : 75,
    y: side === 0 ? 2.0 : PITCH.width - 2.0,
    vx: 0, vy: 0,
    facing: side === 0 ? 0 : Math.PI,
    runPhase: 0,
    speedNow: 0,
    stamina: 100,
    spec: { pace: 86, stamina: 100, skin: side === 0 ? '#8a5a3b' : '#f2c9a0', hair: '#101010' },
    flagT: 0,
    flagKind: null,
  };
}

// Fourth official: stands at halfway on the near touchline, raises the
// substitution board when a change is made.
export function makeFourthOfficial() {
  return {
    x: PITCH.length / 2 + 7, y: PITCH.width - 1.2,
    facing: -Math.PI / 2,
    spec: { pace: 60, stamina: 100, skin: '#e8b98d', hair: '#3a2412' },
    subT: 0,
    boardOn: 0, boardOff: 0,
  };
}

export function playerTopSpeed(player, sprinting) {
  const base = 4.2 + (player.spec.pace / 100) * 3.4;         // 4.2 .. 7.6 m/s
  const tired = 0.72 + 0.28 * (player.stamina / 100);
  return base * tired * (sprinting ? 1.28 : 1);
}

export function steerPlayer(player, tx, ty, speedScale, dt) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) { player.vx = 0; player.vy = 0; player.speedNow = 0; return; }
  const top = playerTopSpeed(player, speedScale > 1.05) * speedScale;
  const want = Math.min(top, d / Math.max(dt, 1e-4));
  const accel = 26 * dt;
  player.vx += clamp((dx / d) * want - player.vx, -accel, accel);
  player.vy += clamp((dy / d) * want - player.vy, -accel, accel);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speedNow = Math.hypot(player.vx, player.vy);
  if (player.speedNow > 0.4) player.facing = Math.atan2(player.vy, player.vx);
  player.runPhase += player.speedNow * dt * 2.4;
}

export function applyStaminaDrain(player, sprinting, pressing, dt) {
  const drain = (sprinting ? 3.4 : pressing ? 2.2 : 0.55) * (110 - player.spec.stamina) / 40;
  player.stamina = clamp(player.stamina - drain * dt, 0, 100);
}

export function applyStaminaRecovery(player, dt) {
  if (player.speedNow < 2.2) player.stamina = clamp(player.stamina + 1.1 * dt, 0, 100);
}

export function kickBall(ball, from, angle, power, lift = 0) {
  ball.owner = null;
  ball.x = from.x + Math.cos(angle) * 0.55;
  ball.y = from.y + Math.sin(angle) * 0.55;
  ball.kickX = ball.x;
  ball.kickY = ball.y;
  ball.beatenBy = null;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0.05);
  ball.lastTouch = from.teamIndex;
  ball.trail.length = 0;
}

export function stepBallPhysics(ball, dt) {
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * 0.62;
    ball.y = o.y + Math.sin(o.facing) * 0.62;
    ball.z = 0; ball.vz = 0;
    ball.vx = o.vx; ball.vy = o.vy;
    pushTrail(ball);
    return 'owned';
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 22 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const decel = ball.z > 0.2 ? 1.1 : 7.5;               // rolling friction vs air drag
    const ns = Math.max(0, speed - decel * dt);
    ball.vx *= ns / speed; ball.vy *= ns / speed;
    ball.spin += ns * dt * 3;
  }
  pushTrail(ball);
  return resolveBoundaries(ball);
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 24) ball.trail.shift();
}

// Long sides are rooftop boards: the ball banks back into play.
// Goal lines are soccer rules: goal, corner, or goal kick — match.js decides the restart.
export function resolveBoundaries(ball) {
  if (ball.y < 0.25) { ball.y = 0.25; ball.vy = Math.abs(ball.vy) * 0.72; return 'board'; }
  if (ball.y > PITCH.width - 0.25) { ball.y = PITCH.width - 0.25; ball.vy = -Math.abs(ball.vy) * 0.72; return 'board'; }
  const midY = PITCH.width / 2;
  const inGoalMouth = Math.abs(ball.y - midY) < PITCH.goalWidth / 2 && ball.z < 2.4;
  if (ball.x < 0) return inGoalMouth ? 'goal-left' : 'out-left';
  if (ball.x > PITCH.length) return inGoalMouth ? 'goal-right' : 'out-right';
  return 'play';
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      if (a.sentOff || b.sentOff) continue;
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0.001 && d < 0.85) {
        const push = (0.85 - d) / 2;
        const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
  for (const p of players) {
    p.x = clamp(p.x, -1.5, PITCH.length + 1.5);
    p.y = clamp(p.y, 0.4, PITCH.width - 0.4);
  }
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
