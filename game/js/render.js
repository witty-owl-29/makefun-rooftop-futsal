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
  // stand terraces (far stand starts below the skyline band so towers show)
  ctx.fillStyle = '#131a38';
  ctx.fillRect(0, 26, VIEW.width, 52);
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

// ---- rooftop backdrop ----------------------------------------------------------
// Neon skyline over the far stand: towers with lit windows and glowing signs,
// a moon, floodlight pylons with light cones, and the rooftop parapet the
// pitch sits on. Drawn first, so stands and pitch layer over it.
const SKYLINE = [
  // x, width, height, neon sign colour, sign text
  [8, 52, 58, '#22c1f3', 'SKY'],
  [66, 38, 40, null, null],
  [110, 64, 72, '#ff2e88', 'NEON'],
  [182, 44, 48, null, null],
  [232, 58, 64, '#ffd60a', 'HOTEL'],
  [296, 40, 38, null, null],
  [344, 70, 78, '#2ee6a8', '24H'],
  [420, 46, 52, null, null],
  [472, 60, 68, '#ff2e88', 'CLUB'],
  [538, 42, 44, null, null],
  [586, 66, 74, '#22c1f3', 'ROOF'],
  [658, 48, 50, null, null],
  [712, 62, 70, '#ffd60a', 'BAR'],
  [780, 44, 42, null, null],
  [830, 68, 76, '#ff2e88', 'NEON'],
  [904, 46, 54, null, null],
  [956, 58, 66, '#2ee6a8', 'GYM'],
  [1020, 42, 46, null, null],
  [1068, 64, 72, '#22c1f3', 'SKY'],
  [1138, 50, 56, '#ffd60a', '24H'],
  [1194, 56, 62, null, null],
];

export function drawRooftop(ctx, t) {
  // night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 96);
  sky.addColorStop(0, '#05081c');
  sky.addColorStop(0.6, '#0a1132');
  sky.addColorStop(1, '#131c48');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // moon + halo
  const moon = ctx.createRadialGradient(1218, 18, 2, 1218, 18, 46);
  moon.addColorStop(0, 'rgba(240,246,255,0.5)');
  moon.addColorStop(1, 'rgba(240,246,255,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1218, 18, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eef3ff';
  ctx.beginPath(); ctx.arc(1218, 18, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a1132';
  ctx.beginPath(); ctx.arc(1223, 15, 8.5, 0, Math.PI * 2); ctx.fill();
  // skyline towers (baseline behind the far stand, tops clear of it)
  const baseY = 84;
  SKYLINE.forEach(([x, w, h, neon, sign], ti) => {
    const top = baseY - h;
    ctx.fillStyle = ti % 2 ? '#0c1330' : '#0e1738';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = '#16215c';
    ctx.fillRect(x, top, w, 3);
    // lit windows: deterministic pattern per tower
    for (let wy = top + 7; wy < baseY - 4; wy += 7) {
      for (let wx = x + 4; wx < x + w - 4; wx += 7) {
        const lit = ((wx * 31 + wy * 17 + ti * 13) % 10) < 5;
        if (!lit) continue;
        const warm = ((wx + wy + ti) % 3) !== 0;
        ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 0.6 + wx * 0.11 + wy * 0.07));
        ctx.fillStyle = warm ? '#ffd60a' : '#9fdcff';
        ctx.fillRect(wx, wy, 3, 4);
      }
    }
    ctx.globalAlpha = 1;
    if (neon) {
      const glow = ctx.createRadialGradient(x + w / 2, top + 9, 2, x + w / 2, top + 9, w * 0.85);
      glow.addColorStop(0, neon + '55');
      glow.addColorStop(1, neon + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - w * 0.4, top - 6, w * 1.8, 30);
      ctx.fillStyle = neon;
      ctx.font = '900 10px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sign, x + w / 2, top + 9);
      ctx.fillRect(x + 3, top + 15, w - 6, 1.6);
    }
  });
  // rooftop parapet + edge lights under the far stand
  ctx.fillStyle = '#1a2450';
  ctx.fillRect(0, 78, VIEW.width, 6);
  ctx.fillStyle = '#ff2e88';
  for (let x = 16; x < VIEW.width; x += 64) ctx.fillRect(x, 80.5, 22, 2);
  // floodlight pylons with light cones washing the pitch corners
  for (const fx of [VIEW.pitchX - 30, VIEW.pitchX + VIEW.pitchW + 30]) {
    ctx.strokeStyle = '#3a4670';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx, 96); ctx.lineTo(fx, 34);
    ctx.stroke();
    const cone = ctx.createLinearGradient(fx, 34, fx + (fx < VIEW.width / 2 ? 190 : -190), 210);
    cone.addColorStop(0, 'rgba(255,244,190,0.20)');
    cone.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx, 34);
    ctx.lineTo(fx + (fx < VIEW.width / 2 ? 210 : -210), 230);
    ctx.lineTo(fx + (fx < VIEW.width / 2 ? 60 : -60), 230);
    ctx.closePath();
    ctx.fill();
    const grad = ctx.createRadialGradient(fx, 32, 2, fx, 32, 95);
    grad.addColorStop(0, 'rgba(255,244,190,0.9)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(fx, 32, 95, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath(); ctx.arc(fx, 32, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a3766';
    ctx.fillRect(fx - 10, 24, 20, 4);
  }
}

