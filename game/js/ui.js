// Screens and panels: difficulty select, tactics board, full-time with the bracket,
// and the shootout HUD. Drawn over the same rooftop scene the match uses.
import { VIEW, drawPlayerFigure, drawCrowd, drawCrowdBanner, drawTrophy, toScreenX, toScreenY } from './render.js';
import { DIFFICULTIES } from './difficulty.js';
import { FORMATIONS, FORMATION_LABELS, teamRatings } from './teams.js';
import { PITCH } from './engine.js';
import { clamp } from './rng.js';

function panel(ctx, x, y, w, h, fill = 'rgba(8,14,40,0.92)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#35508f';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function traitBars(ctx, bars, x, y, w) {
  const labels = Object.keys(bars);
  labels.forEach((label, i) => {
    const by = y + i * 24;
    ctx.fillStyle = '#b9cdf5';
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), x, by);
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = s < bars[label] ? '#ffd60a' : '#2a3766';
      ctx.beginPath();
      ctx.roundRect(x + 104 + s * ((w - 104) / 5), by - 7, (w - 104) / 5 - 4, 14, 3);
      ctx.fill();
    }
  });
}

export function drawDifficultySelect(ctx, state) {
  const { teams, selected, crowd, t } = state;
  const allTeams = state.allTeams ?? teams;
  const teamIndex = state.teamIndex ?? 0;
  const formationName = state.formationName ?? teams[0].formation;
  drawCrowd(ctx, crowd, 'calm', t);
  drawCrowdBanner(ctx, 'NEON LEAGUE · CHOOSE DIFFICULTY & TEAM');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROOFTOP SOCCER: FLOODLIGHT FINAL', VIEW.width / 2, 108);
  ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#b9cdf5';
  ctx.fillText('STREET SOCCER 7v7 · ARROWS DIFFICULTY · UP/DOWN TEAM · ENTER KICK OFF', VIEW.width / 2, 138);

  const cardW = 360, cardH = 196, gap = 28;
  const startX = (VIEW.width - (cardW * 3 + gap * 2)) / 2;
  DIFFICULTIES.forEach((d, i) => {
    const x = startX + i * (cardW + gap), y = 160;
    const active = i === selected;
    panel(ctx, x, y, cardW, cardH, active ? 'rgba(24,36,92,0.97)' : 'rgba(8,14,40,0.92)');
    if (active) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 12);
      ctx.stroke();
    }
    ctx.fillStyle = active ? '#ffd60a' : '#eaf2ff';
    ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, x + cardW / 2, y + 34);
    ctx.fillStyle = '#b9cdf5';
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText(d.tagline, x + cardW / 2, y + 64);
    traitBars(ctx, d.bars, x + 26, y + 84, cardW - 52);
    ctx.fillStyle = '#8ecae6';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`AI SPEED ×${d.speedScale.toFixed(2)} · KEEPER SAVES ${Math.round(d.keeperSaveRate * 100)}%`, x + cardW / 2, y + cardH - 14);
  });

  const stripY = 372;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('YOUR TEAM', 60, stripY + 16);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
  ctx.fillText('UP / DOWN TO CHANGE KIT', 180, stripY + 16);
  const chipW = 132, chipGap = 12, chipX = 60;
  allTeams.forEach((team, i) => {
    const x = chipX + i * (chipW + chipGap), y = stripY + 30;
    const active = i === teamIndex;
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.roundRect(x, y, chipW, 40, 8);
    ctx.fill();
    ctx.fillStyle = team.kitTrim;
    ctx.fillRect(x, y + 30, chipW, 5);
    ctx.fillStyle = team.numberInk;
    ctx.font = '900 19px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(team.short, x + chipW / 2, y + 17);
    if (active) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, chipW + 6, 46, 10);
      ctx.stroke();
    }
  });

  panel(ctx, 36, 444, 620, 148);
  drawKitLineup(ctx, teams[0], 60, 520, 'YOUR TEAM');
  drawFormationPreview(ctx, teams[0], formationName, 700, 472, 520, 104);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`OPPOSITION: ${teams[1].name.toUpperCase()} · ${teams[1].formation}`, 60, 574);
}

