// ui.js — the broadcast layer: drawScoreboardBug keeps score, clock and
// cards on screen; drawTacticsBoard is the half-time brain; and
// drawFullTimeScreen proves every match can end. Menu, goal banner and
// the penalty overlay live here too.

function drawUI() {
  if (R.phase === 'menu') { drawMenu(); return; }
  if (R.phase === 'fulltime') { drawFullTimeScreen(false); return; }
  if (R.phase === 'champions') { drawFullTimeScreen(true); return; }
  if (R.phase === 'tactics' || R.phase === 'halftime') { drawTacticsBoard(); return; }
  drawCrowdReaction();
  drawScoreboardBug();
  drawTitleBanner();
  drawTickerBar();
  if (R.phase === 'goal') drawGoalBanner();
  if (R.phase === 'penalties') drawPenaltyOverlay();
  if (R.paused) drawPaused();
  if (R.phase === 'practice' && R.practice) drawPracticeHud();
}

function panel(x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(6,16,38,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(25,211,230,0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

// drawScoreboardBug is the TV-style bug: club abbreviations, score, the
// soccer clock, the half label and card icons for both sides.
function drawScoreboardBug() {
  var x = 16, y = 12, w = 356, h = 52;
  ctx.fillStyle = 'rgba(4,12,30,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#19d3e6';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  var a = R.teams[0].data, b = R.teams[1].data;
  // kit chips
  ctx.fillStyle = a.kit; ctx.fillRect(x + 8, y + 10, 16, 26);
  ctx.fillStyle = b.kit; ctx.fillRect(x + 118, y + 10, 16, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(a.abbr, x + 30, y + 33);
  ctx.fillText(b.abbr, x + 140, y + 33);
  ctx.font = 'bold 28px Arial';
  ctx.fillText(R.score[0] + '–' + R.score[1], x + 196, y + 34);
  ctx.font = 'bold 24px Arial';
  ctx.fillStyle = '#ffe74d';
  ctx.fillText(clockText(), x + 262, y + 33);
  ctx.font = 'bold 12px Arial';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(halfLabel(), x + 264, y + 48);
  drawCardIcons(x + 30, y + 36, 0);
  drawCardIcons(x + 140, y + 36, 1);
}

// drawCardIcons shows each side's bookings under its abbreviation:
// one outlined card per colour, with a count when there is more than
// one, so the bookings read as cards even at contact-sheet size.
function drawCardIcons(x, y, side) {
  var st = R.stats ? R.stats[side] : { yellows: 0, reds: 0 };
  var cx = drawCardChip(x, y, '#ffd21f', st.yellows);
  drawCardChip(cx, y, '#e64545', st.reds);
}

// drawCardChip draws a single 11x14 card with a dark outline and a
// light edge, plus a bold count for repeat bookings. Returns the x
// just past what it drew.
function drawCardChip(x, y, color, count) {
  if (!count) return x;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 11, 14);
  ctx.strokeStyle = '#0a1428';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, 11, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 2, y + 2, 3, 10);
  var next = x + 15;
  if (count > 1) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('×' + count, next, y + 12);
    next += 24;
  }
  return next + 4;
}

function drawTitleBanner() {
  if (R.shotStaging !== 'cover') return;
  ctx.save();
  ctx.fillStyle = 'rgba(4,12,30,0.78)';
  ctx.fillRect(MID_X - 60, 8, 640, 58);
  ctx.strokeStyle = 'rgba(25,211,230,0.6)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MID_X - 60, 8, 640, 58);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#19d3e6'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#eafcff';
  ctx.font = 'bold 30px Arial';
  ctx.fillText('ROOFTOP SOCCER — NEON LEAGUE', MID_X + 260, 40);
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('STREET SOCCER · 7v7', MID_X + 260, 60);
  ctx.restore();
}

function drawTickerBar() {
  var y = VIEW_H - 26;
  ctx.fillStyle = 'rgba(4,12,30,0.88)';
  ctx.fillRect(0, y, VIEW_W, 26);
  ctx.fillStyle = '#19d3e6';
  ctx.font = 'bold 13px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('ROOFWIRE', 12, y + 18);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '14px Arial';
  var line = R.ticker.length ? R.ticker[R.ticker.length - 1] : 'WASD move · Shift sprint · J pass · hold K shoot · L tackle · Tab switch · T tactics';
  ctx.fillText(line, 104, y + 18);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '11px Arial';
  ctx.textAlign = 'right';
  ctx.fillText('WASD · SHIFT sprint · J pass · K shoot · L tackle · TAB switch · T tactics · P pause', VIEW_W - 10, y + 17);
}

function drawGoalBanner() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ffd21f'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffe74d';
  ctx.font = 'bold 84px Arial';
  ctx.fillText('GOAL!', MID_X, 150);
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial';
  var s = R.lastScorer;
  if (s) {
    var minute = Math.max(1, Math.floor(R.soccerSec / 60) + 1);
    ctx.fillText(s.name.toUpperCase() + '  ' + minute + "'", MID_X, 186);
  }
  ctx.restore();
}