export function drawPitch(ctx, t = 0) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  // rooftop deck the pitch sits on
  ctx.fillStyle = '#0b1130';
  ctx.fillRect(px - 14, py - 16, pw + 28, ph + 32);
  ctx.strokeStyle = '#26336e';
  ctx.lineWidth = 2;
  ctx.strokeRect(px - 14, py - 16, pw + 28, ph + 32);
  // mowing stripes with a floodlight sheen across the middle
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#13855f' : '#0f7552';
    ctx.fillRect(px + (pw / 12) * i, py, pw / 12 + 1, ph);
  }
  const sheen = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 60, px + pw / 2, py + ph / 2, pw * 0.62);
  sheen.addColorStop(0, 'rgba(255,255,230,0.13)');
  sheen.addColorStop(0.55, 'rgba(255,255,230,0.04)');
  sheen.addColorStop(1, 'rgba(0,0,10,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(px, py, pw, ph);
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
  drawCornerFlags(ctx, t);
}

// Corner flags: white pole + bright triangular pennant at every corner,
// fluttering gently with match time so staged shots stay deterministic.
function drawCornerFlags(ctx, t) {
  const { pitchX: px, pitchY: py, pitchW: pw, pitchH: ph } = VIEW;
  const corners = [
    [px, py, 1], [px + pw, py, -1], [px + pw, py + ph, -1], [px, py + ph, 1],
  ];
  for (const [cx, cy, dir] of corners) {
    const wave = Math.sin(t * 3.1 + cx * 0.013 + cy * 0.007) * 1.3;
    ctx.strokeStyle = '#f4f6ff';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 1);
    ctx.lineTo(cx, cy - 25);
    ctx.stroke();
    ctx.fillStyle = '#ff8c1a';
    ctx.strokeStyle = '#7a3c00';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 25);
    ctx.lineTo(cx + dir * 15, cy - 21 + wave);
    ctx.lineTo(cx, cy - 16.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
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
  const ads = [
    ['NEON LEAGUE', '#22c1f3'], ['ROOFTOP SOCCER', '#ff2e88'], ['FLOODLIGHT FINAL', '#ffd60a'],
    ['NEON LEAGUE', '#2ee6a8'], ['ROOFTOP SOCCER', '#22c1f3'], ['FLOODLIGHT FINAL', '#ff2e88'],
  ];
  for (const by of [py - 13, py + ph + 2]) {
    ctx.fillStyle = '#0a0f2c';
    ctx.fillRect(px - 6, by, pw + 12, 11);
    ads.forEach(([text, colour], i) => {
      const tx = px + pw * (i + 0.5) / 6;
      ctx.fillStyle = colour + '2e';
      ctx.fillRect(px + (pw / 6) * i + 2, by + 1, pw / 6 - 4, 9);
      ctx.fillStyle = colour;
      ctx.font = '800 9px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, by + 5.5);
    });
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
  // a wall jumping to block a free kick: the figure lifts off its shadow
  const jump = p.jumpT > 0 ? Math.sin(clamp(p.jumpT, 0, 1) * Math.PI) * 14 : 0;
  ctx.translate(lean, -bob - jump);
  // legs: skin, then kit-trim socks over the lower leg, then boots
  ctx.strokeStyle = p.spec.skin;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.5, -13); ctx.lineTo(-3.5 + runSwing, -1);
  ctx.moveTo(3.5, -13); ctx.lineTo(3.5 - runSwing, -1);
  ctx.stroke();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-3.5 + runSwing * 0.55, -7); ctx.lineTo(-3.5 + runSwing, -1.5);
  ctx.moveTo(3.5 - runSwing * 0.55, -7); ctx.lineTo(3.5 - runSwing, -1.5);
  ctx.stroke();
  ctx.fillStyle = '#14141c';
  ctx.beginPath(); ctx.arc(-3.5 + runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.5 - runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  // shorts with a trim side stripe
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -7.5, -21, 15, 9, 2);
  ctx.fill();
  ctx.fillStyle = team.kitTrim;
  ctx.fillRect(-7.5, -13.6, 15, 1.8);
  ctx.fillRect(-7.5, -21, 2, 9);
  ctx.fillRect(5.5, -21, 2, 9);
  // arms with trim cuffs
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
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (celebrating || diving) {
    ctx.moveTo(-11, -38); ctx.lineTo(-12, -40);
    ctx.moveTo(11, -38); ctx.lineTo(12, -40);
  } else {
    ctx.moveTo(-9.4, -23 - runSwing * 0.5); ctx.lineTo(-10, -21 - runSwing * 0.5);
    ctx.moveTo(9.4, -23 + runSwing * 0.5); ctx.lineTo(10, -21 + runSwing * 0.5);
  }
  ctx.stroke();
  // torso with kit, chest band + big number
  ctx.fillStyle = team.kit;
  roundRect(ctx, -9, -35, 18, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = team.kitTrim;
  ctx.fillRect(-9, -35, 18, 3);
  ctx.fillRect(-9, -20.5, 18, 1.6);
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
  // stamina bar + name tag (unrotated, above the figure, lifted with a jump)
  const barW = 22;
  if (!opts.hideStamina) {
    ctx.fillStyle = 'rgba(5,10,30,0.75)';
    ctx.fillRect(sx - barW / 2, sy - 52 - jump, barW, 4);
    ctx.fillStyle = p.stamina > 55 ? '#2ee6a8' : p.stamina > 28 ? '#ffd60a' : '#ff5964';
    ctx.fillRect(sx - barW / 2 + 0.5, sy - 51.5 - jump, (barW - 1) * (p.stamina / 100), 3);
  }
  if (opts.controlled || opts.hasBall) {
    const label = `${p.number} ${p.name.toUpperCase()}`;
    ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(5,10,30,0.85)';
    roundRect(ctx, sx - w / 2, sy - 66 - jump, w, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy - 59 - jump);
  }
}