export function drawFormationPreview(ctx, team, formationName, x, y, w, h) {
  panel(ctx, x - 10, y - 30, w + 20, h + 52, 'rgba(8,14,40,0.92)');
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 19px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`FORMATION ${FORMATION_LABELS[formationName] ?? formationName}`, x, y - 14);
  ctx.fillStyle = '#0f7350';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(x, y + h * 0.22, w * 0.14, h * 0.56);
  ctx.strokeRect(x + w * 0.86, y + h * 0.22, w * 0.14, h * 0.56);
  const slots = FORMATIONS[formationName];
  team.players.slice(0, 7).forEach((spec, i) => {
    const px = x + slots[i][0] * w;
    const py = y + slots[i][1] * h;
    ctx.fillStyle = team.kit;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = team.numberInk;
    ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(spec.number), px, py + 0.5);
  });
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q IN MATCH — SWITCH SHAPE LIVE', x, y + h + 12);
}

function drawKitLineup(ctx, team, x, y, caption) {
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${caption} — ${team.name.toUpperCase()} · ${team.formation}`, x, y - 66);
  team.players.slice(0, 7).forEach((spec, i) => {
    const ghost = {
      x: 0, y: 0, spec, number: spec.number, role: spec.role,
      facing: 0, runPhase: 0, speedNow: 0, stamina: 100, diveT: 0, diveDir: 0, celebrateT: 0,
      kneeSlideT: 0, kickT: 0, skillT: 0, protestT: 0,
    };
    ctx.save();
    ctx.translate(x + i * 62 - toScreenX(0), y - toScreenY(0));
    drawPlayerFigure(ctx, ghost, team, { hideStamina: true, scale: 1.25 });
    ctx.restore();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.name.split(' ')[1] ?? spec.name, x + i * 62, y + 18);
  });
  const r = teamRatings(team);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`PACE ${r.pace} · PASS ${r.pass} · SHOT ${r.shot} · STAMINA ${r.stamina}`, x, y + 38);
}

export function drawTacticsBoard(ctx, match) {
  panel(ctx, 120, 70, 1040, 460);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TACTICS — LIVE', 150, 104);
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`${match.teams[0].short} ${match.score[0]}–${match.score[1]} ${match.teams[1].short} · ${match.clockLabel()} · ${match.halfLabel()} · ${match.difficulty.label}`, 150, 132);

  const dx = 160, dy = 160, dw = 380, dh = 300;
  ctx.fillStyle = '#0f7350';
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(dx, dy, dw, dh);
  ctx.beginPath(); ctx.moveTo(dx, dy + dh / 2); ctx.lineTo(dx + dw, dy + dh / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(dx + dw / 2, dy + dh / 2, 34, 0, Math.PI * 2); ctx.stroke();
  const mine = match.players.filter((p) => p.teamIndex === match.humanTeam);
  for (const p of mine) {
    const px = dx + (p.x / PITCH.length) * dw;
    const py = dy + (p.y / PITCH.width) * dh;
    ctx.fillStyle = match.teams[p.teamIndex].kit;
    ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = match.teams[p.teamIndex].numberInk;
    ctx.font = '900 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.number), px, py + 0.5);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '600 9px "Segoe UI", Arial, sans-serif';
    ctx.fillText(p.name, px, py + 20);
  }
  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`FORMATION ${FORMATION_LABELS[match.formations[match.humanTeam]]}`, dx, dy + dh + 22);
  ['3-2-1', '2-3-1', '2-2-2'].forEach((name, i) => {
    const bx = dx + i * 132, by = dy + dh + 34;
    const active = match.formations[match.humanTeam] === name;
    ctx.fillStyle = active ? '#ffd60a' : 'rgba(20,30,74,0.95)';
    ctx.beginPath();
    ctx.roundRect(bx, by, 122, 26, 6);
    ctx.fill();
    ctx.fillStyle = active ? '#1a1200' : '#eaf2ff';
    ctx.font = '900 14px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, bx + 61, by + 13);
  });
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q — SWITCH SHAPE · T — SUBSTITUTE · E — STEPOVER', dx, dy + dh + 74);

  const tx = 590;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SQUAD STAMINA', tx, 172);
  mine.forEach((p, i) => {
    const ry = 198 + i * 30;
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${p.number} ${p.name} (${p.role})`, tx, ry);
    ctx.fillStyle = '#2a3766';
    ctx.fillRect(tx + 190, ry - 6, 130, 12);
    ctx.fillStyle = p.stamina > 55 ? '#2ee6a8' : p.stamina > 28 ? '#ffd60a' : '#ff5964';
    ctx.fillRect(tx + 190, ry - 6, 130 * (p.stamina / 100), 12);
    ctx.fillStyle = '#b9cdf5';
    ctx.fillText(`${Math.round(p.stamina)}%`, tx + 328, ry);
  });
  const bench = match.teams[match.humanTeam].players.slice(7);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`BENCH: ${bench.map((b) => `${b.number} ${b.name}`).join(' · ')}`, tx, 198 + 7 * 30 + 12);

  drawStatsTable(ctx, match, 590, 448);
}

