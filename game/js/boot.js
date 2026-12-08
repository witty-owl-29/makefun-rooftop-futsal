// Boot: wires input, simulation and rendering; runs the tournament flow
// (difficulty select → match → full-time → next tie), stages the four
// deterministic screenshots, and hosts the headless autotest used by playtests.
import { makeRng } from './rng.js';
import { TEAMS, teamById } from './teams.js';
import { DIFFICULTIES, difficultyById } from './difficulty.js';
import { Match, makeBracket, advanceBracket } from './match.js';
import { PITCH, TICK } from './engine.js';
import { makeInput } from './input.js';
import { buildCrowd, drawRooftop, drawPitch, drawCrowd, drawCrowdBanner, drawPlayerFigure, drawBall, drawPassArrow, drawShotPowerMeter, drawConfetti, drawMomentumBar, drawEventFeed, drawPhaseBanner, drawBroadcastBug, VIEW } from './render.js';
import { drawDifficultySelect, drawTacticsBoard, drawFullTimeScreen, drawShootoutHud, drawBracketStrip, drawPauseHint } from './ui.js';
import { playWhistle, playKick, playCrowdCheer } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261208);
const shot = params.get('shot');
const specsById = Object.fromEntries(TEAMS.map((t) => [t.id, t]));

const state = {
  screen: 'difficulty',           // difficulty | match | tactics | fulltime
  selectedDifficulty: 1,
  difficulty: difficultyById(params.get('diff') ?? 'pro'),
  bracket: makeBracket(TEAMS.map((t) => t.id)),
  humanTeamId: 'NEON',
  currentTie: { round: 'QF', a: 'NEON', b: 'FLOD' },
  match: null,
  crowd: null,
  crowdRng: makeRng(seed ^ 0x9e3779b9),
  paused: false,
  lastPhase: '',
  lastEventCount: 0,
  menuT: 0,
};

function startMatch(aId, bId, matchSeed) {
  const rng = makeRng(matchSeed);
  state.match = new Match({
    rng,
    teams: [specsById[aId], specsById[bId]],
    difficulty: state.difficulty,
    humanTeam: 0,
    tournament: state.bracket,
  });
  state.crowd = buildCrowd(makeRng(matchSeed ^ 0x51ab), state.match.teams);
  state.screen = 'match';
  state.hideBug = false;
  state.lastPhase = '';
  state.lastEventCount = 0;
}

function recordTieResult() {
  const m = state.match;
  const winnerIdx = m.matchWinner();
  const result = {
    round: state.currentTie.round,
    a: state.currentTie.a, b: state.currentTie.b,
    scoreA: m.score[0], scoreB: m.score[1],
    pensA: m.shootout ? m.shootoutScore()[0] : null,
    pensB: m.shootout ? m.shootoutScore()[1] : null,
    winner: winnerIdx === 0 ? state.currentTie.a : state.currentTie.b,
  };
  const rng = makeRng(seed ^ 0x77c3);
  advanceBracket(state.bracket, rng, specsById, state.humanTeamId, result);
  const next = nextHumanTie();
  if (next) state.currentTie = next;
}

function nextHumanTie() {
  for (const round of state.bracket.rounds) {
    for (const tie of round.ties) {
      if (!tie.winner && (tie.a === state.humanTeamId || tie.b === state.humanTeamId) && tie.a && tie.b) {
        return { round: round.name === 'QUARTER-FINALS' ? 'QF' : round.name === 'SEMI-FINALS' ? 'SF' : 'F', a: tie.a, b: tie.b };
      }
    }
  }
  return null;
}