// ---- match officials -----------------------------------------------------------
// Referee, two assistants and the fourth official: same shaped-figure build as
// the players but in black with a white chest band, so they read instantly
// against every league kit. Poses come from sim state (card scene, centre
// point, whistle, flag signals, substitution board) — all deterministic.
const OFFICIAL = { shirt: '#14141f', trim: '#ffffff', shorts: '#14141f', ink: '#14141f' };
// Officials draw a touch larger than the players so the REF/AR chest labels,
// the raised card and the flag cloth stay readable at contact-sheet width.
const OFFICIAL_SCALE = 1.24;

function drawOfficialBase(ctx, o, label, arms) {
  const sx = toScreenX(o.x), sy = toScreenY(o.y);
  const speed = o.speedNow ?? 0;
  const runSwing = Math.sin((o.runPhase ?? 0) * 3.2) * clamp(speed / 6, 0, 1) * 5;
  const bob = Math.abs(Math.sin((o.runPhase ?? 0) * 3.2)) * clamp(speed / 6, 0, 1) * 1.6;
  const lean = Math.cos(o.facing) * 2.6;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(OFFICIAL_SCALE, OFFICIAL_SCALE);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(lean, -bob);
  // legs: skin, black socks with a white band, boots
  ctx.strokeStyle = o.spec.skin;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.5, -13); ctx.lineTo(-3.5 + runSwing, -1);
  ctx.moveTo(3.5, -13); ctx.lineTo(3.5 - runSwing, -1);
  ctx.stroke();
  ctx.strokeStyle = OFFICIAL.shirt;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-3.5 + runSwing * 0.55, -7); ctx.lineTo(-3.5 + runSwing, -1.5);
  ctx.moveTo(3.5 - runSwing * 0.55, -7); ctx.lineTo(3.5 - runSwing, -1.5);
  ctx.stroke();
  ctx.strokeStyle = OFFICIAL.trim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-3.5 + runSwing * 0.62, -6); ctx.lineTo(-3.5 + runSwing * 0.8, -4);
  ctx.moveTo(3.5 - runSwing * 0.62, -6); ctx.lineTo(3.5 - runSwing * 0.8, -4);
  ctx.stroke();
  ctx.fillStyle = '#0a0a10';
  ctx.beginPath(); ctx.arc(-3.5 + runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.5 - runSwing, -1, 2.2, 0, Math.PI * 2); ctx.fill();
  // shorts
  ctx.fillStyle = OFFICIAL.shorts;
  roundRect(ctx, -7.5, -21, 15, 9, 2);
  ctx.fill();
  ctx.fillStyle = OFFICIAL.trim;
  ctx.fillRect(-7.5, -13.6, 15, 1.6);
  // arms (pose drawn by the caller, shoulders at ±7,-30)
  arms(ctx, runSwing, lean);
  // torso: black shirt, white chest band with the official's label
  ctx.fillStyle = OFFICIAL.shirt;
  roundRect(ctx, -9, -35, 18, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = OFFICIAL.trim;
  ctx.fillRect(-9, -32.5, 18, 5.5);
  ctx.fillRect(-9, -20.5, 18, 1.4);
  ctx.fillStyle = OFFICIAL.ink;
  ctx.font = '900 7.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -29.7);
  // head + hair
  ctx.fillStyle = o.spec.skin;
  ctx.beginPath();
  ctx.arc(lean * 0.5, -40, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = o.spec.hair;
  ctx.beginPath();
  ctx.arc(lean * 0.5, -41.5, 5.6, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.restore();
  return { sx, sy, lean };
}

function officialTag(ctx, sx, sy, text, shiftX = 0) {
  ctx.font = '900 9.5px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(text).width + 10;
  const top = sy - 60 * OFFICIAL_SCALE - 3;
  ctx.fillStyle = 'rgba(5,10,30,0.88)';
  roundRect(ctx, sx - w / 2 + shiftX, top, w, 13, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx + shiftX, top + 6.5);
}

function armTo(ctx, fromX, fromY, toX, toY) {
  ctx.strokeStyle = OFFICIAL.shirt;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
}

export function drawRefereeFigure(ctx, ref) {
  const raise = ref.cardRaise ?? 0;
  const { sx, sy } = drawOfficialBase(ctx, ref, 'REF', (c, runSwing, lean) => {
    // left arm: whistle to the lips, otherwise running swing
    if (ref.whistleT > 0) {
      armTo(c, -7, -30, lean * 0.5 - 2.5, -38.5);
    } else {
      armTo(c, -7, -30, -10, -21 - runSwing * 0.5);
    }
    // right arm: card held high, centre point, or running swing
    if (ref.card && raise > 0) {
      const hx = 10 + (13.5 - 10) * raise;
      const hy = (-21 + runSwing * 0.5) + (-47 - (-21 + runSwing * 0.5)) * raise;
      armTo(c, 7, -30, hx, hy);
      // card with a soft glow so it reads at contact-sheet size
      const glowA = 0.22 + 0.13 * Math.sin(ref.cardT * 7);
      const glow = c.createRadialGradient(hx + 2, hy - 8, 2, hx + 2, hy - 8, 17);
      glow.addColorStop(0, `rgba(255,230,120,${glowA})`);
      glow.addColorStop(1, 'rgba(255,230,120,0)');
      c.fillStyle = glow;
      c.beginPath(); c.arc(hx + 2, hy - 8, 17, 0, Math.PI * 2); c.fill();
      c.save();
      c.translate(hx + 2, hy - 8);
      c.rotate(-0.07);
      c.fillStyle = ref.card === 'red' ? '#ff2e4d' : '#ffd60a';
      c.strokeStyle = '#10142e';
      c.lineWidth = 1.6;
      roundRect(c, -5.5, -8, 11, 15, 1.6);
      c.fill();
      c.stroke();
      c.restore();
    } else if (ref.mode === 'point' && ref.pointT > 0) {
      armTo(c, 7, -30, ref.pointDir * 18, -31.5);
    } else {
      armTo(c, 7, -30, 10, -21 + runSwing * 0.5);
    }
  });
  // whistle + sound arcs while the whistle blows
  if (ref.whistleT > 0) {
    const mx = sx + Math.cos(ref.facing) * 1.3, my = sy - 39 * OFFICIAL_SCALE;
    ctx.fillStyle = '#0a0a10';
    ctx.fillRect(mx - 1, my - 1.2, 4.5, 2.6);
    const phase = clamp((0.65 - ref.whistleT) / 0.65, 0, 1);
    for (let k = 0; k < 2; k++) {
      const r = 7 + phase * 15 + k * 6;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - phase) * (0.85 - k * 0.3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mx, my, r, -1.15, -0.25);
      ctx.stroke();
    }
  }
  officialTag(ctx, sx, sy, 'REF', ref.card && raise > 0.5 ? -11 : 0);
}

function drawFlag(ctx, hx, hy, angle) {
  // checkered linesman's flag on a short pole, cloth at the pole's end
  const px = hx + Math.cos(angle) * 15, py = hy + Math.sin(angle) * 15;
  ctx.strokeStyle = '#f4f6ff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(px, py);
  ctx.stroke();
  const cw = 6, ch = 4.5;
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const vx = -uy, vy = ux;
  const cell = (i, j, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    const x0 = px + ux * i * cw + vx * j * ch, y0 = py + uy * i * cw + vy * j * ch;
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + ux * cw, y0 + uy * cw);
    ctx.lineTo(x0 + ux * cw + vx * ch, y0 + uy * cw + vy * ch);
    ctx.lineTo(x0 + vx * ch, y0 + vy * ch);
    ctx.closePath();
    ctx.fill();
  };
  cell(0, 0, '#ffd60a'); cell(1, 0, '#ff2e4d');
  cell(0, 1, '#ff2e4d'); cell(1, 1, '#ffd60a');
  ctx.strokeStyle = 'rgba(10,10,20,0.6)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(px - 0.5, py - 0.5, 1, 1);
}

