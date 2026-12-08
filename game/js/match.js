// Match state machine: kickoff, halves, goals, fouls and cards, restarts, full-time,
// penalty shootouts and the eight-team Neon League bracket. Owns every rule the
// screenshots must prove; the renderer only draws what this file decides.
import { PITCH, TICK, HALF_SECONDS, makeBall, makePlayerRuntime, makeReferee, makeAssistant, makeFourthOfficial, kickBall, stepBallPhysics, steerPlayer, separatePlayers, applyStaminaDrain, applyStaminaRecovery, ballSpeed } from './engine.js';
import { FORMATIONS, teamRatings } from './teams.js';
import { TEAMMATE_AI } from './difficulty.js';
import { attackDirection, goalXFor, ownGoalXFor, teamPlayers, nearestTo, decideCarrierAction, pressingAssignments, runIntoSpace, goalkeeperPlan, keeperSaveChance } from './ai.js';
import { commentOnGoal, commentOnSave, commentOnFoul, commentOnMiss, commentOnKickoff, commentOnHalfTime, commentOnFullTime, commentOnPenalty, minuteLabel } from './commentary.js';
import { applyFormation, nextFormation, chooseAiFormation, doStepover, SUB_IMPACT_SECONDS, SUB_IMPACT_PACE, BEATEN_PACE } from './tactics.js';
import { clamp, dist } from './rng.js';

export const PHASES = ['kickoff', 'play', 'goal', 'restart', 'halftime', 'fulltime', 'shootout', 'shootout-end'];

export class Match {
  constructor({ rng, teams, difficulty, humanTeam = 0, tournament = null }) {
    this.rng = rng;
    this.teams = teams;                 // [specA, specB]
    this.difficulty = difficulty;       // opposition AI personality
    this.humanTeam = humanTeam;
    this.tournament = tournament;
    this.players = [];
    teams.forEach((spec, teamIndex) => {
      spec.players.slice(0, 7).forEach((p, slot) => this.players.push(makePlayerRuntime(teamIndex, slot, p)));
    });
    this.ball = makeBall();
    this.referee = makeReferee();
    this.assistants = [makeAssistant(0), makeAssistant(1)];
    this.fourth = makeFourthOfficial();
    this.restartHold = 1.1;     // restart pause; longer while a card is shown
    this.score = [0, 0];
    this.half = 1;
    this.clockSec = 0;
    this.phase = 'kickoff';
    this.phaseT = 0;
    this.tickCount = 0;
    this.events = [];
    this.scorers = [];
    this.stats = [freshStats(), freshStats()];
    this.momentum = 0;                  // -1 (team B on top) .. 1 (team A on top)
    this.momentumHistory = [];          // sampled every ~5 display minutes for the stats graph
    this.momentumSampleT = 0;
    this.formations = [teams[0].formation, teams[1].formation];
    this.formationCheckT = 0;
    this.controlled = null;
    this.shotCharge = 0;
    this.passAim = null;
    this.lastGoalTeam = -1;
    this.restartKind = null;
    this.crowdMood = 'wave';            // calm | celebrate | tense | wave
    this.crowdT = 0;
    this.particles = [];
    this.shootout = null;
    this.autoplay = false;              // playtest: AI drives the human team too
    this.subsUsed = [0, 0];
    this.placeTeamsForKickoff(0);
    this.pickControlled();
    this.pushEvent(commentOnKickoff(this));
  }

  displayMinutes() {
    return (this.half - 1) * 45 + (this.clockSec / HALF_SECONDS) * 45;
  }