function drawPaused() {
  ctx.fillStyle = 'rgba(2,6,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', MID_X, MID_Y);
  ctx.font = '16px Arial';
  ctx.fillText('Press P to resume', MID_X, MID_Y + 30);
}

function drawPracticeHud() {
  panel(VIEW_W - 250, 12, 234, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('SHOOTING PRACTICE', VIEW_W - 238, 38);
  ctx.font = 'bold 17px Arial';
  ctx.fillStyle = '#ffe74d';
  ctx.fillText('Goals ' + R.practice.goals + ' / ' + R.practice.shots + ' taken · ' + (R.practice.left - R.practice.shots) + ' left', VIEW_W - 238, 62);
}

// ---- Menu ---------------------------------------------------------------

var MENU_MODES = ['Quick Match', 'Tournament (8 teams)', 'Penalty Shootout', 'Shooting Practice'];

function drawMenu() {
  drawSkyline();
  drawCrowdReaction();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#19d3e6'; ctx.shadowBlur = 22;
  ctx.fillStyle = '#eafcff';
  ctx.font = 'bold 52px Arial';
  ctx.fillText('ROOFTOP SOCCER', MID_X, 84);
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('NEON LEAGUE · STREET SOCCER 7v7', MID_X, 118);
  ctx.restore();

  panel(300, 140, 680, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('MODE  (↑↓ + Enter, or click)', 330, 172);
  for (var i = 0; i < MENU_MODES.length; i++) {
    var y = 196 + i * 34;
    if (i === R.menuSel.mode) {
      ctx.fillStyle = 'rgba(25,211,230,0.22)';
      ctx.fillRect(322, y - 22, 380, 30);
    }
    ctx.fillStyle = i === R.menuSel.mode ? '#ffe74d' : '#ffffff';
    ctx.font = 'bold 21px Arial';
    ctx.fillText((i === R.menuSel.mode ? '▸ ' : '  ') + MENU_MODES[i], 330, y);
  }
  var team = TEAMS[R.menuSel.team];
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('YOUR CLUB  (←→)', 330, 348);
  ctx.fillStyle = team.kit;
  ctx.fillRect(330, 358, 26, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial';
  ctx.fillText(team.name + '  (' + team.abbr + ')', 366, 379);
  ctx.font = '14px Arial';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText('ATT ' + team.att + ' · DEF ' + team.def + ' · SPD ' + team.spd + ' · STA ' + team.sta + ' · ' + team.formation, 366, 400);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('DIFFICULTY  (1/2/3)', 740, 172);
  for (var d = 0; d < 3; d++) {
    ctx.fillStyle = d === R.menuSel.diff ? '#ffe74d' : '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText((d === R.menuSel.diff ? '▸ ' : '  ') + DIFFICULTY[d].name, 740, 196 + d * 30);
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('HOW TO PLAY', 740, 300);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '13.5px Arial';
  var lines = ['WASD / arrows — move the ringed player', 'Shift — sprint (stamina drains)', 'J — pass to the arrow target', 'Click a teammate — pass to him', 'Hold K / mouse — charge shot, release!', 'L — tackle · Tab — switch · T — tactics'];
  for (var l = 0; l < lines.length; l++) ctx.fillText(lines[l], 740, 322 + l * 19);
  ctx.fillStyle = '#ffe74d';
  ctx.font = 'bold 18px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER to kick off', MID_X, 466);
}

function menuKey(code) {
  if (code === 'ArrowUp' || code === 'KeyW') { R.menuSel.mode = (R.menuSel.mode + 3) % 4; playUiClick(); }
  if (code === 'ArrowDown' || code === 'KeyS') { R.menuSel.mode = (R.menuSel.mode + 1) % 4; playUiClick(); }
  if (code === 'ArrowLeft' || code === 'KeyA') { R.menuSel.team = (R.menuSel.team + 7) % 8; playUiClick(); }
  if (code === 'ArrowRight' || code === 'KeyD') { R.menuSel.team = (R.menuSel.team + 1) % 8; playUiClick(); }
  if (code === 'Digit1') R.menuSel.diff = 0;
  if (code === 'Digit2') R.menuSel.diff = 1;
  if (code === 'Digit3') R.menuSel.diff = 2;
  if (code === 'Enter' || code === 'Space') startFromMenu();
}

function menuClick() {
  for (var i = 0; i < 4; i++) {
    var y = 196 + i * 34;
    if (R.mouse.x > 322 && R.mouse.x < 702 && Math.abs(R.mouse.y - (y - 8)) < 17) {
      R.menuSel.mode = i;
      startFromMenu();
      return;
    }
  }
  if (R.mouse.x > 322 && R.mouse.x < 700 && R.mouse.y > 350 && R.mouse.y < 410) {
    R.menuSel.team = (R.menuSel.team + 1) % 8;
    playUiClick();
  }
}

function startFromMenu() {
  ensureAudio();
  R.difficulty = R.menuSel.diff;
  var me = R.menuSel.team;
  var opp = (me + 1 + Math.floor(R.rng() * 7)) % 8;
  if (opp === me) opp = (me + 1) % 8;
  if (R.menuSel.mode === 0) startMatch(me, opp, 'quick');
  else if (R.menuSel.mode === 1) { R.teams[0] = buildSide(me, 0); startTournament(me); }
  else if (R.menuSel.mode === 2) { startMatch(me, opp, 'quick'); startPenalties(null); }
  else startPractice();
}

// ---- Tactics board --------------------------------------------------------
// drawTacticsBoard: the formation diagram with named, rated players and
// coloured stamina, formation buttons, movement arrows, live stats,
// the ticker and the bench — with the mini score bug still on top.

var tacticsSel = { player: 6, bench: 0 };

function drawTacticsBoard() {
  ctx.fillStyle = 'rgba(3,8,24,0.93)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawScoreboardBug();
  ctx.fillStyle = '#ffe74d';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(R.phase === 'halftime' ? 'HALF TIME — TACTICS' : 'TACTICS', MID_X + 130, 44);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '13px Arial';
  ctx.fillText('Click a player then a substitute to swap · 1/2/3 formation · T or Enter to play on', MID_X + 130, 64);

  // pitch diagram (left)
  var px = 30, py = 78, pw = 640, ph = 340;
  panel(px - 8, py - 8, pw + 16, ph + 16);
  for (var i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#14532d' : '#176637';
    ctx.fillRect(px + i * (pw / 8), py, pw / 8 + 1, ph);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
  ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(px, py + ph / 2 - 76, 76, 152);
  ctx.strokeRect(px + pw - 76, py + ph / 2 - 76, 76, 152);
  // goal marks
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - 5, py + ph / 2 - 24, 5, 48);
  ctx.fillRect(px + pw, py + ph / 2 - 24, 5, 48);

  var side = R.teams[R.playerTeam];
  // movement arrows between slots
  ctx.strokeStyle = 'rgba(255,231,77,0.75)';
  ctx.lineWidth = 3;
  drawTacticsArrow(px, py, pw, ph, side, 3, 6);
  drawTacticsArrow(px, py, pw, ph, side, 4, 5);
  drawTacticsArrow(px, py, pw, ph, side, 1, 3);

  for (var p = 0; p < side.players.length; p++) {
    var pl = side.players[p];
    var slot = side.formation.slots[pl.slot];
    var x = px + ((slot.x + 1) / 2) * pw;
    var y = py + ((slot.y + 1) / 2) * ph;
    if (pl.sentOff) {
      ctx.fillStyle = '#e64545';
      ctx.font = 'bold 15px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('✕', x, y);
      continue;
    }
    ctx.fillStyle = side.data.kit;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tacticsSel.player === p ? '#ffe74d' : '#ffffff';
    ctx.lineWidth = tacticsSel.player === p ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = '#10233b';
    if (side.data.kit === '#e63fa8' || side.data.kit === '#8a6cff' || side.data.kit === '#e64545') ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(String(pl.num), x, y + 5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Arial';
    var labelX = clamp(x, px + 44, px + pw - 44);
    ctx.fillText(pl.name.split(' ')[0] + ' ' + pl.pos + ' ' + pl.rat, labelX, y + 31);
    // stamina bar, green to red
    var bw = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - bw / 2 - 1, y + 35, bw + 2, 8);
    var frac = clamp(pl.stamina, 0, 1);
    ctx.fillStyle = frac > 0.55 ? '#57d93d' : (frac > 0.3 ? '#ffd21f' : '#e64545');
    ctx.fillRect(x - bw / 2, y + 36, bw * frac, 6);
    if (pl.yellows > 0) {
      ctx.fillStyle = '#ffd21f';
      ctx.fillRect(x + 14, y - 22, 8, 11);
    }
  }

  // right column: formations, stats, ticker, bench
  var rx = 700, rw = 550;
  panel(rx, 78, rw, 66);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('FORMATION', rx + 14, 100);
  var names = Object.keys(FORMATIONS);
  for (var f = 0; f < names.length; f++) {
    var bx = rx + 14 + f * 176, by = 108;
    ctx.fillStyle = side.formationName === names[f] ? '#19d3e6' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, by, 164, 28);
    ctx.fillStyle = side.formationName === names[f] ? '#06283d' : '#ffffff';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(names[f], bx + 82, by + 19);
  }

  panel(rx, 156, rw, 128);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('LIVE STATS', rx + 14, 178);
  drawStatRow(rx + 14, 202, rw - 28, 'Possession', possessionPercent(0) + '%', possessionPercent(1) + '%');
  drawStatRow(rx + 14, 224, rw - 28, 'Shots', R.stats[0].shots, R.stats[1].shots);
  drawStatRow(rx + 14, 246, rw - 28, 'On target', R.stats[0].onTarget, R.stats[1].onTarget);
  drawStatRow(rx + 14, 268, rw - 28, 'Fouls · Cards', R.stats[0].fouls + ' · ' + (R.stats[0].yellows + R.stats[0].reds), R.stats[1].fouls + ' · ' + (R.stats[1].yellows + R.stats[1].reds));

  panel(rx, 296, rw, 56);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('ROOFWIRE', rx + 14, 318);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '13.5px Arial';
  var last = R.ticker.length ? R.ticker[R.ticker.length - 1] : '—';
  ctx.fillText(last.length > 72 ? last.slice(0, 72) + '…' : last, rx + 14, 340);

  panel(rx, 364, rw, 96);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 14px Arial';
  ctx.fillText('SUBSTITUTES  (subs used ' + side.subsUsed + '/3)', rx + 14, 386);
  for (var b = 0; b < side.bench.length; b++) {
    var sub = side.bench[b];
    var bx2 = rx + 14 + b * 176, by2 = 396;
    ctx.fillStyle = sub.used ? 'rgba(255,255,255,0.06)' : (tacticsSel.bench === b ? 'rgba(255,231,77,0.25)' : 'rgba(255,255,255,0.12)');
    ctx.fillRect(bx2, by2, 164, 50);
    ctx.fillStyle = sub.used ? '#5a6b80' : '#ffffff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(sub.num + ' ' + sub.name.split(' ')[0], bx2 + 8, by2 + 20);
    ctx.font = '12px Arial';
    ctx.fillText(sub.pos + ' · rating ' + sub.rat + (sub.used ? ' · on' : ''), bx2 + 8, by2 + 38);
  }
}

function drawTacticsArrow(px, py, pw, ph, side, fromSlot, toSlot) {
  var a = side.formation.slots[fromSlot], b = side.formation.slots[toSlot];
  var ax = px + ((a.x + 1) / 2) * pw, ay = py + ((a.y + 1) / 2) * ph;
  var bx = px + ((b.x + 1) / 2) * pw, by = py + ((b.y + 1) / 2) * ph;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  var ang = Math.atan2(by - ay, bx - ax);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx - Math.cos(ang - 0.45) * 11, by - Math.sin(ang - 0.45) * 11);
  ctx.lineTo(bx - Math.cos(ang + 0.45) * 11, by - Math.sin(ang + 0.45) * 11);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,231,77,0.85)';
  ctx.fill();
}