export function drawStatsTable(ctx, match, x, y) {
  const [a, b] = match.stats;
  const rows = [
    ['Possession', `${match.possessionShare(0)}%`, `${match.possessionShare(1)}%`],
    ['Shots (on target)', `${a.shots} (${a.shotsOnTarget})`, `${b.shots} (${b.shotsOnTarget})`],
    ['Passes completed', `${a.passesCompleted}/${a.passes}`, `${b.passesCompleted}/${b.passes}`],
    ['Fouls · Cards', `${a.fouls} · ${a.yellows}Y ${a.reds}R`, `${b.fouls} · ${b.yellows}Y ${b.reds}R`],
    ['Corners · Saves', `${a.corners} · ${a.saves}`, `${b.corners} · ${b.saves}`],
  ];
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  rows.forEach(([label, va, vb], i) => {
    const ry = y + i * 24;
    ctx.fillStyle = '#b9cdf5';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, ry);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(va, x + 330, ry);
    ctx.fillText(vb, x + 420, ry);
  });
}

export function drawStatBars(ctx, match, x, y, w) {
  const [a, b] = match.stats;
  const bars = [
    ['POSSESSION', match.possessionShare(0), match.possessionShare(1), '%'],
    ['SHOTS', a.shots, b.shots, ''],
    ['ON TARGET', a.shotsOnTarget, b.shotsOnTarget, ''],
  ];
  ctx.textBaseline = 'middle';
  bars.forEach(([label, va, vb, suffix], i) => {
    const by = y + i * 34;
    const total = Math.max(1, va + vb);
    const splitX = x + (va / total) * w;
    ctx.fillStyle = match.teams[0].kit;
    ctx.fillRect(x, by - 8, splitX - x, 16);
    ctx.fillStyle = match.teams[1].kit;
    ctx.fillRect(splitX, by - 8, x + w - splitX, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${va}${suffix}`, x + 8, by + 1);
    ctx.textAlign = 'right';
    ctx.fillText(`${vb}${suffix}`, x + w - 8, by + 1);
    ctx.fillStyle = '#b9cdf5';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, by + 20);
  });
}

export function drawMomentumGraph(ctx, match, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(10,16,48,0.92)');
  const midY = y + h / 2 + 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 12, midY); ctx.lineTo(x + w - 12, midY); ctx.stroke();
  const history = match.momentumHistory && match.momentumHistory.length > 1
    ? match.momentumHistory
    : [{ minute: 0, value: 0 }, { minute: 90, value: match.momentum }];
  const px = (minute) => x + 14 + (minute / 90) * (w - 28);
  const py = (value) => midY - value * (h / 2 - 22);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  for (let i = 1; i < history.length; i++) {
    const p0 = history[i - 1], p1 = history[i];
    ctx.strokeStyle = p1.value >= 0 ? match.teams[0].kit : match.teams[1].kit;
    ctx.beginPath();
    ctx.moveTo(px(p0.minute), py(p0.value));
    ctx.lineTo(px(p1.minute), py(p1.value));
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`MOMENTUM — ${match.teams[0].short} ▲ / ${match.teams[1].short} ▼`, x + 12, y + 13);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText("0'", x + 12, y + h - 10);
  ctx.textAlign = 'center';
  ctx.fillText("45'", x + w / 2, y + h - 10);
  ctx.textAlign = 'right';
  ctx.fillText("90'", x + w - 12, y + h - 10);
}

export function drawBracketStrip(ctx, bracket, specsById, x, y, w) {
  const rounds = bracket.rounds;
  const colW = w / 3;
  rounds.forEach((round, ri) => {
    const cx = x + ri * colW;
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(round.name, cx, y);
    round.ties.forEach((tie, ti) => {
      const ty = y + 18 + ti * 28;
      const aName = tie.a ? specsById[tie.a].short : 'TBD';
      const bName = tie.b ? specsById[tie.b].short : 'TBD';
      const score = tie.scoreA === null ? '–' : `${tie.scoreA}–${tie.scoreB}${tie.pensA !== null ? ` (${tie.pensA}–${tie.pensB}p)` : ''}`;
      ctx.fillStyle = 'rgba(20,30,74,0.9)';
      ctx.beginPath();
      ctx.roundRect(cx, ty, colW - 14, 25, 5);
      ctx.fill();
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${aName} ${score} ${bName}`, cx + 9, ty + 13);
    });
  });
}