export function drawAssistantFigure(ctx, a) {
  const up = a.flagT > 0 && (a.flagKind === 'offside' || a.flagKind === 'foul');
  const { sx, sy } = drawOfficialBase(ctx, a, 'AR', (c, runSwing) => {
    armTo(c, -7, -30, -10, -21 - runSwing * 0.5);
    let hx, hy, angle;
    if (up) {
      const wiggle = a.flagKind === 'foul' ? Math.sin(a.flagT * 16) * 1.6 : 0;
      hx = 12.5 + wiggle; hy = -46; angle = -Math.PI / 2;
    } else if (a.flagT > 0 && a.flagKind === 'corner') {
      hx = 14; hy = -42; angle = -Math.PI / 4;
    } else if (a.flagT > 0 && a.flagKind === 'goalkick') {
      const dirx = Math.cos(a.facing) >= 0 ? 1 : -1;
      hx = dirx * 16; hy = -30; angle = dirx > 0 ? 0 : Math.PI;
    } else if (a.flagT > 0 && a.flagKind === 'goal') {
      hx = 9; hy = -16; angle = Math.PI * 0.62;   // flag trailing on the sprint
    } else {
      hx = 10; hy = -19 + runSwing * 0.4; angle = Math.PI * 0.55;
    }
    armTo(c, 7, -30, hx, hy);
    drawFlag(c, hx, hy, angle);
  });
  officialTag(ctx, sx, sy, 'AR', up ? -19 : 0);
}

