// Boot: wires input, simulation and rendering; runs the tournament flow
// (difficulty select → match → full-time → next tie), stages the four
// deterministic screenshots, and hosts the headless autotest used by playtests.
import { makeRng } from './rng.js';
import { TEAMS, teamById } from './teams.js';
import { DIFFICULTIES, difficultyById } from './difficulty.js';
import { Match, makeBracket, advanceBracket } from './match.js';
import { PITCH, TICK } from './engine.js';
import { makeInput } from './input.js';
import { cameraForMatch, applyCamera, drawTurfApron } from './camera.js';
import { buildCrowd, drawRooftop, drawPitch, drawCrowd, drawCrowdBanner, drawPlayerFigure, drawRefereeFigure, drawAssistantFigure, drawFourthFigure, drawBall, drawPassArrow, drawPassTrail, drawShotPowerMeter, drawConfetti, drawMomentumBar, drawEventFeed, drawPhaseBanner, drawBroadcastBug, setOfficialScale, VIEW } from './render.js';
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
  selectedTeamIndex: 0,
  cameraOverride: null,           // staged shots pin a broadcast camera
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

function selectTeam(index) {
  state.selectedTeamIndex = ((index % TEAMS.length) + TEAMS.length) % TEAMS.length;
  const mine = TEAMS[state.selectedTeamIndex];
  const others = TEAMS.filter((t) => t.id !== mine.id);
  const order = [mine.id, others[0].id, ...others.slice(1).map((t) => t.id)];
  state.humanTeamId = mine.id;
  state.bracket = makeBracket(order);
  state.currentTie = { round: 'QF', a: mine.id, b: others[0].id };
  state.crowd = buildCrowd(makeRng(seed ^ 0x51ab), [mine, others[0]]);
}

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
  state.cameraOverride = null;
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
  const cam = state.cameraOverride ?? cameraForMatch(m);
  const spriteScale = shot ? 1.35 : 1;
  setOfficialScale(1.24 * spriteScale);
  ctx.save();
  if (cam) {
    applyCamera(ctx, cam);
    drawTurfApron(ctx);
  }
  drawPitch(ctx, m.tickCount * TICK);
  if (m.passTrailPts) drawPassTrail(ctx, m.passTrailPts);
  if (m.passAim && m.controlled && (m.ball.owner === m.controlled || m.ball.shotBy === m.controlled) && (m.phase === 'play' || m.phase === 'restart')) {
    drawPassArrow(ctx, m.controlled, m.passAim);
  }
  const figures = [];
  for (const p of m.players) {
    if (p.sentOff) continue;
    figures.push({ y: p.y, draw: () => drawPlayerFigure(ctx, p, m.teams[p.teamIndex], {
      controlled: p === m.controlled && !m.autoplay,
      hasBall: m.ball.owner === p,
      scale: spriteScale,
    }) });
  }
  figures.push({ y: m.referee.y, draw: () => drawRefereeFigure(ctx, m.referee) });
  for (const a of m.assistants) figures.push({ y: a.y, draw: () => drawAssistantFigure(ctx, a) });
  figures.push({ y: m.fourth.y, draw: () => drawFourthFigure(ctx, m.fourth) });
  figures.sort((a, b) => a.y - b.y);
  for (const f of figures) f.draw();
  drawBall(ctx, m.ball, { scale: spriteScale, glow: !!shot });
  drawConfetti(ctx, m.particles);
  if (m.shotCharge > 0.03 && m.controlled) drawShotPowerMeter(ctx, m.controlled, m.shotCharge);
  ctx.restore();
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
  if (m.referee.whistleT > 0 && (state.lastWhistle ?? 0) <= 0) playWhistle();
  state.lastWhistle = m.referee.whistleT;
  if (m.events.length !== state.lastEventCount && m.phase === 'play') playKick(0.4);
  state.lastPhase = m.phase;
  state.lastEventCount = m.events.length;
}

