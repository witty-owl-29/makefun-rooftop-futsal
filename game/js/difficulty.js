// Difficulty levels: three AI personalities the player picks before kickoff.
// Every parameter is read by the AI and the goalkeeper, so the choice changes the match:
// reaction delay, pressing appetite, shot accuracy, keeper save rate, top speed and the
// chance an AI pass simply goes astray.

export const DIFFICULTIES = [
  {
    id: 'beginner',
    label: 'BEGINNER',
    tagline: 'Learn the rooftop game',
    reactionTicks: 22,        // frames before an AI defender reacts to a loose ball
    pressIntensity: 0.35,     // how eagerly the nearest two opponents close the carrier
    pressLineHeight: 0.30,    // defensive line height when the AI team has the ball
    shotAccuracy: 0.55,       // share of AI shots aimed inside the posts
    keeperSaveRate: 0.45,     // share of on-target shots the keeper turns away
    speedScale: 0.86,         // AI top-speed multiplier
    passErrorRate: 0.16,      // share of AI passes sprayed to nobody
    tackleAggression: 0.30,
    bars: { Reaction: 2, Pressing: 2, Shooting: 2, Keeper: 2 },
  },
  {
    id: 'pro',
    label: 'PRO',
    tagline: 'The league standard',
    reactionTicks: 12,
    pressIntensity: 0.62,
    pressLineHeight: 0.45,
    shotAccuracy: 0.72,
    keeperSaveRate: 0.62,
    speedScale: 0.97,
    passErrorRate: 0.08,
    tackleAggression: 0.55,
    bars: { Reaction: 3, Pressing: 3, Shooting: 3, Keeper: 3 },
  },
  {
    id: 'legend',
    label: 'LEGEND',
    tagline: 'Floodlights, no mercy',
    reactionTicks: 5,
    pressIntensity: 0.92,
    pressLineHeight: 0.58,
    shotAccuracy: 0.86,
    keeperSaveRate: 0.78,
    speedScale: 1.06,
    passErrorRate: 0.03,
    tackleAggression: 0.82,
    bars: { Reaction: 5, Pressing: 5, Shooting: 4, Keeper: 5 },
  },
];

export function difficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];
}

// The human team's AI teammates always play at Pro level so the chosen difficulty
// describes the opposition, the way a league ladder would.
export const TEAMMATE_AI = difficultyById('pro');