export function drawFourthFigure(ctx, f) {
  const { sx, sy } = drawOfficialBase(ctx, f, '4TH', (c) => {
    if (f.subT > 0) {
      armTo(c, -7, -30, -11, -46);
      armTo(c, 7, -30, 11, -46);
      // substitution board held high: green number on, red number off
      c.fillStyle = '#0a0f2c';
      roundRect(c, -17, -66, 34, 19, 2.5);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = '#2ee6a8';
      c.fillRect(-15.5, -64.5, 15.5, 16);
      c.fillStyle = '#ff5964';
      c.fillRect(0, -64.5, 15.5, 16);
      c.font = '900 12px "Segoe UI", Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#06281a';
      c.fillText(String(f.boardOn), -7.7, -56.3);
      c.fillStyle = '#2b060c';
      c.fillText(String(f.boardOff), 7.7, -56.3);
    } else {
      armTo(c, -7, -30, -10, -20);
      armTo(c, 7, -30, 11, -18);
      c.fillStyle = '#0a0f2c';
      roundRect(c, 9, -20, 15, 10, 2);
      c.fill();
      c.strokeStyle = '#5a6ea8';
      c.lineWidth = 1.2;
      c.stroke();
    }
  });
  officialTag(ctx, sx, sy, '4TH', 0);
}

