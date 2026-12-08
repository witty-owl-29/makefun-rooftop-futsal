// Match commentary: the event feed lines the crowd and the judge read.
// Every line names the player and the minute, broadcast style.

export function minuteLabel(match) {
  const mins = Math.floor(match.displayMinutes());
  return `${mins}'`;
}

export function commentOnGoal(match, scorer) {
  const lines = [
    `GOAL! ${scorer.name} buries it for ${match.teams[scorer.teamIndex].short}!`,
    `GOAL! ${scorer.name} finds the corner — the rooftop erupts!`,
    `GOAL! Clinical from ${scorer.name}, no chance for the keeper!`,
  ];
  return match.rng.pick(lines);
}

export function commentOnSave(match, keeper) {
  const lines = [
    `Save by ${keeper.name}! Strong wrists at the near post.`,
    `${keeper.name} flies across and palms it away!`,
    `Huge stop from ${keeper.name} — the crowd is on its feet.`,
  ];
  return match.rng.pick(lines);
}

export function commentOnFoul(match, offender, card) {
  if (card === 'red') return `RED CARD! ${offender.name} is sent off — down to six!`;
  if (card === 'yellow') return `Yellow card for ${offender.name} after that late challenge.`;
  return `Foul by ${offender.name}. Free kick.`;
}

export function commentOnMiss(match, shooter) {
  const lines = [
    `${shooter.name} drags it wide of the far post.`,
    `So close from ${shooter.name} — inches past the upright!`,
    `${shooter.name} leans back and skies it into the skyline.`,
  ];
  return match.rng.pick(lines);
}

export function commentOnKickoff(match) {
  return `Kick-off under the floodlights: ${match.teams[0].name} vs ${match.teams[1].name}.`;
}

export function commentOnHalfTime(match) {
  return `Half-time: ${match.teams[0].short} ${match.score[0]}–${match.score[1]} ${match.teams[1].short}.`;
}

export function commentOnFullTime(match) {
  const [a, b] = match.score;
  if (a === b) return `Full-time: ${a}–${b}. We go to penalties!`;
  const winner = a > b ? match.teams[0] : match.teams[1];
  return `Full-time: ${winner.name} take it ${Math.max(a, b)}–${Math.min(a, b)}.`;
}

export function commentOnPenalty(match, taker, scored) {
  return scored
    ? `${taker.name} sends the keeper the wrong way — scored!`
    : `${taker.name} is denied from the spot!`;
}