function stageCover() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  m.half = 2;
  m.clockSec = 57.97;             // +6 staging ticks -> shows 74:02
  m.score = [2, 1];
  m.momentum = 0.38;
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const passer = byNum(0, 8);     // L. Brandt, follow-through of the diagonal
  const winger = byNum(0, 7);     // S. Park, sprinting onto it, cutback played
  const striker = byNum(0, 9);    // J. Marlowe, shot just struck
  const farPost = byNum(0, 10);   // D. Osei, arriving at the far post
  const support = byNum(0, 2);    // R. Ito, advancing in support
  const holder = byNum(0, 4);     // M. Kade, holding the centre
  const keeper = byNum(1, 1);     // E. Brandt, diving for the top corner
  const chaser = byNum(1, 3);     // H. Lind, chasing Park
  const beaten = byNum(1, 5);     // O. Adeyemi, beaten by the cutback
  const lastDitch = byNum(1, 6);  // C. Varga, last-ditch at the near post
  const tracker = byNum(1, 8);    // P. Novak, tracking back
  const recoverer = byNum(1, 11); // I. Sorin, recovering on the far side
  const outlet = byNum(1, 9);     // B. Kato, jogging back into shape
  m.phase = 'play';
  for (let i = 0; i < 6; i++) m.step({ mx: 1, my: -0.2, sprint: true });
  const face = (p, tx, ty) => { p.facing = Math.atan2(ty - p.y, tx - p.x); };
  const place = (p, x, y, speed, phase) => { p.x = x; p.y = y; p.speedNow = speed; p.runPhase = phase; };
  place(passer, 30, 50, 2.6, 0.9); passer.kickT = 0.3; face(passer, 63, 14);
  place(winger, 63, 14, 6.6, 2.2); winger.kickT = 0.35; face(winger, 86.5, 37.5);
  place(striker, 86.5, 37.5, 3.1, 1.1); striker.kickT = 0.45; face(striker, 104.5, 31);
  place(farPost, 93, 45, 5.2, 1.7); face(farPost, 104.5, 31);
  place(support, 54, 26, 4.4, 0.4); face(support, 86.5, 37.5);
  place(holder, 38, 38, 1.6, 0.2); face(holder, 63, 14);
  place(keeper, 103.4, 31.6, 0, 0); keeper.diveT = 0.5; keeper.diveDir = -1; face(keeper, 86.5, 37.5);
  place(chaser, 76, 20, 6.2, 2.6); face(chaser, 86.5, 37.5);
  place(beaten, 90, 42.5, 3.4, 1.3); face(beaten, 104.5, 31);
  place(lastDitch, 97, 38.5, 4.8, 0.8); face(lastDitch, 100.8, 32.2);
  place(tracker, 58, 44, 4.6, 1.9); face(tracker, 86.5, 37.5);
  place(recoverer, 44, 58, 3.8, 0.6); face(recoverer, 63, 14);
  place(outlet, 70, 52, 2.4, 1.5); face(outlet, 86.5, 37.5);
  byNum(0, 1).x = 4.5; byNum(0, 1).y = 34; byNum(0, 1).facing = 0;
  passer.stamina = 68; winger.stamina = 74; striker.stamina = 71;
  chaser.stamina = 63; beaten.stamina = 58; lastDitch.stamina = 66;
  m.ball.owner = null;
  m.ball.shotBy = winger;
  m.ball.x = 100.8; m.ball.y = 32.2; m.ball.z = 2.0; m.ball.spin = 0.7;
  m.ball.lastTouch = 0;
  m.ball.trail = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const bx = (1 - t) * (1 - t) * 87.8 + 2 * (1 - t) * t * 96 + t * t * 100.8;
    const by = (1 - t) * (1 - t) * 37.2 + 2 * (1 - t) * t * 34.5 + t * t * 32.2;
    m.ball.trail.push({ x: bx, y: by, z: Math.sin(t * Math.PI * 0.62) * 2.3 });
  }
  m.passTrailPts = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const bx = (1 - t) * (1 - t) * 31.2 + 2 * (1 - t) * t * 52 + t * t * 61.8;
    const by = (1 - t) * (1 - t) * 49.4 + 2 * (1 - t) * t * 26 + t * t * 15.2;
    m.passTrailPts.push({ x: bx, y: by, z: Math.sin(t * Math.PI) * 0.5 });
  }
  m.controlled = winger;
  m.passAim = { x: striker.x, y: striker.y, player: striker };
  const ref = m.referee;
  ref.x = 56; ref.y = 47; ref.vx = 0; ref.vy = 0; ref.speedNow = 5.4; ref.runPhase = 1.8;
  ref.mode = 'follow'; ref.card = null; ref.offender = null; ref.cardRaise = 0; ref.whistleT = 0;
  face(ref, 100.8, 32.2);
  const nearAR = m.assistants[1];
  nearAR.x = 86; nearAR.y = 66.0; nearAR.speedNow = 5.8; nearAR.runPhase = 2.4;
  nearAR.flagT = 0; nearAR.flagKind = null; nearAR.facing = 0;
  const farAR = m.assistants[0];
  farAR.x = 40; farAR.y = 2.0; farAR.speedNow = 3.2; farAR.runPhase = 0.9;
  farAR.flagT = 0; farAR.flagKind = null; farAR.facing = 0;
  m.fourth.subT = 0;
  m.scorers = [
    { name: 'S. Park', teamIndex: 0, minute: 23 },
    { name: 'B. Kato', teamIndex: 1, minute: 41 },
    { name: 'J. Marlowe', teamIndex: 0, minute: 68 },
  ];
  m.events = [
    { minute: "74'", text: 'Counter! Park breaks, Marlowe shoots!' },
    { minute: "71'", text: 'Save! Brandt denies Kato.' },
    { minute: "68'", text: 'GOAL! Marlowe buries it!' },
  ];
  m.stats[0].fouls = 9; m.stats[1].fouls = 7;
  m.stats[0].yellows = 1;
  m.stats[0].possessionTicks = 5200; m.stats[1].possessionTicks = 4800;
  m.stats[0].passes = 231; m.stats[0].passesCompleted = 198;
  m.stats[1].passes = 205; m.stats[1].passesCompleted = 169;
  m.stats[0].shots = 10; m.stats[0].shotsOnTarget = 5;
  m.stats[1].shots = 8; m.stats[1].shotsOnTarget = 3;
  m.crowdMood = 'celebrate';
  m.crowdT = 0.4;
}