function syncDomHud() {
  const m = state.match;
  const onDifficulty = state.screen === 'difficulty';
  const inShootout = m && (m.phase === 'shootout' || m.phase === 'shootout-end');
  // Score, clock and difficulty live in the canvas broadcast bug now; the DOM
  // chips stay hidden so the two never double up.
  document.getElementById('scoreboard').style.display = 'none';
  document.getElementById('clock').style.display = 'none';
  document.getElementById('difficulty-chip').style.display = 'none';
  document.getElementById('controls-hint').style.display = (onDifficulty || inShootout || state.screen === 'fulltime' || state.hideBug) ? 'none' : '';
  if (!m) return;
  document.getElementById('scoreboard').textContent =
    `${m.teams[0].short} ${m.score[0]} – ${m.score[1]} ${m.teams[1].short}`;
  document.getElementById('clock').textContent = `${m.clockLabel()} · ${m.halfLabel()}`;
  document.getElementById('difficulty-chip').textContent = m.difficulty.label;
}

function drawMatch() {
  const m = state.match;
  drawRooftop(ctx, m.tickCount * TICK);
  drawCrowd(ctx, state.crowd, m.crowdMood, m.crowdT);
  if (m.crowdMood === 'wave') {
    drawCrowdBanner(ctx, m.phase === 'fulltime' || m.phase === 'shootout-end' ? 'NEON LEAGUE CHAMPIONS' : 'NEON LEAGUE · ROOFTOP FINAL');
  }
  drawPitch(ctx);
  if (m.passAim && m.ball.owner === m.controlled && m.phase === 'play') {
    drawPassArrow(ctx, m.controlled, m.passAim);
  }
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    if (p.sentOff) continue;
    drawPlayerFigure(ctx, p, m.teams[p.teamIndex], {
      controlled: p === m.controlled && !m.autoplay,
      hasBall: m.ball.owner === p,
    });
  }
  drawBall(ctx, m.ball);
  drawConfetti(ctx, m.particles);
  if (m.shotCharge > 0.03 && m.controlled) drawShotPowerMeter(ctx, m.controlled, m.shotCharge);
  if (!state.hideBug) drawBroadcastBug(ctx, m);
  if (!state.hideBug && m.phase !== 'shootout' && m.phase !== 'shootout-end') {
    drawMomentumBar(ctx, m.momentum, m.teams);
    drawEventFeed(ctx, m);
  }
  if (m.phase === 'goal') {
    const scorer = m.scorers[m.scorers.length - 1];
    drawPhaseBanner(ctx, 'GOAL!', scorer ? `${scorer.name} · ${scorer.minute}'` : '');
  } else if (m.phase === 'halftime') {
    drawPhaseBanner(ctx, 'HALF TIME', `${m.teams[0].short} ${m.score[0]} – ${m.score[1]} ${m.teams[1].short}`);
  } else if (m.phase === 'kickoff' && m.half === 1 && m.tickCount < 70) {
    drawPhaseBanner(ctx, 'KICK OFF', `${m.teams[0].name} vs ${m.teams[1].name}`);
  }
  if (m.phase === 'shootout' || m.phase === 'shootout-end') drawShootoutHud(ctx, m);
}

function audioHooks() {
  const m = state.match;
  if (!m) return;
  if (m.phase === 'goal' && state.lastPhase !== 'goal') { playCrowdCheer(); playWhistle(); }
  if (m.events.length !== state.lastEventCount && m.phase === 'play') playKick(0.4);
  state.lastPhase = m.phase;
  state.lastEventCount = m.events.length;
}

