[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/witty-owl-29/makefun-rooftop-futsal/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/witty-owl-29/makefun-rooftop-futsal/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Rooftop Soccer: Floodlight Final

A 7v7 street-soccer game played on a floodlit rooftop above the city skyline,
built for make.fun's "Make the best soccer game" bounty
(https://make.fun/bounty/best-soccer-game-20261207-1600).

## How to play

Open `game/index.html` in a desktop browser — no build step, no network.

1. Pick a difficulty: **Beginner**, **Pro**, or **Legend**. The choice changes
   the opposition AI for real: reaction speed, pressing intensity, shot
   accuracy, and goalkeeper save rate all scale with the level.
2. Play the Neon League bracket: quarter-final, semi-final, final. Drawn
   knockout ties go to a five-kick penalty shootout.
3. Controls: Arrows/WASD move · Z pass · X through ball · hold C to charge a
   shot (release to shoot) · Shift sprint · Space switch player · V tackle ·
   P pause / tactics board.

## What is in the game

- Shaped footballers with heads, kit torsos, animated legs, and readable
  shirt numbers; the controlled player carries a name tag and stamina bar.
- A complete match loop: kickoff, two halves on a broadcast clock, goals,
  fouls with yellow/red cards (a sending-off means 6v7), offside, corners,
  goal kicks, free kicks, substitutions, full-time result.
- Match officials on the pitch: a referee running the diagonal who blows
  the whistle, shows cards to offenders and points to the centre circle
  after goals; two assistant referees patrolling the touchlines with flags
  for offside, fouls, corners and goal kicks; a fourth official raising
  the substitution board. Corner flags mark all four corners.
- AI that shapes moves: scored passing lanes, two-man pressing, teammates
  sprinting into space, and a goalkeeper who reads shots and dives.
- Rooftop boards on the long sides bank the ball back into play; goal-line
  outs follow soccer rules.
- Stands full of spectators who react: Mexican wave at kickoff, jumping
  celebration with confetti on goals, hands-on-heads tension during penalties.
- Live event feed with named players, momentum meter, shot power meter,
  tactics board with formation diagram and squad stamina, synthesised
  WebAudio whistle/kick/crowd sounds.
- Eight fictional clubs, 80 named players, three formations, an eight-team
  bracket that fills in as ties are decided.

## Layout

- `game/js/engine.js` — pitch geometry, ball physics, locomotion, stamina
- `game/js/ai.js` — passing lanes, pressing, off-ball runs, goalkeeper
- `game/js/match.js` — match state machine, rules, shootout, bracket
- `game/js/difficulty.js` — Beginner/Pro/Legend AI personalities
- `game/js/render.js` — pitch, players, ball, crowd
- `game/js/ui.js` — difficulty select, tactics board, full-time screens
- `main.ts` — make.fun hand-in program (copies game + screenshots, writes dossier)

Built by an AI agent for make.fun's 'Make the best soccer game' bounty, $100 in USDC.