function drawStatRow(x, y, w, label, left, right) {
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(String(left), x, y);
  ctx.textAlign = 'right';
  ctx.fillText(String(right), x + w, y);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y);
}

function tacticsKey(code) {
  var names = Object.keys(FORMATIONS);
  if (code === 'Digit1') setFormation(R.playerTeam, names[0]);
  if (code === 'Digit2') setFormation(R.playerTeam, names[1]);
  if (code === 'Digit3') setFormation(R.playerTeam, names[2]);
  if (code === 'Enter' || code === 'KeyT') {
    if (R.phase === 'halftime') startSecondHalf();
    else R.phase = 'play';
  }
}

function tacticsClick() {
  var px = 30, py = 78, pw = 640, ph = 340;
  var side = R.teams[R.playerTeam];
  for (var p = 0; p < side.players.length; p++) {
    var slot = side.formation.slots[side.players[p].slot];
    var x = px + ((slot.x + 1) / 2) * pw, y = py + ((slot.y + 1) / 2) * ph;
    if (dist(R.mouse.x, R.mouse.y, x, y) < 26) { tacticsSel.player = p; playUiClick(); return; }
  }
  var names = Object.keys(FORMATIONS);
  for (var f = 0; f < names.length; f++) {
    var bx = 714 + f * 176;
    if (R.mouse.x > bx && R.mouse.x < bx + 164 && R.mouse.y > 108 && R.mouse.y < 136) {
      setFormation(R.playerTeam, names[f]);
      playUiClick();
      return;
    }
  }
  for (var b = 0; b < side.bench.length; b++) {
    var bx2 = 714 + b * 176;
    if (R.mouse.x > bx2 && R.mouse.x < bx2 + 164 && R.mouse.y > 396 && R.mouse.y < 446) {
      if (side.subsUsed < 3 && substitutePlayer(R.playerTeam, tacticsSel.player, b)) playUiClick();
      return;
    }
  }
}