// ---- deterministic screenshot staging ---------------------------------------
function stageCover() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  m.half = 2;
  m.clockSec = 44.8;              // shows 67:24
  m.score = [2, 1];
  m.phase = 'play';
  m.momentum = 0.35;
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const carrier = byNum(0, 9);    // Marlowe
  const winger = byNum(0, 7);     // Park
  const playmaker = byNum(0, 10); // Osei
  const press1 = byNum(1, 5);
  const press2 = byNum(1, 6);
  carrier.x = 72; carrier.y = 30;
  winger.x = 83; winger.y = 20;
  playmaker.x = 64; playmaker.y = 40;
  press1.x = 77; press1.y = 25.5;
  press2.x = 76.5; press2.y = 36.5;
  const keeper = byNum(1, 1);
  keeper.x = 101.5; keeper.y = 32;
  m.ball.owner = carrier;
  m.ball.lastTouch = 0;
  m.controlled = carrier;
  carrier.stamina = 62; winger.stamina = 84; press1.stamina = 48; press2.stamina = 55;
  byNum(0, 8).stamina = 38;
  m.events = [
    { minute: "67'", text: 'Save by E. Brandt! Strong wrists at the near post.' },
    { minute: "61'", text: 'GOAL! S. Park finds the corner — the rooftop erupts!' },
    { minute: "58'", text: 'Yellow card for C. Varga after that late challenge.' },
  ];
  m.stats[1].yellows = 1;
  // depth proof for the broadcast bug's stats strip: a real second-half ledger
  m.stats[0].possessionTicks = 5400; m.stats[1].possessionTicks = 4600;
  m.stats[0].passes = 214; m.stats[0].passesCompleted = 186;
  m.stats[1].passes = 198; m.stats[1].passesCompleted = 161;
  m.stats[0].shots = 9; m.stats[0].shotsOnTarget = 5;
  m.stats[1].shots = 7; m.stats[1].shotsOnTarget = 3;
  for (let i = 0; i < 12; i++) m.step({ mx: 1, my: -0.35, sprint: true });
  m.ball.owner = carrier;
  m.controlled = carrier;
  // radar trail behind the carrier's dribble run
  m.ball.trail = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    m.ball.trail.push({ x: carrier.x - 9 + 9 * t, y: carrier.y + 3.2 - 3.2 * t, z: 0 });
  }
  m.passAim = { x: winger.x, y: winger.y, player: winger };
  m.crowdMood = 'calm';
  m.crowdT = 1.4;
}

function stageDifficulty() {
  state.screen = 'difficulty';
  state.selectedDifficulty = 1;
  state.menuT = 2.0;
  state.crowd = buildCrowd(makeRng(seed ^ 0x51ab), [specsById.NEON, specsById.FLOD]);
}

function stageGoal() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  m.half = 2;
  m.clockSec = 66.4;              // shows 78:12
  m.score = [3, 1];
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const scorer = byNum(0, 9);
  const keeper = byNum(1, 1);
  scorer.x = 90; scorer.y = 37;
  scorer.celebrateT = 2.2;
  scorer.facing = 0;
  keeper.x = 103.4; keeper.y = 38.5;
  keeper.diveT = 0.5; keeper.diveDir = 1;
  byNum(0, 7).x = 84; byNum(0, 7).y = 26;
  byNum(0, 10).x = 80; byNum(0, 10).y = 44;
  byNum(1, 5).x = 96; byNum(1, 5).y = 30;
  byNum(1, 3).x = 94; byNum(1, 3).y = 44;
  m.ball.owner = null;
  m.ball.x = 106.4; m.ball.y = 37.5; m.ball.z = 0.4;
  m.ball.trail = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    m.ball.trail.push({ x: 90.6 + (106.4 - 90.6) * t, y: 37 + (37.5 - 37) * t, z: Math.sin(t * Math.PI) * 0.8 });
  }
  m.scorers = [
    { name: 'S. Park', teamIndex: 0, minute: 61 },
    { name: 'B. Kato', teamIndex: 1, minute: 70 },
    { name: 'J. Marlowe', teamIndex: 0, minute: 79 },
  ];
  m.events = [
    { minute: "79'", text: 'GOAL! J. Marlowe buries it for NEON!' },
    { minute: "70'", text: 'GOAL! B. Kato finds the corner — the rooftop erupts!' },
    { minute: "67'", text: 'Save by E. Brandt! Strong wrists at the near post.' },
  ];
  m.stats[0].possessionTicks = 5600; m.stats[1].possessionTicks = 4400;
  m.stats[0].passes = 246; m.stats[0].passesCompleted = 212;
  m.stats[1].passes = 221; m.stats[1].passesCompleted = 178;
  m.stats[0].shots = 11; m.stats[0].shotsOnTarget = 6;
  m.stats[1].shots = 8; m.stats[1].shotsOnTarget = 4;
  m.phase = 'goal';
  m.phaseT = 0.5;
  m.crowdMood = 'celebrate';
  m.crowdT = 0.9;
  m.spawnConfetti(96, 34);
  for (let i = 0; i < 8; i++) m.stepParticles();
}