  clockLabel() {
    const total = this.displayMinutes();
    const mm = String(Math.floor(total)).padStart(2, '0');
    const ss = String(Math.floor((total % 1) * 60)).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  halfLabel() {
    return this.half === 1 ? '1ST HALF' : '2ND HALF';
  }

  pushEvent(text) {
    this.events.unshift({ minute: minuteLabel(this), text });
    if (this.events.length > 6) this.events.pop();
  }

  placeTeamsForKickoff(kickoffTeam) {
    for (const p of this.players) {
      if (p.sentOff) continue;
      const spec = this.teams[p.teamIndex];
      const slot = FORMATIONS[this.formations[p.teamIndex]][p.slot];
      const dir = attackDirection(p.teamIndex);
      const ownX = ownGoalXFor(p.teamIndex);
      p.homeX = ownX + dir * slot[0] * PITCH.length;
      p.homeY = slot[1] * PITCH.width;
      p.x = p.homeX; p.y = p.homeY;
      p.vx = 0; p.vy = 0;
      p.facing = dir === 1 ? 0 : Math.PI;
    }
    const taker = teamPlayers(this, kickoffTeam).find((p) => p.role === 'FW') ?? teamPlayers(this, kickoffTeam)[1];
    taker.x = PITCH.length / 2 - attackDirection(kickoffTeam) * 0.7;
    taker.y = PITCH.width / 2;
    const ref = this.referee;
    ref.x = PITCH.length / 2 - 4; ref.y = PITCH.width / 2 - 9.5;
    ref.vx = 0; ref.vy = 0; ref.facing = 0;
    ref.mode = 'follow'; ref.card = null; ref.offender = null; ref.cardRaise = 0;
    ref.whistleT = 0.6; ref.pointT = 0;
    this.ball = makeBall();
    this.ball.owner = taker;
    this.ball.lastTouch = kickoffTeam;
    this.phase = 'kickoff';
    this.phaseT = 0;
    this.crowdMood = 'wave';
    this.crowdT = 0;
  }

  setFormation(teamIndex, formationName) {
    if (this.formations[teamIndex] === formationName) return false;
    applyFormation(this, teamIndex, formationName);
    this.pushEvent(`${this.teams[teamIndex].short} switch to ${formationName}.`);
    return true;
  }

  cycleFormation(teamIndex) {
    return this.setFormation(teamIndex, nextFormation(this.formations[teamIndex]));
  }

  adaptAiFormations() {
    this.formationCheckT -= TICK;
    if (this.formationCheckT > 0) return;
    this.formationCheckT = 8;
    for (const teamIndex of [0, 1]) {
      if (teamIndex === this.humanTeam && !this.autoplay) continue;
      this.setFormation(teamIndex, chooseAiFormation(this, teamIndex));
    }
  }

  sampleMomentum() {
    this.momentumSampleT += TICK;
    if (this.momentumSampleT < 7.5) return;
    this.momentumSampleT = 0;
    this.momentumHistory.push({ minute: Math.round(this.displayMinutes()), value: this.momentum });
    if (this.momentumHistory.length > 40) this.momentumHistory.shift();
  }

  pickControlled() {
    const mine = teamPlayers(this, this.humanTeam).filter((p) => p.role !== 'GK');
    if (this.ball.owner && this.ball.owner.teamIndex === this.humanTeam) {
      this.controlled = this.ball.owner;
      return;
    }
    this.controlled = nearestTo(this, this.humanTeam, this.ball.x, this.ball.y, 'GK') ?? mine[0];
  }

  doPass(player, aimX, aimY, through = false) {
    const angle = Math.atan2(aimY - player.y, aimX - player.x);
    const d = dist(player.x, player.y, aimX, aimY);
    const power = clamp(6 + d * 0.55 + (through ? 3 : 0), 7, 26);
    player.facing = angle;
    const dir = attackDirection(player.teamIndex);
    const oppXs = teamPlayers(this, 1 - player.teamIndex).map((p) => p.x * dir).sort((a, b) => b - a);
    this.ball.offsideLine = (oppXs[1] ?? oppXs[0] ?? 0) * dir;
    this.ball.passBallX = player.x;
    this.ball.passXs = new Map(teamPlayers(this, player.teamIndex).map((p) => [p, p.x]));
    kickBall(this.ball, player, angle, power, through ? 1.2 : 0);
    this.ball.intendedReceiver = null;
    this.stats[player.teamIndex].passes++;
    this.ball.passFrom = player;
  }

  isOffside(receiver) {
    const ball = this.ball;
    if (!ball.passFrom || ball.passFrom.teamIndex !== receiver.teamIndex || ball.passFrom === receiver) return false;
    if (!ball.passXs || !ball.passXs.has(receiver)) return false;
    const dir = attackDirection(receiver.teamIndex);
    const rx = ball.passXs.get(receiver) * dir;
    const line = (ball.offsideLine ?? 0) * dir;
    const ballX = (ball.passBallX ?? 0) * dir;
    const halfway = (PITCH.length / 2) * dir;
    return rx > line + 1.2 && rx > ballX && rx > halfway;
  }

  resolveOffside(receiver) {
    this.stats[receiver.teamIndex].offsides++;
    this.pushEvent(`Offside! ${receiver.name} caught beyond the line.`);
    const ref = this.referee;
    ref.whistleT = 0.6;
    ref.mode = 'point';
    ref.pointT = 1.2;
    ref.pointDir = attackDirection(1 - receiver.teamIndex);
    this.raiseFlag(receiver.x, 'offside', 2.6);
    this.ball.owner = null;
    this.ball.passFrom = null;
    this.ball.passXs = null;
    this.phase = 'restart';
    this.restartKind = 'freekick';
    this.phaseT = 0;
    this.restartHold = 1.6;
    this.restartTeam = 1 - receiver.teamIndex;
    this.restartX = clamp(receiver.x, 4, PITCH.length - 4);
    this.restartY = clamp(receiver.y, 4, PITCH.width - 4);
    this.placeForRestart();
  }

  doShoot(player, power01, aimOffsetY) {
    const goalX = goalXFor(player.teamIndex);
    const midY = PITCH.width / 2;
    const targetY = midY + aimOffsetY;
    const angle = Math.atan2(targetY - player.y, goalX - player.x);
    const power = 16 + power01 * 18;
    const lift = power01 > 0.55 ? (power01 - 0.55) * 14 : 0;
    player.facing = angle;
    player.kickT = 0.45;
    kickBall(this.ball, player, angle, power, lift);
    this.ball.passXs = null;
    this.ball.passFrom = null;
    this.ball.shotBy = player;
    this.ball.shotPower = power;
    this.ball.shotPlacement = aimOffsetY;
    this.stats[player.teamIndex].shots++;
  }

  doTackle(player) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.teamIndex === player.teamIndex) return;
    const d = dist(player.x, player.y, carrier.x, carrier.y);
    if (d > 2.4) return;
    const diff = player.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
    const behind = Math.cos(carrier.facing - Math.atan2(player.y - carrier.y, player.x - carrier.x)) < -0.2;
    const foulChance = behind ? 0.42 : 0.16;
    if (this.rng.chance(foulChance * (0.6 + diff.tackleAggression))) {
      this.resolveFoul(player, carrier);
      return;
    }
    this.ball.owner = player;
    this.ball.passXs = null;
    this.ball.passFrom = null;
    this.ball.lastTouch = player.teamIndex;
    carrier.stamina = clamp(carrier.stamina - 2, 0, 100);
    this.stats[player.teamIndex].tackles++;
    if (player.teamIndex === this.humanTeam) this.pickControlled();
  }

  resolveFoul(offender, victim) {
    this.stats[offender.teamIndex].fouls++;
    let card = null;
    const roll = this.rng.next();
    if (roll < 0.07) card = 'red';
    else if (roll < 0.38) card = 'yellow';
    if (card === 'yellow') {
      offender.yellowCards++;
      this.stats[offender.teamIndex].yellows++;
      if (offender.yellowCards >= 2) card = 'red';
    }
    if (card === 'red') {
      offender.sentOff = true;
      this.stats[offender.teamIndex].reds++;
      this.pushEvent(commentOnFoul(this, offender, 'red'));
    } else {
      this.pushEvent(commentOnFoul(this, offender, card));
    }
    const ref = this.referee;
    ref.whistleT = 0.6;
    this.raiseFlag(victim.x, 'foul', 2.4);
    if (card) {
      ref.mode = 'card';
      ref.card = card;
      ref.cardT = 0;
      ref.cardRaise = 0;
      ref.offender = offender;
      this.restartHold = 2.7;
    } else {
      ref.mode = 'point';
      ref.pointT = 1.1;
      ref.pointDir = attackDirection(victim.teamIndex);
      this.restartHold = 1.1;
    }
    this.ball.owner = null;
    this.ball.x = victim.x; this.ball.y = victim.y;
    this.ball.vx = 0; this.ball.vy = 0;
    this.phase = 'restart';
    this.restartKind = 'freekick';
    this.phaseT = 0;
    this.restartTeam = victim.teamIndex;
    this.restartX = victim.x; this.restartY = victim.y;
    this.placeForRestart();
  }

  awardGoal(teamIndex) {
    const scorer = this.ball.shotBy && this.ball.shotBy.teamIndex === teamIndex
      ? this.ball.shotBy
      : nearestTo(this, teamIndex, this.ball.x, this.ball.y);
    this.score[teamIndex]++;
    scorer.goals++;
    this.scorers.push({ name: scorer.name, teamIndex, minute: Math.floor(this.displayMinutes()) + 1 });
    this.stats[teamIndex].shotsOnTarget++;
    this.lastGoalTeam = teamIndex;
    this.momentum = clamp(this.momentum + (teamIndex === 0 ? 0.55 : -0.55), -1, 1);
    this.pushEvent(commentOnGoal(this, scorer));
    const ref = this.referee;
    ref.mode = 'point';
    ref.pointT = 1.9;
    ref.pointDir = ref.x < PITCH.length / 2 ? 1 : -1;
    ref.whistleT = 0.5;
    ref.card = null; ref.offender = null; ref.cardRaise = 0;
    this.raiseFlag(this.ball.x, 'goal', 2.2);
    scorer.celebrateT = 2.4;
    scorer.kneeSlideT = 1.8;
    this.crowdMood = 'celebrate';
    this.crowdT = 0;
    this.spawnConfetti(scorer.x, scorer.y);
    this.phase = 'goal';
    this.phaseT = 0;
    this.ball.owner = null;
  }

  spawnConfetti(x, y) {
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: x + this.rng.range(-6, 6), y: y + this.rng.range(-4, 4),
        vx: this.rng.range(-3, 3), vy: this.rng.range(-2, 2),
        z: this.rng.range(2, 7), vz: this.rng.range(-1, 1.5),
        hue: this.rng.pick(['#ff2e88', '#ffd60a', '#22c1f3', '#2ee6a8', '#ffffff']),
        life: this.rng.range(1.4, 2.6),
      });
    }
  }

  placeForRestart() {
    const taker = nearestTo(this, this.restartTeam, this.restartX, this.restartY, 'GK');
    if (this.restartKind === 'goalkick') {
      const keeper = teamPlayers(this, this.restartTeam).find((p) => p.role === 'GK');
      keeper.x = ownGoalXFor(this.restartTeam) + attackDirection(this.restartTeam) * 5;
      keeper.y = PITCH.width / 2;
      this.ball.x = keeper.x; this.ball.y = keeper.y;
      this.ball.owner = keeper;
      return;
    }
    this.ball.x = this.restartX; this.ball.y = this.restartY;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0;
    if (taker) { taker.x = this.restartX - attackDirection(this.restartTeam) * 0.8; taker.y = this.restartY; this.ball.owner = taker; }
  }

  substitutePlayer(teamIndex, force = false) {
    if (this.subsUsed[teamIndex] >= 3) return false;
    const spec = this.teams[teamIndex];
    const onPitch = this.players.filter((p) => p.teamIndex === teamIndex);
    const tired = [...onPitch].filter((p) => p.role !== 'GK' && !p.sentOff).sort((a, b) => a.stamina - b.stamina)[0];
    if (!tired || (!force && tired.stamina > 55)) return false;
    const benchSpec = spec.players[7 + this.subsUsed[teamIndex]];
    if (!benchSpec) return false;
    const fresh = makePlayerRuntime(teamIndex, tired.slot, benchSpec);
    fresh.x = tired.x; fresh.y = tired.y; fresh.homeX = tired.homeX; fresh.homeY = tired.homeY;
    fresh.facing = tired.facing;
    fresh.impactT = SUB_IMPACT_SECONDS;   // fresh legs: pace surge on entry
    if (this.ball.owner === tired) this.ball.owner = fresh;
    if (this.controlled === tired) this.controlled = fresh;
    this.players[this.players.indexOf(tired)] = fresh;
    this.subsUsed[teamIndex]++;
    this.stats[teamIndex].subs++;
    this.pushEvent(`Sub: ${fresh.name} on — fresh legs!`);
    this.fourth.subT = 3.2;
    this.fourth.boardOn = fresh.number;
    this.fourth.boardOff = tired.number;
    return true;
  }

  step(input = {}) {
    this.tickCount++;
    this.phaseT += TICK;
    this.crowdT += TICK;
    this.stepParticles();
    this.stepOfficials();
    if (this.phase === 'kickoff') {
      if (this.phaseT > 0.9) { this.phase = 'play'; this.crowdMood = 'calm'; }
      this.idleShape();
      return;
    }
    if (this.phase === 'goal') {
      this.celebrationStep();
      if (this.phaseT > 2.6) {
        if (this.clockSec >= HALF_SECONDS) this.endHalf();
        else this.placeTeamsForKickoff(1 - this.lastGoalTeam);
      }
      return;
    }
    if (this.phase === 'restart') {
      this.idleShape();
      if (this.phaseT > this.restartHold) { this.phase = 'play'; this.restartHold = 1.1; }
      return;
    }
    if (this.phase === 'halftime') {
      if (this.phaseT > 2.2) {
        this.half = 2; this.clockSec = 0;
        this.placeTeamsForKickoff(1);
        this.pushEvent('Second half under way.');
      }
      return;
    }
    if (this.phase === 'shootout') { this.stepShootout(); return; }
    if (this.phase !== 'play') return;

    this.clockSec += TICK;
    if (this.clockSec >= HALF_SECONDS) { this.endHalf(); return; }

    this.applyHumanInput(input);
    this.adaptAiFormations();
    this.sampleMomentum();
    this.thinkAI();
    this.movePlayers();
    const boundary = stepBallPhysics(this.ball, TICK);
    this.resolveBallEvents(boundary);
    separatePlayers(this.players);
    this.updatePossessionStats();
    this.momentum *= 0.999;
  }

  endHalf() {
    if (this.half === 1) {
      this.pushEvent(commentOnHalfTime(this));
      this.referee.whistleT = 0.9;
      this.phase = 'halftime';
      this.phaseT = 0;
      for (const p of this.players) p.stamina = clamp(p.stamina + 18, 0, 100);
      this.substitutePlayer(0);
      this.substitutePlayer(1);
    } else {
      this.pushEvent(commentOnFullTime(this));
      this.referee.whistleT = 1.4;   // three blasts: full-time
      this.referee.mode = 'follow';
      this.crowdMood = 'wave';
      this.crowdT = 0;
      if (this.score[0] === this.score[1] && this.tournament) this.startShootout();
      else this.phase = 'fulltime';
      this.phaseT = 0;
    }
  }

  idleShape() {
    for (const p of this.players) {
      if (p.sentOff) continue;
      steerPlayer(p, p.homeX, p.homeY, 0.5, TICK);
    }
    if (this.ball.owner) stepBallPhysics(this.ball, TICK);
  }

  stepOfficials() {
    const ref = this.referee;
    if (ref.whistleT > 0) ref.whistleT -= TICK;
    if (ref.pointT > 0) ref.pointT -= TICK;
    let tx, ty, pace = 1.08;
    if (ref.mode === 'card' && ref.offender) {
      const o = ref.offender;
      o.protestT = 0.5;   // arms wide at the referee while the card is shown
      const dx = this.ball.x - o.x, dy = this.ball.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      tx = o.x + (dx / d) * 1.7; ty = o.y + (dy / d) * 1.7;
      pace = 1.18;
      if (dist(ref.x, ref.y, tx, ty) < 0.5 || ref.cardT > 0.55) {
        ref.cardRaise = clamp(ref.cardRaise + TICK / 0.35, 0, 1);
      }
      ref.cardT += TICK;
      if (ref.cardT > 2.3) { ref.card = null; ref.offender = null; ref.cardRaise = 0; ref.mode = 'follow'; }
    } else if (ref.mode === 'point') {
      tx = ref.x; ty = ref.y;
      if (ref.pointT <= 0) ref.mode = 'follow';
    } else if (ref.mode === 'shootout') {
      tx = ref.spotX; ty = ref.spotY;
    } else if (this.phase === 'kickoff') {
      tx = PITCH.length / 2 - 4; ty = PITCH.width / 2 - 9.5;
    } else if (this.phase === 'halftime' || this.phase === 'fulltime' || this.phase === 'shootout-end') {
      tx = PITCH.length / 2; ty = PITCH.width / 2 - 6;
    } else {
      const bx = this.ball.x, by = this.ball.y;
      tx = clamp(14 + (bx / PITCH.length) * 77 + (bx - PITCH.length / 2) * 0.06, 7, 98);
      ty = clamp(57 - (bx / PITCH.length) * 46 + (by - PITCH.width / 2) * 0.38, 6, 62);
    }
    steerPlayer(ref, tx, ty, pace, TICK);
    if (ref.mode === 'card' && ref.offender) {
      ref.facing = Math.atan2(ref.offender.y - ref.y, ref.offender.x - ref.x);
    } else if (ref.mode === 'point') {
      ref.facing = ref.pointDir > 0 ? 0 : Math.PI;
    }
    for (const p of this.players) {
      if (p.sentOff) continue;
      const d = dist(ref.x, ref.y, p.x, p.y);
      if (d > 0.001 && d < 0.9) {
        ref.x += ((ref.x - p.x) / d) * (0.9 - d);
        ref.y += ((ref.y - p.y) / d) * (0.9 - d);
      }
    }
    ref.x = clamp(ref.x, 1, PITCH.length - 1);
    ref.y = clamp(ref.y, 1, PITCH.width - 1);

    for (const a of this.assistants) {
      if (a.flagT > 0) a.flagT -= TICK;
      const lo = a.side === 0 ? 4 : 54;
      const hi = a.side === 0 ? 51 : 101;
      let ax = clamp(this.ball.x, lo, hi);
      let aPace = 1.02;
      if (a.flagKind === 'goal' && a.flagT > 0) {
        ax = a.side === 0 ? 51 : 54;   // sprint to halfway: goal confirmed
        aPace = 1.25;
      }
      steerPlayer(a, ax, a.y, aPace, TICK);
      a.x = clamp(a.x, lo, hi);
      a.y = a.side === 0 ? 2.0 : PITCH.width - 2.0;
      if (a.flagT <= 0) a.flagKind = null;
    }
    if (this.fourth.subT > 0) this.fourth.subT -= TICK;
  }

  raiseFlag(nearX, kind, seconds) {
    const a = nearX < PITCH.length / 2 ? this.assistants[0] : this.assistants[1];
    a.flagT = seconds;
    a.flagKind = kind;
    return a;
  }

  celebrationStep() {
    for (const p of this.players) {
      if (p.sentOff) continue;
      if (p.kneeSlideT > 0) {
        p.kneeSlideT -= TICK;
        p.celebrateT = Math.max(p.celebrateT - TICK, 0.4);
        const dir = attackDirection(p.teamIndex);
        const cornerY = p.y < PITCH.width / 2 ? 6 : PITCH.width - 6;
        steerPlayer(p, p.x + dir * 3.2, cornerY, 0.55, TICK);
      } else if (p.celebrateT > 0) {
        p.celebrateT -= TICK;
        steerPlayer(p, p.x + Math.cos(p.facing) * 2, p.y, 0.4, TICK);
      } else {
        steerPlayer(p, p.homeX, p.homeY, 0.45, TICK);
      }
    }
  }

  stepParticles() {
    for (const pt of this.particles) {
      pt.life -= TICK;
      pt.x += pt.vx * TICK; pt.y += pt.vy * TICK;
      pt.vz -= 6 * TICK; pt.z = Math.max(0, pt.z + pt.vz * TICK);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  applyHumanInput(input) {
    if (this.autoplay) { this.passAim = null; return; }
    const me = this.controlled;
    if (!me || me.sentOff) { this.pickControlled(); return; }
    const hasBall = this.ball.owner === me;
    if (input.switchPressed) {
      const next = nearestTo(this, this.humanTeam, this.ball.x, this.ball.y, 'GK');
      if (next) this.controlled = next;
    }
    const sprinting = !!input.sprint;
    if (hasBall) {
      me.hasBallTicks++;
      if (input.skillPressed && doStepover(this, me)) {
        this.pushEvent(`Stepover! ${me.name} beats his man!`);
      }
      if (input.shootHeld) this.shotCharge = clamp(this.shotCharge + TICK * 1.6, 0, 1);
      if (input.shootReleased && this.shotCharge > 0.05) {
        const aim = (input.my || 0) * (PITCH.goalWidth / 2 - 0.6);
        this.doShoot(me, this.shotCharge, aim);
        this.shotCharge = 0;
        return;
      }
      if (input.passPressed || input.throughPressed) {
        const aim = this.passAim ?? { x: me.x + attackDirection(this.humanTeam) * 10, y: me.y };
        this.doPass(me, aim.x, aim.y, !!input.throughPressed);
        return;
      }
      const tx = me.x + (input.mx || 0) * 6;
      const ty = me.y + (input.my || 0) * 6;
      steerPlayer(me, tx, ty, sprinting ? 1.25 : 0.95, TICK);
      applyStaminaDrain(me, sprinting, false, TICK);
      this.updatePassAim(input);
    } else {
      this.shotCharge = 0;
      if (input.tacklePressed) this.doTackle(me);
      const tx = me.x + (input.mx || 0) * 6;
      const ty = me.y + (input.my || 0) * 6;
      if (input.mx || input.my) steerPlayer(me, tx, ty, sprinting ? 1.25 : 0.95, TICK);
      else steerPlayer(me, me.homeX, me.homeY, 0.5, TICK);
      applyStaminaDrain(me, sprinting, false, TICK);
    }
    applyStaminaRecovery(me, TICK);
  }

  updatePassAim(input) {
    const me = this.controlled;
    const dir = attackDirection(this.humanTeam);
    const wantX = (input.mx || dir) * dir;
    let best = null, bestScore = -Infinity;
    for (const mate of teamPlayers(this, this.humanTeam)) {
      if (mate === me || mate.role === 'GK') continue;
      const ang = Math.atan2(mate.y - me.y, (mate.x - me.x) * dir);
      const inputAng = Math.atan2(input.my || 0, wantX || 1);
      const align = 1 - Math.min(1, Math.abs(ang - inputAng) / 1.4);
      const score = align * 2 + clamp((mate.x - me.x) * dir, -8, 24) * 0.03;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    this.passAim = best ? { x: best.x, y: best.y, player: best } : null;
  }

  thinkAI() {
    const ball = this.ball;
    for (const p of this.players) {
      if (p.sentOff) continue;
      const isHumanControlled = !this.autoplay && p === this.controlled;
      if (isHumanControlled) continue;
      const diff = p.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
      p.thinkCooldown--;
      const hasBall = ball.owner === p;
      const teamHasBall = ball.owner && ball.owner.teamIndex === p.teamIndex;
      if (p.role === 'GK') {
        const plan = goalkeeperPlan(this, p, diff);
        p.targetX = plan.x; p.targetY = plan.y;
        p.sprintIntent = !!plan.dive;
        if (plan.dive && p.diveT <= 0) { p.diveT = 0.55; p.diveDir = plan.dive.dir; }
        if (hasBall) {
          p.hasBallTicks++;
          if (p.hasBallTicks > 50) {
            const target = nearestTo(this, p.teamIndex, p.x + attackDirection(p.teamIndex) * 30, PITCH.width / 2, 'GK');
            if (target) this.doPass(p, target.x, target.y, true);
            p.hasBallTicks = 0;
          }
        }
        continue;
      }
      if (hasBall) {
        p.hasBallTicks++;
        const goalX = goalXFor(p.teamIndex);
        let evadeY = 0;
        let nearestD = Infinity;
        for (const o of teamPlayers(this, 1 - p.teamIndex)) {
          const d = dist(o.x, o.y, p.x, p.y);
          if (d < nearestD) { nearestD = d; evadeY = p.y <= o.y ? -5 : 5; }
        }
        const dribbleTarget = { x: goalX, y: PITCH.width / 2 + (p.y - PITCH.width / 2) * 0.35 + (nearestD < 6 ? evadeY : 0) };
        p.targetX = dribbleTarget.x; p.targetY = dribbleTarget.y;
        p.sprintIntent = p.stamina > 35;
        if (nearestD < 3.6 && p.skillCooldown <= 0 && p.thinkCooldown <= 0 && this.rng.chance(diff.skillRate ?? 0)) {
          if (doStepover(this, p)) p.thinkCooldown = 14;
        }
        if (p.thinkCooldown <= 0) {
          p.thinkCooldown = 10 + this.rng.int(0, 8);
          const action = decideCarrierAction(this, p, diff);
          if (action.type === 'shoot') {
            const shotDist = dist(p.x, p.y, goalX, PITCH.width / 2);
            const effAccuracy = clamp(diff.shotAccuracy - Math.max(0, shotDist - 18) * 0.012, 0.15, 0.95);
            const accurate = this.rng.chance(effAccuracy);
            const corner = this.rng.range(PITCH.goalWidth / 2 - 1.6, PITCH.goalWidth / 2 - 0.4) * (this.rng.chance(0.5) ? 1 : -1);
            const placement = accurate
              ? corner
              : this.rng.range(PITCH.goalWidth / 2 + 1, PITCH.goalWidth / 2 + 5) * (this.rng.chance(0.5) ? 1 : -1);
            this.doShoot(p, 0.5 + this.rng.next() * 0.5, placement);
          } else if (action.type === 'pass' && action.pass) {
            this.doPass(p, action.pass.aimX, action.pass.aimY, false);
          }
        }
        continue;
      }
      p.hasBallTicks = 0;
      if (teamHasBall) {
        const spot = runIntoSpace(this, p, diff);
        p.targetX = spot.x; p.targetY = spot.y; p.sprintIntent = spot.sprint;
      } else if (ball.owner) {
        const assignments = pressingAssignments(this, p.teamIndex, diff);
        const spot = assignments.get(p);
        if (spot) {
          p.targetX = spot.x; p.targetY = spot.y; p.sprintIntent = spot.sprint;
          if (spot.press && p.thinkCooldown <= 0) {
            p.thinkCooldown = 20;
            if (dist(p.x, p.y, ball.owner.x, ball.owner.y) < 2.2) this.doTackle(p);
          }
        }
      } else {
        const chaser = nearestTo(this, p.teamIndex, ball.x, ball.y, 'GK');
        if (chaser === p) {
          p.targetX = ball.x + ball.vx * 0.25; p.targetY = ball.y + ball.vy * 0.25;
          p.sprintIntent = p.thinkCooldown <= -diff.reactionTicks;
          if (p.thinkCooldown > -diff.reactionTicks) p.thinkCooldown--;
        } else {
          p.targetX = p.homeX; p.targetY = p.homeY; p.sprintIntent = false;
        }
      }
    }
  }

  movePlayers() {
    for (const p of this.players) {
      if (p.sentOff) continue;
      if (p.skillCooldown > 0) p.skillCooldown -= TICK;
      if (p.kickT > 0) p.kickT -= TICK;
      if (p.protestT > 0) p.protestT -= TICK;
      if (p.beatenT > 0) p.beatenT -= TICK;
      if (p.impactT > 0) p.impactT -= TICK;
      if (!this.autoplay && p === this.controlled) {
        if (p.skillT > 0) {
          p.skillT -= TICK;
          steerPlayer(p, p.skillTargetX, p.skillTargetY, 1.5, TICK);
        }
        continue;
      }
      const diff = p.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
      let speedScale = (p.sprintIntent ? 1.22 : 0.9) * diff.speedScale;
      if (p.beatenT > 0) speedScale *= BEATEN_PACE;          // stumbling after a stepover
      if (p.impactT > 0) speedScale *= SUB_IMPACT_PACE;       // fresh legs off the bench
      if (p.skillT > 0) {
        p.skillT -= TICK;
        steerPlayer(p, p.skillTargetX, p.skillTargetY, 1.5 * diff.speedScale, TICK);
      } else {
        steerPlayer(p, p.targetX ?? p.homeX, p.targetY ?? p.homeY, speedScale, TICK);
      }
      applyStaminaDrain(p, !!p.sprintIntent, !!p.sprintIntent, TICK);
      applyStaminaRecovery(p, TICK);
      if (p.diveT > 0) p.diveT -= TICK;
    }
  }

  resolveBallEvents(boundary) {
    const ball = this.ball;
    if (boundary === 'goal-left' || boundary === 'goal-right') {
      this.awardGoal(boundary === 'goal-right' ? 0 : 1);
      return;
    }
    if (boundary === 'out-left' || boundary === 'out-right') {
      const attackingTeam = boundary === 'out-right' ? 0 : 1;
      const lastTouch = ball.lastTouch ?? attackingTeam;
      if (lastTouch === attackingTeam) {
        this.restartKind = 'goalkick';
        this.restartTeam = 1 - attackingTeam;
        this.pushEvent('Goal kick.');
        this.raiseFlag(ball.x, 'goalkick', 1.6);
      } else {
        this.restartKind = 'corner';
        this.restartTeam = attackingTeam;
        this.restartX = attackingTeam === 0 ? PITCH.length - 1 : 1;
        this.restartY = ball.y < PITCH.width / 2 ? 1 : PITCH.width - 1;
        this.stats[attackingTeam].corners++;
        this.pushEvent(`Corner to ${this.teams[attackingTeam].short}.`);
        this.raiseFlag(this.restartX, 'corner', 2.0);
      }
      this.phase = 'restart';
      this.phaseT = 0;
      this.restartHold = 1.1;
      this.placeForRestart();
      return;
    }
    if (ball.owner) return;
    const speed = ballSpeed(ball);
    for (const p of this.players) {
      if (p.sentOff) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (p.role === 'GK' && ball.shotBy && ball.shotBy.teamIndex !== p.teamIndex) {
        const reach = p.diveT > 0 ? 2.6 : 1.6;
        if (d < reach && ball.z < 2.3) {
          const diff = p.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
          const saveP = keeperSaveChance(diff, ball.shotPower ?? 16, ball.shotPlacement ?? 0);
          if (this.rng.chance(saveP)) {
            this.stats[p.teamIndex].saves++;
            this.stats[ball.shotBy.teamIndex].shotsOnTarget++;
            this.pushEvent(commentOnSave(this, p));
            ball.owner = p;
            ball.shotBy = null;
            ball.beatenBy = null;
            ball.lastTouch = p.teamIndex;
            p.hasBallTicks = 0;
            this.momentum = clamp(this.momentum + (p.teamIndex === 0 ? 0.2 : -0.2), -1, 1);
            return;
          }
          ball.shotBy = null; // beaten: let it fly on — no second-chance catch
          ball.beatenBy = p;
        }
        continue;
      }
      if (d < 1.05 && ball.z < 1.6) {
        if (ball.beatenBy === p) continue;   // already beaten by this shot
        if (speed > 17 && p.role !== 'GK') continue;   // too hot to control
        if (ball.passFrom === p && dist(ball.x, ball.y, ball.kickX ?? ball.x, ball.kickY ?? ball.y) < 2.2) continue;
        if (p.role !== 'GK' && this.isOffside(p)) { this.resolveOffside(p); return; }
        ball.owner = p;
        ball.lastTouch = p.teamIndex;
        if (ball.passFrom && ball.passFrom.teamIndex === p.teamIndex && ball.passFrom !== p) {
          this.stats[p.teamIndex].passesCompleted++;
        }
        ball.passFrom = null;
        ball.passXs = null;
        ball.shotBy = null;
        p.hasBallTicks = 0;
        if (p.teamIndex === this.humanTeam && !this.autoplay) this.controlled = p;
        return;
      }
    }
    if (ball.shotBy && speed < 2.5) {
      this.pushEvent(commentOnMiss(this, ball.shotBy));
      ball.shotBy = null;
    }
  }

  updatePossessionStats() {
    if (this.ball.owner) this.stats[this.ball.owner.teamIndex].possessionTicks++;
  }

  possessionShare(teamIndex) {
    const total = this.stats[0].possessionTicks + this.stats[1].possessionTicks;
    return total === 0 ? 50 : Math.round((this.stats[teamIndex].possessionTicks / total) * 100);
  }

  startShootout() {
    this.shootout = {
      kicks: [[], []],
      turn: 0,
      takerIndex: [0, 0],
      phase: 'aim',
      phaseT: 0,
      taker: null,
      keeper: null,
      ballX: 0, ballY: 0, ballT: 0,
      targetY: 0,
      scored: false,
      winner: -1,
    };
    this.phase = 'shootout';
    this.crowdMood = 'tense';
    this.crowdT = 0;
    this.setupShootoutKick();
    this.pushEvent('Penalty shootout — five kicks each.');
  }

  shootoutTakers(teamIndex) {
    return teamPlayers(this, teamIndex)
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => b.spec.shot - a.spec.shot);
  }

  setupShootoutKick() {
    const s = this.shootout;
    const teamIndex = s.turn;
    const takers = this.shootoutTakers(teamIndex);
    s.taker = takers[s.takerIndex[teamIndex] % takers.length];
    s.keeper = teamPlayers(this, 1 - teamIndex).find((p) => p.role === 'GK');
    const dir = attackDirection(teamIndex);
    const goalX = goalXFor(teamIndex);
    s.taker.x = goalX - dir * (PITCH.penaltySpot + 1.2);
    s.taker.y = PITCH.width / 2;
    s.taker.facing = dir === 1 ? 0 : Math.PI;
    s.keeper.x = goalX - dir * 0.6;
    s.keeper.y = PITCH.width / 2;
    s.keeper.facing = dir === 1 ? Math.PI : 0;
    s.ballX = goalX - dir * PITCH.penaltySpot;
    s.ballY = PITCH.width / 2;
    s.ballT = 0;
    s.phase = 'aim';
    s.phaseT = 0;
    const ref = this.referee;
    ref.mode = 'shootout';
    ref.spotX = s.ballX;
    ref.spotY = PITCH.width / 2 - 7;
    ref.x = ref.spotX - dir * 1.5;
    ref.y = ref.spotY;
    ref.whistleT = 0.4;
    this.ball.owner = null;
    this.ball.x = s.ballX; this.ball.y = s.ballY;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0;
  }

  stepShootout() {
    const s = this.shootout;
    s.phaseT += TICK;
    if (s.phase === 'aim' && s.phaseT > 1.1) {
      const diff = s.taker.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
      const keeperDiff = s.keeper.teamIndex === this.humanTeam ? TEAMMATE_AI : this.difficulty;
      const placement = this.rng.range(-PITCH.goalWidth / 2 + 0.4, PITCH.goalWidth / 2 - 0.4);
      const onTarget = this.rng.chance(0.55 + diff.shotAccuracy * 0.4);
      s.targetY = PITCH.width / 2 + (onTarget ? placement : placement + Math.sign(placement || 1) * 2.2);
      const saveP = onTarget ? keeperSaveChance(keeperDiff, 20, placement) * 0.8 : 0;
      s.scored = onTarget && !this.rng.chance(saveP);
      s.keeper.diveT = 0.6;
      s.keeper.diveDir = Math.sign(s.targetY - s.keeper.y) || 1;
      if (!s.scored && onTarget && this.rng.chance(0.5)) s.keeper.diveDir *= -1;
      s.phase = 'flight';
      s.phaseT = 0;
    } else if (s.phase === 'flight') {
      s.ballT = clamp(s.ballT + TICK * 2.6, 0, 1);
      const goalX = goalXFor(s.taker.teamIndex);
      this.ball.x = s.ballX + (goalX - s.ballX) * s.ballT;
      this.ball.y = s.ballY + (s.targetY - s.ballY) * s.ballT;
      this.ball.z = Math.sin(s.ballT * Math.PI) * 0.7;
      if (s.keeper.diveT > 0) {
        s.keeper.diveT -= TICK;
        s.keeper.y += s.keeper.diveDir * 9 * TICK;
      }
      if (s.ballT >= 1) {
        s.kicks[s.taker.teamIndex].push(s.scored);
        this.pushEvent(commentOnPenalty(this, s.taker, s.scored));
        if (s.scored) { this.crowdMood = 'celebrate'; this.crowdT = 0; this.spawnConfetti(this.ball.x, this.ball.y); }
        s.phase = 'result';
        s.phaseT = 0;
      }
    } else if (s.phase === 'result' && s.phaseT > 1.3) {
      s.takerIndex[s.taker.teamIndex]++;
      const winner = this.shootoutWinner();
      if (winner >= 0) {
        s.winner = winner;
        this.phase = 'shootout-end';
        this.phaseT = 0;
        this.referee.whistleT = 1.2;
        this.referee.mode = 'follow';
        this.crowdMood = 'wave';
        this.crowdT = 0;
        this.pushEvent(`${this.teams[winner].name} win the shootout!`);
      } else {
        s.turn = 1 - s.turn;
        this.crowdMood = 'tense';
        this.setupShootoutKick();
      }
    }
  }

  shootoutWinner() {
    const [a, b] = this.shootout.kicks;
    const sa = a.filter(Boolean).length, sb = b.filter(Boolean).length;
    const rounds = 5;
    if (a.length >= rounds && b.length >= rounds) {
      if (sa !== sb) return sa > sb ? 0 : 1;
      if (a.length === b.length && a.length > rounds) return sa > sb ? 0 : 1;
      return -1;
    }
    const aLeft = rounds - a.length, bLeft = rounds - b.length;
    if (sa > sb + bLeft) return 0;
    if (sb > sa + aLeft) return 1;
    return -1;
  }

  shootoutScore() {
    if (!this.shootout) return [0, 0];
    return [this.shootout.kicks[0].filter(Boolean).length, this.shootout.kicks[1].filter(Boolean).length];
  }

  matchWinner() {
    if (this.shootout && this.shootout.winner >= 0) return this.shootout.winner;
    if (this.score[0] === this.score[1]) return -1;
    return this.score[0] > this.score[1] ? 0 : 1;
  }
}

function freshStats() {
  return {
    shots: 0, shotsOnTarget: 0, saves: 0, fouls: 0, yellows: 0, reds: 0,
    corners: 0, passes: 0, passesCompleted: 0, tackles: 0, subs: 0, offsides: 0, possessionTicks: 0,
  };
}


export function makeBracket(teamIds) {
  return {
    rounds: [
      { name: 'QUARTER-FINALS', ties: [[0, 1], [2, 3], [4, 5], [6, 7]].map(([a, b]) => ({ a: teamIds[a], b: teamIds[b], scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null })) },
      { name: 'SEMI-FINALS', ties: [{ a: null, b: null, scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null }, { a: null, b: null, scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null }] },
      { name: 'FINAL', ties: [{ a: null, b: null, scoreA: null, scoreB: null, pensA: null, pensB: null, winner: null }] },
    ],
    champion: null,
  };
}

export function simulateTie(rng, specA, specB) {
  const ra = teamRatings(specA), rb = teamRatings(specB);
  const strengthA = (ra.shot + ra.pass + ra.pace) / 3;
  const strengthB = (rb.shot + rb.pass + rb.pace) / 3;
  const goals = (strength, opp) => {
    const lambda = clamp(1.5 + (strength - opp) * 0.09, 0.3, 3.6);
    let g = 0;
    let p = Math.exp(-lambda);
    let cum = p;
    const u = rng.next();
    while (u > cum && g < 6) { g++; p *= lambda / g; cum += p; }
    return g;
  };
  const scoreA = goals(strengthA, strengthB);
  const scoreB = goals(strengthB, strengthA);
  const tie = { a: specA.id, b: specB.id, scoreA, scoreB, pensA: null, pensB: null, winner: null };
  if (scoreA === scoreB) {
    let pa = 0, pb = 0;
    for (let i = 0; i < 5; i++) { if (rng.chance(0.72)) pa++; if (rng.chance(0.72)) pb++; }
    while (pa === pb) { if (rng.chance(0.72)) pa++; if (rng.chance(0.72)) pb++; }
    tie.pensA = pa; tie.pensB = pb;
    tie.winner = pa > pb ? specA.id : specB.id;
  } else {
    tie.winner = scoreA > scoreB ? specA.id : specB.id;
  }
  return tie;
}

export function advanceBracket(bracket, rng, specsById, humanTeamId, humanTieResult) {
  const [qf, sf, fin] = bracket.rounds;
  qf.ties = qf.ties.map((tie) => {
    if (tie.winner) return tie;
    if (humanTieResult && (tie.a === humanTeamId || tie.b === humanTeamId)) return humanTieResult;
    return simulateTie(rng, specsById[tie.a], specsById[tie.b]);
  });
  sf.ties[0].a = qf.ties[0].winner; sf.ties[0].b = qf.ties[1].winner;
  sf.ties[1].a = qf.ties[2].winner; sf.ties[1].b = qf.ties[3].winner;
  sf.ties = sf.ties.map((tie) => {
    if (tie.winner) return tie;
    if (humanTieResult && (tie.a === humanTeamId || tie.b === humanTeamId) && humanTieResult.round === 'SF') return humanTieResult;
    if (tie.a === humanTeamId || tie.b === humanTeamId) return tie;   // human semi still to play
    return simulateTie(rng, specsById[tie.a], specsById[tie.b]);
  });
  if (sf.ties.every((t) => t.winner)) {
    fin.ties[0].a = sf.ties[0].winner; fin.ties[0].b = sf.ties[1].winner;
    const ft = fin.ties[0];
    if (!ft.winner && ft.a !== humanTeamId && ft.b !== humanTeamId) {
      fin.ties[0] = simulateTie(rng, specsById[ft.a], specsById[ft.b]);
    }
    if (humanTieResult && humanTieResult.round === 'F') fin.ties[0] = humanTieResult;
    bracket.champion = fin.ties[0].winner;
  }
  return bracket;
}