export function drawBall(ctx, ball) {
  // radar trail: a tapering cyan-white streak through the recent positions,
  // brightest at the ball, so shots and driven passes read at a glance
  const pts = ball.trail;
  if (pts.length > 1) {
    for (let i = 1; i < pts.length; i++) {
      const a = i / pts.length;
      const p0 = pts[i - 1], p1 = pts[i];
      ctx.strokeStyle = `rgba(140,230,255,${a * 0.8})`;
      ctx.lineWidth = 1.2 + a * 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(toScreenX(p0.x), toScreenY(p0.y) - p0.z * 9);
      ctx.lineTo(toScreenX(p1.x), toScreenY(p1.y) - p1.z * 9);
      ctx.stroke();
    }
    for (let i = 0; i < pts.length; i++) {
      const tp = pts[i];
      const a = (i + 1) / pts.length;
      ctx.fillStyle = `rgba(255,255,255,${a * 0.45})`;
      ctx.beginPath();
      ctx.arc(toScreenX(tp.x), toScreenY(tp.y) - tp.z * 9, 1.6 + a * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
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

// ---- broadcast score bug -------------------------------------------------------
// TV-style score bug, bottom-left: angled kit-colour bars, abbreviations, big
// score digits, clock + half, difficulty segment, LIVE dot, and a stats strip
// (possession + passes) so depth is visible on the cover frame.
export function drawBroadcastBug(ctx, match) {
  const [t0, t1] = match.teams;
  const x = 16, y = VIEW.height - 104, w = 352, h = 58;
  // glass panel with a slanted right edge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - 16, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(6,10,32,0.94)';
  ctx.fillRect(x, y, w, h);
  // team colour bars
  ctx.fillStyle = t0.kit;
  ctx.fillRect(x, y, 10, h / 2);
  ctx.fillStyle = t1.kit;
  ctx.fillRect(x, y + h / 2, 10, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 10, y + h / 2 - 0.5, w, 1);
  ctx.restore();
  ctx.strokeStyle = '#3d55a3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - 16, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();
  // abbreviations + scores
  ctx.textBaseline = 'middle';
  [0, 1].forEach((i) => {
    const ry = y + 15 + i * 29;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(match.teams[i].short, x + 18, ry);
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(match.score[i]), x + 86, ry);
  });
  // clock block
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 21px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(match.clockLabel(), x + 112, y + 16);
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
  ctx.fillText(match.halfLabel(), x + 114, y + 39);
  // LIVE dot + difficulty segment
  ctx.fillStyle = '#ff5964';
  ctx.beginPath();
  ctx.arc(x + 196, y + 15, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText('LIVE', x + 204, y + 15);
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, x + 190, y + 30, 78, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#1a1200';
  ctx.font = '900 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(match.difficulty.label, x + 229, y + 39);
  // tournament tag, right of the LIVE mark
  ctx.fillStyle = '#8ecae6';
  ctx.font = '800 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NEON LEAGUE', x + 240, y + 15);
  // stats strip under the bug: possession + passes, both teams
  const sy = y + h + 6;
  ctx.fillStyle = 'rgba(6,10,32,0.9)';
  roundRect(ctx, x, sy, 330, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#2a3766';
  ctx.lineWidth = 1;
  ctx.stroke();
  const [s0, s1] = match.stats;
  ctx.font = '700 11.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b9cdf5';
  ctx.fillText('POSS', x + 10, sy + 11);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.possessionShare(0)}%`, x + 50, sy + 11);
  ctx.fillStyle = '#5a6ea8';
  ctx.fillText('—', x + 84, sy + 11);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.possessionShare(1)}%`, x + 98, sy + 11);
  ctx.fillStyle = '#b9cdf5';
  ctx.fillText('PASSES', x + 140, sy + 11);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${s0.passesCompleted}/${s0.passes}`, x + 192, sy + 11);
  ctx.fillStyle = '#5a6ea8';
  ctx.fillText('—', x + 240, sy + 11);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${s1.passesCompleted}/${s1.passes}`, x + 254, sy + 11);
}

// ---- trophy --------------------------------------------------------------------
export function drawTrophy(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const gold = ctx.createLinearGradient(0, -46, 0, 34);
  gold.addColorStop(0, '#ffe98a');
  gold.addColorStop(0.5, '#ffc61a');
  gold.addColorStop(1, '#c98a00');
  ctx.fillStyle = gold;
  // cup body
  ctx.beginPath();
  ctx.moveTo(-30, -44);
  ctx.lineTo(30, -44);
  ctx.lineTo(24, -8);
  ctx.quadraticCurveTo(20, 12, 6, 16);
  ctx.lineTo(-6, 16);
  ctx.quadraticCurveTo(-20, 12, -24, -8);
  ctx.closePath();
  ctx.fill();
  // handles
  ctx.strokeStyle = '#e8a90c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-34, -30, 11, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(34, -30, 11, Math.PI * 1.5, Math.PI * 0.6, true);
  ctx.stroke();
  // rim + star
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(-32, -48, 64, 6);
  ctx.fillStyle = '#8a5a00';
  ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -22);
  // stem + base
  ctx.fillStyle = gold;
  ctx.fillRect(-4, 16, 8, 10);
  ctx.fillStyle = '#5a3d00';
  ctx.fillRect(-18, 26, 36, 7);
  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 7px "Segoe UI", Arial, sans-serif';
  ctx.fillText('NEON LEAGUE', 0, 30);
  ctx.restore();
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