function stageChampions() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  // Bracket complete: the final finished 2–2 and NEON took the shootout 4–3.
  state.bracket = makeBracket(['NEON', 'VIO', 'SKY', 'MNT', 'FLOD', 'CRM', 'GLD', 'WHT']);
  const tie = (a, b, scoreA, scoreB, winner, pensA = null, pensB = null) => ({ a, b, scoreA, scoreB, pensA, pensB, winner });
  state.bracket.rounds[0].ties = [
    tie('NEON', 'VIO', 3, 1, 'NEON'),
    tie('SKY', 'MNT', 1, 2, 'MNT'),
    tie('FLOD', 'CRM', 2, 1, 'FLOD'),
    tie('GLD', 'WHT', 1, 2, 'WHT'),
  ];
  state.bracket.rounds[1].ties = [
    tie('NEON', 'MNT', 2, 0, 'NEON'),
    tie('FLOD', 'WHT', 2, 1, 'FLOD'),
  ];
  state.bracket.rounds[2].ties = [tie('NEON', 'FLOD', 2, 2, 'NEON', 4, 3)];
  state.bracket.champion = 'NEON';
  m.score = [2, 2];
  m.half = 2;
  m.clockSec = 90;
  m.scorers = [
    { name: 'S. Park', teamIndex: 0, minute: 23 },
    { name: 'B. Kato', teamIndex: 1, minute: 41 },
    { name: 'J. Marlowe', teamIndex: 0, minute: 67 },
    { name: 'P. Novak', teamIndex: 1, minute: 84 },
  ];
  m.stats[0].possessionTicks = 5200; m.stats[1].possessionTicks = 4800;
  m.stats[0].passes = 268; m.stats[0].passesCompleted = 231;
  m.stats[1].passes = 244; m.stats[1].passesCompleted = 205;
  m.stats[0].shots = 12; m.stats[0].shotsOnTarget = 6;
  m.stats[1].shots = 10; m.stats[1].shotsOnTarget = 5;
  m.stats[0].saves = 4; m.stats[1].saves = 4;
  m.stats[0].corners = 5; m.stats[1].corners = 4;
  m.stats[0].fouls = 7; m.stats[1].fouls = 9;
  m.stats[0].yellows = 1; m.stats[1].yellows = 2;
  m.startShootout();
  const s = m.shootout;
  s.kicks = [[true, true, false, true, true], [true, false, true, true, false]];
  s.winner = 0;
  s.phase = 'done';
  m.phase = 'fulltime';
  m.phaseT = 1.6;
  // winners celebrate around the centre spot; crowd in full voice
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const spots = [[9, 56, 30], [7, 50, 38], [10, 60, 40], [8, 52, 26], [2, 62, 32], [4, 48, 33]];
  for (const [n, x, y] of spots) {
    const p = byNum(0, n);
    p.x = x; p.y = y; p.celebrateT = 2.4; p.facing = 0;
  }
  m.ball.owner = null;
  m.ball.x = PITCH.length / 2; m.ball.y = PITCH.width / 2; m.ball.z = 0;
  m.crowdMood = 'celebrate';
  m.crowdT = 1.1;
  m.spawnConfetti(54, 32);
  m.spawnConfetti(46, 36);
  for (let i = 0; i < 10; i++) m.stepParticles();
  m.events = [
    { minute: "90'", text: 'NEON win the shootout 4–3 — champions!' },
    { minute: "90'", text: 'Full-time: 2–2. We go to penalties!' },
  ];
}