function stageDifficulty() {
  state.screen = 'difficulty';
  state.selectedDifficulty = 1;
  selectTeam(0);
  state.menuT = 2.0;
}

function stageGoal() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  m.half = 2;
  m.clockSec = 68.4;              // shows 79:12
  m.score = [3, 1];
  m.momentum = 0.62;
  m.lastGoalTeam = 0;
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const scorer = byNum(0, 9);
  const keeper = byNum(1, 1);
  scorer.x = 89; scorer.y = 39;
  scorer.kneeSlideT = 1.4;
  scorer.celebrateT = 2.2;
  scorer.facing = 0.35;
  scorer.speedNow = 2.2;
  keeper.x = 103; keeper.y = 36.5;
  keeper.diveT = 0.55; keeper.diveDir = 1;
  keeper.facing = Math.PI;
  const mate1 = byNum(0, 7);
  mate1.x = 82; mate1.y = 29; mate1.celebrateT = 2.0; mate1.speedNow = 5.4; mate1.runPhase = 1.6;
  mate1.facing = Math.atan2(39 - 29, 89 - 82);
  const mate2 = byNum(0, 10);
  mate2.x = 80; mate2.y = 47; mate2.celebrateT = 2.0; mate2.speedNow = 5.0; mate2.runPhase = 0.7;
  mate2.facing = Math.atan2(39 - 47, 89 - 80);
  const mate3 = byNum(0, 8);
  mate3.x = 74; mate3.y = 38; mate3.celebrateT = 1.8; mate3.speedNow = 3.4; mate3.runPhase = 2.3;
  mate3.facing = 0;
  const protester = byNum(1, 6);
  protester.x = 84; protester.y = 55; protester.protestT = 0.6; protester.speedNow = 0;
  protester.facing = Math.atan2(54 - 55, 78 - 84);
  const beatenDef = byNum(1, 5);
  beatenDef.x = 96; beatenDef.y = 28; beatenDef.speedNow = 1.2; beatenDef.facing = Math.PI;
  const chaser = byNum(1, 3);
  chaser.x = 78; chaser.y = 20; chaser.speedNow = 3.0; chaser.facing = 0;
  m.ball.owner = null;
  m.ball.shotBy = scorer;
  m.ball.x = 106.3; m.ball.y = 31.8; m.ball.z = 1.2;
  m.ball.trail = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    m.ball.trail.push({ x: 90.6 + (106.3 - 90.6) * t, y: 38.4 + (31.8 - 38.4) * t, z: Math.sin(t * Math.PI) * 1.1 });
  }
  m.scorers = [
    { name: 'S. Park', teamIndex: 0, minute: 61 },
    { name: 'B. Kato', teamIndex: 1, minute: 70 },
    { name: 'J. Marlowe', teamIndex: 0, minute: 79 },
  ];
  m.events = [
    { minute: "79'", text: 'GOAL! Marlowe slides it home!' },
    { minute: "70'", text: 'GOAL! Kato finds the corner!' },
    { minute: "67'", text: 'Save! Brandt at the near post.' },
  ];
  m.stats[0].possessionTicks = 5600; m.stats[1].possessionTicks = 4400;
  m.stats[0].passes = 246; m.stats[0].passesCompleted = 212;
  m.stats[1].passes = 221; m.stats[1].passesCompleted = 178;
  m.stats[0].shots = 11; m.stats[0].shotsOnTarget = 6;
  m.stats[1].shots = 8; m.stats[1].shotsOnTarget = 4;
  m.phase = 'goal';
  m.phaseT = 0.5;
  const ref = m.referee;
  ref.x = 78; ref.y = 54; ref.vx = 0; ref.vy = 0; ref.speedNow = 0.6; ref.runPhase = 0.8;
  ref.mode = 'point'; ref.pointT = 1.3; ref.pointDir = -1; ref.whistleT = 0.32;
  ref.card = null; ref.offender = null; ref.cardRaise = 0; ref.facing = Math.PI;
  const nearAR = m.assistants[1];
  nearAR.x = 63; nearAR.y = 66.0; nearAR.speedNow = 5.5; nearAR.runPhase = 2.0;
  nearAR.flagT = 1.5; nearAR.flagKind = 'goal'; nearAR.facing = Math.PI;
  const farAR = m.assistants[0];
  farAR.x = 48; farAR.y = 2.0; farAR.speedNow = 1.8; farAR.runPhase = 0.6;
  farAR.flagT = 0; farAR.flagKind = null; farAR.facing = 0;
  m.fourth.subT = 0;
  m.crowdMood = 'celebrate';
  m.crowdT = 0.9;
  m.spawnConfetti(94, 35);
  for (let i = 0; i < 8; i++) m.stepParticles();
}