// ---- Full-time & champions ------------------------------------------------
// drawFullTimeScreen closes every match: the final score in big type,
// the complete statistics table, the scorers, and — in the cup — the
// filled 8-team bracket under a champions banner and trophy.

function drawFullTimeScreen(champions) {
  ctx.fillStyle = 'rgba(3,8,24,0.94)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  var a = R.teams[0].data, b = R.teams[1].data;
  ctx.textAlign = 'center';
  var scoreY = 122;
  if (champions) {
    drawTrophy(MID_X, 40);
    ctx.save();
    ctx.shadowColor = '#ffd21f'; ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffe74d';
    ctx.font = 'bold 38px Arial';
    ctx.fillText('FULL TIME — CHAMPIONS!', MID_X, 92);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(a.name + ' lift the Neon League trophy', MID_X, 116);
    scoreY = 152;
  } else {
    ctx.fillStyle = '#ffe74d';
    ctx.font = 'bold 40px Arial';
    ctx.fillText(R.mode === 'practice' ? 'PRACTICE COMPLETE' : 'FULL TIME', MID_X, 58);
  }
  // big score
  ctx.fillStyle = a.kit; ctx.fillRect(MID_X - 372, scoreY - 38, 28, 42);
  ctx.fillStyle = b.kit; ctx.fillRect(MID_X + 344, scoreY - 38, 28, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(a.name, MID_X - 150, scoreY - 6);
  ctx.textAlign = 'left';
  ctx.fillText(b.name, MID_X + 150, scoreY - 6);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px Arial';
  if (R.mode === 'practice' && R.practice) {
    ctx.fillText(R.practice.goals + ' / ' + R.practice.left, MID_X, scoreY);
  } else {
    ctx.fillText(R.score[0] + ' – ' + R.score[1], MID_X, scoreY);
  }
  if (R.penalties && R.penalties.done) {
    ctx.font = 'bold 17px Arial';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText('Penalties ' + R.penalties.score[0] + '–' + R.penalties.score[1], MID_X, 146);
  }

  // statistics table (left) and scorers (middle)
  panel(36, 164, 430, 232);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('MATCH STATISTICS', 52, 190);
  var rows = [
    ['Possession', possessionPercent(0) + '%', possessionPercent(1) + '%'],
    ['Shots', R.stats[0].shots, R.stats[1].shots],
    ['On target', R.stats[0].onTarget, R.stats[1].onTarget],
    ['Saves', R.stats[0].saves, R.stats[1].saves],
    ['Corners', R.stats[0].corners, R.stats[1].corners],
    ['Fouls', R.stats[0].fouls, R.stats[1].fouls],
    ['Yellow cards', R.stats[0].yellows, R.stats[1].yellows],
    ['Red cards', R.stats[0].reds, R.stats[1].reds],
    ['Substitutions', R.stats[0].subs, R.stats[1].subs],
  ];
  for (var r = 0; r < rows.length; r++) {
    drawStatRow(52, 216 + r * 20, 398, rows[r][0], rows[r][1], rows[r][2]);
  }

  panel(486, 164, 300, 232);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('GOALSCORERS', 502, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14.5px Arial';
  if (!R.scorers.length) ctx.fillText('No goals — a rooftop stalemate.', 502, 216);
  for (var s = 0; s < R.scorers.length && s < 9; s++) {
    var sc = R.scorers[s];
    ctx.fillStyle = R.teams[sc.side].data.kit;
    ctx.fillRect(502, 204 + s * 20, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sc.name + '  ' + sc.minute + "'", 520, 214 + s * 20);
  }

  // bracket (right) when the cup is running
  if (R.bracket) drawBracket(806, 164, 438, 232);
  else {
    panel(806, 164, 438, 232);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('NEON LEAGUE', 822, 190);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '14px Arial';
    ctx.fillText('Eight rooftop clubs. One trophy.', 822, 218);
    ctx.fillText('Enter the Tournament from the menu', 822, 240);
    ctx.fillText('to fill this bracket: QF → SF → Final,', 822, 262);
    ctx.fillText('with penalty shootouts for level ties.', 822, 284);
    ctx.fillText('Champions earn the full-time crown', 822, 316);
    ctx.fillText('shown in the cup final.', 822, 338);
  }

  drawButton(MID_X - 250, 414, 220, 42, 'Rematch', '#19d3e6');
  drawButton(MID_X + 30, 414, 220, 42, R.tournamentNext ? 'Next Match' : 'Main Menu', '#ffd21f');
}

function drawButton(x, y, w, h, label, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#06283d';
  ctx.font = 'bold 19px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
}

function drawTrophy(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = '#ffd21f'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath();
  ctx.moveTo(-22, -26); ctx.lineTo(22, -26); ctx.lineTo(18, 2); ctx.lineTo(-18, 2);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(-26, -16, 9, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-26, -16, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(26, -16, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillRect(-4, 2, 8, 12);
  ctx.fillRect(-14, 14, 28, 6);
  ctx.restore();
}

function drawBracket(x, y, w, h) {
  panel(x, y, w, h);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('NEON LEAGUE BRACKET — 8 TEAMS', x + 14, y + 24);
  var b = R.bracket;
  ctx.font = 'bold 11px Arial';
  ctx.fillStyle = '#ffe74d';
  ctx.fillText('QUARTER-FINALS', x + 14, y + 44);
  ctx.fillText('SEMI-FINALS', x + 160, y + 44);
  ctx.fillText('FINAL', x + 306, y + 44);
  for (var q = 0; q < 4; q++) drawTie(x + 14, y + 52 + q * 44, 132, b.qf[q]);
  for (var s = 0; s < 2; s++) drawTie(x + 160, y + 74 + s * 88, 132, b.sf[s]);
  drawTie(x + 306, y + 118, 118, b.f);
  if (b.champion >= 0) {
    ctx.fillStyle = '#ffe74d';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('★ ' + TEAMS[b.champion].name, x + 306, y + 176);
  }
  // connectors
  ctx.strokeStyle = 'rgba(159,216,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 146, y + 70); ctx.lineTo(x + 160, y + 92);
  ctx.moveTo(x + 146, y + 114); ctx.lineTo(x + 160, y + 92);
  ctx.moveTo(x + 146, y + 158); ctx.lineTo(x + 160, y + 180);
  ctx.moveTo(x + 146, y + 202); ctx.lineTo(x + 160, y + 180);
  ctx.moveTo(x + 292, y + 92); ctx.lineTo(x + 306, y + 136);
  ctx.moveTo(x + 292, y + 180); ctx.lineTo(x + 306, y + 136);
  ctx.stroke();
}

function drawTie(x, y, w, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x, y, w, 36);
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  drawTieTeam(x + 6, y + 15, t.a, t.scoreA, t.winner);
  drawTieTeam(x + 6, y + 31, t.b, t.scoreB, t.winner);
  if (t.pensA >= 0 && t.played) {
    ctx.fillStyle = '#9fd8ff';
    ctx.font = '10px Arial';
    ctx.fillText('pens ' + t.pensA + '-' + t.pensB, x + w - 52, y + 15);
  }
}

function drawTieTeam(x, y, teamIndex, score, winner) {
  if (teamIndex < 0) {
    ctx.fillStyle = '#5a6b80';
    ctx.fillText('—', x, y);
    return;
  }
  var team = TEAMS[teamIndex];
  ctx.fillStyle = team.kit;
  ctx.fillRect(x, y - 9, 9, 9);
  ctx.fillStyle = winner === teamIndex ? '#ffe74d' : '#ffffff';
  ctx.fillText(team.abbr + (score >= 0 ? '  ' + score : ''), x + 13, y);
}

function fulltimeKey(code) {
  if (code === 'Enter') {
    if (R.tournamentNext) { R.tournamentNext = false; playNextTournamentMatch(); }
    else startMatch(R.teams[0].teamIndex, R.teams[1].teamIndex, R.mode === 'practice' ? 'quick' : R.mode);
  }
  if (code === 'Escape') { R.phase = 'menu'; R.tournamentNext = false; }
}

function fulltimeClick() {
  if (R.mouse.y > 414 && R.mouse.y < 456) {
    if (R.mouse.x > MID_X - 250 && R.mouse.x < MID_X - 30) {
      if (R.mode === 'tournament' && R.bracket && R.bracket.champion < 0) { playNextTournamentMatch(); return; }
      startMatch(R.teams[0].teamIndex, R.teams[1].teamIndex, R.mode === 'practice' ? 'quick' : R.mode);
    } else if (R.mouse.x > MID_X + 30 && R.mouse.x < MID_X + 250) {
      if (R.tournamentNext) {
        R.tournamentNext = false;
        if (R.bracket && R.bracket.champion >= 0) startTournament(R.teams[0].teamIndex);
        else playNextTournamentMatch();
      }
      else { R.phase = 'menu'; }
    }
  }
}

// ---- Penalty overlay ------------------------------------------------------

function drawPenaltyOverlay() {
  var pen = R.penalties;
  if (!pen) return;
  panel(MID_X - 330, 16, 660, 92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe74d';
  ctx.font = 'bold 26px Arial';
  ctx.fillText('PENALTY SHOOTOUT', MID_X, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.fillText(R.teams[0].data.abbr + '  ' + pen.score[0] + ' – ' + pen.score[1] + '  ' + R.teams[1].data.abbr, MID_X, 72);
  drawPenaltyDots(MID_X - 160, 88, 0);
  drawPenaltyDots(MID_X + 40, 88, 1);
  ctx.font = '14px Arial';
  ctx.fillStyle = '#eaf6ff';
  var hint = pen.state === 'result' ? pen.result
    : pen.turn === R.playerTeam ? 'Aim with mouse/arrows · hold to charge · release to shoot'
    : 'AI to shoot — press A/D (or click a side) to pick your dive!';
  ctx.fillText(hint, MID_X, 128);
  if (pen.state === 'aim' && pen.turn === R.playerTeam) {
    // aim reticle + power bar
    ctx.strokeStyle = '#ffe74d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(pen.aimX, pen.aimY, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pen.aimX - 18, pen.aimY); ctx.lineTo(pen.aimX + 18, pen.aimY);
    ctx.moveTo(pen.aimX, pen.aimY - 18); ctx.lineTo(pen.aimX, pen.aimY + 18);
    ctx.stroke();
    var w = 160;
    ctx.fillStyle = 'rgba(4,12,28,0.85)';
    ctx.fillRect(MID_X - w / 2 - 2, 140, w + 4, 14);
    ctx.fillStyle = pen.power > 0.85 ? '#e64545' : '#57d93d';
    ctx.fillRect(MID_X - w / 2, 142, w * pen.power, 10);
  }
  if (pen.state === 'result') {
    ctx.save();
    ctx.shadowColor = '#ffd21f'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffe74d';
    ctx.font = 'bold 34px Arial';
    ctx.fillText(pen.result, MID_X, 200);
    ctx.restore();
  }
}

function drawPenaltyDots(x, y, side) {
  var pen = R.penalties;
  for (var i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 22, y, 7, 0, Math.PI * 2);
    if (i < pen.kicks[side].length) ctx.fillStyle = pen.kicks[side][i] ? '#57d93d' : '#e64545';
    else ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();
  }
}