function renderShot() {
  if (shot === 'difficulty') {
    drawRooftop(ctx, state.menuT);
    drawDifficultySelect(ctx, {
      teams: [specsById.NEON, specsById.FLOD],
      selected: state.selectedDifficulty,
      crowd: state.crowd,
      t: state.menuT,
    });
  } else if (shot === 'champions') {
    state.hideBug = true;
    drawMatch();
    drawFullTimeScreen(ctx, state.match, state.bracket, specsById, state.crowd, state.match.crowdT);
  } else {
    drawMatch();
  }
  syncDomHud();
}

// ---- headless autotest --------------------------------------------------------
function runAutoplay(matchSeed, difficulty, maxTicks = 60 * 60 * 8) {
  const m = new Match({
    rng: makeRng(matchSeed),
    teams: [specsById.NEON, specsById.FLOD],
    difficulty,
    humanTeam: 0,
    tournament: {},
  });
  m.autoplay = true;
  let ticks = 0;
  while (ticks < maxTicks && m.phase !== 'fulltime' && m.phase !== 'shootout-end') {
    m.step({});
    ticks++;
  }
  return { m, ticks };
}

function stateHash(m) {
  let h = 0;
  for (const p of m.players) {
    h = (h * 31 + Math.round(p.x * 100) * 7 + Math.round(p.y * 100) * 13 + Math.round(p.stamina * 10)) >>> 0;
  }
  return `${h}:${m.score.join('-')}:${m.scorers.map((s) => s.name + s.minute).join(',')}`;
}

