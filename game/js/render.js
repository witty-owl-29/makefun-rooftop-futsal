// Renderer: the rooftop pitch, shaped footballers with readable shirt numbers,
// the ball with its trail, and stands full of spectators who react to the match.
// Everything is drawn from simulation state; animation phases come from match time,
// so a staged shot renders identically on every run.
import { PITCH } from './engine.js';
import { clamp } from './rng.js';

export const VIEW = {
  width: 1280, height: 600,
  pitchX: 70, pitchY: 84, pitchW: 1140, pitchH: 424,
};
const SX = VIEW.pitchW / PITCH.length;
const SY = VIEW.pitchH / PITCH.width;

export const toScreenX = (x) => VIEW.pitchX + x * SX;
export const toScreenY = (y) => VIEW.pitchY + y * SY;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- crowd -------------------------------------------------------------------
// Spectators are seeded once per match: heads, bodies, team scarves. Their motion
// is a pure function of match.crowdMood and match.crowdT, so screenshots stage
// celebration, tension or a Mexican wave deterministically.

export function buildCrowd(rng, teams) {
  const crowd = [];
  const shirts = [teams[0].kit, teams[1].kit, '#e8ecf5', '#39415f', '#ffb703', '#8ecae6'];
  const skins = ['#f2c9a0', '#e8b98d', '#c98d5f', '#8a5a3b', '#6e4525', '#f7d7b5'];
  const addRow = (y, scale, count) => {
    for (let i = 0; i < count; i++) {
      const x = 26 + (VIEW.width - 52) * (i / (count - 1)) + rng.range(-3, 3);
      crowd.push({
        x, y: y + rng.range(-2, 2), scale,
        skin: rng.pick(skins),
        shirt: rng.pick(shirts),
        scarf: rng.chance(0.4) ? rng.pick([teams[0].kit, teams[1].kit]) : null,
        phase: rng.range(0, Math.PI * 2),
        row: y,
      });
    }
  };
  addRow(30, 0.92, 96);
  addRow(48, 1.0, 92);
  addRow(66, 1.08, 88);
  addRow(540, 1.15, 90);
  addRow(566, 1.3, 84);
  return crowd;
}

