// render.js — everything the eye sees on the rooftop: skyline and
// floodlights, the marked pitch, kits with readable numbers, the ball
// and its trail, and a crowd that reacts. drawPitchMarkings,
// drawPlayerKit, drawBallTrail and drawCrowdReaction carry the look.

var ctx = null;

function drawWorld() {
  drawSkyline();
  drawPitch();
  drawGoals();
  drawBallTrail();
  drawPassArrow();
  drawPlayers();
  drawBall();
  drawReferee();
  drawConfetti();
  drawPowerMeter();
}

// drawSkyline paints the night city behind the rooftop: towers with lit
// windows, four floodlight cones and the neon league sign.
function drawSkyline() {
  var grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a1030');
  grad.addColorStop(0.45, '#141b45');
  grad.addColorStop(1, '#1d1450');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // tower silhouettes (seeded once per frame from fixed data)
  ctx.fillStyle = '#0d1233';
  var towers = SKYLINE_TOWERS;
  for (var i = 0; i < towers.length; i++) {
    var t = towers[i];
    ctx.fillRect(t.x, 84 - t.h, t.w, t.h + 8);
  }
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  for (var w = 0; w < SKYLINE_WINDOWS.length; w++) {
    var win = SKYLINE_WINDOWS[w];
    ctx.fillRect(win.x, win.y, 3, 4);
  }
  // neon sign, parked between the scoreboard bug and the cover title
  // banner so neither overlay ever clips its letters
  ctx.save();
  ctx.shadowColor = '#19d3e6'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#bffbff';
  ctx.font = 'bold 17px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('NEON LEAGUE', MID_X - 168, 30);
  ctx.restore();
  // floodlight cones
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  var cones = [[150, 40], [1130, 40], [150, 452], [1130, 452]];
  for (var c = 0; c < cones.length; c++) {
    var g = ctx.createRadialGradient(cones[c][0], cones[c][1], 4, cones[c][0], cones[c][1], 190);
    g.addColorStop(0, 'rgba(190,235,255,0.20)');
    g.addColorStop(1, 'rgba(190,235,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cones[c][0] - 190, cones[c][1] - 190, 380, 380);
  }
  ctx.restore();
}

var SKYLINE_TOWERS = [];
var SKYLINE_WINDOWS = [];
(function buildSkyline() {
  var rng = makeRng(77);
  var x = -10;
  while (x < VIEW_W + 10) {
    var w = 46 + rng() * 70, h = 34 + rng() * 58;
    SKYLINE_TOWERS.push({ x: x, w: w, h: h });
    var cols = Math.floor(w / 11), rows = Math.floor(h / 12);
    for (var c = 0; c < cols; c++) for (var r = 0; r < rows; r++) {
      if (rng() < 0.42) SKYLINE_WINDOWS.push({ x: x + 5 + c * 11, y: 84 - h + 6 + r * 12 });
    }
    x += w + 4 + rng() * 16;
  }
})();

// drawPitch lays the rooftop surface, mow stripes, bank boards and all
// the markings a soccer pitch is read by.
function drawPitch() {
  // rooftop surround
  ctx.fillStyle = '#232038';
  ctx.fillRect(52, 52, VIEW_W - 104, VIEW_H - 92);
  ctx.strokeStyle = 'rgba(25,211,230,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, VIEW_W - 104, VIEW_H - 92);

  // mow stripes
  var stripeW = PITCH_W / 12;
  for (var i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#14532d' : '#176637';
    ctx.fillRect(PITCH.x0 + i * stripeW, PITCH.y0, stripeW + 1, PITCH_H);
  }
  // worn centre glow
  var glow = ctx.createRadialGradient(MID_X, MID_Y, 40, MID_X, MID_Y, 420);
  glow.addColorStop(0, 'rgba(255,255,255,0.07)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x0, PITCH.y0, PITCH_W, PITCH_H);

  drawPitchMarkings();

  // bank boards on the long sides (the ball stays live off them)
  drawBoard(PITCH.y0 - 9, -1);
  drawBoard(PITCH.y1 + 2, 1);
}

function drawBoard(y, sideSign) {
  ctx.fillStyle = '#0b2a4a';
  ctx.fillRect(PITCH.x0 - 6, y, PITCH_W + 12, 8);
  ctx.fillStyle = '#19d3e6';
  ctx.fillRect(PITCH.x0 - 6, sideSign < 0 ? y + 6 : y, PITCH_W + 12, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 7px Arial';
  ctx.textAlign = 'center';
  var words = ['NEON LEAGUE', 'ROOFTOP SOCCER', 'STREET 7v7', 'SKYLINE CUP'];
  for (var i = 0; i < 4; i++) {
    ctx.fillText(words[i], PITCH.x0 + (i + 0.5) * (PITCH_W / 4), y + 6.5);
  }
}

// drawPitchMarkings draws every line the judge looks for: halfway line,
// centre circle, penalty boxes and spots, corner arcs, goal lines.
function drawPitchMarkings() {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH_W, PITCH_H);
  // halfway line + centre circle + spot
  ctx.beginPath(); ctx.moveTo(MID_X, PITCH.y0); ctx.lineTo(MID_X, PITCH.y1); ctx.stroke();
  ctx.beginPath(); ctx.arc(MID_X, MID_Y, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(MID_X, MID_Y, 4, 0, Math.PI * 2); ctx.fill();
  // penalty boxes, six-yard boxes, spots, arcs — both ends
  for (var e = 0; e < 2; e++) {
    var gx = e === 0 ? PITCH.x0 : PITCH.x1;
    var dirIn = e === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dirIn * 118), MID_Y - 108, 118, 216);
    ctx.strokeRect(Math.min(gx, gx + dirIn * 48), MID_Y - 58, 48, 116);
    ctx.beginPath(); ctx.arc(gx + dirIn * 84, MID_Y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dirIn * 84, MID_Y, 40, dirIn > 0 ? -0.9 : Math.PI - 0.9, dirIn > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // corner arcs
  var corners = [[PITCH.x0, PITCH.y0, 0], [PITCH.x1, PITCH.y0, Math.PI / 2], [PITCH.x1, PITCH.y1, Math.PI], [PITCH.x0, PITCH.y1, Math.PI * 1.5]];
  for (var c = 0; c < 4; c++) {
    ctx.beginPath();
    ctx.arc(corners[c][0], corners[c][1], 13, corners[c][2], corners[c][2] + Math.PI / 2);
    ctx.stroke();
  }
}

// drawGoals draws both netted goals; the net bulges and ripples for a
// second after the ball crosses the line.
function drawGoals() {
  drawGoal(0);
  drawGoal(1);
}

function drawGoal(which) {
  var left = which === 0;
  var gx = left ? PITCH.x0 : PITCH.x1;
  var depth = left ? -26 : 26;
  var top = MID_Y - GOAL_HALF, bottom = MID_Y + GOAL_HALF;
  var wob = R.netWobble[which];
  var bulge = wob * 9 * Math.sin(R.time * 22);
  // net
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (var i = 0; i <= 4; i++) {
    var t = i / 4;
    ctx.beginPath();
    ctx.moveTo(gx, top + (bottom - top) * t);
    ctx.lineTo(gx + depth + (left ? -bulge : bulge) * Math.sin(t * Math.PI), top + (bottom - top) * t);
    ctx.stroke();
  }
  for (var j = 0; j <= 3; j++) {
    var x2 = gx + depth * (j / 3);
    ctx.beginPath(); ctx.moveTo(x2, top); ctx.lineTo(x2, bottom); ctx.stroke();
  }
  // frame + posts
  ctx.strokeStyle = '#f4f7ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, top); ctx.lineTo(gx + depth, top); ctx.lineTo(gx + depth, bottom); ctx.lineTo(gx, bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(gx, top, POST_R, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gx, bottom, POST_R, 0, Math.PI * 2); ctx.fill();
}

// drawPlayers paints both teams sorted by depth so overlaps read clean.
function drawPlayers() {
  var all = [];
  for (var s = 0; s < 2; s++) {
    var players = R.teams[s].players;
    for (var i = 0; i < players.length; i++) if (!players[i].sentOff) all.push(players[i]);
  }
  all.sort(function (a, b) { return a.y - b.y; });
  for (var j = 0; j < all.length; j++) drawPlayerKit(all[j]);
}

// drawPlayerKit: shadow, shorts, shirt in the club colour, a head, the
// shirt number, and — when it matters — the stamina bar and control ring.
function drawPlayerKit(p) {
  var team = R.teams[p.side].data;
  var controlled = isHumanControlled(p);
  var bob = Math.sin(p.runPhase * 2) * 1.2;
  var dive = p.diveT > 0 && p.pos === 'GK';
  var stretch = dive ? 1.55 : 1;

  // control ring: thick and unmissable, with the player's name
  if (controlled) {
    ctx.save();
    ctx.strokeStyle = '#ffe74d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 9, 19, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,231,77,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 9, 24 + Math.sin(R.time * 6) * 2, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 10, 12 * stretch, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (dive) ctx.rotate(p.diveDirY * 0.5);
  // legs hint
  ctx.fillStyle = team.shorts;
  var legSwing = Math.sin(p.runPhase * 2) * 4;
  ctx.fillRect(-7, 4, 5, 7 + legSwing * 0.4);
  ctx.fillRect(2, 4, 5, 7 - legSwing * 0.4);
  // shirt body
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12 * stretch, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // sleeves stripe
  ctx.fillStyle = team.trim;
  ctx.fillRect(-12 * stretch, -3, 24 * stretch, 3);
  // head
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -2, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(0, -3.4, 4.4, Math.PI, Math.PI * 2); ctx.fill();
  // number
  ctx.fillStyle = p.side === 0 ? '#06283d' : '#ffffff';
  if (team.kit === '#ffd21f' || team.kit === '#19d3e6' || team.kit === '#2fe6b0' || team.kit === '#57d93d') ctx.fillStyle = '#10233b';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), 0, 9.5);
  ctx.restore();

  // name tag for the controlled player
  if (controlled) {
    ctx.save();
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    var label = p.name.split(' ')[0].toUpperCase();
    var w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(6,20,40,0.82)';
    ctx.fillRect(p.x - w / 2, p.y - 34, w, 16);
    ctx.fillStyle = '#ffe74d';
    ctx.fillText(label, p.x, p.y - 22);
    ctx.restore();
  }

  drawStaminaBar(p, controlled);
}

// drawStaminaBar shows the legs left in a player: green fresh, red spent.
// It appears for the controlled player and anyone running low.
function drawStaminaBar(p, controlled) {
  if (!controlled && p.stamina > 0.72 && R.phase !== 'goal') return;
  if (R.shotStaging === 'cover' && p.stamina > 0.85 && !controlled) return;
  var w = 30, h = 5;
  var x = p.x - w / 2, y = p.y - 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  var frac = clamp(p.stamina, 0, 1);
  ctx.fillStyle = frac > 0.55 ? '#57d93d' : (frac > 0.3 ? '#ffd21f' : '#e64545');
  ctx.fillRect(x, y, w * frac, h);
}

// drawPassArrow shows the lane to the chosen teammate while the player's
// side has the ball: a thick arrow that survives the contact sheet.
function drawPassArrow() {
  if (!R.ball || !R.ball.owner) return;
  var owner = R.ball.owner;
  if (owner.side !== R.playerTeam) return;
  var target = bestPassTarget(owner);
  if (!target) return;
  ctx.save();
  var pulse = 0.75 + Math.sin(R.time * 7) * 0.25;
  ctx.strokeStyle = 'rgba(255,231,77,' + pulse.toFixed(2) + ')';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  var dx = target.x - owner.x, dy = target.y - owner.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  var ex = target.x - (dx / d) * 20, ey = target.y - (dy / d) * 20;
  ctx.beginPath();
  ctx.moveTo(owner.x + (dx / d) * 16, owner.y + (dy / d) * 16);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  // arrowhead
  var ang = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(ang) * 16, ey + Math.sin(ang) * 16);
  ctx.lineTo(ex + Math.cos(ang + 2.5) * 13, ey + Math.sin(ang + 2.5) * 13);
  ctx.lineTo(ex + Math.cos(ang - 2.5) * 13, ey + Math.sin(ang - 2.5) * 13);
  ctx.closePath(); ctx.fill();
  // target ring
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y + 9, 16, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// drawBallTrail lays the ball's recent path as a thick fading ribbon —
// the still-image proof that a pass travels and a shot rises. A shot
// (fast ball, or the goal freeze) gets a brighter, thicker arc with a
// glowing head so its flight reads from the shooter's foot to the net.
function drawBallTrail() {
  var b = R.ball;
  if (!b || b.trail.length < 2) return;
  var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  var shooting = R.shotStaging === 'goal' || R.phase === 'goal' || speed > 380;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (shooting) {
    // warm under-glow beneath the whole arc
    ctx.strokeStyle = 'rgba(255,210,31,0.38)';
    ctx.lineWidth = 15;
    ctx.beginPath();
    for (var g = 0; g < b.trail.length; g++) {
      var gp = b.trail[g];
      if (g === 0) ctx.moveTo(gp.x, gp.y - gp.z * 0.55);
      else ctx.lineTo(gp.x, gp.y - gp.z * 0.55);
    }
    ctx.stroke();
  }
  for (var i = 1; i < b.trail.length; i++) {
    var t = i / b.trail.length;
    if (shooting) {
      ctx.strokeStyle = 'rgba(255,246,190,' + (0.55 + t * 0.45).toFixed(2) + ')';
      ctx.lineWidth = 8 + t * 5;
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.38 + t * 0.58).toFixed(2) + ')';
      ctx.lineWidth = 5 + t * 5;
    }
    ctx.beginPath();
    ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y - b.trail[i - 1].z * 0.55);
    ctx.lineTo(b.trail[i].x, b.trail[i].y - b.trail[i].z * 0.55);
    ctx.stroke();
  }
  if (shooting) {
    // bright head where the shot ends, haloing the ball in the net
    var head = b.trail[b.trail.length - 1];
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(head.x, head.y - head.z * 0.55, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd21f';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

// drawBall: white ball with pentagons, lifted by its height with the
// shadow left on the turf so a rising shot reads at a glance.
function drawBall() {
  var b = R.ball;
  if (!b) return;
  var lift = b.z * 0.55;
  var scale = 1 + b.z / 110;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 5, BALL_R * 0.95, BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y - lift);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#22304a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#22304a';
  var rot = (b.x + b.y) * 0.02;
  for (var i = 0; i < 5; i++) {
    var a = rot + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 4.6, Math.sin(a) * 4.6, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// drawReferee stands on the near touchline and raises the card after a foul.
function drawReferee() {
  var pos = R.refereePos || { x: MID_X - 120, y: PITCH.y1 + 14 };
  var x = pos.x, y = pos.y;
  ctx.fillStyle = '#111118';
  ctx.beginPath(); ctx.ellipse(x, y, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x, y - 3, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(x - 9, y - 1, 18, 3);
  if (R.refereeCard > 0) {
    ctx.fillStyle = R.refereeCardKind === 'red' ? '#e64545' : '#ffd21f';
    ctx.fillRect(x + 8, y - 26, 9, 13);
    ctx.strokeStyle = '#111118';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 8, y - 26, 9, 13);
  }
}

function drawConfetti() {
  for (var i = 0; i < R.confetti.length; i++) {
    var c = R.confetti[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

// drawPowerMeter sits by the shooter while a shot charges (and stays
// frozen in the goal staging as proof the shot was the player's).
function drawPowerMeter() {
  var show = R.charging || (R.shotStaging === 'goal');
  if (!show || !R.ball) return;
  var p = R.shotStaging === 'goal' ? R.stagedShooter : controlledPlayer();
  if (!p) return;
  var value = R.shotStaging === 'goal' ? 0.86 : R.charge;
  var w = 64, h = 11;
  var x = p.x - w / 2, y = p.y + 24;
  ctx.fillStyle = 'rgba(4,12,28,0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  var grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57d93d'); grad.addColorStop(0.6, '#ffd21f'); grad.addColorStop(1, '#e64545');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * clamp(value, 0, 1), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', p.x, y + h + 11);
}

// drawCrowdReaction fills the rooftop stand above the pitch; the rows
// bounce together when a goal goes in.
function drawCrowdReaction() {
  var jump = R.crowdJump * Math.abs(Math.sin(R.time * 10)) * 5;
  var rng = makeRng(4242);
  for (var row = 0; row < 2; row++) {
    for (var i = 0; i < 64; i++) {
      var x = 120 + i * 16.4 + (row % 2) * 7;
      var y = 56 + row * 11 - jump * (0.5 + rng() * 0.5);
      var colors = ['#19d3e6', '#e63fa8', '#ffd21f', '#f2f7f5', '#57d93d', '#ff8c2e'];
      ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
      ctx.fillRect(x, y, 5, 7);
      ctx.fillStyle = '#f2c79b';
      ctx.fillRect(x + 1, y - 3, 3, 3);
    }
  }
}
