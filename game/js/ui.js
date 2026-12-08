// Screens and panels: difficulty select, tactics board, full-time with the bracket,
// and the shootout HUD. Drawn over the same rooftop scene the match uses.
import { VIEW, drawPlayerFigure, drawCrowd, drawCrowdBanner, drawTrophy, toScreenX, toScreenY } from './render.js';
import { DIFFICULTIES } from './difficulty.js';
import { FORMATIONS, teamRatings } from './teams.js';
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
    const by = y + i * 26;
    ctx.fillStyle = '#b9cdf5';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), x, by);
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = s < bars[label] ? '#ffd60a' : '#2a3766';
      ctx.beginPath();
      ctx.roundRect(x + 96 + s * ((w - 96) / 5), by - 6, (w - 96) / 5 - 4, 12, 3);
      ctx.fill();
    }
  });
}

export function drawDifficultySelect(ctx, state) {
  const { teams, selected, crowd, t } = state;
  drawCrowd(ctx, crowd, 'calm', t);
  drawCrowdBanner(ctx, 'NEON LEAGUE · CHOOSE YOUR DIFFICULTY');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROOFTOP SOCCER: FLOODLIGHT FINAL', VIEW.width / 2, 116);
  ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#b9cdf5';
  ctx.fillText(`${teams[0].name}  vs  ${teams[1].name} · STREET SOCCER 7v7 · ARROWS SELECT · ENTER KICK OFF`, VIEW.width / 2, 146);

  const cardW = 340, cardH = 252, gap = 28;
  const startX = (VIEW.width - (cardW * 3 + gap * 2)) / 2;
  DIFFICULTIES.forEach((d, i) => {
    const x = startX + i * (cardW + gap), y = 176;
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
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, x + cardW / 2, y + 38);
    ctx.fillStyle = '#b9cdf5';
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(d.tagline, x + cardW / 2, y + 66);
    traitBars(ctx, d.bars, x + 26, y + 102, cardW - 52);
    ctx.fillStyle = '#8ecae6';
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`AI ×${d.speedScale.toFixed(2)} · Keeper ${Math.round(d.keeperSaveRate * 100)}%`, x + cardW / 2, y + cardH - 20);
  });

  // Kit lineups: both sevens standing in formation, numbers readable.
  drawKitLineup(ctx, teams[0], 150, 488, 'YOUR TEAM');
  drawKitLineup(ctx, teams[1], 800, 488, 'OPPOSITION');
}

function drawKitLineup(ctx, team, x, y, caption) {
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '800 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${caption} — ${team.name.toUpperCase()} · ${team.formation}`, x, y - 52);
  team.players.slice(0, 7).forEach((spec, i) => {
    const ghost = {
      x: 0, y: 0, spec, number: spec.number, role: spec.role,
      facing: 0, runPhase: 0, speedNow: 0, stamina: 100, diveT: 0, diveDir: 0, celebrateT: 0,
    };
    ctx.save();
    ctx.translate(x + i * 46 - toScreenX(0), y - toScreenY(0));
    drawPlayerFigure(ctx, ghost, team, { hideStamina: true });
    ctx.restore();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = '700 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.name.split(' ')[1] ?? spec.name, x + i * 46, y + 16);
  });
  const r = teamRatings(team);
  ctx.fillStyle = '#8ecae6';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`PACE ${r.pace} · PASS ${r.pass} · SHOT ${r.shot} · STAMINA ${r.stamina}`, x, y + 34);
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

  // formation diagram (human team)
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
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`FORMATION ${match.teams[match.humanTeam].formation} · 2-3-1 / 3-2-1 / 2-2-2`, dx, dy + dh + 24);

  // squad stamina table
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
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  rows.forEach(([label, va, vb], i) => {
    const ry = y + i * 20;
    ctx.fillStyle = '#b9cdf5';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, ry);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(va, x + 300, ry);
    ctx.fillText(vb, x + 380, ry);
  });
}

export function drawBracketStrip(ctx, bracket, specsById, x, y, w) {
  const rounds = bracket.rounds;
  const colW = w / 3;
  rounds.forEach((round, ri) => {
    const cx = x + ri * colW;
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(round.name, cx, y);
    round.ties.forEach((tie, ti) => {
      const ty = y + 16 + ti * 24;
      const aName = tie.a ? specsById[tie.a].short : 'TBD';
      const bName = tie.b ? specsById[tie.b].short : 'TBD';
      const score = tie.scoreA === null ? '–' : `${tie.scoreA}–${tie.scoreB}${tie.pensA !== null ? ` (${tie.pensA}–${tie.pensB}p)` : ''}`;
      ctx.fillStyle = 'rgba(20,30,74,0.9)';
      ctx.beginPath();
      ctx.roundRect(cx, ty, colW - 14, 21, 5);
      ctx.fill();
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${aName} ${score} ${bName}`, cx + 8, ty + 11);
    });
  });
}

export function drawShootoutHud(ctx, match) {
  const s = match.shootout;
  panel(ctx, 330, 92, 620, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PENALTY SHOOTOUT', VIEW.width / 2, 120);
  const [sa, sb] = match.shootoutScore();
  ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`${match.teams[0].short} ${sa} – ${sb} ${match.teams[1].short}`, VIEW.width / 2, 148);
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
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.taker.name} steps up…`, VIEW.width / 2, 232);
  }
}

export function drawFullTimeScreen(ctx, match, bracket, specsById, crowd = null, t = 0) {
  const [a, b] = match.score;
  const winner = match.matchWinner();
  const champion = bracket && bracket.champion ? specsById[bracket.champion] : null;
  // celebrating crowd behind the panel edges
  if (crowd) drawCrowd(ctx, crowd, 'celebrate', t);
  if (champion) drawCrowdBanner(ctx, `${champion.name.toUpperCase()} — NEON LEAGUE CHAMPIONS`);
  panel(ctx, 120, 76, 1040, 472, 'rgba(8,14,40,0.94)');
  if (champion) {
    drawTrophy(ctx, VIEW.width / 2, 208, 1.0);
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHAMPIONS', VIEW.width / 2, 110);
    ctx.fillStyle = champion.kit;
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText(champion.name.toUpperCase(), VIEW.width / 2, 142);
  } else {
    ctx.fillStyle = '#ffd60a';
    ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', VIEW.width / 2, 128);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
  const pens = match.shootout ? ` · PENS ${match.shootoutScore()[0]}–${match.shootoutScore()[1]}` : '';
  ctx.fillText(`${match.teams[0].short} ${a} – ${b} ${match.teams[1].short}${pens}`, VIEW.width / 2, champion ? 262 : 176);
  if (winner >= 0) {
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#8ecae6';
    ctx.fillText(`${match.teams[winner].name} win the final on ${match.difficulty.label} difficulty`, VIEW.width / 2, champion ? 292 : 206);
  }
  // scorers
  ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  const scorerText = match.scorers.length
    ? match.scorers.map((s) => `${s.name} ${s.minute}'`).join(' · ')
    : 'No goals — defences on top.';
  ctx.fillText(scorerText, VIEW.width / 2, champion ? 316 : 232);
  drawStatsTable(ctx, match, 380, champion ? 332 : 262);
  if (bracket) drawBracketStrip(ctx, bracket, specsById, 165, champion ? 428 : 396, 950);
  ctx.fillStyle = '#b9cdf5';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ENTER — NEXT MATCH · R — REMATCH', VIEW.width / 2, 538);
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