export function drawBracketStack(ctx, bracket, specsById, x, y, w) {
  let cy = y;
  bracket.rounds.forEach((round) => {
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(round.name, x, cy);
    cy += 16;
    round.ties.forEach((tie) => {
      const aName = tie.a ? specsById[tie.a].short : 'TBD';
      const bName = tie.b ? specsById[tie.b].short : 'TBD';
      const score = tie.scoreA === null ? '–' : `${tie.scoreA}–${tie.scoreB}${tie.pensA !== null ? ` · PENS ${tie.pensA}–${tie.pensB}` : ''}`;
      ctx.fillStyle = 'rgba(20,30,74,0.92)';
      ctx.beginPath();
      ctx.roundRect(x, cy, w, 24, 5);
      ctx.fill();
      ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = tie.winner === tie.a ? '#ffd60a' : '#eaf2ff';
      ctx.fillText(aName, x + 10, cy + 12);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(score, x + w / 2, cy + 12);
      ctx.fillStyle = tie.winner === tie.b ? '#ffd60a' : '#eaf2ff';
      ctx.textAlign = 'right';
      ctx.fillText(bName, x + w - 10, cy + 12);
      cy += 28;
    });
    cy += 8;
  });
  return cy;
}

export function drawShootoutHud(ctx, match) {
  const s = match.shootout;
  panel(ctx, 310, 84, 660, 132);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PENALTY SHOOTOUT', VIEW.width / 2, 112);
  const [sa, sb] = match.shootoutScore();
  ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`${match.teams[0].short} ${sa} – ${sb} ${match.teams[1].short}`, VIEW.width / 2, 144);
  [0, 1].forEach((teamIndex) => {
    const kicks = s.kicks[teamIndex];
    const y = 176 + teamIndex * 22;
    ctx.fillStyle = match.teams[teamIndex].kit;
    ctx.font = '800 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(match.teams[teamIndex].short, VIEW.width / 2 - 90, y);
    for (let i = 0; i < Math.max(5, kicks.length); i++) {
      const cx = VIEW.width / 2 - 70 + i * 26;
      ctx.beginPath();
      ctx.arc(cx, y, 8, 0, Math.PI * 2);
      if (i < kicks.length) {
        ctx.fillStyle = kicks[i] ? '#2ee6a8' : '#ff5964';
        ctx.fill();
        ctx.fillStyle = '#10142e';
        ctx.font = '900 10px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(kicks[i] ? '✓' : '✗', cx, y + 0.5);
      } else {
        ctx.strokeStyle = '#5a6ea8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  });
  if (s.taker) {
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.taker.name} steps up…`, VIEW.width / 2, 238);
  }
}

export function drawFullTimeScreen(ctx, match, bracket, specsById, crowd = null, t = 0) {
  const [a, b] = match.score;
  const winner = match.matchWinner();
  const champion = bracket && bracket.champion ? specsById[bracket.champion] : null;
  if (champion) {
    drawChampionsScreen(ctx, match, bracket, specsById, champion, crowd, t);
    return;
  }
  if (crowd) drawCrowd(ctx, crowd, 'celebrate', t);
  panel(ctx, 120, 76, 1040, 472, 'rgba(8,14,40,0.94)');
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', VIEW.width / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
  const pens = match.shootout ? ` · PENS ${match.shootoutScore()[0]}–${match.shootoutScore()[1]}` : '';
  ctx.fillText(`${match.teams[0].short} ${a} – ${b} ${match.teams[1].short}${pens}`, VIEW.width / 2, 176);
  if (winner >= 0) {
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#8ecae6';
    ctx.fillText(`${match.teams[winner].name} win on ${match.difficulty.label} difficulty`, VIEW.width / 2, 206);
  }
  ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  const scorerText = match.scorers.length
    ? match.scorers.map((s) => `${s.name} ${s.minute}'`).join(' · ')
    : 'No goals — defences on top.';
  ctx.fillText(scorerText, VIEW.width / 2, 234);
  drawStatBars(ctx, match, 330, 262, 620);
  drawMomentumGraph(ctx, match, 330, 372, 620, 96);
  if (bracket) drawBracketStrip(ctx, bracket, specsById, 165, 486, 950);
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ENTER — NEXT MATCH · R — REMATCH', VIEW.width / 2, 540);
}

export function drawChampionsScreen(ctx, match, bracket, specsById, champion, crowd = null, t = 0) {
  if (crowd) drawCrowd(ctx, crowd, 'celebrate', t);
  drawCrowdBanner(ctx, `${champion.name.toUpperCase()} — NEON LEAGUE CHAMPIONS`);
  panel(ctx, 36, 56, 700, 508, 'rgba(8,14,40,0.95)');
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHAMPIONS', 386, 92);
  ctx.fillStyle = champion.kit;
  ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(champion.name.toUpperCase(), 386, 122);
  drawTrophy(ctx, 152, 202, 1.3);
  const [a, b] = match.score;
  const pens = match.shootout ? ` · PENS ${match.shootoutScore()[0]}–${match.shootoutScore()[1]}` : '';
  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('FINAL', 472, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${match.teams[0].short} ${a} – ${b} ${match.teams[1].short}${pens}`, 472, 196);
  ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  [0, 1].forEach((ti) => {
    const line = match.scorers.filter((s) => s.teamIndex === ti)
      .map((s) => `${s.name} ${s.minute}'`).join(' · ');
    ctx.fillText(`${match.teams[ti].short}: ${line || '—'}`, 472, 224 + ti * 20);
  });
  drawStatBars(ctx, match, 292, 272, 424);
  drawMomentumGraph(ctx, match, 56, 370, 660, 62);
  if (bracket) drawBracketStrip(ctx, bracket, specsById, 56, 444, 660);
  ctx.fillStyle = 'rgba(5,10,30,0.88)';
  ctx.beginPath();
  ctx.roundRect(764, 64, 480, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 21px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE WINNING PENALTY', 1004, 90);
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ENTER — PLAY AGAIN', 1090, 148);
}

export function drawPauseHint(ctx) {
  ctx.fillStyle = 'rgba(5,10,30,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED — P TO RESUME · TAB TACTICS', VIEW.width / 2, VIEW.height / 2);
}
