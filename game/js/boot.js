// Boot: wires input, simulation and rendering; runs the tournament flow
// (difficulty select → match → full-time → next tie), stages the four
// deterministic screenshots, and hosts the headless autotest used by playtests.
import { makeRng } from './rng.js';
import { TEAMS, teamById } from './teams.js';
import { DIFFICULTIES, difficultyById } from './difficulty.js';
import { Match, makeBracket, advanceBracket } from './match.js';
import { PITCH, TICK } from './engine.js';
import { makeInput } from './input.js';
import { buildCrowd, drawRooftop, drawPitch, drawCrowd, drawCrowdBanner, drawPlayerFigure, drawRefereeFigure, drawAssistantFigure, drawFourthFigure, drawBall, drawPassArrow, drawShotPowerMeter, drawConfetti, drawMomentumBar, drawEventFeed, drawPhaseBanner, drawBroadcastBug, VIEW } from './render.js';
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
  drawPitch(ctx, m.tickCount * TICK);
  // the aim arrow shows while the controlled player holds the ball, and stays
  // up for the delivery he has just struck (a cross still in flight)
  if (m.passAim && m.controlled && (m.ball.owner === m.controlled || m.ball.shotBy === m.controlled) && (m.phase === 'play' || m.phase === 'restart')) {
    drawPassArrow(ctx, m.controlled, m.passAim);
  }
  // Players and officials share one depth-sorted pass so figures overlap
  // naturally: far assistant behind play, near assistant in front of it.
  const figures = [];
  for (const p of m.players) {
    if (p.sentOff) continue;
    figures.push({ y: p.y, draw: () => drawPlayerFigure(ctx, p, m.teams[p.teamIndex], {
      controlled: p === m.controlled && !m.autoplay,
      hasBall: m.ball.owner === p,
    }) });
  }
  figures.push({ y: m.referee.y, draw: () => drawRefereeFigure(ctx, m.referee) });
  for (const a of m.assistants) figures.push({ y: a.y, draw: () => drawAssistantFigure(ctx, a) });
  figures.push({ y: m.fourth.y, draw: () => drawFourthFigure(ctx, m.fourth) });
  figures.sort((a, b) => a.y - b.y);
  for (const f of figures) f.draw();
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
  if (m.referee.whistleT > 0 && (state.lastWhistle ?? 0) <= 0) playWhistle();
  state.lastWhistle = m.referee.whistleT;
  if (m.events.length !== state.lastEventCount && m.phase === 'play') playKick(0.4);
  state.lastPhase = m.phase;
  state.lastEventCount = m.events.length;
}