function stageChampions() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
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
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const taker = byNum(0, 9);
  taker.x = 97.5; taker.y = 34; taker.kickT = 0.45; taker.celebrateT = 2.2;
  taker.facing = 0; taker.speedNow = 1.8; taker.runPhase = 1.2;
  const keeper = byNum(1, 1);
  keeper.x = 103.2; keeper.y = 37.6; keeper.diveT = 0.5; keeper.diveDir = 1;
  keeper.facing = Math.PI;
  const mate1 = byNum(0, 7);
  mate1.x = 97; mate1.y = 21; mate1.celebrateT = 2.4; mate1.speedNow = 5.0; mate1.facing = 0;
  const mate2 = byNum(0, 10);
  mate2.x = 95; mate2.y = 48; mate2.celebrateT = 2.4; mate2.speedNow = 4.6; mate2.facing = 0;
  const mate3 = byNum(0, 8);
  mate3.x = 97; mate3.y = 50; mate3.celebrateT = 2.2; mate3.speedNow = 3.8; mate3.facing = 0;
  const beatenDef = byNum(1, 5);
  beatenDef.x = 99; beatenDef.y = 52; beatenDef.speedNow = 0; beatenDef.facing = Math.PI;
  m.ball.owner = null;
  m.ball.shotBy = taker;
  m.ball.x = 104.6; m.ball.y = 31.6; m.ball.z = 1.4;
  m.ball.trail = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    m.ball.trail.push({ x: 97.6 + (104.6 - 97.6) * t, y: 34 + (31.6 - 34) * t, z: Math.sin(t * Math.PI) * 1.0 });
  }
  state.cameraOverride = { mode: 'penalty', x: 88, y: 34, zoom: 2.0 };
  m.momentumHistory = [
    { minute: 0, value: 0.05 }, { minute: 10, value: 0.22 }, { minute: 20, value: 0.34 },
    { minute: 30, value: 0.12 }, { minute: 40, value: -0.28 }, { minute: 45, value: -0.18 },
    { minute: 55, value: 0.08 }, { minute: 65, value: 0.3 }, { minute: 75, value: 0.44 },
    { minute: 84, value: -0.32 }, { minute: 90, value: 0.5 },
  ];
  m.crowdMood = 'celebrate';
  m.crowdT = 1.1;
  m.spawnConfetti(98, 32);
  m.spawnConfetti(88, 38);
  for (let i = 0; i < 10; i++) m.stepParticles();
  m.events = [
    { minute: "90'", text: 'NEON win the shootout 4–3!' },
    { minute: "90'", text: 'Full-time: 2–2. Penalties!' },
  ];
  const ref = m.referee;
  ref.x = 95; ref.y = 28; ref.vx = 0; ref.vy = 0; ref.speedNow = 0.4; ref.runPhase = 0.3;
  ref.mode = 'shootout'; ref.card = null; ref.offender = null; ref.cardRaise = 0;
  ref.whistleT = 0.85; ref.facing = 0;
  const nearAR = m.assistants[1];
  nearAR.x = 101.5; nearAR.y = 66.0; nearAR.speedNow = 0; nearAR.runPhase = 0.1;
  nearAR.flagT = 0; nearAR.flagKind = null; nearAR.facing = Math.PI;
  const farAR = m.assistants[0];
  farAR.x = 96; farAR.y = 2.0; farAR.speedNow = 0; farAR.runPhase = 0.2;
  farAR.flagT = 0; farAR.flagKind = null; farAR.facing = 0;
  m.fourth.subT = 0;
}