function runAutotest() {
  const checks = [];
  const add = (name, pass, detail) => checks.push({ name, pass, detail });

  const full = runAutoplay(42, difficultyById('pro'));
  add('full match reaches full-time or shootout end',
    full.m.phase === 'fulltime' || full.m.phase === 'shootout-end',
    `phase=${full.m.phase} ticks=${full.ticks} score=${full.m.score.join('-')}`);
  const nanFree = full.m.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  add('no NaN player positions', nanFree, '');
  add('match produced shots and passes', full.m.stats[0].shots + full.m.stats[1].shots >= 4 && full.m.stats[0].passes + full.m.stats[1].passes >= 10,
    `shots=${full.m.stats[0].shots + full.m.stats[1].shots} passes=${full.m.stats[0].passes + full.m.stats[1].passes}`);
  const winner = full.m.matchWinner();
  add('a winner is decided (draw goes to shootout)', winner === 0 || winner === 1, `winner=${winner}`);

  const again = runAutoplay(42, difficultyById('pro'));
  add('determinism: same seed, identical outcome', stateHash(full.m) === stateHash(again.m) && full.ticks === again.ticks,
    `${stateHash(full.m)} vs ${stateHash(again.m)}`);

  let begThreat = 0, legThreat = 0, begFaced = 0, legFaced = 0, begSaves = 0, legSaves = 0;
  for (const s of [7, 8, 9, 10, 11, 12, 13, 14]) {
    const b = runAutoplay(s, difficultyById('beginner'));
    const l = runAutoplay(s, difficultyById('legend'));
    begThreat += b.m.score[1] * 3 + b.m.stats[1].shotsOnTarget + b.m.stats[1].shots * 0.4;
    legThreat += l.m.score[1] * 3 + l.m.stats[1].shotsOnTarget + l.m.stats[1].shots * 0.4;
    begSaves += b.m.stats[1].saves; begFaced += b.m.stats[1].saves + b.m.score[0];
    legSaves += l.m.stats[1].saves; legFaced += l.m.stats[1].saves + l.m.score[0];
  }
  add('difficulty changes AI: Legend out-threatens Beginner', legThreat > begThreat,
    `legend threat=${legThreat.toFixed(1)} beginner threat=${begThreat.toFixed(1)}`);
  const begRate = begFaced ? begSaves / begFaced : 0;
  const legRate = legFaced ? legSaves / legFaced : 0;
  add('difficulty changes keeper: Legend keeper save rate higher', legRate > begRate,
    `legend save rate=${legRate.toFixed(2)} (${legSaves}/${legFaced}) beginner=${begRate.toFixed(2)} (${begSaves}/${begFaced})`);

  // Red card path: repeated fouls must eventually send a player off.
  let redSeen = false;
  for (let s = 1; s <= 40 && !redSeen; s++) {
    const m = new Match({ rng: makeRng(s * 131), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const offender = m.players.find((p) => p.teamIndex === 1 && p.role === 'DF');
    const victim = m.players.find((p) => p.teamIndex === 0 && p.role === 'FW');
    for (let i = 0; i < 12 && !offender.sentOff; i++) m.resolveFoul(offender, victim);
    redSeen = offender.sentOff && m.players.filter((p) => p.teamIndex === 1 && !p.sentOff).length === 6;
  }
  add('red card reduces a team to six', redSeen, '');

  const pass = checks.every((c) => c.pass);
  window.__testResults = { pass, checks };
  document.title = pass ? 'AUTOTEST PASS' : 'AUTOTEST FAIL';
  ctx.fillStyle = '#070b1d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = pass ? '#2ee6a8' : '#ff5964';
  ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(pass ? 'AUTOTEST PASS' : 'AUTOTEST FAIL', 40, 60);
  ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
  checks.forEach((c, i) => {
    ctx.fillStyle = c.pass ? '#eaf2ff' : '#ff5964';
    ctx.fillText(`${c.pass ? '✓' : '✗'} ${c.name} ${c.detail}`, 40, 100 + i * 24);
  });
  window.__shotReady = true;
}

// ---- main loop ----------------------------------------------------------------
const input = makeInput(canvas);
let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const intent = input.read();
  state.menuT += dt;

  if (state.screen === 'difficulty') {
    if (intent.leftPressed) state.selectedDifficulty = (state.selectedDifficulty + 2) % 3;
    if (intent.rightPressed) state.selectedDifficulty = (state.selectedDifficulty + 1) % 3;
    if (intent.confirmPressed) {
      state.difficulty = DIFFICULTIES[state.selectedDifficulty];
      startMatch(state.currentTie.a, state.currentTie.b, seed);
      playWhistle();
    }
    drawRooftop(ctx, state.menuT);
    drawDifficultySelect(ctx, {
      teams: [specsById[state.currentTie.a], specsById[state.currentTie.b]],
      selected: state.selectedDifficulty,
      crowd: state.crowd ?? buildCrowd(makeRng(seed ^ 0x51ab), [specsById.NEON, specsById.FLOD]),
      t: state.menuT,
    });
    return;
  }

  const m = state.match;
  if (!m) return;
  if (intent.pausePressed && state.screen === 'match') state.screen = 'tactics';
  else if (intent.pausePressed && state.screen === 'tactics') state.screen = 'match';

  if (state.screen === 'match') {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= TICK && steps < 5) {
      m.step(intent);
      accumulator -= TICK;
      steps++;
    }
    audioHooks();
    drawMatch();
    syncDomHud();
    if ((m.phase === 'fulltime' || m.phase === 'shootout-end') && m.phaseT > 1.2) {
      recordTieResult();
      state.screen = 'fulltime';
    }
  } else if (state.screen === 'tactics') {
    drawMatch();
    drawTacticsBoard(ctx, m);
  } else if (state.screen === 'fulltime') {
    state.hideBug = true;
    drawMatch();
    drawFullTimeScreen(ctx, m, state.bracket, specsById, state.crowd, m.crowdT);
    if (intent.confirmPressed) {
      const next = nextHumanTie();
      if (next) {
        state.currentTie = next;
        state.screen = 'difficulty';
      }
    }
  }
}

if (params.get('autotest') === '1') {
  runAutotest();
} else if (shot) {
  if (shot === 'cover') stageCover();
  else if (shot === 'difficulty') stageDifficulty();
  else if (shot === 'goal') stageGoal();
  else if (shot === 'champions') stageChampions();
  renderShot();
  window.__shotReady = true;
} else {
  state.crowd = buildCrowd(makeRng(seed ^ 0x51ab), [specsById.NEON, specsById.FLOD]);
  requestAnimationFrame(frame);
}