// ---- deterministic screenshot staging ---------------------------------------
function stageCover() {
  startMatch('NEON', 'FLOD', seed);
  const m = state.match;
  m.half = 2;
  m.clockSec = 58;                // shows 74:00
  m.score = [2, 1];
  m.momentum = 0.22;
  const byNum = (team, n) => m.players.find((p) => p.teamIndex === team && p.number === n);
  const taker = byNum(1, 8);      // Novak, has just whipped the cross in
  const farPost = byNum(1, 9);    // Kato, attacking the far post
  const nearPost = byNum(1, 11);  // Sorin, near-post run
  const edge = byNum(1, 6);       // Varga, lurking at the edge of the box
  const offender = byNum(0, 4);   // Kade, just shown the yellow card
  const wall1 = byNum(0, 2);      // Ito, jumping in the wall
  const wall2 = byNum(0, 8);      // L. Brandt, jumping in the wall
  const marker = byNum(0, 10);    // Osei, tracking Kato at the far post
  const keeper = byNum(0, 1);     // Voss, coming to claim the cross
  // settle run phases with a few live ticks, then hard-stage every position
  m.phase = 'play';
  for (let i = 0; i < 6; i++) m.step({ mx: -1, my: 0.3, sprint: true });
  const face = (p, tx, ty) => { p.facing = Math.atan2(ty - p.y, tx - p.x); };
  // the cross is already in flight: taker in follow-through, wall in the air,
  // keeper diving out to meet it, runners converging on both posts
  taker.x = 31.6; taker.y = 55.2; taker.speedNow = 3.4; taker.runPhase = 0.9;
  face(taker, 5.8, 26);
  farPost.x = 5.8; farPost.y = 26; farPost.speedNow = 3.0; farPost.runPhase = 1.2;
  face(farPost, 13.5, 38.5);
  nearPost.x = 11; nearPost.y = 45; nearPost.speedNow = 3.2; nearPost.runPhase = 2.1;
  face(nearPost, 13.5, 38.5);
  edge.x = 25; edge.y = 33; edge.speedNow = 2.2; edge.runPhase = 0.5;
  face(edge, 13.5, 38.5);
  wall1.x = 21.0; wall1.y = 51; wall1.speedNow = 0; wall1.runPhase = 0; wall1.jumpT = 0.5;
  face(wall1, 13.5, 38.5);
  wall2.x = 23.2; wall2.y = 44.8; wall2.speedNow = 0; wall2.runPhase = 0; wall2.jumpT = 0.46;
  face(wall2, 13.5, 38.5);
  marker.x = 9.5; marker.y = 31.5; marker.speedNow = 2.4; marker.runPhase = 0.7;
  face(marker, 13.5, 38.5);
  // keeper up early to claim it: arms high, off the ground, under the ball
  keeper.x = 5.5; keeper.y = 34; keeper.diveT = 0; keeper.celebrateT = 1.5; keeper.jumpT = 0.6;
  face(keeper, 13.5, 38.5);
  offender.x = 26.5; offender.y = 39.5; offender.speedNow = 0;
  face(offender, 33.5, 42.5);
  const cover = byNum(0, 7);      // Park, covering the edge of the box
  cover.x = 17; cover.y = 22; cover.speedNow = 1.8; cover.runPhase = 1.9;
  face(cover, 13.5, 38.5);
  const anchor = byNum(0, 9);     // Marlowe, holding the centre
  anchor.x = 47; anchor.y = 37; anchor.speedNow = 1.2; anchor.runPhase = 0.3;
  face(anchor, 13.5, 38.5);
  const holder = byNum(1, 5);     // Adeyemi, holding midfield
  holder.x = 54; holder.y = 28; holder.speedNow = 1.0; holder.runPhase = 1.6;
  face(holder, 13.5, 38.5);
  const wide = byNum(1, 3);       // Lind, wide on the far side
  wide.x = 60; wide.y = 15; wide.speedNow = 1.4; wide.runPhase = 0.8;
  face(wide, 13.5, 38.5);
  byNum(1, 1).x = 101.5; byNum(1, 1).y = 34; byNum(1, 1).facing = Math.PI;
  taker.stamina = 71; farPost.stamina = 74; wall1.stamina = 52; wall2.stamina = 47;
  offender.stamina = 58; marker.stamina = 66; cover.stamina = 78; anchor.stamina = 69;
  // ball mid-flight, curling over the wall toward the far post; the trail
  // traces the bezier it has flown from the taker's boot
  m.ball.owner = null;
  m.ball.shotBy = taker;
  m.ball.x = 13.5; m.ball.y = 38.5; m.ball.z = 1.66; m.ball.spin = 0.7;
  m.ball.lastTouch = 1;
  m.ball.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const bx = (1 - t) * (1 - t) * 30.2 + 2 * (1 - t) * t * 20 + t * t * 13.5;
    const by = (1 - t) * (1 - t) * 53.4 + 2 * (1 - t) * t * 41 + t * t * 38.5;
    m.ball.trail.push({ x: bx, y: by, z: Math.sin(t * Math.PI * 0.7) * 2.05 });
  }
  m.controlled = taker;
  m.passAim = { x: farPost.x, y: farPost.y, player: farPost };
  // the card is still in the air as the cross comes in: referee facing the
  // offender with the yellow held high, near assistant flagging the foul,
  // far assistant sprinting the offside line on the far touchline
  const ref = m.referee;
  ref.x = 33.5; ref.y = 42.5; ref.vx = 0; ref.vy = 0; ref.speedNow = 0.5; ref.runPhase = 0.4;
  ref.mode = 'card'; ref.card = 'yellow'; ref.cardT = 0.9; ref.cardRaise = 1;
  ref.offender = offender; ref.whistleT = 0;
  face(ref, offender.x, offender.y);
  const nearAR = m.assistants[1];
  nearAR.x = 30; nearAR.y = 66.0; nearAR.speedNow = 0; nearAR.runPhase = 0.2;
  nearAR.flagT = 1.7; nearAR.flagKind = 'foul'; nearAR.facing = Math.PI;
  const farAR = m.assistants[0];
  farAR.x = 13; farAR.y = 2.0; farAR.speedNow = 3.4; farAR.runPhase = 1.4;
  farAR.flagT = 0; farAR.flagKind = null; farAR.facing = 0;
  m.fourth.subT = 0;
  m.phase = 'restart';
  m.restartKind = 'freekick';
  m.restartTeam = 1;
  m.restartX = 30; m.restartY = 54;
  m.restartHold = 2.7;
  m.phaseT = 0.9;
  m.scorers = [
    { name: 'S. Park', teamIndex: 0, minute: 23 },
    { name: 'B. Kato', teamIndex: 1, minute: 41 },
    { name: 'J. Marlowe', teamIndex: 0, minute: 68 },
  ];
  m.events = [
    { minute: "74'", text: 'Yellow card for M. Kade after that late challenge.' },
    { minute: "71'", text: 'Save by E. Brandt! Strong wrists at the near post.' },
    { minute: "68'", text: 'GOAL! J. Marlowe buries it for NEON!' },
  ];
  m.stats[0].yellows = 1;
  m.stats[0].fouls = 9; m.stats[1].fouls = 7;
  // depth proof for the broadcast bug's stats strip: a real second-half ledger
  m.stats[0].possessionTicks = 5200; m.stats[1].possessionTicks = 4800;
  m.stats[0].passes = 231; m.stats[0].passesCompleted = 198;
  m.stats[1].passes = 205; m.stats[1].passesCompleted = 169;
  m.stats[0].shots = 10; m.stats[0].shotsOnTarget = 5;
  m.stats[1].shots = 8; m.stats[1].shotsOnTarget = 3;
  m.crowdMood = 'tense';
  m.crowdT = 2.3;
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
  // goal confirmed: referee points back to the centre circle, whistle still
  // at his lips; the near assistant sprints toward halfway in confirmation
  const ref = m.referee;
  ref.x = 86; ref.y = 46.5; ref.vx = 0; ref.vy = 0; ref.speedNow = 0.6; ref.runPhase = 0.8;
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
  // officials in the pitch margins the champions panel leaves visible:
  // referee by the right goal after the final whistle, assistants on their lines
  const ref = m.referee;
  ref.x = 102.5; ref.y = 52; ref.vx = 0; ref.vy = 0; ref.speedNow = 0; ref.runPhase = 0.3;
  ref.mode = 'follow'; ref.card = null; ref.offender = null; ref.cardRaise = 0;
  ref.whistleT = 0.85; ref.facing = Math.PI;
  const nearAR = m.assistants[1];
  nearAR.x = 101.5; nearAR.y = 66.0; nearAR.speedNow = 0; nearAR.runPhase = 0.1;
  nearAR.flagT = 0; nearAR.flagKind = null; nearAR.facing = Math.PI;
  const farAR = m.assistants[0];
  farAR.x = 4.5; farAR.y = 8; farAR.speedNow = 0; farAR.runPhase = 0.2;
  farAR.flagT = 0; farAR.flagKind = null; farAR.facing = 0;
  m.fourth.subT = 0;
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

  // Referee card scene: a carded foul must put the referee in front of the
  // offender with the card held high, and an assistant flags the foul.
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

  // Referee tracks play on the diagonal and points to the centre after a goal;
  // assistants stay in their halves and cover ground.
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

  // Offside: a forward pass to a man beyond the second-last defender is
  // flagged by the near assistant and restarted as a free kick.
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

  // Fourth official: a substitution raises the board with both numbers.
  {
    const m = new Match({ rng: makeRng(11), teams: [specsById.NEON, specsById.FLOD], difficulty: difficultyById('pro'), humanTeam: 0, tournament: {} });
    const tired = m.players.find((p) => p.teamIndex === 0 && p.number === 8);
    tired.stamina = 40;
    const made = m.substitutePlayer(0);
    add('fourth official raises the substitution board',
      made && m.fourth.subT > 0 && m.fourth.boardOn > 0 && m.fourth.boardOff === 8,
      `board=${m.fourth.boardOn} on, ${m.fourth.boardOff} off`);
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
