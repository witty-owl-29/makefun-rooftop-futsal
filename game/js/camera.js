// Broadcast cameras: the wide match view plus three close-ups that cut in
// on the moments a TV director would zoom — the goal celebration (scorer's
// knee-slide), the penalty shootout (taker against keeper), and the referee
// showing a card while the offender protests. Cameras are pure functions of
import { VIEW, toScreenX, toScreenY } from './render.js';
import { PITCH } from './engine.js';

export const GOAL_CAMERA_ZOOM = 2.15;
export const PENALTY_CAMERA_ZOOM = 1.95;
export const CARD_CAMERA_ZOOM = 2.0;

export function goalCamera(match) {
  const scorer = match.players.find((p) => p.kneeSlideT > 0)
    ?? match.players.filter((p) => p.teamIndex === match.lastGoalTeam)
      .sort((a, b) => b.celebrateT - a.celebrateT)[0];
  if (!scorer) return null;
  const dir = scorer.teamIndex === 0 ? 1 : -1;
  return { mode: 'goal', x: scorer.x + dir * 5, y: scorer.y - 5.5, zoom: GOAL_CAMERA_ZOOM };
}

export function penaltyCamera(match) {
  const s = match.shootout;
  if (!s || !s.taker) return null;
  const goalX = s.taker.teamIndex === 0 ? PITCH.length : 0;
  return { mode: 'penalty', x: (s.ballX + goalX) / 2, y: PITCH.width / 2, zoom: PENALTY_CAMERA_ZOOM };
}

export function cardCamera(match) {
  const ref = match.referee;
  if (ref.mode !== 'card' || !ref.offender || ref.cardRaise <= 0.25) return null;
  return {
    mode: 'card',
    x: (ref.x + ref.offender.x) / 2,
    y: (ref.y + ref.offender.y) / 2,
    zoom: CARD_CAMERA_ZOOM,
  };
}

export function cameraForMatch(match) {
  if (match.phase === 'goal') return goalCamera(match);
  if (match.phase === 'shootout' || match.phase === 'shootout-end') return penaltyCamera(match);
  return cardCamera(match);
}

export function applyCamera(ctx, cam) {
  if (!cam) return;
  const fx = toScreenX(cam.x), fy = toScreenY(cam.y);
  ctx.translate(VIEW.width / 2, 302);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-fx, -fy);
}

export function drawTurfApron(ctx) {
  ctx.fillStyle = '#0d6b49';
  ctx.fillRect(toScreenX(-45), toScreenY(-32), toScreenX(PITCH.length + 45) - toScreenX(-45), toScreenY(PITCH.width + 32) - toScreenY(-32));
}