function drawSpectator(ctx, s, mood, t) {
  let jump = 0, armsUp = false, handsOnHead = false, lean = 0;
  if (mood === 'celebrate') {
    jump = Math.abs(Math.sin(t * 6 + s.phase)) * 7 * s.scale;
    armsUp = true;
  } else if (mood === 'tense') {
    handsOnHead = true;
    lean = 3.2 * s.scale;
    jump = Math.sin(t * 1.4 + s.phase) * 0.8;
  } else if (mood === 'wave') {
    const wavePhase = Math.sin(t * 3.2 - s.x * 0.018 + s.phase * 0.15);
    jump = wavePhase > 0.55 ? (wavePhase - 0.55) * 16 * s.scale : 0;
    armsUp = wavePhase > 0.55;
  } else {
    jump = Math.sin(t * 2 + s.phase) * 1.1;
  }
  const x = s.x, y = s.y - jump;
  const sc = s.scale;
  // body
  ctx.fillStyle = s.shirt;
  roundRect(ctx, x - 5 * sc, y + 3 * sc + lean, 10 * sc, 11 * sc, 3 * sc);
  ctx.fill();
  if (s.scarf) {
    ctx.fillStyle = s.scarf;
    ctx.fillRect(x - 5 * sc, y + 4 * sc + lean, 10 * sc, 2.4 * sc);
  }
  // arms
  ctx.strokeStyle = s.skin;
  ctx.lineWidth = 2 * sc;
  ctx.beginPath();
  if (armsUp) {
    ctx.moveTo(x - 4 * sc, y + 5 * sc); ctx.lineTo(x - 7 * sc, y - 4 * sc);
    ctx.moveTo(x + 4 * sc, y + 5 * sc); ctx.lineTo(x + 7 * sc, y - 4 * sc);
  } else if (handsOnHead) {
    ctx.moveTo(x - 4 * sc, y + 5 * sc); ctx.lineTo(x - 4.5 * sc, y - 1 * sc);
    ctx.moveTo(x + 4 * sc, y + 5 * sc); ctx.lineTo(x + 4.5 * sc, y - 1 * sc);
  } else {
    ctx.moveTo(x - 4 * sc, y + 5 * sc); ctx.lineTo(x - 6 * sc, y + 11 * sc);
    ctx.moveTo(x + 4 * sc, y + 5 * sc); ctx.lineTo(x + 6 * sc, y + 11 * sc);
  }
  ctx.stroke();
  // head
  ctx.fillStyle = s.skin;
  ctx.beginPath();
  ctx.arc(x, y, 4.4 * sc, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCrowd(ctx, crowd, mood, t) {
  // stand terraces
  ctx.fillStyle = '#131a38';
  ctx.fillRect(0, 12, VIEW.width, 66);
  ctx.fillRect(0, 528, VIEW.width, 72);
  ctx.fillStyle = '#1b2450';
  ctx.fillRect(0, 44, VIEW.width, 3);
  ctx.fillRect(0, 62, VIEW.width, 3);
  ctx.fillRect(0, 554, VIEW.width, 3);
  for (const s of crowd) drawSpectator(ctx, s, mood, t);
}

export function drawCrowdBanner(ctx, text) {
  const w = 560, x = (VIEW.width - w) / 2, y = 16;
  ctx.fillStyle = '#f8f9fa';
  roundRect(ctx, x, y, w, 34, 6);
  ctx.fill();
  ctx.strokeStyle = '#ff2e88';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#10142e';
  ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, y + 18);
}

// ---- pitch -------------------------------------------------------------------
export function drawRooftop(ctx, t) {
  ctx.fillStyle = '#070b1d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // skyline behind the far stand
  ctx.fillStyle = '#0d1430';
  const towers = [[40, 26, 60], [150, 18, 44], [260, 30, 70], [420, 14, 52], [560, 24, 64], [720, 16, 48], [860, 28, 72], [1010, 20, 56], [1140, 26, 62]];
  for (const [x, h, w] of towers) ctx.fillRect(x, 78 - h, w, h);
  ctx.fillStyle = '#ffd60a';
  for (let i = 0; i < 46; i++) {
    const wx = 50 + ((i * 173) % 1180);
    const wy = 62 - ((i * 37) % 16);
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect(wx, wy, 3, 3);
  }
  ctx.globalAlpha = 1;
  // floodlight pylons
  for (const fx of [VIEW.pitchX - 26, VIEW.pitchX + VIEW.pitchW + 26]) {
    ctx.strokeStyle = '#3a4670';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx, 96); ctx.lineTo(fx, 40);
    ctx.stroke();
    const grad = ctx.createRadialGradient(fx, 36, 2, fx, 36, 90);
    grad.addColorStop(0, 'rgba(255,244,190,0.85)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(fx, 36, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath(); ctx.arc(fx, 36, 7, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawPitch(ctx) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  // mowing stripes
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#12805c' : '#0f7350';
    ctx.fillRect(px + (pw / 12) * i, py, pw / 12 + 1, ph);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  const midX = toScreenX(PITCH.length / 2), midY = toScreenY(PITCH.width / 2);
  ctx.beginPath(); ctx.moveTo(midX, py); ctx.lineTo(midX, py + ph); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(midX, midY, PITCH.centreRadius * SX, PITCH.centreRadius * SY, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(midX, midY, 3.5, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? px : px + pw;
    const dir = side === 0 ? 1 : -1;
    const boxW = PITCH.boxDepth * SX, boxH = PITCH.boxWidth * SY;
    const sixW = PITCH.sixDepth * SX, sixH = PITCH.sixWidth * SY;
    ctx.strokeRect(side === 0 ? gx : gx - boxW, midY - boxH / 2, boxW, boxH);
    ctx.strokeRect(side === 0 ? gx : gx - sixW, midY - sixH / 2, sixW, sixH);
    ctx.beginPath();
    ctx.arc(gx + dir * PITCH.penaltySpot * SX, midY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(gx + dir * PITCH.penaltySpot * SX, midY, PITCH.centreRadius * SX * 0.55, PITCH.centreRadius * SY * 0.55, 0, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // corner arcs
  for (const [cx, cy, a0] of [[px, py, 0], [px + pw, py, Math.PI / 2], [px + pw, py + ph, Math.PI], [px, py + ph, Math.PI * 1.5]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, PITCH.cornerArc * SX * 1.6, PITCH.cornerArc * SY * 1.6, 0, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawBoards(ctx);
}

function drawGoal(ctx, side) {
  const midY = toScreenY(PITCH.width / 2);
  const goalH = PITCH.goalWidth * SY;
  const depth = PITCH.goalDepth * SX;
  const gx = side === 0 ? VIEW.pitchX : VIEW.pitchX + VIEW.pitchW;
  const backX = side === 0 ? gx - depth : gx + depth;
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.fillRect(Math.min(gx, backX), midY - goalH / 2, depth, goalH);
  ctx.strokeStyle = 'rgba(240,248,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const nx = Math.min(gx, backX) + (depth / 5) * i;
    ctx.beginPath(); ctx.moveTo(nx, midY - goalH / 2); ctx.lineTo(nx, midY + goalH / 2); ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const ny = midY - goalH / 2 + (goalH / 4) * i;
    ctx.beginPath(); ctx.moveTo(Math.min(gx, backX), ny); ctx.lineTo(Math.max(gx, backX), ny); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, midY - goalH / 2); ctx.lineTo(gx, midY + goalH / 2);
  ctx.stroke();
}

function drawBoards(ctx) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  ctx.fillStyle = '#10142e';
  ctx.fillRect(px - 6, py - 13, pw + 12, 11);
  ctx.fillRect(px - 6, py + ph + 2, pw + 12, 11);
  ctx.fillStyle = '#22c1f3';
  ctx.font = '700 9px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 6; i++) {
    const tx = px + pw * (i + 0.5) / 6;
    ctx.fillText('NEON LEAGUE', tx, py - 7.5);
    ctx.fillText('ROOFTOP SOCCER', tx, py + ph + 7.5);
  }
}

// ---- players -----------------------------------------------------------------
export function drawPlayerFigure(ctx, p, team, opts = {}) {
  const sx = toScreenX(p.x), sy = toScreenY(p.y);
  const diving = p.role === 'GK' && p.diveT > 0;
  const celebrating = p.celebrateT > 0;
  ctx.save();
  ctx.translate(sx, sy);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, diving ? 20 : 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (opts.controlled) {
    ctx.strokeStyle = '#ffe74c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 12, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (diving) ctx.rotate(p.diveDir * 1.15);
  const lean = Math.cos(p.facing) * 2.6;
  const runSwing = Math.sin(p.runPhase * 3.2) * clamp(p.speedNow / 6, 0, 1) * 5;
  const bob = Math.abs(Math.sin(p.runPhase * 3.2)) * clamp(p.speedNow / 6, 0, 1) * 1.6;
  ctx.translate(lean, -bob);
  // legs + boots
  ctx.strokeStyle = p.spec.skin;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.5, -13); ctx.lineTo(-3.5 + runSwing, -1);
  ctx.moveTo(3.5, -13); ctx.lineTo(3.5 - runSwing, -1);
  ctx.stroke();
  ctx.fillStyle = '#14141c';
  ctx.beginPath(); ctx.arc(-3.5 + runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.5 - runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  // shorts
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -7.5, -21, 15, 9, 2);
  ctx.fill();
  // arms
  ctx.strokeStyle = team.kit;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  if (celebrating || diving) {
    ctx.moveTo(-7, -30); ctx.lineTo(-12, -40);
    ctx.moveTo(7, -30); ctx.lineTo(12, -40);
  } else {
    ctx.moveTo(-7, -30); ctx.lineTo(-10, -21 - runSwing * 0.5);
    ctx.moveTo(7, -30); ctx.lineTo(10, -21 + runSwing * 0.5);
  }
  ctx.stroke();
  // torso with kit + number
  ctx.fillStyle = team.kit;
  roundRect(ctx, -9, -35, 18, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = team.kitTrim;
  ctx.fillRect(-9, -35, 18, 3);
  ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = team.numberInk === '#ffffff' ? 'rgba(10,10,20,0.55)' : 'rgba(255,255,255,0.5)';
  ctx.strokeText(String(p.number), 0, -26.5);
  ctx.fillStyle = team.numberInk;
  ctx.fillText(String(p.number), 0, -26.5);
  // head + hair
  ctx.fillStyle = p.spec.skin;
  ctx.beginPath();
  ctx.arc(lean * 0.5, -40, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.spec.hair;
  ctx.beginPath();
  ctx.arc(lean * 0.5, -41.5, 5.6, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.restore();
  // stamina bar + name tag (unrotated, above the figure)
  const barW = 22;
  if (!opts.hideStamina) {
    ctx.fillStyle = 'rgba(5,10,30,0.75)';
    ctx.fillRect(sx - barW / 2, sy - 52, barW, 4);
    ctx.fillStyle = p.stamina > 55 ? '#2ee6a8' : p.stamina > 28 ? '#ffd60a' : '#ff5964';
    ctx.fillRect(sx - barW / 2 + 0.5, sy - 51.5, (barW - 1) * (p.stamina / 100), 3);
  }
  if (opts.controlled || opts.hasBall) {
    const label = `${p.number} ${p.name.toUpperCase()}`;
    ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(5,10,30,0.85)';
    roundRect(ctx, sx - w / 2, sy - 66, w, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy - 59);
  }
}

export function drawBall(ctx, ball) {
  // trail
  for (let i = 0; i < ball.trail.length; i++) {
    const tp = ball.trail[i];
    const a = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${a * 0.28})`;
    ctx.beginPath();
    ctx.arc(toScreenX(tp.x), toScreenY(tp.y) - tp.z * 9, 2 + a * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const bx = toScreenX(ball.x), by = toScreenY(ball.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 3, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  const liftPx = ball.z * 11;
  const r = 7 + ball.z * 1.1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by - liftPx, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22223b';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#22223b';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.45, by - liftPx + Math.sin(a) * r * 0.45, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPassArrow(ctx, from, aim) {
  const x1 = toScreenX(from.x), y1 = toScreenY(from.y) - 8;
  const x2 = toScreenX(aim.x), y2 = toScreenY(aim.y) - 8;
  ctx.strokeStyle = 'rgba(255,231,76,0.9)';
  ctx.lineWidth = 4;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = 'rgba(255,231,76,0.95)';
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang - 0.42) * 13, y2 - Math.sin(ang - 0.42) * 13);
  ctx.lineTo(x2 - Math.cos(ang + 0.42) * 13, y2 - Math.sin(ang + 0.42) * 13);
  ctx.closePath();
  ctx.fill();
}

export function drawShotPowerMeter(ctx, player, charge) {
  const sx = toScreenX(player.x) + 18, sy = toScreenY(player.y) - 34;
  ctx.fillStyle = 'rgba(5,10,30,0.8)';
  roundRect(ctx, sx - 5, sy - 34, 10, 38, 3);
  ctx.fill();
  const h = 34 * clamp(charge, 0, 1);
  ctx.fillStyle = charge > 0.75 ? '#ff5964' : '#ffd60a';
  ctx.fillRect(sx - 3, sy + 2 - h, 6, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 8px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PWR', sx, sy - 38);
}

export function drawConfetti(ctx, particles) {
  for (const pt of particles) {
    ctx.fillStyle = pt.hue;
    ctx.globalAlpha = clamp(pt.life / 1.2, 0, 1);
    ctx.fillRect(toScreenX(pt.x), toScreenY(pt.y) - pt.z * 10, 4, 3);
  }
  ctx.globalAlpha = 1;
}

export function drawMomentumBar(ctx, momentum, teams) {
  const w = 300, x = (VIEW.width - w) / 2, y = VIEW.height - 34;
  ctx.fillStyle = 'rgba(5,10,30,0.8)';
  roundRect(ctx, x - 6, y - 12, w + 12, 26, 6);
  ctx.fill();
  ctx.fillStyle = teams[1].kit;
  ctx.fillRect(x, y, w / 2, 8);
  ctx.fillStyle = teams[0].kit;
  ctx.fillRect(x + w / 2, y, w / 2, 8);
  const mx = x + w / 2 + momentum * (w / 2 - 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx, y - 4); ctx.lineTo(mx - 5, y - 11); ctx.lineTo(mx + 5, y - 11);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 9px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOMENTUM', VIEW.width / 2, y + 11);
}

export function drawEventFeed(ctx, match) {
  const x = VIEW.width - 316, y = VIEW.height - 118, w = 300;
  ctx.fillStyle = 'rgba(5,10,30,0.78)';
  roundRect(ctx, x, y, w, 76, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  match.events.slice(0, 3).forEach((ev, i) => {
    const ey = y + 15 + i * 22;
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText(ev.minute, x + 10, ey);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
    const text = ev.text.length > 38 ? ev.text.slice(0, 37) + '…' : ev.text;
    ctx.fillText(text, x + 46, ey);
  });
}

export function drawPhaseBanner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(5,10,30,0.55)';
  ctx.fillRect(0, 210, VIEW.width, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, 262);
  if (sub) {
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(sub, VIEW.width / 2, 308);
  }
}
