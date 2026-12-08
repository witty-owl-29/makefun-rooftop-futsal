// Tactics: live formation switching, the stepover skill move, and fresh-legs
// substitution impact. Formations are real 7v7 shapes; switching recomputes
// every home position so the whole team visibly reshapes, and the AI picks
// its shape from the score and the clock (low block when protecting a lead,
import { FORMATIONS } from './teams.js';
import { PITCH } from './engine.js';
import { attackDirection, ownGoalXFor, teamPlayers } from './ai.js';
import { clamp, dist } from './rng.js';

export const FORMATION_ORDER = ['3-2-1', '2-3-1', '2-2-2'];

export const FORMATION_LABELS = {
  '3-2-1': '3-2-1 · LOW BLOCK',
  '2-3-1': '2-3-1 · BALANCED',
  '2-2-2': '2-2-2 · ALL-OUT ATTACK',
};

export function formationHome(teamIndex, slot, formationName) {
  const slotPos = FORMATIONS[formationName][slot];
  const dir = attackDirection(teamIndex);
  return {
    x: ownGoalXFor(teamIndex) + dir * slotPos[0] * PITCH.length,
    y: slotPos[1] * PITCH.width,
  };
}

export function applyFormation(match, teamIndex, formationName) {
  match.formations[teamIndex] = formationName;
  for (const p of match.players) {
    if (p.teamIndex !== teamIndex || p.sentOff) continue;
    const home = formationHome(teamIndex, p.slot, formationName);
    p.homeX = home.x;
    p.homeY = home.y;
  }
  return formationName;
}

export function nextFormation(current) {
  const i = FORMATION_ORDER.indexOf(current);
  return FORMATION_ORDER[(i + 1) % FORMATION_ORDER.length];
}

export function chooseAiFormation(match, teamIndex) {
  const diff = match.score[teamIndex] - match.score[1 - teamIndex];
  const minutes = match.displayMinutes();
  if (diff < 0 && minutes > 55) return '2-2-2';
  if (diff > 0 && minutes > 65) return '3-2-1';
  return match.teams[teamIndex].formation;
}

export function stepoverTarget(match, carrier) {
  const dir = attackDirection(carrier.teamIndex);
  let nearest = null, nearestD = Infinity;
  for (const o of teamPlayers(match, 1 - carrier.teamIndex)) {
    if (o.sentOff || o.role === 'GK') continue;
    const d = dist(o.x, o.y, carrier.x, carrier.y);
    if (d < nearestD) { nearestD = d; nearest = o; }
  }
  if (!nearest || nearestD > 4.6) return null;
  const side = carrier.y <= nearest.y ? -1 : 1;
  return {
    defender: nearest,
    x: clamp(carrier.x + dir * 4.2, 2, PITCH.length - 2),
    y: clamp(carrier.y + side * 3.4, 2, PITCH.width - 2),
  };
}

export function doStepover(match, carrier) {
  if (!carrier || carrier.skillCooldown > 0 || match.ball.owner !== carrier) return false;
  const plan = stepoverTarget(match, carrier);
  if (!plan) return false;
  carrier.skillT = 0.5;
  carrier.skillCooldown = 2.4;
  carrier.skillTargetX = plan.x;
  carrier.skillTargetY = plan.y;
  carrier.stamina = clamp(carrier.stamina - 4, 0, 100);
  plan.defender.beatenT = 0.8;
  plan.defender.facing = Math.atan2(carrier.y - plan.defender.y, carrier.x - plan.defender.x) + Math.PI;
  match.momentum = clamp(match.momentum + (carrier.teamIndex === 0 ? 0.08 : -0.08), -1, 1);
  return true;
}

export const SUB_IMPACT_SECONDS = 20;
export const SUB_IMPACT_PACE = 1.14;
export const BEATEN_PACE = 0.35;