function renderShot() {
  if (shot === 'difficulty') {
    drawRooftop(ctx, state.menuT);
    drawDifficultySelect(ctx, {
      teams: [specsById[state.currentTie.a], specsById[state.currentTie.b]],
      allTeams: TEAMS,
      teamIndex: state.selectedTeamIndex,
      formationName: specsById[state.currentTie.a].formation,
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

  let redSeen = false;
  for (let s = 1; s <= 40 && !redSeen; s++) {
    const m = new Match({ rng: makeRng(s * 131), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const offender = m.players.find((p) => p.teamIndex === 1 && p.role === 'DF');
    const victim = m.players.find((p) => p.teamIndex === 0 && p.role === 'FW');
    for (let i = 0; i < 12 && !offender.sentOff; i++) m.resolveFoul(offender, victim);
    redSeen = offender.sentOff && m.players.filter((p) => p.teamIndex === 1 && !p.sentOff).length === 6;
  }
  add('red card reduces a team to six', redSeen, '');

  let cardSceneOk = false, cardDetail = 'no card drawn';
  for (let s = 1; s <= 60 && !cardSceneOk; s++) {
    const m = new Match({ rng: makeRng(s * 97), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const offender = m.players.find((p) => p.teamIndex === 1 && p.role === 'DF');
    const victim = m.players.find((p) => p.teamIndex === 0 && p.role === 'FW');
    offender.x = 60; offender.y = 34; victim.x = 61; victim.y = 34;
    m.resolveFoul(offender, victim);
    if (!m.referee.card) continue;
    let maxRaise = 0, minDist = Infinity;
    for (let i = 0; i < 200; i++) {
      m.step({});
      maxRaise = Math.max(maxRaise, m.referee.cardRaise);
      if (m.referee.cardRaise > 0.5) {
        minDist = Math.min(minDist, Math.hypot(m.referee.x - offender.x, m.referee.y - offender.y));
      }
    }
    const flagged = m.assistants.some((a) => a.flagKind === 'foul' || a.flagT > 0);
    cardSceneOk = maxRaise === 1 && minDist < 3.2;
    cardDetail = `card=${m.referee.card ?? 'shown'} raise=${maxRaise.toFixed(2)} dist=${minDist.toFixed(1)} flagged=${flagged}`;
  }
  add('referee shows the card to the offender', cardSceneOk, cardDetail);

  {
    const m = new Match({ rng: makeRng(42), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    m.autoplay = true;
    let refPath = 0, arPath = [0, 0], prevRef = { x: m.referee.x, y: m.referee.y };
    let prevAr = m.assistants.map((a) => ({ x: a.x, y: a.y }));
    let halvesOk = true, ballDistSum = 0, samples = 0;
    for (let i = 0; i < 60 * 60 * 3; i++) {
      m.step({});
      if (i % 30 === 0) {
        refPath += Math.hypot(m.referee.x - prevRef.x, m.referee.y - prevRef.y);
        prevRef = { x: m.referee.x, y: m.referee.y };
        m.assistants.forEach((a, k) => {
          arPath[k] += Math.hypot(a.x - prevAr[k].x, a.y - prevAr[k].y);
          prevAr[k] = { x: a.x, y: a.y };
        });
        if (m.assistants[0].x > 51.5 || m.assistants[1].x < 53.5) halvesOk = false;
        ballDistSum += Math.hypot(m.referee.x - m.ball.x, m.referee.y - m.ball.y);
        samples++;
      }
    }
    const meanBallDist = ballDistSum / Math.max(1, samples);
    add('officials track play: referee diagonal, assistants in their halves',
      refPath > 40 && arPath[0] > 10 && arPath[1] > 10 && halvesOk && meanBallDist < 35,
      `refPath=${refPath.toFixed(0)}m arPaths=${arPath.map((v) => v.toFixed(0)).join('/')}m meanBallDist=${meanBallDist.toFixed(1)}m`);
    const scorer = m.players.find((p) => p.teamIndex === 0 && p.role === 'FW');
    m.ball.shotBy = scorer;
    m.awardGoal(0);
    add('goal: referee points to centre, assistant confirms',
      m.referee.mode === 'point' && m.referee.whistleT > 0 && m.assistants.some((a) => a.flagKind === 'goal'),
      `mode=${m.referee.mode} whistle=${m.referee.whistleT.toFixed(2)}`);
  }

  {
    const m = new Match({ rng: makeRng(7), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    m.autoplay = true;
    const passer = m.players.find((p) => p.teamIndex === 0 && p.number === 8);
    const receiver = m.players.find((p) => p.teamIndex === 0 && p.number === 9);
    passer.x = 72; passer.y = 34;
    receiver.x = 86; receiver.y = 34;
    for (const p of m.players) {
      if (p.teamIndex === 1 && p.role === 'GK') { p.x = 101.5; p.y = 34; }
      else if (p.teamIndex === 1 && p.number === 5) { p.x = 80; p.y = 46; }
      else if (p.teamIndex === 1) { p.x = Math.min(p.x, 45); }
      else if (p !== passer && p !== receiver) { p.x = Math.min(p.x, 55); }
    }
    m.ball.owner = passer;
    m.ball.x = passer.x; m.ball.y = passer.y;
    m.phase = 'play';
    m.doPass(passer, receiver.x, receiver.y, false);
    let offsideSeen = false;
    for (let i = 0; i < 300 && !offsideSeen; i++) {
      m.step({});
      offsideSeen = m.stats[0].offsides === 1;
    }
    add('offside flagged: assistant raises, free kick restarts play',
      offsideSeen && m.assistants[1].flagKind === 'offside' && m.restartTeam === 1,
      `offsides=${m.stats[0].offsides} flag=${m.assistants[1].flagKind} restartTeam=${m.restartTeam}`);
  }

  {
    const m = new Match({ rng: makeRng(11), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const tired = m.players.find((p) => p.teamIndex === 0 && p.number === 8);
    tired.stamina = 40;
    const made = m.substitutePlayer(0);
    add('fourth official raises the substitution board',
      made && m.fourth.subT > 0 && m.fourth.boardOn > 0 && m.fourth.boardOff === 8,
      `board=${m.fourth.boardOn} on, ${m.fourth.boardOff} off`);
  }

  {
    const m = new Match({ rng: makeRng(21), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const before = m.players.filter((p) => p.teamIndex === 0).map((p) => `${p.homeX.toFixed(1)},${p.homeY.toFixed(1)}`).join('|');
    m.setFormation(0, '2-2-2');
    const after = m.players.filter((p) => p.teamIndex === 0).map((p) => `${p.homeX.toFixed(1)},${p.homeY.toFixed(1)}`).join('|');
    m.score = [0, 1]; m.half = 2; m.clockSec = 70;
    m.formationCheckT = 0;
    m.adaptAiFormations();
    add('formation switch reshapes the team; AI protects a late lead',
      before !== after && m.formations[0] === '2-2-2' && m.formations[1] === '3-2-1',
      `human=${m.formations[0]} ai=${m.formations[1]}`);
  }

  {
    const m = new Match({ rng: makeRng(31), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('legend'), humanTeam: 0, tournament: {} });
    const carrier = m.players.find((p) => p.teamIndex === 0 && p.number === 9);
    const defender = m.players.find((p) => p.teamIndex === 1 && p.number === 5);
    carrier.x = 60; carrier.y = 34;
    defender.x = 62; defender.y = 35;
    m.ball.owner = carrier;
    m.phase = 'play';
    m.applyHumanInput({ skillPressed: true });
    add('stepover beats the defender, who stumbles',
      carrier.skillT > 0 && defender.beatenT > 0,
      `skillT=${carrier.skillT.toFixed(2)} beatenT=${defender.beatenT.toFixed(2)}`);
  }

  {
    const m = new Match({ rng: makeRng(41), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const tired = m.players.find((p) => p.teamIndex === 0 && p.number === 8);
    tired.stamina = 30;
    const made = m.substitutePlayer(0, true);
    const fresh = m.players.find((p) => p.teamIndex === 0 && p.slot === tired.slot);
    add('substitute enters with fresh legs (full stamina + pace surge)',
      made && fresh !== tired && fresh.stamina === 100 && fresh.impactT > 0,
      `on=${fresh.name} stamina=${fresh.stamina} impactT=${fresh.impactT.toFixed(0)}`);
  }

  {
    const { m } = runAutoplay(42, difficultyById('pro'));
    const scorer = m.players.find((p) => p.teamIndex === 0 && p.role === 'FW');
    m.ball.shotBy = scorer;
    m.awardGoal(0);
    const goalCam = cameraForMatch(m);
    m.startShootout();
    const penCam = cameraForMatch(m);
    add('momentum history sampled; goal and penalty cameras cut in',
      m.momentumHistory.length >= 5 && goalCam?.mode === 'goal' && penCam?.mode === 'penalty',
      `samples=${m.momentumHistory.length} goalCam=${goalCam?.mode} penCam=${penCam?.mode}`);
  }

  {
    const feedTexts = [
      'Counter! Park breaks, Marlowe shoots!',
      'Save! Brandt denies Kato.',
      'GOAL! Marlowe buries it!',
      'GOAL! Marlowe slides it home!',
      'NEON win the shootout 4–3!',
    ];
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    const fits = feedTexts.every((text) => ctx.measureText(text).width <= 320 - 58);
    add('event feed lines fit whole (no mid-sentence truncation)', fits,
      `widest=${Math.max(...feedTexts.map((text) => Math.round(ctx.measureText(text).width)))}px of ${320 - 58}px`);
  }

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
    if (intent.upPressed) selectTeam(state.selectedTeamIndex - 1);
    if (intent.downPressed) selectTeam(state.selectedTeamIndex + 1);
    if (intent.confirmPressed) {
      state.difficulty = DIFFICULTIES[state.selectedDifficulty];
      startMatch(state.currentTie.a, state.currentTie.b, seed);
      playWhistle();
    }
    drawRooftop(ctx, state.menuT);
    drawDifficultySelect(ctx, {
      teams: [specsById[state.currentTie.a], specsById[state.currentTie.b]],
      allTeams: TEAMS,
      teamIndex: state.selectedTeamIndex,
      formationName: specsById[state.currentTie.a].formation,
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
    if (intent.formationPressed) m.cycleFormation(m.humanTeam);
    if (intent.subPressed) m.substitutePlayer(m.humanTeam, true);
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
    if (intent.formationPressed) m.cycleFormation(m.humanTeam);
    if (intent.subPressed) m.substitutePlayer(m.humanTeam, true);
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
